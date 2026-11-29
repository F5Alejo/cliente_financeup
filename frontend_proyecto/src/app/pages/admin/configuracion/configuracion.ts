import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, Perfil } from '../../../services/auth';
import { mensajeDeError } from '../../../services/api';
import { RolesService } from '../../../services/roles';
import { PASSWORD_PATRON } from '../../../services/usuarios';
import { IconComponent, NombreIcono } from '../../../shared/components/icon/icon';
import { ModalComponent } from '../../../shared/components/modal/modal';
import { ActividadAdminService } from '../../../shared/services/actividad-admin';
import { ToastService } from '../../../shared/services/toast';

type Seccion = 'perfil' | 'seguridad' | 'roles' | 'privacidad';

function coincideConfirmacion(grupo: AbstractControl): ValidationErrors | null {
  return grupo.get('nueva')?.value === grupo.get('confirmar')?.value ? null : { noCoincide: true };
}

@Component({
  selector: 'app-admin-configuracion',
  imports: [ReactiveFormsModule, RouterLink, IconComponent, ModalComponent],
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.css',
})
export class AdminConfiguracionComponent {
  private authService = inject(AuthService);
  private rolesService = inject(RolesService);
  private actividad = inject(ActividadAdminService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;

  readonly secciones: { valor: Seccion; etiqueta: string; icono: NombreIcono }[] = [
    { valor: 'perfil', etiqueta: 'Perfil', icono: 'user' },
    { valor: 'seguridad', etiqueta: 'Seguridad', icono: 'lock' },
    { valor: 'roles', etiqueta: 'Roles y permisos', icono: 'shield-check' },
    { valor: 'privacidad', etiqueta: 'Privacidad', icono: 'eye' },
  ];
  readonly totalPermisos = computed(() => this.rolesService.todosLosPermisos().length);

  seccion = signal<Seccion>('perfil');
  cerrandoTodas = signal(false);
  modal = signal<'cerrarTodas' | null>(null);
  errorPassword = signal('');

  usuario = signal(this.authService.obtenerUsuario());
  nombreCompleto = computed(() => {
    const u = this.usuario();
    return u ? `${u.nombre} ${u.apellido ?? ''}`.trim() : 'Administrador';
  });
  iniciales = computed(() => this.nombreCompleto().split(' ').slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join(''));
  roles = this.rolesService.roles;

  perfilForm = this.fb.group({
    nombre: [this.usuario()?.nombre ?? '', [Validators.required, Validators.minLength(3)]],
    apellido: [this.usuario()?.apellido ?? '', [Validators.required, Validators.minLength(3)]],
    email: [{ value: this.usuario()?.email ?? '', disabled: true }],
    telefono: ['', Validators.maxLength(20)],
    ciudad: [''],
    direccion: [''],
  });

  // La fecha de nacimiento no se edita aquí, pero se reenvía para no borrarla
  private fechaNacimiento = '';

  constructor() {
    this.rolesService.cargar();
    this.authService.obtenerPerfil().subscribe({
      next: (perfil) => this.llenarPerfil(perfil),
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }

  private llenarPerfil(perfil: Perfil): void {
    this.fechaNacimiento = perfil.fecha_nacimiento;
    this.perfilForm.reset({
      nombre: perfil.nombre,
      apellido: perfil.apellido,
      email: perfil.email,
      telefono: perfil.telefono,
      ciudad: perfil.ciudad,
      direccion: perfil.direccion,
    });
  }

  passwordForm = this.fb.group(
    {
      actual: ['', Validators.required],
      nueva: ['', [Validators.required, Validators.pattern(PASSWORD_PATRON)]],
      confirmar: ['', Validators.required],
      /** Solo se usa cuando el MID pide el código del correo */
      codigo: [''],
    },
    { validators: coincideConfirmacion }
  );
  /** Con los códigos por correo prendidos, el MID pide el código antes de guardar */
  pideCodigo = signal(false);

  errorPasswordCampo(campo: 'actual' | 'nueva' | 'confirmar'): string {
    const control = this.passwordForm.controls[campo];
    if (!control.touched) return '';
    if (campo === 'nueva' && control.invalid) return 'Mínimo 8 caracteres, con mayúscula, minúscula y número.';
    if (campo === 'actual' && control.invalid) return 'Escribe tu contraseña actual.';
    if (campo === 'confirmar' && (control.invalid || this.passwordForm.hasError('noCoincide'))) return 'Las contraseñas no coinciden.';
    return '';
  }

  guardarPerfil(): void {
    if (this.perfilForm.invalid) {
      this.perfilForm.markAllAsTouched();
      return;
    }
    const v = this.perfilForm.getRawValue();
    this.authService
      .actualizarPerfil({
        nombre: v.nombre.trim(),
        apellido: v.apellido.trim(),
        telefono: v.telefono.trim(),
        ciudad: v.ciudad.trim(),
        direccion: v.direccion.trim(),
        fecha_nacimiento: this.fechaNacimiento,
      })
      .subscribe({
        next: (perfil) => {
          this.llenarPerfil(perfil);
          this.usuario.set(this.authService.obtenerUsuario());
          this.actividad.registrar('Configuración', 'Actualizó su perfil');
          this.toastService.success('Perfil actualizado correctamente.');
        },
        error: (error) => this.toastService.error(mensajeDeError(error)),
      });
  }

  cambiarPassword(): void {
    this.errorPassword.set('');
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const { actual, nueva, codigo } = this.passwordForm.getRawValue();
    if (actual === nueva) {
      this.errorPassword.set('La nueva contraseña debe ser distinta de la actual.');
      return;
    }
    const codigoEscrito = (codigo ?? '').trim();
    if (this.pideCodigo() && !/^\d{6}$/.test(codigoEscrito)) {
      this.errorPassword.set('Escribe el código de 6 números que llegó a tu correo.');
      return;
    }
    this.authService.cambiarContrasena(actual ?? '', nueva ?? '', this.pideCodigo() ? codigoEscrito : undefined).subscribe({
      next: (respuesta) => {
        if (respuesta.requiere_codigo) {
          this.pideCodigo.set(true);
          this.toastService.info(respuesta.mensaje);
          return;
        }
        this.pideCodigo.set(false);
        this.passwordForm.reset();
        this.actividad.registrar('Seguridad', 'Cambió su contraseña');
        this.toastService.success('Contraseña actualizada correctamente.');
      },
      error: (error) => this.errorPassword.set(mensajeDeError(error)),
    });
  }

  descargarMisDatos(): void {
    const u = this.usuario();
    const datos = {
      perfil: u ? { nombre: u.nombre, apellido: u.apellido, email: u.email, telefono: u.telefono, documento: u.documento, direccion: u.direccion, rol: u.rol } : null,
      generadoEl: new Date().toISOString(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'mis-datos-financeup.json';
    enlace.click();
    URL.revokeObjectURL(url);
    this.actividad.registrar('Configuración', 'Descargó sus datos personales');
    this.toastService.success('Descarga iniciada.');
  }

  /** El MID invalida todos los tokens de la cuenta (queda en la auditoría) y aquí se borra la sesión local. */
  confirmarCerrarTodas(): void {
    if (this.cerrandoTodas()) return;
    this.cerrandoTodas.set(true);
    this.authService.cerrarTodasLasSesiones().subscribe({
      next: () => {
        this.modal.set(null);
        this.toastService.success('Se cerraron todas tus sesiones.');
        this.router.navigateByUrl('/login');
      },
      error: (error) => {
        this.cerrandoTodas.set(false);
        this.toastService.error(mensajeDeError(error));
      },
    });
  }
}
