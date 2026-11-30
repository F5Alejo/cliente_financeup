import { expect, test, type Page } from '@playwright/test';

/**
 * Roles del panel: cada quien ve y hace solo lo que le dan sus permisos.
 * La sesión se deja en sessionStorage (como la guarda el login) y el MID se simula con page.route.
 */

// Mismos permisos que tiene el rol Gerente en la base
const GERENTE = {
  id: 20,
  token: 'token-gerente',
  email: 'gerente@financeup.test',
  nombre: 'Fabián',
  apellido: 'Barreto',
  rol: 'Gerente',
  roles: ['Gerente'],
  permisos: [
    'alianzas.aprobar',
    'alianzas.ver',
    'finanzas.editar',
    'finanzas.ver',
    'pqr.ver',
    'reportes.exportar',
    'reportes.ver',
    'usuarios.ver',
  ],
  estado: 'activo',
  debeAceptarPolitica: false,
};

// El Asesor no tiene reportes.exportar ni alianzas.aprobar
const ASESOR = {
  ...GERENTE,
  id: 21,
  token: 'token-asesor',
  nombre: 'Johan',
  rol: 'Asesor',
  roles: ['Asesor'],
  permisos: ['alianzas.editar', 'alianzas.ver', 'cursos.ver', 'pqr.responder', 'pqr.ver', 'usuarios.ver'],
};

const SOLICITUDES = [
  { id_solicitud: 5, radicado: 'SOL-559382', nombre: 'Ana Gómez', correo: 'ana@financeup.test', producto: 'Crédito libre inversión', aliado: 'Banco Andino', monto: 5000000, plazo_meses: 24, fecha: '2026-11-25', estado: 'nuevo' },
  { id_solicitud: 1, radicado: 'SOL-104233', nombre: 'Luis Pérez', correo: 'luis@financeup.test', producto: 'Tarjeta digital', aliado: 'Fintech Luz', monto: 2000000, plazo_meses: 12, fecha: '2026-11-20', estado: 'aprobado' },
];

async function conSesion(page: Page, usuario: typeof GERENTE) {
  await page.addInitScript((u) => sessionStorage.setItem('financeup_user', JSON.stringify(u)), usuario);
  // Lo que no se simula abajo responde vacío, así ninguna pantalla espera al backend
  await page.route('**/v1/**', (ruta) => ruta.fulfill({ json: [] }));
  await page.route(`**/v1/progreso-educativo/${usuario.id}`, (ruta) =>
    ruta.fulfill({ json: { modulos: [] } }),
  );
}

function menu(page: Page) {
  return page.getByRole('complementary', { name: 'Navegación de administración' });
}

async function abrirMenuEnMovil(page: Page) {
  const abrir = page.getByRole('button', { name: 'Abrir menú' });
  if (await abrir.isVisible()) await abrir.click();
}

test('gerente: el menú solo trae las pantallas de sus permisos', async ({ page }) => {
  await conSesion(page, GERENTE);
  await page.goto('/#/admin');
  await abrirMenuEnMovil(page);

  for (const visible of ['Usuarios', 'Finanzas', 'Alianzas', 'PQR / Soporte', 'Reportes', 'Auditoría']) {
    await expect(menu(page).getByRole('link', { name: visible, exact: true })).toBeVisible();
  }
  for (const oculta of ['Roles y permisos', 'Configuración', 'Educación']) {
    await expect(menu(page).getByRole('link', { name: oculta, exact: true })).toHaveCount(0);
  }
});

test('gerente: entrar por la URL a una pantalla sin permiso lo devuelve al dashboard', async ({ page }) => {
  await conSesion(page, GERENTE);
  for (const ruta of ['roles', 'configuracion', 'educacion']) {
    await page.goto(`/#/admin/${ruta}`);
    await expect(page).toHaveURL(/#\/admin$/);
  }
});

test('gerente: ve usuarios y puede exportar, pero no crear', async ({ page }) => {
  await conSesion(page, GERENTE);
  await page.goto('/#/admin/usuarios');
  await expect(page.getByRole('button', { name: 'Exportar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toHaveCount(0);
});

test('asesor: sin reportes.exportar no ve los botones de exportar', async ({ page }) => {
  await conSesion(page, ASESOR);
  await page.goto('/#/admin/usuarios');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar' })).toHaveCount(0);
});

test('gerente: aprueba una solicitud en estudio y la decidida no trae acciones', async ({ page }) => {
  await conSesion(page, GERENTE);
  await page.route('**/v1/admin/solicitudes-credito', (ruta) => ruta.fulfill({ json: SOLICITUDES }));
  let cuerpo: Record<string, unknown> = {};
  await page.route('**/v1/admin/solicitudes-credito/5', async (ruta) => {
    cuerpo = ruta.request().postDataJSON();
    await ruta.fulfill({ json: { id_solicitud: 5, radicado: 'SOL-559382', estado: 'aprobado' } });
  });

  await page.goto('/#/admin/alianzas');
  await page.getByRole('tab', { name: /Solicitudes/ }).click();

  await expect(page.getByRole('button', { name: 'Decidir la solicitud SOL-104233' })).toHaveCount(0);
  // El menú se cierra al desplazar la página, así que primero lleva la fila a la vista.
  const decidir = page.getByRole('button', { name: 'Decidir la solicitud SOL-559382' });
  await decidir.scrollIntoViewIfNeeded();
  await expect(decidir).toBeInViewport({ ratio: 1 });
  await decidir.click();
  await page.getByRole('menuitem', { name: 'Aprobar' }).click();

  const fila = page.getByRole('row').filter({ hasText: 'SOL-559382' });
  await expect(fila.getByText('Aprobado')).toBeVisible();
  expect(cuerpo).toEqual({ estado: 'aprobado' });
  await expect(decidir).toHaveCount(0);
});

test('asesor: ve las solicitudes pero no puede aprobarlas', async ({ page }) => {
  await conSesion(page, ASESOR);
  await page.route('**/v1/admin/solicitudes-credito', (ruta) => ruta.fulfill({ json: SOLICITUDES }));
  await page.goto('/#/admin/alianzas');
  await page.getByRole('tab', { name: /Solicitudes/ }).click();
  await expect(page.getByRole('row').filter({ hasText: 'SOL-559382' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Decidir la solicitud/ })).toHaveCount(0);
});
