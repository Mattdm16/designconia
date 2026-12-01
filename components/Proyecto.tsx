"use client";

import { useEffect, useState } from "react";

import { BotonTema } from "@/components/BotonTema";
import { Icono, type NombreIcono } from "@/components/Icono";
import { AjustesSeccion } from "@/components/proyecto/AjustesSeccion";
import { DocumentosSeccion } from "@/components/proyecto/DocumentosSeccion";
import {
  ExportarRespaldoSeccion,
  type AccionDocumento
} from "@/components/proyecto/ExportarRespaldoSeccion";
import { MapaArbolGrafico } from "@/components/proyecto/MapaArbolGrafico";
import type { EntradaConfigIA } from "@/hooks/useClaveIA";
import type { EstadoSyncNube, ModoAuthNube } from "@/hooks/useNube";
import type { NivelCatalogo } from "@/lib/catalogo";
import type { ConfigIASesion } from "@/lib/clave";
import type { ResumenProyectoNube } from "@/lib/nube";
import type { EstadoGuardadoV3, ProyectoCurricular } from "@/lib/proyecto";

export type { AccionDocumento };
export type PestanaProyecto = "documentos" | "mapa" | "exportar" | "ajustes";

let ultimaPestanaProyecto: PestanaProyecto = "documentos";

const PESTANAS: { id: PestanaProyecto; etiqueta: string; descripcion: string; icono: NombreIcono }[] = [
  { id: "documentos", etiqueta: "Documentos", descripcion: "Catálogo ordenado, filtros y búsqueda", icono: "carpeta" },
  { id: "mapa", etiqueta: "Mapa gráfico", descripcion: "Árbol de conexiones por marco o programa", icono: "mapa" },
  { id: "exportar", etiqueta: "Exportar y respaldos", descripcion: "PDF, Word, Markdown e importación", icono: "descargar" },
  { id: "ajustes", etiqueta: "Configuración", descripcion: "Nube, clave IA y reinicio", icono: "ajustar" }
];

/**
 * Espacio «Proyecto»: dividido en 4 secciones (Documentos, Mapa gráfico,
 * Exportar y respaldos, Configuración) para manejar proyectos grandes sin
 * perderse en una lista larga. Inicia siempre en Documentos y recuerda la
 * última pestaña dentro de la sesión.
 */
export function ProyectoHub({
  proyecto,
  estadoCompleto,
  accionDocumento,
  hayExpediente,
  onCopiarExpediente,
  onDescargarExpedientePdf,
  onAbrir,
  onAbrirDocumentoFinal,
  onNuevoDocumento,
  onDuplicar,
  onFinalizar,
  onEliminar,
  onDescargarRespaldo,
  onDescargarRespaldoArbol,
  onRestaurarRespaldo,
  onLeerRespaldo,
  onImportarDocumento,
  nubeLista,
  nubeEmail,
  nubeOcupado,
  nubeMensaje,
  proyectosNube,
  proyectoActivoId,
  proyectoActivoNombre,
  estadoSync,
  onAbrirAuth,
  onSalirNube,
  onRefrescarNube,
  onCrearProyectoNube,
  onAbrirProyectoNube,
  onGuardarAhoraNube,
  onRecargarRemotoNube,
  onRenombrarProyectoNube,
  onEliminarProyectoNube,
  pestanaSolicitada,
  estadoAsistente,
  asistenteFalla,
  hayClave,
  configIA,
  onGuardarClave,
  onBorrarClave,
  temaOscuro,
  onCambiarTema,
  hayAlgoQueBorrar,
  alcanceBloqueado,
  onEmpezarDeCero,
  onVolver
}: {
  proyecto: ProyectoCurricular | null;
  estadoCompleto: EstadoGuardadoV3 | null;
  accionDocumento: AccionDocumento | null;
  hayExpediente: boolean;
  onCopiarExpediente: (subProyecto: ProyectoCurricular | null) => void;
  onDescargarExpedientePdf: (subProyecto: ProyectoCurricular | null) => void;
  onAbrir: (nivel: NivelCatalogo, id: string) => void;
  onAbrirDocumentoFinal?: (nivel: NivelCatalogo, id: string) => void;
  onNuevoDocumento?: (nivel: NivelCatalogo) => void;
  onDuplicar: (nivel: NivelCatalogo, id: string) => void;
  onFinalizar: (nivel: NivelCatalogo, id: string, valor: boolean) => void;
  onEliminar?: (nivel: NivelCatalogo, id: string) => void;
  onDescargarRespaldo: () => void;
  onDescargarRespaldoArbol?: (claveArbol: string) => void;
  onRestaurarRespaldo: (archivo: File) => void;
  onLeerRespaldo?: (archivo: File) => Promise<EstadoGuardadoV3 | null>;
  onImportarDocumento?: (origen: EstadoGuardadoV3, seleccion: { nivel: NivelCatalogo; id: string }) => boolean;
  nubeLista: boolean;
  nubeEmail: string | null;
  nubeOcupado: boolean;
  nubeMensaje: string | null;
  proyectosNube: ResumenProyectoNube[];
  proyectoActivoId: string | null;
  proyectoActivoNombre: string | null;
  estadoSync: EstadoSyncNube;
  onAbrirAuth: (modo: ModoAuthNube) => void;
  onSalirNube: () => void;
  onRefrescarNube: () => void;
  onCrearProyectoNube: (nombre: string, usarTrabajoActual: boolean) => void;
  onAbrirProyectoNube: (id: string) => void;
  onGuardarAhoraNube: (opciones?: { forzar?: boolean; nombre?: string }) => void;
  onRecargarRemotoNube: () => void;
  onRenombrarProyectoNube: (id: string, nuevoNombre: string) => Promise<boolean>;
  onEliminarProyectoNube: (id: string) => void;
  pestanaSolicitada?: { id: PestanaProyecto; seq: number } | null;
  estadoAsistente: string;
  asistenteFalla: boolean;
  hayClave: boolean;
  configIA?: ConfigIASesion | null;
  onGuardarClave: (clave: EntradaConfigIA) => boolean | void;
  onBorrarClave: () => void;
  temaOscuro: boolean;
  onCambiarTema: () => void;
  hayAlgoQueBorrar: boolean;
  alcanceBloqueado: boolean;
  onEmpezarDeCero: () => void;
  onVolver: () => void;
}) {
  const [pestana, setPestana] = useState<PestanaProyecto>(() => ultimaPestanaProyecto);
  const [claveArbolMapa, setClaveArbolMapa] = useState<string | null>(null);

  useEffect(() => {
    if (!pestanaSolicitada) return;
    ultimaPestanaProyecto = pestanaSolicitada.id;
    setPestana(pestanaSolicitada.id);
  }, [pestanaSolicitada]);

  function cambiarPestana(p: PestanaProyecto) {
    ultimaPestanaProyecto = p;
    setPestana(p);
  }

  const anchoContenedor = pestana === "mapa" ? "max-w-[1080px]" : "max-w-[780px]";

  return (
    <div
      className={`relative z-10 mx-auto flex min-h-0 w-full ${anchoContenedor} flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-6 sm:py-4`}
    >
      {/* Cabecera */}
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onVolver}
          title="Volver al chat y la ficha, sin perder nada"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-crema/95 px-3 py-1.5 text-xs font-medium text-black/70 hover:border-black/25 hover:text-black"
        >
          <Icono nombre="flecha" className="h-3.5 w-3.5 rotate-180" /> Volver al trabajo
        </button>
        <div className="min-w-0 flex-1 pl-1">
          <h1 className="font-display text-[16px] font-semibold leading-tight tracking-tight">Proyecto</h1>
        </div>
        <BotonTema oscuro={temaOscuro} onCambiar={onCambiarTema} />
      </div>

      {/* Barra de 4 secciones */}
      <nav
        aria-label="Secciones del espacio Proyecto"
        className="flex shrink-0 flex-wrap gap-1.5 rounded-[18px] border border-white/60 bg-crema/90 p-1.5 shadow-tarjeta"
      >
        {PESTANAS.map((tab) => {
          const activa = pestana === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => cambiarPestana(tab.id)}
              aria-current={activa ? "page" : undefined}
              title={tab.descripcion}
              className={`inline-flex flex-1 basis-32 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-medium transition-colors ${
                activa ? "bg-terracotta text-papel shadow-sm" : "text-black/75 hover:bg-black/[0.05] hover:text-black"
              }`}
            >
              <Icono nombre={tab.icono} className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.etiqueta}</span>
              {tab.id === "ajustes" && asistenteFalla && (
                <span className="h-2 w-2 rounded-full bg-terracotta" aria-label="Asistente requiere atención" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Contenido de la pestaña activa */}
      {pestana === "documentos" && (
        <DocumentosSeccion
          proyecto={proyecto}
          onAbrir={onAbrir}
          onAbrirDocumentoFinal={onAbrirDocumentoFinal}
          onNuevoDocumento={onNuevoDocumento}
          onDuplicar={onDuplicar}
          onFinalizar={onFinalizar}
          onEliminar={onEliminar}
        />
      )}

      {pestana === "mapa" &&
        (proyecto ? (
          <MapaArbolGrafico
            proyecto={proyecto}
            claveArbol={claveArbolMapa}
            onCambiarArbol={setClaveArbolMapa}
            onAbrir={onAbrir}
            onAbrirDocumentoFinal={onAbrirDocumentoFinal}
            onDuplicar={onDuplicar}
          />
        ) : (
          <section className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-8 text-center shadow-tarjeta">
            <p className="text-[13px] font-medium text-black/65">Todavía no hay documentos para graficar.</p>
          </section>
        ))}

      {pestana === "exportar" && (
        <ExportarRespaldoSeccion
          proyecto={proyecto}
          estadoCompleto={estadoCompleto}
          accionDocumento={accionDocumento}
          hayExpediente={hayExpediente}
          onCopiarExpediente={onCopiarExpediente}
          onDescargarExpedientePdf={onDescargarExpedientePdf}
          onDescargarRespaldo={onDescargarRespaldo}
          onDescargarRespaldoArbol={onDescargarRespaldoArbol}
          onRestaurarRespaldo={onRestaurarRespaldo}
          onLeerRespaldo={onLeerRespaldo}
          onImportarDocumento={onImportarDocumento}
        />
      )}

      {pestana === "ajustes" && (
        <AjustesSeccion
          temaOscuro={temaOscuro}
          onAlternarTema={onCambiarTema}
          nubeLista={nubeLista}
          nubeEmail={nubeEmail}
          nubeOcupado={nubeOcupado}
          nubeMensaje={nubeMensaje}
          proyectosNube={proyectosNube}
          proyectoActivoId={proyectoActivoId}
          proyectoActivoNombre={proyectoActivoNombre}
          estadoSync={estadoSync}
          onAbrirAuth={onAbrirAuth}
          onSalirNube={onSalirNube}
          onRefrescarNube={onRefrescarNube}
          onCrearProyectoNube={onCrearProyectoNube}
          onAbrirProyectoNube={onAbrirProyectoNube}
          onGuardarAhoraNube={onGuardarAhoraNube}
          onRecargarRemotoNube={onRecargarRemotoNube}
          onRenombrarProyectoNube={onRenombrarProyectoNube}
          onEliminarProyectoNube={onEliminarProyectoNube}
          estadoAsistente={estadoAsistente}
          asistenteFalla={asistenteFalla}
          hayClave={hayClave}
          configIA={configIA}
          onGuardarClave={onGuardarClave}
          onBorrarClave={onBorrarClave}
          hayAlgoQueBorrar={hayAlgoQueBorrar}
          alcanceBloqueado={alcanceBloqueado}
          onEmpezarDeCero={onEmpezarDeCero}
        />
      )}
    </div>
  );
}
