import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '../../../services/auth';
import { ActividadAdminService } from '../../../shared/services/actividad-admin';
import { AdminAuditoriaComponent } from './auditoria';

describe('AdminAuditoriaComponent', () => {
  it('asocia la etiqueta de búsqueda y permite enfocar la tabla', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { puede: () => false } },
        { provide: ActividadAdminService, useValue: {
          cargar: () => {}, cargando: signal(false), error: signal(''), eventos: () => [],
        } },
      ],
    });
    const fixture = TestBed.createComponent(AdminAuditoriaComponent);
    await fixture.whenStable();
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('label[for="au-buscar"]')?.textContent).toBe('Buscar en la auditoría');
    const region = raiz.querySelector<HTMLElement>('[aria-label="Tabla de auditoría"]')!;
    expect(region.tabIndex).toBe(0);
    expect(region.querySelector('table')).not.toBeNull();
  });
});
