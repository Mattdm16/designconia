export function leerArchivoComoDataUrl(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(archivo);
  });
}

/** Reduce imágenes PNG/JPEG/WebP grandes en navegador para mantener el kit ligero. */
export async function comprimirImagenSiNecesario(
  archivo: File,
  maxBytesObjetivo: number
): Promise<{ dataUrl: string; mime: string; tamanoBytes: number }> {
  const original = await leerArchivoComoDataUrl(archivo);
  if (archivo.type === "image/svg+xml" || archivo.size <= maxBytesObjetivo) {
    return { dataUrl: original, mime: archivo.type, tamanoBytes: archivo.size };
  }
  if (typeof document === "undefined") {
    return { dataUrl: original, mime: archivo.type, tamanoBytes: archivo.size };
  }
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("No se pudo procesar la imagen."));
    el.src = original;
  });
  const maxLado = 1400;
  const escala = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const ancho = Math.max(1, Math.round(img.naturalWidth * escala));
  const alto = Math.max(1, Math.round(img.naturalHeight * escala));
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d");
  if (!ctx) return { dataUrl: original, mime: archivo.type, tamanoBytes: archivo.size };
  if (archivo.type === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
  }
  ctx.drawImage(img, 0, 0, ancho, alto);
  const mimeDestino = archivo.type === "image/png" ? "image/png" : "image/jpeg";
  let candidato = lienzo.toDataURL(mimeDestino, 0.85);
  const bytesDe = (du: string) => Math.ceil(((du.split(",")[1]?.length ?? 0) * 3) / 4);
  if (bytesDe(candidato) > maxBytesObjetivo && mimeDestino === "image/png") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);
    candidato = lienzo.toDataURL("image/jpeg", 0.85);
  }
  for (const calidad of [0.76, 0.65, 0.55]) {
    if (bytesDe(candidato) <= maxBytesObjetivo) break;
    candidato = lienzo.toDataURL("image/jpeg", calidad);
  }
  const finalMime = candidato.startsWith("data:image/png") ? "image/png" : "image/jpeg";
  const finalBytes = bytesDe(candidato);
  if (finalBytes >= archivo.size) {
    return { dataUrl: original, mime: archivo.type, tamanoBytes: archivo.size };
  }
  return { dataUrl: candidato, mime: finalMime, tamanoBytes: finalBytes };
}
