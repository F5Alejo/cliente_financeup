import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Inversion, NuevaInversion } from '../src/app/services/inversiones';
import type { Meta, NuevaMeta } from '../src/app/services/metas';
import { demorarMid, prepararFinanzas, USUARIO_PRUEBA } from './finanzas-fixtures';

const META: Meta = {
  id: 1,
  nombre: 'Fondo de emergencia',
  icono: 'target',
  actual: 200_000,
  objetivo: 1_000_000,
  porcentaje: 20,
  cumplida: false,
  fechaLimite: '',
};
const INVERSION: Inversion = {
  id: 1,
  nombre: 'CDT de prueba',
  monto: 1_000_000,
  rendimiento: 50_000,
  riesgo: 'Bajo',
  duracion: '6 meses',
};

const RUTA_METAS = `/v1/metas/usuario/${USUARIO_PRUEBA.id}`;
const RUTA_ABONO = `/v1/metas/${META.id}/abono`;
const RUTA_INVERSIONES = `/v1/inversiones/usuario/${USUARIO_PRUEBA.id}`;

function calcularAvance(meta: NuevaMeta & { id: number }): Meta {
  return {
    ...meta,
    porcentaje: Math.min(100, Math.round((meta.actual / meta.objetivo) * 100)),
    cumplida: meta.actual >= meta.objetivo,
  };
}

async function simularMetas(page: Page, demorarLista = false) {
  const metas = [{ ...META }];
  await page.route(/\/v1\/metas(?:\/.*)?$/, async (ruta) => {
    const peticion = ruta.request();
    const camino = new URL(peticion.url()).pathname;

    if (peticion.method() === 'GET' && camino === RUTA_METAS) {
      if (demorarLista) await demorarMid();
      return ruta.fulfill({
        json: {
          metas,
          total_ahorrado: metas.reduce((total, meta) => total + meta.actual, 0),
          total_objetivo: metas.reduce((total, meta) => total + meta.objetivo, 0),
          cumplidas: metas.filter((meta) => meta.cumplida).length,
        },
      });
    }
    if (peticion.method() === 'POST' && camino === '/v1/metas') {
      await demorarMid();
      const datos: NuevaMeta = peticion.postDataJSON();
      const nueva = calcularAvance({ ...datos, id: metas.length + 1 });
      metas.push(nueva);
      return ruta.fulfill({ status: 201, json: nueva });
    }
    if (peticion.method() === 'PUT' && camino === RUTA_ABONO) {
      await demorarMid();
      const { valor } = peticion.postDataJSON() as { valor: number };
      const [meta] = metas;
      const actual = meta.actual + valor;
      metas[0] = calcularAvance({ ...meta, actual });
      const { id, objetivo } = meta;
      return ruta.fulfill({ json: { id, actual, objetivo } });
    }
    return ruta.fulfill({ status: 404, json: { error: 'Ruta no encontrada' } });
  });
}

async function abrirInversiones(page: Page, verificarCarga = false) {
  const inversiones = [{ ...INVERSION }];
  await page.route(/\/v1\/inversiones(?:\/.*)?$/, async (ruta) => {
    const peticion = ruta.request();
    const camino = new URL(peticion.url()).pathname;

    if (peticion.method() === 'GET' && camino === RUTA_INVERSIONES) {
      if (verificarCarga) await demorarMid();
      const monto = inversiones.reduce((total, inversion) => total + inversion.monto, 0);
      const rendimiento = inversiones.reduce((total, inversion) => total + inversion.rendimiento, 0);
      return ruta.fulfill({
        json: {
          inversiones,
          grafica: [],
          balance: monto + rendimiento,
          rendimiento_total: rendimiento,
          rendimiento_porcentaje: (rendimiento / monto) * 100,
        },
      });
    }
    if (peticion.method() === 'POST' && camino === '/v1/inversiones') {
      await demorarMid();
      const datos: NuevaInversion = peticion.postDataJSON();
      const nueva = { ...datos, id: inversiones.length + 1 };
      inversiones.push(nueva);
      return ruta.fulfill({ status: 201, json: nueva });
    }
    return ruta.fulfill({ status: 404, json: { error: 'Ruta no encontrada' } });
  });

  await page.goto('/#/inversiones');
  if (verificarCarga) {
    await expect(page.locator('tbody[aria-busy="true"] app-esqueleto').first()).toBeVisible();
  }
  await expect(page.getByRole('rowheader', { name: INVERSION.nombre })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await prepararFinanzas(page);
});

for (const pantalla of [
  {
    ruta: '/#/metas', peticion: RUTA_METAS, datos: { metas: [] },
    texto: 'Aún no tienes metas de ahorro.', boton: 'Crear una meta', campo: '¿Para qué ahorras?',
  },
  {
    ruta: '/#/inversiones', peticion: RUTA_INVERSIONES, datos: { inversiones: [], grafica: [] },
    texto: 'Aún no tienes inversiones.', boton: 'Registrar una inversión', campo: 'Nombre',
  },
]) {
  test(`${pantalla.boton} desde el estado vacío`, async ({ page }) => {
    await page.route(`**${pantalla.peticion}`, (ruta) => ruta.fulfill({ json: pantalla.datos }));
    await page.goto(pantalla.ruta);
    const estado = page.locator('app-estado-vacio').filter({ hasText: pantalla.texto });
    await estado.getByRole('button', { name: pantalla.boton }).click();
    await expect(page.getByRole('textbox', { name: pantalla.campo, exact: true })).toBeFocused();
  });
}

test.describe('Movimiento reducido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('el saldo de Finanzas muestra el importe final desde el primer render', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-25T15:00:00Z'));
    await simularMetas(page);
    await page.route(`**${RUTA_INVERSIONES}`, (ruta) =>
      ruta.fulfill({ json: { inversiones: [], grafica: [] } }),
    );
    await page.route(`**/v1/movimientos/usuario/${USUARIO_PRUEBA.id}`, (ruta) =>
      ruta.fulfill({ json: [{ id: 1, tipo: 'ingreso', valor: 350_000, categoria: 'Salario',
        concepto: 'Pago de prueba', fecha: '2026-11-20' }] }),
    );

    await page.goto('/#/finanzas');
    const saldo = page.locator('.saldo__cifra app-cifra-animada');
    const importes = await saldo.evaluate((raiz) =>
      Array.from(raiz.querySelectorAll('span'), (texto) => texto.textContent),
    );
    expect(importes).toEqual(['$\u00a0350.000', '$\u00a0350.000']);
  });
});

test('las tarjetas de metas reservan el espacio hasta que responde el MID', async ({ page }) => {
  await simularMetas(page, true);
  await page.goto('/#/metas');

  const tarjetas = page.locator('ul.metas');
  await expect(tarjetas).toHaveAttribute('aria-busy', 'true');
  const esqueleto = tarjetas.locator('app-esqueleto').first();
  await expect(esqueleto).toBeVisible();
  await expect(page.locator('[role="status"]').filter({ hasText: 'Cargando…' })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: META.nombre })).toBeVisible();
  await expect(tarjetas).not.toHaveAttribute('aria-busy', 'true');
});

test('el panel de Finanzas muestra la carga y después los datos de los módulos', async ({ page }) => {
  await simularMetas(page, true);
  let responderMovimientos!: () => void;
  const esperaMovimientos = new Promise<void>((resolver) => {
    responderMovimientos = resolver;
  });
  await page.route(`**/v1/movimientos/usuario/${USUARIO_PRUEBA.id}`, async (ruta) => {
    await esperaMovimientos;
    await ruta.fulfill({ json: [{ id: 1, tipo: 'ingreso', valor: 50_000, categoria: 'Salario',
      concepto: 'Pago de prueba', fecha: '2026-11-20' }] });
  });
  await page.route(`**${RUTA_INVERSIONES}`, async (ruta) => {
    await demorarMid();
    await ruta.fulfill({ json: { inversiones: [INVERSION], grafica: [], balance: 1_050_000,
      rendimiento_total: 50_000, rendimiento_porcentaje: 5 } });
  });

  try {
    await page.goto('/#/finanzas');
    await expect(page.locator('.bloque--flujo[aria-busy="true"] app-esqueleto').first()).toBeVisible();
  } finally {
    responderMovimientos();
  }
  await expect(page.getByText('Pago de prueba')).toBeVisible();
  await expect(page.getByText(META.nombre)).toBeVisible();
  const portafolio = page.getByRole('region', { name: 'Portafolio' });
  await expect(portafolio.getByText('Valor actual')).toBeVisible();
  await expect(portafolio).toContainText('1.050.000');
  await expect(page.locator('.panel [aria-busy="true"]')).toHaveCount(0);
});

test.describe('Metas', () => {
  test.beforeEach(async ({ page }) => {
    await simularMetas(page);
    await page.goto('/#/metas');
    await expect(page.getByRole('heading', { name: META.nombre })).toBeVisible();
  });

  test('muestra la meta y el avance guardados en el MID', async ({ page }) => {
    await expect(page.getByRole('main')).toHaveCount(1);
    const meta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: META.nombre }) });
    await expect(meta).toContainText('20 %');
    await expect(meta).toContainText('$ 200.000');
    await expect(meta).toContainText('$ 1.000.000');
  });

  test('crear una meta envía el nombre y el objetivo y la agrega a la lista', async ({ page }) => {
    const nombre = 'Fondo para estudios';
    const objetivo = 2_500_000;
    await page.getByRole('button', { name: 'Nueva meta' }).click();
    const formulario = page.getByRole('form', { name: 'Nueva meta' });
    await formulario.getByLabel('¿Para qué ahorras?').fill(nombre);
    await formulario.getByLabel('¿Cuánto necesitas?').fill(String(objetivo));

    const [creacion] = await Promise.all([
      page.waitForRequest((peticion) =>
        peticion.method() === 'POST' && new URL(peticion.url()).pathname === '/v1/metas',
      ),
      formulario.getByRole('button', { name: 'Guardar meta' }).click(),
    ]);

    const guardar = formulario.getByRole('button', { name: 'Guardar meta' });
    await expect(guardar).toHaveAttribute('aria-busy', 'true');
    await expect(guardar).toBeDisabled();
    expect(creacion.postDataJSON()).toMatchObject({ nombre, objetivo });
    await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
  });

  test('abonar a una meta envía el valor y muestra el toast', async ({ page }) => {
    const valor = 50_000;
    const meta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: META.nombre }) });
    await meta.getByRole('button', { name: 'Abonar', exact: true }).click();
    const abono = meta.getByRole('group', { name: `Abonar a ${META.nombre}` });
    await abono.getByLabel('Otro monto').fill(String(valor));

    const [peticion] = await Promise.all([
      page.waitForRequest((peticion) =>
        peticion.method() === 'PUT' && new URL(peticion.url()).pathname === RUTA_ABONO,
      ),
      abono.getByRole('button', { name: 'Abonar', exact: true }).click(),
    ]);

    await expect(abono.getByRole('button', { name: 'Abonar', exact: true })).toHaveAttribute('aria-busy', 'true');
    await expect(abono.getByRole('button', { name: 'Abonar $ 50.000' })).toBeDisabled();
    expect(peticion.postDataJSON()).toEqual({ valor });
    await expect(page.getByText(`Abonaste $ 50.000 a «${META.nombre}».`, { exact: true })).toBeVisible();
    await expect(meta).toContainText('$ 250.000');
    await expect(page.locator('.banda-cifras app-cifra-animada [aria-hidden="true"]'))
      .toHaveText('$ 250.000');
  });

  test('abonar hasta el objetivo muestra Cumplida, el medidor lleno y el toast', async ({ page }) => {
    const meta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: META.nombre }) });
    const medidor = meta.getByRole('meter', { name: `Avance de ${META.nombre}` });
    await expect(medidor).toHaveAttribute('aria-valuenow', String(META.actual));
    await expect(medidor.locator('i').first()).toHaveCSS('transition-duration', '0.45s');

    await meta.getByRole('button', { name: 'Abonar', exact: true }).click();
    const abono = meta.getByRole('group', { name: `Abonar a ${META.nombre}` });
    await abono.getByLabel('Otro monto').fill(String(META.objetivo - META.actual));
    await abono.getByRole('button', { name: 'Abonar', exact: true }).click();

    await expect(page.getByRole('button', { name: /Todas/, pressed: true })).toBeVisible();
    await expect(meta.getByText('Cumplida', { exact: true })).toBeVisible();
    await expect(medidor).toHaveAttribute('aria-valuenow', String(META.objetivo));
    await expect(medidor.locator('i:not(.lleno)')).toHaveCount(0);
    await expect(page.getByText(`¡Cumpliste «${META.nombre}»!`, { exact: true })).toBeVisible();
    await expect(page.locator('.banda-cifras app-cifra-animada [aria-hidden="true"]'))
      .toHaveText('$ 1.000.000');
  });

  test('Metas pasa axe con el formulario de abono abierto', async ({ page }) => {
    await page.getByRole('button', { name: 'Abonar', exact: true }).click();
    await expect(page.getByLabel('Otro monto')).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const graves = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(graves.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  });
});

test.describe('Inversiones', () => {
  test('con la gráfica vacía muestra el aviso de que no hay historial', async ({ page }) => {
    await abrirInversiones(page, true);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.locator('.tarjeta-banda__cifra app-cifra-animada [aria-hidden="true"]'))
      .toHaveText('$ 1.050.000');
    await expect(page.getByText('Aún no hay historial guardado de tus inversiones para graficar.')).toBeVisible();
  });

  test('crear una inversión envía el POST y la agrega a la tabla', async ({ page }) => {
    await abrirInversiones(page);
    const nueva: NuevaInversion = {
      nombre: 'Fondo indexado', monto: 350_000, rendimiento: 0, riesgo: 'Medio', duracion: '1 año',
    };
    await page.getByRole('button', { name: 'Nueva inversión' }).click();
    const formulario = page.getByRole('form', { name: 'Nueva inversión' });
    await formulario.getByLabel('Nombre').fill(nueva.nombre);
    await formulario.getByLabel('Monto').fill(String(nueva.monto));
    const riesgo = formulario.getByRole('group', { name: 'Riesgo' });
    await riesgo.getByText(nueva.riesgo, { exact: true }).click();
    await expect(riesgo.getByRole('radio', { name: nueva.riesgo })).toBeChecked();
    await formulario.getByLabel('Duración').fill(nueva.duracion);

    const [creacion] = await Promise.all([
      page.waitForRequest((peticion) =>
        peticion.method() === 'POST' && new URL(peticion.url()).pathname === '/v1/inversiones',
      ),
      formulario.getByRole('button', { name: 'Guardar inversión' }).click(),
    ]);

    await expect(formulario.getByRole('button', { name: 'Guardar inversión' })).toHaveAttribute('aria-busy', 'true');
    expect(creacion.postDataJSON()).toEqual(nueva);
    await expect(page.getByRole('table').getByRole('rowheader', { name: nueva.nombre })).toBeVisible();
  });

  test('un GET con 502 muestra el aviso de error', async ({ page }) => {
    const mensaje = 'El servicio no respondio';
    await page.route(`**${RUTA_INVERSIONES}`, (ruta) =>
      ruta.fulfill({ status: 502, json: { error: mensaje } }),
    );

    await page.goto('/#/inversiones');
    await expect(page.getByText('No pudimos cargar tus inversiones.', { exact: true })).toBeVisible();
    await expect(page.getByText(mensaje, { exact: true })).toBeVisible();
  });
});
