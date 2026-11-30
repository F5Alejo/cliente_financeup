import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EducacionService } from '../../../services/educacion';
import { ClaseComponent } from './clase';

describe('Clase', () => {
  it('identifica la clase activa y muestra el avance del curso en la banda', async () => {
    const leccion = { id: 5, titulo: 'Organiza tus gastos', tipo: 'Video', duracionMin: 8, completada: true };
    TestBed.configureTestingModule({
      imports: [ClaseComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ cursoId: 7, leccionId: 5 })) },
        },
        {
          provide: EducacionService,
          useValue: {
            obtenerClase: () => of({ ...leccion, resumen: 'Distingue tus gastos fijos.' }),
            cargarCurso: () => of({
              id: 7,
              titulo: 'Presupuesto personal',
              progreso: 50,
              lecciones: [leccion, { id: 6, titulo: 'Fija una meta', duracionMin: 7, completada: false }],
              imagen: '',
              instructor: { nombre: 'Laura Gómez', cargo: '', iniciales: 'LG' },
            }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(ClaseComponent);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('app-banda-seccion h1')?.textContent?.trim()).toBe(leccion.titulo);
    expect(raiz.querySelector('app-banda-seccion [role="meter"]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(raiz.querySelector('.indice [aria-current="page"]')?.textContent).toContain(leccion.titulo);
    expect(raiz.querySelector('.player__play')?.getAttribute('aria-label')).toBe('Reproducir clase');
  });
});
