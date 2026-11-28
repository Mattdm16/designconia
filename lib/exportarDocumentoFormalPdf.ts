/** Emisión vectorial del formato académico formal, Carta apaisado. */

import { aWinAnsi } from "./exportarPdf.ts";
import { maquetarDocumentoFormal } from "./maquetadorDocumentoFormal.ts";
import { type DocumentoFormal, type ElementoFormal } from "./documentoFormal.ts";

export type ImagenFormal = { bytes: Uint8Array; ancho: number; alto: number };

function escaparPdf(texto: string): string {
  return aWinAnsi(texto).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function rgb(hex: string): [number, number, number] {
  const valor = /^#[0-9a-fA-F]{6}$/.test(hex) ? Number.parseInt(hex.slice(1), 16) : 0;
  return [((valor >> 16) & 255) / 255, ((valor >> 8) & 255) / 255, (valor & 255) / 255].map((n) => Math.round(n * 1000) / 1000) as [number, number, number];
}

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
  const fuentes = ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique"];
  const imagenesUsadas: Array<{ id: string; imagen: ImagenFormal }> = [];
  for (const pagina of paginas) {
    for (const elemento of pagina.elementos) {
      if (elemento.tipo !== "imagen" || imagenesUsadas.some((x) => x.id === elemento.activoId)) continue;
      const imagen = imagenes.get(elemento.activoId);
      if (imagen) imagenesUsadas.push({ id: elemento.activoId, imagen });
    }
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  const objeto = (cuerpo: string): number => {
    const numero = offsets.length + 1;
    offsets.push(pdf.length);
    pdf += `${numero} 0 obj\n${cuerpo}\nendobj\n`;
    return numero;
  };
  objeto("<< /Type /Catalog /Pages 2 0 R >>");
  const pageIds = paginas.map((_, i) => 3 + fuentes.length + imagenesUsadas.length + i * 2);
  objeto(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${paginas.length} >>`);

  const fontIds: number[] = [];
  for (const nombre of fuentes) fontIds.push(objeto(`<< /Type /Font /Subtype /Type1 /BaseFont /${nombre} /Encoding /WinAnsiEncoding >>`));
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
    imageIds.forEach((name, _id, map) => {
      const index = imageParts.length;
      imageParts.push(`${name} ${3 + fuentes.length + index} 0 R`);
      void map;
    });
    const image = imageParts.join(" ");
    return `/Font << ${font} >>${image ? ` /XObject << ${image} >>` : ""}`;
  };
  const fontFor = (elemento: Extract<ElementoFormal, { tipo: "texto" }>): string => {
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
        const fill = element.relleno ? rgb(element.relleno) : null;
        const stroke = element.borde ? rgb(element.borde) : null;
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
      const color = rgb(element.color);
      const width = textWidth(element.texto, element.tamano, element.negrita);
      const x = element.alineacion === "center"
        ? element.x + Math.max(0, (element.ancho - width) / 2)
        : element.alineacion === "right"
          ? element.x + Math.max(0, element.ancho - width)
          : element.x;
      const y = pagina.alto - element.y - element.tamano;
      commands.push(`BT ${fontFor(element)} ${element.tamano} Tf ${color.join(" ")} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escaparPdf(element.texto)}) Tj ET`);
    }
    const stream = commands.join("\n");
    objeto(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagina.ancho} ${pagina.alto}] /Resources << ${resources()} >> /Contents ${contentId} 0 R >>`);
    objeto(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  const startXref = pdf.length;
  const count = offsets.length + 1;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (const offset of offsets) xref += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += xref;
  pdf += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}
