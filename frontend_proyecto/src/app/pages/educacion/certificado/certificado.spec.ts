import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EducacionService } from '../../../services/educacion';
import { CertificadoComponent } from './certificado';

const CERTIFICADO = {
  codigo: 'CERT-PRUEBA',
  estudiante: 'Ana Torres',
  curso: 'Presupuesto personal',
  duracion: '15 minutos',
  fechaEmision: '2026-11-25',
};

describe('Certificado', () => {
  async function abrir(instructor: string) {
    TestBed.configureTestingModule({
      imports: [CertificadoComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ cursoId: 7 }) } } },
        {
          provide: EducacionService,
          useValue: {
            escuelas: () => [],
            cargarCatalogo: () => {},
            escuelaDeCurso: () => undefined,
            emitirCertificado: () => of(CERTIFICADO),
            cargarCurso: () => of({ instructor: { nombre: instructor } }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(CertificadoComponent);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra el curso en la banda y los datos de emisión en el diploma', async () => {
    const raiz = await abrir('Laura Gómez');

    expect(raiz.querySelector('app-banda-seccion h1')?.textContent?.trim()).toBe(CERTIFICADO.curso);
    expect(raiz.querySelector('article h2')?.textContent).toBe(CERTIFICADO.estudiante);
    expect(raiz.querySelector('article dl')?.textContent).toContain('25 de noviembre de 2026');
    expect(raiz.querySelector('article dl')?.textContent).toContain('Laura Gómez');
  });

  it('omite el dato de instructor si el curso no trae su nombre', async () => {
    const raiz = await abrir(' ');
    expect(raiz.querySelector('article dl')?.textContent).not.toContain('Instructor');
  });
});
