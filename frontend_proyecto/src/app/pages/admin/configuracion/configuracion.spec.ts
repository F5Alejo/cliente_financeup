import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminConfiguracionComponent } from './configuracion';

describe('AdminConfiguracionComponent', () => {
  it('ofrece la confirmación de sesiones desde la sección Seguridad', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AdminConfiguracionComponent);
    const http = TestBed.inject(HttpTestingController);
    for (const peticion of http.match((req) => req.method === 'GET')) peticion.flush([]);
    const raiz: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    Array.from(raiz.querySelectorAll<HTMLButtonElement>('.config-item'))
      .find((boton) => boton.textContent.trim() === 'Seguridad')!.click();
    await fixture.whenStable();
    expect(raiz.querySelector('label[for="pw-actual"]')?.textContent).toBe('Contraseña actual');
    raiz.querySelector<HTMLButtonElement>('button.btn-danger')!.click();
    await fixture.whenStable();
    expect(raiz.querySelector('[role="alertdialog"] h2')?.textContent).toBe('Cerrar todas las sesiones');
    http.verify();
  });
});
