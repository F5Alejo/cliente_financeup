import { calcularCuota } from '../../../shared/utils/cuota';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';
import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AlianzasService, FichaOferta } from '../../../services/alianzas';
import { mensajeDeError } from '../../../services/api';
import { AuthService } from '../../../services/auth';
import { ToastService } from '../../../shared/services/toast';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';
import { MarcaAliadoComponent } from '../marca-aliado/marca-aliado';

/** Lo que se muestra en el acuse cuando el MID radica la solicitud. */
interface Acuse {
  radicado: string;
  producto: string;
  aliado: string;
  monto: number;
  plazoMeses: number;
  cuotaEstimada: number | null;
  asesor: string;
  fecha: string;
  estado: string;
  correo: string;
}

@Component({
  selector: 'app-solicitud',
  standalone: true,
  imports: [EsqueletoComponent, BotonComponent, CommonModule, FormsModule, RouterLink, BandaSeccionComponent, IconComponent, MarcaAliadoComponent],
  templateUrl: './solicitud.html',
  styleUrl: './solicitud.css',
})
export class SolicitudComponent {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alianzasService = inject(AlianzasService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  private readonly productoId = Number(this.ruta.snapshot.paramMap.get('productoId'));

  // Ficha del producto que llega del MID (GET /ofertas/:id)
  readonly producto = signal<FichaOferta | undefined>(undefined);
  readonly cargando = signal(true);
  readonly errorCarga = signal('');

  /** Textos editables de la página (con respaldo si el MID no responde). */
  readonly texto = this.alianzasService.texto.bind(this.alianzasService);

  readonly pasos = computed(() => [this.texto('solicitud_paso_1'), this.texto('solicitud_paso_2'), this.texto('solicitud_paso_3')]);
  readonly paso = signal(0);
  readonly enviando = signal(false);
  readonly radicado = signal<Acuse | null>(null);

  // Modelo del formulario
  nombre = '';
  documento = '';
  correo = '';
  celular = '';
  monto = 0;
  plazoMeses = 24;
  ingresos = 0;
  aceptaTerminos = false;

  readonly errores = signal<Record<string, string>>({});

  constructor() {
    const usuario = this.authService.obtenerUsuario();
    if (usuario) {
      this.nombre = usuario.nombre;
      this.correo = usuario.email;
    }

    this.alianzasService.cargarTextos();
    this.cargarProducto();
  }

  cargarProducto(): void {
    this.errorCarga.set('');
    this.cargando.set(true);
    this.alianzasService.obtenerFicha(this.productoId).subscribe({
      next: (ficha) => {
        this.producto.set(ficha);
        const parametros = this.ruta.snapshot.queryParamMap;
        const monto = Number(parametros.get('monto')?.trim() || NaN);
        const plazo = Number(parametros.get('plazo')?.trim() || NaN);
        this.monto = Number.isFinite(monto) && monto >= this.montoMinimo() && monto <= ficha.montoMaximo
          ? monto : Math.max(ficha.montoMinimo, Math.round(ficha.montoMaximo * 0.25));
        // Plazo pedido en la URL si cae en el rango; si no, 24 meses ajustados al rango de la oferta
        this.plazoMeses = Number.isInteger(plazo) && plazo >= ficha.plazoMinimo && plazo <= ficha.plazoMaximo
          ? plazo
          : Math.min(Math.max(24, ficha.plazoMinimo), ficha.plazoMaximo);
        this.cargando.set(false);
      },
      error: (error) => {
        this.errorCarga.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }
  readonly pideMonto = computed(() => (this.producto()?.montoMaximo ?? 0) > 0);
  readonly montoMinimo = computed(() => {
    const producto = this.producto();
    if (!producto) return 0;
    return producto.montoMinimo;
  });

  /** Los productos de ahorro no tienen plazo (0 y 0): no se pregunta. */
  readonly pidePlazo = computed(() => (this.producto()?.plazoMaximo ?? 0) > 0);

  cuotaEstimada(): number | null {
    return calcularCuota(this.monto, this.plazoMeses, this.producto()?.tasaDesde ?? null);
    
  }

  /** Peso de la cuota sobre el ingreso declarado: el dato que define la aprobación. */
  cargaIngreso(): number {
    const cuota = this.cuotaEstimada();
    if (!this.ingresos || !cuota) return 0;
    return Math.round((cuota / this.ingresos) * 100);
  }
  
  // ---------- Validación ----------

  private validarPasoActual(): boolean {
    const errores: Record<string, string> = {};

    if (this.paso() === 0) {
      if (this.nombre.trim().length < 5) {
        errores['nombre'] = 'Escribe tu nombre completo como aparece en la cédula.';
      }
      if (!/^\d{6,12}$/.test(this.documento.trim())) {
        errores['documento'] = 'El documento va sin puntos, entre 6 y 12 dígitos.';
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(this.correo.trim())) {
        errores['correo'] = 'Revisa el correo, ahí te enviamos la respuesta.';
      }
      if (!/^\d{10}$/.test(this.celular.trim())) {
        errores['celular'] = 'El celular son 10 dígitos, sin indicativo.';
      }
    }

    if (this.paso() === 1) {
      if (this.ingresos <= 0) {
        errores['ingresos'] = 'Necesitamos tu ingreso mensual para estudiar la solicitud.';
      }
      if (this.pideMonto() && (this.monto < this.montoMinimo() || this.monto > (this.producto()?.montoMaximo ?? 0))) {
        errores['monto'] = `El monto va entre ${this.formatCOP(this.montoMinimo())} y ${this.formatCOP(this.producto()?.montoMaximo ?? 0)}.`;
      }
      const producto = this.producto();
      if (producto && this.pidePlazo() && (!Number.isInteger(this.plazoMeses) || this.plazoMeses < producto.plazoMinimo || this.plazoMeses > producto.plazoMaximo)) {
        errores['plazo'] = `El plazo va entre ${producto.plazoMinimo} y ${producto.plazoMaximo} meses, en números enteros.`;
      }
    }

    if (this.paso() === 2 && !this.aceptaTerminos) {
      errores['terminos'] = 'Debes autorizar la consulta en centrales de riesgo.';
    }

    this.errores.set(errores);
    return Object.keys(errores).length === 0;
  }

  error(campo: string): string | undefined {
    return this.errores()[campo];
  }

  // ---------- Navegación del formulario ----------

  siguiente(): void {
    if (this.enviando()) return;
    if (!this.validarPasoActual()) return;

    if (this.paso() < 2) {
      this.paso.update((p) => p + 1);
      return;
    }

    this.enviar();
  }

  atras(): void {
    if (this.enviando()) return;
    this.errores.set({});
    if (this.paso() === 0) {
      this.router.navigate(['/alianzas/producto', this.productoId]);
      return;
    }
    this.paso.update((p) => p - 1);
  }

  private enviar(): void {
    const producto = this.producto();
    if (!producto) return;

    this.enviando.set(true);
    this.alianzasService
      .radicarSolicitud({
        idProducto: producto.id,
        monto: this.pideMonto() ? this.monto : 0,
        plazoMeses: this.plazoMeses,
        nombre: this.nombre.trim(),
        documento: this.documento.trim(),
        correo: this.correo.trim(),
        celular: this.celular.trim(),
        ingresos: this.ingresos,
        aceptaTerminos: this.aceptaTerminos,
      })
      .subscribe({
        next: (respuesta) => {
          this.enviando.set(false);
          this.radicado.set({
            ...respuesta,
            aliado: producto.aliado,
            correo: this.correo.trim(),
          });
          this.toastService.success(`Solicitud radicada con el número ${respuesta.radicado}.`);
        },
        error: (error) => {
          // El MID explica qué falló (monto fuera de rango, datos incompletos...)
          this.enviando.set(false);
          this.toastService.error(mensajeDeError(error));
        },
      });
  }

  // ---------- Formato ----------

  formatCOP(valor: number | null): string {
    if (valor === null) return 'Consultar';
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

  // ---------- Salidas ----------

  volverAlProducto(): void {
    this.router.navigate(['/alianzas/producto', this.productoId]);
  }

  volverAAlianzas(): void {
    this.router.navigate(['/alianzas']);
  }
}
