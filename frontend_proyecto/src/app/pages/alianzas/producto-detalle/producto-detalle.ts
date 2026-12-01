import { calcularCuota, tasaMensual } from '../../../shared/utils/cuota';
import { CifraAnimadaComponent } from '../../../shared/components/cifra-animada/cifra-animada';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlianzasService, FichaOferta, plazosPosibles } from '../../../services/alianzas';
import { mensajeDeError } from '../../../services/api';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';
import { BarraPartesComponent, Parte } from '../../../shared/graficas/barra-partes';
import { GraficaLineaComponent, PuntoLinea } from '../../../shared/graficas/grafica-linea';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';
import { MarcaAliadoComponent } from '../marca-aliado/marca-aliado';

type Pestana = 'Características' | 'Requisitos' | 'Tarifas' | 'Preguntas';

@Component({
  selector: 'app-producto-detalle',
  standalone: true,
  imports: [CifraAnimadaComponent, EsqueletoComponent, CommonModule, BandaSeccionComponent, IconComponent, BarraPartesComponent, GraficaLineaComponent, MarcaAliadoComponent],
  templateUrl: './producto-detalle.html',
  styleUrl: './producto-detalle.css',
})
export class ProductoDetalleComponent {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alianzasService = inject(AlianzasService);

  /** Textos editables de la página (con respaldo si el MID no responde). */
  readonly texto = this.alianzasService.texto.bind(this.alianzasService);

  private productoId = 0;
  private readonly destroyRef = inject(DestroyRef);
  private peticionFicha?: Subscription;

  // Ficha que llega del MID (GET /ofertas/:id)
  readonly producto = signal<FichaOferta | undefined>(undefined);
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly pestanas: Pestana[] = ['Características', 'Requisitos', 'Tarifas', 'Preguntas'];
  readonly pestanaActiva = signal<Pestana>('Características');
  readonly preguntaAbierta = signal<string | null>(null);

  seleccionarPestana(pestana: Pestana): void {
    this.pestanaActiva.set(pestana);
  }

  alternarPregunta(pregunta: string): void {
    this.preguntaAbierta.set(this.preguntaAbierta() === pregunta ? null : pregunta);
  }

  // ---------- Simulador ----------
  readonly esCifra = Number.isFinite;

  // La cuota depende del monto, el plazo y la tasa publicada.
  readonly simulable = computed(() => {
    const producto = this.producto();
    return !!producto && producto.montoMaximo > 0 && producto.plazoMaximo > 0 && this.esCifra(producto.tasaDesde);
  });

  readonly monto = signal(0);
  readonly plazoMeses = signal(24);

  constructor() {
    this.alianzasService.cargarTextos();
    // Se escucha la ruta porque desde "productos parecidos" se cambia de id sin salir de la página
    this.ruta.paramMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      this.productoId = Number(parametros.get('productoId'));
      this.cargar();
    });
  }

  cargar(): void {
    this.peticionFicha?.unsubscribe();
    this.cargando.set(true);
    this.error.set('');
    this.producto.set(undefined);
    this.pestanaActiva.set('Características');

    this.peticionFicha = this.alianzasService.obtenerFicha(this.productoId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (ficha) => {
        this.producto.set(ficha);
        // El simulador arranca en el 25% del monto máximo, sin bajar del mínimo
        if (ficha.montoMaximo > 0) {
          this.monto.set(Math.max(ficha.montoMinimo, Math.round(ficha.montoMaximo * 0.25)));
          this.plazoMeses.set(this.plazosDisponibles().find((p) => p >= 24) ?? ficha.plazoMaximo);
        }
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  readonly montoMinimo = computed(() => {
    const producto = this.producto();
    if (!producto) return 0;
    return producto.montoMinimo;
  });

  readonly plazosDisponibles = computed(() => {
    const producto = this.producto();
    return producto ? plazosPosibles(producto.plazoMinimo, producto.plazoMaximo) : [];
  });

  readonly cuotaMensual = computed(() =>
    calcularCuota(this.monto(), this.plazoMeses(), this.producto()?.tasaDesde ?? null) ?? 0
  );

  /** Cuánto de lo que pagas es capital y cuánto intereses. */
  readonly partesPago = computed<Parte[]>(() => [
    { etiqueta: 'Capital', valor: this.monto() },
    { etiqueta: 'Intereses', valor: Math.max(0, this.interesesTotales()) },
  ]);

  /** Lo que aún debes al cierre de cada mes (amortización con cuota fija). */
  readonly saldoDeuda = computed<PuntoLinea[]>(() => {
    const producto = this.producto();
    const n = this.plazoMeses();
    if (!producto || producto.tasaDesde === null || n <= 0) return [];
    const tasa = tasaMensual(producto.tasaDesde);
    const cuota = this.cuotaMensual();
    let saldo = this.monto();
    const puntos: PuntoLinea[] = [{ etiqueta: 'Hoy', valor: saldo }];
    for (let mes = 1; mes <= n; mes++) {
      saldo = Math.max(0, saldo * (1 + tasa) - cuota);
      puntos.push({ etiqueta: `Mes ${mes}`, valor: Math.round(saldo) });
    }
    return puntos;
  });

  /** % del total pagado que se va en intereses, para la frase de lectura. */
  readonly pctIntereses = computed(() => {
    const total = this.cuotaMensual() * this.plazoMeses();
    return total > 0 ? Math.round((Math.max(0, this.interesesTotales()) / total) * 100) : 0;
  });

  readonly interesesTotales = computed(
    () => this.cuotaMensual() * this.plazoMeses() - this.monto()
  );

  onMontoChange(evento: Event): void {
    this.monto.set(Number((evento.target as HTMLInputElement).value));
  }

  seleccionarPlazo(plazo: number): void {
    this.plazoMeses.set(plazo);
  }

  // ---------- Formato ----------
  formatCOP(valor: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(valor);
  }

  formatTasa(tasa: number | null): string {
    if (tasa === null) return 'Consultar';
    return tasa === 0 ? '0%' : `${tasa.toString().replace('.', ',')}% E.A.`;
  }

  formatPlazo(meses: number): string {
    if (meses === 0) return 'Sin plazo';
    if (meses >= 12 && meses % 12 === 0) return `${meses / 12} años`;
    return `${meses} meses`;
  }

  // ---------- Navegación ----------
  solicitar(conCondiciones = false): void {
    this.router.navigate(['/alianzas/producto', this.productoId, 'solicitud'], {
      queryParams: conCondiciones ? { monto: this.monto(), plazo: this.plazoMeses() } : undefined,
    });
  }

  verRelacionado(id: number): void {
    this.router.navigate(['/alianzas/producto', id]);
  }

  volver(): void {
    this.router.navigate(['/alianzas']);
  }
}
