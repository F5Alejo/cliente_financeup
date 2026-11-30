import { Meta, MetasService } from '../../../services/metas';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';

import { MetasComponent } from './metas';

describe('Metas', () => {
  let component: MetasComponent;
  let fixture: ComponentFixture<MetasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MetasComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(MetasComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('ofrece crear la primera meta y enfoca su nombre', async () => {
    expect((fixture.nativeElement as HTMLElement).querySelector('main')).toBeNull();
    const raiz: HTMLElement = fixture.nativeElement;
    const estado = raiz.querySelector('app-estado-vacio');
    expect(estado?.textContent).toContain('Aún no tienes metas de ahorro.');
    estado?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('nombre-nueva-meta');
  });

  it('muestra el esqueleto mientras se consulta la lista inicial', async () => {
    const servicio = TestBed.inject(MetasService);
    const raiz: HTMLElement = fixture.nativeElement;
    servicio.cargando.set(true);
    await fixture.whenStable();
    expect(raiz.querySelector('.metas[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.visualmente-oculto[role="status"]')?.textContent).toBe('Cargando…');

    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('.metas[aria-busy="true"]')).toBeNull();
  });

  it('al cumplir la meta conserva su tarjeta y actualiza el total ahorrado', async () => {
    const meta: Meta = {
      id: 4, nombre: 'Estudios', icono: 'target', actual: 200_000, objetivo: 250_000,
      porcentaje: 80, cumplida: false,
    };
    TestBed.inject(MetasService).metas.set([meta]);
    await fixture.whenStable();
    const raiz: HTMLElement = fixture.nativeElement;
    const medidor = raiz.querySelector('.meta [role="meter"]');
    expect(medidor?.getAttribute('aria-valuenow')).toBe('200000');

    component.abonar(meta, 50_000);
    TestBed.inject(HttpTestingController).expectOne({
      method: 'PUT',
      url: `${API_URL}/metas/4/abono`,
    }).flush({ actual: 250_000, objetivo: 250_000 });
    await fixture.whenStable();

    expect(component.filtro()).toBe('todas');
    expect(raiz.querySelector('.meta [role="meter"]')).toBe(medidor);
    expect(medidor?.getAttribute('aria-valuenow')).toBe('250000');
    expect(raiz.querySelector('.meta__estado')?.textContent?.trim()).toBe('Cumplida');
    expect(raiz.querySelectorAll('app-cifra-animada')).toHaveLength(1);
    expect(raiz.querySelector('app-cifra-animada .visualmente-oculto')?.textContent).toBe('$\u00a0250.000');
  });
});
