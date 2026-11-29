import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { NOMBRE_ROL_MIN_CARACTERES, RolAdmin, RolesService } from '../../../services/roles';
import { EstadoVacioComponent } from '../../../shared/components/estado-vacio/estado-vacio';
import { IconComponent } from '../../../shared/components/icon/icon';
import { ModalComponent } from '../../../shared/components/modal/modal';
import { AccionMenu, RowMenuComponent } from '../../../shared/components/row-menu/row-menu';
import { ToastService } from '../../../shared/services/toast';
import { enlazarConShell } from '../../../shared/utils/lista';

interface ModalRol {
  tipo: 'formulario' | 'eliminar';
  rol: RolAdmin | null;
}

@Component({
  selector: 'app-admin-roles',
  imports: [ReactiveFormsModule, IconComponent, ModalComponent, RowMenuComponent, EstadoVacioComponent],
  templateUrl: './roles.html',
  styleUrl: './roles.css',
})
export class AdminRolesComponent {
  private rolesService = inject(RolesService);
  private toastService = inject(ToastService);
  private fb = inject(FormBuilder).nonNullable;

  readonly modulos = this.rolesService.modulos;
  readonly totalPermisos = computed(() => this.rolesService.todosLosPermisos().length);
  readonly esqueletos = [1, 2, 3, 4];

  cargando = this.rolesService.cargando;
  error = this.rolesService.error;
  roles = this.rolesService.roles;
  /** Mientras se espera al MID no se deja enviar dos veces. */
  guardando = signal(false);
  seleccionadoId = signal<number | null>(null);
  modal = signal<ModalRol | null>(null);
  errorModal = signal('');

  formulario = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(NOMBRE_ROL_MIN_CARACTERES)]],
    descripcion: [''],
    copiarDe: [''],
  });

  seleccionado = computed(() => this.roles().find((r) => r.id === this.seleccionadoId()) ?? this.roles()[0]);
  /** Permisos marcados en pantalla; vuelve a los del rol cada vez que cambia el rol o llegan datos nuevos. */
  borrador = linkedSignal(() => [...(this.seleccionado()?.permisos ?? [])]);
  sucio = computed(() => {
    const original = this.seleccionado()?.permisos ?? [];
    const actual = this.borrador();
    return original.length !== actual.length || original.some((p) => !actual.includes(p));
  });

  constructor() {
    this.rolesService.cargar();
    enlazarConShell(() => undefined, () => this.abrirFormulario());
  }

  filas = computed(() => this.roles().map((rol) => ({ rol, acciones: this.accionesDe(rol) })));

  recargar(): void {
    this.rolesService.cargar();
  }

  accionesDe(rol: RolAdmin): AccionMenu[] {
    return [
      { id: 'editar', etiqueta: 'Editar', icono: 'pencil', deshabilitado: rol.bloqueado },
      { id: 'duplicar', etiqueta: 'Duplicar', icono: 'copy' },
      { id: 'eliminar', etiqueta: 'Eliminar', icono: 'trash', peligro: true, separador: true, deshabilitado: rol.sistema },
    ];
  }

  seleccionar(rol: RolAdmin): void {
    if (rol.id === this.seleccionado()?.id) return;
    if (this.sucio()) {
      this.toastService.info('Se descartaron los cambios sin guardar.');
    }
    this.seleccionadoId.set(rol.id);
  }

  tiene(permiso: string): boolean {
    return this.borrador().includes(permiso);
  }

  alternar(permiso: string): void {
    this.borrador.update((lista) => (lista.includes(permiso) ? lista.filter((p) => p !== permiso) : [...lista, permiso]));
  }

  permisosDeModulo(moduloId: string): string[] {
    return this.modulos().find((m) => m.id === moduloId)?.acciones.map((a) => `${moduloId}.${a.id}`) ?? [];
  }

  moduloCompleto(moduloId: string): boolean {
    return this.permisosDeModulo(moduloId).every((p) => this.tiene(p));
  }

  alternarModulo(moduloId: string): void {
    const permisos = this.permisosDeModulo(moduloId);
    const completo = this.moduloCompleto(moduloId);
    this.borrador.update((lista) => {
      const resto = lista.filter((p) => !permisos.includes(p));
      return completo ? resto : [...resto, ...permisos];
    });
  }

  descartar(): void {
    this.borrador.set([...(this.seleccionado()?.permisos ?? [])]);
  }

  guardarPermisos(): void {
    const rol = this.seleccionado();
    if (!rol || this.guardando()) return;

    this.guardando.set(true);
    this.rolesService.guardarPermisos(rol.id, this.borrador()).subscribe({
      next: () => {
        this.guardando.set(false);
        this.toastService.success(`Permisos del rol ${rol.nombre} actualizados.`);
      },
      error: (error) => {
        this.guardando.set(false);
        this.toastService.error(mensajeDeError(error));
      },
    });
  }

  alElegirAccion(id: string, rol: RolAdmin): void {
    if (id === 'editar') this.abrirFormulario(rol);
    if (id === 'duplicar') this.duplicar(rol);
    if (id === 'eliminar') {
      this.errorModal.set('');
      this.modal.set({ tipo: 'eliminar', rol });
    }
  }

  abrirFormulario(rol: RolAdmin | null = null): void {
    this.errorModal.set('');
    this.formulario.reset({ nombre: rol?.nombre ?? '', descripcion: rol?.descripcion ?? '', copiarDe: '' });
    this.modal.set({ tipo: 'formulario', rol });
  }

  cerrarModal(): void {
    this.modal.set(null);
  }

  guardarFormulario(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.errorModal.set(`El nombre debe tener mínimo ${NOMBRE_ROL_MIN_CARACTERES} caracteres.`);
      return;
    }
    if (this.guardando()) return;

    const { nombre, descripcion, copiarDe } = this.formulario.getRawValue();
    const edicion = this.modal()?.rol;
    const aviso = this.rolesService.validarNombre(nombre, edicion?.id);
    if (aviso) {
      this.errorModal.set(aviso);
      return;
    }

    this.guardando.set(true);
    const peticion: Observable<number | void> = edicion
      ? this.rolesService.editar(edicion.id, nombre, descripcion)
      : this.rolesService.crear(nombre, descripcion, copiarDe ? Number(copiarDe) : undefined);

    peticion.subscribe({
      next: (idNuevo) => {
        this.guardando.set(false);
        this.toastService.success(edicion ? 'Rol actualizado correctamente.' : 'Rol creado correctamente.');
        if (typeof idNuevo === 'number') this.seleccionadoId.set(idNuevo);
        this.cerrarModal();
      },
      error: (error) => {
        this.guardando.set(false);
        this.errorModal.set(mensajeDeError(error));
      },
    });
  }

  duplicar(rol: RolAdmin): void {
    if (this.guardando()) return;

    this.guardando.set(true);
    this.rolesService.duplicar(rol).subscribe({
      next: (idNuevo) => {
        this.guardando.set(false);
        this.seleccionadoId.set(idNuevo);
        this.toastService.success(`Rol duplicado como «${this.seleccionado()?.nombre}».`);
      },
      error: (error) => {
        this.guardando.set(false);
        this.toastService.error(mensajeDeError(error));
      },
    });
  }

  confirmarEliminacion(): void {
    const rol = this.modal()?.rol;
    if (!rol || this.guardando()) return;

    this.guardando.set(true);
    this.rolesService.eliminar(rol.id).subscribe({
      next: () => {
        this.guardando.set(false);
        this.toastService.success(`Rol «${rol.nombre}» eliminado.`);
        if (this.seleccionadoId() === rol.id) this.seleccionadoId.set(null);
        this.cerrarModal();
      },
      error: (error) => {
        this.guardando.set(false);
        this.errorModal.set(mensajeDeError(error));
      },
    });
  }
}
