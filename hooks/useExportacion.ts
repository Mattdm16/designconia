"use client";

import { useCallback } from "react";

import { expedienteAMarkdown, expedienteATexto } from "@/lib/exportarExpediente";
import { marcoATexto } from "@/lib/exportarMacroTexto";
import { programaATexto, type ContextoProgramaTexto } from "@/lib/exportarMesoTexto";
import { nombreArchivo, textoAPdf } from "@/lib/exportarPdf";
import { microcurriculoATexto } from "@/lib/exportarTexto";
import { marcoAMarkdown, microcurriculoAMarkdown, programaAMarkdown } from "@/lib/markdown";
import type {
  FuenteCurricular,
  MarcoEducativoInstitucional,
  ProgramaAcademico,
  ProyectoCurricular
} from "@/lib/proyecto";
import type { Microcurriculo } from "@/lib/schema";

/** Acciones de copia Markdown y descarga PDF en texto plano (expediente y niveles). */
export function useExportacion(mostrarAviso: (texto: string) => void) {
  const descargarTextoPdf = useCallback(
    (texto: string, base: string, etiqueta: string) => {
      try {
        const bytes = textoAPdf(texto);
        const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        const blob = new Blob([buffer], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = nombreArchivo(base, "pdf");
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        mostrarAviso(`No se pudo generar el PDF del ${etiqueta}. Prueba con «Copiar» y pégalo en un documento.`);
      }
    },
    [mostrarAviso]
  );

  const copiarTexto = useCallback(
    async (contenido: string, mensajeExito: string) => {
      try {
        await navigator.clipboard.writeText(contenido);
        mostrarAviso(mensajeExito);
      } catch {
        mostrarAviso("El navegador no permitió copiar al portapapeles.");
      }
    },
    [mostrarAviso]
  );

  const copiarMicro = useCallback(
    (micro: Microcurriculo | null) => {
      if (!micro) return Promise.resolve();
      return copiarTexto(microcurriculoAMarkdown(micro), "Microcurrículo copiado como Markdown, listo para pegar.");
    },
    [copiarTexto]
  );

  const descargarMicroPdf = useCallback(
    (micro: Microcurriculo | null) => {
      if (!micro) return;
      descargarTextoPdf(microcurriculoATexto(micro), micro.folio, "microcurrículo");
    },
    [descargarTextoPdf]
  );

  const copiarMarco = useCallback(
    (marco: MarcoEducativoInstitucional | null, fuentes: FuenteCurricular[]) => {
      if (!marco) return Promise.resolve();
      return copiarTexto(marcoAMarkdown(marco, fuentes), "Marco copiado como Markdown, listo para pegar.");
    },
    [copiarTexto]
  );

  const descargarMarcoPdf = useCallback(
    (marco: MarcoEducativoInstitucional | null, fuentes: FuenteCurricular[]) => {
      if (!marco) return;
      descargarTextoPdf(marcoATexto(marco, fuentes), marco.nombre || "marco", "marco");
    },
    [descargarTextoPdf]
  );

  const copiarPrograma = useCallback(
    (programa: ProgramaAcademico | null, ctx: ContextoProgramaTexto | null) => {
      if (!programa || !ctx) return Promise.resolve();
      return copiarTexto(programaAMarkdown(programa, ctx), "Programa copiado como Markdown, listo para pegar.");
    },
    [copiarTexto]
  );

  const descargarProgramaPdf = useCallback(
    (programa: ProgramaAcademico | null, ctx: ContextoProgramaTexto | null) => {
      if (!programa || !ctx) return;
      descargarTextoPdf(programaATexto(programa, ctx), programa.nombre || "programa", "programa");
    },
    [descargarTextoPdf]
  );

  const copiarExpediente = useCallback(
    (proyecto: ProyectoCurricular | null) => {
      if (!proyecto) return Promise.resolve();
      return copiarTexto(expedienteAMarkdown(proyecto), "Expediente copiado como Markdown, listo para pegar.");
    },
    [copiarTexto]
  );

  const descargarExpedientePdf = useCallback(
    (proyecto: ProyectoCurricular | null) => {
      if (!proyecto) return;
      descargarTextoPdf(expedienteATexto(proyecto), proyecto.nombre || "expediente", "expediente");
    },
    [descargarTextoPdf]
  );

  return {
    copiarMicro,
    descargarMicroPdf,
    copiarMarco,
    descargarMarcoPdf,
    copiarPrograma,
    descargarProgramaPdf,
    copiarExpediente,
    descargarExpedientePdf
  };
}
