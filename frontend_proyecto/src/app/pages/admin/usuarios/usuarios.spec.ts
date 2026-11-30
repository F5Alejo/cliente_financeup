import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../services/auth';
import { RolesService } from '../../../services/roles';
import { UsuarioLista, UsuariosService } from '../../../services/usuarios';
import { AdminUsuariosComponent } from './usuarios';

const USUARIOS: UsuarioLista[] = [
  { nombre: 'Ana', email: 'ana@financeup.test', rol: 'user', nombreRol: 'Usuario', estado: 'activo', ultimoAcceso: null },
  { nombre: 'Luis', email: 'luis@financeup.test', rol: 'user', nombreRol: 'Asesor', estado: 'bloqueado', ultimoAcceso: '2026-11-20' },
];

describe('AdminUsuariosComponent', () => {
  it('combina rol, actividad y estado, y restaura los controles desde el estado vacío', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { puede: () => false, obtenerUsuario: () => null } },
        { provide: RolesService, useValue: { roles: signal([]) } },
        { provide: UsuariosService, useValue: { listar: () => USUARIOS, cargando: signal(false), error: signal('') } },
      ],
    });
    const fixture = TestBed.createComponent(AdminUsuariosComponent);
    const componente = fixture.componentInstance;
    const dom: HTMLElement = fixture.nativeElement;
    componente.filtroRol.set('Asesor');
    componente.filtroActividad.set('nunca');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(dom.textContent).toContain('Ningún resultado para los filtros aplicados.');
    dom.querySelector<HTMLButtonElement>('app-estado-vacio button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(componente.filtroRol()).toBe('');
    expect(componente.filtroActividad()).toBe('');
    const bloqueados = Array.from(dom.querySelectorAll<HTMLButtonElement>('[aria-pressed]'))
      .find((boton) => boton.textContent.includes('Bloqueados'))!;
    bloqueados.click();
    fixture.detectChanges();
    expect(dom.querySelector('tbody')?.textContent).toContain('Luis');
    expect(dom.querySelector('tbody')?.textContent).not.toContain('Ana');
  });
});
