import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { PreguntasFrecuentesService } from '../../../services/preguntas-frecuentes';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CentroAyudaConponent } from './centro-ayuda';

describe('CentroAyuda', () => {
  let component: CentroAyudaConponent;
  let fixture: ComponentFixture<CentroAyudaConponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CentroAyudaConponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(CentroAyudaConponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('resalta el titular y ofrece un enlace con la categoría del MID', async () => {
    const servicio = TestBed.inject(PreguntasFrecuentesService);
    servicio.preguntas.set([
      { id: 1, categoria: 'Cuenta', pregunta: '¿Cómo ingreso?', respuesta: 'Entra con tu correo.', lecturaMin: 1 },
    ]);
    servicio.cargando.set(false);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('h1 .banda__acento')?.textContent).toBe('ayudarte?');
    expect(raiz.querySelector('label[for="buscar-ayuda"]')?.textContent).toContain('Buscar');
    expect(raiz.querySelector('.category-card a')?.getAttribute('href')).toBe('/linea-ayuda?categoria=Cuenta');
  });
});
