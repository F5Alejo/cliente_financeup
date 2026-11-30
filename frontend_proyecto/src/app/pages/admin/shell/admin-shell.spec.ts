import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../services/auth';
import { AdminShellComponent } from './admin-shell';

describe('AdminShellComponent', () => {
  it('conserva el nombre de los enlaces con el menú contraído y permite saltar al contenido', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { puede: () => false, obtenerUsuario: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(AdminShellComponent);
    fixture.componentInstance.colapsado.set(true);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('.nav-item')?.getAttribute('aria-label')).toBe('Dashboard');
    expect(raiz.querySelector('.menu-movil')?.getAttribute('aria-controls')).toBe('menu-admin');
    raiz.querySelector<HTMLAnchorElement>('.saltar')!.click();
    expect(document.activeElement).toBe(raiz.querySelector('main'));
  });
});
