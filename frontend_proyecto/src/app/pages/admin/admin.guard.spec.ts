import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';

import { AuthService, Usuario } from '../../services/auth';
import { adminGuard } from './admin.guard';

const GERENTE: Usuario = { id: 5, email: 'g@correo.com', nombre: 'Gina', rol: 'user', roles: ['Gerente'], permisos: ['usuarios.ver'] };

describe('adminGuard', () => {
  let usuario: Usuario | null;

  function entrar(permiso?: string): true | string {
    const ruta = { data: permiso ? { permiso } : {} } as unknown as ActivatedRouteSnapshot;
    const resultado = TestBed.runInInjectionContext(() => adminGuard(ruta, {} as RouterStateSnapshot));
    return resultado === true ? true : TestBed.inject(Router).serializeUrl(resultado as UrlTree);
  }

  beforeEach(() => {
    usuario = null;
    TestBed.configureTestingModule({});
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'obtenerUsuario').mockImplementation(() => usuario);
    // puede() y entraAlPanel() leen el usuario guardado; se simula igual que obtenerUsuario
    vi.spyOn(auth, 'entraAlPanel').mockImplementation(() => usuario?.rol === 'admin' || !!usuario?.permisos?.length);
    vi.spyOn(auth, 'puede').mockImplementation(
      (p) => usuario?.rol === 'admin' || (p !== 'admin' && !!usuario?.permisos?.includes(p)),
    );
  });

  it('sin sesión manda al login', () => {
    expect(entrar('usuarios.ver')).toBe('/login');
  });

  it('un usuario sin permisos del panel vuelve al inicio', () => {
    usuario = { ...GERENTE, permisos: [] };
    expect(entrar()).toBe('/home');
  });

  it('el Gerente entra a lo que su rol permite y no a lo demás', () => {
    usuario = GERENTE;
    expect(entrar()).toBe(true);
    expect(entrar('usuarios.ver')).toBe(true);
    expect(entrar('pqr.ver')).toBe('/admin');
    expect(entrar('admin')).toBe('/admin');
  });

  it('el Administrador entra a todo', () => {
    usuario = { ...GERENTE, rol: 'admin', permisos: [] };
    expect(entrar('admin')).toBe(true);
  });
});
