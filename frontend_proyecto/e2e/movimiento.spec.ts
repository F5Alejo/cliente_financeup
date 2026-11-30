import { expect, test, type Page } from '@playwright/test';
import { verificarAccesibilidad } from './accesibilidad';
import { USUARIO_PRUEBA } from './finanzas-fixtures';

/**
 * Recorridos de calidad del movimiento: con movimiento reducido nada queda escondido,
 * con la pausa global la página queda quieta, el Admin no anima y el login no espera
 * a ninguna animación. El MID se simula con respuestas vacías.
 */

const PANTALLAS = [
  '/#/home',
  '/#/finanzas',
  '/#/metas',
  '/#/inversiones',
  '/#/libro-mayor',
  '/#/educacion',
  '/#/alianzas',
  '/#/centro-ayuda',
  '/#/pqr',
  '/#/perfil',
];

const ADMIN = {
  id: 20, token: 'token-admin', nombre: 'Ana', apellido: 'Torres',
  email: 'admin@financeup.test', rol: 'admin', estado: 'activo', debeAceptarPolitica: false,
};

async function simularMid(page: Page, usuario: { id: number } | null) {
  if (usuario) {
    await page.addInitScript((u) => sessionStorage.setItem('financeup_user', JSON.stringify(u)), usuario);
  }
  const objetos: Record<string, unknown> = {
    'admin/finanzas': { movimientos: [], metas: [], inversiones: [] },
    [`metas/usuario/${usuario?.id}`]: { metas: [] },
    [`inversiones/usuario/${usuario?.id}`]: { inversiones: [], grafica: [] },
    [`progreso-educativo/${usuario?.id}`]: { modulos: [] },
    [`perfil/${usuario?.id}`]: {
      id_usuario: usuario?.id, nombre: 'Prueba', apellido: 'Pérez', email: 'prueba@financeup.test',
      telefono: '', ciudad: 'Bogotá', direccion: '', fecha_nacimiento: '1990-10-11',
    },
  };
  await page.route('**/v1/**', (ruta) => {
    const recurso = new URL(ruta.request().url()).pathname.split('/v1/')[1];
    return ruta.fulfill({ json: objetos[recurso] ?? [] });
  });
}

/** Baja hasta el final para que cada bloque tenga la oportunidad de entrar en vista. */
async function recorrer(page: Page) {
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.evaluate(async () => {
    for (let y = 0; y <= document.documentElement.scrollHeight; y += innerHeight / 2) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
  });
}

/** Animaciones que siguen corriendo con una duración real (la pausa las deja en 0,01 ms). */
function animacionesVivas(page: Page, dentroDe = 'body') {
  return page.evaluate((selector) =>
    document.getAnimations().filter((a) => {
      const objetivo = (a.effect as KeyframeEffect | null)?.target as Element | null;
      if (!objetivo?.closest(selector)) return false;
      const { duration } = a.effect!.getComputedTiming();
      return a.playState === 'running' && Number(duration) > 0.01;
    }).map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'js'}`),
  dentroDe);
}

test('con movimiento reducido ninguna pantalla deja elementos por entrar', async ({ page }) => {
  test.slow();
  await simularMid(page, USUARIO_PRUEBA);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const ruta of PANTALLAS) {
    await test.step(ruta, async () => {
      await page.goto(ruta);
      await recorrer(page);
      await expect(page.locator('.por-entrar')).toHaveCount(0);
      expect(await animacionesVivas(page), `animaciones en ${ruta}`).toEqual([]);
      await verificarAccesibilidad(page);
    });
  }
});

test('con la pausa global la página queda quieta en cada pantalla', async ({ page }) => {
  test.slow();
  await simularMid(page, USUARIO_PRUEBA);
  await page.goto('/#/home');
  const pausa = page.getByRole('contentinfo').getByRole('button', { name: 'Pausar animaciones' });
  await pausa.focus();
  if ((await pausa.getAttribute('aria-pressed')) !== 'true') await pausa.click();
  await expect(page.locator('html')).toHaveClass(/sin-movimiento/);

  for (const ruta of PANTALLAS) {
    await test.step(ruta, async () => {
      await page.goto(ruta);
      await recorrer(page);
      await expect(page.locator('html')).toHaveClass(/sin-movimiento/);
      await expect.poll(() => animacionesVivas(page), { message: `animaciones en ${ruta}` }).toEqual([]);
      await expect(page.locator('.por-entrar')).toHaveCount(0);
    });
  }
});

test('el Admin no anima: sin elementos por entrar ni animaciones en sus pantallas', async ({ page }) => {
  await simularMid(page, ADMIN);
  for (const ruta of ['/#/admin', '/#/admin/reportes', '/#/admin/finanzas']) {
    await test.step(ruta, async () => {
      await page.goto(ruta);
      await expect(page.locator('.admin-ui').first()).toBeVisible();
      await recorrer(page);
      await expect(page.locator('.admin-ui .por-entrar, .admin-ui .con-entrada')).toHaveCount(0);
      await expect.poll(() => animacionesVivas(page, '.admin-ui app-grafica-columnas, .admin-ui app-grafica-linea, .admin-ui app-logo, .admin-ui app-cifra-animada')).toEqual([]);
    });
  }
});

test('el login entra sin esperar a ninguna animación', async ({ page }) => {
  await simularMid(page, null);
  await page.route('**/v1/login', (ruta) => ruta.fulfill({
    json: {
      mensaje: 'ok', token: 'token-de-prueba', expira_en: 3600, id_usuario: 7, nombre: 'Laura', apellido: 'Gómez',
      email: 'laura@ejemplo.com', estado: 'activo', rol: 'user', requiere_codigo: false, debe_aceptar_politica: false,
    },
  }));
  await page.goto('/#/login');
  await page.getByLabel('Correo electrónico').fill('laura@ejemplo.com');
  await page.getByLabel('Contraseña', { exact: true }).fill('Clave1234');
  // Se mide dentro de la página, del clic al cambio de ruta, sin el retraso propio de Playwright.
  await page.evaluate(() => {
    const marcas = ((window as unknown as { marcas: number[] }).marcas = []);
    // Angular cambia la ruta con pushState (sin hashchange): se vigila la URL cuadro a cuadro.
    const vigilar = () => (location.hash.includes('login') ? requestAnimationFrame(vigilar) : marcas.push(performance.now()));
    document.addEventListener('click', () => { marcas.push(performance.now()); vigilar(); }, { capture: true, once: true });
  });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page).not.toHaveURL(/#\/login/);
  const [clic, ruta] = await page.evaluate(() => (window as unknown as { marcas: number[] }).marcas);
  expect(ruta - clic).toBeLessThan(1000);
});
