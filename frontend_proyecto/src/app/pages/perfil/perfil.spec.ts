import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService, type Perfil } from '../../services/auth';
import { PerfilComponent } from './perfil';

const CUENTA: Perfil = {
  id_usuario: 1,
  nombre: 'Ana',
  apellido: 'Torres',
  email: 'ana@financeup.test',
  tipo_documento: 'CC',
  cedula: '1000000000',
  telefono: '',
  ciudad: '',
  direccion: '',
  fecha_nacimiento: '',
  estado: 'activo',
  rol: 'user',
};

describe('Perfil', () => {
  let fixture: ComponentFixture<PerfilComponent>;
  let raiz: HTMLElement;
  const obtenerPerfil = vi.fn();
  const actualizarPerfil = vi.fn();

  beforeEach(() => {
    obtenerPerfil.mockReset();
    actualizarPerfil.mockReset();
    TestBed.configureTestingModule({
      imports: [PerfilComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { obtenerPerfil, actualizarPerfil } },
      ],
    });
  });

  async function abrir() {
    fixture = TestBed.createComponent(PerfilComponent);
    raiz = fixture.nativeElement;
    await fixture.whenStable();
  }

  it('muestra el nombre del MID y omite las cifras si no hay ciudad', async () => {
    obtenerPerfil.mockReturnValue(of(CUENTA));
    await abrir();

    expect(raiz.querySelector('app-banda-seccion h1')?.textContent?.trim()).toBe('Ana Torres');
    expect(raiz.querySelector('.banda-cifras')).toBeNull();
    expect(raiz.querySelectorAll('form')).toHaveLength(2);
  });

  it('permite reintentar una carga fallida y muestra la ciudad recibida', async () => {
    obtenerPerfil.mockReturnValueOnce(throwError(() => new Error())).mockReturnValueOnce(
      of({ ...CUENTA, ciudad: 'Bogotá' }),
    );
    await abrir();

    const estado = raiz.querySelector('app-estado-vacio');
    expect(estado).not.toBeNull();
    estado?.querySelector('button')?.click();
    await fixture.whenStable();

    expect(obtenerPerfil).toHaveBeenCalledTimes(2);
    expect(raiz.querySelector('app-estado-vacio')).toBeNull();
    expect(raiz.querySelector('.banda-cifras dd')?.textContent).toBe('Bogotá');
  });

  it('asocia el error con el campo inválido sin guardar', async () => {
    obtenerPerfil.mockReturnValue(of(CUENTA));
    await abrir();

    const nombre = raiz.querySelector<HTMLInputElement>('#perfil-nombre')!;
    nombre.value = 'An';
    nombre.dispatchEvent(new Event('input'));
    raiz.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();

    expect(actualizarPerfil).not.toHaveBeenCalled();
    expect(nombre.getAttribute('aria-invalid')).toBe('true');
    expect(nombre.getAttribute('aria-describedby')).toBe('perfil-nombre-error');
    expect(raiz.querySelector('#perfil-nombre-error')?.textContent).toContain('al menos 3 letras');
  });
});
