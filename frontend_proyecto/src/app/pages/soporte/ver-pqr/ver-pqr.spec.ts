import { PqrService } from '../../../services/pqr';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VerPqrComponent } from './ver-pqr';

describe('VerPqrComponent', () => {
  let component: VerPqrComponent;
  let fixture: ComponentFixture<VerPqrComponent>;

  let respuesta: Subject<never>;

  beforeEach(async () => {
    respuesta = new Subject<never>();
    await TestBed.configureTestingModule({
      imports: [VerPqrComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: PqrService, useValue: { verPqr: vi.fn(() => respuesta) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerPqrComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el detalle ocupado y permite reintentar si el MID falla', async () => {
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] .detalle-pqr app-esqueleto')).not.toBeNull();

    respuesta.error(new Error('Servicio no disponible'));
    await fixture.whenStable();
    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('Intentar de nuevo');
  });
});
