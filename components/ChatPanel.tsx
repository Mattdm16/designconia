"use client";

import { Chat, type AdjuntoChip, type DocMenuItem } from "@/components/Chat";
import { Icono } from "@/components/Icono";
import type { ModuloActivo } from "@/hooks/useProyectoStore";
import type { ChatMensaje } from "@/lib/schema";

type Props = {
  variante: "limpio" | "lateral";
  mensajes: ChatMensaje[];
  enviando: boolean;
  error: string | null;
  sugerencias: string[];
  saludo: string;
  adjuntos: AdjuntoChip[];
  sugerenciasPdf?: string[];
  documentosMenu: DocMenuItem[];
  confirmacionNuevoDoc: {
    texto: string;
    nivel: ModuloActivo | null;
    porPdfDistinto?: boolean;
    docNombreActual?: string;
  } | null;
  deshabilitado: boolean;
  motivoDeshabilitado?: string;
  scrollRef: React.RefObject<HTMLDivElement>;
  puedeDeshacerIA: boolean;
  onDeshacerTurnoIA: () => void;
  onEnviar: (texto: string) => void;
  onDetener: () => void;
  onReintentar: () => void;
  onQuitarAdjunto: (id: string) => void;
  onConfirmarAnio: (id: string, anio: number) => void;
  onNuevoDocumento: () => void;
  onAbrirDocumento: (nivel: DocMenuItem["nivel"], id: string) => void;
  onAdjuntar: (archivos: File[]) => void;
  onConfirmarNuevoDoc: () => void;
  onAplicarEnDocActual?: () => void;
  onCancelarNuevoDoc: () => void;
  onOcultar?: () => void;
};

/** Riel o lienzo de conversación con acceso a deshacer el último turno IA. */
export function ChatPanel({
  variante,
  mensajes,
  enviando,
  error,
  sugerencias,
  saludo,
  adjuntos,
  sugerenciasPdf = [],
  documentosMenu,
  confirmacionNuevoDoc,
  deshabilitado,
  motivoDeshabilitado,
  scrollRef,
  puedeDeshacerIA,
  onDeshacerTurnoIA,
  onEnviar,
  onDetener,
  onReintentar,
  onQuitarAdjunto,
  onConfirmarAnio,
  onNuevoDocumento,
  onAbrirDocumento,
  onAdjuntar,
  onConfirmarNuevoDoc,
  onAplicarEnDocActual,
  onCancelarNuevoDoc,
  onOcultar
}: Props) {
  const etiquetaNivel =
    confirmacionNuevoDoc?.nivel === "macro"
      ? "Marco educativo"
      : confirmacionNuevoDoc?.nivel === "meso"
        ? "Programa académico"
        : confirmacionNuevoDoc?.nivel === "micro"
          ? "Microcurrículo"
          : null;

  const cuerpoChat = (
    <Chat
      mensajes={mensajes}
      enviando={enviando}
      error={error}
      onEnviar={onEnviar}
      onDetener={onDetener}
      onReintentar={onReintentar}
      sugerencias={sugerencias}
      saludo={saludo}
      variante={variante}
      adjuntos={adjuntos}
      sugerenciasPdf={sugerenciasPdf}
      onQuitarAdjunto={onQuitarAdjunto}
      onConfirmarAnio={onConfirmarAnio}
      menu={{
        documentos: documentosMenu,
        onNuevoDocumento,
        onAbrirDocumento,
        onAdjuntar
      }}
      confirmacionNuevoDoc={
        confirmacionNuevoDoc
          ? {
              texto: confirmacionNuevoDoc.texto,
              nivelLabel: etiquetaNivel,
              porPdfDistinto: confirmacionNuevoDoc.porPdfDistinto,
              docNombreActual: confirmacionNuevoDoc.docNombreActual
            }
          : null
      }
      onConfirmarNuevoDoc={onConfirmarNuevoDoc}
      onAplicarEnDocActual={onAplicarEnDocActual}
      onCancelarNuevoDoc={onCancelarNuevoDoc}
      deshabilitado={deshabilitado}
      motivoDeshabilitado={motivoDeshabilitado}
      scrollRef={scrollRef}
    />
  );

  if (variante === "limpio") return cuerpoChat;

  return (
    <aside
      className="relative z-10 flex max-h-[38vh] min-h-[10rem] shrink-0 flex-col overflow-hidden rounded-[18px] border border-white/60 bg-crema/70 p-2.5 shadow-tarjeta xl:h-full xl:max-h-full xl:min-h-0 xl:w-[390px] 2xl:w-[440px]"
      aria-label="Asistente"
    >
      <div className="flex shrink-0 items-center gap-2 px-1 pb-1.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sow text-papel">
          <Icono nombre="chispa" className="h-3.5 w-3.5" />
        </span>
        <span className="font-display text-sm font-semibold tracking-tight">DesignConia</span>
        {puedeDeshacerIA && (
          <button
            type="button"
            onClick={onDeshacerTurnoIA}
            disabled={enviando}
            title="Revertir el último cambio generado por el asistente"
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-black/15 bg-white px-2.5 py-1 text-[12px] font-medium text-black/75 hover:border-black/30 disabled:opacity-40"
          >
            <Icono nombre="deshacer" className="h-3.5 w-3.5" /> Deshacer turno
          </button>
        )}
        {onOcultar && (
          <button
            type="button"
            onClick={onOcultar}
            aria-label="Ocultar el chat y dejar la ficha a pantalla completa"
            className={`${puedeDeshacerIA ? "" : "ml-auto "}inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/15 bg-white text-black/65 hover:border-black/30 hover:text-black`}
          >
            <Icono nombre="chevron" className="h-4 w-4 rotate-180" />
          </button>
        )}
      </div>

      {cuerpoChat}
    </aside>
  );
}
