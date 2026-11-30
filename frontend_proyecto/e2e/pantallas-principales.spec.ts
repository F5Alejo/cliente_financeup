import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { prepararFinanzas, USUARIO_PRUEBA } from './finanzas-fixtures';

const curso = {
  id: 7,
  slug: 'presupuesto-personal',
  titulo: 'Presupuesto personal',
  imagen: 'assets/img/educacion/presupuesto.webp',
  nivel: 'basico',
  formato: 'video',
  duracion: '15 minutos',
  descripcion: 'Aprende a distribuir tus ingresos.',
  instructor: { nombre: 'Laura Gómez', iniciales: 'LG' },
};

const lecciones = [
  { id: 71, titulo: 'Identifica tus ingresos', tipo: 'video', duracion_min: 8, completada: true },
  { id: 72, titulo: 'Organiza tus gastos', tipo: 'lectura', duracion_min: 7, completada: false },
];

async function verificarPagina(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const graves = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

async function simularFinanzasVacias(page: Page): Promise<void> {
  await prepararFinanzas(page);
  const id = USUARIO_PRUEBA.id;
  await page.route(`**/v1/movimientos/usuario/${id}`, (ruta) => ruta.fulfill({ json: [] }));
  await page.route(`**/v1/metas/usuario/${id}`, (ruta) => ruta.fulfill({ json: { metas: [] } }));
  await page.route(`**/v1/inversiones/usuario/${id}`, (ruta) =>
    ruta.fulfill({ json: { inversiones: [], grafica: [] } }),
  );
}

test('Primeros pasos espera todos los datos, muestra 0 de 4 y lleva al Libro Mayor', async ({ page }) => {
  await simularFinanzasVacias(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let responderAvance!: () => void;
  const esperaAvance = new Promise<void>((resolver) => { responderAvance = resolver; });
  await page.route(`**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`, async (ruta) => {
    await esperaAvance;
    await ruta.fulfill({ json: { modulos: [] } });
  });
  await page.goto('/#/finanzas');
  const pasos = page.getByRole('region', { name: 'Primeros pasos' });
  await expect(page.getByRole('region', { name: 'Últimos movimientos' }).locator('app-estado-vacio')).toBeVisible();
  await expect(pasos).toHaveCount(0);
  responderAvance();

  await expect(pasos.getByText('0 de 4')).toBeVisible();
  await expect(pasos.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
  await expect(pasos.getByRole('listitem')).toHaveCount(4);
  const actual = pasos.locator('li[aria-current="step"]');
  await expect(actual).toHaveText(/Registrar tu primer movimiento/);
  await verificarPagina(page);
  await actual.getByRole('link', { name: 'Ir al Libro Mayor' }).click();
  await expect(page).toHaveURL(/#\/libro-mayor$/);
  const estado = page.locator('.bloque--movimientos app-estado-vacio');
  await expect(estado).toContainText('Aún no tienes movimientos.');
  await estado.getByRole('button', { name: 'Registrar el primero' }).click();
  await expect(page.getByRole('dialog', { name: 'Nuevo movimiento' }).getByLabel('¿Cuánto gastaste?')).toBeFocused();
});

test('Ocultar Primeros pasos conserva la preferencia al recargar', async ({ page }) => {
  await simularFinanzasVacias(page);
  await page.goto('/#/finanzas');
  const pasos = page.getByRole('region', { name: 'Primeros pasos' });
  await expect(pasos.getByText('0 de 4')).toBeVisible();
  await pasos.getByRole('button', { name: 'Ocultar primeros pasos' }).click();
  await expect(pasos).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Resumen del mes' })).toBeFocused();

  const avance = page.waitForResponse(`**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`);
  await page.reload();
  await avance;
  await expect(page.getByRole('region', { name: 'Últimos movimientos' }).locator('app-estado-vacio')).toBeVisible();
  await expect(pasos).toHaveCount(0);
});

test('Finanzas presenta cinco tarjetas con las cifras y los movimientos del MID', async ({
  page,
  isMobile,
}) => {
  await prepararFinanzas(page);
  await page.clock.setFixedTime(new Date('2026-11-25T15:00:00Z'));
  const movimientos = [
    { concepto: 'Salario', categoria: 'Salario', tipo: 'ingreso', valor: 2200000 },
    { concepto: 'Mercado', categoria: 'Alimentación', tipo: 'gasto', valor: 300000 },
    { concepto: 'Transporte', categoria: 'Transporte', tipo: 'gasto', valor: 80000 },
    { concepto: 'Internet', categoria: 'Servicios', tipo: 'gasto', valor: 70000 },
    { concepto: 'Electricidad', categoria: 'Servicios', tipo: 'gasto', valor: 40000 },
    { concepto: 'Farmacia', categoria: 'Salud', tipo: 'gasto', valor: 35000 },
  ].map((movimiento, i) => ({ ...movimiento, id: i + 1, fecha: `2026-11-${25 - i}` }));
  await page.route(`**/v1/movimientos/usuario/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: movimientos }),
  );
  const metas = [
    { nombre: 'Curso de cocina', porcentaje: 20 },
    { nombre: 'Fondo de emergencia', porcentaje: 90 },
    { nombre: 'Viaje', porcentaje: 78 },
    { nombre: 'Retiro', porcentaje: 68 },
    { nombre: 'Bicicleta', porcentaje: 100 },
  ].map((meta, i) => ({
    ...meta,
    id: i + 1,
    icono: 'target',
    actual: meta.porcentaje * 5000,
    objetivo: 500000,
    cumplida: meta.porcentaje === 100,
  }));
  await page.route(`**/v1/metas/usuario/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: { metas } }),
  );
  await page.route(`**/v1/inversiones/usuario/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({
      json: {
        inversiones: [{ id: 1, nombre: 'CDT', monto: 1000000, rendimiento: 50000 }],
        grafica: [
          { fecha: '2026-06-01', valor: 1000000 },
          { fecha: '2026-11-01', valor: 1050000 },
        ],
      },
    }),
  );
  const rutaAvance = `**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`;
  await page.route(rutaAvance, (ruta) =>
    ruta.fulfill({ json: { modulos: [{ id_modulo: curso.id, porcentaje: 100 }] } }),
  );

  const avance = page.waitForResponse(rutaAvance);
  await page.goto('/#/finanzas');
  await avance;
  const resumen = page.getByRole('region', { name: 'Resumen del mes' });
  await expect(resumen.locator('app-columnas')).toBeVisible();
  await expect(resumen).toContainText('2.200.000');
  const gastos = page.getByRole('region', { name: 'Gastos por categoría' });
  await expect(gastos.locator('app-barra-partes')).toBeVisible();
  await expect(gastos).toContainText('Alimentación');
  const metasCercanas = page.getByRole('region', { name: 'Metas más cercanas' });
  await expect(metasCercanas.locator('.meta__nombre')).toHaveText([
    'Fondo de emergencia',
    'Viaje',
    'Retiro',
  ]);
  await expect(metasCercanas.locator('.medidor--plano')).toHaveCount(3);
  await expect(page.getByRole('region', { name: 'Portafolio' })).toContainText('1.050.000');
  const ultimos = page.getByRole('region', { name: 'Últimos movimientos' });
  await expect(ultimos.getByRole('listitem')).toHaveCount(5);
  await expect(ultimos.getByRole('listitem').first()).toContainText('Salario');
  await expect(ultimos.getByRole('link', { name: 'Ver todos' })).toHaveAttribute(
    'href',
    '#/libro-mayor',
  );
  await expect(page.locator('app-banda-seccion .banda__acento')).toHaveText('finanzas.');
  await expect(page.getByRole('region', { name: 'Primeros pasos' })).toHaveCount(0);

  const columnas = await page
    .locator('.panel')
    .evaluate((panel) => getComputedStyle(panel).gridTemplateColumns.split(' ').length);
  expect(columnas).toBe(isMobile ? 1 : 12);
  if (!isMobile) {
    await resumen.hover();
    await expect(resumen).toHaveCSS('background-image', /radial-gradient/);
    expect(await resumen.evaluate((tarjeta) => tarjeta.style.getPropertyValue('--x'))).not.toBe('');
  }
  await verificarPagina(page);
});

test('Educación reanuda la clase pendiente y filtra el catálogo con chips', async ({
  page,
  isMobile,
}) => {
  await prepararFinanzas(page);
  await page.route('**/v1/cursos', (ruta) =>
    ruta.fulfill({
      json: [
        { id: 1, slug: 'finanzas-personales', nombre: 'Finanzas personales', cursos: [curso] },
      ],
    }),
  );
  await page.route(`**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: { modulos: [{ id_modulo: curso.id, porcentaje: 50 }] } }),
  );
  await page.route(`**/v1/cursos/${curso.id}?usuario=${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: { ...curso, progreso: 50, lecciones } }),
  );
  await page.route('**/v1/clase/72', (ruta) =>
    ruta.fulfill({
      json: { ...lecciones[1], id_curso: 7, numero: 2, contenido: 'Identifica tus gastos fijos.' },
    }),
  );

  await page.goto('/#/educacion');
  const continuar = page.getByRole('region', { name: 'Continúa donde quedaste' });
  await expect(continuar).toContainText(curso.titulo);
  await expect(continuar).toContainText(lecciones[1].titulo);
  await expect(continuar.getByRole('meter')).toHaveAttribute('aria-valuenow', '50');
  const nivel = page.getByRole('group', { name: 'Nivel' }).getByRole('button', { name: 'Básico' });
  await nivel.click();
  await expect(nivel).toHaveAttribute('aria-pressed', 'true');

  const tarjetaCurso = page.locator('.pista .curso.tarjeta-foco').filter({
    has: page.getByRole('link', { name: curso.titulo, exact: true }),
  });
  const enlaceCurso = tarjetaCurso.getByRole('link', { name: curso.titulo, exact: true });
  await enlaceCurso.focus();
  const lamina = () =>
    enlaceCurso.evaluate(
      (enlace) => getComputedStyle(enlace.closest('.curso-marco')!, '::before').transform,
    );
  await expect.poll(lamina).not.toBe('none');
  if (!isMobile) {
    await tarjetaCurso.hover();
    await expect(tarjetaCurso).toHaveCSS('background-image', /radial-gradient/);
  }
  await verificarPagina(page);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(lamina).toBe('none');
  await expect(tarjetaCurso).toHaveCSS('background-image', 'none');
  await continuar.getByRole('link', { name: 'Reanudar clase' }).click();
  await expect(page).toHaveURL(/#\/educacion\/curso\/7\/clase\/72$/);
});

test('Alianzas destaca una sola tasa y alinea las condiciones de cada producto', async ({
  page,
  isMobile,
}) => {
  await prepararFinanzas(page);
  await page.route(`**/v1/solicitud-credito/usuario/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: [] }),
  );
  await page.route('**/v1/ofertas', (ruta) =>
    ruta.fulfill({
      json: [
        {
          id: 1,
          aliado: 'Aliado Norte',
          familia: 'creditos',
          promesa: 'Crédito personal',
          tasa_desde: 16,
        },
        {
          id: 2,
          aliado: 'Aliado Sur',
          familia: 'tarjetas',
          promesa: 'Tarjeta clásica',
          tasa_desde: 11.25,
        },
        {
          id: 3,
          aliado: 'Aliado Centro',
          familia: 'creditos',
          promesa: 'Crédito educativo',
          tasa_desde: 14,
        },
      ].map((oferta) => ({
        ...oferta,
        descripcion: 'Consulta las condiciones del aliado.',
        monto_maximo: 1500000,
        plazo_maximo: 12,
        aprobacion: 'Inmediata',
      })),
    }),
  );

  await page.goto('/#/alianzas');
  const ganadora = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'Tarjeta clásica' }) });
  await expect(page.getByText('Menor tasa', { exact: true })).toHaveCount(1);
  await expect(ganadora.getByText('Menor tasa')).toBeVisible();
  await expect(ganadora.locator('.ficha dd.cifra')).toHaveText([
    '11,25 % E.A.',
    'Hasta 12 meses',
    /1\.500\.000/,
  ]);
  expect(
    await ganadora
      .locator('.ficha dt')
      .evaluateAll(
        (etiquetas) =>
          new Set(etiquetas.map((etiqueta) => etiqueta.getBoundingClientRect().top)).size,
      ),
  ).toBe(1);
  if (!isMobile) {
    await ganadora.hover();
    await expect(ganadora).toHaveCSS('background-image', /radial-gradient/);
  }
  await verificarPagina(page);

  const creditos = page
    .getByRole('group', { name: 'Tipo de producto' })
    .getByRole('button', { name: /Créditos/ });
  await creditos.click();
  await expect(creditos).toHaveAttribute('aria-pressed', 'true');
  await expect(ganadora).toHaveCount(0);
  await expect(
    page.getByRole('table', { name: 'Compara los productos de Créditos' }),
  ).toBeVisible();

  await page.keyboard.press('Control+k');
  const consulta = page.getByRole('combobox', { name: 'Buscar una acción' });
  await consulta.fill('Mis solicitudes');
  await consulta.press('Enter');
  await expect(page).toHaveURL(/#\/alianzas#mis-solicitudes$/);
  const solicitudes = page.getByRole('region', { name: 'Mis solicitudes' });
  await expect(solicitudes).toBeInViewport();
  await expect(solicitudes.locator('app-estado-vacio')).toContainText('Aún no has radicado solicitudes de productos.');
  await verificarPagina(page);
  await solicitudes.getByRole('button', { name: 'Explorar productos' }).click();
  await expect(page.getByRole('searchbox', { name: 'Buscar productos' })).toBeFocused();
  await expect(ganadora).toBeVisible();
});

test('la paleta abre desde el encabezado, restaura el foco y navega con el teclado', async ({
  page,
}) => {
  await prepararFinanzas(page);
  await page.route('**/v1/preguntas-frecuentes', (ruta) => ruta.fulfill({ json: [] }));
  await page.route(`**/v1/metas/usuario/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: { metas: [] } }),
  );
  await page.goto('/#/centro-ayuda');

  const boton = page.getByRole('button', { name: 'Acciones rápidas' });
  const dialogo = page.getByRole('dialog', { name: 'Acciones rápidas' });
  const caja = dialogo.getByRole('combobox', { name: 'Buscar una acción' });
  await expect(boton.locator('kbd')).toHaveText('Ctrl K');
  await boton.click();
  await expect(caja).toBeFocused();
  await verificarPagina(page);
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  await expect(boton).toBeFocused();

  const buscador = page.getByRole('searchbox', { name: 'Buscar en preguntas frecuentes' });
  await buscador.focus();
  await page.keyboard.press('Meta+k');
  await expect(caja).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(buscador).toBeFocused();

  await page.keyboard.press('Control+k');
  await expect(caja).toBeFocused();
  await caja.press('ArrowDown');
  await caja.press('ArrowDown');
  await expect(dialogo.getByRole('option', { name: 'Nueva meta', selected: true })).toBeVisible();
  await caja.press('Enter');
  await expect(page).toHaveURL(/#\/metas$/);
  await expect(dialogo).toHaveCount(0);
});
