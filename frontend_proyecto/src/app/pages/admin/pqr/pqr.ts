import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdjuntoPqr, DetallePqr, EstadoPqr, Pqr, PqrService, PrioridadPqr } from '../../../services/pqr';
import { mensajeDeError } from '../../../services/api';
import { KpiComponent } from '../../../shared/components/kpi/kpi';
import { ModalComponent } from '../../../shared/components/modal/modal';
import { AccionMenu, RowMenuComponent } from '../../../shared/components/row-menu/row-menu';
import { ActividadAdminService } from '../../../shared/services/actividad-admin';
import { CeldaTablaDirective, ColumnaTabla, FiltroTabla, TablaAdminComponent } from '../../../shared/components/tabla-admin/tabla-admin';
import { ToastService } from '../../../shared/services/toast';
import { enlazarConShell } from '../../../shared/utils/lista';

interface ModalPqr {
  tipo: 'detalle' | 'eliminar';
  pqr: Pqr;
}

const CLASE_ESTADO: Record<EstadoPqr, string> = {
  Abierta: 'badge-suspendido',
  'En revisión': 'badge-pendiente',
  Resuelta: 'badge-activo',
  Cerrada: 'badge-activo',
  Rechazada: 'badge-bloqueado',
};
const CLASE_PRIORIDAD: Record<PrioridadPqr, string> = {
  Alta: 'badge-bloqueado',
  Media: 'badge-pendiente',
  Baja: 'badge-suspendido',
};

@Component({
  selector: 'app-admin-pqr',
  imports: [FormsModule, KpiComponent, ModalComponent, RowMenuComponent, TablaAdminComponent, CeldaTablaDirective],
  templateUrl: './pqr.html',
  styleUrl: './pqr.css',
})
export class AdminPqrComponent {
  private pqrService = inject(PqrService);
  private toastService = inject(ToastService);
  private actividad = inject(ActividadAdminService);

  readonly estados: EstadoPqr[] = ['Abierta', 'En revisión', 'Resuelta', 'Cerrada', 'Rechazada'];
  readonly claseEstado = CLASE_ESTADO;
  readonly clasePrioridad = CLASE_PRIORIDAD;
  readonly columnas: ColumnaTabla<Pqr>[] = [
    { clave: 'pqr', titulo: 'PQR', ordenable: true, valor: (p) => p.titulo },
    { clave: 'tipo', titulo: 'Tipo', ordenable: true, valor: (p) => p.tipo },
    { clave: 'prioridad', titulo: 'Prioridad', ordenable: true, valor: (p) => p.prioridad },
    { clave: 'estado', titulo: 'Estado', ordenable: true, valor: (p) => p.estado },
    { clave: 'fecha', titulo: 'Fecha', valor: (p) => p.fechaCreacion || null },
    { clave: 'acciones', titulo: 'Acciones', acciones: true },
  ];
  readonly identificar = (p: Pqr) => p.id;
  readonly buscarPqr = (p: Pqr) => `${p.titulo} ${p.radicado} ${p.categoria} ${p.usuario}`;

  // Lista que trae el MID (GET /admin/pqr)
  readonly pqrs = this.pqrService.pqrsAdmin;
  readonly cargando = this.pqrService.cargando;
  readonly error = this.pqrService.error;

  busqueda = signal('');
  filtroPrioridad = signal<PrioridadPqr | ''>('');
  modal = signal<ModalPqr | null>(null);

  // Detalle abierto en el modal: conversación y adjuntos (GET /pqr/radicado/:radicado)
  detalle = signal<DetallePqr | null>(null);
  mensajeAdmin = '';
  estadoRespuesta: EstadoPqr = 'En revisión';
  enviando = signal(false);
  errorModal = signal('');

  private esPendiente = (p: Pqr) => p.estado === 'Abierta' || p.estado === 'En revisión';
  private esResuelta = (p: Pqr) => p.estado === 'Resuelta' || p.estado === 'Cerrada';

  readonly filtrosEstado: FiltroTabla<Pqr>[] = [
    { etiqueta: 'Todas' },
    { etiqueta: 'Pendientes', coincide: this.esPendiente },
    { etiqueta: 'Resueltas', coincide: this.esResuelta },
    { etiqueta: 'Rechazadas', coincide: (p) => p.estado === 'Rechazada' },
  ];

  total = computed(() => this.pqrs().length);
  pendientes = computed(() => this.pqrs().filter(this.esPendiente).length);
  resueltos = computed(() => this.pqrs().filter(this.esResuelta).length);
  rechazados = computed(() => this.pqrs().filter((p) => p.estado === 'Rechazada').length);
  altaPrioridad = computed(() => this.pqrs().filter((p) => this.esPendiente(p) && p.prioridad === 'Alta').length);

  filtroAdicional = computed(() => {
    const prioridad = this.filtroPrioridad();
    return prioridad ? (p: Pqr) => p.prioridad === prioridad : null;
  });

  constructor() {
    enlazarConShell((texto) => this.busqueda.set(texto));
    this.cargar();
  }

  cargar(): void {
    this.pqrService.cargarPqrAdmin();
  }

  accionesDe(pqr: Pqr): AccionMenu[] {
    const acciones: AccionMenu[] = [{ id: 'detalle', etiqueta: 'Ver detalle y responder', icono: 'eye' }];
    if (pqr.estado !== 'En revisión') acciones.push({ id: 'En revisión', etiqueta: 'Marcar en revisión', icono: 'clock', separador: true });
    if (pqr.estado !== 'Resuelta') acciones.push({ id: 'Resuelta', etiqueta: 'Marcar como resuelta', icono: 'check-circle', separador: pqr.estado === 'En revisión' });
    if (pqr.estado !== 'Rechazada') acciones.push({ id: 'Rechazada', etiqueta: 'Rechazar', icono: 'ban' });
    acciones.push({ id: 'eliminar', etiqueta: 'Eliminar', icono: 'trash', peligro: true, separador: true });
    return acciones;
  }

  alElegirAccion(id: string, pqr: Pqr): void {
    if (id === 'detalle') this.abrirDetalle(pqr);
    else if (id === 'eliminar') this.modal.set({ tipo: 'eliminar', pqr });
    else this.cambiarEstado(pqr, id as EstadoPqr);
  }

  abrirDetalle(pqr: Pqr): void {
    this.modal.set({ tipo: 'detalle', pqr });
    this.estadoRespuesta = pqr.estado;
    this.detalle.set(null);
    this.pqrService.verPqr(pqr.radicado).subscribe({
      next: (detalle) => this.detalle.set(detalle),
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }

  abrirAdjunto(archivo: AdjuntoPqr): void {
    const vista = window.open('about:blank', '_blank');
    if (vista) vista.opener = null;
    this.pqrService.descargarAdjunto(archivo.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (vista) {
          vista.location.href = url;
        } else {
          const enlace = document.createElement('a');
          enlace.href = url;
          enlace.download = archivo.nombre;
          enlace.click();
        }
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (error) => {
        vista?.close();
        this.toastService.error(mensajeDeError(error));
      },
    });
  }

  /** Cambio rápido desde el menú: el MID exige un mensaje, así que se envía uno automático. */
  cambiarEstado(pqr: Pqr, estado: EstadoPqr): void {
    this.enviar(pqr, `Tu PQR pasó a estado «${estado}».`, estado);
  }

  enviarRespuesta(pqr: Pqr): void {
    if (!this.mensajeAdmin.trim()) {
      this.toastService.info('Escribe un mensaje antes de enviarlo.');
      return;
    }
    this.enviar(pqr, this.mensajeAdmin.trim(), this.estadoRespuesta);
  }

  confirmarEliminacion(): void {
    const pqr = this.modal()?.pqr;
    if (!pqr) return;
    this.enviando.set(true);
    this.errorModal.set('');
    this.pqrService.eliminarPqr(pqr.id).subscribe({
      next: () => {
        this.enviando.set(false);
        this.actividad.registrar('PQR', `PQR ${pqr.radicado} eliminada`, pqr.titulo);
        this.toastService.success(`PQR ${pqr.radicado} eliminada.`);
        this.cerrarModal();
      },
      error: (error) => {
        this.enviando.set(false);
        this.errorModal.set(mensajeDeError(error));
      },
    });
  }

  cerrarModal(): void {
    this.modal.set(null);
    this.errorModal.set('');
    this.detalle.set(null);
    this.mensajeAdmin = '';
  }

  private enviar(pqr: Pqr, mensaje: string, estado: EstadoPqr): void {
    this.enviando.set(true);
    this.pqrService.responderComoAdmin(pqr.id, mensaje, estado).subscribe({
      next: () => {
        this.enviando.set(false);
        this.actividad.registrar('PQR', `PQR ${pqr.radicado} actualizada`, `Estado: ${estado}.`);
        this.toastService.success(`PQR ${pqr.radicado}: ${estado.toLowerCase()}.`);
        this.mensajeAdmin = '';
        this.cargar();
        if (this.modal()?.tipo === 'detalle') this.abrirDetalle({ ...pqr, estado });
      },
      error: (error) => {
        this.enviando.set(false);
        this.toastService.error(mensajeDeError(error));
      },
    });
  }
}
