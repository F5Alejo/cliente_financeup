import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { PaletaComandosComponent } from './paleta-comandos';

describe('PaletaComandosComponent', () => {
  let fixture: ComponentFixture<PaletaComandosComponent>;
  let campo: HTMLInputElement;
  let raiz: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [PaletaComandosComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(PaletaComandosComponent);
    await fixture.whenStable();
    raiz = fixture.nativeElement;
    campo = raiz.querySelector('input')!;
  });

  it('enfoca el campo, recorre las opciones y navega con Enter', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const cerrar = vi.fn();
    fixture.componentInstance.cerrar.subscribe(cerrar);

    expect(document.activeElement).toBe(campo);
    expect(raiz.querySelectorAll('[role="option"]')).toHaveLength(7);
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowDown']) {
      campo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }
    await fixture.whenStable();
    expect(campo.getAttribute('aria-activedescendant')).toBe('comando-1');
    expect(raiz.querySelector('[aria-selected="true"]')?.textContent).toContain('Nueva meta');

    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(cerrar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith('/metas');
  });

  it('busca sin tildes y avisa cuando no hay acciones', async () => {
    campo.value = 'inversion';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(raiz.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(raiz.querySelector('[role="option"]')?.textContent).toContain('Nueva inversión');

    campo.value = 'sin coincidencias';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(campo.getAttribute('aria-expanded')).toBe('false');
    expect(raiz.querySelector('[role="status"]')?.textContent).toContain('No encontramos acciones');
  });

  it('delega Escape al diálogo', () => {
    const cerrar = vi.fn();
    fixture.componentInstance.cerrar.subscribe(cerrar);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(cerrar).toHaveBeenCalledOnce();
  });
});
