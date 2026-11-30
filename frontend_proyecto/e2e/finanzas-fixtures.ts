import type { Page } from '@playwright/test';

export const USUARIO_PRUEBA = { id: 1, email: 'prueba@financeup.test', nombre: 'Prueba', rol: 'user' };

export async function prepararFinanzas(page: Page) {
  await page.addInitScript((usuario) => {
    sessionStorage.setItem('financeup_user', JSON.stringify(usuario));
  }, USUARIO_PRUEBA);

  // El banner de cursos también consulta el MID al abrir estas pantallas.
  await page.route('**/v1/cursos', (ruta) => ruta.fulfill({ json: [] }));
  await page.route(`**/v1/progreso-educativo/${USUARIO_PRUEBA.id}`, (ruta) =>
    ruta.fulfill({ json: { modulos: [] } }),
  );
}

export function demorarMid(): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, 800));
}
