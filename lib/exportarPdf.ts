/**
 * Generador de PDF mínimo para texto plano. Sin dependencias.
 * Reutiliza `lib/pdfCore.ts` para WinAnsi, escape PDF y armado PDF-1.4.
 */

import { aWinAnsi, construirDocumentoPdf14, emitirPalabraAcotada, escaparPdfTexto } from "./pdfCore.ts";

export { aWinAnsi };

const ANCHO = 612;
const ALTO = 792;
const MARGEN = 56;
const TAMANO = 10.5;
const INTERLINEADO = 14;
const MAX_CARACTERES = Math.floor((ANCHO - MARGEN * 2) / (TAMANO * 0.52));
const LINEAS_POR_PAGINA = Math.floor((ALTO - MARGEN * 2) / INTERLINEADO);

type Linea = { texto: string; negrita: boolean };

function esTitulo(t: string, indice: number): boolean {
  if (indice === 0) return true;
  if (/^\d+\.\s+\S/.test(t)) return true;
  if (/^(Unidad|Sesión)\s+\d/.test(t)) return true;
  if (/^(Generales|Específicas|Obligatorias|Complementarias|Recursos y herramientas):$/.test(t)) return true;
  return false;
}

/** Parte un texto en líneas de como máximo `max` caracteres, por palabras. */
export function envolver(texto: string, max = MAX_CARACTERES): string[] {
  const limpio = texto.replace(/\s+$/g, "");
  const sangria = (limpio.match(/^\s*/) ?? [""])[0];
  const cuerpo = limpio.slice(sangria.length);
  const disponible = Math.max(12, max - sangria.length);

  if (cuerpo.length <= disponible) return [sangria + cuerpo];

  const lineas: string[] = [];
  let actual = "";

  for (const palabra of cuerpo.split(/\s+/)) {
    if (!palabra) continue;
    if (!actual) {
      actual = emitirPalabraAcotada(palabra, disponible, sangria, lineas);
      continue;
    }
    if ((actual + " " + palabra).length <= disponible) {
      actual += " " + palabra;
    } else {
      lineas.push(sangria + actual);
      actual = emitirPalabraAcotada(palabra, disponible, sangria, lineas);
    }
  }
  if (actual) lineas.push(sangria + actual);
  return lineas;
}

/** Convierte el texto plano en líneas del PDF, respetando los saltos. */
export function construirLineas(texto: string): Linea[] {
  const salida: Linea[] = [];
  const crudas = aWinAnsi(texto).split(/\r?\n/);

  crudas.forEach((cruda, indice) => {
    const negrita = esTitulo(cruda, indice);
    if (!cruda.trim()) {
      salida.push({ texto: "", negrita: false });
      return;
    }
    for (const trozo of envolver(cruda)) salida.push({ texto: trozo, negrita });
  });

  return salida;
}

/** Construye un PDF 1.4 válido a partir de texto plano. */
export function textoAPdf(texto: string): Uint8Array {
  const lineas = construirLineas(texto);
  const paginas: Linea[][] = [];
  let i = 0;
  while (i < lineas.length) {
    let fin = Math.min(i + LINEAS_POR_PAGINA, lineas.length);
    while (fin < lineas.length && fin > i + 1 && lineas[fin - 1].negrita) fin--;
    paginas.push(lineas.slice(i, fin));
    i = fin;
  }
  if (paginas.length === 0) paginas.push([]);

  return construirDocumentoPdf14((objeto) => {
    objeto("<< /Type /Catalog /Pages 2 0 R >>");
    const idsPaginas = paginas.map((_, idx) => 5 + idx * 2);
    objeto(
      `<< /Type /Pages /Kids [${idsPaginas.map((id) => `${id} 0 R`).join(" ")}] /Count ${paginas.length} >>`
    );
    objeto("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    objeto("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

    paginas.forEach((lineasPagina, indice) => {
      const idPagina = idsPaginas[indice];
      const idContenido = idPagina + 1;
      const contenido: string[] = ["BT"];
      let y = ALTO - MARGEN;
      for (const linea of lineasPagina) {
        if (linea.texto) {
          const fuente = linea.negrita ? "/F2" : "/F1";
          contenido.push(`${fuente} ${TAMANO} Tf 1 0 0 1 ${MARGEN} ${y} Tm (${escaparPdfTexto(linea.texto)}) Tj`);
        }
        y -= INTERLINEADO;
      }
      contenido.push("ET");
      const flujo = contenido.join("\n");

      objeto(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] ` +
          `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idContenido} 0 R >>`
      );
      objeto(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`);
    });
  });
}

/** Nombre de archivo sugerido a partir del folio. */
export function nombreArchivo(folio: string, extension: string): string {
  const base =
    (folio || "microcurriculo")
      .replace(/[^\w-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "") || "microcurriculo";
  return `${base}.${extension}`;
}
