import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { vi } from 'vitest';
import { HeaderComponent } from './header';

describe('Header', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }])],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('identifica el enlace activo como página actual', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/home');
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const enlaces = raiz.querySelectorAll('.nav-link[aria-current="page"]');
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0].classList.contains('active')).toBe(true);
    // Las letras que cambian llevan aria-hidden: el nombre lo da el texto oculto.
    expect(enlaces[0].querySelector('.visualmente-oculto')?.textContent).toBe('Inicio');
  });

  it('oculta el botón y desactiva el atajo en las rutas de Admin', async () => {
    vi.spyOn(component.authService, 'estaAutenticado').mockReturnValue(true);
    const router = TestBed.inject(Router);
    const raiz: HTMLElement = fixture.nativeElement;

    await router.navigateByUrl('/educacion');
    await fixture.whenStable();
    expect(raiz.querySelector('.boton-paleta')).not.toBeNull();

    await router.navigateByUrl('/admin/finanzas?filtro=actual');
    await fixture.whenStable();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    await fixture.whenStable();

    expect(raiz.querySelector('.boton-paleta')).toBeNull();
    expect(raiz.querySelector('app-paleta-comandos')).toBeNull();
  });
});
