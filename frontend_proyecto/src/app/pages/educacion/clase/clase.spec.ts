import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { EducacionService } from '../../../services/educacion';
import { ClaseComponent, recursoVideo } from './clase';

describe('Clase', () => {
  it('identifica la clase activa y muestra el avance del curso en la banda', async () => {
    const leccion = { id: 5, titulo: 'Organiza tus gastos', tipo: 'Video', duracionMin: 8, completada: true };
    const detalle = new Subject<typeof leccion & { resumen: string }>();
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
            obtenerClase: () => detalle,
            cargarCurso: () => of({
              id: 7,
              titulo: 'Presupuesto personal',
              progreso: 50,
              lecciones: [leccion, { id: 6, titulo: 'Fija una meta', duracionMin: 7, completada: false }],
              imagen: 'assets/img/educacion/presupuesto.webp',
              instructor: { nombre: 'Laura Gómez', cargo: '', iniciales: 'LG' },
            }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(ClaseComponent);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto.player')).not.toBeNull();
    detalle.next({ ...leccion, resumen: 'Distingue tus gastos fijos.' });
    detalle.complete();
    await fixture.whenStable();
    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();

    expect(raiz.querySelector('app-banda-seccion h1')?.textContent?.trim()).toBe(leccion.titulo);
    expect(raiz.querySelector('app-banda-seccion [role="meter"]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(raiz.querySelector('.indice [aria-current="page"]')?.textContent).toContain(leccion.titulo);
    expect(raiz.textContent).toContain('Video pendiente');
    expect(raiz.querySelector('iframe, video')).toBeNull();
  });

  it('guarda el avance de un archivo de video al recibir ended', async () => {
    const leccion = { id: 5, titulo: 'Gastos', tipo: 'Video', duracionMin: 6, completada: false };
    const completar = vi.fn(() => of({ porcentaje: 100 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ cursoId: 7, leccionId: 5 })) } },
        { provide: EducacionService, useValue: {
          obtenerClase: () => of({ ...leccion, urlVideo: 'https://media.example/clase.mp4' }),
          cargarCurso: () => of({ id: 7, titulo: 'Presupuesto', lecciones: [leccion], instructor: {}, progreso: 0 }),
          completarLeccion: completar,
          cargarAvance: () => {},
        } },
      ],
    });
    const fixture = TestBed.createComponent(ClaseComponent);
    await fixture.whenStable();
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(video.controls).toBe(true);
    expect(completar).not.toHaveBeenCalled();
    video.dispatchEvent(new Event('ended'));
    expect(completar).toHaveBeenCalledWith(5);
  });

  describe('lección video + lectura', () => {
    const leccion = { id: 5, titulo: 'Gastos', tipo: 'Video + Lectura', duracionMin: 6, completada: false };
    const montar = (detalle: object, completar = vi.fn(() => of({ porcentaje: 100 }))) => {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ cursoId: 7, leccionId: 5 })) } },
          { provide: EducacionService, useValue: {
            obtenerClase: () => of({ ...leccion, ...detalle }),
            cargarCurso: () => of({ id: 7, titulo: 'Presupuesto', lecciones: [leccion], instructor: {}, progreso: 0 }),
            completarLeccion: completar,
            cargarAvance: () => {},
          } },
        ],
      });
      return { fixture: TestBed.createComponent(ClaseComponent), completar };
    };

    it('muestra el video y debajo el artículo con formato', async () => {
      const { fixture } = montar({ urlVideo: 'https://media.example/clase.mp4', contenido: '## Idea\n\nAhorra **primero**.' });
      await fixture.whenStable();
      const raiz = fixture.nativeElement as HTMLElement;
      expect(raiz.querySelector('video')).not.toBeNull();
      expect(raiz.querySelector('.lectura h4')?.textContent).toBe('Idea');
      expect(raiz.querySelector('.lectura strong')?.textContent).toBe('primero');
    });

    it('si el video falla, el artículo sigue visible y se puede marcar como vista', async () => {
      const { fixture, completar } = montar({ urlVideo: 'https://media.example/roto.mp4', contenido: 'Texto del artículo.' });
      await fixture.whenStable();
      const raiz = fixture.nativeElement as HTMLElement;
      raiz.querySelector('video')!.dispatchEvent(new Event('error'));
      await fixture.whenStable();
      expect(raiz.querySelector('video')).toBeNull();
      expect(raiz.querySelector('.lectura')?.textContent).toContain('Texto del artículo.');
      const boton = Array.from(raiz.querySelectorAll('app-boton')).find((b) => b.textContent?.includes('Marcar como vista'));
      expect(boton).toBeDefined();
      (boton!.querySelector('button') as HTMLButtonElement).click();
      expect(completar).toHaveBeenCalledWith(5);
    });

    it('no ejecuta HTML ni enlaces javascript: del artículo', async () => {
      const { fixture } = montar({ urlVideo: 'https://media.example/clase.mp4', contenido: '<script>alert(1)</script> [x](javascript:alert(1))' });
      await fixture.whenStable();
      const raiz = fixture.nativeElement as HTMLElement;
      expect(raiz.querySelector('.lectura script')).toBeNull();
      expect(raiz.querySelector('.lectura a')).toBeNull();
    });
  });

  it('construye iframes solo para proveedores permitidos y reconoce archivos con parámetros', () => {
    expect(recursoVideo('https://youtu.be/abcdefghijk')?.iframe).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk');
    expect(recursoVideo('https://vimeo.com/123')?.iframe).toBe('https://player.vimeo.com/video/123');
    expect(recursoVideo('https://youtube.com.ejemplo.org/watch?v=abcdefghijk')).toBeNull();
    expect(recursoVideo('javascript:video.mp4')).toBeNull();
    expect(recursoVideo('https://media.example/clase.webm?v=2')?.archivo).toContain('clase.webm?v=2');
  });

  it('en una clase quiz pide responder todo, envía las respuestas y al aprobar recarga el avance', async () => {
    const leccion = { id: 5, titulo: 'Evaluación final', tipo: 'Quiz', duracionMin: 5, completada: false };
    const curso = { id: 7, titulo: 'Presupuesto', progreso: 80, lecciones: [leccion], imagen: '', instructor: { nombre: 'Laura', cargo: '', iniciales: 'L' } };
    const responderQuiz = vi.fn(() => of({ aciertos: 2, total: 2, porcentaje: 100, aprobado: true }));
    const cargarAvance = vi.fn();
    const cargarCurso = vi.fn(() => of(curso));
    TestBed.configureTestingModule({
      imports: [ClaseComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ cursoId: 7, leccionId: 5 })) } },
        {
          provide: EducacionService,
          useValue: {
            obtenerClase: () => of({ ...leccion, resumen: '' }),
            cargarCurso,
            cargarAvance,
            responderQuiz,
            obtenerQuiz: () => of({
              id_leccion: 5,
              porcentaje_aprobacion: 70,
              preguntas: [
                { id: 1, enunciado: '¿Qué es un presupuesto?', opciones: [{ id: 11, texto: 'Un plan' }, { id: 12, texto: 'Un gasto' }] },
                { id: 2, enunciado: '¿Cada cuánto se revisa?', opciones: [{ id: 21, texto: 'Cada mes' }, { id: 22, texto: 'Nunca' }] },
              ],
            }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(ClaseComponent);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const componente = fixture.componentInstance;

    expect(raiz.querySelectorAll('.quiz fieldset legend')).toHaveLength(2);
    expect(raiz.querySelectorAll('input[type="radio"][name="pregunta-1"]')).toHaveLength(2);
    expect(raiz.textContent).not.toContain('Marcar como vista');

    raiz.querySelector<HTMLInputElement>('input[name="pregunta-1"][value="11"]')!.click();
    componente.responderQuiz();
    await fixture.whenStable();
    expect(raiz.querySelector('.quiz [role="alert"]')?.textContent).toContain('Te falta responder 1 pregunta.');
    expect(responderQuiz).not.toHaveBeenCalled();

    componente.elegir(2, 21);
    componente.responderQuiz();
    await fixture.whenStable();
    expect(responderQuiz).toHaveBeenCalledWith(5, [{ id_pregunta: 1, id_opcion: 11 }, { id_pregunta: 2, id_opcion: 21 }]);
    expect(raiz.querySelector('.quiz [role="status"]')?.textContent).toContain('Aprobaste.');
    expect(cargarAvance).toHaveBeenCalled();
    expect(cargarCurso).toHaveBeenCalledTimes(2);

    // Al fallar: la correcta en verde y la elegida equivocada en rojo
    componente.resultado.set({
      aciertos: 1, total: 2, porcentaje: 50, aprobado: false,
      detalle: [
        { id_pregunta: 1, id_opcion_elegida: 11, id_opcion_correcta: 11, acerto: true },
        { id_pregunta: 2, id_opcion_elegida: 21, id_opcion_correcta: 22, acerto: false, explicacion: 'Porque sí.' },
      ],
    });
    fixture.detectChanges();
    const opcion = (valor: number) => raiz.querySelector(`input[value="${valor}"]`)!.closest('label')!;
    expect(opcion(11).classList.contains('quiz__opcion--correcta')).toBe(true);
    expect(opcion(21).classList.contains('quiz__opcion--incorrecta')).toBe(true);
    expect(opcion(22).classList.contains('quiz__opcion--correcta')).toBe(true);
    expect(raiz.querySelectorAll('.quiz__explicacion').length).toBe(1);
    expect(raiz.querySelector('.quiz__explicacion')?.textContent).toContain('Porque sí.');
    expect(opcion(12).className).toBe('quiz__opcion');
  });
});
