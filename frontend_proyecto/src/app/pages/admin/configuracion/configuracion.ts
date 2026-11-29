import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, Perfil } from '../../../services/auth';
import { mensajeDeError } from '../../../services/api';
import { PreferenciasAdminService } from '../../../services/preferencias-admin';
import { RolesService } from '../../../services/roles';
import { PASSWORD_PATRON } from '../../../services/usuarios';
import { IconComponent, NombreIcono } from '../../../shared/components/icon/icon';
import { ModalComponent } from '../../../shared/components/modal/modal';
import { ActividadAdminService } from '../../../shared/services/actividad-admin';
import { ToastService } from '../../../shared/services/toast';

type Seccion = 'perfil' | 'seguridad' | 'roles' | 'sistema' | 'privacidad';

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
  private preferencias = inject(PreferenciasAdminService);
  private rolesService = inject(RolesService);
  private actividad = inject(ActividadAdminService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;

  readonly secciones: { valor: Seccion; etiqueta: string; icono: NombreIcono }[] = [
    { valor: 'perfil', etiqueta: 'Perfil', icono: 'user' },
    { valor: 'seguridad', etiqueta: 'Seguridad', icono: 'lock' },
    { valor: 'roles', etiqueta: 'Roles y permisos', icono: 'shield-check' },
    { valor: 'sistema', etiqueta: 'Configuración del sistema', icono: 'settings' },
    { valor: 'privacidad', etiqueta: 'Privacidad', icono: 'eye' },
  ];
  readonly totalPermisos = computed(() => this.rolesService.todosLosPermisos().length);
  readonly retenciones = [90, 180, 365, 730];
  readonly expiraciones = [15, 30, 60, 120];

  seccion = signal<Seccion>('perfil');
  prefs = this.preferencias.prefs;
  cerrandoTodas = signal(false);
  modal = signal<'dosFactores' | 'cerrarTodas' | null>(null);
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

  sistemaForm = this.fb.group({
    moneda: [this.prefs().sistema.moneda],
    zonaHoraria: [this.prefs().sistema.zonaHoraria],
    idioma: [this.prefs().sistema.idioma],
    sesionExpiraMin: [this.prefs().sesionExpiraMin],
    mantenimiento: [this.prefs().sistema.mantenimiento],
  });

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

  alternarDosFactores(evento: Event): void {
    const activar = (evento.target as HTMLInputElement).checked;
    if (activar) {
      this.preferencias.actualizar({ dosFactores: true });
      this.actividad.registrar('Configuración', 'Activó la verificación en dos pasos');
      this.toastService.success('Verificación en dos pasos activada.');
      return;
    }
    // Se vuelve a marcar hasta que confirme en el modal.
    (evento.target as HTMLInputElement).checked = true;
    this.modal.set('dosFactores');
  }

  confirmarDesactivarDosFactores(): void {
    this.preferencias.actualizar({ dosFactores: false });
    this.actividad.registrar('Configuración', 'Desactivó la verificación en dos pasos');
    this.toastService.info('Verificación en dos pasos desactivada.');
    this.modal.set(null);
  }

  guardarSistema(): void {
    const v = this.sistemaForm.getRawValue();
    const datos = {
      sesionExpiraMin: Number(v.sesionExpiraMin),
      sistema: { moneda: v.moneda, zonaHoraria: v.zonaHoraria, idioma: v.idioma, mantenimiento: v.mantenimiento },
    };
    this.preferencias.actualizar(datos);
    console.log('[Admin Configuración] Configuración del sistema guardada:', datos);
    this.sistemaForm.markAsPristine();
    this.actividad.registrar('Configuración', 'Modificó la configuración del sistema', v.mantenimiento ? 'Modo mantenimiento activado.' : undefined);
    this.toastService.success('Configuración del sistema guardada.');
  }

  alternarPrivacidad(campo: 'datosDeUso' | 'mostrarUltimoAcceso', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).checked;
    this.preferencias.actualizar({ privacidad: { ...this.prefs().privacidad, [campo]: valor } });
    this.toastService.success('Preferencia de privacidad guardada.');
  }

  cambiarRetencion(evento: Event): void {
    const dias = Number((evento.target as HTMLSelectElement).value);
    this.preferencias.actualizar({ privacidad: { ...this.prefs().privacidad, retencionAuditoriaDias: dias } });
    this.toastService.success('Retención de la auditoría actualizada.');
  }

  descargarMisDatos(): void {
    const u = this.usuario();
    const datos = {
      perfil: u ? { nombre: u.nombre, apellido: u.apellido, email: u.email, telefono: u.telefono, documento: u.documento, direccion: u.direccion, rol: u.rol } : null,
      preferencias: this.prefs(),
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
