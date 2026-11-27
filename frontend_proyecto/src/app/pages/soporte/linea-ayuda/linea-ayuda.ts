import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/services/toast';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';
import { CONTACTO, enlaceWhatsapp } from '../contacto';
import { PreguntaFrecuente, PreguntasFrecuentesService } from '../../../services/preguntas-frecuentes';

@Component({
  selector: 'app-linea-ayuda',
  imports: [BandaSeccionComponent, IconComponent, RouterLink],
  templateUrl: './linea-ayuda.html',
  styleUrl: './linea-ayuda.css',
})
export class LineaAyudaComponent {
  private readonly faq = inject(PreguntasFrecuentesService);
  constructor(
    private readonly toastService: ToastService,
    private readonly route: ActivatedRoute,
  ) {
    this.route.queryParamMap.subscribe((params) => {
      this.busqueda.set(params.get('busqueda') ?? '');
      this.categoriaSeleccionada.set(params.get('categoria') || 'Todas');
    });
    this.faq.cargar();
  }

  // Banda
  readonly bannerDescription =
    'Resuelve dudas sobre tu cuenta, tus movimientos o un producto aliado con una persona del equipo.';
  readonly contacto = CONTACTO;
  readonly enlaceWhatsapp = enlaceWhatsapp();

  readonly horarios = [
    { etiqueta: `Línea, ${CONTACTO.diasLinea.toLowerCase()}`, valor: CONTACTO.horarioLinea },
    { etiqueta: `WhatsApp, ${CONTACTO.diasWhatsapp.toLowerCase()}`, valor: CONTACTO.horarioWhatsapp },
    { etiqueta: 'Respuesta a una PQR', valor: CONTACTO.respuestaPqr },
  ];

  // Sección de preguntas
  readonly sectionTitle = 'Preguntas frecuentes';

  // Las preguntas y sus categorías vienen de la base (soporte.pregunta_frecuente)
  readonly preguntas = this.faq.preguntas;
  readonly cargando = this.faq.cargando;
  readonly error = this.faq.error;

  readonly categorias = computed(() => [
    'Todas',
    ...new Set(this.preguntas().map((p) => p.categoria)),
  ]);
  readonly categoriaSeleccionada = signal('Todas');
  readonly busqueda = signal('');

  /** id de la pregunta abierta (solo una a la vez) */
  readonly abierta = signal<number | null>(null);

  readonly faqFiltradas = computed(() => {
    const categoria = this.categoriaSeleccionada();
    const termino = this.normalizarTexto(this.busqueda());

    return this.preguntas().filter((item) => {
      const coincideCategoria = categoria === 'Todas' || item.categoria === categoria;
      const coincideBusqueda =
        !termino ||
        [item.pregunta, item.respuesta, item.categoria].some((texto) =>
          this.normalizarTexto(texto).includes(termino),
        );

      return coincideCategoria && coincideBusqueda;
    });
  });

  private normalizarTexto(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  seleccionarCategoria(categoria: string): void {
    this.categoriaSeleccionada.set(categoria);
  }

  toggleFaq(item: PreguntaFrecuente): void {
    // Cierra la que estuviera abierta; si era esta, queda cerrada
    this.abierta.set(this.abierta() === item.id ? null : item.id);
  }

  marcarUtil(): void {
    this.toastService.success('Gracias por contarnos, nos ayuda a mejorar.');
    this.abierta.set(null);
  }

  /** id estable de la respuesta, para enlazarla con su botón (aria-controls). */
  idRespuesta(i: number): string {
    return `faq-respuesta-${i}`;
  }
}
