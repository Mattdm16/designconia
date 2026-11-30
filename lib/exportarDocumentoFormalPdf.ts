/** Emisión vectorial del formato académico formal, Carta apaisado. */

import { construirDocumentoPdf14, escaparPdfTexto, hexARgbPdf } from "./pdfCore.ts";
import { maquetarDocumentoFormal } from "./maquetadorDocumentoFormal.ts";
import { type DocumentoFormal, type ElementoFormal } from "./documentoFormal.ts";
import type { ImagenFormal } from "./imagenPdf.ts";

export type { ImagenFormal };

function stringBytes(bytes: Uint8Array): string {
  let resultado = "";
  const chunk = 8192;
  for (let inicio = 0; inicio < bytes.length; inicio += chunk) {
    let parte = "";
    const fin = Math.min(bytes.length, inicio + chunk);
    for (let i = inicio; i < fin; i++) parte += String.fromCharCode(bytes[i]);
    resultado += parte;
  }
  return resultado;
}

/** Serializa las páginas maquetadas a PDF-1.4 sin dependencias en servidor. */
export function documentoFormalAPdf(
  documento: DocumentoFormal,
  imagenes: Map<string, ImagenFormal>
): Uint8Array {
  const paginas = maquetarDocumentoFormal(documento);
  const fuentes = ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique"];
  const imagenesUsadas: Array<{ id: string; imagen: ImagenFormal }> = [];
  for (const pagina of paginas) {
    for (const elemento of pagina.elementos) {
      if (elemento.tipo !== "imagen" || imagenesUsadas.some((x) => x.id === elemento.activoId)) continue;
      const imagen = imagenes.get(elemento.activoId);
      if (imagen) imagenesUsadas.push({ id: elemento.activoId, imagen });
    }
  }

  return construirDocumentoPdf14((objeto) => {
    objeto("<< /Type /Catalog /Pages 2 0 R >>");
    const pageIds = paginas.map((_, i) => 3 + fuentes.length + imagenesUsadas.length + i * 2);
    objeto(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${paginas.length} >>`);

    const fontIds: number[] = [];
    for (const nombre of fuentes) {
      fontIds.push(objeto(`<< /Type /Font /Subtype /Type1 /BaseFont /${nombre} /Encoding /WinAnsiEncoding >>`));
    }
    const imageIds = new Map<string, string>();
    for (const entry of imagenesUsadas) {
      const name = `/Im${imageIds.size + 1}`;
      imageIds.set(entry.id, name);
      const image = entry.imagen;
      objeto(
        `<< /Type /XObject /Subtype /Image /Width ${image.ancho} /Height ${image.alto} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\n` +
          `stream\n${stringBytes(image.bytes)}\nendstream`
      );
    }

    const resources = (): string => {
      const font = fontIds.map((id, i) => `/F${i + 1} ${id} 0 R`).join(" ");
      const imageParts: string[] = [];
      let index = 0;
      imageIds.forEach((name) => {
        imageParts.push(`${name} ${3 + fuentes.length + index} 0 R`);
        index += 1;
      });
      const image = imageParts.join(" ");
      return `/Font << ${font} >>${image ? ` /XObject << ${image} >>` : ""}`;
    };
    const fontFor = (elemento: Extract<ElementoFormal, { tipo: "texto" }>): string => {
      if (elemento.negrita && elemento.cursiva) return "/F4";
      if (elemento.negrita) return "/F2";
      if (elemento.cursiva) return "/F3";
      return "/F1";
    };
    const textWidth = (text: string, size: number, bold: boolean) => text.length * size * (bold ? 0.54 : 0.52);

    paginas.forEach((pagina, pageIndex) => {
      const pageId = pageIds[pageIndex];
      const contentId = pageId + 1;
      const commands: string[] = [];
      for (const element of pagina.elementos) {
        if (element.tipo === "rectangulo") {
          const y = pagina.alto - element.y - element.alto;
          const fill = element.relleno ? hexARgbPdf(element.relleno) : null;
          const stroke = element.borde ? hexARgbPdf(element.borde) : null;
          commands.push("q");
          if (fill) commands.push(`${fill.join(" ")} rg`);
          if (stroke) commands.push(`${stroke.join(" ")} RG ${element.grosorBorde} w`);
          const op = fill && stroke ? "B" : fill ? "f" : "S";
          commands.push(`${element.x.toFixed(2)} ${y.toFixed(2)} ${element.ancho.toFixed(2)} ${element.alto.toFixed(2)} re ${op}`);
          commands.push("Q");
          continue;
        }
        if (element.tipo === "imagen") {
          const name = imageIds.get(element.activoId);
          const image = imagenes.get(element.activoId);
          if (!name || !image || image.ancho <= 0 || image.alto <= 0) continue;
          const scale = Math.min(element.ancho / image.ancho, element.alto / image.alto);
          const width = image.ancho * scale;
          const height = image.alto * scale;
          const x = element.x + (element.ancho - width) / 2;
          const y = pagina.alto - element.y - (element.alto + height) / 2;
          commands.push(`q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm ${name} Do Q`);
          continue;
        }
        const color = hexARgbPdf(element.color);
        const width = textWidth(element.texto, element.tamano, element.negrita);
        const x =
          element.alineacion === "center"
            ? element.x + Math.max(0, (element.ancho - width) / 2)
            : element.alineacion === "right"
              ? element.x + Math.max(0, element.ancho - width)
              : element.x;
        const y = pagina.alto - element.y - element.tamano;
        commands.push(
          `BT ${fontFor(element)} ${element.tamano} Tf ${color.join(" ")} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escaparPdfTexto(element.texto)}) Tj ET`
        );
      }
      const stream = commands.join("\n");
      objeto(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagina.ancho} ${pagina.alto}] /Resources << ${resources()} >> /Contents ${contentId} 0 R >>`
      );
      objeto(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    });
  });
}
