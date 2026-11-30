import { FinanzasService } from '../../../services/finanzas';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LibroMayorComponent } from './libro-mayor';

describe('LibroMayor', () => {
  let component: LibroMayorComponent;
  let fixture: ComponentFixture<LibroMayorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LibroMayorComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LibroMayorComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el esqueleto mientras se consulta la lista inicial', async () => {
    const servicio = TestBed.inject(FinanzasService);
    const raiz: HTMLElement = fixture.nativeElement;
    servicio.cargando.set(true);
    await fixture.whenStable();
    expect(raiz.querySelector('tbody[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.visualmente-oculto[role="status"]')?.textContent).toBe('Cargando…');

    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('tbody[aria-busy="true"]')).toBeNull();
  });
});
