import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { FinanzasMenuComponent } from './finanzas-menu';

describe('FinanzasMenu', () => {
  it('mantiene las rutas y marca la sección actual', async () => {
    TestBed.configureTestingModule({
      imports: [FinanzasMenuComponent],
      providers: [provideRouter([{ path: '**', children: [] }])],
    });

    const fixture = TestBed.createComponent(FinanzasMenuComponent);
    await TestBed.inject(Router).navigateByUrl('/metas');
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const enlaces = Array.from(raiz.querySelectorAll('nav a'));
    expect(enlaces.map((enlace) => [enlace.textContent?.trim(), enlace.getAttribute('href')])).toEqual([
      ['Panel', '/finanzas'],
      ['Libro mayor', '/libro-mayor'],
      ['Metas', '/metas'],
      ['Inversiones', '/inversiones'],
    ]);
    expect(raiz.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(enlaces[2].getAttribute('aria-current')).toBe('page');
  });
});
