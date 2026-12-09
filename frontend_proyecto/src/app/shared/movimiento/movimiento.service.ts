import { computed, DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

const CLAVE = 'financeup_movimiento_pausado';
/** La pausa nació en la home; quien ya la tenía pausada la conserva. */
const CLAVE_VIEJA = 'financeup_inicio_movimiento_pausado';
const CLASE = 'sin-movimiento';

/**
 * Decide si la interfaz puede moverse: pausa elegida por la persona (se guarda)
 * más `prefers-reduced-motion`. Con la pausa, `<html>` lleva `sin-movimiento`.
 */
@Injectable({ providedIn: 'root' })
export class MovimientoService {
  private readonly documento = inject(DOCUMENT);
  private readonly ventana = this.documento.defaultView;
  private readonly medios = this.ventana?.matchMedia?.('(prefers-reduced-motion: reduce)');

  private readonly _pausado = signal(this.leer());
  private readonly _reducido = signal(!!this.medios?.matches);

  readonly pausado = this._pausado.asReadonly();
  readonly reducido = this._reducido.asReadonly();
  readonly permitido = computed(() => !this._pausado() && !this._reducido());

  constructor() {
    const cambiar = (evento: MediaQueryListEvent) => this._reducido.set(evento.matches);
    this.medios?.addEventListener?.('change', cambiar);
    inject(DestroyRef).onDestroy(() => this.medios?.removeEventListener?.('change', cambiar));
    this.marcar();
  }

  alternar(): void {
    this._pausado.update((pausado) => !pausado);
    console.log('[FinanceUp] movimiento.service alternar(): pausado =', this._pausado(), '→ localStorage financeup_movimiento_pausado y <html class="sin-movimiento">');
    this.marcar();
    try {
      this.ventana?.localStorage.setItem(CLAVE, String(this._pausado()));
    } catch {
      // La pausa funciona aunque el navegador bloquee el almacenamiento.
    }
  }

  private marcar(): void {
    this.documento.documentElement.classList.toggle(CLASE, this._pausado());
  }

  private leer(): boolean {
    try {
      const almacen = this.ventana?.localStorage;
      return (almacen?.getItem(CLAVE) ?? almacen?.getItem(CLAVE_VIEJA)) === 'true';
    } catch {
      return false;
    }
  }
}
