import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';

import { Aliado, AlianzasService, Asesor, DatosAliado, DatosAsesor, TipoAliado, rutaLocal } from '../../../services/alianzas';
import { mensajeDeError } from '../../../services/api';
import { ToastService } from '../../../shared/services/toast';

type EdicionAliado = DatosAliado & { id: number };
type EdicionAsesor = DatosAsesor & { id: number };

/**
 * Maestro de aliados (bancos, fintech y comercios) y de los asesores de cada uno.
 * Retirar un aliado esconde sus ofertas de la vitrina hasta que se reactive.
 */
@Component({
  selector: 'app-editor-aliados',
  imports: [FormsModule],
  templateUrl: './editor-aliados.html',
  styleUrl: './editores-alianzas.css',
})
export class EditorAliadosComponent {
  private servicio = inject(AlianzasService);
  private toast = inject(ToastService);

  readonly tipos: TipoAliado[] = ['Bancos', 'Fintech', 'Comercio'];
  readonly aliados = this.servicio.aliados;
  readonly ruta = rutaLocal;

  aliado = signal<EdicionAliado | null>(null);
  porRetirar = signal<Aliado | null>(null);
  ocupado = signal(false);
  error = signal('');

  /** Aliado cuyos asesores se están viendo. */
  asesoresDe = signal<Aliado | null>(null);
  asesores = signal<Asesor[]>([]);
  asesor = signal<EdicionAsesor | null>(null);
  cargandoAsesores = signal(false);
  errorAsesores = signal('');

  editar(fila?: Aliado) {
    this.error.set('');
    this.porRetirar.set(null);
    this.aliado.set(
      fila
        ? { id: fila.id, nombre: fila.nombre, tipo: fila.tipo, siglas: fila.siglas, color: fila.color, descripcion: fila.descripcion, urlLogo: fila.urlLogo, activo: fila.activo }
        : { id: 0, nombre: '', tipo: 'Bancos', siglas: '', color: '', descripcion: '', urlLogo: '', activo: true }
    );
  }

  guardar(datos: EdicionAliado) {
    this.ejecutar(this.servicio.guardarAliado(datos, datos.id || undefined), datos.id ? 'Aliado actualizado.' : 'Aliado creado.', () =>
      this.aliado.set(null)
    );
  }

  confirmarRetiro(fila: Aliado) {
    this.ejecutar(this.servicio.retirarAliado(fila.id), `Se retiró ${fila.nombre}. Sus ofertas ya no se ven en la vitrina.`, () =>
      this.porRetirar.set(null)
    );
  }

  /** Reactivar manda el aliado completo con activo en true. */
  reactivar(fila: Aliado) {
    const { id, ...datos } = fila;
    this.ejecutar(this.servicio.guardarAliado({ ...datos, activo: true }, id), `${fila.nombre} volvió a estar activo.`);
  }

  // ---- Asesores ----

  verAsesores(fila: Aliado) {
    this.asesoresDe.set(fila);
    this.asesor.set(null);
    this.cargarAsesores();
  }

  cargarAsesores() {
    const aliado = this.asesoresDe();
    if (!aliado) return;
    this.cargandoAsesores.set(true);
    this.errorAsesores.set('');
    this.servicio.listarAsesores(aliado.id).subscribe({
      next: (lista) => {
        this.asesores.set(lista);
        this.cargandoAsesores.set(false);
      },
      error: (e) => {
        this.cargandoAsesores.set(false);
        this.errorAsesores.set(mensajeDeError(e));
      },
    });
  }

  editarAsesor(fila?: Asesor) {
    this.errorAsesores.set('');
    this.asesor.set(fila ? { ...fila } : { id: 0, nombre: '', apellido: '', email: '', telefono: '', especialidad: '', activo: true });
  }

  guardarAsesor(datos: EdicionAsesor) {
    const aliado = this.asesoresDe();
    if (!aliado) return;
    const { id, ...resto } = datos;
    this.cambiarAsesor(this.servicio.guardarAsesor(aliado.id, resto, id || undefined), id ? 'Asesor actualizado.' : 'Asesor creado.');
  }

  retirarAsesor(fila: Asesor) {
    const aliado = this.asesoresDe();
    if (!aliado) return;
    this.cambiarAsesor(this.servicio.retirarAsesor(aliado.id, fila.id), `Se retiró a ${fila.nombre} ${fila.apellido}.`);
  }

  private cambiarAsesor(peticion: Observable<unknown>, exito: string) {
    this.cargandoAsesores.set(true);
    this.errorAsesores.set('');
    peticion.subscribe({
      next: () => {
        this.toast.success(exito);
        this.asesor.set(null);
        this.cargarAsesores();
      },
      error: (e) => {
        this.cargandoAsesores.set(false);
        this.errorAsesores.set(mensajeDeError(e));
      },
    });
  }

  private ejecutar(peticion: Observable<unknown>, exito: string, despues?: () => void) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    peticion.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.toast.success(exito);
        despues?.();
      },
      error: (e) => {
        this.ocupado.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }
}
