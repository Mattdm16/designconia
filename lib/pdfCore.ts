/**
 * DesignConia — primitivas compartidas de generación PDF-1.4 sin dependencias.
 */

const SUSTITUCIONES_WINANSI: Record<string, string> = {
  "—": "-",
  "–": "-",
  "•": "-",
  "·": "-",
  "…": "...",
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
  "→": "->",
  "←": "<-",
  "≤": "<=",
  "≥": ">=",
  "≠": "!=",
  "×": "x",
  "\t": "    ",
  "\u00a0": " "
};

/** Deja el texto en Latin-1 imprimible compatible con WinAnsiEncoding. */
export function aWinAnsi(texto: string): string {
  let salida = "";
  for (const ch of texto.normalize("NFC")) {
    const code = ch.codePointAt(0) ?? 63;
    if (code === 10 || code === 13 || (code >= 32 && code <= 126)) {
      salida += ch;
      continue;
    }
    const sust = SUSTITUCIONES_WINANSI[ch];
    if (sust !== undefined) {
      salida += sust;
      continue;
    }
    if (code >= 160 && code <= 255) {
      salida += ch;
      continue;
    }
    salida += "?";
  }
  return salida;
}

/** Escapa caracteres que romperían una cadena literal PDF y elimina saltos sueltos. */
export function escaparPdfTexto(texto: string): string {
  return aWinAnsi(texto)
    .replace(/[\r\n]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/** Convierte una palabra más larga que el ancho disponible en trozos que caben. */
export function emitirPalabraAcotada(
  palabra: string,
  disponible: number,
  prefijo: string,
  destino: string[]
): string {
  let resto = palabra;
  while (resto.length > disponible) {
    destino.push(prefijo + resto.slice(0, disponible));
    resto = resto.slice(disponible);
  }
  return resto;
}

/** Ensambla objetos PDF en una secuencia binaria PDF-1.4 válida con tabla xref. */
export function construirDocumentoPdf14(escribir: (agregarObjeto: (cuerpo: string) => number) => void): Uint8Array {
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  const agregarObjeto = (cuerpo: string): number => {
    const numero = offsets.length + 1;
    offsets.push(pdf.length);
    pdf += `${numero} 0 obj\n${cuerpo}\nendobj\n`;
    return numero;
  };

  escribir(agregarObjeto);

  const inicioXref = pdf.length;
  const total = offsets.length + 1;
  let xref = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (const off of offsets) xref += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += xref;
  pdf += `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

/** Convierte un color `#RRGGBB` en tripleta RGB normalizada `[0..1]`. */
export function hexARgbPdf(hex: string | undefined): [number, number, number] {
  const valor = hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? Number.parseInt(hex.slice(1), 16) : 0;
  return [
    Math.round((((valor >> 16) & 255) / 255) * 1000) / 1000,
    Math.round((((valor >> 8) & 255) / 255) * 1000) / 1000,
    Math.round(((valor & 255) / 255) * 1000) / 1000
  ];
}
