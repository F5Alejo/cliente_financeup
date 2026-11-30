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
  const titular = portada.getByRole('heading', { level: 1, name: 'Tus finanzas, hacia arriba.' });
  await expect(titular).toBeVisible();
  await expect(titular.locator('.hero-palabra')).toHaveCount(4);
  await expect(titular.locator('.hero-palabra').last()).toHaveCSS('opacity', '1');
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

test('el encabezado subraya la página actual y los enlaces con foco o con cursor', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#/home');
  const nav = page.getByRole('navigation', { name: 'Navegacion principal' });
  const inicio = nav.getByRole('link', { name: 'Inicio' });
  const educacion = nav.getByRole('link', { name: 'Educación' });
  const leerSubrayado = (enlace: Element) => getComputedStyle(enlace, '::after').transform;

  await expect(inicio).toHaveAttribute('aria-current', 'page');
  await expect.poll(() => inicio.evaluate(leerSubrayado)).toBe('matrix(1, 0, 0, 1, 0, 0)');
  await expect.poll(() => educacion.evaluate(leerSubrayado)).toBe('matrix(0, 0, 0, 1, 0, 0)');
  if (!isMobile) {
    await educacion.hover();
    await expect.poll(() => educacion.evaluate(leerSubrayado)).toBe('matrix(1, 0, 0, 1, 0, 0)');
    await page.mouse.move(0, 0);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await inicio.focus();
  await page.keyboard.press('Tab');
  await expect(educacion).toBeFocused();
  expect(await educacion.evaluate(leerSubrayado)).toBe('matrix(1, 0, 0, 1, 0, 0)');
  expect(await educacion.evaluate((enlace) => getComputedStyle(enlace, '::after').transitionProperty))
    .toBe('none');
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
  await ultimaPalabra.evaluate((elemento) =>
    elemento.scrollIntoView({ block: 'start', behavior: 'instant' }),
  );
  await expect(ultimaPalabra).toHaveCSS('--opacidad-manifiesto', '100%');

  const pausa = page.getByRole('button', { name: 'Pausar movimiento' });
  await expect(pausa).toHaveAttribute('aria-pressed', 'false');
  await pausa.focus();
  await pausa.press('Space');
  await expect(pausa).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveClass(/sin-movimiento/);
  await expect(primeraPalabra).not.toHaveAttribute('style', /--opacidad-manifiesto/);

  await page.reload();
  await expect(pausa).toHaveAttribute('aria-pressed', 'true');
  await expect(primeraPalabra).toHaveCSS('--opacidad-manifiesto', '100%');
  await expect(page.locator('.hero-palabra[style]')).toHaveCount(0);
  await pausa.click();
  await expect(pausa).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.hero-palabra[style]')).toHaveCount(0);

  await pausa.click();
  await page.getByRole('link', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await expect(pausa).toHaveCount(0);
  // La pausa es global: sigue activa fuera de la home.
  await expect(page.locator('html')).toHaveClass(/sin-movimiento/);
});

test('la pausa del pie se conserva al ir de Inicio a Educación y al recargar', async ({ page }) => {
  await page.goto('/#/home');
  const pausaPie = page.getByRole('contentinfo').getByRole('button', { name: 'Pausar animaciones' });
  await expect(pausaPie).toHaveAttribute('aria-pressed', 'false');
  // Al llegar al pie el botón flotante se esconde y no tapa el del pie. El pie va
  // revelado detrás del contenido: se llega con el foco, que lo descubre.
  await pausaPie.focus();
  await expect(page.getByRole('button', { name: 'Pausar movimiento' })).toBeHidden();
  await pausaPie.click();
  await expect(pausaPie).toHaveAttribute('aria-pressed', 'true');
  // El botón de la home (escondido junto al pie) refleja la misma pausa.
  await expect(
    page.getByRole('button', { name: 'Pausar movimiento', includeHidden: true }),
  ).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/#/educacion');
  await expect(page.locator('html')).toHaveClass(/sin-movimiento/);
  await expect(pausaPie).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(pausaPie).toHaveAttribute('aria-pressed', 'true');

  await pausaPie.click();
  await expect(page.locator('html')).not.toHaveClass(/sin-movimiento/);
});

test('el titular y el manifiesto se ven completos con movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/home');

  const titular = page.getByRole('heading', { level: 1, name: 'Tus finanzas, hacia arriba.' });
  await expect(titular).toBeVisible();
  await expect(titular.locator('.hero-palabra[style]')).toHaveCount(0);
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
