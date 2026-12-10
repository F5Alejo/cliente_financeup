import { Component, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlianzasService, Beneficio, DatosOferta, FamiliaProducto, IMAGENES_ALIANZAS, Oferta, Solicitud, rutaLocal } from '../../../services/alianzas';
import { AuthService } from '../../../services/auth';
import { mensajeDeError } from '../../../services/api';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { IconComponent } from '../../../shared/components/icon/icon';
import { KpiComponent } from '../../../shared/components/kpi/kpi';
import { ModalComponent } from '../../../shared/components/modal/modal';
import { AccionMenu, RowMenuComponent } from '../../../shared/components/row-menu/row-menu';
import { CeldaTablaDirective, ColumnaTabla, TablaAdminComponent } from '../../../shared/components/tabla-admin/tabla-admin';
import { ToastService } from '../../../shared/services/toast';
import { enlazarConShell } from '../../../shared/utils/lista';
import { RetiradosComponent } from '../retirados';
import { EditorAliadosComponent } from './editor-aliados';
import { EditorFichaComponent } from './editor-ficha';
import { EditorTextosAlianzasComponent } from './editor-textos-alianzas';

type Vista = 'ofertas' | 'solicitudes' | 'aliados' | 'textos';

interface ModalOferta {
  tipo: 'formulario' | 'eliminar' | 'ficha';
  oferta: Oferta | null;
  /** Solo en la ficha: sirve también para una oferta recién creada, que aún no está en la lista. */
  ficha?: { id: number; categoria: string; aliado: string };
}

type CampoConError = 'idAliado' | 'categoria' | 'tasaDesde' | 'tasaMaxima' | 'requisitosTexto' | 'montoMaximo' | 'ctaPrimaria' | 'promesa' | 'compatibilidad';

const MENSAJES_ERROR: Record<CampoConError, string> = {
  idAliado: 'Elige el aliado.',
  categoria: 'Escribe el nombre del producto (mínimo 3 letras).',
  tasaMaxima: 'Indica una tasa máxima entre 0 y 100.',
  requisitosTexto: 'Escribe los requisitos de la oferta.',
  tasaDesde: 'La tasa va entre 0 y 100.',
  montoMaximo: 'El monto máximo debe ser cero o positivo.',
  ctaPrimaria: 'Indica el texto del botón principal.',
  promesa: 'La promesa puede tener máximo 200 caracteres.',
  compatibilidad: 'La compatibilidad va entre 0 y 100.',
};

@Component({
  selector: 'app-admin-alianzas',
  imports: [RetiradosComponent, FormsModule, ReactiveFormsModule, MonedaPipe, IconComponent, KpiComponent, ModalComponent, RowMenuComponent, TablaAdminComponent, CeldaTablaDirective, EditorAliadosComponent, EditorFichaComponent, EditorTextosAlianzasComponent],
  templateUrl: './alianzas.html',
  styleUrl: './alianzas.css',
})
export class AdminAlianzasComponent {
  private alianzasService = inject(AlianzasService);
  readonly retirados = () => this.alianzasService.ofertasRetiradas();
  readonly reactivar = (id: number) => this.alianzasService.reactivarOferta(id);
  private toastService = inject(ToastService);
  private fb = inject(FormBuilder).nonNullable;

  readonly familias: FamiliaProducto[] = ['Créditos', 'Tarjetas', 'Ahorro', 'Comercios'];
  /** Fotos que ya trae la app en assets/img/alianzas; también se puede escribir otra ruta o un enlace. */
  readonly imagenes = IMAGENES_ALIANZAS;
  readonly ruta = rutaLocal;
  /** Aprobar o rechazar solicitudes pide el permiso alianzas.aprobar */
  readonly puedeAprobar = inject(AuthService).puede('alianzas.aprobar');
  readonly columnasOfertas: ColumnaTabla<Oferta>[] = [
    { clave: 'aliado', titulo: 'Aliado', ordenable: true, valor: (o) => o.aliado },
    { clave: 'familia', titulo: 'Familia', ordenable: true, valor: (o) => o.familia },
    { clave: 'descripcion', titulo: 'Descripción' },
    { clave: 'estado', titulo: 'Estado', ordenable: true, valor: (o) => o.destacada ? 'Destacada' : 'Publicada' },
    { clave: 'acciones', titulo: 'Acciones', acciones: true },
  ];
  readonly columnasSolicitudes: ColumnaTabla<Solicitud>[] = [
    { clave: 'radicado', titulo: 'Radicado', ordenable: true, valor: (s) => s.radicado },
    { clave: 'solicitante', titulo: 'Solicitante', ordenable: true, valor: (s) => s.nombre },
    { clave: 'producto', titulo: 'Producto', ordenable: true, valor: (s) => s.producto },
    { clave: 'monto', titulo: 'Monto', ordenable: true, derecha: true, valor: (s) => s.monto },
    { clave: 'fecha', titulo: 'Fecha', valor: (s) => s.fecha },
    { clave: 'estado', titulo: 'Estado', ordenable: true, valor: (s) => s.estado },
  ];
  readonly columnasRevision: ColumnaTabla<Solicitud>[] = this.puedeAprobar
    ? [...this.columnasSolicitudes, { clave: 'acciones', titulo: 'Acciones', acciones: true }]
    : this.columnasSolicitudes;
  readonly identificarOferta = (o: Oferta) => o.id;
  readonly identificarSolicitud = (s: Solicitud) => s.radicado;
  readonly buscarOferta = (o: Oferta) => `${o.aliado} ${o.descripcion} ${o.categoria}`;
  readonly buscarSolicitud = (s: Solicitud) => `${s.radicado} ${s.nombre} ${s.correo} ${s.producto} ${s.aliado}`;
  readonly accionesSolicitud: AccionMenu[] = [
    { id: 'aprobado', etiqueta: 'Aprobar', icono: 'check-circle' },
    { id: 'rechazado', etiqueta: 'Rechazar', icono: 'ban', peligro: true },
  ];

  // Ofertas y solicitudes reales del MID
  ofertas = this.alianzasService.ofertas;
  solicitudes = this.alianzasService.solicitudes;
  /** En el formulario solo se ofrecen los aliados activos. */
  aliadosActivos = this.alianzasService.aliadosActivos;
  cargando = this.alianzasService.cargando;
  error = this.alianzasService.error;
  cargandoSolicitudes = this.alianzasService.cargandoSolicitudesAdmin;
  errorSolicitudes = this.alianzasService.errorSolicitudesAdmin;
  enviando = signal(false);
  vista = signal<Vista>('ofertas');
  busqueda = signal('');
  filtroFamilia = signal<FamiliaProducto | ''>('');
  modal = signal<ModalOferta | null>(null);
  errorModal = signal('');

  formulario = this.fb.group({
    idAliado: [0, Validators.min(1)],
    categoria: ['', [Validators.required, Validators.minLength(3)]],
    descripcion: [''],
    familia: ['Créditos' as FamiliaProducto],
    beneficio: this.fb.control<Beneficio | null>(null),
    requisitosTexto: ['', [Validators.required, Validators.pattern(/\S/)]],
    tasaMaxima: this.fb.control<number | null>(null, [Validators.required, Validators.min(0), Validators.max(100)]),
    tasaDesde: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100)]),
    montoMinimo: [0, Validators.min(0)],
    montoMaximo: [0, [Validators.required, Validators.min(0)]],
    plazoMinimo: [0, Validators.min(0)],
    plazoMaximo: [0, Validators.min(0)],
    aprobacion: [''],
    meta: [''],
    ctaPrimaria: ['Solicitar', Validators.required],
    ctaSecundaria: [''],
    destacada: [false],
    promesa: ['', Validators.maxLength(200)],
    compatibilidad: [0, [Validators.min(0), Validators.max(100)]],
    urlImagen: [''],
  });

  /** Valor del campo de imagen, para la vista previa. */
  private imagenElegida = signal('');
  vistaPrevia = computed(() => {
    const ruta = this.imagenElegida().trim();
    return ruta ? rutaLocal(ruta) : '';
  });

  totalOfertas = computed(() => this.ofertas().length);
  destacadas = computed(() => this.ofertas().filter((o) => o.destacada).length);
  enEstudio = computed(() => this.solicitudes().filter((s) => s.estado === 'En estudio').length);

  filtroAdicional = computed(() => {
    const familia = this.filtroFamilia();
    return familia ? (o: Oferta) => o.familia === familia : null;
  });

  accionesDe(oferta: Oferta): AccionMenu[] {
    return [
      { id: 'editar', etiqueta: 'Editar', icono: 'pencil' },
      { id: 'ficha', etiqueta: 'Editar ficha', icono: 'list' },
      {
        id: 'destacar',
        etiqueta: oferta.destacada ? 'Quitar de destacadas' : 'Marcar como destacada',
        icono: 'shield-check',
      },
      { id: 'eliminar', etiqueta: 'Retirar de la vitrina', icono: 'trash', peligro: true, separador: true },
    ];
  }

  constructor() {
    this.formulario.controls.urlImagen.valueChanges.subscribe((ruta) => this.imagenElegida.set(ruta));
    this.cargarOfertas();
    this.cargarSolicitudes();

    enlazarConShell(
      (texto) => {
        this.vista.set('ofertas');
        this.busqueda.set(texto);
      },
      () => this.abrirFormulario()
    );
  }

  cargarOfertas(): void {
    this.alianzasService.cargarOfertas();
    this.alianzasService.cargarAliados();
  }

  cargarSolicitudes(): void {
    this.alianzasService.cargarSolicitudesAdmin();
  }

  alElegirAccion(id: string, oferta: Oferta): void {
    if (id === 'editar') this.abrirFormulario(oferta);
    if (id === 'eliminar') {
      this.errorModal.set('');
      this.modal.set({ tipo: 'eliminar', oferta });
    }
    if (id === 'destacar') this.cambiarDestacada(oferta);
    if (id === 'ficha') {
      this.modal.set({ tipo: 'ficha', oferta, ficha: { id: oferta.id, categoria: oferta.categoria, aliado: oferta.aliado } });
    }
  }

  /** Solo se decide sobre las que siguen abiertas (el MID responde 409 con las demás). */
  sePuedeDecidir(solicitud: Solicitud): boolean {
    return ['En estudio', 'Contactado', 'En proceso'].includes(solicitud.estado);
  }

  claseEstado(estado: string): string {
    if (estado === 'Aprobado') return 'badge-activo';
    if (estado === 'Rechazado') return 'badge-bloqueado';
    if (estado === 'Cancelado') return 'badge-suspendido';
    return 'badge-pendiente';
  }

  decidirSolicitud(estado: string, solicitud: Solicitud): void {
    if (estado !== 'aprobado' && estado !== 'rechazado') return;
    this.alianzasService.cambiarEstadoSolicitud(solicitud.idSolicitud, estado).subscribe({
      next: () =>
        this.toastService.success(`Solicitud ${solicitud.radicado} ${estado === 'aprobado' ? 'aprobada' : 'rechazada'}.`),
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }

  /** Marca o quita la oferta de destacadas: se manda la misma oferta con ese dato cambiado. */
  cambiarDestacada(oferta: Oferta): void {
    const datos = { ...this.datosDe(oferta), destacada: !oferta.destacada };
    this.alianzasService.guardarOferta(datos, oferta.id).subscribe({
      next: () =>
        this.toastService.success(datos.destacada ? 'La oferta ahora es destacada.' : 'La oferta ya no es destacada.'),
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }

  /** Los datos que tiene una oferta, en el formato del formulario. */
  datosDe(oferta: Oferta | null): DatosOferta {
    return {
      idAliado: oferta?.idAliado ?? 0,
      categoria: oferta?.categoria ?? '',
      descripcion: oferta?.descripcion ?? '',
      familia: oferta?.familia ?? 'Créditos',
      beneficio: oferta?.beneficio ?? null,
      requisitosTexto: oferta?.requisitosTexto ?? '',
      tasaMaxima: oferta?.tasaMaxima ?? null,
      tasaDesde: oferta?.tasaDesde ?? null,
      montoMinimo: oferta?.montoMinimo ?? 0,
      montoMaximo: oferta?.montoMaximo ?? 0,
      plazoMinimo: oferta?.plazoMinimo ?? 0,
      plazoMaximo: oferta?.plazoMaximo ?? 0,
      aprobacion: oferta?.aprobacion ?? '',
      meta: oferta?.meta ?? '',
      ctaPrimaria: oferta?.ctaPrimaria ?? 'Solicitar',
      ctaSecundaria: oferta?.ctaSecundaria ?? '',
      destacada: oferta?.destacada ?? false,
      promesa: oferta?.promesa ?? '',
      compatibilidad: oferta?.compatibilidad ?? 0,
      urlImagen: oferta?.urlImagen ?? '',
    };
  }

  abrirFormulario(oferta: Oferta | null = null): void {
    this.errorModal.set('');
    this.formulario.reset(this.datosDe(oferta));
    this.imagenElegida.set(this.formulario.controls.urlImagen.value);
    this.modal.set({ tipo: 'formulario', oferta });
  }

  cerrarModal(): void {
    this.modal.set(null);
  }

  errorDe(campo: CampoConError): string {
    const control = this.formulario.controls[campo];
    return control.touched && control.invalid ? MENSAJES_ERROR[campo] : '';
  }

  rutaEnLista(ruta: string): boolean {
    return this.imagenes.some((imagen) => imagen.ruta === ruta);
  }

  iniciales(oferta: Oferta): string {
    return oferta.logoText || oferta.aliado.slice(0, 2).toUpperCase();
  }

  guardar(): void {
    const valores = this.formulario.getRawValue();

    if (this.formulario.invalid || !valores.categoria.trim()) {
      this.formulario.markAllAsTouched();
      this.errorModal.set('Revisa los campos marcados.');
      return;
    }

    if (valores.tasaDesde !== null && valores.tasaMaxima !== null && valores.tasaDesde > valores.tasaMaxima) {
      this.errorModal.set('La tasa máxima no puede ser menor que la mínima.');
      return;
    }
    const sinPlazo = valores.familia === 'Ahorro' && valores.plazoMinimo === 0 && valores.plazoMaximo === 0;
    if (!sinPlazo && (!Number.isInteger(valores.plazoMinimo) || !Number.isInteger(valores.plazoMaximo) ||
        valores.plazoMinimo < 1 || valores.plazoMaximo > 145)) {
      this.errorModal.set('Indica un plazo entre 1 y 145 meses, o 0 y 0 para ahorro sin plazo.');
      return;
    }

    if (valores.montoMinimo > valores.montoMaximo || valores.plazoMinimo > valores.plazoMaximo) {
      this.errorModal.set('El mínimo no puede ser mayor que el máximo (monto o plazo).');
      return;
    }

    const oferta = this.modal()?.oferta;
    // Una oferta nueva sale sin detalles, tarifas ni preguntas: se pasa directo a llenar su ficha
    const aliado = this.aliadosActivos().find((a) => a.id === valores.idAliado)?.nombre ?? '';
    this.ejecutar(
      this.alianzasService.guardarOferta(valores, oferta?.id),
      oferta ? 'Oferta actualizada.' : 'Oferta creada. Completa su ficha: detalles, tarifas y preguntas.',
      oferta
        ? undefined
        : (respuesta) => {
            const id = (respuesta as { id?: number } | null)?.id;
            if (id) this.modal.set({ tipo: 'ficha', oferta: null, ficha: { id, categoria: valores.categoria.trim(), aliado } });
          }
    );
  }

  confirmarEliminacion(): void {
    const oferta = this.modal()?.oferta;
    if (!oferta) return;
    this.ejecutar(this.alianzasService.retirarOferta(oferta.id), `Se retiró la oferta de ${oferta.aliado}.`);
  }

  /** Manda la petición; si sale bien cierra el modal, si no deja el error del MID en el modal. */
  private ejecutar(peticion: Observable<unknown>, exito: string, despues?: (respuesta: unknown) => void): void {
    this.enviando.set(true);
    this.errorModal.set('');
    peticion.subscribe({
      next: (respuesta) => {
        this.enviando.set(false);
        this.toastService.success(exito);
        this.cerrarModal();
        despues?.(respuesta);
      },
      error: (error) => {
        this.enviando.set(false);
        this.errorModal.set(mensajeDeError(error));
      },
    });
  }
}
