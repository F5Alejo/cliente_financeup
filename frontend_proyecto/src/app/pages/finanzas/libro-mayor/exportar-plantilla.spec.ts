// GUÍA: PRUEBAS de exportar-plantilla.ts (agrupar, periodo y llenar la plantilla).
import * as XLSX from 'xlsx';
import { Movimiento } from '../../../services/finanzas';
import { FILAS_POR_COLUMNA, agruparParaPlantilla, llenarPlantilla, periodoDe } from './exportar-plantilla';

function movimiento(concepto: string, valor: number, fecha = '2026-12-01'): Movimiento {
  return { id: 0, concepto, valor, fecha, tipo: 'gasto', categoria: 'Otros' };
}

/** Una plantilla mínima en memoria: solo la hoja de control (celdas vacías con estilo) y el libro. */
function plantillaFalsa(): ArrayBuffer {
  let celdas = '<c r="E3" s="3" t="s"><v>2</v></c>';
  for (let fila = 8; fila <= 47; fila++) {
    for (const columna of ['D', 'E', 'H', 'I', 'L', 'M']) celdas += `<c r="${columna}${fila}" s="6"/>`;
  }
  const zip = XLSX.CFB.utils.cfb_new();
  XLSX.CFB.utils.cfb_add(zip, '/xl/worksheets/sheet1.xml', new TextEncoder().encode(`<worksheet><sheetData><row r="8">${celdas}</row></sheetData></worksheet>`));
  XLSX.CFB.utils.cfb_add(zip, '/xl/workbook.xml', new TextEncoder().encode('<workbook><calcPr calcId="191029"/></workbook>'));
  return new Uint8Array(XLSX.CFB.write(zip, { fileType: 'zip', type: 'array' })).buffer;
}

/** Lee un archivo de adentro del Excel generado. */
function leerDelZip(bytes: Uint8Array, ruta: string): string {
  const zip = XLSX.CFB.read(bytes, { type: 'array' });
  const posicion = zip.FullPaths.findIndex((p: string) => p.endsWith('/' + ruta));
  return new TextDecoder().decode(new Uint8Array(zip.FileIndex[posicion].content));
}

describe('exportar-plantilla', () => {
  it('suma los conceptos repetidos en una sola fila', () => {
    const filas = agruparParaPlantilla([movimiento('Café', 5000), movimiento(' café ', 3000), movimiento('Bus', 2500)]);
    expect(filas).toEqual([{ concepto: 'Café', valor: 8000 }, { concepto: 'Bus', valor: 2500 }]);
  });

  it('con más de 40 conceptos deja 39 y junta el resto en "Otros", sin perder plata', () => {
    const movimientos = Array.from({ length: 45 }, (_, i) => movimiento(`Gasto ${i + 1}`, 1000 * (i + 1)));
    const filas = agruparParaPlantilla(movimientos);

    expect(filas.length).toBe(FILAS_POR_COLUMNA);
    expect(filas[0]).toEqual({ concepto: 'Gasto 45', valor: 45_000 }); // los más grandes primero
    expect(filas[39].concepto).toBe('Otros (6 movimientos)');
    const suma = (lista: { valor: number }[]) => lista.reduce((s, f) => s + f.valor, 0);
    expect(suma(filas)).toBe(suma(movimientos)); // el total cuadra
  });

  it('arma el texto del periodo', () => {
    expect(periodoDe([movimiento('A', 1, '2026-12-03'), movimiento('B', 1, '2026-12-20')])).toBe('Diciembre 2026');
    expect(periodoDe([movimiento('A', 1, '2026-12-03'), movimiento('B', 1, '2026-11-20')])).toBe('Noviembre 2026 a Diciembre 2026');
    expect(periodoDe([], new Date(2026, 0, 15))).toBe('Enero 2026');
  });

  it('escribe los datos en la plantilla, conserva el estilo y pide recalcular', () => {
    const archivo = llenarPlantilla(
      plantillaFalsa(),
      { ingresos: [{ concepto: 'Sueldo & bonos', valor: 2_000_000 }], gastosFijos: [], gastosHormiga: [{ concepto: 'Pago $50', valor: 50 }] },
      'Diciembre 2026',
    );
    const hoja = leerDelZip(archivo, 'xl/worksheets/sheet1.xml');

    expect(hoja).toContain('<c r="D8" s="6" t="inlineStr"><is><t>Sueldo &amp; bonos</t></is></c>');
    expect(hoja).toContain('<c r="E8" s="6"><v>2000000</v></c>');
    expect(hoja).toContain('<c r="L8" s="6" t="inlineStr"><is><t>Pago $50</t></is></c>');
    expect(hoja).toContain('<c r="D9" s="6"/>'); // fila sin datos: vacía
    expect(hoja).toContain('<c r="E3" s="3" t="inlineStr"><is><t>Diciembre 2026</t></is></c>');
    expect(leerDelZip(archivo, 'xl/workbook.xml')).toContain('fullCalcOnLoad="1"');
  });
});
