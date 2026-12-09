import { LetrasCambioComponent } from '../../../shared/fancy/letras-cambio';
import { LogoComponent } from '../../../shared/components/logo/logo';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';
import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, RegistroPorConfirmar, Usuario } from '../../../services/auth';
import { mensajeDeError } from '../../../services/api';
import { ToastService } from '../../../shared/services/toast';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';

type LoginStage = 'credenciales' | 'verificacion';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [LetrasCambioComponent, LogoComponent, BotonComponent, FormsModule, RouterLink, BandaSeccionComponent, IconComponent],
  templateUrl: './login.html',
  styleUrl: '../acceso.css',
})
export class LoginComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  email = '';
  password = '';
  rememberMe = false;
  showPassword = false;
  codigo = '';

  // Cambian cuando responde el MID, por eso son signals (la app no usa zone.js)
  stage = signal<LoginStage>('credenciales');
  errorMessage = signal('');
  cargando = signal(false);

  /** Campo del código: cuando aparece (paso 2) recibe el foco. */
  private campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');

  /** Token temporal que da el MID en el paso 1; se usa para verificar o reenviar el código. */
  private tokenVerificacion = '';

  /**
   * true si el código es del registro: la cuenta todavía no existe y se crea al
   * confirmarlo (rutas /registro/...). false si es el código del login (/login/...).
   */
  private vieneDelRegistro = false;

  constructor() {
    // Si el usuario marcó "Recordar mi correo" antes, precargamos su correo
    const emailGuardado = localStorage.getItem('financeup_email');
    if (emailGuardado) {
      this.email = emailGuardado;
      this.rememberMe = true;
    }

    // Viene del registro: la cuenta se crea cuando escriba el código que llegó al correo
    const confirmar = (history.state as { confirmar?: RegistroPorConfirmar } | null)?.confirmar;
    if (confirmar?.tokenVerificacion) {
      this.email = confirmar.email;
      this.tokenVerificacion = confirmar.tokenVerificacion;
      this.vieneDelRegistro = true;
      this.stage.set('verificacion');
      this.toastService.info(confirmar.mensaje);
    }

    effect(() => this.campoCodigo()?.nativeElement.focus());
  }

  /** Paso 1: el MID revisa correo y contraseña. Al usuario le manda el código; el admin entra directo. */
  login(): void {
    if (this.cargando()) return;
    this.errorMessage.set('');
    this.cargando.set(true);
    console.log('[FinanceUp] login.ts login() → AuthService.iniciarSesion, campos: email, password (no se imprime)');

    this.authService.iniciarSesion(this.email.trim(), this.password).subscribe({
      next: (resultado) => {
        this.cargando.set(false);
        if (resultado.tipo === 'sesion') {
          this.entrar(resultado.usuario);
          return;
        }
        this.tokenVerificacion = resultado.tokenVerificacion;
        console.log('[FinanceUp] login.ts: el MID pidió código → stage = verificacion; tokenVerificacion guardado en memoria (no en storage)');
        this.vieneDelRegistro = false;
        this.codigo = '';
        this.stage.set('verificacion');
        this.toastService.info(resultado.mensaje);
      },
      error: (error) => {
        this.cargando.set(false);
        this.errorMessage.set(mensajeDeError(error));
      },
    });
  }

  /** Paso 2: con el código correcto el MID entrega el token y entramos. */
  verificarCodigo(): void {
    if (this.cargando()) return;
    this.errorMessage.set('');
    this.cargando.set(true);
    console.log('[FinanceUp] login.ts verificarCodigo() → POST /login/verificar con tokenVerificacion + codigo de', this.codigo.trim().length, 'dígitos');

    // Registro: el MID crea la cuenta al confirmar. Login: la cuenta ya existe.
    const verificar = this.vieneDelRegistro
      ? this.authService.verificarRegistro(this.tokenVerificacion, this.codigo.trim())
      : this.authService.verificarCodigo(this.tokenVerificacion, this.codigo.trim());

    verificar.subscribe({
      next: (usuario) => {
        this.cargando.set(false);
        this.entrar(usuario);
      },
      error: (error) => {
        this.cargando.set(false);
        this.codigo = '';
        this.errorMessage.set(mensajeDeError(error));
        this.campoCodigo()?.nativeElement.focus();
      },
    });
  }

  /** Sesión lista: recuerda el correo si se pidió y lleva a cada quien a su inicio. */
  private entrar(usuario: Usuario): void {
    console.log('[FinanceUp] login.ts entrar(): rememberMe =', this.rememberMe, '→ localStorage financeup_email;', 'la sesión ya está en sessionStorage financeup_user');
    if (this.rememberMe) {
      localStorage.setItem('financeup_email', this.email.trim());
    } else {
      localStorage.removeItem('financeup_email');
    }
    this.toastService.success(`Bienvenido ${usuario.nombre}`);
    this.router.navigateByUrl(this.authService.rutaDeInicio(usuario));
  }

  reenviarCodigo(): void {
    console.log('[FinanceUp] login.ts reenviarCodigo() → POST /login/reenviar');
    const reenviar = this.vieneDelRegistro
      ? this.authService.reenviarCodigoRegistro(this.tokenVerificacion)
      : this.authService.reenviarCodigo(this.tokenVerificacion);

    reenviar.subscribe({
      next: (respuesta) => this.toastService.info(respuesta.mensaje),
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }

  volverACredenciales(): void {
    this.stage.set('credenciales');
    this.errorMessage.set('');
    this.tokenVerificacion = '';
    this.vieneDelRegistro = false;
    this.codigo = '';
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }
}
