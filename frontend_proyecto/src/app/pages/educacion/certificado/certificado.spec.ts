import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, Subject, of } from 'rxjs';
import { EducacionService } from '../../../services/educacion';
import { TEXTOS_POR_DEFECTO, TextosEducacionService, reemplazar } from '../../../services/textos-educacion';
import { CertificadoComponent } from './certificado';

const CERTIFICADO = {
  codigo: 'CERT-PRUEBA',
  estudiante: 'Ana Torres',
  curso: 'Presupuesto personal',
  duracion: '15 minutos',
  fechaEmision: '2026-11-25',
};

describe('Certificado', () => {
  async function abrir(instructor: string, emision: Observable<typeof CERTIFICADO> = of(CERTIFICADO)) {
    TestBed.configureTestingModule({
      imports: [CertificadoComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ cursoId: 7 }) } } },
        {
          provide: TextosEducacionService,
          useValue: {
            cargar: () => {},
            texto: (clave: string, valores?: Record<string, string>) => reemplazar(TEXTOS_POR_DEFECTO[clave] ?? '', valores),
          },
        },
        {
          provide: EducacionService,
          useValue: {
            escuelas: () => [],
            cargarCatalogo: () => {},
            escuelaDeCurso: () => undefined,
            emitirCertificado: () => emision,
            cargarCurso: () => of({ instructor: { nombre: instructor } }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(CertificadoComponent);
    await fixture.whenStable();
    return fixture;
  }

  it('muestra el curso en la banda y los datos de emisión en el diploma', async () => {
    const raiz: HTMLElement = (await abrir('Laura Gómez')).nativeElement;

    expect(raiz.querySelector('app-banda-seccion h1')?.textContent?.trim()).toBe(CERTIFICADO.curso);
    expect(raiz.querySelector('article h2')?.textContent).toBe(CERTIFICADO.estudiante);
    expect(raiz.querySelector('article dl')?.textContent).toContain('25 de noviembre de 2026');
    expect(raiz.querySelector('article dl')?.textContent).toContain('Laura Gómez');
  });

  it('omite el dato de instructor si el curso no trae su nombre', async () => {
    const raiz: HTMLElement = (await abrir(' ')).nativeElement;
    expect(raiz.querySelector('article dl')?.textContent).not.toContain('Instructor');
  });

  it('mantiene el espacio del diploma durante su emisión', async () => {
    const emision = new Subject<typeof CERTIFICADO>();
    const fixture = await abrir('Laura Gómez', emision);
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('.diploma[aria-busy="true"] app-esqueleto')).not.toBeNull();

    emision.next(CERTIFICADO);
    emision.complete();
    await fixture.whenStable();
    expect(raiz.querySelector('.diploma[aria-busy="true"]')).toBeNull();
    expect(raiz.querySelector('article h2')?.textContent).toBe(CERTIFICADO.estudiante);
  });
});
