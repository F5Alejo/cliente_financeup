import { TestBed } from '@angular/core/testing';

import { MarcaAliadoComponent } from './marca-aliado';

describe('MarcaAliadoComponent', () => {
  function crear(urlLogo: string) {
    const fixture = TestBed.createComponent(MarcaAliadoComponent);
    fixture.componentRef.setInput('oferta', { aliado: 'Fintech Luz', urlLogo, logoText: 'FL', logoBg: 'rgb(10, 20, 30)' });
    fixture.detectChanges();
    return fixture;
  }

  it('muestra el logo con su texto alternativo cuando el aliado tiene uno', () => {
    const fixture = crear('assets/img/aliados/luz.svg');
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img');
    expect(img?.getAttribute('alt')).toBe('Logo de Fintech Luz');
    expect(img?.getAttribute('src')).toBe('assets/img/aliados/luz.svg');
  });

  it('sin logo, o si el logo no carga, muestra las siglas sobre el color del aliado', () => {
    const sinLogo = crear('');
    expect(sinLogo.nativeElement.querySelector('img')).toBeNull();
    expect(sinLogo.nativeElement.textContent.trim()).toBe('FL');
    expect(sinLogo.nativeElement.style.background).toContain('rgb(10, 20, 30)');

    const roto = crear('assets/no-existe.svg');
    roto.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    roto.detectChanges();
    expect(roto.nativeElement.querySelector('img')).toBeNull();
    expect(roto.nativeElement.textContent.trim()).toBe('FL');
  });
});
