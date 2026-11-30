import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LoginComponent} from './login';

describe('Login', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('bloquea el botón mientras espera la respuesta del MID', async () => {
    component.cargando.set(true);
    component.login();
    await fixture.whenStable();
    const raiz: HTMLElement = fixture.nativeElement;
    const boton = raiz.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(boton?.getAttribute('aria-busy')).toBe('true');
    expect(boton?.disabled).toBe(true);
  });
});
