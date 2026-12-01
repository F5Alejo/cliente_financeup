import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { EducacionService, InstructorCompleto } from '../../../services/educacion';
import { ToastService } from '../../../shared/services/toast';

/** Instructores de los cursos: listar, crear, editar, retirar y reactivar. */
@Component({
  selector: 'app-editor-instructores',
  imports: [FormsModule],
  templateUrl: './editor-instructores.html',
  styleUrl: './editores.css',
})
export class EditorInstructoresComponent implements OnInit {
  private servicio = inject(EducacionService);
  private toast = inject(ToastService);
  instructores = signal<InstructorCompleto[]>([]);
  instructor = signal<InstructorCompleto | null>(null);
  cargando = signal(false);
  ocupado = signal(false);
  error = signal('');

  ngOnInit() { this.cargar(); }

  cargar() {
    this.cargando.set(true);
    this.error.set('');
    this.servicio.instructoresAdmin().subscribe({
      next: (lista) => {
        this.instructores.set(lista ?? []);
        this.cargando.set(false);
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }

  editar(fila?: InstructorCompleto) {
    this.error.set('');
    this.instructor.set(fila ? { ...fila } : { id: 0, nombre: '', cargo: '', iniciales: '', activo: true });
  }

  guardar(datos: InstructorCompleto) {
    const cuerpo = { ...datos, iniciales: datos.iniciales.trim().toUpperCase() };
    this.ejecutar(this.servicio.guardarInstructor(cuerpo), datos.id ? 'Instructor actualizado.' : 'Instructor creado.');
  }

  retirar(fila: InstructorCompleto) {
    this.ejecutar(this.servicio.retirarInstructor(fila.id), `Se retiró a ${fila.nombre}.`);
  }

  reactivar(fila: InstructorCompleto) {
    this.ejecutar(this.servicio.guardarInstructor({ ...fila, activo: true }), `${fila.nombre} vuelve a estar activo.`);
  }

  private ejecutar(peticion: Observable<unknown>, exito: string) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    peticion.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.instructor.set(null);
        this.toast.success(exito);
        this.cargar();
      },
      error: (e) => {
        this.ocupado.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }
}
