import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from '../../services/auth';

/**
 * Deja entrar al panel al Administrador y a quien tenga algún permiso del panel.
 * Cada pantalla pide su permiso en data.permiso ("usuarios.ver", "admin"...);
 * sin él, vuelve al dashboard. El MID revisa lo mismo en cada petición.
 */
export const adminGuard: CanActivateChildFn = (ruta) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const usuario = authService.obtenerUsuario();

  if (!usuario) {
    return router.parseUrl('/login');
  }
  if (!authService.entraAlPanel()) {
    return router.parseUrl('/home');
  }

  const permiso: string | undefined = ruta.data['permiso'];
  console.log('[FinanceUp] adminGuard: permiso pedido', permiso ?? '(ninguno)', '→', !permiso || authService.puede(permiso));
  return !permiso || authService.puede(permiso) ? true : router.parseUrl('/admin');
};
