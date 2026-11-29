import { expect, test, type Page } from '@playwright/test';

/**
 * Finanzas, Metas e Inversiones del panel: muestran lo que registraron los usuarios
 * (GET /v1/admin/finanzas) y son solo lectura. El MID se simula con page.route.
 */

const GERENTE = {
  id: 20,
  token: 'token-gerente',
  email: 'gerente@financeup.test',
  nombre: 'Fabián',
  apellido: 'Barreto',
  rol: 'Gerente',
  roles: ['Gerente'],
  permisos: ['finanzas.editar', 'finanzas.ver', 'reportes.exportar', 'reportes.ver'],
  estado: 'activo',
  debeAceptarPolitica: false,
};

const FINANZAS = {
  movimientos: [
    { id: 1, usuario: 'Ana Gómez', fecha: '2026-11-20', concepto: 'Salario noviembre', categoria: 'Salario', tipo: 'ingreso', valor: 3200000 },
    { id: 2, usuario: 'Luis Pérez', fecha: '2026-11-21', concepto: 'Mercado', categoria: '', tipo: 'gasto', valor: 250000 },
  ],
  metas: [
    { id: 1, usuario: 'Ana Gómez', nombre: 'Viaje a Cartagena', actual: 1500000, objetivo: 3000000 },
    { id: 2, usuario: 'Luis Pérez', nombre: 'Fondo de emergencia', actual: 2000000, objetivo: 2000000 },
  ],
  inversiones: [
    { id: 1, usuario: 'Ana Gómez', nombre: 'CDT a 6 meses', monto: 5000000, rendimiento: 250000 },
    { id: 2, usuario: 'Luis Pérez', nombre: 'Acciones', monto: 1000000, rendimiento: -50000 },
  ],
};

async function conSesion(page: Page, respuesta: unknown = FINANZAS, estado = 200) {
  await page.addInitScript((u) => sessionStorage.setItem('financeup_user', JSON.stringify(u)), GERENTE);
  await page.route('**/v1/**', (ruta) => ruta.fulfill({ json: [] }));
  await page.route('**/v1/admin/finanzas', (ruta) => ruta.fulfill({ status: estado, json: respuesta }));
}

function tabla(page: Page) {
  return page.getByRole('table');
}

test('finanzas: lista los movimientos de los usuarios sin botones para crear ni editar', async ({ page }) => {
  await conSesion(page);
  await page.goto('/#/admin/finanzas');

  await expect(tabla(page).getByText('Salario noviembre')).toBeVisible();
  await expect(tabla(page).getByText('Mercado')).toBeVisible();
  // La columna de categoría se oculta en móvil, por eso solo se pide que exista
  await expect(tabla(page).getByText('Sin categoría')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Nuevo movimiento' })).toHaveCount(0);
});

test('metas: calcula el avance y separa las cumplidas', async ({ page }) => {
  await conSesion(page);
  await page.goto('/#/admin/metas');

  await expect(tabla(page).getByText('50%')).toBeVisible();
  await page.getByRole('tab', { name: /Cumplidas/ }).click();
  await expect(tabla(page).getByText('Fondo de emergencia')).toBeVisible();
  await expect(tabla(page).getByText('Viaje a Cartagena')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nueva meta' })).toHaveCount(0);
});

test('inversiones: calcula la rentabilidad y filtra las que van en pérdida', async ({ page }) => {
  await conSesion(page);
  await page.goto('/#/admin/inversiones');

  await expect(tabla(page).getByText('CDT a 6 meses')).toBeVisible();
  await page.getByRole('tab', { name: /Con pérdida/ }).click();
  await expect(tabla(page).getByText('Acciones')).toBeVisible();
  await expect(tabla(page).getByText('CDT a 6 meses')).toHaveCount(0);
  await expect(tabla(page).getByText('-5%')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nueva inversión' })).toHaveCount(0);
});

test('si el MID falla, la pantalla lo dice y deja reintentar', async ({ page }) => {
  await conSesion(page, { error: 'falló' }, 500);
  await page.goto('/#/admin/metas');

  await expect(page.getByText('No pudimos cargar las metas.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Intentar de nuevo' })).toBeVisible();
});
