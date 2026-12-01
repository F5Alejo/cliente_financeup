import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { mensajeDeError } from '../../../services/api';
import { AlianzasService, TextoAlianzas } from '../../../services/alianzas';
import { ToastService } from '../../../shared/services/toast';

interface FilaTexto extends TextoAlianzas {
  borrador: string;
  guardando: boolean;
  error: string;
}

/** Textos de la vitrina, la ficha y la solicitud de Alianzas: cada fila se guarda por separado. El consentimiento legal y los rótulos de los campos no están aquí: no son editables. */
@Component({
  selector: 'app-editor-textos-alianzas',
  imports: [FormsModule],
  templateUrl: './editor-textos-alianzas.html',
  styleUrl: './editores-alianzas.css',
})
export class EditorTextosAlianzasComponent implements OnInit {
  private servicio = inject(AlianzasService);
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

  /** Id seguro para el HTML a partir de la clave ("banda_titulo" → "texto-alianzas-banda-titulo"). */
  idDe(clave: string) {
    return 'texto-alianzas-' + clave.replace(/[^a-z0-9]+/gi, '-');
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
        this.toast.success('Texto guardado.');
      },
      error: (e) => this.cambiar(fila.clave, { guardando: false, error: mensajeDeError(e) }),
    });
  }

  private cambiar(clave: string, cambios: Partial<FilaTexto>) {
    this.filas.update((filas) => filas.map((f) => (f.clave === clave ? { ...f, ...cambios } : f)));
  }
}
