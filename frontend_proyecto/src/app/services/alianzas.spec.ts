import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { AlianzasService, DatosOferta, TEXTOS_ALIANZAS, rellenarTexto, rutaLocal } from './alianzas';
import { API_URL } from './api';

// Así responde el MID GET /v1/ofertas
const OFERTA_MID = {
  id: 6,
  slug: 'fintech-luz',
  aliado: 'Fintech Luz',
  tipo: 'fintech',
  logo_texto: 'FL',
  logo_fondo: 'linear-gradient(135deg, #1db954 0%, #0a5c28 100%)',
  categoria: 'Tarjeta de crédito digital',
  descripcion: 'Tarjeta con cashback',
  promesa: 'Cashback en lo que compras',
  meta: 'Recomendada · ID 2288',
  familia: 'tarjetas',
  beneficio: 'cashback',
  tasa_desde: 18.5,
  monto_maximo: 12000000,
  plazo_maximo: 36,
  aprobacion: '10 minutos',
  compatibilidad: 87,
  destacada: true,
  cta_primaria: 'Solicitar tarjeta',
  cta_secundaria: 'Conocer el producto',
  etiquetas: ['100% digital'],
  perfiles: ['Score Alto'],
  requisitos: ['Ser mayor de 18 años'],
  caracteristicas: ['Tarjeta virtual al instante'],
  tarifas: [{ concepto: 'Cuota de manejo', valor: '$0 los primeros 6 meses' }],
};

// Un producto viejo de la base, con campos vacíos y listas en null
const OFERTA_INCOMPLETA_MID = {
  ...OFERTA_MID,
  id: 1,
  slug: 'credito-personal',
  aliado: 'Banco Colombiano',
  tipo: 'banco',
  familia: 'creditos',
  beneficio: '',
  logo_texto: '',
  logo_fondo: '',
  promesa: '',
  cta_primaria: '',
  categoria: 'Credito Personal',
  etiquetas: null,
  perfiles: null,
  requisitos: null,
  caracteristicas: null,
  tarifas: null,
};

describe('AlianzasService', () => {
  let service: AlianzasService;
  let http: HttpTestingController;

  function crear(conSesion: boolean): void {
    sessionStorage.clear();
    if (conSesion) {
      sessionStorage.setItem(
        'financeup_user',
        JSON.stringify({ id: 6, email: 'a@b.co', nombre: 'Ana', rol: 'user', token: 'abc' })
      );
    }
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AlianzasService);
    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => http.verify());

  it('carga las ofertas del MID y traduce familia, tipo y beneficio', () => {
    crear(false);
    service.cargarOfertas();
    http.expectOne(`${API_URL}/ofertas`).flush([OFERTA_MID]);

    const oferta = service.ofertas()[0];
    expect(oferta.id).toBe(6);
    expect(oferta.familia).toBe('Tarjetas');
    expect(oferta.tipo).toBe('Fintech');
    expect(oferta.beneficio).toBe('Cashback');
    expect(oferta.logoText).toBe('FL');
    expect(oferta.imagen).toBe('assets/img/alianzas/tarjeta-digital.webp');
    expect(oferta.tarifas[0].concepto).toBe('Cuota de manejo');
    expect(service.cargando()).toBe(false);
  });

  it('rellena lo que falta en un producto incompleto', () => {
    crear(false);
    service.cargarOfertas();
    http.expectOne(`${API_URL}/ofertas`).flush([OFERTA_INCOMPLETA_MID]);

    const oferta = service.ofertas()[0];
    expect(oferta.familia).toBe('Créditos');
    expect(oferta.beneficio).toBeNull();
    expect(oferta.logoText).toBe('BC');
    expect(oferta.promesa).toBe('Credito Personal');
    expect(oferta.ctaPrimaria).toBe('Solicitar');
    expect(oferta.etiquetas).toEqual([]);
    expect(oferta.caracteristicas).toEqual([]);
    expect(oferta.imagen).toBe('assets/img/alianzas/credito-personal.webp');
  });

  it('si el MID falla deja el mensaje de error', () => {
    crear(false);
    service.cargarOfertas();
    http.expectOne(`${API_URL}/ofertas`).flush({ error: 'El CRUD no responde' }, { status: 502, statusText: 'Bad Gateway' });

    expect(service.error()).toBe('El CRUD no responde');
    expect(service.cargando()).toBe(false);
  });

  it('la ficha trae montos mínimos, preguntas y relacionadas', () => {
    crear(false);
    let ficha: any;
    service.obtenerFicha(6).subscribe((f) => (ficha = f));
    http.expectOne(`${API_URL}/ofertas/6`).flush({
      ...OFERTA_MID,
      monto_minimo: 500000,
      plazo_minimo: 6,
      documentos: ['Cédula'],
      preguntas: [{ pregunta: '¿Hay cuota?', respuesta: 'No' }],
      relacionadas: [{ id: 9, categoria: 'Compra ahora', tasa_desde: 0 }],
    });

    expect(ficha.montoMinimo).toBe(500000);
    expect(ficha.plazoMinimo).toBe(6);
    expect(ficha.documentos).toEqual(['Cédula']);
    expect(ficha.preguntas[0].respuesta).toBe('No');
    expect(ficha.relacionadas[0]).toEqual({ id: 9, categoria: 'Compra ahora', tasaDesde: 0 });
  });

  it('radicar una solicitud manda el id del usuario y los datos del formulario', () => {
    crear(true);
    let radicada: any;
    service
      .radicarSolicitud({
        idProducto: 6,
        monto: 3000000,
        plazoMeses: 24,
        nombre: 'Ana Gómez',
        documento: '1010101010',
        correo: 'a@b.co',
        celular: '3001234567',
        ingresos: 4000000,
        aceptaTerminos: true,
      })
      .subscribe((r) => (radicada = r));

    const peticion = http.expectOne(`${API_URL}/solicitud-credito`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      id_usuario: 6,
      id_producto: 6,
      monto: 3000000,
      plazo_meses: 24,
      nombre: 'Ana Gómez',
      documento: '1010101010',
      correo: 'a@b.co',
      celular: '3001234567',
      ingresos: 4000000,
      acepta_terminos: true,
    });
    peticion.flush({
      id_solicitud: 12,
      radicado: 'SOL-123456',
      producto: 'Tarjeta de crédito digital',
      monto: 3000000,
      plazo_meses: 24,
      cuota_estimada: 151235,
      fecha_generacion: '2026-09-22T17:20:30Z',
      estado: 'En estudio',
      asesor: 'Laura Pérez',
    });

    expect(radicada.radicado).toBe('SOL-123456');
    expect(radicada.cuotaEstimada).toBe(151235);
    expect(radicada.fecha).toBe('22 de septiembre de 2026');
    expect(radicada.asesor).toBe('Laura Pérez');
  });

  it('las solicitudes del admin traducen el estado y la fecha', () => {
    crear(true);
    service.cargarSolicitudesAdmin();
    http.expectOne(`${API_URL}/admin/solicitudes-credito`).flush([
      {
        id_solicitud: 12,
        radicado: 'SOL-123456',
        nombre: 'Ana Gómez',
        correo: 'a@b.co',
        producto: 'Tarjeta de crédito digital',
        aliado: 'Fintech Luz',
        monto: 3000000,
        plazo_meses: 24,
        fecha: '2026-11-25',
        estado: 'nuevo',
      },
    ]);

    const solicitud = service.solicitudes()[0];
    expect(solicitud.estado).toBe('En estudio');
    expect(solicitud.plazoMeses).toBe(24);
    expect(solicitud.fecha).toBe('25 de noviembre de 2026');
  });

  it('aprobar una solicitud manda el estado y cambia la fila sin recargar', () => {
    crear(true);
    service.cargarSolicitudesAdmin();
    http.expectOne(`${API_URL}/admin/solicitudes-credito`).flush([
      { id_solicitud: 12, radicado: 'SOL-1', nombre: 'Ana', correo: 'a@b.co', producto: 'P', aliado: 'A', monto: 1, plazo_meses: 12, fecha: '2026-11-25', estado: 'nuevo' },
      { id_solicitud: 13, radicado: 'SOL-2', nombre: 'Luis', correo: 'l@b.co', producto: 'P', aliado: 'A', monto: 1, plazo_meses: 12, fecha: '2026-11-25', estado: 'nuevo' },
    ]);

    service.cambiarEstadoSolicitud(12, 'aprobado').subscribe();
    const peticion = http.expectOne(`${API_URL}/admin/solicitudes-credito/12`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ estado: 'aprobado' });
    peticion.flush({ id_solicitud: 12, radicado: 'SOL-1', estado: 'aprobado' });

    expect(service.solicitudes().map((s) => s.estado)).toEqual(['Aprobado', 'En estudio']);
  });

  it('carga las solicitudes del usuario de la sesión con estado y fecha legibles', () => {
    crear(true);
    service.cargarMisSolicitudes();
    expect(service.cargandoSolicitudes()).toBe(true);
    service.cargarMisSolicitudes();
    http.expectOne(`${API_URL}/solicitud-credito/usuario/6`).flush([
      {
        id_solicitud: 12,
        radicado: 'SOL-123456',
        producto: 'Tarjeta de crédito digital',
        monto: 3000000,
        plazo_meses: 24,
        estado: 'nuevo',
        fecha_solicitud: '2026-11-25T14:21:23.112789Z',
      },
    ]);

    expect(service.cargandoSolicitudes()).toBe(false);
    const solicitud = service.misSolicitudes()[0];
    expect(solicitud.radicado).toBe('SOL-123456');
    expect(solicitud.plazoMeses).toBe(24);
    expect(solicitud.estado).toBe('En estudio');
    expect(solicitud.fecha).toBe('25 de noviembre de 2026');
  });

  it('si falla mis solicitudes no toca el error del catálogo', () => {
    crear(true);
    service.cargarMisSolicitudes();
    http
      .expectOne(`${API_URL}/solicitud-credito/usuario/6`)
      .flush({ error: 'El CRUD no responde' }, { status: 502, statusText: 'Bad Gateway' });

    expect(service.cargandoSolicitudes()).toBe(false);
    expect(service.errorSolicitudes()).toBe('El CRUD no responde');
    expect(service.error()).toBe('');
  });

  it('sin sesión no pide solicitudes', () => {
    crear(false);
    service.cargarMisSolicitudes();

    http.expectNone(() => true);
    expect(service.misSolicitudes()).toEqual([]);
  });

  // ---- Administración de ofertas ----

  const DATOS_OFERTA: DatosOferta = {
    idAliado: 3,
    categoria: '  Crédito libre inversión ',
    descripcion: 'Para lo que necesites',
    familia: 'Créditos',
    beneficio: 'Cashback',
    requisitosTexto: ' Documento vigente ', tasaMaxima: 4,
    tasaDesde: 1.2,
    montoMinimo: 1000000,
    montoMaximo: 50000000,
    plazoMinimo: 6,
    plazoMaximo: 60,
    aprobacion: '24 horas',
    meta: 'Vence en 7 días',
    ctaPrimaria: 'Solicitar',
    ctaSecundaria: '',
    destacada: false,
    promesa: ' Desembolso el mismo día ',
    compatibilidad: 80,
    urlImagen: ' /assets/img/alianzas/libre-inversion.webp ',
  };

  const CUERPO_OFERTA = {
    id_aliado: 3,
    categoria: 'Crédito libre inversión',
    descripcion: 'Para lo que necesites',
    familia: 'creditos',
    beneficio: 'cashback',
    requisitos: 'Documento vigente', tasa_maxima: 4,
    tasa_desde: 1.2,
    monto_minimo: 1000000,
    monto_maximo: 50000000,
    plazo_minimo: 6,
    plazo_maximo: 60,
    aprobacion: '24 horas',
    meta: 'Vence en 7 días',
    cta_primaria: 'Solicitar',
    cta_secundaria: '',
    destacada: false,
    promesa: 'Desembolso el mismo día',
    compatibilidad: 80,
    url_imagen: '/assets/img/alianzas/libre-inversion.webp',
  };

  it('la lista trae el aliado y los mínimos para poder editar', () => {
    crear(false);
    service.cargarOfertas();
    http.expectOne(`${API_URL}/ofertas`).flush([{ ...OFERTA_MID, id_aliado: 3, monto_minimo: 500000, plazo_minimo: 6 }]);

    const oferta = service.ofertas()[0];
    expect(oferta.idAliado).toBe(3);
    expect(oferta.montoMinimo).toBe(500000);
    expect(oferta.plazoMinimo).toBe(6);
  });

  it('carga los aliados para el formulario del admin', () => {
    crear(true);
    service.cargarAliados();
    http.expectOne(`${API_URL}/admin/aliados`).flush([{ id: 3, nombre: 'Banco Andino', ciudad: 'Cali', contacto: 'Ana', telefono: '5550100', email: 'ana@example.com', comision: 0, sitio_web: 'https://example.com', tipo: 'banco' }]);

    expect(service.aliados()).toEqual([
      { ciudad: 'Cali', contacto: 'Ana', telefono: '5550100', email: 'ana@example.com', comision: 0, sitioWeb: 'https://example.com', id: 3, nombre: 'Banco Andino', tipo: 'Bancos', siglas: '', color: '', descripcion: '', urlLogo: '', activo: true },
    ]);
  });

  it('el formulario de ofertas solo ofrece los aliados activos', () => {
    crear(true);
    service.cargarAliados();
    http.expectOne(`${API_URL}/admin/aliados`).flush([
      { id: 3, nombre: 'Banco Andino', tipo: 'banco', activo: true },
      { id: 4, nombre: 'Banco Viejo', tipo: 'banco', activo: false },
    ]);

    expect(service.aliados().length).toBe(2);
    expect(service.aliadosActivos().map((a) => a.id)).toEqual([3]);
  });

  it('guardar un aliado manda el tipo con el código de la base y recarga aliados y vitrina', () => {
    crear(true);
    service
      .guardarAliado({ ciudad: 'Cali', contacto: 'Ana', telefono: '5550100', email: 'ana@example.com', comision: 0, sitioWeb: 'https://example.com', nombre: ' Banco Sur ', tipo: 'Fintech', siglas: 'bs', color: '#123456', descripcion: '', urlLogo: '', activo: true }, 9)
      .subscribe();

    const peticion = http.expectOne(`${API_URL}/admin/aliados/9`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({
      ciudad: 'Cali', contacto: 'Ana', telefono: '5550100', email: 'ana@example.com', comision: 0, sitio_web: 'https://example.com',
      nombre: 'Banco Sur',
      tipo: 'fintech',
      siglas: 'BS',
      color: '#123456',
      descripcion: '',
      url_logo: '',
      activo: true,
    });
    peticion.flush({ mensaje: 'Aliado actualizado', id: 9 });

    http.expectOne(`${API_URL}/admin/aliados`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush([]);
  });

  it('crear un asesor usa POST bajo su aliado', () => {
    crear(true);
    service
      .guardarAsesor(3, { nombre: 'Luisa', apellido: 'Gómez', email: ' luisa@banco.co ', telefono: '', especialidad: 'Créditos', activo: true })
      .subscribe();

    const peticion = http.expectOne(`${API_URL}/admin/aliados/3/asesores`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body.email).toBe('luisa@banco.co');
    peticion.flush({ mensaje: 'Asesor creado', id: 1 });
  });

  it('una fila de la ficha va por PUT si tiene id y por POST si es nueva, con solo sus campos', () => {
    crear(true);
    service.guardarFila(6, 'tarifas', { id: 0, concepto: ' Cuota ', valor: '$0', orden: 2 }).subscribe();
    const nueva = http.expectOne(`${API_URL}/admin/ofertas/6/tarifas`);
    expect(nueva.request.method).toBe('POST');
    expect(nueva.request.body).toEqual({ concepto: 'Cuota', valor: '$0', orden: 2 });
    nueva.flush({ mensaje: 'ok', id: 5 });

    service.guardarFila(6, 'detalles', { id: 11, tipo: 'perfil', texto: 'Score Alto', orden: 1 }).subscribe();
    const editada = http.expectOne(`${API_URL}/admin/ofertas/6/detalles/11`);
    expect(editada.request.method).toBe('PUT');
    expect(editada.request.body).toEqual({ tipo: 'perfil', texto: 'Score Alto', orden: 1 });
    editada.flush({ mensaje: 'ok', id: 11 });
  });

  // ---- Imagen, logo y textos ----

  it('usa la foto de la base y si no hay, la de respaldo del slug', () => {
    crear(false);
    service.cargarOfertas();
    http.expectOne(`${API_URL}/ofertas`).flush([
      { ...OFERTA_MID, url_imagen: '/assets/img/alianzas/ahorro.webp', url_logo: '/assets/img/aliados/luz.svg' },
      { ...OFERTA_MID, id: 7, slug: 'banco-andino', url_imagen: '' },
    ]);

    const [conFoto, sinFoto] = service.ofertas();
    expect(conFoto.imagen).toBe('assets/img/alianzas/ahorro.webp');
    expect(conFoto.urlLogo).toBe('assets/img/aliados/luz.svg');
    expect(sinFoto.imagen).toBe('assets/img/alianzas/libre-inversion.webp');
    expect(sinFoto.urlLogo).toBe('');
  });

  it('una oferta nueva sin foto usa la imagen genérica', () => {
    crear(false);
    service.cargarOfertas();
    http.expectOne(`${API_URL}/ofertas`).flush([{ ...OFERTA_MID, slug: 'oferta-nueva', url_imagen: '' }]);

    expect(service.ofertas()[0].imagen).toBe('assets/img/alianzas/portada.webp');
  });

  it('rutaLocal quita la barra inicial y deja igual los enlaces externos', () => {
    expect(rutaLocal('/assets/x.webp')).toBe('assets/x.webp');
    expect(rutaLocal('https://cdn.co/x.webp')).toBe('https://cdn.co/x.webp');
  });

  it('los textos usan el de la base y si no hay, el de respaldo, con sus marcadores', () => {
    crear(false);
    expect(service.texto('banda_acento')).toBe(TEXTOS_ALIANZAS['banda_acento']);

    service.cargarTextos();
    service.cargarTextos();
    http.expectOne(`${API_URL}/textos/alianzas`).flush({ banda_acento: 'elige bien.', ficha_nota_tarifas: 'Tarifas de {aliado}.' });

    expect(service.texto('banda_acento')).toBe('elige bien.');
    expect(service.texto('ficha_nota_tarifas', { aliado: 'Fintech Luz' })).toBe('Tarifas de Fintech Luz.');
    expect(rellenarTexto('Hola {nombre} {otro}', { nombre: 'Ana' })).toBe('Hola Ana {otro}');
  });

  it('guardar un texto lo deja aplicado sin recargar', () => {
    crear(true);
    service.guardarTexto('banda_titulo', '  Compara primero ').subscribe();

    const peticion = http.expectOne(`${API_URL}/admin/textos/alianzas/banda_titulo`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ valor: 'Compara primero' });
    peticion.flush({ mensaje: 'Texto guardado' });

    expect(service.texto('banda_titulo')).toBe('Compara primero');
  });

  it('crear una oferta manda la familia con el código de la base y recarga la lista', () => {
    crear(true);
    service.guardarOferta(DATOS_OFERTA).subscribe();

    const peticion = http.expectOne(`${API_URL}/admin/ofertas`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual(CUERPO_OFERTA);
    peticion.flush({ mensaje: 'Oferta creada', id: 20 });

    http.expectOne(`${API_URL}/ofertas`).flush([]);
  });

  it('editar una oferta usa PUT con su id', () => {
    crear(true);
    service.guardarOferta({ ...DATOS_OFERTA, destacada: true }, 6).subscribe();

    const peticion = http.expectOne(`${API_URL}/admin/ofertas/6`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ ...CUERPO_OFERTA, destacada: true });
    peticion.flush({ mensaje: 'Oferta actualizada', id: 6 });

    http.expectOne(`${API_URL}/ofertas`).flush([]);
  });

  it('retirar una oferta usa DELETE y recarga la lista', () => {
    crear(true);
    service.retirarOferta(6).subscribe();

    const peticion = http.expectOne(`${API_URL}/admin/ofertas/6`);
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush({ mensaje: 'Oferta retirada', id: 6 });

    http.expectOne(`${API_URL}/ofertas`).flush([]);
  });

  it('si el MID rechaza la oferta no recarga la lista', () => {
    crear(true);
    let error = '';
    service.guardarOferta(DATOS_OFERTA).subscribe({ error: (e) => (error = e.error.error) });

    http
      .expectOne(`${API_URL}/admin/ofertas`)
      .flush({ error: 'El aliado no existe' }, { status: 404, statusText: 'Not Found' });

    expect(error).toBe('El aliado no existe');
    http.expectNone(`${API_URL}/ofertas`);
  });
});
