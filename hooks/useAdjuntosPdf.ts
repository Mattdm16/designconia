"use client";

import { useCallback, useRef, useState } from "react";

import type { AdjuntoChip } from "@/components/Chat";
import {
  LIMITE_PDF_BYTES,
  MAX_PDFS_POR_ENVIO,
  anioVigente,
  construirFuentePdf,
  extractosParaChat,
  idAdjunto,
  mensajeRechazoPdf,
  parecePdf,
  tieneFirmaPdfprimeros,
  tieneTextoAprovechable,
  type MotivoRechazoPdf
} from "@/lib/pdf";
import type { FuenteCurricular } from "@/lib/proyecto";

export type AdjuntoPdf = {
  id: string;
  nombre: string;
  estado: "extrayendo" | "listo" | "error" | "anio";
  detalle?: string;
  paginas?: number;
  anio?: number | null;
  textoPorPagina?: string[];
  tituloFuente?: string;
  fuenteId?: string;
};

/** Gestión de PDFs adjuntos al compositor y su registro como fuentes curriculares. */
export function useAdjuntosPdf(
  mostrarAviso: (texto: string) => void,
  onRegistrarFuente: (fuente: FuenteCurricular) => { yaExiste: boolean; titulo: string } | null
) {
  const [adjuntos, setAdjuntos] = useState<AdjuntoPdf[]>([]);
  const adjuntosRef = useRef<AdjuntoPdf[]>([]);
  adjuntosRef.current = adjuntos;

  const adjuntosChips: AdjuntoChip[] = adjuntos.map((a) => ({
    id: a.id,
    nombre: a.nombre,
    estado: a.estado,
    detalle: a.detalle
  }));

  function actualizarAdjunto(id: string, parche: Partial<AdjuntoPdf>) {
    setAdjuntos((lista) => lista.map((a) => (a.id === id ? { ...a, ...parche } : a)));
  }

  function registrarFuentePdf(adjunto: AdjuntoPdf, anio: number): boolean {
    if (adjunto.textoPorPagina === undefined || adjunto.paginas === undefined) return false;
    const construido = construirFuentePdf(
      { nombre: adjunto.nombre, paginas: adjunto.paginas, anio, textoPorPagina: adjunto.textoPorPagina },
      new Date()
    );
    if (!construido.ok) {
      actualizarAdjunto(adjunto.id, { estado: "error", detalle: mensajeRechazoPdf("antiguo", adjunto.nombre) });
      return false;
    }
    const fuente: FuenteCurricular = { ...construido.fuente, tipo: "otro" };
    const registrado = onRegistrarFuente(fuente);
    if (!registrado) return false;
    actualizarAdjunto(adjunto.id, {
      estado: "listo",
      detalle: registrado.yaExiste
        ? `Activo · ${adjunto.paginas} págs · ${anio} (ya registrada)`
        : `Activo · ${adjunto.paginas} págs · ${anio}`,
      tituloFuente: registrado.titulo || fuente.titulo,
      fuenteId: fuente.id
    });
    return true;
  }

  async function adjuntarArchivos(archivos: File[]) {
    const activos = adjuntosRef.current.filter((a) => a.estado !== "error");
    if (activos.length + archivos.length > MAX_PDFS_POR_ENVIO) {
      mostrarAviso(`Puedes adjuntar ${MAX_PDFS_POR_ENVIO} PDFs por envío. Quita uno para añadir otro.`);
      return;
    }
    for (const archivo of archivos) {
      const nombre = archivo.name.trim() || "documento.pdf";
      if (!parecePdf(nombre, archivo.type)) {
        mostrarAviso(mensajeRechazoPdf("no_pdf", nombre));
        continue;
      }
      if (archivo.size > LIMITE_PDF_BYTES) {
        mostrarAviso(mensajeRechazoPdf("demasiado_grande", nombre));
        continue;
      }
      const id = idAdjunto(nombre, archivo.size);
      if (adjuntosRef.current.some((a) => a.id === id && a.estado !== "error")) continue;
      setAdjuntos((lista) => [...lista, { id, nombre, estado: "extrayendo", detalle: "Leyendo PDF…" }]);
      try {
        const bytes = new Uint8Array(await archivo.arrayBuffer());
        if (!tieneFirmaPdfprimeros(bytes)) {
          actualizarAdjunto(id, { estado: "error", detalle: mensajeRechazoPdf("no_pdf", nombre) });
          continue;
        }
        const { extraerTextoPdf } = await import("@/lib/pdf");
        const extraido = await extraerTextoPdf(bytes, nombre);
        if (!tieneTextoAprovechable(extraido.textoPorPagina)) {
          actualizarAdjunto(id, { estado: "error", detalle: mensajeRechazoPdf("sin_texto", nombre) });
          continue;
        }
        const anio = extraido.anio ?? null;
        const base: AdjuntoPdf = {
          id,
          nombre,
          estado: "listo",
          paginas: extraido.paginas,
          anio,
          textoPorPagina: extraido.textoPorPagina,
          detalle: `${extraido.paginas} págs`
        };
        if (anio === null) {
          setAdjuntos((lista) =>
            lista.map((a) => (a.id === id ? { ...base, estado: "anio", detalle: "Indica el año del documento" } : a))
          );
          continue;
        }
        if (!anioVigente(anio, new Date())) {
          actualizarAdjunto(id, { estado: "error", detalle: mensajeRechazoPdf("antiguo", nombre) });
          continue;
        }
        setAdjuntos((lista) => lista.map((a) => (a.id === id ? base : a)));
        registrarFuentePdf({ ...base, textoPorPagina: extraido.textoPorPagina }, anio);
      } catch (error) {
        const motivo = (error as { motivo?: MotivoRechazoPdf } | null)?.motivo ?? "ilegible";
        actualizarAdjunto(id, { estado: "error", detalle: mensajeRechazoPdf(motivo, nombre) });
      }
    }
  }

  function quitarAdjunto(id: string) {
    setAdjuntos((lista) => lista.filter((a) => a.id !== id));
  }

  function confirmarAnioAdjunto(id: string, anio: number) {
    const adjunto = adjuntosRef.current.find((a) => a.id === id);
    if (!adjunto || adjunto.estado !== "anio") return;
    if (!anioVigente(anio, new Date())) {
      actualizarAdjunto(id, { estado: "error", detalle: mensajeRechazoPdf("antiguo", adjunto.nombre) });
      return;
    }
    const completo: AdjuntoPdf = { ...adjunto, anio };
    setAdjuntos((lista) => lista.map((a) => (a.id === id ? completo : a)));
    registrarFuentePdf(completo, anio);
  }

  const fuentesPdfParaEnvio = useCallback((mensaje: string) => {
    return adjuntosRef.current
      .filter((a) => a.estado === "listo" && a.textoPorPagina && a.tituloFuente)
      .map((a) => ({
        titulo: a.tituloFuente as string,
        paginas: a.paginas ?? 0,
        extractos: extractosParaChat(a.textoPorPagina as string[], mensaje)
      }))
      .filter((f) => f.extractos.length > 0);
  }, []);

  const limpiarAdjuntos = useCallback(() => setAdjuntos([]), []);

  return {
    adjuntosChips,
    adjuntarArchivos,
    quitarAdjunto,
    confirmarAnioAdjunto,
    fuentesPdfParaEnvio,
    limpiarAdjuntos
  };
}
