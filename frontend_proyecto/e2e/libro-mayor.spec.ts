import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Movimiento } from '../src/app/services/finanzas';
import { prepararFinanzas, USUARIO_PRUEBA } from './finanzas-fixtures';

/**
 * El Libro Mayor lee y guarda los movimientos en el MID. Cada prueba simula
 * ese servicio con page.route y conserva sus propios datos al recargar la página.
 * Los recorridos corren en escritorio y móvil.
 */

const RUTA_LISTA = `/v1/movimientos/usuario/${USUARIO_PRUEBA.id}`;
const MERCADO = { id: 3, concepto: 'Mercado de prueba' };
const ERROR_MID = 'El servicio no respondio';

async function simularMovimientos(page: Page) {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
  const [anio, mes, dia] = hoy.split('-');
  const fechaDelMes = (diasAtras: number) =>
    `${anio}-${mes}-${String(Math.max(1, Number(dia) - diasAtras)).padStart(2, '0')}`;
  const movimientos: Movimiento[] = [
    { id: 1, fecha: fechaDelMes(2), concepto: 'Salario de prueba', categoria: 'Salario', tipo: 'ingreso', valor: 3_000_000, metodoPago: 'Transferencia' },
    { id: 2, fecha: fechaDelMes(1), concepto: 'Arriendo de prueba', categoria: 'Vivienda', tipo: 'gasto', valor: 1_200_000, metodoPago: 'Transferencia' },
    { ...MERCADO, fecha: fechaDelMes(0), categoria: 'Alimentación', tipo: 'gasto', valor: 150_000, metodoPago: 'Efectivo' },
  ];
  let siguienteId = 4;

  await page.route(/\/v1\/movimientos(?:\/.*)?$/, (ruta) => {
    const peticion = ruta.request();
    const metodo = peticion.method();
    const camino = new URL(peticion.url()).pathname;

    if (metodo === 'GET' && camino === RUTA_LISTA) {
      return ruta.fulfill({ json: movimientos });
    }
    if (metodo === 'POST' && camino === '/v1/movimientos') {
      const nuevo = { ...peticion.postDataJSON(), id: siguienteId++ } as Movimiento;
      movimientos.push(nuevo);
      return ruta.fulfill({ status: 201, json: nuevo });
    }

    const id = Number(camino.match(/^\/v1\/movimientos\/(\d+)$/)?.[1]);
    const indice = movimientos.findIndex((movimiento) => movimiento.id === id);
    if (indice >= 0 && metodo === 'PUT') {
      const editado = { ...peticion.postDataJSON(), id } as Movimiento;
      movimientos[indice] = editado;
      return ruta.fulfill({ json: editado });
    }
    if (indice >= 0 && metodo === 'DELETE') {
      movimientos.splice(indice, 1);
      return ruta.fulfill({ json: { mensaje: 'Movimiento eliminado', id } });
    }
    return ruta.fulfill({ status: 404, json: { error: 'Ruta o movimiento no encontrado' } });
  });
}

/** "$ 1.850.000" → 1850000 */
function aPesos(texto: string): number {
  return Number(texto.replace(/\D/g, '')) || 0;
}

/** Lee las cifras de la banda. El saldo lleva signo: "Quedó" suma y "Faltó" resta. */
async function leerBanda(page: Page) {
  const cifras = page.locator('.banda-cifras');
  const entro = aPesos(await cifras.locator('div', { hasText: 'Entró' }).locator('dd').innerText());
  const saldoDiv = cifras.locator('div').nth(2);
  const etiqueta = await saldoDiv.locator('dt').innerText();
  const saldo = aPesos(await saldoDiv.locator('dd').innerText()) * (etiqueta.startsWith('Faltó') ? -1 : 1);
  return { entro, saldo };
}

test.beforeEach(async ({ page }) => {
  await prepararFinanzas(page);
  await simularMovimientos(page);
});

async function abrirLibroMayor(page: Page) {
  await page.goto('/#/libro-mayor');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: MERCADO.concepto })).toBeVisible();
}

test('registrar un ingreso actualiza el saldo y conserva la fila al recargar', async ({ page }) => {
  await abrirLibroMayor(page);
  const antes = await leerBanda(page);
  const concepto = 'Bono de prueba e2e';
  const importe = 1_250_000;

  const abrir = page.getByRole('button', { name: 'Nuevo movimiento' });
  await abrir.click();

  const dialogo = page.getByRole('dialog', { name: 'Nuevo movimiento' });
  await expect(dialogo).toBeVisible();
  // Al abrir, el foco va al primer campo (el importe).
  await expect(dialogo.getByLabel('¿Cuánto gastaste?')).toBeFocused();

  await dialogo.getByRole('radio', { name: 'Ingreso' }).check();
  await dialogo.getByLabel('¿Cuánto recibiste?').fill('1250000');
  await expect(dialogo.getByLabel('¿Cuánto recibiste?')).toHaveValue('1.250.000');
  await dialogo.getByLabel('Concepto').fill(concepto);
  await expect(dialogo.getByText('Se registra como')).toContainText('+$ 1.250.000');
  const [creacion] = await Promise.all([
    page.waitForRequest((peticion) =>
      peticion.method() === 'POST' && new URL(peticion.url()).pathname === '/v1/movimientos',
    ),
    dialogo.getByRole('button', { name: 'Registrar ingreso' }).click(),
  ]);
  const datos = creacion.postDataJSON();
  expect(datos).toMatchObject({ concepto, valor: importe, tipo: 'ingreso' });
  expect(datos).not.toHaveProperty('id');

  await expect(dialogo).toBeHidden();
  await expect(page.getByText('Ingreso registrado.')).toBeVisible();
  await expect(abrir).toBeFocused();

  const fila = page.getByRole('row', { name: new RegExp(concepto) });
  await expect(fila).toBeVisible();
  await expect(fila).toContainText('+$ 1.250.000');

  const despues = await leerBanda(page);
  expect(despues.entro - antes.entro).toBe(importe);
  expect(despues.saldo - antes.saldo).toBe(importe);

  await page.reload();
  await expect(fila).toContainText('+$ 1.250.000');
});

test('cancelar una edición no cambia nada y devuelve el foco al botón Editar', async ({ page }) => {
  await abrirLibroMayor(page);
  const editar = page.getByRole('button', { name: /^Editar / }).first();
  const nombre = (await editar.getAttribute('aria-label'))!.replace(/^Editar /, '');
  await editar.click();

  const dialogo = page.getByRole('dialog', { name: 'Editar movimiento' });
  await expect(dialogo).toBeVisible();
  await dialogo.getByLabel('Concepto').fill('Concepto que no se debe guardar');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();

  await expect(dialogo).toBeHidden();
  await expect(editar).toBeFocused();
  await expect(page.getByRole('row', { name: new RegExp(nombre) }).first()).toBeVisible();
  await expect(page.getByText('Concepto que no se debe guardar')).toHaveCount(0);
});

test('Esc cierra el formulario y el foco vuelve a Nuevo movimiento', async ({ page }) => {
  await abrirLibroMayor(page);
  const abrir = page.getByRole('button', { name: 'Nuevo movimiento' });
  await abrir.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(abrir).toBeFocused();
});

test('eliminar pide confirmación con el foco en "No" y lo devuelve al cancelar', async ({ page }) => {
  await abrirLibroMayor(page);
  const eliminar = page.getByRole('button', { name: /^Eliminar / }).first();
  await eliminar.click();
  const no = page.getByRole('button', { name: 'No', exact: true });
  await expect(no).toBeFocused();
  await no.click();
  await expect(eliminar).toBeFocused();
});

test('confirmar con "Sí, eliminar" envía el DELETE y quita la fila', async ({ page }) => {
  await abrirLibroMayor(page);
  const fila = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: MERCADO.concepto }) });
  await fila.getByRole('button', { name: `Eliminar ${MERCADO.concepto}` }).click();

  const [respuesta] = await Promise.all([
    page.waitForResponse((respuesta) =>
      respuesta.request().method() === 'DELETE' &&
      new URL(respuesta.url()).pathname === `/v1/movimientos/${MERCADO.id}`,
    ),
    fila.getByRole('button', { name: 'Sí, eliminar' }).click(),
  ]);

  expect(respuesta.ok()).toBe(true);
  await expect(fila).toHaveCount(0);
});

test('un GET fallido muestra el aviso y el mensaje del MID', async ({ page }) => {
  await page.route(`**${RUTA_LISTA}`, (ruta) =>
    ruta.fulfill({ status: 502, json: { error: ERROR_MID } }),
  );

  await page.goto('/#/libro-mayor');
  await expect(page.getByText('No pudimos cargar tus movimientos.', { exact: true })).toBeVisible();
  await expect(page.getByText(ERROR_MID, { exact: true })).toBeVisible();
});

test('la página no se desborda a lo ancho (sin scroll horizontal)', async ({ page }) => {
  await abrirLibroMayor(page);
  const anchos = await page.evaluate(() => ({
    pagina: document.documentElement.scrollWidth,
    ventana: document.documentElement.clientWidth,
  }));
  expect(anchos.pagina).toBeLessThanOrEqual(anchos.ventana);
});

test('sin infracciones graves de accesibilidad (axe) en la página y en el formulario', async ({ page }) => {
  await abrirLibroMayor(page);
  const graves = (r: Awaited<ReturnType<AxeBuilder['analyze']>>) =>
    r.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

  expect(graves(await new AxeBuilder({ page }).analyze())).toEqual([]);

  await page.getByRole('button', { name: 'Nuevo movimiento' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(graves(await new AxeBuilder({ page }).include('[role="dialog"]').analyze())).toEqual([]);
});

test('los segmentos permiten navegar por finanzas con teclado y muestran la página actual', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 740 });
  await abrirLibroMayor(page);

  const menu = page.getByRole('navigation', { name: 'Navegación del módulo de finanzas' });
  await expect(menu.getByRole('link', { name: 'Libro mayor' })).toHaveAttribute('aria-current', 'page');
  const inversiones = menu.getByRole('link', { name: 'Inversiones' });
  expect((await inversiones.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  if (isMobile) {
    expect(await menu.evaluate((nav) => nav.scrollWidth)).toBeGreaterThan(await menu.evaluate((nav) => nav.clientWidth));
  }

  await page.route(`**/v1/inversiones/usuario/${USUARIO_PRUEBA.id}`, (ruta) => ruta.fulfill({
    json: { inversiones: [], grafica: [], balance: 0, rendimiento_total: 0, rendimiento_porcentaje: 0 },
  }));
  await menu.getByRole('link', { name: 'Metas' }).focus();
  await page.keyboard.press('Tab');
  await expect(inversiones).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/#\/inversiones$/);
  await expect(inversiones).toHaveAttribute('aria-current', 'page');
  await expect(inversiones).toBeInViewport({ ratio: 1 });
});
