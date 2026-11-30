import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../services/api';
import { AdminRolesComponent } from './roles';

describe('AdminRolesComponent', () => {
  it('ofrece controles etiquetados para cada permiso y para el módulo completo', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(AdminRolesComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/admin/roles`).flush([
      { id: 1, nombre: 'Asesor', permisos: [], usuarios: 0 },
    ]);
    http.expectOne(`${API_URL}/admin/permisos`).flush([
      { id: 'usuarios', nombre: 'Usuarios', acciones: [{ id: 'ver', etiqueta: 'Ver' }] },
    ]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const permiso = raiz.querySelector<HTMLInputElement>('.permiso input')!;
    expect(permiso.labels?.[0].textContent?.trim()).toBe('Ver');
    const todos = raiz.querySelector<HTMLInputElement>('[aria-label="Todos los permisos de Usuarios"]')!;
    todos.click();
    await fixture.whenStable();
    expect(permiso.checked).toBe(true);
    http.verify();
  });
});
