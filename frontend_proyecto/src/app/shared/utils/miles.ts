// GUÍA: punto de miles en los campos de dinero (1.000.000). Lo usan movimientos, metas e inversiones.
//
// Por qué el campo es de texto y no type="number": un input number no deja mostrar
// los puntos. Entonces el campo guarda TEXTO ("1.850.000") y al guardar se pasa a
// número con aNumero() (1850000), que es lo que viaja al MID.

/** Deja solo los dígitos: "1.850.000" → 1850000. Vacío → 0. */
export function aNumero(texto: string): number {
  const digitos = texto.replace(/\D/g, '');
  return digitos ? Number(digitos) : 0;
}

/** 1850000 → "1.850.000" (sin símbolo; el "$" va fuera del campo). 0 → "". */
export function conMiles(valor: number): string {
  return valor > 0 ? valor.toLocaleString('es-CO', { maximumFractionDigits: 0 }) : '';
}

/**
 * Para el (input) de un campo de dinero: reescribe lo que se tecleó con puntos
 * de miles y devuelve ese texto para guardarlo en la variable del componente.
 * Ejemplo en el HTML: (input)="monto = escribirConMiles($event)"
 */
export function escribirConMiles(evento: Event): string {
  const campo = evento.target as HTMLInputElement;
  campo.value = conMiles(aNumero(campo.value));
  return campo.value;
}
