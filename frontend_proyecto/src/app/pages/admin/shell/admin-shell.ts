import { Component, ElementRef, HostListener, Injector, afterNextRender, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../../services/auth';
import { UsuariosService } from '../../../services/usuarios';
import { IconComponent, NombreIcono } from '../../../shared/components/icon/icon';
import { LogoComponent } from '../../../shared/components/logo/logo';
import { ToastContainerComponent } from '../../../shared/components/toast-container/toast-container';
import { AdminBusquedaService } from '../../../shared/services/admin-busqueda';

interface ItemNavegacion {
  etiqueta: string;
  icono: NombreIcono;
  ruta?: string;
  exacto?: boolean;
  /** Permiso que pide la pantalla (el mismo de data.permiso en las rutas). */
  permiso?: string;
}

interface GrupoNavegacion {
  titulo: string;
  items: ItemNavegacion[];
}

interface InfoRuta {
  titulo: string;
  migas: string[];
  buscaEn: string;
}

const LLAVE_SIDEBAR = 'financeup_admin_sidebar';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, ToastContainerComponent],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.css',
})
export class AdminShellComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private busquedaService = inject(AdminBusquedaService);
  private injector = inject(Injector);
  private botonAbrirMenu = viewChild.required<ElementRef<HTMLButtonElement>>('abrirMenu');
  private botonCerrarMenu = viewChild.required<ElementRef<HTMLButtonElement>>('cerrarMenu');
  private contenido = viewChild.required<ElementRef<HTMLElement>>('contenidoAdmin');

  readonly grupos: GrupoNavegacion[] = [
    {
      titulo: 'General',
      items: [
        { etiqueta: 'Dashboard', icono: 'dashboard', ruta: '/admin', exacto: true },
        { etiqueta: 'Usuarios', icono: 'users', ruta: '/admin/usuarios', permiso: 'usuarios.ver' },
        { etiqueta: 'Roles y permisos', icono: 'shield-check', ruta: '/admin/roles', permiso: 'admin' },
      ],
    },
    {
      titulo: 'Operación',
      items: [
        { etiqueta: 'Finanzas', icono: 'wallet', ruta: '/admin/finanzas', permiso: 'finanzas.ver' },
        { etiqueta: 'Inversiones', icono: 'trending-up', ruta: '/admin/inversiones', permiso: 'finanzas.ver' },
        { etiqueta: 'Metas', icono: 'target', ruta: '/admin/metas', permiso: 'finanzas.ver' },
        { etiqueta: 'Educación', icono: 'graduation-cap', ruta: '/admin/educacion', permiso: 'cursos.ver' },
        { etiqueta: 'Alianzas', icono: 'briefcase', ruta: '/admin/alianzas', permiso: 'alianzas.ver' },
        { etiqueta: 'PQR / Soporte', icono: 'life-buoy', ruta: '/admin/pqr', permiso: 'pqr.ver' },
      ],
    },
    {
      titulo: 'Sistema',
      items: [
        { etiqueta: 'Reportes', icono: 'bar-chart', ruta: '/admin/reportes', permiso: 'reportes.ver' },
        { etiqueta: 'Auditoría', icono: 'clipboard-list', ruta: '/admin/auditoria', permiso: 'reportes.ver' },
        { etiqueta: 'Configuración', icono: 'settings', ruta: '/admin/configuracion', permiso: 'admin' },
      ],
    },
  ];

  /** El menú solo muestra las pantallas que el rol puede abrir (los grupos vacíos no salen). */
  readonly gruposVisibles = this.grupos
    .map((grupo) => ({ ...grupo, items: grupo.items.filter((item) => !item.permiso || this.authService.puede(item.permiso)) }))
    .filter((grupo) => grupo.items.length > 0);

  colapsado = signal(this.leerColapsado());
  menuMovil = signal(false);
  panel = signal<'perfil' | null>(null);
  busqueda = signal('');

  readonly usuario = this.authService.obtenerUsuario();
  readonly esAdministrador = this.authService.puede('admin');
  /** "Administrador", o los roles de la base que tenga (Gerente, Asesor...). */
  readonly rolVisible = this.esAdministrador ? 'Administrador' : (this.usuario?.roles ?? []).join(', ') || 'Equipo';
  readonly nombre = this.usuario ? `${this.usuario.nombre} ${this.usuario.apellido ?? ''}`.trim() : 'Administrador';
  readonly iniciales = this.nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');

  info = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map(() => this.leerRuta()),
      startWith(this.leerRuta())
    ),
    { requireSync: true }
  );

  constructor() {
    // Usuarios lo leen la tabla, el dashboard, roles, reportes y auditoría: se pide una vez al entrar
    // (solo si el rol puede verlos; si no, el MID respondería 403).
    if (this.authService.puede('usuarios.ver')) {
      inject(UsuariosService).cargar();
    }

    effect(() => {
      this.info();
      if (untracked(this.menuMovil)) this.enfocarTrasRender(this.contenido().nativeElement);
      this.menuMovil.set(false);
      this.panel.set(null);
    });
  }

  abrirMenuMovil(): void {
    this.panel.set(null);
    this.menuMovil.set(true);
    this.enfocarTrasRender(this.botonCerrarMenu().nativeElement);
  }

  cerrarMenuMovil(): void {
    this.menuMovil.set(false);
    this.enfocarTrasRender(this.botonAbrirMenu().nativeElement);
  }

  enfocarContenido(): void {
    this.contenido().nativeElement.focus();
  }

  alternarColapso(): void {
    this.colapsado.update((valor) => !valor);
    try {
      localStorage.setItem(LLAVE_SIDEBAR, this.colapsado() ? '1' : '0');
    } catch {
      // El navegador puede bloquear el almacenamiento; la preferencia solo dura la sesión.
    }
  }

  alternarPanel(nombre: 'perfil', evento: Event): void {
    evento.stopPropagation();
    this.panel.update((actual) => (actual === nombre ? null : nombre));
  }

  buscar(): void {
    const texto = this.busqueda().trim();
    this.busquedaService.termino.set(texto);
    this.router.navigateByUrl(this.info().buscaEn);
  }

  cerrarSesion(): void {
    this.authService.cerrarSesion();
    this.router.navigateByUrl('/login');
  }

  @HostListener('document:click')
  cerrarPaneles(): void {
    this.panel.set(null);
  }

  @HostListener('document:keydown.escape')
  cerrarConEscape(): void {
    this.panel.set(null);
    if (this.menuMovil()) this.cerrarMenuMovil();
  }

  @HostListener('window:resize')
  cerrarAlCambiarAEscritorio(): void {
    if (this.menuMovil() && !window.matchMedia('(max-width: 960px)').matches) {
      this.menuMovil.set(false);
      this.enfocarTrasRender(this.contenido().nativeElement);
    }
  }

  private enfocarTrasRender(elemento: HTMLElement): void {
    // Espera a que se quite inert o se muestre el menú.
    afterNextRender(() => elemento.focus(), { injector: this.injector });
  }

  private leerRuta(): InfoRuta {
    let ruta = this.router.routerState.snapshot.root;
    while (ruta.firstChild) {
      ruta = ruta.firstChild;
    }
    const datos = ruta.data;
    return {
      titulo: datos['titulo'] ?? 'Administración',
      migas: datos['migas'] ?? ['Administración'],
      buscaEn: datos['buscaEn'] ?? '/admin/usuarios',
    };
  }

  private leerColapsado(): boolean {
    try {
      return localStorage.getItem(LLAVE_SIDEBAR) === '1';
    } catch {
      return false;
    }
  }
}
