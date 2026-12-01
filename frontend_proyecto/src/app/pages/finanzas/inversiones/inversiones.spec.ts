import { InversionesService } from '../../../services/inversiones';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { InversionesComponent } from './inversiones';


describe('Inversiones', () => {
  let fixture: ComponentFixture<InversionesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InversionesComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(InversionesComponent);
    await fixture.whenStable();
  });

  it('ofrece registrar la primera inversión y enfoca su nombre', async () => {
    expect((fixture.nativeElement as HTMLElement).querySelector('main')).toBeNull();
    const raiz: HTMLElement = fixture.nativeElement;
    const estado = raiz.querySelector('app-estado-vacio');
    expect(estado?.textContent).toContain('Aún no tienes inversiones.');
    estado?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('nombre-nueva-inversion');
  });

  it('muestra el esqueleto mientras se consulta la lista inicial', async () => {
    const servicio = TestBed.inject(InversionesService);
    const raiz: HTMLElement = fixture.nativeElement;
    servicio.cargando.set(true);
    await fixture.whenStable();
    expect(raiz.querySelector('tbody[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.visualmente-oculto[role="status"]')?.textContent).toBe('Cargando…');

    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('tbody[aria-busy="true"]')).toBeNull();
  });

  it('anima solo el valor del portafolio, con el rendimiento incluido', async () => {
    TestBed.inject(InversionesService).inversiones.set([
      { id: 1, nombre: 'CDT', monto: 350_000, rendimiento: 25_000, riesgo: 'Bajo', duracion: '1 año' },
    ]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelectorAll('app-cifra-animada')).toHaveLength(1);
    expect(raiz.querySelector('.tarjeta-banda__cifra app-cifra-animada .visualmente-oculto')?.textContent)
      .toBe('$\u00a0375.000');
  });
});
