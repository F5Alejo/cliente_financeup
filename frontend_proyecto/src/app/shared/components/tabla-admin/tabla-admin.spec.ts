import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CeldaTablaDirective, ColumnaTabla, FiltroTabla, TablaAdminComponent } from './tabla-admin';

interface Registro {
  id: number;
  nombre: string;
  saldo: number;
  activo: boolean;
}

@Component({
  imports: [TablaAdminComponent, CeldaTablaDirective],
  template: `
    <app-tabla-admin #tabla idTabla="registros" titulo="Registros"
      [datos]="datos()" [columnas]="columnas" [identificar]="identificar"
      [buscar]="buscar" [filtros]="filtros" [mostrarConteos]="true"
      [cargando]="cargando()" [filtroExterno]="filtroExterno()" (limpiarExternos)="filtroExterno.set(null)">
      <ng-template [appCeldaTabla]="tabla" columna="nombre" let-fila>
        <strong>{{ fila.nombre }}</strong>
      </ng-template>
    </app-tabla-admin>
  `,
})
class TablaDePrueba {
  datos = signal<Registro[]>([
    { id: 1, nombre: 'Zoe', saldo: 20, activo: true },
    { id: 2, nombre: 'Álvaro', saldo: 100, activo: false },
    { id: 3, nombre: 'Beatriz', saldo: 3, activo: true },
  ]);
  cargando = signal(false);
  filtroExterno = signal<((fila: Registro) => boolean) | null>(null);
  identificar = (fila: Registro) => fila.id;
  buscar = (fila: Registro) => fila.nombre;
  columnas: ColumnaTabla<Registro>[] = [
    { clave: 'nombre', titulo: 'Nombre', ordenable: true, valor: (fila) => fila.nombre },
    { clave: 'saldo', titulo: 'Saldo', ordenable: true, derecha: true, valor: (fila) => fila.saldo },
  ];
  filtros: FiltroTabla<Registro>[] = [
    { etiqueta: 'Todos' },
    { etiqueta: 'Activos', coincide: (fila) => fila.activo },
  ];
}

describe('TablaAdminComponent', () => {
  let fixture: ComponentFixture<TablaDePrueba>;
  let dom: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(TablaDePrueba);
    dom = fixture.nativeElement;
    fixture.detectChanges();
  });

  function nombres(): string[] {
    return Array.from(dom.querySelectorAll('tbody strong'), (celda) => celda.textContent.trim());
  }

  function buscar(texto: string): void {
    const campo = dom.querySelector<HTMLInputElement>('input[type="search"]')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('ordena al pulsar el encabezado e invierte el orden en el segundo clic', () => {
    const [nombre, saldo] = Array.from(dom.querySelectorAll('thead th'));
    const ordenar = nombre.querySelector('button')!;
    expect(nombre.getAttribute('aria-sort')).toBe('none');
    ordenar.click();
    fixture.detectChanges();
    expect(nombre.getAttribute('aria-sort')).toBe('ascending');
    expect(nombres()).toEqual(['Álvaro', 'Beatriz', 'Zoe']);
    ordenar.click();
    fixture.detectChanges();
    expect(nombre.getAttribute('aria-sort')).toBe('descending');
    expect(nombres()).toEqual(['Zoe', 'Beatriz', 'Álvaro']);

    saldo.querySelector('button')!.click();
    fixture.detectChanges();
    expect(nombre.getAttribute('aria-sort')).toBe('none');
    expect(nombres()).toEqual(['Beatriz', 'Zoe', 'Álvaro']);
    expect(fixture.componentInstance.datos().map((fila) => fila.nombre)).toEqual(['Zoe', 'Álvaro', 'Beatriz']);
  });

  it('combina búsqueda sin tildes y chips con conteos y aria-pressed', () => {
    buscar(' alvaro ');
    expect(nombres()).toEqual(['Álvaro']);
    const activos = dom.querySelectorAll<HTMLButtonElement>('[aria-pressed]')[1];
    expect(activos.textContent).toContain('0');
    activos.click();
    fixture.detectChanges();
    expect(activos.getAttribute('aria-pressed')).toBe('true');
    expect(nombres()).toEqual([]);
  });

  it('pagina ocho filas y vuelve al inicio cuando cambia un filtro externo', () => {
    fixture.componentInstance.datos.set(Array.from({ length: 10 }, (_, indice) => ({
      id: indice, nombre: `Registro ${indice + 1}`, saldo: 0, activo: true,
    })));
    fixture.detectChanges();
    expect(nombres()).toHaveLength(8);
    expect(dom.textContent).toContain('1–8 de 10');
    dom.querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.click();
    fixture.detectChanges();
    expect(nombres()).toEqual(['Registro 9', 'Registro 10']);
    expect(dom.textContent).toContain('9–10 de 10');

    fixture.componentInstance.filtroExterno.set((fila) => fila.id !== 0);
    fixture.detectChanges();
    expect(nombres()).toHaveLength(8);
    expect(dom.textContent).toContain('1–8 de 9');
  });

  it('muestra el término sin resultados y restablece todos los filtros al limpiar', () => {
    fixture.componentInstance.filtroExterno.set(() => false);
    buscar('Olivia');
    expect(dom.textContent).toContain('Ningún resultado para «Olivia»');
    dom.querySelector<HTMLButtonElement>('app-estado-vacio button')!.click();
    fixture.detectChanges();
    expect(dom.querySelector('app-estado-vacio')).toBeNull();
    expect(fixture.componentInstance.filtroExterno()).toBeNull();
    expect(nombres()).toHaveLength(3);
    expect(dom.ownerDocument.activeElement).toBe(dom.querySelector('input[type="search"]'));
  });

  it('anuncia la primera carga y conserva las filas durante una recarga', () => {
    const datos = fixture.componentInstance;
    datos.cargando.set(true);
    fixture.detectChanges();
    expect(nombres()).toHaveLength(3);
    expect(dom.querySelector('app-esqueleto')).toBeNull();

    datos.datos.set([]);
    fixture.detectChanges();
    expect(dom.querySelector('[role="status"]')?.textContent).toBe('Cargando…');
    expect(dom.querySelector('[aria-busy="true"] app-esqueleto')).toBeTruthy();

    datos.cargando.set(false);
    fixture.detectChanges();
    expect(dom.querySelector('app-estado-vacio')?.textContent).toContain('Aún no hay registros.');
  });
});
