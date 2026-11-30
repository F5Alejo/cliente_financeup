import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AlianzasService } from '../../../services/alianzas';
import { AuthService } from '../../../services/auth';
import { EducacionService } from '../../../services/educacion';
import { PqrService } from '../../../services/pqr';
import { UsuariosService } from '../../../services/usuarios';
import { IconComponent, NombreIcono } from '../../../shared/components/icon/icon';
import { KpiComponent, TendenciaKpi } from '../../../shared/components/kpi/kpi';
import { ActividadAdminService, ModuloAdmin } from '../../../shared/services/actividad-admin';
import { AdminBusquedaService } from '../../../shared/services/admin-busqueda';
import { diasDesde, formatearFechaHora, parsearFecha, tiempoRelativo } from '../../../shared/utils/fechas';

type Tono = 'primary' | 'warning' | 'danger' | 'neutral';

interface EventoLinea {
  ms: number;
  fecha: string;
  titulo: string;
  detalle: string;
  icono: NombreIcono;
  tono: Tono;
}

interface Alerta {
  titulo: string;
  detalle: string;
  ruta: string;
  nivel: 'warning' | 'info';
}

const ICONO_MODULO: Record<ModuloAdmin, NombreIcono> = {
  Usuarios: 'users',
  Finanzas: 'wallet',
  Inversiones: 'trending-up',
  Metas: 'target',
  Educación: 'graduation-cap',
  Alianzas: 'briefcase',
  PQR: 'life-buoy',
  Roles: 'shield-check',
  Reportes: 'bar-chart',
  Seguridad: 'lock',
  Configuración: 'settings',
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Convierte fechas como "12 ago 2025" (formato de las PQR) en milisegundos; null si no se reconoce. */
function fechaTextoAMs(texto: string): number | null {
  const partes = /^(\d{1,2}) (\w{3}) (\d{4})$/.exec(texto.trim());
  const mes = partes ? MESES.indexOf(partes[2].toLowerCase()) : -1;
  return partes && mes >= 0 ? new Date(Number(partes[3]), mes, Number(partes[1])).getTime() : null;
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, IconComponent, KpiComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class AdminDashboardComponent {
  private usuariosService = inject(UsuariosService);
  private pqrService = inject(PqrService);
  private alianzasService = inject(AlianzasService);
  private educacionService = inject(EducacionService);
  // Los cursos salen del catálogo del MID; se pide una vez y lo comparten todas las pantallas
  private readonly catalogo = this.educacionService.escuelas().length === 0 && this.educacionService.cargarCatalogo();
  private actividadAdmin = inject(ActividadAdminService);
  private shell = inject(AdminBusquedaService);
  private router = inject(Router);
  private authService = inject(AuthService);

  /** Cada indicador sale solo si el rol puede ver ese módulo (el MID niega el resto). */
  readonly ver = {
    usuarios: this.authService.puede('usuarios.ver'),
    pqr: this.authService.puede('pqr.ver'),
    alianzas: this.authService.puede('alianzas.ver'),
    cursos: this.authService.puede('cursos.ver'),
    actividad: this.authService.puede('reportes.ver'),
  };

  puede(permiso: string): boolean {
    return this.authService.puede(permiso);
  }

  constructor() {
    // Ofertas, solicitudes de crédito y PQR salen del MID
    this.alianzasService.cargarOfertas();
    if (this.ver.alianzas) this.alianzasService.cargarSolicitudesAdmin();
    if (this.ver.pqr) this.pqrService.cargarPqrAdmin();
    if (this.ver.actividad) this.actividadAdmin.cargar();
  }

  readonly esqueletos = [1, 2, 3, 4, 5];
  // El skeleton se ve mientras llega alguna de las listas del MID
  readonly cargando = computed(
    () =>
      this.usuariosService.cargando() ||
      this.pqrService.cargando() ||
      this.alianzasService.cargando() ||
      this.actividadAdmin.cargando()
  );

  private usuarios = computed(() => {
    this.usuariosService.cambios();
    return this.usuariosService.listar();
  });

  totalUsuarios = computed(() => this.usuarios().length);
  activos = computed(() => this.usuarios().filter((u) => u.estado === 'activo').length);
  bloqueados = computed(() => this.usuarios().filter((u) => u.estado === 'bloqueado').length);
  suspendidos = computed(() => this.usuarios().filter((u) => u.estado === 'suspendido').length);
  porcentajeActivos = computed(() => (this.totalUsuarios() ? Math.round((this.activos() / this.totalUsuarios()) * 100) : 0));

  tendenciaRegistros = computed<TendenciaKpi>(() => {
    const dias = (u: { fechaRegistro?: string }) => (u.fechaRegistro ? diasDesde(u.fechaRegistro) : Infinity);
    const actuales = this.usuarios().filter((u) => dias(u) <= 30).length;
    const previos = this.usuarios().filter((u) => dias(u) > 30 && dias(u) <= 60).length;
    const diferencia = actuales - previos;
    return {
      texto: `${diferencia > 0 ? '+' : ''}${diferencia} vs. 30 días previos`,
      direccion: diferencia > 0 ? 'sube' : diferencia < 0 ? 'baja' : 'igual',
    };
  });

  pqrPendientes = computed(() => this.pqrService.pqrsAdmin().filter((p) => p.estado === 'Abierta' || p.estado === 'En revisión'));
  pqrAlta = computed(() => this.pqrPendientes().filter((p) => p.prioridad === 'Alta').length);
  alianzasActivas = computed(() => this.alianzasService.ofertas().length);
  solicitudesEnEstudio = computed(() => this.alianzasService.solicitudes().filter((s) => s.estado === 'En estudio').length);
  cursosPublicados = computed(() => this.educacionService.todosLosCursos().length);
  escuelas = computed(() => this.educacionService.escuelas().length);

  eventos = computed<EventoLinea[]>(() => {
    const lista: EventoLinea[] = [];
    const agregar = (fecha: string, ms: number, titulo: string, detalle: string, icono: NombreIcono, tono: Tono) =>
      lista.push({ ms, fecha, titulo, detalle, icono, tono });

    for (const u of this.usuarios()) {
      if (u.fechaRegistro) {
        agregar(u.fechaRegistro, parsearFecha(u.fechaRegistro).getTime(), 'Usuario registrado', `${u.nombre} ${u.apellido ?? ''}`.trim() + ` · ${u.email}`, 'user-plus', 'primary');
      }
    }
    for (const p of this.pqrService.pqrsAdmin()) {
      const ms = fechaTextoAMs(p.fechaCreacion);
      if (ms !== null) agregar(new Date(ms).toISOString(), ms, 'PQR recibido', `${p.titulo} · ${p.radicado}`, 'life-buoy', 'warning');
    }
    // Bitácora del MID: los inicios de sesión y las PQR (ya listadas arriba) se dejan para la auditoría
    for (const e of this.actividadAdmin.eventos()) {
      if (e.modulo === 'Seguridad' || e.modulo === 'PQR') continue;
      agregar(e.fecha, parsearFecha(e.fecha).getTime(), e.titulo, e.detalle ?? e.modulo, ICONO_MODULO[e.modulo], 'primary');
    }
    return lista.sort((a, b) => b.ms - a.ms).slice(0, 8);
  });

  alertas = computed<Alerta[]>(() => {
    const lista: Alerta[] = [];
    const plural = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`;

    const pendientes = this.pqrPendientes().length;
    if (pendientes) {
      lista.push({
        titulo: `${plural(pendientes, 'PQR pendiente', 'PQR pendientes')} de respuesta`,
        detalle: this.pqrAlta() ? `${this.pqrAlta()} con prioridad alta.` : 'Ninguna con prioridad alta.',
        ruta: '/admin/pqr',
        nivel: 'warning',
      });
    }
    if (this.solicitudesEnEstudio()) {
      lista.push({
        titulo: `${plural(this.solicitudesEnEstudio(), 'solicitud de alianza', 'solicitudes de alianza')} en estudio`,
        detalle: 'Esperan una decisión del equipo.',
        ruta: '/admin/alianzas',
        nivel: 'warning',
      });
    }
    if (this.bloqueados()) {
      lista.push({
        titulo: plural(this.bloqueados(), 'cuenta bloqueada', 'cuentas bloqueadas'),
        detalle: 'Revisa si alguna debe reactivarse.',
        ruta: '/admin/usuarios',
        nivel: 'info',
      });
    }
    if (this.suspendidos()) {
      lista.push({
        titulo: plural(this.suspendidos(), 'cuenta suspendida', 'cuentas suspendidas'),
        detalle: 'Suspensiones temporales vigentes.',
        ruta: '/admin/usuarios',
        nivel: 'info',
      });
    }
    return lista;
  });

  relativo(fecha: string): string {
    return tiempoRelativo(fecha);
  }

  completa(fecha: string): string {
    return formatearFechaHora(fecha);
  }

  crear(ruta: string): void {
    this.shell.accion.set('nuevo');
    this.router.navigateByUrl(ruta);
  }
}
