import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth';
import { mensajeDeError } from '../../../services/api';
import { ToastService } from '../../../shared/services/toast';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';
import { IconComponent } from '../../../shared/components/icon/icon';
import { PoliticaService } from '../../../services/politica';

/**
 * Primer ingreso de un usuario que no aceptó la política vigente: cuentas creadas por el admin,
 * con Google, o cuando la política cambia de versión. Sin aceptarla no entra a la app.
 */
@Component({
  selector: 'app-aceptar-politica',
  standalone: true,
  imports: [FormsModule, RouterLink, BandaSeccionComponent, IconComponent, BotonComponent],
  templateUrl: './aceptar-politica.html',
  styleUrl: '../acceso.css',
})
export class AceptarPoliticaComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  private politicaService = inject(PoliticaService);

  /** La versión vigente sale del MID (tabla auth.version_politica). */
  readonly version = this.politicaService.version;
  readonly vigencia = this.politicaService.vigencia;
  readonly nombre = this.authService.obtenerNombre();

  constructor() {
    this.politicaService.cargar();
  }

  acepta = false;
  intentoSinMarcar = signal(false);
  errorMessage = signal('');
  cargando = signal(false);

  aceptar(): void {
    if (this.cargando()) return;
    this.errorMessage.set('');
    if (!this.acepta) {
      this.intentoSinMarcar.set(true);
      document.getElementById('pol-acepta')?.focus();
      return;
    }

    this.cargando.set(true);
    this.authService.aceptarPolitica().subscribe({
      next: () => {
        this.cargando.set(false);
        this.toastService.success('Listo, ya puedes usar FinanceUp.');
        this.router.navigateByUrl(this.authService.rutaDeInicio(this.authService.obtenerUsuario()!));
      },
      error: (error) => {
        this.cargando.set(false);
        this.errorMessage.set(mensajeDeError(error));
      },
    });
  }

  /** Sin autorización no hay cuenta que usar: cierra la sesión. */
  salir(): void {
    this.authService.cerrarSesion();
    this.router.navigateByUrl('/login');
  }
}
