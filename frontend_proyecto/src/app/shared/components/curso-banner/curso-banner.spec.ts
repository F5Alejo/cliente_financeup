import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EducacionService } from '../../../services/educacion';
import { CursoBannerComponent } from './curso-banner';

describe('CursoBannerComponent', () => {
  it('reserva el espacio de la miniatura decorativa y difiere su carga', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EducacionService, useValue: {
          escuelas: () => [{}],
          buscarPorSlug: () => ({
            id: 7, titulo: 'Presupuesto personal', duracion: '15 minutos',
            imagen: 'assets/img/educacion/presupuesto.webp',
          }),
        } },
      ],
    });
    const fixture = TestBed.createComponent(CursoBannerComponent);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const foto = raiz.querySelector('img');
    expect(foto?.getAttribute('loading')).toBe('lazy');
    expect(foto?.getAttribute('alt')).toBe('');
    expect(foto?.width).toBe(56);
    expect(foto?.height).toBe(56);
  });
});
