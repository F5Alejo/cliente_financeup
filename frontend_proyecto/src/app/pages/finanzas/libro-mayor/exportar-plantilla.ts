// GUÍA: exportar el Libro mayor CON el diseño de la plantilla (Panel, gráficas y tabla dinámica).
//
// Idea: un .xlsx es en realidad un archivo ZIP con varios XML adentro (uno por hoja,
// uno por gráfica, etc.). En vez de armar un Excel desde cero (que saldría sin
// colores ni gráficas), abrimos la plantilla de public/, escribimos los movimientos
// en las celdas de la hoja "Control de tus finanzas" y la volvemos a empacar.
// Las gráficas, el Panel y la tabla dinámica leen esas celdas, así que al abrir el
// archivo Excel los recalcula solo. Para abrir y volver a armar el ZIP se usa
// XLSX.CFB, que ya viene dentro de la librería xlsx (no hay que instalar nada).
import * as XLSX from 'xlsx';
import { Movimiento } from '../../../services/finanzas';

/** La plantilla tiene 40 filas por columna: de la 8 a la 47 (la 48 es el TOTAL). */
export const FILAS_POR_COLUMNA = 40;
const PRIMERA_FILA = 8;

/** Archivos dentro del ZIP que se modifican. */
const HOJA_CONTROL = 'xl/worksheets/sheet1.xml'; // "Control de tus finanzas"
const LIBRO = 'xl/workbook.xml';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Una fila de la plantilla: concepto y valor. */
export interface FilaPlantilla {
  concepto: string;
  valor: number;
}

/** Las 3 columnas de la hoja de control. */
export interface ColumnasPlantilla {
  ingresos: FilaPlantilla[];
  gastosFijos: FilaPlantilla[];
  gastosHormiga: FilaPlantilla[];
}

/**
 * Prepara una lista de movimientos para que quepa en las 40 filas de una columna.
 * 1. Suma los conceptos repetidos: 10 movimientos "Café" = una fila "Café".
 * 2. Si aun así son más de 40, deja los 39 más grandes y junta el resto en
 *    "Otros (N movimientos)". Así el TOTAL de la columna siempre cuadra.
 */
export function agruparParaPlantilla(movimientos: Movimiento[]): FilaPlantilla[] {
  // 1. Sumar los conceptos repetidos (sin importar mayúsculas ni espacios de más)
  const porConcepto = new Map<string, { concepto: string; valor: number; cantidad: number }>();
  for (const m of movimientos) {
    const clave = m.concepto.trim().toLowerCase();
    const fila = porConcepto.get(clave);
    if (fila) {
      fila.valor += m.valor;
      fila.cantidad++;
    } else {
      porConcepto.set(clave, { concepto: m.concepto.trim(), valor: m.valor, cantidad: 1 });
    }
  }

  const filas = [...porConcepto.values()];
  if (filas.length <= FILAS_POR_COLUMNA) {
    return filas.map(({ concepto, valor }) => ({ concepto, valor }));
  }

  // 2. No caben: los 39 más grandes y una fila "Otros" con la suma del resto
  filas.sort((a, b) => b.valor - a.valor);
  const visibles = filas.slice(0, FILAS_POR_COLUMNA - 1);
  const resto = filas.slice(FILAS_POR_COLUMNA - 1);
  const movimientosResto = resto.reduce((suma, f) => suma + f.cantidad, 0);

  return [
    ...visibles.map(({ concepto, valor }) => ({ concepto, valor })),
    { concepto: `Otros (${movimientosResto} movimientos)`, valor: resto.reduce((suma, f) => suma + f.valor, 0) },
  ];
}

/** Texto para la celda "Mes:" según las fechas exportadas: "Diciembre 2026" o "Noviembre 2026 a Diciembre 2026". */
export function periodoDe(movimientos: Movimiento[], hoy = new Date()): string {
  const nombreMes = (fecha: string) => `${MESES[Number(fecha.slice(5, 7)) - 1]} ${fecha.slice(0, 4)}`;

  if (movimientos.length === 0) {
    return `${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`;
  }

  // Las fechas son "AAAA-MM-DD": ordenadas como texto quedan en orden de fecha
  const fechas = movimientos.map((m) => m.fecha).sort();
  const desde = nombreMes(fechas[0]);
  const hasta = nombreMes(fechas[fechas.length - 1]);
  return desde === hasta ? desde : `${desde} a ${hasta}`;
}

/**
 * Llena la plantilla con las 3 columnas y devuelve los bytes del Excel nuevo.
 * @param plantilla los bytes de public/plantilla-control-finanzas.xlsx
 */
export function llenarPlantilla(plantilla: ArrayBuffer, columnas: ColumnasPlantilla, periodo: string): Uint8Array {
  // 1. Abrir el ZIP
  const zip = XLSX.CFB.read(new Uint8Array(plantilla), { type: 'array' });
  const posicion = (ruta: string) => zip.FullPaths.findIndex((p: string) => p.endsWith('/' + ruta));
  const leer = (ruta: string) => new TextDecoder().decode(new Uint8Array(zip.FileIndex[posicion(ruta)].content));
  const guardar = (ruta: string, xml: string) => (zip.FileIndex[posicion(ruta)].content = new TextEncoder().encode(xml));

  // 2. Escribir las 3 columnas: las filas que sobran se dejan vacías (así se borran los ejemplos)
  let hoja = leer(HOJA_CONTROL);
  const lista: [string, string, FilaPlantilla[]][] = [
    ['D', 'E', columnas.ingresos],
    ['H', 'I', columnas.gastosFijos],
    ['L', 'M', columnas.gastosHormiga],
  ];
  for (const [colConcepto, colValor, filas] of lista) {
    for (let i = 0; i < FILAS_POR_COLUMNA; i++) {
      const fila = filas[i];
      hoja = escribirCelda(hoja, `${colConcepto}${PRIMERA_FILA + i}`, fila ? fila.concepto : null);
      hoja = escribirCelda(hoja, `${colValor}${PRIMERA_FILA + i}`, fila ? fila.valor : null);
    }
  }
  hoja = escribirCelda(hoja, 'E3', periodo);
  guardar(HOJA_CONTROL, hoja);

  // 3. Pedirle a Excel que recalcule todas las fórmulas al abrir (los totales,
  //    el Panel y la hoja Datos todavía tienen guardados los valores de ejemplo).
  //    La tabla dinámica ya viene con "actualizar al abrir" desde la plantilla.
  guardar(LIBRO, leer(LIBRO).replace(/<calcPr([^>]*?)\s*\/>/, '<calcPr$1 fullCalcOnLoad="1"/>'));

  // 4. Volver a empacar el ZIP. "Sh33tJ5" es una entrada interna que agrega la
  //    librería al leer; se quita para que no quede dentro del archivo.
  XLSX.CFB.utils.cfb_del(zip, '/Sh33tJ5');
  return new Uint8Array(XLSX.CFB.write(zip, { fileType: 'zip', type: 'array', compression: true }));
}

/**
 * Cambia el contenido de una celda en el XML de la hoja, conservando su estilo
 * (el atributo s="..." es el color amarillo, el formato de pesos, etc.).
 *   texto  → <c r="D8" s="6" t="inlineStr"><is><t>Arriendo</t></is></c>
 *   número → <c r="E8" s="7"><v>950000</v></c>
 *   null   → <c r="D8" s="6"/>   (celda vacía)
 */
function escribirCelda(xml: string, referencia: string, valor: string | number | null): string {
  // La celda puede venir vacía (<c .../>) o con contenido (<c ...>...</c>).
  // Las comillas de r="D8" evitan confundir D8 con D80.
  const patron = new RegExp(`<c r="${referencia}"([^>]*?)(/>|>.*?</c>)`);
  const encontrada = xml.match(patron);
  if (!encontrada) {
    throw new Error(`La plantilla no tiene la celda ${referencia}`);
  }

  // Atributos que se conservan: el estilo. El tipo (t="...") se pone de nuevo.
  const atributos = encontrada[1].replace(/\s*t="[^"]*"/, '');

  let celda: string;
  if (valor === null) {
    celda = `<c r="${referencia}"${atributos}/>`;
  } else if (typeof valor === 'number') {
    celda = `<c r="${referencia}"${atributos}><v>${valor}</v></c>`;
  } else {
    celda = `<c r="${referencia}"${atributos} t="inlineStr"><is><t>${escaparXml(valor)}</t></is></c>`;
  }
  // Se pasa una función y no el texto: si el concepto trae "$" (ej. "Pago $50"),
  // replace lo tomaría como un comando especial ($1, $&...).
  return xml.replace(patron, () => celda);
}

/** En XML, &, < y > tienen significado especial: se cambian por su código. */
function escaparXml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
