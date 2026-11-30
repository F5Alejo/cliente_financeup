import { expect, test } from '@playwright/test';
import { verificarAccesibilidad } from './accesibilidad';

const ADMIN = {
  id: 20, token: 'token-admin-accesibilidad', nombre: 'Ana', apellido: 'Torres',
  email: 'admin@financeup.test', rol: 'admin', estado: 'activo', debeAceptarPolitica: false,
};
const ACTIVIDAD = {
  id: 1, fecha: '2026-11-25T14:00:00Z', admin: 'Ana Torres', modulo: 'Usuarios',
  titulo: 'Actualizó un usuario', detalle: 'Actualización de perfil', ip: '', resultado: 'Exitoso',
};

test.beforeEach(async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript((usuario) => sessionStorage.setItem('financeup_user', JSON.stringify(usuario)), ADMIN);
  const respuestas: Record<string, unknown> = {
    'admin/usuarios': [
      { id_usuario: 1, nombre: 'Usuario', apellido: 'de prueba', email: 'usuario@financeup.test', rol: 'user', estado: 'activo', fecha_registro: '2026-11-25' },
    ],
    'admin/actividad': [ACTIVIDAD],
    'admin/pqr': [{ id_pqr: 1, radicado: 'PQR-001', titulo: 'Consulta de prueba', prioridad: 'alta', estado: 'Abierta', fecha_creacion: '2026-11-25' }],
    'admin/finanzas': { movimientos: [], metas: [], inversiones: [] },
    'admin/roles': [
      { id: 1, nombre: 'Administrador', sistema: true, bloqueado: true, usuarios: 1, permisos: ['usuarios.ver', 'usuarios.editar'] },
      { id: 2, nombre: 'Asesor', sistema: false, bloqueado: false, usuarios: 0, permisos: ['usuarios.ver'] },
    ],
    'admin/permisos': [
      { id: 'usuarios', nombre: 'Usuarios', acciones: [{ id: 'ver', etiqueta: 'Ver' }, { id: 'editar', etiqueta: 'Editar usuarios' }] },
    ],
    [`perfil/${ADMIN.id}`]: {
      id_usuario: ADMIN.id, nombre: ADMIN.nombre, apellido: ADMIN.apellido, email: ADMIN.email,
      telefono: '', ciudad: 'Bogotá', direccion: '', fecha_nacimiento: '1990-10-11',
    },
    [`progreso-educativo/${ADMIN.id}`]: { modulos: [] },
  };
  await page.route('**/v1/**', (ruta) => {
    const recurso = new URL(ruta.request().url()).pathname.split('/v1/')[1];
    return ruta.fulfill({ json: respuestas[recurso] ?? [] });
  });
});

test('Dashboard: carga actividad y el menú se pliega con el teclado', async ({ page, isMobile }) => {
  if (isMobile) await page.addInitScript(() => localStorage.setItem('financeup_admin_sidebar', '1'));
  await page.goto('/#/admin');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText(ACTIVIDAD.titulo, { exact: true })).toBeVisible();
  await verificarAccesibilidad(page);

  const abrir = page.getByRole('button', { name: 'Abrir menú', exact: true });
  const menu = page.getByRole('complementary', { name: 'Navegación de administración' });
  const usuarios = menu.getByRole('link', { name: 'Usuarios', exact: true });
  if (isMobile) {
    await expect(menu).toBeHidden();
    await abrir.press('Enter');
    await expect(menu).toBeVisible();
    await expect(page.locator('.menu-movil')).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.getByRole('button', { name: 'Cerrar menú' })).toBeFocused();
    await verificarAccesibilidad(page);
    expect((await usuarios.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(abrir).toBeFocused();
    await abrir.click();
    await usuarios.click();
    await expect(page.getByRole('heading', { name: 'Usuarios', level: 1 })).toBeVisible();
    await expect(menu).toBeHidden();
  } else {
    await menu.getByRole('button', { name: 'Contraer menú lateral' }).click();
    await expect(usuarios).toBeVisible();
    await verificarAccesibilidad(page);
  }
});

test('Reportes: muestra indicadores del MID y cambia el tipo de reporte', async ({ page }) => {
  await page.goto('/#/admin/reportes');
  await expect(page.getByRole('heading', { name: 'Reportes', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generar reporte' })).toBeEnabled();
  await expect(page.getByRole('region', { name: 'Indicadores de Usuarios' })).toBeVisible();
  await verificarAccesibilidad(page);
  await page.getByRole('tab', { name: 'PQR', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Indicadores de PQR' })).toContainText('PQR recibidas');
  await verificarAccesibilidad(page);
});

test('Auditoría: muestra el registro y permite filtrar por módulo', async ({ page }) => {
  await page.goto('/#/admin/auditoria');
  await expect(page.getByRole('heading', { name: 'Auditoría', level: 1 })).toBeVisible();
  const tabla = page.getByRole('table', { name: 'Registro de acciones administrativas' });
  await expect(tabla.getByText(ACTIVIDAD.titulo)).toBeVisible();
  await page.getByLabel('Módulo', { exact: true }).selectOption(ACTIVIDAD.modulo);
  await expect(tabla.getByText(ACTIVIDAD.titulo)).toBeVisible();
  const region = page.getByRole('region', { name: 'Tabla de auditoría' });
  await region.focus();
  await expect(region).toBeFocused();
  expect(await region.evaluate((nodo) => nodo.scrollWidth)).toBeLessThanOrEqual(
    await region.evaluate((nodo) => nodo.clientWidth),
  );
  await verificarAccesibilidad(page);
});

test('Configuración: carga el perfil y el diálogo de sesiones restaura el foco', async ({ page }) => {
  await page.goto('/#/admin/configuracion');
  await expect(page.getByRole('heading', { name: 'Configuración', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Ciudad')).toHaveValue('Bogotá');
  await verificarAccesibilidad(page);
  await page.getByRole('button', { name: 'Seguridad' }).click();
  const abrir = page.getByRole('button', { name: 'Cerrar todas las sesiones' });
  await expect(abrir).toBeVisible();
  await verificarAccesibilidad(page);
  await abrir.click();
  const dialogo = page.getByRole('alertdialog', { name: 'Cerrar todas las sesiones' });
  await expect(dialogo).toBeVisible();
  await verificarAccesibilidad(page, dialogo);
  await page.keyboard.press('Escape');
  await expect(abrir).toBeFocused();
});

test('Roles: muestra la matriz editable y el formulario de alta', async ({ page }) => {
  await page.goto('/#/admin/roles');
  await expect(page.getByRole('heading', { name: 'Roles y permisos', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /^Asesor/ }).click();
  const matriz = page.getByRole('table', { name: 'Matriz de permisos del rol Asesor' });
  await expect(matriz.getByRole('checkbox', { name: 'Ver', exact: true })).toBeChecked();
  await verificarAccesibilidad(page);
  await page.getByRole('button', { name: 'Nuevo rol' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo rol' });
  await expect(dialogo.getByLabel('Nombre del rol')).toBeFocused();
  await verificarAccesibilidad(page, dialogo);
});
