// GUÍA: submenú Panel · Libro mayor · Metas · Inversiones. Aquí se agregan o cambian los enlaces.
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface SubMenuItem {
  nombre: string;
  ruta: string;
}

@Component({
  selector: 'app-finanzas-menu',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './finanzas-menu.html',
  styleUrl: './finanzas-menu.css',
})
export class FinanzasMenuComponent {
  readonly items: readonly SubMenuItem[] = [
    { nombre: 'Panel', ruta: '/finanzas' },
    { nombre: 'Libro mayor', ruta: '/libro-mayor' },
    { nombre: 'Metas', ruta: '/metas' },
    { nombre: 'Inversiones', ruta: '/inversiones' },
  ];

  mostrarActivo(activo: boolean, enlace: HTMLAnchorElement, menu: HTMLElement): void {
    if (!activo || menu.scrollWidth <= menu.clientWidth) return;

    // Centra el enlace dentro del menú para conservar la posición vertical de la página.
    menu.scrollLeft = enlace.offsetLeft - (menu.clientWidth - enlace.offsetWidth) / 2;
  }
}
