import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from './api';
import { RolAdmin, RolesService } from './roles';

const MODULOS = [
  { id: 'usuarios', nombre: 'Usuarios', acciones: [{ id: 'ver', etiqueta: 'Ver' }, { id: 'crear', etiqueta: 'Crear' }] },
  { id: 'reportes', nombre: 'Reportes', acciones: [{ id: 'ver', etiqueta: 'Ver' }] },
];

const ROLES: RolAdmin[] = [
  { id: 1, nombre: 'Administrador', descripcion: '', permisos: ['usuarios.ver', 'usuarios.crear', 'reportes.ver'], usuarios: 2, sistema: true, bloqueado: true },
  { id: 2, nombre: 'Asesor', descripcion: 'Atiende PQR', permisos: ['usuarios.ver'], usuarios: 0, sistema: false, bloqueado: false },
];

describe('RolesService', () => {
  let service: RolesService;
  let http: HttpTestingController;

  /** Responde la recarga que hace el servicio después de cada cambio. */
  function responderRecarga(roles: RolAdmin[] = ROLES): void {
    http.expectOne(`${API_URL}/admin/permisos`).flush(MODULOS);
    http.expectOne(`${API_URL}/admin/roles`).flush(roles);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RolesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('trae los permisos y los roles del MID', () => {
    service.cargar();
    expect(service.cargando()).toBe(true);
    responderRecarga();

    expect(service.cargando()).toBe(false);
    expect(service.todosLosPermisos()).toEqual(['usuarios.ver', 'usuarios.crear', 'reportes.ver']);
    expect(service.obtener(2)?.nombre).toBe('Asesor');
  });

  it('si el MID falla deja el mensaje de error', () => {
    service.cargar();
    http.expectOne(`${API_URL}/admin/permisos`).flush({ error: 'Solo un administrador puede ver esta informacion' }, { status: 403, statusText: 'Forbidden' });
    http.expectOne(`${API_URL}/admin/roles`);

    expect(service.cargando()).toBe(false);
    expect(service.error()).toBe('Solo un administrador puede ver esta informacion');
  });

  it('crea un rol copiando los permisos de otro y devuelve el id nuevo', () => {
    service.cargar();
    responderRecarga();

    let idNuevo = 0;
    service.crear(' Auditor ', 'Revisa', 2).subscribe((id) => (idNuevo = id));

    const crear = http.expectOne(`${API_URL}/admin/roles`);
    expect(crear.request.method).toBe('POST');
    expect(crear.request.body).toEqual({ nombre: 'Auditor', descripcion: 'Revisa' });
    crear.flush({ id: 7, mensaje: 'Rol creado' });

    const permisos = http.expectOne(`${API_URL}/admin/roles/7/permisos`);
    expect(permisos.request.body).toEqual({ permisos: ['usuarios.ver'] });
    permisos.flush({ id: 7, mensaje: 'Permisos guardados' });

    responderRecarga();
    expect(idNuevo).toBe(7);
  });

  it('duplica con un nombre que no esté en uso', () => {
    service.cargar();
    responderRecarga([...ROLES, { ...ROLES[1], id: 3, nombre: 'Asesor (copia)' }]);

    service.duplicar(ROLES[1]).subscribe();
    const crear = http.expectOne(`${API_URL}/admin/roles`);
    expect(crear.request.body.nombre).toBe('Asesor (copia 2)');
    crear.flush({ id: 8, mensaje: 'Rol creado' });
    http.expectOne(`${API_URL}/admin/roles/8/permisos`).flush({ id: 8 });
    responderRecarga();
  });

  it('valida nombres cortos o repetidos antes de llamar al MID', () => {
    service.cargar();
    responderRecarga();

    expect(service.validarNombre('ab')).toContain('mínimo');
    expect(service.validarNombre('  asesor ')).toBe('Ya existe un rol con ese nombre.');
    expect(service.validarNombre('Asesor', 2)).toBeNull();
  });

  it('elimina con DELETE y recarga la lista', () => {
    service.eliminar(2).subscribe();
    const borrar = http.expectOne(`${API_URL}/admin/roles/2`);
    expect(borrar.request.method).toBe('DELETE');
    borrar.flush({ id: 2, mensaje: 'Rol eliminado' });
    responderRecarga([ROLES[0]]);

    expect(service.roles()).toHaveLength(1);
  });
});
