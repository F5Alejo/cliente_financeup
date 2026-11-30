import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../shared/components/logo/logo';
import { IconComponent } from '../../shared/components/icon/icon';
import { MovimientoService } from '../../shared/movimiento/movimiento.service';

interface FooterColumn {
  title: string;
  links: { label: string; path: string }[];
}

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink, LogoComponent, IconComponent],
  templateUrl: './footer.html',
  styleUrl: './footer.css'
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
  readonly movimiento = inject(MovimientoService);

  columns: FooterColumn[] = [
    {
      title: 'Explorar',
      links: [
        { label: 'Inicio', path: '/home' },
        { label: 'Educación', path: '/educacion' },
        { label: 'Alianzas', path: '/alianzas' },
        { label: 'Centro de ayuda', path: '/centro-ayuda' },
        { label: 'Línea de ayuda', path: '/linea-ayuda' },
        { label: 'Finanzas', path: '/finanzas' },
      ]
    },
    {
      title: 'Aprender',
      links: [
        { label: 'Finanzas personales', path: '/educacion' },
        { label: 'Recursos', path: '/educacion' }
      ]
    },
    {
      title: 'Empresa',
      links: [
        { label: 'Aliados', path: '/alianzas' },
        { label: 'Comunidad', path: '/alianzas' },
        { label: 'Política de datos', path: '/politica-datos' },
        { label: 'Cookies', path: '/cookis' }
      ]
    }
  ];
}
