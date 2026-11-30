import { PqrService } from '../../../services/pqr';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { API_URL } from '../../../services/api';

import { PqrComponent } from './pqr';

describe('Pqr', () => {
  let fixture: ComponentFixture<PqrComponent>;

  beforeEach(async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, rol: 'user' }));
    await TestBed.configureTestingModule({
      imports: [PqrComponent],
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(PqrComponent);
    await fixture.whenStable();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/pqr/usuario/1`).flush([]);
    http.verify();
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.removeItem('financeup_user'));

  it('enlaza la radicación de la primera PQR', async () => {
    const raiz: HTMLElement = fixture.nativeElement;
    const estado = raiz.querySelector('.pqr-grid app-estado-vacio');
    expect(estado?.textContent).toContain('Aún no has radicado ninguna PQR.');
    estado?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/nuevo-pqr');
  });

  it('muestra el esqueleto de tarjetas antes de recibir las PQR', async () => {
    const servicio = TestBed.inject(PqrService);
    servicio.cargando.set(true);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('.pqr-grid[aria-busy="true"] .pqr-card--cargando')).not.toBeNull();
    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('.pqr-grid[aria-busy="true"]')).toBeNull();
  });
});
