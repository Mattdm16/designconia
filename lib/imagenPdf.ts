/**
 * DesignConia — rasterización segura de logos y membretes en navegador a JPEG.
 */

import { decodificarSvgDataUrl, esSvgSeguro } from "./marca.ts";

export type ImagenFormal = { bytes: Uint8Array; ancho: number; alto: number };

function dimensionesViewBoxSvg(textoSvg: string): { ancho: number; alto: number } | null {
  const vb = textoSvg.match(
    /\bviewBox\s*=\s*["']\s*[-+]?\d*\.?\d+[\s,]+[-+]?\d*\.?\d+[\s,]+(\d*\.?\d+)[\s,]+(\d*\.?\d+)\s*["']/i
  );
  if (vb) {
    const w = Number.parseFloat(vb[1]);
    const h = Number.parseFloat(vb[2]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { ancho: w, alto: h };
  }
  const widthM = textoSvg.match(/\bwidth\s*=\s*["']\s*(\d*\.?\d+)/i);
  const heightM = textoSvg.match(/\bheight\s*=\s*["']\s*(\d*\.?\d+)/i);
  if (widthM && heightM) {
    const w = Number.parseFloat(widthM[1]);
    const h = Number.parseFloat(heightM[1]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { ancho: w, alto: h };
  }
  return null;
}

/**
 * Rasteriza una imagen (dataURL) a JPEG apto para incrustar en PDF.
 * Solo navegador: fuera del DOM devuelve null.
 */
export async function rasterizarImagen(dataUrl: string, mime: string): Promise<ImagenFormal | null> {
  try {
    if (typeof document === "undefined") return null;
    let respaldoSvg: { ancho: number; alto: number } | null = null;
    if (mime === "image/svg+xml") {
      const texto = decodificarSvgDataUrl(dataUrl);
      if (!texto || !esSvgSeguro(texto)) return null;
      respaldoSvg = dimensionesViewBoxSvg(texto);
    }
    const img = await new Promise<HTMLImageElement>((resolver, rechazar) => {
      const el = document.createElement("img");
      el.onload = () => resolver(el);
      el.onerror = () => rechazar(new Error("no se pudo leer la imagen"));
      el.src = dataUrl;
    });
    let natAncho = img.naturalWidth || respaldoSvg?.ancho || 0;
    let natAlto = img.naturalHeight || respaldoSvg?.alto || 0;
    if (natAncho <= 0 || natAlto <= 0) {
      if (mime !== "image/svg+xml") return null;
      natAncho = 600;
      natAlto = 300;
    }
    const ladoMayor = Math.max(natAncho, natAlto, 1);
    const escala =
      mime === "image/svg+xml"
        ? Math.min(1600 / ladoMayor, Math.max(1, 600 / ladoMayor))
        : Math.min(1, 1600 / ladoMayor);
    const ancho = Math.max(1, Math.round(natAncho * escala));
    const alto = Math.max(1, Math.round(natAlto * escala));
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);
    const jpeg = lienzo.toDataURL("image/jpeg", 0.92);
    if (!jpeg.startsWith("data:image/jpeg;base64,")) return null;
    const payload = jpeg.slice("data:image/jpeg;base64,".length);
    if (!payload) return null;
    const binario = atob(payload);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return { bytes, ancho, alto };
  } catch {
    return null;
  }
}
