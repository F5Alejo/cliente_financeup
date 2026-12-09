import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router, isActive } from '@angular/router';
import { AuthService } from '../../services/auth';
import { ToastService } from '../../shared/services/toast';
import { IconComponent } from '../../shared/components/icon/icon';
import { PaletaComandosComponent } from '../../shared/components/paleta-comandos/paleta-comandos';
import { LogoComponent } from '../../shared/components/logo/logo';
import { LetrasCambioComponent } from '../../shared/fancy/letras-cambio';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@angular/aria/menu';

interface NavItem {
  label: string;
  path: string;
  exact: boolean;
  requiereSesion?: boolean;
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    IconComponent,
    LogoComponent,
    LetrasCambioComponent,
    Menu,
    MenuItem,
    MenuTrigger,
    MenuContent,
    PaletaComandosComponent,
  ],
  host: { '(document:keydown)': 'atajoPaleta($event)' },
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class HeaderComponent {
  constructor(
    public authService: AuthService,
    private router: Router,
    private toastService: ToastService,
  ) {
    this.enAdmin = isActive('/admin', router, { paths: 'subset' });
  }

  private readonly enAdmin;
  private readonly injector = inject(Injector);
  private readonly botonPaleta = viewChild<ElementRef<HTMLButtonElement>>('botonPaleta');
  private focoAnterior: HTMLElement | null = null;
  readonly paletaAbierta = signal(false);

  get puedeAbrirPaleta(): boolean {
    return this.authService.estaAutenticado() && !this.enAdmin();
  }

  abrirPaleta(desde?: HTMLButtonElement): void {
    if (!this.puedeAbrirPaleta || this.paletaAbierta()) return;

    const boton = this.botonPaleta()?.nativeElement;
    const documento = boton?.ownerDocument;
    const activo = documento?.activeElement;
    this.focoAnterior =
      desde ??
      (activo instanceof HTMLElement && activo !== documento?.body ? activo : (boton ?? null));
    this.paletaAbierta.set(true);
  }

  cerrarPaleta(): void {
    this.paletaAbierta.set(false);
    const destino = this.focoAnterior;
    this.focoAnterior = null;
    // Un toque no siempre enfoca el botón. Restaura el origen al retirar el diálogo.
    afterNextRender(
      () => {
        if (destino?.isConnected) destino.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  atajoPaleta(evento: KeyboardEvent): void {
    const tieneModificador = evento.ctrlKey || evento.metaKey;
    if (
      !this.puedeAbrirPaleta ||
      !tieneModificador ||
      evento.altKey ||
      evento.shiftKey ||
      evento.key.toLowerCase() !== 'k'
    )
      return;

    evento.preventDefault();
    this.abrirPaleta();
  }

  navItems: NavItem[] = [
    { label: 'Inicio', path: '/home', exact: true },
    { label: 'Educación', path: '/educacion', exact: false },
    { label: 'Alianzas', path: '/alianzas', exact: false },
    { label: 'Finanzas', path: '/finanzas', exact: false, requiereSesion: true },
    { label: 'Soporte', path: '/centro-ayuda', exact: false },
  ];

  get navItemsVisibles(): NavItem[] {
    const autenticado = this.authService.estaAutenticado();
    return this.navItems.filter((item) => !item.requiereSesion || autenticado);
  }

  get iniciales(): string {
    const nombre = this.authService.obtenerNombre();
    return nombre.charAt(0).toUpperCase();
  }

  /** true si el usuario logueado tiene rol de administrador — controla si se
   *  muestra el link "Panel de administrador" en el desplegable del perfil. */
  get esAdmin(): boolean {
    return this.authService.obtenerUsuario()?.rol === 'admin';
  }

  /** Acción elegida en el menú de la cuenta (Angular Aria maneja teclado, foco y cierre). */
  elegir(opcion: string | undefined): void {
    if (opcion === 'perfil') this.router.navigateByUrl('/perfil');
    if (opcion === 'admin') this.router.navigateByUrl('/admin');
    if (opcion === 'salir') this.cerrarSesion();
  }

  cerrarSesion(): void {
    console.log('[FinanceUp] header cerrarSesion(): POST /logout y se borra sessionStorage financeup_user');
    this.authService.cerrarSesion();
    this.toastService.info('Sesión cerrada correctamente.');
    this.router.navigateByUrl('/login');
  }
}
