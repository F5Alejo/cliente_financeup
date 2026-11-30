import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { AuthService } from '../../../services/auth';
import { AdminEducacionComponent } from './educacion';

describe('AdminEducacionComponent', () => {
  it('combina escuela y nivel y restaura ambas selecciones al limpiar', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { obtenerUsuario: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(AdminEducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    const componente = fixture.componentInstance;
    const dom: HTMLElement = fixture.nativeElement;
    http.expectOne(`${API_URL}/cursos`).flush([
      { id: 1, nombre: 'Ahorro', cursos: [{ id: 1, titulo: 'Presupuesto', nivel: 'basico', imagen: '', estudiantes: 0 }] },
      { id: 2, nombre: 'Crédito', cursos: [{ id: 2, titulo: 'Intereses', nivel: 'avanzado', imagen: '', estudiantes: 0 }] },
    ]);
    componente.filtroEscuela.set(1);
    componente.filtroNivel.set('Avanzado');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dom.textContent).toContain('Ningún resultado para los filtros aplicados.');

    dom.querySelector<HTMLButtonElement>('app-estado-vacio button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(componente.filtroEscuela()).toBe(0);
    expect(componente.filtroNivel()).toBe('');
    expect(dom.querySelectorAll('tbody tr')).toHaveLength(2);
    http.verify();
  });
});
