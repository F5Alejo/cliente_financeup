import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../services/auth';
import { AceptarPoliticaComponent } from './aceptar-politica';

describe('AceptarPoliticaComponent', () => {
  it('bloquea el envío mientras se guarda la aceptación', async () => {
    const respuesta = new Subject<never>();
    const aceptarPolitica = vi.fn(() => respuesta);
    TestBed.configureTestingModule({
      imports: [AceptarPoliticaComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { obtenerNombre: () => 'Prueba', aceptarPolitica } },
      ],
    });

    const fixture = TestBed.createComponent(AceptarPoliticaComponent);
    const componente = fixture.componentInstance;
    componente.acepta = true;
    componente.aceptar();
    componente.aceptar();
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const boton = raiz.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(aceptarPolitica).toHaveBeenCalledTimes(1);
    expect(boton?.disabled).toBe(true);
    expect(boton?.getAttribute('aria-busy')).toBe('true');
  });
});
