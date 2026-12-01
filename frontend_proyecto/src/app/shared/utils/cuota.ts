/** Tasa mensual equivalente a una tasa efectiva anual en porcentaje: (1 + EA)^(1/12) - 1. */
export function tasaMensual(tasaEA: number): number {
  return Math.pow(1 + tasaEA / 100, 1 / 12) - 1;
}

/**
 * Cuota fija mensual: monto * i / (1 - (1 + i)^-meses), redondeada a pesos.
 * Sin monto o sin plazo no hay cuota (0); con tasa desconocida no se puede calcular (null).
 */
export function calcularCuota(monto: number, meses: number, tasaEA: number | null): number | null {
  if (meses === 0 || monto === 0) return 0;
  if (tasaEA === null) return null;
  if (tasaEA === 0) return Math.round(monto / meses);

  const i = tasaMensual(tasaEA);
  return Math.round((monto * i) / (1 - Math.pow(1 + i, -meses)));
}
