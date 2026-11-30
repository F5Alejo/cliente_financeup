import { PqrService } from '../../../services/pqr';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PqrComponent } from './pqr';

describe('Pqr', () => {
  let component: PqrComponent;
  let fixture: ComponentFixture<PqrComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PqrComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PqrComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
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
