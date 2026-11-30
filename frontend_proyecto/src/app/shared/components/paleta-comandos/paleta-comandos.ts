import { Component, ElementRef, computed, inject, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent, NombreIcono } from '../icon/icon';
import { ModalComponent } from '../modal/modal';

interface Accion {
  etiqueta: string;
  ruta: string;
  icono: NombreIcono;
}

const ACCIONES: Accion[] = [
  { etiqueta: 'Registrar movimiento', ruta: '/libro-mayor', icono: 'wallet' },
  { etiqueta: 'Nueva meta', ruta: '/metas', icono: 'target' },
  { etiqueta: 'Nueva inversión', ruta: '/inversiones', icono: 'trending-up' },
  { etiqueta: 'Ver cursos', ruta: '/educacion', icono: 'graduation-cap' },
  { etiqueta: 'Nueva PQR', ruta: '/nuevo-pqr', icono: 'clipboard-list' },
  { etiqueta: 'Mis solicitudes', ruta: '/alianzas#mis-solicitudes', icono: 'list' },
  { etiqueta: 'Mi perfil', ruta: '/perfil', icono: 'user' },
];

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

@Component({
  selector: 'app-paleta-comandos',
  imports: [ModalComponent, IconComponent],
  templateUrl: './paleta-comandos.html',
  styleUrl: './paleta-comandos.css',
})
export class PaletaComandosComponent {
  private readonly router = inject(Router);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly cerrar = output<void>();
  readonly consulta = signal('');
  readonly indiceActivo = signal(-1);
  readonly resultados = computed(() => {
    const consulta = normalizar(this.consulta());
    return ACCIONES.filter((accion) => normalizar(accion.etiqueta).includes(consulta));
  });

  actualizarConsulta(texto: string): void {
    this.consulta.set(texto);
    this.indiceActivo.set(-1);
  }

  alPulsarTecla(evento: KeyboardEvent): void {
    const acciones = this.resultados();
    if (evento.isComposing || !acciones.length) return;

    if (evento.key === 'Enter') {
      evento.preventDefault();
      this.elegir(acciones[Math.max(0, this.indiceActivo())]);
      return;
    }

    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;

    evento.preventDefault();
    const indice = this.indiceActivo();
    const ultimo = acciones.length - 1;
    const siguiente =
      evento.key === 'ArrowDown'
        ? indice === ultimo
          ? 0
          : indice + 1
        : indice <= 0
          ? ultimo
          : indice - 1;
    this.indiceActivo.set(siguiente);
    // El foco se queda en el campo mientras la opción activa entra en la vista.
    this.elemento.nativeElement
      .querySelector(`#comando-${siguiente}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  elegir(accion: Accion): void {
    this.cerrar.emit();
    void this.router.navigateByUrl(accion.ruta);
  }
}
