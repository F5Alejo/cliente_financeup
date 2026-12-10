import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, Perfil } from '../../services/auth';
import { PoliticaService } from '../../services/politica';
import { mensajeDeError } from '../../services/api';
import { ToastService } from '../../shared/services/toast';
import { fechaMaximaNacimiento } from '../../shared/utils/politica';
import { formatearFecha } from '../../shared/utils/fechas';
import { BandaSeccionComponent } from '../../shared/components/banda-seccion/banda-seccion';
import { EstadoVacioComponent } from '../../shared/components/estado-vacio/estado-vacio';
import { BotonComponent } from '../../shared/components/ui/boton/boton';
import { EsqueletoComponent } from '../../shared/components/ui/esqueleto/esqueleto';

interface PasswordRules {
  minLength: boolean;
  hasNumber: boolean;
  hasUppercase: boolean;
}

type CampoPerfil = 'nombre' | 'apellido' | 'actual' | 'nueva' | 'confirmar' | 'codigo';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [EsqueletoComponent, FormsModule, RouterLink, BandaSeccionComponent, EstadoVacioComponent, BotonComponent],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class PerfilComponent implements OnInit {
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  /** Versión vigente de la política (tabla auth.version_politica), para compararla con la que aceptó. */
  readonly politica = inject(PoliticaService);

  // Lo que llega del MID. Como la app no usa zone.js, los datos que llegan
  // de una petición se guardan en signals para que la pantalla se actualice.
  perfil = signal<Perfil | null>(null);
  readonly cargando = this.authService.cargandoPerfil;
  readonly titulo = computed(() => {
    const perfil = this.perfil();
    return perfil ? `${perfil.nombre} ${perfil.apellido}`.trim() || 'Mi perfil' : 'Mi perfil';
  });
  errorCarga = signal('');
  guardando = signal(false);
  cambiandoPassword = signal(false);
  readonly errores = signal<Partial<Record<CampoPerfil, string>>>({});

  // ---------- Datos personales (formulario) ----------
  nombre = '';
  apellido = '';
  telefono = '';
  ciudad = '';
  direccion = '';
  fechaNacimiento = '';
  /** El MID solo acepta mayores de edad, también al editar la fecha */
  readonly fechaMaxima = fechaMaximaNacimiento();
  readonly formatearFecha = formatearFecha;

  // ---------- Cambiar contraseña ----------
  passwordActual = '';
  passwordNueva = '';
  passwordConfirmar = '';
  /** Con los códigos por correo prendidos, el MID pide el código antes de guardar */
  codigoCambio = '';
  pideCodigo = signal(false);

  rules: PasswordRules = {
    minLength: false,
    hasNumber: false,
    hasUppercase: false,
  };

  ngOnInit(): void {
    this.cargarPerfil();
    this.politica.cargar();
  }

  cargarPerfil(): void {
    this.errorCarga.set('');
    this.authService.obtenerPerfil().pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (perfil) => this.llenarFormulario(perfil),
      error: (error) => this.errorCarga.set(mensajeDeError(error)),
    });
  }

  private llenarFormulario(perfil: Perfil): void {
    this.nombre = perfil.nombre;
    this.apellido = perfil.apellido;
    this.telefono = perfil.telefono;
    this.ciudad = perfil.ciudad;
    this.direccion = perfil.direccion;
    this.fechaNacimiento = perfil.fecha_nacimiento;
    this.perfil.set(perfil);
  }

  guardarPerfil(): void {
    if (this.guardando()) return;

    const nombre = this.nombre.trim();
    const apellido = this.apellido.trim();
    const nombreInvalido = nombre.length < 3;
    const apellidoInvalido = apellido.length < 3;
    this.errores.update((errores) => ({
      ...errores,
      nombre: nombreInvalido ? 'Escribe un nombre de al menos 3 letras.' : undefined,
      apellido: apellidoInvalido ? 'Escribe un apellido de al menos 3 letras.' : undefined,
    }));
    if (nombreInvalido || apellidoInvalido) return;

    this.guardando.set(true);
    this.authService
      .actualizarPerfil({
        nombre,
        apellido,
        telefono: this.telefono.trim(),
        ciudad: this.ciudad.trim(),
        direccion: this.direccion.trim(),
        fecha_nacimiento: this.fechaNacimiento,
      })
      .subscribe({
        next: (perfil) => {
          this.guardando.set(false);
          this.llenarFormulario(perfil);
          this.toastService.success('Datos personales actualizados.');
        },
        error: (error) => {
          this.guardando.set(false);
          this.toastService.error(mensajeDeError(error));
        },
      });
  }

  onPasswordNuevaInput(nueva: string): void {
    this.limpiarError('nueva');
    this.limpiarError('confirmar');
    this.rules = {
      minLength: nueva.length >= 8,
      hasNumber: /\d/.test(nueva),
      hasUppercase: /[A-Z]/.test(nueva),
    };
  }

  limpiarError(campo: CampoPerfil): void {
    if (this.errores()[campo]) {
      this.errores.update((errores) => ({ ...errores, [campo]: undefined }));
    }
  }

  get todasLasReglasCumplidas(): boolean {
    return this.rules.minLength && this.rules.hasNumber && this.rules.hasUppercase;
  }

  cambiarPassword(): void {
    if (this.cambiandoPassword()) return;

    if (!this.passwordActual) {
      this.errores.update((errores) => ({ ...errores, actual: 'Escribe tu contraseña actual.' }));
      return;
    }

    if (!this.todasLasReglasCumplidas) {
      this.errores.update((errores) => ({ ...errores, nueva: 'Cumple los requisitos de la lista.' }));
      return;
    }

    // Aviso rápido sin esperar al MID (el MID también lo revisa contra la clave guardada).
    if (this.passwordNueva === this.passwordActual) {
      this.errores.update((errores) => ({ ...errores, nueva: 'La nueva contraseña no puede ser igual a la anterior.' }));
      return;
    }

    if (this.passwordNueva !== this.passwordConfirmar) {
      this.errores.update((errores) => ({ ...errores, confirmar: 'Repite la nueva contraseña.' }));
      return;
    }

    if (this.pideCodigo() && !/^\d{6}$/.test(this.codigoCambio.trim())) {
      this.errores.update((errores) => ({ ...errores, codigo: 'Escribe el código de 6 números que llegó a tu correo.' }));
      return;
    }

    this.cambiandoPassword.set(true);
    const codigo = this.pideCodigo() ? this.codigoCambio.trim() : undefined;
    this.authService.cambiarContrasena(this.passwordActual, this.passwordNueva, codigo).subscribe({
      next: (respuesta) => {
        this.cambiandoPassword.set(false);
        if (respuesta.requiere_codigo) {
          this.pideCodigo.set(true);
          this.toastService.info(respuesta.mensaje);
          return;
        }
        this.pideCodigo.set(false);
        this.codigoCambio = '';
        this.passwordActual = '';
        this.passwordNueva = '';
        this.passwordConfirmar = '';
        this.rules = { minLength: false, hasNumber: false, hasUppercase: false };
        this.toastService.success('Contraseña actualizada.');
      },
      error: (error) => {
        this.cambiandoPassword.set(false);
        this.toastService.error(mensajeDeError(error));
      },
    });
  }
}
