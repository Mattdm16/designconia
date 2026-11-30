"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Icono } from "@/components/Icono";
import type { NivelCatalogo } from "@/lib/catalogo";
import { filtrarEstadoPorArbol, listarArbolesProyecto } from "@/lib/mapaCurricular";
import type { EstadoGuardadoV3, ProyectoCurricular } from "@/lib/proyecto";
import { longitudBytesUtf8 } from "@/lib/utilidades";

const CUOTA_ESTIMADA_NAVEGADOR_BYTES = 5 * 1024 * 1024; // ~5 MB típicos por origen en localStorage

export type AccionDocumento = {
  etiqueta: string;
  onCopiar: () => void;
  onAbrirDocumentoFinal: () => void;
};

type CandidatoFusion = {
  origen: EstadoGuardadoV3;
  items: { nivel: NivelCatalogo; id: string; titulo: string }[];
};

export function ExportarRespaldoSeccion({
  proyecto,
  estadoCompleto,
  accionDocumento,
  hayExpediente,
  onCopiarExpediente,
  onDescargarExpedientePdf,
  onDescargarRespaldo,
  onDescargarRespaldoArbol,
  onRestaurarRespaldo,
  onLeerRespaldo,
  onImportarDocumento
}: {
  proyecto: ProyectoCurricular | null;
  estadoCompleto: EstadoGuardadoV3 | null;
  accionDocumento: AccionDocumento | null;
  hayExpediente: boolean;
  onCopiarExpediente: (subProyecto: ProyectoCurricular | null) => void;
  onDescargarExpedientePdf: (subProyecto: ProyectoCurricular | null) => void;
  onDescargarRespaldo: () => void;
  onDescargarRespaldoArbol?: (claveArbol: string) => void;
  onRestaurarRespaldo: (archivo: File) => void;
  onLeerRespaldo?: (archivo: File) => Promise<EstadoGuardadoV3 | null>;
  onImportarDocumento?: (origen: EstadoGuardadoV3, seleccion: { nivel: NivelCatalogo; id: string }) => boolean;
}) {
  const respaldoRef = useRef<HTMLInputElement | null>(null);
  const fusionRef = useRef<HTMLInputElement | null>(null);
  const [candidatoFusion, setCandidatoFusion] = useState<CandidatoFusion | null>(null);
  const [alcanceExpediente, setAlcanceExpediente] = useState<string>("todo");

  const arboles = useMemo(() => (proyecto ? listarArbolesProyecto(proyecto) : []), [proyecto]);

  const usoAlmacenamiento = useMemo(() => {
    if (!estadoCompleto) return null;
    try {
      const bytes = longitudBytesUtf8(JSON.stringify(estadoCompleto));
      const porcentaje = Math.min(100, Math.round((bytes / CUOTA_ESTIMADA_NAVEGADOR_BYTES) * 100));
      return {
        bytes,
        kb: Math.round(bytes / 1024),
        porcentaje,
        alto: porcentaje >= 70
      };
    } catch {
      return null;
    }
  }, [estadoCompleto]);

  const proyectoParaExpediente = useMemo(() => {
    if (!proyecto) return null;
    if (alcanceExpediente === "todo" || !estadoCompleto) return proyecto;
    return filtrarEstadoPorArbol(estadoCompleto, alcanceExpediente)?.estado.proyecto ?? proyecto;
  }, [proyecto, estadoCompleto, alcanceExpediente]);

  useEffect(() => {
    if (!candidatoFusion) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCandidatoFusion(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [candidatoFusion]);

  async function elegirArchivoFusion(archivo: File) {
    if (!onLeerRespaldo) return;
    const origen = await onLeerRespaldo(archivo);
    if (!origen) return;
    const items: CandidatoFusion["items"] = [
      ...origen.proyecto.marcos.map((m) => ({
        nivel: "macro" as const,
        id: m.id,
        titulo: m.nombre.trim() || "Marco sin nombre"
      })),
      ...origen.proyecto.programas.map((p) => ({
        nivel: "meso" as const,
        id: p.id,
        titulo: p.nombre.trim() || "Programa sin nombre"
      })),
      ...origen.proyecto.asignaturas.map((a) => ({
        nivel: "micro" as const,
        id: a.id,
        titulo: a.microcurriculo.ident.asignatura.trim() || "Asignatura sin nombre"
      }))
    ];
    setCandidatoFusion({ origen, items });
  }

  return (
    <div className="space-y-3">
      {accionDocumento && (
        <section
          aria-label={`Documento en trabajo: ${accionDocumento.etiqueta}`}
          className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
        >
          <h2 className="font-display text-[13px] font-semibold tracking-tight">
            Documento en trabajo · {accionDocumento.etiqueta}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={accionDocumento.onCopiar}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="copiar" className="h-3.5 w-3.5" /> Copiar Markdown
            </button>
            <button
              type="button"
              onClick={accionDocumento.onAbrirDocumentoFinal}
              className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
            >
              <Icono nombre="libro" className="h-3.5 w-3.5" /> Documento final (PDF / Word)
            </button>
          </div>
        </section>
      )}

      {hayExpediente && (
        <section
          aria-label="Expediente curricular conjunto"
          className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
        >
          <h2 className="font-display text-[13px] font-semibold tracking-tight">Expediente</h2>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-black/55">
            Exporta todo el proyecto o elige un único árbol curricular (un marco con sus programas y asignaturas).
          </p>

          {arboles.length > 1 && (
            <label className="mt-2 flex w-full max-w-2xl items-center gap-2">
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-black/45">
                Alcance:
              </span>
              <select
                value={alcanceExpediente}
                onChange={(e) => setAlcanceExpediente(e.target.value)}
                aria-label="Alcance del expediente a exportar"
                className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-2.5 py-1 text-[12px] focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
              >
                <option value="todo">Todo el proyecto ({arboles.length} árboles)</option>
                {arboles.map((a) => (
                  <option key={a.clave} value={a.clave}>
                    Solo: {a.titulo} ({a.subtitulo})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopiarExpediente(proyectoParaExpediente)}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="copiar" className="h-3.5 w-3.5" /> Copiar Markdown
            </button>
            <button
              type="button"
              onClick={() => onDescargarExpedientePdf(proyectoParaExpediente)}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="descargar" className="h-3.5 w-3.5" /> Descargar PDF del expediente
            </button>
            {alcanceExpediente !== "todo" && onDescargarRespaldoArbol && (
              <button
                type="button"
                onClick={() => onDescargarRespaldoArbol(alcanceExpediente)}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
              >
                <Icono nombre="descargar" className="h-3.5 w-3.5" /> Respaldo JSON de este árbol
              </button>
            )}
          </div>
        </section>
      )}

      <section
        aria-label="Copia de respaldo"
        className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
      >
        <h2 className="font-display text-[13px] font-semibold tracking-tight">Respaldo completo e importación</h2>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-black/55">
          Descarga una copia JSON del proyecto, restaura todo o importa un solo documento sin sobrescribir lo actual.
        </p>
        {usoAlmacenamiento && (
          <div className="mt-2 rounded-xl border border-black/[0.07] bg-white/80 px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-black/75">
                Espacio usado en navegador: {usoAlmacenamiento.kb} KB de 5,120 KB ({usoAlmacenamiento.porcentaje}%)
              </span>
              {usoAlmacenamiento.alto && (
                <span className="font-semibold text-terracotta">Espacio alto — respalda pronto</span>
              )}
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
              <div
                className={`h-full rounded-full transition-all ${
                  usoAlmacenamiento.alto ? "bg-terracotta" : "bg-rainfall"
                }`}
                style={{ width: `${Math.max(2, usoAlmacenamiento.porcentaje)}%` }}
              />
            </div>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {proyecto && (
            <button
              type="button"
              onClick={onDescargarRespaldo}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="descargar" className="h-3.5 w-3.5" /> Descargar copia completa
            </button>
          )}
          <button
            type="button"
            onClick={() => respaldoRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
          >
            <Icono nombre="subir" className="h-3.5 w-3.5" /> Restaurar copia
          </button>
          {onLeerRespaldo && onImportarDocumento && (
            <button
              type="button"
              onClick={() => fusionRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="mas" className="h-3.5 w-3.5" /> Importar un documento
            </button>
          )}
          <input
            ref={respaldoRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const archivo = e.target.files?.[0];
              e.target.value = "";
              if (archivo) onRestaurarRespaldo(archivo);
            }}
          />
          <input
            ref={fusionRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const archivo = e.target.files?.[0];
              e.target.value = "";
              if (archivo) void elegirArchivoFusion(archivo);
            }}
          />
        </div>

        {candidatoFusion && (
          <div className="mt-2.5 rounded-xl border border-black/10 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold">Elige un documento para importar sin sobrescribir:</p>
              <button
                type="button"
                onClick={() => setCandidatoFusion(null)}
                className="rounded-full px-2 py-0.5 text-[11px] text-black/50 hover:text-black"
              >
                Cerrar
              </button>
            </div>
            {candidatoFusion.items.length === 0 ? (
              <p className="mt-1.5 text-[11.5px] text-black/50">Ese respaldo no contiene documentos para importar.</p>
            ) : (
              <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                {candidatoFusion.items.map((item) => (
                  <li
                    key={`${item.nivel}:${item.id}`}
                    className="flex items-center gap-2 rounded-lg border border-black/[0.06] px-2.5 py-1.5"
                  >
                    <span className="shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-black/55">
                      {item.nivel === "macro" ? "Marco" : item.nivel === "meso" ? "Programa" : "Asignatura"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{item.titulo}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onImportarDocumento?.(candidatoFusion.origen, { nivel: item.nivel, id: item.id })) {
                          setCandidatoFusion(null);
                        }
                      }}
                      className="shrink-0 rounded-full bg-terracotta px-2.5 py-1 text-[11px] font-medium text-papel hover:bg-redwood"
                    >
                      Importar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
