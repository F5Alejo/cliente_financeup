import { markdownASeguro } from './markdown-simple';

describe('markdownASeguro', () => {
  it('escapa el HTML y no deja pasar scripts', () => {
    const html = markdownASeguro('<script>alert(1)</script>');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;script&gt;');
  });

  it('rechaza enlaces javascript: y deja solo el texto', () => {
    const html = markdownASeguro('[clic](javascript:alert(1))');
    expect(html).not.toContain('href');
    expect(html).not.toContain('<a');
    expect(html).toContain('clic');
  });

  it('acepta enlaces http y https con rel seguro', () => {
    const html = markdownASeguro('[banco](https://example.com/a?b=1)');
    expect(html).toContain('<a href="https://example.com/a?b=1"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
  });

  it('no deja romper el atributo href con comillas', () => {
    const html = markdownASeguro('[x](https://a.com/"onmouseover="alert(1))');
    expect(html).not.toContain('onmouseover="');
  });

  it('convierte títulos, negrita y cursiva', () => {
    const html = markdownASeguro('# Uno\n## Dos\n\nTexto **fuerte** y *suave*');
    expect(html).toContain('<h3>Uno</h3>');
    expect(html).toContain('<h4>Dos</h4>');
    expect(html).toContain('<strong>fuerte</strong>');
    expect(html).toContain('<em>suave</em>');
  });

  it('convierte listas con guion en ul/li', () => {
    const html = markdownASeguro('- a\n- b\n\nfin');
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>');
    expect(html).toContain('<p>fin</p>');
  });

  it('texto vacío da cadena vacía', () => {
    expect(markdownASeguro('')).toBe('');
    expect(markdownASeguro('   ')).toBe('');
  });
});
