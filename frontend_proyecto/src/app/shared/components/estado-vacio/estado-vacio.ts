// GUÍA: mensaje cuando no hay datos ("Aún no tienes...").
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, NombreIcono } from '../icon/icon';

@Component({
  selector: 'app-estado-vacio',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty" [class.empty--compacto]="compacto()">
      <span class="empty-icon"><app-icon [nombre]="icono()" [tamano]="26" /></span>
      <p class="empty-title">{{ titulo() }}</p>
      @if (texto()) {
        <p class="empty-text">{{ texto() }}</p>
      }
      <div class="acciones"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    :where(.empty) {
      display: grid;
      justify-items: center;
      gap: var(--esp-2);
      padding: var(--esp-6) var(--esp-3);
      text-align: center;
    }
    :where(.empty-icon) {
      display: inline-grid;
      place-items: center;
      padding: var(--esp-2);
      border-radius: var(--r-md);
      background: var(--brand-wash);
      color: var(--brand-strong);
    }
    :where(.empty-title, .empty-text) { margin: 0; }
    :where(.empty-title) { color: var(--ink); font-weight: 600; }
    :where(.empty-text) { color: var(--ink-soft); }
    .acciones { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--esp-2); }
    .acciones:empty { display: none; }
    .empty--compacto {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      justify-items: start;
      padding: 0;
      gap: 0 var(--esp-2);
      text-align: start;
    }
    .empty--compacto .empty-text,
    .empty--compacto .acciones { grid-column: 2; }
  `,
})
export class EstadoVacioComponent {
  titulo = input.required<string>();
  texto = input('');
  icono = input<NombreIcono>('inbox');
  compacto = input(false);
}
