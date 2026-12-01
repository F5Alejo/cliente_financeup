import { Component, DOCUMENT, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../shared/components/logo/logo';
import { IconComponent } from '../../shared/components/icon/icon';
import { MovimientoService } from '../../shared/movimiento/movimiento.service';
import { LetrasCambioComponent } from '../../shared/fancy/letras-cambio';

interface FooterColumn {
  title: string;
  links: { label: string; path: string }[];
}

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink, LogoComponent, IconComponent, LetrasCambioComponent],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
  host: { '(focusin)': 'descubrir()' },
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
  readonly movimiento = inject(MovimientoService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly documento = inject(DOCUMENT);

  /**
   * Con el pie revelado, el pie está dentro de la pantalla pero tapado por el
   * contenido; el navegador no desplaza al darle foco. Lo descubre a mano.
   */
  descubrir(): void {
    const contenido = this.documento.querySelector('.page-content');
    if (!contenido) return;
    const tapado = contenido.getBoundingClientRect().bottom > this.host.getBoundingClientRect().top + 1;
    if (tapado) this.documento.defaultView?.scrollTo({ top: this.documento.documentElement.scrollHeight });
  }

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
