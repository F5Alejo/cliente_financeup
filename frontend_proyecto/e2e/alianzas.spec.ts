import { expect, test } from '@playwright/test';
import { demorarMid, prepararFinanzas, USUARIO_PRUEBA } from './finanzas-fixtures';
import { nombresTransicionRepetidos, verificarAccesibilidad } from './accesibilidad';

const OFERTA = {
  id: 7,
  slug: 'fintech-luz',
  aliado: 'Fintech Luz',
  tipo: 'fintech',
  familia: 'tarjetas',
  categoria: 'Tarjeta digital',
  promesa: 'Tarjeta para compras en línea',
  descripcion: 'Conoce las condiciones para solicitar esta tarjeta.',
  tasa_desde: 18.5,
  monto_maximo: 0,
  plazo_maximo: 0,
  caracteristicas: ['Tarjeta virtual'],
  documentos: ['Documento de identidad'],
  cta_primaria: 'Solicitar tarjeta',
  cta_secundaria: 'Conocer el producto',
};
const RADICADO = 'SOL-PRUEBA';

test('de la oferta al detalle la portada viaja sin errores ni nombres de transición repetidos', async ({ page }) => {
  const errores: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errores.push(m.text()));
  page.on('pageerror', (e) => errores.push(e.message));
  await prepararFinanzas(page);
  await page.route('**/v1/ofertas', (ruta) => ruta.fulfill({ json: [OFERTA] }));
  await page.route(`**/v1/ofertas/${OFERTA.id}`, (ruta) => ruta.fulfill({ json: OFERTA }));

  await page.goto('/#/alianzas');
  const foto = page.locator('img.producto__foto');
  await expect(foto).toHaveCSS('view-transition-name', `oferta-${OFERTA.id}`);
  expect(await nombresTransicionRepetidos(page)).toEqual([]);
  await page.getByRole('button', { name: OFERTA.cta_secundaria }).click();

  await expect(page.getByRole('heading', { level: 1, name: OFERTA.promesa })).toBeVisible();
  await expect(page.locator('.lateral__foto')).toHaveCSS('view-transition-name', `oferta-${OFERTA.id}`);
  expect(await nombresTransicionRepetidos(page)).toEqual([]);
  expect(errores).toEqual([]);
});

test('vitrina, mis solicitudes y ficha muestran sus esqueletos hasta que llega el MID', async ({ page }) => {
  await prepararFinanzas(page);
  await page.route('**/v1/ofertas', async (ruta) => {
    await demorarMid();
    await ruta.fulfill({ json: [OFERTA] });
  });
  await page.route(`**/v1/solicitud-credito/usuario/${USUARIO_PRUEBA.id}`, async (ruta) => {
    await demorarMid();
    await ruta.fulfill({ json: [{
      id_solicitud: 1, radicado: RADICADO, producto: OFERTA.categoria, monto: 0,
      plazo_meses: 0, estado: 'nuevo', fecha_solicitud: '2026-11-25',
    }] });
  });
  await page.route(`**/v1/ofertas/${OFERTA.id}`, async (ruta) => {
    await demorarMid();
    await ruta.fulfill({ json: OFERTA });
  });

  await page.goto('/#/alianzas');
  await expect(page.locator('[aria-busy="true"] .producto--cargando').first()).toBeVisible();
  await expect(page.locator('.mis-solicitudes tbody[aria-busy="true"] app-esqueleto').first()).toBeVisible();
  await expect(page.getByRole('cell', { name: RADICADO })).toBeVisible();
  await expect(page.getByRole('heading', { name: OFERTA.promesa })).toBeVisible();
  await expect(page.locator('.producto__foto')).toHaveAttribute('fetchpriority', 'high');
  await verificarAccesibilidad(page);
  await page.getByRole('button', { name: OFERTA.cta_secundaria }).click();

  await expect(page.locator('[aria-busy="true"] .ficha-producto app-esqueleto').first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: OFERTA.promesa })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cómo funciona este producto' })).toBeVisible();
  await expect(page.locator('.lateral__foto')).toHaveAttribute('fetchpriority', 'high');
  await verificarAccesibilidad(page);
});

test('solicitud de alianza anuncia la carga y solo radica una vez', async ({ page }) => {
  await prepararFinanzas(page);
  await page.route(`**/v1/ofertas/${OFERTA.id}`, async (ruta) => {
    await demorarMid();
    await ruta.fulfill({ json: OFERTA });
  });
  let envios = 0;
  await page.route('**/v1/solicitud-credito', async (ruta) => {
    envios++;
    expect(ruta.request().method()).toBe('POST');
    expect(ruta.request().postDataJSON()).toMatchObject({
      id_usuario: USUARIO_PRUEBA.id,
      id_producto: OFERTA.id,
      acepta_terminos: true,
    });
    await demorarMid();
    await ruta.fulfill({ json: {
      id_solicitud: 1, radicado: RADICADO, producto: OFERTA.categoria,
      monto: 0, plazo_meses: 0, cuota_estimada: 0, estado: 'En estudio',
    } });
  });

  await page.goto(`/#/alianzas/producto/${OFERTA.id}/solicitud`);
  await expect(page.locator('[aria-busy="true"] .formulario app-esqueleto').first()).toBeVisible();
  await page.getByLabel('Nombre completo').fill('Ana Torres');
  await page.getByLabel('Número de documento').fill('1000000000');
  await page.getByLabel('Celular').fill('3001234567');
  await verificarAccesibilidad(page);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Ingreso mensual comprobable').fill('3000000');
  await verificarAccesibilidad(page);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox').check();
  await verificarAccesibilidad(page);

  const radicar = page.getByRole('button', { name: 'Radicar solicitud' });
  await radicar.click();
  await expect(radicar).toHaveAttribute('aria-busy', 'true');
  await expect(radicar).toBeDisabled();
  await page.locator('form.formulario').dispatchEvent('submit');

  await expect(page.getByText(RADICADO, { exact: true })).toBeVisible();
  await verificarAccesibilidad(page);
  expect(envios).toBe(1);
});
