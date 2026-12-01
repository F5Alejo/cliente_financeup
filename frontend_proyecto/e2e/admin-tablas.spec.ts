import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { verificarAccesibilidad } from './accesibilidad';

const ADMIN = {
  id: 20,
  token: 'token-admin-tablas',
  email: 'gerente@financeup.test',
  nombre: 'Gerente',
  rol: 'Gerente',
  roles: ['Gerente'],
  permisos: ['usuarios.ver', 'reportes.exportar'],
  estado: 'activo',
  debeAceptarPolitica: false,
};

const USUARIOS = [
  { id_usuario: 1, nombre: 'Zoe', apellido: 'Ruiz', email: 'zoe@financeup.test', rol: 'user', roles: ['Coordinación de acompañamiento financiero regional'], estado: 'activo', fecha_registro: '2026-11-20', ultima_sesion: null },
  { id_usuario: 2, nombre: 'Álvaro', apellido: 'Pérez', email: 'alvaro@financeup.test', rol: 'user', estado: 'activo', cedula: '12341234', fecha_registro: '2026-11-19', ultima_sesion: null },
  { id_usuario: 3, nombre: 'Beatriz', apellido: 'Gómez', email: 'beatriz@financeup.test', rol: 'user', estado: 'inactivo', fecha_registro: '2026-11-18', ultima_sesion: '2026-11-21' },
];

async function conSesion(page: Page, permisos = ADMIN.permisos) {
  await page.addInitScript((usuario) => sessionStorage.setItem('financeup_user', JSON.stringify(usuario)), { ...ADMIN, permisos });
  await page.route('**/v1/**', (ruta) => ruta.fulfill({ json: [] }));
  await page.route('**/v1/admin/usuarios', (ruta) => ruta.fulfill({ json: USUARIOS }));
  await page.route(`**/v1/progreso-educativo/${ADMIN.id}`, (ruta) => ruta.fulfill({ json: { modulos: [] } }));
}

test.beforeEach(async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 812 });
});

test('usuarios: ordena, busca y limpia desde el estado sin resultados', async ({ page }) => {
  await conSesion(page);
  await page.goto('/#/admin/usuarios');

  const tabla = page.getByRole('table', { name: 'Usuarios registrados en la plataforma' });
  const nombre = tabla.getByRole('columnheader', { name: 'Nombre', exact: true });
  const filas = tabla.locator('tbody tr');
  await expect(nombre).toHaveAttribute('aria-sort', 'ascending');
  await expect(filas).toHaveText([/Álvaro Pérez/, /Beatriz Gómez/, /Zoe Ruiz/]);

  const ordenar = nombre.getByRole('button', { name: 'Nombre' });
  await ordenar.click();
  await expect(nombre).toHaveAttribute('aria-sort', 'descending');
  await expect(filas).toHaveText([/Zoe Ruiz/, /Beatriz Gómez/, /Álvaro Pérez/]);
  await ordenar.click();
  await expect(nombre).toHaveAttribute('aria-sort', 'ascending');

  const buscar = page.getByRole('searchbox', { name: 'Buscar por nombre, correo o documento' });
  await buscar.fill('alvaro');
  await expect(filas).toHaveText([/Álvaro Pérez/]);
  await buscar.blur();
  await page.getByRole('button', { name: 'Exportar' }).click();
  const descarga = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'CSV (.csv)' }).click();
  const archivo = await descarga;
  const csv = await readFile(await archivo.path(), 'utf8');
  expect(csv).toContain('Álvaro Pérez');
  expect(csv).not.toContain('Zoe Ruiz');

  await buscar.fill('sin coincidencia');
  await expect(page.getByText('Ningún resultado para «sin coincidencia»')).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(buscar).toBeFocused();
  await expect(filas).toHaveCount(3);
});

test('usuarios: la tabla resulta accesible y en móvil muestra tarjetas sin scroll horizontal', async ({ page, isMobile }) => {
  await conSesion(page, [...ADMIN.permisos, 'usuarios.crear']);
  await page.goto('/#/admin/usuarios');
  const tabla = page.getByRole('table', { name: 'Usuarios registrados en la plataforma' });
  await expect(tabla.getByText('Álvaro Pérez')).toBeVisible();

  if (isMobile) {
    const fila = tabla.getByRole('row').filter({ hasText: 'Álvaro Pérez' });
    const correo = fila.getByRole('cell').filter({ hasText: 'alvaro@financeup.test' });
    await expect(correo.getByText('Correo', { exact: true })).toBeVisible();
    expect(await fila.evaluate((nodo) => getComputedStyle(nodo).display)).toBe('block');
  }

  await verificarAccesibilidad(page);
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await expect(dialogo).toBeVisible();
  await verificarAccesibilidad(page, dialogo);
});

test('alianzas: filtra las ofertas, mantiene la selección al volver y abre el formulario', async ({ page }) => {
  await conSesion(page, ['alianzas.ver', 'alianzas.editar']);
  await page.route('**/v1/ofertas', (ruta) => ruta.fulfill({ json: [
    { id: 1, aliado: 'Banco Claro', familia: 'creditos', categoria: 'Crédito personal', usuarios: 3 },
    { id: 2, aliado: 'Caja Norte', familia: 'ahorro', categoria: 'Cuenta de ahorro', usuarios: 12 },
  ] }));
  await page.route('**/v1/admin/solicitudes-credito', (ruta) => ruta.fulfill({ json: [
    { id_solicitud: 1, radicado: 'SOL-001', nombre: 'Ana', producto: 'Crédito personal', monto: 2000000, fecha: '2026-11-25', estado: 'nuevo' },
  ] }));
  await page.goto('/#/admin/alianzas');

  const familia = page.getByLabel('Filtrar por familia');
  await familia.selectOption('Ahorro');
  const ofertas = page.getByRole('table', { name: 'Ofertas de aliados' });
  await expect(ofertas.locator('tbody tr')).toHaveCount(1);
  await expect(ofertas.getByText('Caja Norte')).toBeVisible();
  await verificarAccesibilidad(page);

  await page.getByRole('tab', { name: /Solicitudes/ }).click();
  const solicitudes = page.getByRole('table', { name: 'Solicitudes recibidas' });
  await expect(solicitudes.getByRole('cell').filter({ hasText: /\$\s*2\.000\.000/ })).toBeVisible();
  await verificarAccesibilidad(page);
  await page.getByRole('tab', { name: /Ofertas/ }).click();
  await expect(familia).toHaveValue('Ahorro');

  const acciones = ofertas.getByRole('button', { name: 'Acciones de Caja Norte' });
  await acciones.scrollIntoViewIfNeeded();
  await acciones.click();
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  const formulario = page.getByRole('dialog', { name: 'Editar oferta' });
  await expect(formulario.getByLabel('Nombre del producto')).toHaveValue('Cuenta de ahorro');
  await verificarAccesibilidad(page, formulario);
  await page.keyboard.press('Escape');
  await expect(acciones).toBeFocused();
});

test('educación: busca por escuela y abre el curso correcto para editar', async ({ page }) => {
  await conSesion(page, ['cursos.ver', 'cursos.editar']);
  await page.route('**/v1/cursos', (ruta) => ruta.fulfill({ json: [
    { id: 1, nombre: 'Ahorro', cursos: [{ id: 1, titulo: 'Presupuesto mensual', imagen: '', nivel: 'basico', estudiantes: 12 }] },
    { id: 2, nombre: 'Crédito', cursos: [{ id: 2, titulo: 'Cuotas e intereses', imagen: '', nivel: 'intermedio', estudiantes: 5 }] },
  ] }));
  await page.goto('/#/admin/educacion');

  const tabla = page.getByRole('table', { name: 'Cursos de la plataforma' });
  await expect(tabla.locator('tbody tr')).toHaveCount(2);
  await verificarAccesibilidad(page);
  const buscar = page.getByLabel('Buscar por curso o escuela');
  await buscar.fill('credito');
  await expect(tabla.locator('tbody tr')).toHaveText([/Cuotas e intereses/]);
  await buscar.blur();
  const acciones = tabla.getByRole('button', { name: 'Acciones del curso Cuotas e intereses' });
  await acciones.evaluate((boton) => boton.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await acciones.click();
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  const formulario = page.getByRole('dialog', { name: 'Editar curso' });
  await expect(formulario.getByLabel('Título del curso')).toHaveValue('Cuotas e intereses');
  await verificarAccesibilidad(page, formulario);
});

test('PQR: filtra por estado y abre la conversación de la fila visible', async ({ page }) => {
  await conSesion(page, ['pqr.ver', 'pqr.responder']);
  const cerrada = { id_pqr: 2, radicado: 'PQR-002', titulo: 'Confirmación de trámite', tipo: 'peticion', prioridad: 'media', estado: 'Cerrada', fecha_creacion: '2026-11-21' };
  const abierta = { id_pqr: 1, radicado: 'PQR-001', titulo: 'Seguimiento de un reclamo', tipo: 'reclamo', prioridad: 'alta', estado: 'Abierta', fecha_creacion: '2026-11-20' };
  await page.route('**/v1/admin/pqr', (ruta) => ruta.fulfill({ json: [abierta, cerrada] }));
  await page.route('**/v1/pqr/radicado/PQR-002', (ruta) => ruta.fulfill({ json: { ...cerrada, respuestas: [
    { autor: 'Soporte', mensaje: 'El trámite ya está cerrado.', fecha: '2026-11-22' },
  ] } }));
  await page.goto('/#/admin/pqr');

  const tabla = page.getByRole('table', { name: 'PQR recibidas' });
  await expect(tabla.locator('tbody tr')).toHaveCount(2);
  await verificarAccesibilidad(page);
  const resueltas = page.getByRole('group', { name: 'Filtrar por estado' }).getByRole('button', { name: /Resueltas/ });
  await resueltas.click();
  await expect(resueltas).toHaveAttribute('aria-pressed', 'true');
  await expect(tabla.locator('tbody tr')).toHaveText([/PQR-002/]);
  const acciones = tabla.getByRole('button', { name: 'Acciones de la PQR PQR-002' });
  await acciones.scrollIntoViewIfNeeded();
  await acciones.click();
  await page.getByRole('menuitem', { name: 'Ver detalle y responder' }).click();
  const detalle = page.getByRole('dialog', { name: 'Confirmación de trámite' });
  await expect(detalle.getByText('El trámite ya está cerrado.')).toBeVisible();
  await expect(detalle.getByLabel('Mensaje para el cliente')).toBeVisible();
  await verificarAccesibilidad(page, detalle);
});
