import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Perfil } from '../src/app/services/auth';
import { demorarMid, USUARIO_PRUEBA } from './finanzas-fixtures';
import { verificarAccesibilidad, nombresTransicionRepetidos } from './accesibilidad';

const PERFIL: Perfil = {
  id_usuario: USUARIO_PRUEBA.id,
  nombre: 'Ana',
  apellido: 'Torres',
  email: USUARIO_PRUEBA.email,
  tipo_documento: 'CC',
  cedula: '1000000000',
  telefono: '',
  ciudad: 'Bogotá',
  direccion: '',
  fecha_nacimiento: '1990-10-11',
  estado: 'activo',
  rol: 'user',
};
const NOMBRE = `${PERFIL.nombre} ${PERFIL.apellido}`;
const RUTA_PERFIL = `**/v1/perfil/${PERFIL.id_usuario}`;

const LECCIONES = [
  { id: 71, titulo: 'Organiza tus gastos', tipo: 'video', duracion_min: 8, resumen: 'Distingue tus gastos fijos.', completada: false },
  { id: 72, titulo: 'Fija una meta', tipo: 'lectura', duracion_min: 7, resumen: 'Define cuánto ahorrar.', completada: true },
];
const CURSO = {
  id: 7,
  slug: 'presupuesto-personal',
  titulo: 'Presupuesto personal',
  imagen: '/assets/img/educacion/presupuesto.webp',
  categoria: 'presupuesto',
  nivel: 'basico',
  formato: 'video',
  duracion: '15 minutos',
  resumen_lecciones: '2 clases',
  certificado: true,
  descripcion: 'Aprende a distribuir tus ingresos.',
  estudiantes: 0,
  calificacion: 0,
  instructor: { nombre: 'Laura Gómez', cargo: 'Instructora', iniciales: 'LG' },
};
const RUTA_CURSO = `/#/educacion/curso/${CURSO.id}`;

async function verificarBanda(page: Page, titulo: string) {
  await expect(page.locator('app-banda-seccion').getByRole('heading', { level: 1, name: titulo })).toBeVisible();
  const resultado = await new AxeBuilder({ page }).analyze();
  const graves = resultado.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(graves).toEqual([]);

  const anchos = await page.evaluate(() => ({
    pagina: document.documentElement.scrollWidth,
    ventana: document.documentElement.clientWidth,
  }));
  expect(anchos.pagina).toBeLessThanOrEqual(anchos.ventana);
}

async function simularCurso(page: Page, completado: boolean, esperarClase = demorarMid) {
  let progreso = completado ? 100 : 50;
  await page.route('**/v1/cursos', async (ruta) => {
    await demorarMid();
    await ruta.fulfill({
      json: [{ id: 1, slug: 'finanzas-personales', nombre: 'Escuela de Finanzas Personales', descripcion: '', cursos: [CURSO] }],
    });
  });
  await page.route(`**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`, (ruta) => ruta.fulfill({
    json: { modulos: [{ id_modulo: CURSO.id, porcentaje: progreso }] },
  }));
  await page.route(`**/v1/cursos/${CURSO.id}?usuario=${USUARIO_PRUEBA.id}`, (ruta) => ruta.fulfill({
    json: {
      ...CURSO,
      progreso,
      lecciones: LECCIONES.map((leccion) => ({ ...leccion, completada: leccion.completada || progreso === 100 })),
    },
  }));

  for (const [indice, leccion] of LECCIONES.entries()) {
    await page.route(`**/v1/clase/${leccion.id}`, async (ruta) => {
      await esperarClase();
      return ruta.fulfill({
        json: {
          ...leccion,
          id_curso: CURSO.id,
          numero: indice + 1,
          contenido: leccion.resumen,
          url_video: '',
          id_siguiente_clase: LECCIONES[indice + 1]?.id ?? 0,
        },
      });
    });
  }

  await page.route(`**/v1/clase/${LECCIONES[0].id}/completar`, (ruta) => {
    expect(ruta.request().method()).toBe('POST');
    expect(ruta.request().postDataJSON()).toEqual({ id_usuario: USUARIO_PRUEBA.id });
    progreso = 100;
    return ruta.fulfill({
      json: { id_curso: CURSO.id, lecciones_completadas: 2, lecciones_totales: 2, porcentaje: progreso },
    });
  });

  await page.route('**/v1/certificado', async (ruta) => {
    await demorarMid();
    expect(ruta.request().method()).toBe('POST');
    expect(ruta.request().postDataJSON()).toEqual({ id_usuario: USUARIO_PRUEBA.id, id_modulo: CURSO.id });
    return ruta.fulfill({
      json: { codigo: 'CERT-PRUEBA', estudiante: NOMBRE, curso: CURSO.titulo, duracion: CURSO.duracion, fecha_emision: '2026-11-25' },
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((usuario) => {
    sessionStorage.setItem('financeup_user', JSON.stringify(usuario));
  }, USUARIO_PRUEBA);
});

test('perfil muestra la banda y guarda los datos que edita la persona', async ({ page }) => {
  let entregarPerfil!: () => void;
  const perfilPendiente = new Promise<void>((resolver) => { entregarPerfil = resolver; });
  let terminarGuardado!: () => void;
  const guardadoPendiente = new Promise<void>((resolver) => { terminarGuardado = resolver; });

  await page.route(RUTA_PERFIL, async (ruta) => {
    if (ruta.request().method() === 'PUT') {
      await guardadoPendiente;
      const datos = ruta.request().postDataJSON();
      expect(datos).toMatchObject({ nombre: PERFIL.nombre, ciudad: 'Medellín' });
      return ruta.fulfill({ json: { ...PERFIL, ...datos } });
    }
    await perfilPendiente;
    return ruta.fulfill({ json: PERFIL });
  });

  await page.goto('/#/perfil');
  await expect(page.locator('.perfil__formularios[aria-busy="true"] app-esqueleto').first()).toBeVisible();
  entregarPerfil();
  await verificarBanda(page, NOMBRE);
  await expect(page.locator('.banda-cifras dd')).toHaveText(PERFIL.ciudad);
  const datos = page.getByRole('form', { name: 'Datos personales' });
  await datos.getByLabel('Ciudad').fill('Medellín');
  const guardar = datos.getByRole('button', { name: 'Guardar cambios' });
  await guardar.click();
  await expect(guardar).toHaveAttribute('aria-busy', 'true');
  await expect(guardar).toBeDisabled();
  terminarGuardado();
  await expect(page.locator('.banda-cifras dd')).toHaveText('Medellín');
});

test('perfil permite reintentar la carga y confirmar el cambio de contraseña por correo', async ({ page }) => {
  await page.route(RUTA_PERFIL, (ruta) => ruta.fulfill({ json: PERFIL }));
  await page.route(RUTA_PERFIL, (ruta) => ruta.fulfill({ status: 502, json: { error: 'Servicio temporalmente no disponible.' } }), { times: 1 });
  await page.route(`${RUTA_PERFIL}/contrasena`, (ruta) => {
    expect(ruta.request().method()).toBe('PUT');
    const datos = ruta.request().postDataJSON();
    expect(datos).toMatchObject({ contrasena_actual: 'Actual123', contrasena_nueva: 'Nueva123' });
    if (datos.codigo) {
      expect(datos.codigo).toBe('123456');
      return ruta.fulfill({ json: { requiere_codigo: false, mensaje: 'Contraseña actualizada.' } });
    }
    return ruta.fulfill({ json: { requiere_codigo: true, mensaje: 'Revisa tu correo.' } });
  });

  await page.goto('/#/perfil');
  await expect(page.getByRole('alert')).toContainText('Servicio temporalmente no disponible.');
  await page.getByRole('button', { name: 'Intentar de nuevo' }).click();

  const seguridad = page.getByRole('form', { name: 'Cambiar contraseña' });
  await seguridad.getByRole('button', { name: 'Actualizar contraseña' }).click();
  const actual = seguridad.getByLabel('Contraseña actual');
  await expect(actual).toHaveAttribute('aria-invalid', 'true');
  await actual.fill('Actual123');
  await seguridad.getByLabel('Nueva contraseña', { exact: true }).fill('Nueva123');
  await seguridad.getByLabel('Confirmar nueva contraseña').fill('Nueva123');
  await seguridad.getByRole('button', { name: 'Actualizar contraseña' }).click();

  const codigo = seguridad.getByLabel('Código enviado a tu correo');
  await codigo.fill('123456');
  await seguridad.getByRole('button', { name: 'Confirmar con el código' }).click();
  await expect(codigo).toHaveCount(0);
  await expect(actual).toHaveValue('');
});

test('catálogo y detalle cargan sus tarjetas antes de mostrar el temario', async ({ page }) => {
  await simularCurso(page, false);
  await page.route(`**/v1/cursos/${CURSO.id}?usuario=${USUARIO_PRUEBA.id}`, async (ruta) => {
    await demorarMid();
    await ruta.fallback();
  });
  await page.goto('/#/educacion');
  await expect(page.locator('.escuela[aria-busy="true"] .curso__cover').first()).toBeVisible();
  const curso = page.locator('.pista').getByRole('link', { name: CURSO.titulo, exact: true });
  await expect(curso).toBeVisible();
  await expect(page.locator('.seguir img')).toHaveAttribute('fetchpriority', 'high');
  await expect(page.locator('.pista img')).toHaveAttribute('loading', 'lazy');
  await verificarAccesibilidad(page);
  await curso.click();
  await expect(page.locator('[aria-busy="true"] .ficha app-esqueleto').first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: CURSO.titulo })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Temario' })).toBeVisible();
  await expect(page.locator('.panel__cover img')).toHaveAttribute('fetchpriority', 'high');
  await verificarAccesibilidad(page);
});

test('del catálogo al curso la portada viaja sin errores ni nombres de transición repetidos', async ({ page }) => {
  const errores: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errores.push(m.text()));
  page.on('pageerror', (e) => errores.push(e.message));
  // Curso a medias: sale en «Continúa donde quedaste», en «Mis cursos» y en el catálogo.
  await simularCurso(page, false);
  await page.goto('/#/educacion');
  const curso = page.locator('.pista').getByRole('link', { name: CURSO.titulo, exact: true });
  await expect(curso).toBeVisible();
  await expect(page.locator('.seguir img')).toBeVisible();
  await expect(page.locator('.pista img')).toHaveCSS('view-transition-name', `curso-${CURSO.id}`);
  expect(await nombresTransicionRepetidos(page)).toEqual([]);
  await curso.click();

  await expect(page.getByRole('heading', { level: 1, name: CURSO.titulo })).toBeVisible();
  await expect(page.locator('.panel__cover img')).toHaveCSS('view-transition-name', `curso-${CURSO.id}`);
  expect(await nombresTransicionRepetidos(page)).toEqual([]);
  expect(errores).toEqual([]);
});

test('Mis cursos vacío invita a explorar los cursos del catálogo', async ({ page }) => {
  await simularCurso(page, false);
  await page.route(`**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`, (ruta) =>
    // Inscrito pero en 0 %: no cuenta como empezado.
    ruta.fulfill({ json: { modulos: [{ id_modulo: CURSO.id, porcentaje: 0 }] } }),
  );
  await page.goto('/#/educacion');
  const misCursos = page.getByRole('region', { name: 'Mis cursos' });
  await expect(misCursos.locator('app-estado-vacio')).toContainText('Aún no tienes cursos empezados.');
  await misCursos.getByRole('button', { name: 'Explorar cursos' }).click();
  await expect(page.getByRole('region', { name: 'Filtrar cursos' })).toBeFocused();
  await expect(page.getByRole('link', { name: CURSO.titulo, exact: true })).toBeVisible();
});

test('certificado muestra la banda y deja solo el diploma al imprimir', async ({ page }) => {
  await simularCurso(page, true);
  await page.goto(`${RUTA_CURSO}/certificado`);
  await expect(page.locator('.diploma[aria-busy="true"] app-esqueleto').first()).toBeVisible();
  await verificarBanda(page, CURSO.titulo);
  const diploma = page.getByRole('article', { name: NOMBRE });
  await expect(diploma).toContainText('25 de noviembre de 2026');
  await expect(diploma).toContainText(CURSO.instructor.nombre);
  await expect(page.getByRole('button', { name: 'Imprimir certificado' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Volver al curso' })).toBeVisible();
  await expect(page.locator('app-header')).toBeVisible();
  // El código se lee completo aunque sus signos se revuelvan al entrar; el sello es decorativo.
  await expect(diploma.locator('app-revuelto .visualmente-oculto')).toHaveText('CERT-PRUEBA');
  await expect(diploma.locator('.diploma__sello')).toHaveAttribute('aria-hidden', 'true');

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('app-banda-seccion')).toBeHidden();
  await expect(page.locator('app-header')).toBeHidden();
  await expect(page.locator('app-footer')).toBeHidden();
  await expect(diploma).toBeVisible();
  // Al imprimir no hay revelado ni sello animado: el diploma sale entero.
  await expect(diploma).toHaveCSS('animation-name', 'none');
  await expect(diploma).toHaveCSS('clip-path', 'none');
  await expect(diploma.locator('.diploma__sello')).toHaveCSS('animation-name', 'none');
});

test('clase muestra el avance en la banda y conserva el reproductor y el temario', async ({ page }) => {
  let responderClase!: () => void;
  const esperaClase = new Promise<void>((resolver) => {
    responderClase = resolver;
  });
  await simularCurso(page, false, () => esperaClase);
  try {
    await page.goto(`${RUTA_CURSO}/clase/${LECCIONES[0].id}`);
    await expect(page.locator('[aria-busy="true"] .sala .player')).toBeVisible();
  } finally {
    responderClase();
  }
  await verificarBanda(page, LECCIONES[0].titulo);
  await expect(page.locator('.player img')).toHaveAttribute('fetchpriority', 'high');
  await expect(page.locator('app-banda-seccion').getByRole('link', { name: CURSO.titulo })).toHaveAttribute('href', /\/educacion\/curso\/7$/);
  const avance = page.getByRole('meter', { name: 'Avance del curso' });
  await expect(avance).toHaveAttribute('aria-valuenow', '50');
  await page.getByRole('button', { name: 'Reproducir clase' }).click();
  await page.getByRole('button', { name: 'Pausar clase' }).click();
  await page.getByRole('button', { name: 'Marcar vista y continuar' }).click();

  await expect(page).toHaveURL(new RegExp(`/clase/${LECCIONES[1].id}$`));
  await expect(page.getByRole('heading', { level: 1, name: LECCIONES[1].titulo })).toBeVisible();
  await expect(avance).toHaveAttribute('aria-valuenow', '100');
  await expect(page.getByRole('button', { name: /Fija una meta/ })).toHaveAttribute('aria-current', 'page');
});
