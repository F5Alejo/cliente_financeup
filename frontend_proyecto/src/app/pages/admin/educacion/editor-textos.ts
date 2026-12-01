import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { mensajeDeError } from '../../../services/api';
import { EducacionService, TextoAdmin } from '../../../services/educacion';
import { TextosEducacionService } from '../../../services/textos-educacion';
import { ToastService } from '../../../shared/services/toast';

interface FilaTexto extends TextoAdmin {
  borrador: string;
  guardando: boolean;
  error: string;
}

/** Textos de la página de Educación: cada fila se guarda por separado. Solo se cambia el valor. */
@Component({
  selector: 'app-editor-textos',
  imports: [FormsModule],
  templateUrl: './editor-textos.html',
  styleUrl: './editores.css',
})
export class EditorTextosComponent implements OnInit {
  private servicio = inject(EducacionService);
  private textosPagina = inject(TextosEducacionService);
  private toast = inject(ToastService);
  filas = signal<FilaTexto[]>([]);
  cargando = signal(false);
  error = signal('');

  ngOnInit() { this.cargar(); }

  cargar() {
    this.cargando.set(true);
    this.error.set('');
    this.servicio.textosAdmin().subscribe({
      next: (lista) => {
        this.filas.set((lista ?? []).map((t) => ({ ...t, borrador: t.valor, guardando: false, error: '' })));
        this.cargando.set(false);
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }

  /** Id seguro para el HTML a partir de la clave ("educacion.banda.titulo" → "texto-educacion-banda-titulo"). */
  idDe(clave: string) {
    return 'texto-' + clave.replace(/[^a-z0-9]+/gi, '-');
  }

  cambio(fila: FilaTexto) {
    return fila.borrador.trim() !== fila.valor;
  }

  guardar(fila: FilaTexto) {
    const valor = fila.borrador.trim();
    if (!valor) {
      this.cambiar(fila.clave, { error: 'El texto no puede quedar vacío.' });
      return;
    }
    this.cambiar(fila.clave, { guardando: true, error: '' });
    this.servicio.guardarTexto(fila.clave, valor).subscribe({
      next: () => {
        this.cambiar(fila.clave, { guardando: false, valor, borrador: valor });
        this.textosPagina.actualizar(fila.clave, valor);
        this.toast.success('Texto guardado.');
      },
      error: (e) => this.cambiar(fila.clave, { guardando: false, error: mensajeDeError(e) }),
    });
  }

  private cambiar(clave: string, cambios: Partial<FilaTexto>) {
    this.filas.update((filas) => filas.map((f) => (f.clave === clave ? { ...f, ...cambios } : f)));
  }
}
