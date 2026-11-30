/**
 * DesignConia — exportación del documento formal a Word (.doc HTML compatible).
 * Consume el mismo `DocumentoFormal` que la vista previa y el PDF formal.
 */

import type { BloqueFormal, DocumentoFormal } from "./documentoFormal.ts";

function escaparHtml(v: string): string {
  return (v || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\r?\n/g, "<br />");
}

function renderBloqueWord(b: BloqueFormal): string {
  switch (b.tipo) {
    case "titulo":
      return `<div class="doc-portada"><span class="etiqueta">${escaparHtml(b.etiqueta)}</span><h1>${escaparHtml(b.titulo)}</h1></div>`;
    case "seccion":
      return `<h2>${escaparHtml(b.titulo)}</h2>${b.nota ? `<p class="nota">${escaparHtml(b.nota)}</p>` : ""}`;
    case "subseccion":
      return `<h3 class="subseccion">${escaparHtml(b.titulo)}</h3>${b.nota ? `<p class="nota">${escaparHtml(b.nota)}</p>` : ""}`;
    case "parrafo":
      return `<p class="cuerpo"${b.cursiva ? ' style="font-style:italic;"' : ""}>${escaparHtml(b.texto)}</p>`;
    case "tabla": {
      const ths = b.encabezados.map((c) => `<th>${escaparHtml(c)}</th>`).join("");
      const trs = b.filas
        .map(
          (fila) =>
            `<tr>${fila.celdas
              .map((celda) => {
                const clase = celda.rol === "etiqueta" ? ' class="meta-k"' : "";
                const align = celda.alineacion ? ` style="text-align:${celda.alineacion};"` : "";
                return `<td${clase}${align}>${escaparHtml(celda.texto)}</td>`;
              })
              .join("")}</tr>`
        )
        .join("");
      return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
    }
    case "firmas": {
      if (b.firmantes.length === 0) return "";
      const celdas = b.firmantes
        .map(
          (f) =>
            `<td class="firma-celda"><p class="firma-rol">${escaparHtml(f.rol)}</p><div class="firma-linea"></div><p><strong>${escaparHtml(f.nombre || "[por definir]")}</strong></p><p class="nota">${escaparHtml(f.cargo || "")}</p></td>`
        )
        .join("");
      return `<table class="firmas-tabla"><tbody><tr>${celdas}</tr></tbody></table>`;
    }
  }
}

/** Genera un documento HTML compatible con Microsoft Word (.doc) en Carta apaisada. */
export function documentoFormalAWordHtml(doc: DocumentoFormal): string {
  const [cabInstitucion, cabUnidad, cabDocumento] = doc.cabecera;
  const ctrl = doc.cajaControl;
  const filasControl: Array<[string, string]> = [];
  if (ctrl?.codigoFormato) filasControl.push(["Código", ctrl.codigoFormato]);
  if (ctrl?.version) filasControl.push(["Versión", ctrl.version]);
  if (ctrl?.vigencia) filasControl.push(["Vigencia", ctrl.vigencia]);
  if (ctrl?.estado) filasControl.push(["Estado", ctrl.estado]);

  const metaHeader = filasControl.length
    ? `<td class="ctrl">${filasControl
        .map(([k, v]) => `<div><strong>${escaparHtml(k)}:</strong> ${escaparHtml(v)}</div>`)
        .join("")}</td>`
    : "";
  const bloquesHtml = doc.bloques.map(renderBloqueWord).join("\n");
  const pie = [doc.pie?.referencia, doc.pie?.leyenda].filter((x): x is string => Boolean(x?.trim())).join(" · ");

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="es">
<head>
<meta charset="utf-8" />
<title>${escaparHtml(doc.titulo)}</title>
<style>
  @page { size: letter landscape; margin: 1.5cm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #222222; font-size: 10pt; line-height: 1.38; }
  .cabecera { width: 100%; border-collapse: collapse; margin-bottom: 10pt; border: 1px solid #888888; }
  .cabecera td { border: 1px solid #888888; padding: 6pt 8pt; vertical-align: middle; }
  .inst { font-size: 9pt; text-transform: uppercase; letter-spacing: 0.04em; color: #444444; margin: 0; font-weight: bold; }
  .sub { font-size: 9pt; color: #555555; margin: 2pt 0 0 0; }
  .ctrl { width: 210pt; font-size: 8.5pt; }
  .doc-portada { margin: 8pt 0 10pt 0; }
  .doc-portada h1 { font-size: 13pt; margin: 3pt 0 0 0; }
  .etiqueta { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.05em; color: #555555; }
  h2 { background: #e8eaed; border-left: 4px solid #392525; font-size: 10.5pt; padding: 4pt 7pt; margin: 12pt 0 6pt 0; text-transform: uppercase; }
  h3.subseccion { font-size: 10pt; margin: 8pt 0 4pt 0; color: #392525; }
  p.cuerpo { margin: 0 0 6pt 0; }
  p.nota { font-size: 8.5pt; color: #555555; margin: 2pt 0 6pt 0; }
  table { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt 0; font-size: 9pt; }
  th, td { border: 1px solid #999999; padding: 4pt 6pt; text-align: left; vertical-align: top; }
  th { background: #f3f3f3; font-weight: bold; }
  .meta-k { width: 170pt; background: #fafafa; font-weight: bold; }
  .firmas-tabla { margin-top: 14pt; }
  .firma-celda { text-align: center; padding: 8pt; }
  .firma-linea { border-bottom: 1px solid #333333; margin: 24pt 10pt 4pt 10pt; height: 1pt; }
  .firma-rol { font-size: 8pt; text-transform: uppercase; color: #555555; margin: 0; }
  .pie { margin-top: 16pt; border-top: 1px solid #cccccc; padding-top: 5pt; font-size: 8pt; color: #666666; }
</style>
</head>
<body>
  <table class="cabecera"><tbody><tr>
    <td>
      <p class="inst">${escaparHtml(cabInstitucion)}</p>
      ${cabUnidad ? `<p class="sub">${escaparHtml(cabUnidad)}</p>` : ""}
      ${cabDocumento ? `<p class="sub">${escaparHtml(cabDocumento)}</p>` : ""}
    </td>
    ${metaHeader}
  </tr></tbody></table>
  ${bloquesHtml}
  ${pie ? `<div class="pie">${escaparHtml(pie)}</div>` : ""}
</body>
</html>`;
}
