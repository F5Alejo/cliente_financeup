import { afterNextRender, DestroyRef, Directive, effect, ElementRef, inject, output } from '@angular/core';
import { MovimientoService } from './movimiento.service';

/**
 * Marca cuándo un bloque entra en vista: `por-entrar` mientras espera y `en-vista`
 * al cruzar el 25 %. Una sola vez. Sin movimiento, sin IntersectionObserver o dentro
 * del Admin (`.admin-ui`) queda en `en-vista` desde el inicio: nunca oculto.
 * El estado oculto lo pone el JS, así el contenido se ve aunque el script falle.
 * Solo cuando de verdad anima agrega `con-entrada`: las animaciones CSS cuelgan de esa clase.
 */
@Directive({ selector: '[appAlEntrar]' })
export class AlEntrarDirective {
  readonly alEntrar = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private observador?: IntersectionObserver;
  private entro = false;

  constructor() {
    const Observador = globalThis.IntersectionObserver;
    const espera =
      this.movimiento.permitido() && typeof Observador === 'function' && !this.host.closest('.admin-ui');

    if (!espera) {
      this.entrar(false);
    } else {
      this.host.classList.add('por-entrar');
      this.observador = new Observador(
        (entradas) => {
          if (entradas.some((entrada) => entrada.isIntersecting)) this.entrar(!this.enAdmin());
        },
        { threshold: 0.25 },
      );
      this.observador.observe(this.host);
      // Una página que crea el router aún no cuelga del Admin al construirse: se revisa ya montada.
      afterNextRender(() => {
        if (this.enAdmin()) this.entrar(false);
      });
    }

    // Si la persona pausa mientras el bloque espera, se muestra de una vez.
    effect(() => {
      if (!this.movimiento.permitido() && !this.entro) this.entrar(false);
    });
    inject(DestroyRef).onDestroy(() => this.observador?.disconnect());
  }

  private enAdmin(): boolean {
    return !!this.host.closest('.admin-ui');
  }

  private entrar(emitir: boolean): void {
    if (this.entro) return;
    this.entro = true;
    this.observador?.disconnect();
    this.host.classList.remove('por-entrar');
    this.host.classList.add('en-vista');
    if (!emitir) return;
    this.host.classList.add('con-entrada');
    this.alEntrar.emit();
  }
}
