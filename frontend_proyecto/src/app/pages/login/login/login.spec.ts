import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { LoginComponent} from './login';
import { API_URL } from '../../../services/api';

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

// Cuando se viene del registro, la cuenta todavía no existe: el código se confirma
// en /registro/... (ahí el MID crea la cuenta), no en /login/...
describe('Login: código que viene del registro', () => {
  let component: LoginComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    history.replaceState(
      { confirmar: { email: 'ana@correo.com', mensaje: 'Te enviamos un codigo', tokenVerificacion: 'token-registro' } },
      '',
    );

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    history.replaceState(null, '');
  });

  it('abre directo el paso del código', () => {
    expect(component.stage()).toBe('verificacion');
    expect(component.email).toBe('ana@correo.com');
  });

  it('verifica el código en /registro/verificar', () => {
    component.codigo = '123456';
    component.verificarCodigo();

    const peticion = http.expectOne(`${API_URL}/registro/verificar`);
    expect(peticion.request.body).toEqual({ token_verificacion: 'token-registro', codigo: '123456' });
  });

  it('reenvía el código en /registro/reenviar', () => {
    component.reenviarCodigo();

    http.expectOne(`${API_URL}/registro/reenviar`);
  });
});
