import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BotonComponent } from './boton';

describe('BotonComponent', () => {
  it('reserva el indicador, anuncia la operación y bloquea el clic hasta que termina', async () => {
    const fixture = TestBed.createComponent(BotonComponent);
    const accion = vi.fn();
    fixture.componentInstance.accion.subscribe(accion);
    fixture.componentRef.setInput('cargando', false);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const boton = raiz.querySelector('button')!;
    const indicador = boton.querySelector('.boton-indicador')!;
    expect(indicador.getAttribute('aria-hidden')).toBe('true');
    expect(indicador.classList.contains('boton-indicador--activo')).toBe(false);

    fixture.componentRef.setInput('cargando', true);
    await fixture.whenStable();
    expect(boton.disabled).toBe(true);
    expect(boton.getAttribute('aria-busy')).toBe('true');
    expect(boton.querySelector('.boton-indicador--activo')).toBe(indicador);
    boton.dispatchEvent(new MouseEvent('click'));
    expect(accion).not.toHaveBeenCalled();

    fixture.componentRef.setInput('cargando', false);
    await fixture.whenStable();
    expect(boton.disabled).toBe(false);
    expect(boton.hasAttribute('aria-busy')).toBe(false);
    boton.click();
    expect(accion).toHaveBeenCalledTimes(1);
  });
});
