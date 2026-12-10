import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, map, tap } from 'rxjs';

import { API_URL, mensajeDeError } from './api';
import { AuthService } from './auth';

export type TipoAliado = 'Bancos' | 'Fintech' | 'Comercio';
export type Beneficio = '0% Interés' | 'Cashback' | 'Sin Cuota';
/** Perfil al que apunta una oferta ("Score Alto", "Historial Nuevo"...): lo define el admin en la ficha. */
export type Perfil = string;
export type FamiliaProducto = 'Créditos' | 'Tarjetas' | 'Ahorro' | 'Comercios';

export interface Tarifa {
  concepto: string;
  valor: string;
}

export interface Pregunta {
  pregunta: string;
  respuesta: string;
}

/** Producto de un aliado tal como lo usan las pantallas. */
export interface Oferta {
  tasaMaxima: number | null;
  requisitosTexto: string | null;
  id: number;
  slug: string;
  idAliado: number;
  aliado: string;
  descripcion: string;
  meta: string;
  logoBg: string;
  logoText: string;
  /** Logo del aliado; si viene vacío se muestran las siglas. */
  urlLogo: string;
  imagen?: string;
  /** La foto tal como está en la base (vacía si usa la de respaldo). */
  urlImagen: string;
  ctaPrimaria: string;
  ctaSecundaria: string;

  // Clasificación para los filtros
  tipo: TipoAliado;
  familia: FamiliaProducto;
  beneficio: Beneficio | null;
  perfiles: Perfil[];

  // Datos de la tarjeta
  categoria: string;
  promesa: string;
  tasaDesde: number | null;
  montoMinimo: number;
  montoMaximo: number;
  plazoMinimo: number;
  plazoMaximo: number;
  aprobacion: string;
  compatibilidad: number;
  destacada: boolean;
  etiquetas: string[];
  requisitos: string[];
  caracteristicas: string[];
  tarifas: Tarifa[];
}

/** Ficha completa de un producto (GET /ofertas/:id). */
export interface FichaOferta extends Oferta {
  documentos: string[];
  preguntas: Pregunta[];
  relacionadas: { id: number; categoria: string; tasaDesde: number | null }[];
}

/** Banco, fintech o comercio aliado (maestro del admin). */
export interface Aliado extends DatosAliado {
  id: number;
}

/** Lo que el admin llena en el formulario de un aliado. */
export interface DatosAliado {
  ciudad: string | null;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  comision: number | null;
  sitioWeb: string | null;
  nombre: string;
  tipo: TipoAliado;
  siglas: string;
  color: string;
  descripcion: string;
  urlLogo: string;
  activo: boolean;
}

/** Asesor de un aliado: atiende las solicitudes de sus productos. */
export interface Asesor {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  especialidad: string;
  activo: boolean;
}

export type DatosAsesor = Omit<Asesor, 'id'>;

/** Partes de la ficha que se editan por filas. */
export type RecursoFicha = 'detalles' | 'tarifas' | 'preguntas';
export type TipoDetalle = 'caracteristica' | 'requisito' | 'documento' | 'perfil' | 'etiqueta';

/** Una fila de la ficha: detalle (tipo y texto), tarifa (concepto y valor) o pregunta (pregunta y respuesta). */
export interface FilaFicha {
  id: number;
  tipo?: TipoDetalle;
  texto?: string;
  concepto?: string;
  valor?: string;
  pregunta?: string;
  respuesta?: string;
  orden: number;
}

/** Texto editable de la página de Alianzas, como lo ve el admin. */
export interface TextoAlianzas {
  clave: string;
  valor: string;
  descripcion: string;
  fechaModificacion: string;
}

/** Lo que el admin llena en el formulario de una oferta. */
export interface DatosOferta {
  tasaMaxima: number | null;
  requisitosTexto: string;
  beneficio: Beneficio | null;
  idAliado: number;
  categoria: string;
  descripcion: string;
  familia: FamiliaProducto;
  tasaDesde: number | null;
  montoMinimo: number;
  montoMaximo: number;
  plazoMinimo: number;
  plazoMaximo: number;
  aprobacion: string;
  meta: string;
  ctaPrimaria: string;
  ctaSecundaria: string;
  destacada: boolean;
  // Ficha comercial
  promesa: string;
  compatibilidad: number;
  urlImagen: string;
}

/** Lo que el usuario llena en el formulario de solicitud. */
export interface DatosSolicitud {
  idProducto: number;
  monto: number;
  plazoMeses: number;
  nombre: string;
  documento: string;
  correo: string;
  celular: string;
  ingresos: number;
  aceptaTerminos: boolean;
}

/** Respuesta del MID al radicar. */
export interface SolicitudRadicada {
  idSolicitud: number;
  radicado: string;
  producto: string;
  monto: number;
  plazoMeses: number;
  cuotaEstimada: number | null;
  fecha: string;
  estado: string;
  asesor: string;
}

/** Fila de la tabla de solicitudes del admin. */
export interface Solicitud {
  idSolicitud: number;
  radicado: string;
  nombre: string;
  correo: string;
  producto: string;
  aliado: string;
  monto: number;
  plazoMeses: number;
  fecha: string;
  estado: string;
}

/** Solicitud que el usuario ve en "Mis solicitudes". */
export interface MiSolicitud {
  idSolicitud: number;
  radicado: string;
  producto: string;
  monto: number;
  plazoMeses: number;
  estado: string;
  fecha: string;
}

// ---- Formato en que responde el MID (snake_case) ----

interface OfertaMid {
  tasa_maxima: number | null;
  requisitos_texto: string | null;
  id: number;
  slug: string;
  id_aliado?: number;
  aliado: string;
  tipo: string;
  logo_texto: string;
  logo_fondo: string;
  url_logo?: string;
  url_imagen?: string;
  categoria: string;
  descripcion: string;
  promesa: string;
  meta: string;
  familia: string;
  beneficio: string | null;
  tasa_desde: number | null;
  monto_minimo?: number;
  monto_maximo: number;
  plazo_minimo?: number;
  plazo_maximo: number;
  aprobacion: string;
  compatibilidad?: number;
  destacada?: boolean;
  cta_primaria: string;
  cta_secundaria: string;
  etiquetas: string[] | null;
  perfiles: string[] | null;
  requisitos: string[] | null;
  caracteristicas?: string[] | null;
  tarifas?: Tarifa[] | null;
}

interface FichaMid extends OfertaMid {
  documentos: string[] | null;
  preguntas: Pregunta[] | null;
  relacionadas: { id: number; categoria: string; tasa_desde: number | null }[] | null;
}

interface SolicitudAdminMid {
  id_solicitud: number;
  radicado: string;
  nombre: string;
  correo: string;
  producto: string;
  aliado: string;
  monto: number;
  plazo_meses: number;
  fecha: string;
  estado: string;
}

interface AliadoMid {
  ciudad: string | null;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  comision: number | null;
  sitio_web: string | null;
  id: number;
  nombre: string;
  tipo: string;
  siglas?: string;
  color?: string;
  descripcion?: string;
  url_logo?: string;
  activo?: boolean;
}

interface TextoAlianzasMid {
  clave: string;
  valor: string;
  descripcion?: string;
  fecha_modificacion?: string;
}

interface MiSolicitudMid {
  id_solicitud: number;
  radicado: string;
  producto: string;
  monto: number;
  plazo_meses: number;
  estado: string;
  fecha_solicitud: string;
}

// Traducción de los códigos de la base a los textos de pantalla
const TIPOS: Record<string, TipoAliado> = { banco: 'Bancos', fintech: 'Fintech', comercio: 'Comercio' };
const CODIGO_TIPO: Record<TipoAliado, string> = { Bancos: 'banco', Fintech: 'fintech', Comercio: 'comercio' };
const FAMILIAS: Record<string, FamiliaProducto> = {
  creditos: 'Créditos',
  tarjetas: 'Tarjetas',
  ahorro: 'Ahorro',
  comercios: 'Comercios',
};
/** Al revés: 'Créditos' → 'creditos', para mandarle al MID el código de la base. */
const CODIGO_FAMILIA = Object.fromEntries(
  Object.entries(FAMILIAS).map(([codigo, texto]) => [texto, codigo])
) as Record<FamiliaProducto, string>;
const BENEFICIOS: Record<string, Beneficio> = {
  cero_interes: '0% Interés',
  cashback: 'Cashback',
  sin_cuota: 'Sin Cuota',
};
const ESTADOS: Record<string, string> = {
  nuevo: 'En estudio',
  contactado: 'Contactado',
  en_proceso: 'En proceso',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  cancelado: 'Cancelado',
};

/** Fotos de assets/img/alianzas que el admin puede elegir para una oferta. */
export const IMAGENES_ALIANZAS: readonly { ruta: string; nombre: string }[] = [
  { ruta: '/assets/img/alianzas/libre-inversion.webp', nombre: 'Libre inversión' },
  { ruta: '/assets/img/alianzas/tarjeta-digital.webp', nombre: 'Tarjeta digital' },
  { ruta: '/assets/img/alianzas/microcredito.webp', nombre: 'Microcrédito' },
  { ruta: '/assets/img/alianzas/hipotecario.webp', nombre: 'Hipotecario' },
  { ruta: '/assets/img/alianzas/compra-ahora.webp', nombre: 'Compra ahora' },
  { ruta: '/assets/img/alianzas/ahorro.webp', nombre: 'Ahorro' },
  { ruta: '/assets/img/alianzas/credito-personal.webp', nombre: 'Crédito personal' },
  { ruta: '/assets/img/alianzas/vivienda.webp', nombre: 'Vivienda' },
  { ruta: '/assets/img/alianzas/negocio.webp', nombre: 'Negocio' },
  { ruta: '/assets/img/alianzas/vehiculo.webp', nombre: 'Vehículo' },
  { ruta: '/assets/img/alianzas/tarjeta-clasica.webp', nombre: 'Tarjeta clásica' },
  { ruta: '/assets/img/alianzas/portada.webp', nombre: 'Portada' },
];

/**
 * Textos de respaldo: los mismos que siembra `14_textos_alianzas.sql`.
 * Si el MID no responde o falta una clave, la página muestra estos.
 */
export const TEXTOS_ALIANZAS: Readonly<Record<string, string>> = {
  banda_titulo: 'Antes de solicitar,',
  banda_acento: 'compara.',
  banda_texto:
    'Reunimos los créditos, tarjetas y cuentas de los aliados de FinanceUp con sus condiciones completas: tasa, plazo, tarifas y requisitos. Sin letra menuda.',
  ficha_nota_tarifas: 'Las tarifas las define {aliado} y pueden cambiar con previo aviso.',
  ficha_nota_simulador: 'Cálculo con la tasa mínima del producto. La tasa final depende del estudio.',
  ficha_sin_tasa: 'El aliado aún no ha publicado una tasa para calcular la cuota.',
  ficha_sin_cuotas: 'Este producto no tiene cuotas periódicas.',
  ficha_letra_menuda_titulo: 'Lo que dice la letra menuda',
  ficha_letra_menuda_1: 'El estudio de crédito lo hace {aliado}, no FinanceUp.',
  ficha_letra_menuda_2: 'Radicar la solicitud no te compromete a aceptar el producto.',
  ficha_letra_menuda_3: 'Te avisamos por correo cada vez que cambie el estado.',
  solicitud_titulo: 'Solicita tu producto',
  solicitud_paso_1: 'Tus datos',
  solicitud_paso_2: 'Condiciones',
  solicitud_paso_3: 'Confirmación',
  solicitud_ayuda_ingresos: 'Antes de descuentos, incluye ingresos adicionales fijos.',
  solicitud_carga_alta: 'Por encima del 40% suele haber negativa; considera bajar el monto o alargar el plazo.',
  solicitud_carga_normal: 'Está dentro del rango que suelen aprobar los aliados.',
  solicitud_confirmacion_titulo: 'Quedó en estudio con {aliado}',
  solicitud_confirmacion_texto:
    'Guarda este número. Con él puedes preguntar por el estado de tu solicitud en cualquier canal de atención.',
  solicitud_sigue_titulo: 'Qué sigue',
  solicitud_sigue_1: 'Recibimos tu solicitud',
  solicitud_sigue_2: '{aliado} estudia tu perfil',
  solicitud_sigue_2_detalle: 'Consulta en centrales de riesgo y verificación de ingresos',
  solicitud_sigue_3: 'Te avisamos por correo',
  solicitud_sigue_3_con_plazo: 'Respuesta en {aprobacion} a {correo}',
  solicitud_sigue_3_sin_plazo: 'Llega a {correo}',
};

/** Cambia cada {marcador} por su valor; los que no llegan se dejan como están. */
export function rellenarTexto(texto: string, valores: Record<string, string | number> = {}): string {
  return texto.replace(/\{(\w+)\}/g, (marca, nombre: string) => (nombre in valores ? String(valores[nombre]) : marca));
}

/** '/assets/img/x.webp' → 'assets/img/x.webp' (la app se publica en una subcarpeta); las URL externas quedan igual. */
export function rutaLocal(ruta: string): string {
  return ruta.startsWith('/') ? ruta.slice(1) : ruta;
}

// Respaldo si la oferta no trae foto en la base: los productos de la semilla usan una de assets/
const IMAGENES: Record<string, string> = {
  'banco-andino': 'libre-inversion',
  'fintech-luz': 'tarjeta-digital',
  'microcredito-ya': 'microcredito',
  'banco-verde': 'hipotecario',
  'tienda-mas': 'compra-ahora',
  'ahorro-plus': 'ahorro',
  'credito-personal': 'credito-personal',
  'credito-hipotecario': 'vivienda',
  microcredito: 'negocio',
  'credito-vehiculo': 'vehiculo',
  'tarjeta-pacifico': 'tarjeta-clasica',
};

/** Foto genérica para una oferta nueva que aún no tiene foto: así la tarjeta nunca queda vacía. */
const IMAGEN_GENERICA = 'assets/img/alianzas/portada.webp';

const LOGO_POR_DEFECTO = 'linear-gradient(135deg, #0f3d22 0%, #0a5c28 100%)';

/** Iniciales del aliado para el logo cuando la base no trae uno. */
function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join('');
}

/** "2026-11-25" o "2026-11-25T14:21:23Z" → "25 de noviembre de 2026" */
function fechaLarga(texto: string): string {
  const [anio, mes, dia] = texto.slice(0, 10).split('-').map(Number);
  if (!anio || !mes || !dia) return texto;
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Plazos en meses que se ofrecen como botones, dentro del rango del producto. */
export function plazosPosibles(minimo: number, maximo: number): number[] {
  if (maximo <= 0) return [];
  const plazos = [3, 6, 12, 18, 24, 36, 48, 60, 84, 120, 240, 360].filter(
    (p) => p >= minimo && p <= maximo
  );
  if (minimo > 0 && !plazos.includes(minimo)) plazos.unshift(minimo);
  if (!plazos.includes(maximo)) plazos.push(maximo);
  return plazos;
}

function aOferta(o: OfertaMid): Oferta {
  const urlImagen = (o.url_imagen ?? '').trim();
  const respaldo = IMAGENES[o.slug];
  const imagen = urlImagen ? rutaLocal(urlImagen) : respaldo ? `assets/img/alianzas/${respaldo}.webp` : IMAGEN_GENERICA;
  const urlLogo = (o.url_logo ?? '').trim();
  return {
    id: o.id,
    slug: o.slug,
    idAliado: o.id_aliado ?? 0,
    aliado: o.aliado,
    descripcion: o.descripcion,
    meta: o.meta,
    logoBg: o.logo_fondo || LOGO_POR_DEFECTO,
    logoText: o.logo_texto || iniciales(o.aliado),
    urlLogo: urlLogo ? rutaLocal(urlLogo) : '',
    imagen,
    urlImagen,
    ctaPrimaria: o.cta_primaria || 'Solicitar',
    ctaSecundaria: o.cta_secundaria || 'Conocer el producto',
    tipo: TIPOS[o.tipo] ?? 'Bancos',
    familia: FAMILIAS[o.familia] ?? 'Créditos',
    beneficio: o.beneficio ? BENEFICIOS[o.beneficio] ?? null : null,
    perfiles: o.perfiles ?? [],
    categoria: o.categoria,
    promesa: o.promesa || o.categoria,
    tasaMaxima: o.tasa_maxima,
    requisitosTexto: o.requisitos_texto,
    tasaDesde: o.tasa_desde,
    montoMinimo: o.monto_minimo ?? 0,
    montoMaximo: o.monto_maximo,
    plazoMinimo: o.plazo_minimo ?? 0,
    plazoMaximo: o.plazo_maximo,
    aprobacion: o.aprobacion,
    compatibilidad: o.compatibilidad ?? 0,
    destacada: o.destacada ?? false,
    etiquetas: o.etiquetas ?? [],
    requisitos: o.requisitos ?? [],
    caracteristicas: o.caracteristicas ?? [],
    tarifas: o.tarifas ?? [],
  };
}

@Injectable({
  providedIn: 'root',
})
export class AlianzasService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  /** Catálogo de productos de los aliados (GET /ofertas). */
  readonly ofertas = signal<Oferta[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  /** Maestro de aliados del admin, también los retirados (GET /admin/aliados). */
  readonly aliados = signal<Aliado[]>([]);
  /** Los que se pueden elegir al publicar una oferta. */
  readonly aliadosActivos = computed(() => this.aliados().filter((a) => a.activo));

  /** Textos editables de la página (GET /textos/alianzas); mientras llegan se usan los de respaldo. */
  private readonly textos = signal<Record<string, string>>({});
  private textosPedidos = false;

  /** Solicitudes que ve el admin (GET /admin/solicitudes-credito). */
  readonly solicitudes = signal<Solicitud[]>([]);
  readonly cargandoSolicitudesAdmin = signal(false);
  readonly errorSolicitudesAdmin = signal('');

  /** Solicitudes del usuario con sesión (GET /solicitud-credito/usuario/:id). */
  readonly misSolicitudes = signal<MiSolicitud[]>([]);
  readonly cargandoSolicitudes = signal(false);
  /** Error propio de esa lista, para no tapar el catálogo si solo falla esto. */
  readonly errorSolicitudes = signal('');

  cargarOfertas(): void {
    this.cargando.set(true);
    this.error.set('');

    this.http.get<OfertaMid[]>(`${API_URL}/ofertas`).subscribe({
      next: (ofertas) => {
        this.ofertas.set(ofertas.map(aOferta));
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  /** Ficha de un producto con todo lo que muestra la página de detalle. */
  obtenerFicha(id: number): Observable<FichaOferta> {
    return this.http.get<FichaMid>(`${API_URL}/ofertas/${id}`).pipe(
      map((f) => ({
        ...aOferta(f),
        documentos: f.documentos ?? [],
        preguntas: f.preguntas ?? [],
        relacionadas: (f.relacionadas ?? []).map((r) => ({
          id: r.id,
          categoria: r.categoria,
          tasaDesde: r.tasa_desde,
        })),
      }))
    );
  }

  /** Envía la solicitud de crédito del usuario. El MID valida monto, plazo y datos. */
  radicarSolicitud(datos: DatosSolicitud): Observable<SolicitudRadicada> {
    const cuerpo = {
      id_usuario: this.authService.obtenerUsuario()?.id,
      id_producto: datos.idProducto,
      monto: datos.monto,
      plazo_meses: datos.plazoMeses,
      nombre: datos.nombre,
      documento: datos.documento,
      correo: datos.correo,
      celular: datos.celular,
      ingresos: datos.ingresos,
      acepta_terminos: datos.aceptaTerminos,
    };

    return this.http.post<any>(`${API_URL}/solicitud-credito`, cuerpo).pipe(
      map((r) => {
        return {
          idSolicitud: r.id_solicitud,
          radicado: r.radicado,
          producto: r.producto,
          monto: r.monto,
          plazoMeses: r.plazo_meses,
          fecha: fechaLarga(r.fecha_generacion),
          cuotaEstimada: r.cuota_estimada,
          estado: r.estado,
          asesor: r.asesor,
        };
      })
    );
  }

  /** Carga las solicitudes que radicó el usuario. Sin sesión no pide nada. */
  cargarMisSolicitudes(): void {
    const idUsuario = this.authService.obtenerUsuario()?.id;
    if (!idUsuario) {
      this.misSolicitudes.set([]);
      return;
    }

    if (this.cargandoSolicitudes()) return;
    this.cargandoSolicitudes.set(true);
    this.errorSolicitudes.set('');
    this.http.get<MiSolicitudMid[]>(`${API_URL}/solicitud-credito/usuario/${idUsuario}`).pipe(
      finalize(() => this.cargandoSolicitudes.set(false)),
    ).subscribe({
      next: (lista) =>
        this.misSolicitudes.set(
          lista.map((s) => ({
            idSolicitud: s.id_solicitud,
            radicado: s.radicado,
            producto: s.producto,
            monto: s.monto,
            plazoMeses: s.plazo_meses,
            estado: ESTADOS[s.estado] ?? s.estado,
            fecha: fechaLarga(s.fecha_solicitud),
          }))
        ),
      error: (error) => this.errorSolicitudes.set(mensajeDeError(error)),
    });
  }

  /** Carga las solicitudes de crédito para el panel de administración. */
  cargarSolicitudesAdmin(): void {
    if (this.cargandoSolicitudesAdmin()) return;
    this.cargandoSolicitudesAdmin.set(true);
    this.errorSolicitudesAdmin.set('');
    this.http.get<SolicitudAdminMid[]>(`${API_URL}/admin/solicitudes-credito`).pipe(
      finalize(() => this.cargandoSolicitudesAdmin.set(false)),
    ).subscribe({
      next: (lista) =>
        this.solicitudes.set(
          lista.map((s) => ({
            idSolicitud: s.id_solicitud,
            radicado: s.radicado,
            nombre: s.nombre,
            correo: s.correo,
            producto: s.producto,
            aliado: s.aliado,
            monto: s.monto,
            plazoMeses: s.plazo_meses,
            fecha: fechaLarga(s.fecha),
            estado: ESTADOS[s.estado] ?? s.estado,
          }))
        ),
      error: (error) => this.errorSolicitudesAdmin.set(mensajeDeError(error)),
    });
  }

  /**
   * Aprueba o rechaza una solicitud (permiso alianzas.aprobar) y
   * actualiza su estado en la tabla sin volver a cargarla.
   */
  cambiarEstadoSolicitud(idSolicitud: number, estado: 'aprobado' | 'rechazado'): Observable<void> {
    return this.http.put<{ estado: string }>(`${API_URL}/admin/solicitudes-credito/${idSolicitud}`, { estado }).pipe(
      map((respuesta) => {
        this.solicitudes.update((lista) =>
          lista.map((s) => (s.idSolicitud === idSolicitud ? { ...s, estado: ESTADOS[respuesta.estado] ?? respuesta.estado } : s))
        );
      })
    );
  }

  // ---- Administración de ofertas (solo admin) ----

  cargarAliados(): void {
    this.http.get<AliadoMid[] | null>(`${API_URL}/admin/aliados`).subscribe({
      next: (lista) =>
        this.aliados.set(
          (lista ?? []).map((a) => ({
            ciudad: a.ciudad,
            contacto: a.contacto,
            telefono: a.telefono,
            email: a.email,
            comision: a.comision,
            sitioWeb: a.sitio_web,
            id: a.id,
            nombre: a.nombre,
            tipo: TIPOS[a.tipo] ?? 'Bancos',
            siglas: a.siglas ?? '',
            color: a.color ?? '',
            descripcion: a.descripcion ?? '',
            urlLogo: a.url_logo ?? '',
            activo: a.activo ?? true,
          }))
        ),
      error: (error) => this.error.set(mensajeDeError(error)),
    });
  }

  /** Crea el aliado, o lo edita si llega el id. Después recarga el maestro y la vitrina. */
  guardarAliado(datos: DatosAliado, id?: number): Observable<unknown> {
    const cuerpo = {
      ciudad: datos.ciudad,
      contacto: datos.contacto,
      telefono: datos.telefono,
      email: datos.email,
      comision: datos.comision,
      sitio_web: datos.sitioWeb,
      nombre: datos.nombre.trim(),
      tipo: CODIGO_TIPO[datos.tipo],
      siglas: datos.siglas.trim().toUpperCase(),
      color: datos.color.trim(),
      descripcion: datos.descripcion.trim(),
      url_logo: datos.urlLogo.trim(),
      activo: datos.activo,
    };
    const peticion = id
      ? this.http.put(`${API_URL}/admin/aliados/${id}`, cuerpo)
      : this.http.post(`${API_URL}/admin/aliados`, cuerpo);
    return peticion.pipe(tap(() => this.recargarTrasAliado()));
  }

  /** Retira el aliado: sus ofertas dejan de verse en la vitrina hasta que se reactive. */
  retirarAliado(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/aliados/${id}`).pipe(tap(() => this.recargarTrasAliado()));
  }

  private recargarTrasAliado(): void {
    this.cargarAliados();
    this.cargarOfertas();
  }

  listarAsesores(idAliado: number): Observable<Asesor[]> {
    return this.http.get<Asesor[] | null>(`${API_URL}/admin/aliados/${idAliado}/asesores`).pipe(map((lista) => lista ?? []));
  }

  /** Crea el asesor del aliado, o lo edita si llega su id. */
  guardarAsesor(idAliado: number, datos: DatosAsesor, idAsesor?: number): Observable<unknown> {
    const cuerpo = {
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      email: datos.email.trim(),
      telefono: datos.telefono.trim(),
      especialidad: datos.especialidad.trim(),
      activo: datos.activo,
    };
    const base = `${API_URL}/admin/aliados/${idAliado}/asesores`;
    return idAsesor ? this.http.put(`${base}/${idAsesor}`, cuerpo) : this.http.post(base, cuerpo);
  }

  retirarAsesor(idAliado: number, idAsesor: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/aliados/${idAliado}/asesores/${idAsesor}`);
  }

  // ---- Filas de la ficha (detalles, tarifas y preguntas) ----

  filasFicha(idOferta: number, recurso: RecursoFicha): Observable<FilaFicha[]> {
    return this.http
      .get<FilaFicha[] | null>(`${API_URL}/admin/ofertas/${idOferta}/${recurso}`)
      .pipe(map((filas) => filas ?? []));
  }

  /** Crea la fila (sin id) o la edita. Se manda solo lo que usa ese tipo de fila. */
  guardarFila(idOferta: number, recurso: RecursoFicha, fila: FilaFicha): Observable<unknown> {
    const cuerpo =
      recurso === 'detalles'
        ? { tipo: fila.tipo, texto: (fila.texto ?? '').trim(), orden: fila.orden }
        : recurso === 'tarifas'
          ? { concepto: (fila.concepto ?? '').trim(), valor: (fila.valor ?? '').trim(), orden: fila.orden }
          : { pregunta: (fila.pregunta ?? '').trim(), respuesta: (fila.respuesta ?? '').trim(), orden: fila.orden };
    const base = `${API_URL}/admin/ofertas/${idOferta}/${recurso}`;
    return fila.id ? this.http.put(`${base}/${fila.id}`, cuerpo) : this.http.post(base, cuerpo);
  }

  retirarFila(idOferta: number, recurso: RecursoFicha, idFila: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/ofertas/${idOferta}/${recurso}/${idFila}`);
  }

  // ---- Textos editables de la página ----

  /** Pide los textos al MID la primera vez; las siguientes no hace nada. */
  cargarTextos(): void {
    if (this.textosPedidos) return;
    this.textosPedidos = true;
    this.http.get<Record<string, string> | null>(`${API_URL}/textos/alianzas`).subscribe({
      next: (textos) => this.textos.set(textos ?? {}),
      error: () => (this.textosPedidos = false),
    });
  }

  /** Lee la señal: la vista se actualiza sola cuando llegan los textos. */
  texto(clave: string, valores?: Record<string, string | number>): string {
    const guardado = this.textos()[clave]?.trim();
    return rellenarTexto(guardado || TEXTOS_ALIANZAS[clave] || '', valores);
  }

  /** Lista para el admin, con la descripción de dónde sale cada texto. */
  textosAdmin(): Observable<TextoAlianzas[]> {
    return this.http.get<TextoAlianzasMid[] | null>(`${API_URL}/admin/textos/alianzas`).pipe(
      map((lista) =>
        (lista ?? []).map((t) => ({
          clave: t.clave,
          valor: t.valor,
          descripcion: t.descripcion ?? '',
          fechaModificacion: t.fecha_modificacion ?? '',
        }))
      )
    );
  }

  /** Guarda un texto y lo deja ya aplicado en la página sin recargar. */
  guardarTexto(clave: string, valor: string): Observable<unknown> {
    const limpio = valor.trim();
    return this.http
      .put(`${API_URL}/admin/textos/alianzas/${clave}`, { valor: limpio })
      .pipe(tap(() => this.textos.update((textos) => ({ ...textos, [clave]: limpio }))));
  }

  /** Crea la oferta, o la edita si llega el id. Si el MID la guarda, se recarga la vitrina. */
  guardarOferta(datos: DatosOferta, id?: number): Observable<unknown> {
    const cuerpo = {
      id_aliado: datos.idAliado,
      categoria: datos.categoria.trim(),
      descripcion: datos.descripcion.trim(),
      familia: CODIGO_FAMILIA[datos.familia],
      beneficio: Object.keys(BENEFICIOS).find((codigo) => BENEFICIOS[codigo] === datos.beneficio) ?? null,
      requisitos: datos.requisitosTexto.trim(),
      tasa_maxima: datos.tasaMaxima,
      tasa_desde: datos.tasaDesde,
      monto_minimo: datos.montoMinimo,
      monto_maximo: datos.montoMaximo,
      plazo_minimo: datos.plazoMinimo,
      plazo_maximo: datos.plazoMaximo,
      aprobacion: datos.aprobacion.trim(),
      meta: datos.meta.trim(),
      cta_primaria: datos.ctaPrimaria.trim(),
      cta_secundaria: datos.ctaSecundaria.trim(),
      destacada: datos.destacada,
      promesa: datos.promesa.trim(),
      compatibilidad: datos.compatibilidad,
      url_imagen: datos.urlImagen.trim(),
    };

    const peticion = id
      ? this.http.put(`${API_URL}/admin/ofertas/${id}`, cuerpo)
      : this.http.post(`${API_URL}/admin/ofertas`, cuerpo);

    return peticion.pipe(tap(() => this.cargarOfertas()));
  }

  /** Quita la oferta de la vitrina. El MID no la borra: la deja inactiva. */
  retirarOferta(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/ofertas/${id}`).pipe(tap(() => this.cargarOfertas()));
  }

  /** Ofertas retiradas de la vitrina, para poder reactivarlas. */
  ofertasRetiradas() {
    return this.http.get<any[]>(`${API_URL}/admin/ofertas/retirados`).pipe(
      map((lista) => (lista ?? []).map((o) => ({ id: o.id as number, nombre: o.nombre as string, detalle: (o.familia ?? '') as string })))
    );
  }

  reactivarOferta(id: number): Observable<unknown> {
    return this.http.put(`${API_URL}/admin/ofertas/${id}/reactivar`, {}).pipe(tap(() => this.cargarOfertas()));
  }
}
