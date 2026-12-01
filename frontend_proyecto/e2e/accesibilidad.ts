import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';

export async function verificarAccesibilidad(page: Page, dialogo?: Locator) {
  const resultado = await new AxeBuilder({ page }).analyze();
  const infracciones = resultado.violations
    .filter(({ id, impact }) =>
      impact === 'serious' || impact === 'critical' ||
      ['heading-order', 'landmark-main-is-top-level', 'landmark-no-duplicate-main', 'landmark-one-main'].includes(id),
    )
    .map(({ id, nodes }) => ({ regla: id, elementos: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
  expect.soft(infracciones).toEqual([]);

  const anchos = await page.evaluate(() => ({
    pagina: document.documentElement.scrollWidth,
    ventana: document.documentElement.clientWidth,
  }));
  expect.soft(anchos.pagina, 'La página cabe en el ancho de la ventana').toBeLessThanOrEqual(anchos.ventana);

  if (dialogo) {
    const cabe = await dialogo.evaluate((nodo) => {
      const caja = nodo.getBoundingClientRect();
      return caja.left >= 0 && caja.right <= innerWidth && caja.top >= 0 && caja.bottom <= innerHeight &&
        [...nodo.querySelectorAll('.modal-cabecera, .modal-cuerpo, .modal-pie')]
          .every((zona) => zona.scrollWidth <= zona.clientWidth);
    });
    expect.soft(cabe, 'El diálogo y su contenido caben en la ventana').toBe(true);
  }
}

/** Nombres de View Transition repetidos en la página (un nombre repetido aborta la transición). */
export async function nombresTransicionRepetidos(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const nombres = [...document.querySelectorAll<HTMLElement>('*')]
      .map((el) => getComputedStyle(el).viewTransitionName)
      .filter((n) => n && n !== 'none');
    return nombres.filter((n, i) => nombres.indexOf(n) !== i);
  });
}
