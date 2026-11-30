import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';
import { MovimientoService } from '../movimiento/movimiento.service';
import { grafemas } from './texto-partido';

/**
 * Máquina de escribir (typewriter de Fancy): al entrar en vista escribe cada texto,
 * lo borra y pasa al siguiente; el último se queda escrito y el cursor deja de
 * parpadear. Una sola pasada. El lector oye el último texto completo.
 *
 *   <app-maquina-escribir [textos]="['cómo radicar una PQR', 'cambiar mi contraseña']" />
 */
@Component({
  selector: 'app-maquina-escribir',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [AlEntrarDirective],
  host: { '[class.me--listo]': 'listo()' },
  template: `
    <span class="visualmente-oculto">{{ final() }}</span>
    <span aria-hidden="true" class="me">{{ visible() }}<span class="me__cursor"></span></span>
  `,
  styles: `
    :host { display: inline; }
    .me { white-space: pre-wrap; }
    .me__cursor {
      display: inline-block;
      width: 2px;
      height: 1.05em;
      margin-left: 1px;
      vertical-align: -0.12em;
      background: currentColor;
    }
    :host(.me--listo) .me__cursor { opacity: 0; transition: opacity 600ms ease 1.2s; }
    @media (prefers-reduced-motion: no-preference) {
      :host(:not(.me--listo)) .me__cursor { animation: me-parpadea 900ms steps(1) infinite; }
    }
    @keyframes me-parpadea { 50% { opacity: 0; } }
  `,
})
export class MaquinaEscribirComponent {
  textos = input.required<readonly string[]>();
  /** ms por letra al escribir; al borrar va al doble de rápido. */
  velocidad = input(55);
  /** ms que se queda cada texto antes de borrarse. */
  pausa = input(1400);

  readonly final = computed(() => this.textos().at(-1) ?? '');
  readonly visible = signal('');
  readonly listo = signal(false);

  private readonly movimiento = inject(MovimientoService);
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(AlEntrarDirective).alEntrar.subscribe(() => this.escribir(0, 0, false));
    effect(() => {
      if (this.movimiento.permitido()) return;
      untracked(() => this.terminar());
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
  }

  private escribir(texto: number, letra: number, borrando: boolean): void {
    const lista = this.textos();
    const actual = grafemas(lista[texto] ?? '');
    if (!this.movimiento.permitido() || !lista.length) return this.terminar();
    this.visible.set(actual.slice(0, letra).join(''));

    const ultimo = texto === lista.length - 1;
    let siguiente: () => void;
    let espera = this.velocidad();
    if (!borrando && letra < actual.length) {
      siguiente = () => this.escribir(texto, letra + 1, false);
    } else if (!borrando) {
      if (ultimo) return this.terminar();
      espera = this.pausa();
      siguiente = () => this.escribir(texto, letra - 1, true);
    } else if (letra > 0) {
      espera = this.velocidad() / 2;
      siguiente = () => this.escribir(texto, letra - 1, true);
    } else {
      espera = 280;
      siguiente = () => this.escribir(texto + 1, 0, false);
    }
    this.temporizador = setTimeout(siguiente, espera);
  }

  private terminar(): void {
    clearTimeout(this.temporizador);
    this.visible.set(this.final());
    this.listo.set(true);
  }
}
