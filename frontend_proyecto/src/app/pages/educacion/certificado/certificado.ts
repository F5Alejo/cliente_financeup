import { RevueltoComponent } from '../../../shared/fancy/revuelto';
import { IconComponent } from '../../../shared/components/icon/icon';
import { finalize } from 'rxjs';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Certificado, Curso } from '../educacion/educacion.model';
import { EducacionService } from '../../../services/educacion';
import { TextosEducacionService } from '../../../services/textos-educacion';
import { mensajeDeError } from '../../../services/api';
import { ToastService } from '../../../shared/services/toast';
import { LogoComponent } from '../../../shared/components/logo/logo';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';

@Component({
  selector: 'app-certificado',
  standalone: true,
  imports: [RevueltoComponent, IconComponent, EsqueletoComponent, LogoComponent, BandaSeccionComponent, BotonComponent],
  templateUrl: './certificado.html',
  styleUrl: './certificado.css',
})
export class CertificadoComponent {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly educacionService = inject(EducacionService);
  private readonly toastService = inject(ToastService);
  /** Frases del certificado que el admin puede cambiar; {curso} y {estudiante} se reemplazan aquí. */
  readonly textos = inject(TextosEducacionService);
  readonly marcadores = computed(() => ({
    curso: this.certificado()?.curso ?? '',
    estudiante: this.certificado()?.estudiante ?? '',
  }));

  private readonly cursoId = Number(this.ruta.snapshot.paramMap.get('cursoId'));

  // Signals: la pantalla cambia cuando responde el MID
  readonly certificado = signal<Certificado | null>(null);
  readonly curso = signal<Curso | null>(null);
  readonly error = signal('');
  readonly cargando = signal(false);

  readonly escuela = computed(() => this.educacionService.escuelaDeCurso(this.cursoId));

  constructor() {
    this.textos.cargar();
    if (this.educacionService.escuelas().length === 0) {
      this.educacionService.cargarCatalogo();
    }

    this.cargarCertificado();

    this.educacionService.cargarCurso(this.cursoId).subscribe({
      next: (curso) => this.curso.set(curso),
      error: () => this.curso.set(null),
    });
  }

  cargarCertificado(): void {
    this.error.set('');
    this.cargando.set(true);
    // Si ya se emitió, el MID devuelve el mismo código.
    this.educacionService.emitirCertificado(this.cursoId).pipe(
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: (certificado) => this.certificado.set(certificado),
      error: (error) => this.error.set(mensajeDeError(error)),
    });
  }

  /** "2026-11-25" → "25 de noviembre de 2026" */
  readonly fecha = computed(() => {
    const emision = this.certificado()?.fechaEmision;
    if (!emision) return '';
    const [anio, mes, dia] = emision.split('-').map(Number);
    return new Date(anio, mes - 1, dia).toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  });

  descargar(): void {
    this.toastService.info('Abriendo el diálogo de impresión para guardarlo en PDF.');
    window.print();
  }

  volverAlCurso(): void {
    this.router.navigate(['/educacion/curso', this.cursoId]);
  }

  seguirAprendiendo(): void {
    this.router.navigate(['/educacion']);
  }
}
