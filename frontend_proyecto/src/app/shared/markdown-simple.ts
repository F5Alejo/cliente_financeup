/**
 * Convierte un Markdown mínimo en HTML seguro para [innerHTML].
 * Primero escapa todo el HTML; solo después agrega las etiquetas que él mismo genera.
 * Soporta: # y ## (títulos), listas con "- ", **negrita**, *cursiva* y enlaces http(s).
 */
function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function enLinea(textoEscapado: string): string {
  const enlaces: string[] = [];
  // Los enlaces se guardan aparte para que negrita/cursiva no toquen la URL.
  let html = textoEscapado.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, etiqueta: string, url: string) => {
    if (!/^https?:\/\//i.test(url)) return etiqueta;
    enlaces.push(`<a href="${url}" target="_blank" rel="noopener noreferrer">${etiqueta}</a>`);
    return `\u0000${enlaces.length - 1}\u0000`;
  });
  html = html
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return html.replace(/\u0000(\d+)\u0000/g, (_, i: string) => enlaces[Number(i)]);
}

export function markdownASeguro(texto: string | null | undefined): string {
  const lineas = escapar((texto ?? '').replace(/\r\n?/g, '\n')).split('\n');
  const salida: string[] = [];
  let parrafo: string[] = [];
  let items: string[] = [];

  const cerrarParrafo = () => {
    if (parrafo.length) salida.push(`<p>${enLinea(parrafo.join(' '))}</p>`);
    parrafo = [];
  };
  const cerrarLista = () => {
    if (items.length) salida.push(`<ul>${items.map((i) => `<li>${enLinea(i)}</li>`).join('')}</ul>`);
    items = [];
  };

  for (const cruda of lineas) {
    const linea = cruda.trim();
    const titulo = /^(#{1,2})\s+(.+)$/.exec(linea);
    const item = /^[-*]\s+(.+)$/.exec(linea);
    if (!linea) {
      cerrarParrafo();
      cerrarLista();
    } else if (titulo) {
      cerrarParrafo();
      cerrarLista();
      const nivel = titulo[1].length === 1 ? 'h3' : 'h4';
      salida.push(`<${nivel}>${enLinea(titulo[2])}</${nivel}>`);
    } else if (item) {
      cerrarParrafo();
      items.push(item[1]);
    } else {
      cerrarLista();
      parrafo.push(linea);
    }
  }
  cerrarParrafo();
  cerrarLista();
  return salida.join('');
}
