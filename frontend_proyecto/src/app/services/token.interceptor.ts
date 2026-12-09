// GUÍA: pega el token a cada petición al MID; si responde 401, cierra la sesión.
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth';

/**
 * Le agrega el token de la sesión a cada petición que va al MID
 * (Authorization: Bearer <token>). Si el MID responde 401, el token
 * ya no sirve: se borra la sesión y se manda al usuario al login.
 */
export const tokenInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.obtenerUsuario()?.token;

  console.log('[FinanceUp] interceptor →', peticion.method, peticion.url, token ? 'con Bearer' : 'sin token');
  const conToken = token ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : peticion;

  return siguiente(conToken).pipe(
    catchError((error) => {
      console.log('[FinanceUp] interceptor ← error', error.status, peticion.url);
      if (error.status === 401 && token) {
        auth.borrarSesion();
        router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
