import {
  ALTO_CARTA_APAISADA,
  ANCHO_CARTA_APAISADA,
  GRIS_INSTITUCIONAL,
  MARGEN_FORMAL_PT,
  TAMANO_LOGO_FORMAL_PT,
  type BloqueFormal,
  type CajaControlFormal,
  type DocumentoFormal,
  type ElementoFormal,
  type FilaFormal,
  type FirmanteFormal,
  type PaginaFormal
} from "./documentoFormal.ts";
import { POR_DEFINIR } from "./schema.ts";

const ANCHO_CONTENIDO = ANCHO_CARTA_APAISADA - MARGEN_FORMAL_PT * 2;
const Y_CABECERA = 18;
const Y_CONTENIDO = 91;
const Y_FIN = ALTO_CARTA_APAISADA - 42;
const TAMANO_CUERPO = 9.2;
const ALTO_LINEA = 11.5;
const PADDING_CELDA = 4;

function envolver(texto: string, ancho: number, tamano: number, negrita: boolean): string[] {
  const max = Math.max(8, Math.floor(ancho / (tamano * (negrita ? 0.56 : 0.52))));
  const salida: string[] = [];
  for (const parrafo of texto.split(/\r?\n/)) {
    const limpio = parrafo.trim();
    if (!limpio) {
      salida.push("");
      continue;
    }
    let actual = "";
    const emitirPalabra = (palabra: string) => {
      let resto = palabra;
      while (resto.length > max) {
        salida.push(resto.slice(0, max));
        resto = resto.slice(max);
      }
      actual = resto;
    };
    for (const palabra of limpio.split(/\s+/)) {
      if (!actual) emitirPalabra(palabra);
      else if (`${actual} ${palabra}`.length <= max) actual += ` ${palabra}`;
      else {
        salida.push(actual);
        emitirPalabra(palabra);
      }
    }
    if (actual) salida.push(actual);
  }
  return salida.length ? salida : [""];
}

function rect(
  x: number,
  y: number,
  ancho: number,
  alto: number,
  relleno: string | null,
  borda = true
): ElementoFormal {
  return { tipo: "rectangulo", x, y, ancho, alto, relleno, borde: borda ? "#222222" : null, grosorBorde: 0.4 };
}

function text(
  value: string,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  options: Partial<Pick<Extract<ElementoFormal, { tipo: "texto" }>, "tamano" | "negrita" | "cursiva" | "alineacion" | "color">> = {}
): ElementoFormal {
  return {
    tipo: "texto", x, y, ancho, alto, texto: value,
    tamano: options.tamano ?? TAMANO_CUERPO,
    negrita: options.negrita ?? false,
    cursiva: options.cursiva ?? false,
    alineacion: options.alineacion ?? "left",
    color: options.color ?? "#111111"
  };
}

function altoMinimo(bloque: BloqueFormal | undefined): number {
  if (!bloque) return 0;
  if (bloque.tipo === "seccion") return 18;
  if (bloque.tipo === "subseccion") return 16;
  if (bloque.tipo === "tabla") return 2 * PADDING_CELDA + ALTO_LINEA * (bloque.encabezados.length ? 2 : 1);
  if (bloque.tipo === "titulo") return 42;
  if (bloque.tipo === "firmas") return 96;
  return ALTO_LINEA + 10;
}

function filasCajaControl(caja: CajaControlFormal | null | undefined): Array<[string, string]> {
  if (!caja) return [];
  const filas: Array<[string, string]> = [];
  if (caja.codigoFormato) filas.push(["Código", caja.codigoFormato]);
  if (caja.version) filas.push(["Versión", caja.version]);
  if (caja.vigencia) filas.push(["Vigencia", caja.vigencia]);
  if (caja.estado) filas.push(["Estado", caja.estado]);
  return filas;
}

function tamanoLogoPt(documento: DocumentoFormal): number {
  return TAMANO_LOGO_FORMAL_PT[documento.tamanoLogo ?? "mediano"] ?? TAMANO_LOGO_FORMAL_PT.mediano;
}

function altoCabeceraDocumento(documento: DocumentoFormal, ctrlFilas: Array<[string, string]>, logoPt: number): number {
  const tieneLogo = Boolean(documento.logo || documento.logoSecundario);
  return Math.max(40, ctrlFilas.length * 12.5, tieneLogo ? logoPt : 0);
}

function dibujarCabeceraPagina(documento: DocumentoFormal): { elementos: ElementoFormal[]; yInicio: number } {
  const header: ElementoFormal[] = [];
  const ctrlFilas = filasCajaControl(documento.cajaControl);
  const logoPt = tamanoLogoPt(documento);
  const altoCabecera = altoCabeceraDocumento(documento, ctrlFilas, logoPt);
  const yInicio = Math.max(Y_CONTENIDO, Math.ceil(Y_CABECERA + altoCabecera + 16));
  const yTexto = Y_CABECERA + Math.max(0, (altoCabecera - 38) / 2);

  const anchoCaja = ctrlFilas.length > 0 ? 138 : 0;
  const espacioCaja = anchoCaja > 0 ? anchoCaja + 8 : 0;
  const espacioLogoSec = documento.logoSecundario ? logoPt + 8 : 0;

  if (documento.logo) {
    header.push({ tipo: "imagen", activoId: documento.logo.id, x: MARGEN_FORMAL_PT, y: Y_CABECERA, ancho: logoPt, alto: logoPt });
  }
  const leftOffset = documento.logo ? logoPt + 8 : 0;
  const headerX = MARGEN_FORMAL_PT + leftOffset;
  const headerWidth = Math.max(160, ANCHO_CONTENIDO - leftOffset - espacioCaja - espacioLogoSec);

  header.push(
    text(documento.cabecera[0], headerX, yTexto, headerWidth, 12, { tamano: 10.2, negrita: true, alineacion: "center" }),
    text(documento.cabecera[1], headerX, yTexto + 14, headerWidth, 11, { tamano: 9.0, negrita: true, alineacion: "center" }),
    text(documento.cabecera[2], headerX, yTexto + 27, headerWidth, 11, { tamano: 8.4, negrita: true, alineacion: "center" })
  );

  if (documento.logoSecundario) {
    const logoSecX = MARGEN_FORMAL_PT + ANCHO_CONTENIDO - espacioCaja - logoPt;
    header.push({ tipo: "imagen", activoId: documento.logoSecundario.id, x: logoSecX, y: Y_CABECERA, ancho: logoPt, alto: logoPt });
  }

  if (ctrlFilas.length > 0) {
    const boxX = MARGEN_FORMAL_PT + ANCHO_CONTENIDO - anchoCaja;
    const rowH = 12.5;
    const labelW = 44;
    const valW = anchoCaja - labelW;
    ctrlFilas.forEach(([etiq, val], i) => {
      const yy = Y_CABECERA + i * rowH;
      header.push(
        rect(boxX, yy, labelW, rowH, "#EEEEEE"),
        rect(boxX + labelW, yy, valW, rowH, "#FFFFFF"),
        text(etiq, boxX + 3, yy + 2, labelW - 6, rowH - 3, { tamano: 7.3, negrita: true }),
        text(val, boxX + labelW + 3, yy + 2, valW - 6, rowH - 3, { tamano: 7.3, negrita: etiq === "Código" || etiq === "Estado" })
      );
    });
  }

  return { elementos: header, yInicio };
}

function dibujarPiePagina(documento: DocumentoFormal, index: number, total: number): ElementoFormal[] {
  const pie = documento.pie;
  const mostrarPag = pie ? pie.mostrarPaginacion : true;
  const ref = pie?.referencia?.trim() ?? "";
  const ley = pie?.leyenda?.trim() ?? "";
  const pagTxt = mostrarPag ? `Página ${index + 1} de ${total}` : "";

  if (!ref && !ley && !pagTxt) return [];

  const yRegla = ALTO_CARTA_APAISADA - 32;
  const yPie = ALTO_CARTA_APAISADA - 27;
  const elementos: ElementoFormal[] = [
    rect(MARGEN_FORMAL_PT, yRegla, ANCHO_CONTENIDO, 0.4, "#999999", false)
  ];

  if (!ref && !ley && pagTxt) {
    elementos.push(text(pagTxt, MARGEN_FORMAL_PT, yPie, ANCHO_CONTENIDO, 11, { tamano: 8.5, negrita: true, alineacion: "center" }));
    return elementos;
  }

  if (ref) {
    const anchoRef = ley ? ANCHO_CONTENIDO * 0.34 : ANCHO_CONTENIDO * 0.65;
    elementos.push(text(ref, MARGEN_FORMAL_PT, yPie, anchoRef, 11, { tamano: 8.0, color: "#444444", alineacion: "left" }));
  }
  if (ley) {
    const xLey = ref ? MARGEN_FORMAL_PT + ANCHO_CONTENIDO * 0.34 : MARGEN_FORMAL_PT;
    const anchoLey = ref && pagTxt ? ANCHO_CONTENIDO * 0.44 : ref || pagTxt ? ANCHO_CONTENIDO * 0.66 : ANCHO_CONTENIDO;
    elementos.push(text(ley, xLey, yPie, anchoLey, 11, { tamano: 7.8, cursiva: true, color: "#444444", alineacion: ref ? "center" : "left" }));
  }
  if (pagTxt) {
    elementos.push(text(pagTxt, MARGEN_FORMAL_PT + ANCHO_CONTENIDO * 0.78, yPie, ANCHO_CONTENIDO * 0.22, 11, { tamano: 8.5, negrita: true, alineacion: "right" }));
  }

  return elementos;
}

/** Una sola geometría de página alimenta React y el emisor de PDF. */
export function maquetarDocumentoFormal(documento: DocumentoFormal): PaginaFormal[] {
  const { elementos: elementosCabecera, yInicio } = dibujarCabeceraPagina(documento);
  const paginas: PaginaFormal[] = [{ ancho: ANCHO_CARTA_APAISADA, alto: ALTO_CARTA_APAISADA, elementos: [] }];
  let pagina = paginas[0];
  let y = yInicio;
  const x = MARGEN_FORMAL_PT;
  const ancho = ANCHO_CONTENIDO;
  const nuevaPagina = () => {
    pagina = { ancho: ANCHO_CARTA_APAISADA, alto: ALTO_CARTA_APAISADA, elementos: [] };
    paginas.push(pagina);
    y = yInicio;
  };
  const add = (elemento: ElementoFormal) => pagina.elementos.push(elemento);

  // Membrete: ranura de portada solamente, con proporción contenida.
  if (documento.membrete) {
    add({ tipo: "imagen", activoId: documento.membrete.id, x, y, ancho, alto: 40 });
    y += 46;
  }

  const dibujarTitulo = (bloque: Extract<BloqueFormal, { tipo: "titulo" }>) => {
    if (y + 42 > Y_FIN && y > yInicio) nuevaPagina();
    add(rect(x, y, ancho, 18, GRIS_INSTITUCIONAL));
    add(text(bloque.etiqueta, x + 5, y + 3, ancho - 10, 12, { tamano: 9.1, negrita: true, alineacion: "center" }));
    y += 18;
    add(rect(x, y, ancho, 23, "#FFFFFF"));
    add(text(bloque.titulo, x + 5, y + 4, ancho - 10, 14, { tamano: 11.4, negrita: true, alineacion: "center" }));
    y += 29;
  };

  const dibujarSeccion = (bloque: Extract<BloqueFormal, { tipo: "seccion" | "subseccion" }>, siguiente?: BloqueFormal) => {
    const alto = bloque.tipo === "seccion" ? 18 : 16;
    if (y + alto + altoMinimo(siguiente) > Y_FIN && y > yInicio) nuevaPagina();
    add(rect(x, y, ancho, alto, bloque.tipo === "seccion" ? GRIS_INSTITUCIONAL : "#EEEEEE"));
    add(text(bloque.titulo, x + 5, y + 3, ancho - 10, alto - 4, { tamano: bloque.tipo === "seccion" ? 9.2 : 8.8, negrita: true }));
    y += alto;
    if (bloque.nota) {
      const lines = envolver(bloque.nota, ancho - 12, 8.1, false);
      const noteHeight = lines.length * 10 + 6;
      if (y + noteHeight > Y_FIN && y > yInicio) nuevaPagina();
      add(rect(x, y, ancho, noteHeight, "#F5F5F5"));
      lines.forEach((line, i) => add(text(line, x + 6, y + 3 + i * 10, ancho - 12, 10, { tamano: 8.1, cursiva: true })));
      y += noteHeight;
    }
  };

  const dibujarParrafo = (bloque: Extract<BloqueFormal, { tipo: "parrafo" }>) => {
    const pad = 5;
    const lines = envolver(bloque.texto, ancho - pad * 2, TAMANO_CUERPO, false);
    let offset = 0;
    while (offset < lines.length) {
      let available = Math.floor((Y_FIN - y - pad * 2) / ALTO_LINEA);
      if (available <= 0) {
        nuevaPagina();
        available = Math.floor((Y_FIN - y - pad * 2) / ALTO_LINEA);
      }
      const count = Math.max(1, Math.min(available, lines.length - offset));
      const height = count * ALTO_LINEA + pad * 2;
      add(rect(x, y, ancho, height, "#FFFFFF"));
      for (let i = 0; i < count; i++) {
        add(text(lines[offset + i], x + pad, y + pad + i * ALTO_LINEA, ancho - pad * 2, ALTO_LINEA, { cursiva: bloque.cursiva ?? false }));
      }
      y += height;
      offset += count;
      if (offset < lines.length) nuevaPagina();
    }
  };

  const dibujarTabla = (bloque: Extract<BloqueFormal, { tipo: "tabla" }>) => {
    const weights = bloque.pesos?.length === bloque.encabezados.length
      ? bloque.pesos
      : bloque.encabezados.map(() => 1 / bloque.encabezados.length);
    const sum = weights.reduce((total, weight) => total + weight, 0) || 1;
    const widths = weights.map((weight) => weight / sum * ancho);
    const header: FilaFormal = { celdas: bloque.encabezados.map((value) => ({ texto: value, rol: "encabezado", alineacion: "center" })) };
    const drawRow = (row: FilaFormal, isHeader = false, repeatHeader = true) => {
      const cellLines = widths.map((width, index) => {
        const cell = row.celdas[index] ?? { texto: "" };
        const head = isHeader || cell.rol === "encabezado";
        return envolver(cell.texto, width - 2 * PADDING_CELDA, head ? 8.5 : TAMANO_CUERPO, head || cell.rol === "etiqueta");
      });
      const totalLines = Math.max(1, ...cellLines.map((lines) => lines.length));
      let offset = 0;
      while (offset < totalLines) {
        let available = Math.floor((Y_FIN - y - 2 * PADDING_CELDA) / ALTO_LINEA);
        if (available <= 0) {
          nuevaPagina();
          if (repeatHeader && !isHeader) drawRow(header, true, false);
          available = Math.floor((Y_FIN - y - 2 * PADDING_CELDA) / ALTO_LINEA);
        }
        const count = Math.max(1, Math.min(available, totalLines - offset));
        const height = count * ALTO_LINEA + 2 * PADDING_CELDA;
        let columnX = x;
        for (let i = 0; i < widths.length; i++) {
          const cell = row.celdas[i] ?? { texto: "" };
          const role = isHeader ? "encabezado" : cell.rol ?? "normal";
          const fill = role === "encabezado" ? GRIS_INSTITUCIONAL : role === "etiqueta" ? "#E9E9E9" : "#FFFFFF";
          add(rect(columnX, y, widths[i], height, fill));
          const lines = cellLines[i];
          for (let line = 0; line < count; line++) {
            add(text(lines[offset + line] ?? "", columnX + PADDING_CELDA, y + PADDING_CELDA + line * ALTO_LINEA, widths[i] - 2 * PADDING_CELDA, ALTO_LINEA, {
              tamano: role === "encabezado" ? 8.5 : TAMANO_CUERPO,
              negrita: role === "encabezado" || role === "etiqueta",
              alineacion: isHeader ? "center" : cell.alineacion ?? "left"
            }));
          }
          columnX += widths[i];
        }
        y += height;
        offset += count;
        if (offset < totalLines) {
          nuevaPagina();
          if (repeatHeader && !isHeader) drawRow(header, true, false);
        }
      }
    };

    drawRow(header, true, false);
    const rows = bloque.filas.length ? bloque.filas : [{ celdas: [{ texto: POR_DEFINIR }] }];
    for (const row of rows) {
      const maxLines = Math.max(
        1,
        ...widths.map((w, i) => {
          const cell = row.celdas[i] ?? { texto: "" };
          return envolver(cell.texto, w - 2 * PADDING_CELDA, TAMANO_CUERPO, cell.rol === "etiqueta").length;
        })
      );
      const estimate = maxLines * ALTO_LINEA + 2 * PADDING_CELDA;
      if (y + estimate > Y_FIN && y > yInicio) {
        nuevaPagina();
        drawRow(header, true, false);
      }
      drawRow(row, false, true);
    }
    y += 4;
  };

  const dibujarFirmas = (bloque: Extract<BloqueFormal, { tipo: "firmas" }>) => {
    const firmantes = bloque.firmantes;
    if (firmantes.length === 0) return;
    const colsPorFila = firmantes.length <= 4 ? firmantes.length : 3;
    const grupos: FirmanteFormal[][] = [];
    for (let i = 0; i < firmantes.length; i += colsPorFila) {
      grupos.push(firmantes.slice(i, i + colsPorFila));
    }

    for (const grupo of grupos) {
      const colW = ancho / grupo.length;
      const rolH = 16;
      const espacioFirma = 34;
      const cargosWrapped = grupo.map((f) => envolver(f.cargo.trim() || "Cargo / instancia", colW - 14, 8.2, false));
      const maxCargoLines = Math.max(1, ...cargosWrapped.map((l) => l.length));
      const boxH = rolH + espacioFirma + 16 + maxCargoLines * 10 + 6;

      if (y + boxH > Y_FIN && y > yInicio) nuevaPagina();

      grupo.forEach((f, idx) => {
        const cx = x + idx * colW;
        add(rect(cx, y, colW, rolH, "#EEEEEE"));
        add(text(f.rol.trim() || "Firma", cx + 4, y + 2.5, colW - 8, rolH - 4, { tamano: 8.5, negrita: true, alineacion: "center" }));
        add(rect(cx, y + rolH, colW, boxH - rolH, "#FFFFFF"));

        const lineY = y + rolH + espacioFirma;
        add(rect(cx + 14, lineY, colW - 28, 0.6, "#333333", false));
        const nombreTxt = f.nombre.trim() || "Nombre y firma";
        add(text(nombreTxt, cx + 6, lineY + 3, colW - 12, 12, { tamano: 8.8, negrita: Boolean(f.nombre.trim()), color: f.nombre.trim() ? "#111111" : "#666666", alineacion: "center" }));

        cargosWrapped[idx].forEach((line, li) => {
          add(text(line, cx + 6, lineY + 16 + li * 10, colW - 12, 10, { tamano: 8.1, color: "#444444", alineacion: "center" }));
        });
      });

      y += boxH + 4;
    }
  };

  for (let index = 0; index < documento.bloques.length; index++) {
    const block = documento.bloques[index];
    const next = documento.bloques[index + 1];
    if (block.tipo === "titulo") dibujarTitulo(block);
    else if (block.tipo === "seccion" || block.tipo === "subseccion") dibujarSeccion(block, next);
    else if (block.tipo === "parrafo") dibujarParrafo(block);
    else if (block.tipo === "firmas") dibujarFirmas(block);
    else dibujarTabla(block);
  }

  if (paginas.length === 1 && paginas[0].elementos.length === 0) {
    add(rect(x, y, ancho, 22, GRIS_INSTITUCIONAL));
    add(text("Sin información capturada", x + 5, y + 4, ancho - 10, 14, { negrita: true }));
  }

  const total = paginas.length;
  return paginas.map((page, index) => ({
    ...page,
    elementos: [
      ...elementosCabecera,
      ...page.elementos,
      ...dibujarPiePagina(documento, index, total)
    ]
  }));
}
