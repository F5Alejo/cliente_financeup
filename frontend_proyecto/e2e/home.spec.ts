import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.route('**/v1/cursos', (ruta) => ruta.fulfill({ json: [] }));
  await page.route('**/v1/ofertas', (ruta) => ruta.fulfill({ json: [] }));
});

test('Inicio conserva los accesos, cabe en el ancho de pantalla y pasa axe', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#/home');

  const portada = page.getByRole('region', { name: 'Tus finanzas, hacia arriba.' });
  await expect(portada.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(portada.getByRole('button', { name: 'Crear mi cuenta' })).toBeVisible();
  await expect(portada.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '#/login');
  await expect(portada.getByRole('link', { name: 'Ver los cursos' })).toHaveAttribute(
    'href',
    '#/educacion',
  );
  const franja = portada.getByRole('list', { name: 'Módulos de FinanceUp' });
  await expect(franja.getByRole('listitem')).toHaveCount(3);
  if (!isMobile) await expect(franja).toBeInViewport({ ratio: 1 });

  const resultados = await new AxeBuilder({ page }).analyze();
  const graves = resultados.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(graves).toEqual([]);

  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(desborde).toBeLessThanOrEqual(0);
});

test('muestra el nombre que llega del MID y enlaza sus requisitos', async ({ page }) => {
  await page.route('**/v1/ofertas', (ruta) =>
    ruta.fulfill({
      json: [{ id: 7, aliado: 'Entidad de prueba', categoria: 'Crédito' }],
    }),
  );
  await page.goto('/#/home');

  await expect(
    page.getByRole('list', { name: 'Entidades aliadas' }).getByRole('listitem'),
  ).toHaveText('Entidad de prueba');
  await expect(page.getByRole('link', { name: 'Ver requisitos' })).toHaveAttribute(
    'href',
    '#/alianzas/producto/7',
  );
});

test('el manifiesto se ilumina al desplazarse y la pausa se conserva al recargar', async ({
  page,
}) => {
  await page.goto('/#/home');

  const manifiesto = page.getByRole('region', { name: 'Manifiesto de FinanceUp' });
  const primeraPalabra = manifiesto.locator('.manifiesto-palabra').first();
  const ultimaPalabra = manifiesto.locator('.manifiesto-palabra').last();
  await expect(primeraPalabra).toHaveCSS('--opacidad-manifiesto', '20%');
  await manifiesto.scrollIntoViewIfNeeded();
  await manifiesto.evaluate((elemento) =>
    elemento.scrollIntoView({ block: 'start', behavior: 'instant' }),
  );
  await expect(ultimaPalabra).toHaveCSS('--opacidad-manifiesto', '100%');

  const pausa = page.getByRole('button', { name: 'Pausar movimiento' });
  await expect(pausa).toHaveAttribute('aria-pressed', 'false');
  await pausa.focus();
  await pausa.press('Space');
  await expect(pausa).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveClass(/inicio-movimiento-pausado/);
  await expect(primeraPalabra).not.toHaveAttribute('style', /--opacidad-manifiesto/);

  await page.reload();
  await expect(pausa).toHaveAttribute('aria-pressed', 'true');
  await expect(primeraPalabra).toHaveCSS('--opacidad-manifiesto', '100%');
  await pausa.click();
  await expect(pausa).toHaveAttribute('aria-pressed', 'false');

  await pausa.click();
  await page.getByRole('link', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await expect(pausa).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/inicio-movimiento-pausado/);
});

test('el manifiesto se ve completo con la preferencia de movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/home');

  const manifiesto = page.getByRole('region', { name: 'Manifiesto de FinanceUp' });
  await expect(manifiesto).toBeVisible();
  const palabras = await manifiesto
    .locator('.manifiesto-palabra')
    .evaluateAll((elementos) =>
      elementos.map((elemento) =>
        getComputedStyle(elemento).getPropertyValue('--opacidad-manifiesto'),
      ),
    );
  expect(palabras).toHaveLength(11);
  expect(palabras.every((opacidad) => opacidad === '100%')).toBe(true);
});
