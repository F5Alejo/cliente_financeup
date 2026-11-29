import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastService } from '../../../shared/services/toast';

import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent, NombreIcono } from '../../../shared/components/icon/icon';
import { PreguntasFrecuentesService } from '../../../services/preguntas-frecuentes';

interface CategoriaAyuda {
  icono: NombreIcono;
  titulo: string;
  descripcion: string;
  articulos: number;
  temas: string[];
  categoriaFaq: string;
}

/** Cómo se ve cada categoría de la base en una tarjeta (solo el texto y el icono). */
const ASPECTO_CATEGORIA: Record<string, { icono: NombreIcono; titulo: string; descripcion: string }> = {
  Cuenta: { icono: 'user', titulo: 'Cuenta y acceso', descripcion: 'Registro, contraseñas y datos de tu perfil.' },
  Seguridad: { icono: 'shield-check', titulo: 'Seguridad', descripcion: 'Cómo protegemos tu información y tus datos financieros.' },
  'Educación': { icono: 'graduation-cap', titulo: 'Educación financiera', descripcion: 'Cursos, clases y certificados.' },
  Alianzas: { icono: 'briefcase', titulo: 'Alianzas y beneficios', descripcion: 'Ofertas de aliados, requisitos y tasas preferenciales.' },
  PQR: { icono: 'clipboard-list', titulo: 'PQR', descripcion: 'Peticiones, quejas y reclamos: cómo radicarlas y seguirlas.' },
}

interface CanalAtencion {
  icono: NombreIcono;
  titulo: string;
  descripcion: string;
  disponibilidad: string;
  tiempoRespuesta: string;
  estado: 'en-linea' | 'proximamente' | 'segun-horario';
  horarioAtencion?: {
    inicio: number;
    fin: number;
  };
  buttonLabel: string;
  accion: 'chat' | 'pqr' | 'whatsapp';
  variant: 'green' | 'dark';
}

interface SupportContact {
  label: string;
  value: string;
}

interface SupportBlock {
  titulo: string;
  horario: string;
  contacts: SupportContact[];
}

@Component({
  selector: 'app-centro-ayuda',
  imports: [FormsModule, BandaSeccionComponent, IconComponent],
  templateUrl: './centro-ayuda.html',
  styleUrl: './centro-ayuda.css',
})
export class CentroAyudaConponent implements OnDestroy {
  private readonly faq = inject(PreguntasFrecuentesService);
  constructor(
    private readonly router: Router,
    private readonly toastService: ToastService,
  ) {
    this.faq.cargar();
  }

  // Encabezado
  title: string = '¿En qué podemos ayudarte?';
  subtitle: string =
    'Encuentra respuestas rápidas, revisa tus solicitudes o habla directamente con un asesor.';
  searchPlaceholder: string = 'Buscar en preguntas frecuentes...';

  busqueda = signal('');
  private readonly actualizacionHorario = signal(0);
  private readonly horarioIntervalo = window.setInterval(
    () => this.actualizacionHorario.update((valor) => valor + 1),
    60_000,
  );

  // Datos del encabezado: los mismos horarios y plazos que publican los canales de abajo
  readonly indicadores = [
    { valor: '48 h hábiles', etiqueta: 'Respuesta a una PQR' },
    { valor: '7 a.m. – 9 p.m.', etiqueta: 'Línea de ayuda, lunes a sábado' },
    { valor: '6 a.m. – 6 p.m.', etiqueta: 'WhatsApp, todos los días' },
  ];

  // Categorías de ayuda: una tarjeta por cada categoría de preguntas frecuentes de la base
  readonly cargandoFaq = this.faq.cargando;
  readonly errorFaq = this.faq.error;

  readonly categorias = computed<CategoriaAyuda[]>(() => {
    const porCategoria = new Map<string, string[]>();
    for (const p of this.faq.preguntas()) {
      porCategoria.set(p.categoria, [...(porCategoria.get(p.categoria) ?? []), p.pregunta]);
    }

    return [...porCategoria].map(([categoria, preguntas]) => {
      const aspecto = ASPECTO_CATEGORIA[categoria] ?? { icono: 'help-circle', titulo: categoria, descripcion: '' };
      return {
        ...aspecto,
        articulos: preguntas.length,
        temas: preguntas.slice(0, 3),
        categoriaFaq: categoria,
      };
    });
  });

  readonly categoriasFiltradas = computed(() => {
    const texto = this.busqueda().toLowerCase().trim();
    if (!texto) return this.categorias();

    return this.categorias().filter(
      (categoria) =>
        categoria.titulo.toLowerCase().includes(texto) ||
        categoria.descripcion.toLowerCase().includes(texto) ||
        categoria.temas.some((tema) => tema.toLowerCase().includes(texto))
    );
  });

  readonly totalArticulos = computed(() =>
    this.faq.preguntas().length
  );

  // Canales de atención
  canalesTitle: string = 'Habla con nosotros';
  canales: CanalAtencion[] = [
    {
      icono: 'message-circle',
      titulo: 'Chat con un asesor',
      descripcion: '¿Necesitas ayuda personalizada? Chatea con uno de nuestros asesores.',
      disponibilidad: 'Lunes a sábado, 7:00 a.m. – 9:00 p.m.',
      tiempoRespuesta: 'Responde en ~3 minutos',
      estado: 'proximamente',
      buttonLabel: 'Iniciar chat',
      accion: 'chat',
      variant: 'green',
    },
    {
      icono: 'clipboard-list',
      titulo: 'Radicar una PQR',
      descripcion: '¿Tienes un problema? Envía un ticket y haz seguimiento a tu caso.',
      disponibilidad: 'Disponible 24/7',
      tiempoRespuesta: 'Respuesta en 48 horas hábiles',
      estado: 'en-linea',
      buttonLabel: 'Crear PQR',
      accion: 'pqr',
      variant: 'dark',
    },
    {
      icono: 'phone',
      titulo: 'WhatsApp FinanceUp',
      descripcion: 'Escríbenos desde tu celular y retoma la conversación cuando quieras.',
      disponibilidad: 'Todos los días, 6:00 a.m. – 6:00 p.m.',
      tiempoRespuesta: 'Responde en ~10 minutos',
      estado: 'segun-horario',
      horarioAtencion: {
        inicio: 6,
        fin: 18,
      },
      buttonLabel: 'Abrir WhatsApp',
      accion: 'whatsapp',
      variant: 'dark',
    },
  ];

  // Bloque de soporte
  supportTitle: string = 'Otros canales de soporte';
  supportBlocks: SupportBlock[] = [
    {
      titulo: 'Soporte general',
      horario: 'Lunes a viernes, 8:00 a.m. – 10:00 p.m.',
      contacts: [
        { label: 'Número de soporte', value: '+57 300 735 7662' },
        { label: 'Correo electrónico', value: 'soporte@financeup.com' },
      ],
    },
    {
      titulo: 'Atención prioritaria',
      horario: 'Sábados y festivos, 9:00 a.m. – 2:00 p.m.',
      contacts: [
        { label: 'Número alternativo', value: '+57 310 225 7759' },
        { label: 'Correo', value: 'ayuda@financeup.com' },
      ],
    },
  ];

  abrirCategoria(categoria: CategoriaAyuda): void {
    this.router.navigate(['/linea-ayuda'], {
      queryParams: { categoria: categoria.categoriaFaq },
    });
  }

  buscarPreguntasFrecuentes(): void {
    const termino = this.busqueda().trim();

    if (!termino) return;

    this.router.navigate(['/linea-ayuda'], {
      queryParams: { busqueda: termino },
    });
  }

  estadoCanal(canal: CanalAtencion): 'En línea' | 'Fuera de horario' | 'Próximamente' {
    this.actualizacionHorario();

    if (canal.estado === 'proximamente') return 'Próximamente';
    if (canal.estado === 'en-linea') return 'En línea';

    const horaEnColombia = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Bogota',
        hour: '2-digit',
        hourCycle: 'h23',
      }).format(new Date()),
    );

    const horario = canal.horarioAtencion;
    if (!horario) return 'Fuera de horario';

    return horaEnColombia >= horario.inicio && horaEnColombia < horario.fin
      ? 'En línea'
      : 'Fuera de horario';
  }

  ngOnDestroy(): void {
    window.clearInterval(this.horarioIntervalo);
  }

  ejecutarCanal(canal: CanalAtencion): void {
    switch (canal.accion) {
      case 'chat':
        this.toastService.info('Conectando con un asesor (simulado)...');
        this.router.navigate(['/linea-ayuda']);
        break;
      case 'pqr':
        this.router.navigate(['/pqr']);
        break;
      case 'whatsapp':
        this.router.navigate(['/habla-con-nosotros']);
        break;
    }
  }
}
