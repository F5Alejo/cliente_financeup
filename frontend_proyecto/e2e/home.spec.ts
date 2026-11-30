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
  await expect(titular.locator('.tp__palabra')).toHaveCount(4);
  await expect(titular.locator('.tp__palabra').last()).toHaveCSS('opacity', '1');
  await expect(portada.getByRole('button', { name: 'Crear mi cuenta' })).toBeVisible();
  await expect(portada.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '#/login');
  await expect(portada.getByRole('link', { name: 'Ver los cursos' })).toHaveAttribute(
    'href',
    '#/educacion',
  );
  const franja = portada.getByRole('region', { name: 'Módulos de FinanceUp' });
  // La copia que hace correr la cinta no se lee: solo cuentan los cinco originales.
  await expect(franja.getByRole('listitem')).toHaveCount(5);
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
    page.getByRole('region', { name: 'Entidades aliadas' }).getByRole('listitem'),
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
  await expect(page.locator('.tp__palabra[style]')).toHaveCount(0);
  await pausa.click();
  await expect(pausa).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.tp__palabra[style]')).toHaveCount(0);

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
  await expect(titular.locator('.tp__palabra[style]')).toHaveCount(0);
  const manifiesto = page.getByRole('region', { name: 'Manifiesto de FinanceUp' });
  await expect(manifiesto).toBeVisible();
  const palabras = await manifiesto
    .locator('.manifiesto-palabra')
    .evaluateAll((elementos) =>
      elementos.map((elemento) =>
        getComputedStyle(elemento).getPropertyValue('--opacidad-manifiesto'),
      ),
    );
  expect(palabras).toHaveLength(8);
  expect(palabras.every((opacidad) => opacidad === '100%')).toBe(true);
});

test('la cinta corre con una copia que no se lee y se detiene con la pausa global', async ({
  page,
}) => {
  await page.goto('/#/home');
  const cinta = page.getByRole('region', { name: 'Módulos de FinanceUp' });
  const copia = cinta.locator('.cinta__copia');
  await expect(copia).toHaveAttribute('aria-hidden', 'true');
  await expect(copia).toHaveAttribute('inert', '');
  await expect(copia.locator('li')).toHaveCount(5);
  const pista = cinta.locator('.cinta__pista');
  await expect(pista).toHaveCSS('animation-name', /cinta-corre$/);
  await expect(pista).toHaveCSS('animation-play-state', 'running');

  await page.getByRole('button', { name: 'Pausar movimiento' }).click();
  await expect(pista).toHaveCSS('animation-play-state', 'paused');
});

test('con movimiento reducido todos los títulos se ven y la cinta no corre', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/home');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await expect(page.locator('.por-entrar')).toHaveCount(0);
  const titulos = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(titulos).toHaveCount(6);
  for (const titulo of await titulos.all()) {
    await titulo.scrollIntoViewIfNeeded();
    await expect(titulo).toHaveCSS('opacity', '1');
  }
  // Ninguna palabra del corte vertical queda desplazada bajo su línea.
  const desplazadas = await page.locator('.cv__pieza').evaluateAll((piezas) =>
    piezas.filter((p) => {
      const estilo = getComputedStyle(p);
      return estilo.transform !== 'none' || !['none', '0px'].includes(estilo.translate);
    }).length,
  );
  expect(desplazadas).toBe(0);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Aprende en clases cortas y llévate tu certificado.' }),
  ).toBeVisible();
  await expect(page.locator('.cinta__pista')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.cinta__copia')).toBeHidden();
});
