"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ModuloActivo, useProyectoStore } from "@/hooks/useProyectoStore";
import type { SaludIA } from "@/hooks/useClaveIA";
import { textoLegible } from "@/lib/errores";
import { aplicarVistaMicroV3 } from "@/lib/estadoMicro";
import {
  mencionaOtroNivel,
  nivelPedidoEnTexto,
  parsearRespuestaInicio,
  pideNuevoDocumento
} from "@/lib/inicio";
import {
  agregarFuentesProyecto,
  fusionarMarco,
  parsearRespuestaMacro,
  pideRegistrarFuente,
  validarMarco
} from "@/lib/macro";
import { fusionarPrograma, parsearRespuestaMeso, validarPrograma } from "@/lib/meso";
import { guardarEstadoV3 } from "@/lib/persistencia";
import type { EstadoGuardadoV3 } from "@/lib/proyecto";
import {
  extraerMensajeParcial,
  folioNuevo,
  mergeMicrocurriculo,
  parsearRespuesta,
  validarMicrocurriculo,
  type ChatMensaje
} from "@/lib/schema";

type Store = ReturnType<typeof useProyectoStore>;

type MetaStream = { fin?: string | null; tokens?: number | null; vacio?: boolean; error?: string | null };

async function consumirStreamChat(
  res: Response,
  onParcial: (parcial: string) => void
): Promise<{ bruto: string; meta: MetaStream }> {
  const tipo = res.headers.get("content-type") ?? "";
  if (!res.ok || !tipo.includes("text/event-stream")) {
    if (res.status === 404) {
      throw new Error(
        `El servidor respondió 404 en ${res.url || "/api/chat"}. ` +
          "La petición no llegó al servidor de la app: comprueba que `npm run dev` esté corriendo en el puerto de esta pestaña y recarga con Ctrl+Shift+R."
      );
    }
    let motivo = `El asistente respondió ${res.status}.`;
    try {
      const j = (await res.json()) as unknown;
      const detalle = textoLegible(j);
      if (detalle) motivo = detalle;
    } catch {
      /* respuesta sin JSON: nos quedamos con el estado */
    }
    throw new Error(motivo);
  }

  const lector = res.body!.getReader();
  const decodificador = new TextDecoder();
  let buffer = "";
  let bruto = "";
  let meta: MetaStream = {};
  let cerradoPorServidor = false;
  let vioDone = false;

  const procesarEvento = (evento: string) => {
    for (const linea of evento.split("\n")) {
      if (!linea.startsWith("data:")) continue;
      const carga = linea.slice(5).trim();
      if (!carga) continue;
      if (carga === "[DONE]") {
        vioDone = true;
        continue;
      }
      try {
        const trozo = JSON.parse(carga) as { t?: string; meta?: MetaStream };
        if (trozo.t) bruto += trozo.t;
        if (trozo.meta) {
          meta = { ...meta, ...trozo.meta };
          if (trozo.meta.fin || trozo.meta.vacio || trozo.meta.error) {
            cerradoPorServidor = true;
          }
        }
      } catch {
        /* un trozo ilegible no invalida lo ya recibido */
      }
    }
    const parcial = extraerMensajeParcial(bruto);
    if (parcial) onParcial(parcial);
  };

  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    buffer += decodificador.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let corte: number;
    while ((corte = buffer.indexOf("\n\n")) !== -1) {
      const evento = buffer.slice(0, corte);
      buffer = buffer.slice(corte + 2);
      procesarEvento(evento);
    }
  }
  const cola = decodificador.decode().replace(/\r\n/g, "\n");
  if (cola) buffer += cola;
  let corteFinal: number;
  while ((corteFinal = buffer.indexOf("\n\n")) !== -1) {
    const evento = buffer.slice(0, corteFinal);
    buffer = buffer.slice(corteFinal + 2);
    procesarEvento(evento);
  }
  if (buffer.trim()) procesarEvento(buffer);

  if (!cerradoPorServidor && !vioDone) {
    throw new Error(
      "La conexión se cortó antes de que el asistente terminara de responder. " +
        "Suele pasar si el servidor se reinició mientras se generaba. Reintenta."
    );
  }
  return { bruto, meta };
}

function historialReciente(hilo: ChatMensaje[], crudo?: string): { role: string; content: string }[] {
  const historia: { role: string; content: string }[] = [];
  if (crudo) historia.push({ role: "assistant", content: crudo });
  for (const m of hilo.slice(-8)) {
    historia.push({ role: m.role === "usuario" ? "user" : "assistant", content: m.texto });
  }
  return historia;
}

function resumenDocumentosProyecto(proyecto: EstadoGuardadoV3["proyecto"] | null) {
  if (!proyecto) return [];
  return [
    ...proyecto.marcos.map((m) => ({ nivel: "macro" as const, nombre: m.nombre })),
    ...proyecto.programas.map((p) => ({ nivel: "meso" as const, nombre: p.nombre })),
    ...proyecto.asignaturas.map((a) => ({
      nivel: "micro" as const,
      nombre: a.microcurriculo.ident.asignatura
    }))
  ];
}

/** Orquestador único de conversación IA en streaming across Micro, Macro, Meso e Inicio. */
export function useChatCurricular({
  store,
  saludRef,
  cabecerasIA,
  fuentesPdfParaEnvio,
  limpiarAdjuntos,
  mostrarAviso,
  setPildoraBorrador,
  setChatVisible
}: {
  store: Store;
  saludRef: React.MutableRefObject<SaludIA | null>;
  cabecerasIA: () => Record<string, string>;
  fuentesPdfParaEnvio: (mensaje: string) => { titulo: string; paginas: number; extractos: string[] }[];
  limpiarAdjuntos: () => void;
  mostrarAviso: (texto: string) => void;
  setPildoraBorrador: (v: boolean) => void;
  setChatVisible: (v: boolean) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmacionNuevoDoc, setConfirmacionNuevoDoc] = useState<{
    texto: string;
    nivel: ModuloActivo | null;
    porPdfDistinto?: boolean;
    docNombreActual?: string;
    pdfFirma?: string;
  } | null>(null);
  const [envioNuevoPendiente, setEnvioNuevoPendiente] = useState<{
    texto: string;
    destino: ModuloActivo | "inicio";
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const destinoInicioRef = useRef<ModuloActivo | null>(null);
  const pdfPermitidoEnDocRef = useRef<Set<string>>(new Set());
  const ultimaPeticion = useRef("");
  const ultimoErrorRef = useRef<{ motivo: string; fin: string | null; bruto: string } | null>(null);
  const reintentarVacio = useRef(false);

  useEffect(() => () => abortRef.current?.abort(), []);

  const resetChatUI = useCallback(() => {
    destinoInicioRef.current = null;
    pdfPermitidoEnDocRef.current.clear();
    ultimoErrorRef.current = null;
    reintentarVacio.current = false;
    setConfirmacionNuevoDoc(null);
    setEnvioNuevoPendiente(null);
    setError(null);
    limpiarAdjuntos();
  }, [limpiarAdjuntos]);

  /** Ejecuta un turno SSE parametrizado evitando repetir fetch/stream/error/retry. */
  const ejecutarTurno = useCallback(
    async ({
      texto,
      reintento,
      msgAbort,
      ponerMensajes,
      cuerpoPeticion,
      alCompletar,
      onReintentoVacio
    }: {
      texto: string;
      reintento?: boolean;
      msgAbort: string;
      ponerMensajes: (fn: (lista: ChatMensaje[]) => ChatMensaje[]) => void;
      cuerpoPeticion: () => Record<string, unknown>;
      alCompletar: (bruto: string, meta: MetaStream, idIA: string) => void;
      onReintentoVacio: () => void;
    }) => {
      const t = texto.trim();
      if (!t || enviando || !store.hidratado) return;
      if (store.scopeV3NoSoportadoRef.current) {
        setError("Este proyecto está en un módulo que esta página todavía no puede abrir. Sus datos permanecen intactos.");
        return;
      }
      if (saludRef.current && !saludRef.current.ia && saludRef.current.conexion === "sin_clave") {
        setError(saludRef.current.mensaje);
        return;
      }

      ultimaPeticion.current = t;
      setError(null);
      setEnviando(true);

      const idUsuario = `u${Date.now()}`;
      const idIA = `a${Date.now()}-b`;
      ponerMensajes((m) => [...m, { id: idUsuario, role: "usuario", texto: t }, { id: idIA, role: "asistente", texto: "" }]);

      const control = new AbortController();
      abortRef.current = control;
      let respuestaLlego = false;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: cabecerasIA(),
          signal: control.signal,
          body: JSON.stringify(cuerpoPeticion())
        });
        respuestaLlego = true;

        const { bruto, meta } = await consumirStreamChat(res, (parcial) =>
          ponerMensajes((m) => m.map((x) => (x.id === idIA ? { ...x, texto: parcial } : x)))
        );

        if (!bruto.trim() && !meta.error) {
          if (!reintento) {
            reintentarVacio.current = true;
            return;
          }
          throw new Error(
            "El asistente devolvió un turno vacío dos veces seguidas. Vuelve a intentarlo: si se repite, reformula la petición o continúa desde la ficha."
          );
        }

        alCompletar(bruto, meta, idIA);
      } catch (e) {
        const abortado = e instanceof DOMException && e.name === "AbortError";
        const falloDeRed = !abortado && !respuestaLlego;
        const motivo = abortado
          ? msgAbort
          : falloDeRed
            ? "No se pudo contactar al servidor de la app. Comprueba que `npm run dev` siga corriendo y recarga la página."
            : e instanceof Error
              ? e.message
              : "Ocurrió un error inesperado.";

        ponerMensajes((m) => m.map((x) => (x.id === idIA ? { ...x, texto: x.texto || motivo, incompleto: true } : x)));
        if (!abortado) setError(motivo);
      } finally {
        setEnviando(false);
        abortRef.current = null;
        if (reintentarVacio.current) {
          reintentarVacio.current = false;
          ponerMensajes((m) => m.filter((x) => x.id !== idUsuario && x.id !== idIA));
          window.setTimeout(onReintentoVacio, 0);
        }
      }
    },
    [enviando, store.hidratado, store.scopeV3NoSoportadoRef, saludRef, cabecerasIA]
  );

  const enviar = useCallback(
    async (texto: string, opciones?: { reintento?: boolean; textoEnvio?: string }) => {
      const t = texto.trim();
      const envio = (opciones?.textoEnvio ?? t).trim();
      await ejecutarTurno({
        texto: t,
        reintento: opciones?.reintento,
        msgAbort: "Detuviste la respuesta. El microcurrículo quedó como estaba.",
        ponerMensajes: store.setMensajes,
        cuerpoPeticion: () => ({
          mensaje: envio,
          microcurriculo: store.microRef.current,
          historia: historialReciente(store.mensajes, store.crudoRef.current),
          fuentesPdf: fuentesPdfParaEnvio(t)
        }),
        onReintentoVacio: () => void enviar(t, { reintento: true, textoEnvio: envio }),
        alCompletar: (bruto, meta, idIA) => {
          const resultado = parsearRespuesta(bruto, meta);
          if (!resultado.ok) {
            const causaReal = meta.error ? ` El proveedor reportó: ${meta.error}` : "";
            const motivo = resultado.motivo + causaReal;
            ultimoErrorRef.current = { motivo, fin: meta.fin ?? null, bruto };
            throw new Error(motivo);
          }
          ultimoErrorRef.current = null;
          store.setMensajes((m) => m.map((x) => (x.id === idIA ? { ...x, texto: resultado.mensaje } : x)));
          store.setSugerencias(resultado.sugerencias);
          store.setIntencion(resultado.intencion);
          store.setSeccionActiva(resultado.seccionActiva);
          store.setCrudoUltimo(bruto);
          store.crudoRef.current = bruto;

          if (resultado.borrador) {
            store.guardarSnapshotUndo("micro");
            const fusionado = mergeMicrocurriculo(store.microRef.current, {
              ...resultado.microcurriculo,
              folio: store.microRef.current?.folio ?? folioNuevo()
            });
            const problemas = validarMicrocurriculo(fusionado);
            const primero = store.microRef.current === null;
            store.microRef.current = fusionado;
            store.setMicro(fusionado);
            if (primero) {
              setPildoraBorrador(true);
              setChatVisible(true);
              // Si la IA nombró un programa existente del proyecto, vincularlo automáticamente.
              const progTexto = fusionado.ident.programa
                .trim()
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
              const programas = store.estadoV3Ref.current?.proyecto.programas ?? [];
              if (progTexto && progTexto !== "[por definir]" && programas.length > 0) {
                const coincidencias = programas.filter((p) => {
                  const nom = p.nombre.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  const cod = (p.codigo ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  return nom === progTexto || (Boolean(cod) && cod === progTexto);
                });
                if (coincidencias.length === 1) {
                  const idProg = coincidencias[0].id;
                  window.setTimeout(() => store.vincularProgramaDesdeMicro(idProg), 50);
                }
              }
            }
            // Detectar omisión silenciosa: el texto de la IA afirma haber creado secciones que siguen vacías.
            const msgBajo = resultado.mensaje.toLowerCase();
            const faltantesDeclaradas: string[] = [];
            if (/\bevaluaci[oó]n\b|\bcortes?\b/.test(msgBajo) && fusionado.evaluacion.cortes.length === 0) {
              faltantesDeclaradas.push("Evaluación");
            }
            if (/\bmetodolog[ií]a\b|\bestrategias?\b/.test(msgBajo) && fusionado.metodologia.estrategias.length === 0) {
              faltantesDeclaradas.push("Metodología");
            }
            if (
              /\bbibliograf[ií]a\b|\breferencias?\b/.test(msgBajo) &&
              fusionado.bibliografia.obligatorias.length === 0 &&
              fusionado.bibliografia.complementarias.length === 0
            ) {
              faltantesDeclaradas.push("Bibliografía");
            }
            if (/\bsesiones?\b|\bsecuencia\b/.test(msgBajo) && /\b(agreg|gener|inclu|arm|cre|listo)\b/.test(msgBajo) && fusionado.secuencia.sesiones.length === 0) {
              faltantesDeclaradas.push("Secuencia didáctica");
            }
            if (faltantesDeclaradas.length > 0) {
              mostrarAviso(
                `Aviso: el asistente mencionó ${faltantesDeclaradas.join(", ")}, pero esa sección llegó vacía en el borrador. Pídela por separado.`
              );
            } else if (problemas.length) {
              mostrarAviso(problemas.join(" "));
            }
          }
        }
      });
    },
    [ejecutarTurno, store, fuentesPdfParaEnvio, mostrarAviso, setPildoraBorrador, setChatVisible]
  );

  const enviarMacro = useCallback(
    async (texto: string, opciones?: { reintento?: boolean; textoEnvio?: string }) => {
      const t = texto.trim();
      const envio = (opciones?.textoEnvio ?? t).trim();
      await ejecutarTurno({
        texto: t,
        reintento: opciones?.reintento,
        msgAbort: "Detuviste la respuesta. El marco quedó como estaba.",
        ponerMensajes: store.setMensajesMacro,
        cuerpoPeticion: () => ({
          mensaje: envio,
          modulo: "macro",
          marco: store.marcoRef.current,
          fuentes: store.fuentesRef.current.map((f) => ({ id: f.id, titulo: f.titulo })),
          historia: historialReciente(store.mensajesMacro, store.crudoMacroRef.current),
          fuentesPdf: fuentesPdfParaEnvio(t)
        }),
        onReintentoVacio: () => void enviarMacro(t, { reintento: true, textoEnvio: envio }),
        alCompletar: (bruto, meta, idIA) => {
          const resultado = parsearRespuestaMacro(
            bruto,
            store.marcoRef.current,
            meta,
            store.fuentesRef.current.map((f) => f.id)
          );
          if (!resultado.ok) {
            const causaReal = meta.error ? ` El proveedor reportó: ${meta.error}` : "";
            const motivo = resultado.motivo + causaReal;
            ultimoErrorRef.current = { motivo, fin: meta.fin ?? null, bruto };
            throw new Error(motivo);
          }
          ultimoErrorRef.current = null;
          store.setMensajesMacro((m) => m.map((x) => (x.id === idIA ? { ...x, texto: resultado.mensaje } : x)));
          store.setSugerenciasMacro(resultado.sugerencias);
          store.setIntencionMacro(resultado.intencion);
          store.setSeccionActivaMacro(resultado.seccionActiva);
          store.setCrudoMacro(bruto);
          store.crudoMacroRef.current = bruto;

          if (resultado.borrador) {
            store.guardarSnapshotUndo("macro");
            const fusionado = fusionarMarco(store.marcoRef.current, resultado.marco);
            const problemas = validarMarco(fusionado);
            const primero = store.marcoRef.current === null;
            store.setMarco(fusionado);
            if (pideRegistrarFuente(t) && resultado.fuentes.length > 0) {
              const combinadas = agregarFuentesProyecto(store.fuentesRef.current, resultado.fuentes);
              if (combinadas.length > store.fuentesRef.current.length) store.setFuentes(combinadas);
            } else if (pideRegistrarFuente(t)) {
              mostrarAviso(
                "No pude registrar la fuente desde el chat porque no trajo datos suficientes. Usa «Añadir fuente» en la sección Fuentes."
              );
            }
            if (primero) {
              setPildoraBorrador(true);
              setChatVisible(true);
            }
            if (problemas.length) mostrarAviso(problemas.join(" "));
          }
        }
      });
    },
    [ejecutarTurno, store, fuentesPdfParaEnvio, mostrarAviso, setPildoraBorrador, setChatVisible]
  );

  const enviarMeso = useCallback(
    async (texto: string, opciones?: { reintento?: boolean; textoEnvio?: string }) => {
      const t = texto.trim();
      const envio = (opciones?.textoEnvio ?? t).trim();
      const marcosDisponibles =
        store.estadoV3Ref.current?.proyecto.marcos.map((m) => ({ id: m.id, nombre: m.nombre })) ?? [];
      await ejecutarTurno({
        texto: t,
        reintento: opciones?.reintento,
        msgAbort: "Detuviste la respuesta. El programa quedó como estaba.",
        ponerMensajes: store.setMensajesMeso,
        cuerpoPeticion: () => ({
          mensaje: envio,
          modulo: "meso",
          programa: store.programaRef.current,
          marcos: marcosDisponibles,
          historia: historialReciente(store.mensajesMeso, store.crudoMesoRef.current),
          fuentesPdf: fuentesPdfParaEnvio(t)
        }),
        onReintentoVacio: () => void enviarMeso(t, { reintento: true, textoEnvio: envio }),
        alCompletar: (bruto, meta, idIA) => {
          const resultado = parsearRespuestaMeso(
            bruto,
            store.programaRef.current,
            marcosDisponibles.map((m) => m.id),
            meta
          );
          if (!resultado.ok) {
            const causaReal = meta.error ? ` El proveedor reportó: ${meta.error}` : "";
            const motivo = resultado.motivo + causaReal;
            ultimoErrorRef.current = { motivo, fin: meta.fin ?? null, bruto };
            throw new Error(motivo);
          }
          ultimoErrorRef.current = null;
          store.setMensajesMeso((m) => m.map((x) => (x.id === idIA ? { ...x, texto: resultado.mensaje } : x)));
          store.setSugerenciasMeso(resultado.sugerencias);
          store.setIntencionMeso(resultado.intencion);
          store.setSeccionActivaMeso(resultado.seccionActiva);
          store.setCrudoMeso(bruto);
          store.crudoMesoRef.current = bruto;

          if (resultado.borrador) {
            store.guardarSnapshotUndo("meso");
            const fusionado = fusionarPrograma(store.programaRef.current, resultado.programa);
            const problemas = validarPrograma(fusionado);
            const primero = store.programaRef.current === null;
            store.setPrograma(fusionado);
            if (resultado.marcoPrincipalId !== null) store.setVinculoMarcoId(resultado.marcoPrincipalId);
            if (primero) {
              setPildoraBorrador(true);
              setChatVisible(true);
            }
            if (problemas.length) mostrarAviso(problemas.join(" "));
          }
        }
      });
    },
    [ejecutarTurno, store, fuentesPdfParaEnvio, mostrarAviso, setPildoraBorrador, setChatVisible]
  );

  const enviarInicio = useCallback(
    async (texto: string, opciones?: { reintento?: boolean; textoEnvio?: string }) => {
      const t = texto.trim();
      const envio = (opciones?.textoEnvio ?? t).trim();
      await ejecutarTurno({
        texto: t,
        reintento: opciones?.reintento,
        msgAbort: "Detuviste la respuesta. Sigues donde estabas.",
        ponerMensajes: store.setMensajes,
        cuerpoPeticion: () => {
          const fuentesPdf = fuentesPdfParaEnvio(t);
          const docs = resumenDocumentosProyecto(store.estadoV3Ref.current?.proyecto ?? null);
          const bajo = t.toLowerCase();
          const documentos =
            fuentesPdf.length > 0
              ? docs.filter((d) => d.nombre.trim().length >= 3 && bajo.includes(d.nombre.trim().toLowerCase()))
              : docs;
          return {
            mensaje: envio,
            modulo: "inicio",
            documentos,
            historia: historialReciente(store.mensajes, store.crudoRef.current),
            fuentesPdf
          };
        },
        onReintentoVacio: () => void enviarInicio(t, { reintento: true, textoEnvio: envio }),
        alCompletar: (bruto, meta, idIA) => {
          const resultado = parsearRespuestaInicio(bruto, meta);
          if (!resultado.ok) {
            const causaReal = meta.error ? ` El proveedor reportó: ${meta.error}` : "";
            const motivo = resultado.motivo + causaReal;
            ultimoErrorRef.current = { motivo, fin: meta.fin ?? null, bruto };
            throw new Error(motivo);
          }
          ultimoErrorRef.current = null;
          const iaFinal: ChatMensaje = { id: idIA, role: "asistente", texto: resultado.mensaje };
          store.setMensajes((m) => m.map((x) => (x.id === idIA ? iaFinal : x)));
          store.setSugerencias(resultado.sugerencias);
          store.setCrudoUltimo(bruto);
          store.crudoRef.current = bruto;

          if (resultado.destino !== "aclarar") {
            const msgUsuario: ChatMensaje = { id: `u${Date.now()}`, role: "usuario", texto: t };
            const transferencia: ChatMensaje[] = [...store.mensajes, msgUsuario, iaFinal];
            let base = store.guardarVistaActual() ?? store.estadoV3Ref.current;
            if (!base) {
              base = aplicarVistaMicroV3(
                null,
                {
                  microcurriculo: null,
                  mensajes: transferencia,
                  sugerencias: resultado.sugerencias,
                  intencion: "entender",
                  seccionActiva: null,
                  crudo: bruto
                },
                store.idProyectoActual()
              );
            }
            store.setModuloActivo(resultado.destino);
            destinoInicioRef.current = resultado.destino === "micro" ? "micro" : null;
            if (resultado.destino !== "micro") {
              const scopeId = `${resultado.destino}:sin-documento`;
              const conSeleccion: EstadoGuardadoV3 = {
                ...base,
                conversaciones: {
                  ...base.conversaciones,
                  [scopeId]: {
                    scopeId,
                    modulo: resultado.destino,
                    documentoId: null,
                    mensajes: transferencia,
                    sugerencias: resultado.sugerencias,
                    intencion: "entender",
                    seccionActiva: null,
                    crudo: bruto
                  }
                },
                seleccion: { modulo: resultado.destino, documentoId: null }
              };
              store.estadoV3Ref.current = conSeleccion;
              if (resultado.destino === "macro") store.mostrarVistaMacro(conSeleccion);
              else store.recargarMeso(conSeleccion);
              const guardado = guardarEstadoV3(window.localStorage, conSeleccion);
              if (guardado.ok) store.estadoV3Ref.current = guardado.estado;
              store.setVersionProyecto((v) => v + 1);
            }
          }
        }
      });
    },
    [ejecutarTurno, store, fuentesPdfParaEnvio]
  );

  const enviarRouterCambio = useCallback(
    async (texto: string, actual: ModuloActivo, opciones?: { reintento?: boolean }) => {
      const t = texto.trim();
      const poner =
        actual === "macro" ? store.setMensajesMacro : actual === "meso" ? store.setMensajesMeso : store.setMensajes;
      const hilo = actual === "macro" ? store.mensajesMacro : actual === "meso" ? store.mensajesMeso : store.mensajes;

      await ejecutarTurno({
        texto: t,
        reintento: opciones?.reintento,
        msgAbort: "Detuviste la respuesta. Sigues donde estabas.",
        ponerMensajes: poner,
        cuerpoPeticion: () => ({
          mensaje: t,
          modulo: "inicio",
          documentos: resumenDocumentosProyecto(store.estadoV3Ref.current?.proyecto ?? null),
          historia: historialReciente(hilo),
          fuentesPdf: fuentesPdfParaEnvio(t)
        }),
        onReintentoVacio: () => void enviarRouterCambio(t, actual, { reintento: true }),
        alCompletar: (bruto, meta, idIA) => {
          const resultado = parsearRespuestaInicio(bruto, meta);
          if (!resultado.ok) {
            const causaReal = meta.error ? ` El proveedor reportó: ${meta.error}` : "";
            throw new Error(resultado.motivo + causaReal);
          }
          ultimoErrorRef.current = null;
          const iaFinal: ChatMensaje = { id: idIA, role: "asistente", texto: resultado.mensaje };
          const msgUsuario: ChatMensaje = { id: `u${Date.now()}`, role: "usuario", texto: t };
          poner((m) => m.map((x) => (x.id === idIA ? iaFinal : x)));
          if (actual === "macro") store.setSugerenciasMacro(resultado.sugerencias);
          else if (actual === "meso") store.setSugerenciasMeso(resultado.sugerencias);
          else store.setSugerencias(resultado.sugerencias);

          if (resultado.destino !== "aclarar" && resultado.destino !== actual) {
            const actualGuardado = store.guardarVistaActual() ?? store.estadoV3Ref.current;
            if (actualGuardado) {
              const sel = actualGuardado.seleccion;
              const scopeKey = `${actual}:${sel.documentoId ?? "sin-documento"}`;
              const previa = actualGuardado.conversaciones[scopeKey];
              if (previa) {
                store.estadoV3Ref.current = {
                  ...actualGuardado,
                  conversaciones: {
                    ...actualGuardado.conversaciones,
                    [scopeKey]: { ...previa, mensajes: [...hilo, msgUsuario, iaFinal] }
                  }
                };
              }
            }
            store.ejecutarCambioModulo(resultado.destino);
          } else if (resultado.destino !== "aclarar" && pideNuevoDocumento(t)) {
            store.nuevoDocumento(actual);
          }
        }
      });
    },
    [ejecutarTurno, store, fuentesPdfParaEnvio]
  );

  useEffect(() => {
    if (!envioNuevoPendiente || enviando) return;
    const { texto, destino } = envioNuevoPendiente;
    setEnvioNuevoPendiente(null);
    if (destino === "macro") void enviarMacro(texto);
    else if (destino === "meso") void enviarMeso(texto);
    else if (destino === "micro") void enviar(texto);
    else void enviarInicio(texto);
  }, [envioNuevoPendiente, enviando, enviar, enviarMacro, enviarMeso, enviarInicio]);

  const confirmarNuevoDocumentoDesdeChat = useCallback(() => {
    if (!confirmacionNuevoDoc) return;
    const { texto, nivel } = confirmacionNuevoDoc;
    setConfirmacionNuevoDoc(null);
    if (nivel) {
      store.nuevoDocumento(nivel, { silencioso: true });
      if (nivel === "micro") destinoInicioRef.current = "micro";
      setEnvioNuevoPendiente({ texto, destino: nivel });
    } else {
      store.nuevoHilo();
      setEnvioNuevoPendiente({ texto, destino: "inicio" });
    }
  }, [confirmacionNuevoDoc, store]);

  const aplicarEnDocumentoActualDesdeChat = useCallback(() => {
    if (!confirmacionNuevoDoc) return;
    const { texto, pdfFirma } = confirmacionNuevoDoc;
    const actual = store.moduloActivoRef.current;
    const docId = store.estadoV3Ref.current?.seleccion.documentoId ?? "sin-doc";
    if (pdfFirma) pdfPermitidoEnDocRef.current.add(`${actual}:${docId}:${pdfFirma}`);
    setConfirmacionNuevoDoc(null);
    if (actual === "macro") void enviarMacro(texto);
    else if (actual === "meso") void enviarMeso(texto);
    else void enviar(texto);
  }, [confirmacionNuevoDoc, store, enviarMacro, enviarMeso, enviar]);

  const chatEnviar = useCallback(
    (t: string) => {
      const texto = t.trim();
      if (!texto || enviando) return;
      const seleccionParaEnvio = store.estadoV3Ref.current?.seleccion ?? null;
      const enInicio = !store.estadoV3Ref.current || seleccionParaEnvio?.modulo === "inicio";
      const fuentesPdf = fuentesPdfParaEnvio(texto);
      if (enInicio && destinoInicioRef.current === null) {
        const nivelDirecto = nivelPedidoEnTexto(texto);
        const docs = resumenDocumentosProyecto(store.estadoV3Ref.current?.proyecto ?? null);
        const bajo = texto.toLowerCase();
        const mencionaDocExistente = docs.some(
          (d) => d.nombre.trim().length >= 3 && bajo.includes(d.nombre.trim().toLowerCase())
        );
        const tieneDatosSuficientes = fuentesPdf.length > 0 || texto.length >= 80;
        if (tieneDatosSuficientes && nivelDirecto && !mencionaDocExistente) {
          if (nivelDirecto === "micro") {
            destinoInicioRef.current = "micro";
            void enviar(texto);
          } else {
            store.nuevoDocumento(nivelDirecto, { silencioso: true });
            setEnvioNuevoPendiente({ texto, destino: nivelDirecto });
          }
          return;
        }
        void enviarInicio(texto);
        return;
      }
      if (enInicio) {
        void enviar(texto);
        return;
      }
      const actual = store.moduloActivoRef.current;
      const docActivo =
        actual === "macro"
          ? store.marcoRef.current !== null || store.mensajesMacro.length > 0
          : actual === "meso"
            ? store.programaRef.current !== null || store.mensajesMeso.length > 0
            : store.microRef.current !== null || store.mensajes.length > 0;
      const tituloActual =
        actual === "macro"
          ? (store.marcoRef.current?.nombre ?? "")
          : actual === "meso"
            ? (store.programaRef.current?.nombre ?? "")
            : (store.microRef.current?.ident.asignatura ?? "");

      if (docActivo && pideNuevoDocumento(texto)) {
        const nivel = nivelPedidoEnTexto(texto) ?? mencionaOtroNivel(texto, actual) ?? actual;
        if (fuentesPdf.length > 0) {
          store.nuevoDocumento(nivel, { silencioso: true });
          if (nivel === "micro") destinoInicioRef.current = "micro";
          mostrarAviso("El documento anterior quedó guardado en el proyecto.");
          setEnvioNuevoPendiente({ texto, destino: nivel });
          return;
        }
        setConfirmacionNuevoDoc({
          texto,
          nivel,
          porPdfDistinto: false,
          docNombreActual: tituloActual.trim() || undefined
        });
        return;
      }
      if (mencionaOtroNivel(texto, actual)) {
        void enviarRouterCambio(texto, actual);
        return;
      }
      setConfirmacionNuevoDoc(null);
      if (actual === "macro") void enviarMacro(texto);
      else if (actual === "meso") void enviarMeso(texto);
      else void enviar(texto);
    },
    [enviando, store, fuentesPdfParaEnvio, mostrarAviso, enviarInicio, enviar, enviarRouterCambio, enviarMacro, enviarMeso]
  );

  const reintentar = useCallback(() => {
    const base = ultimaPeticion.current;
    if (!base) return;
    const falla = ultimoErrorRef.current;
    const textoEnvio = falla
      ? `${base}\n\n[El intento anterior falló: ${falla.motivo} No repitas la misma respuesta completa; ` +
        `devuelve algo más acotado y bien formado.]`
      : base;
    const seleccion = store.estadoV3Ref.current?.seleccion ?? null;
    if ((!store.estadoV3Ref.current || seleccion?.modulo === "inicio") && destinoInicioRef.current === null) {
      void enviarInicio(base, { textoEnvio });
      return;
    }
    if (store.moduloActivoRef.current === "macro") void enviarMacro(base, { textoEnvio });
    else if (store.moduloActivoRef.current === "meso") void enviarMeso(base, { textoEnvio });
    else void enviar(base, { textoEnvio });
  }, [store, enviarInicio, enviarMacro, enviarMeso, enviar]);

  const detener = useCallback(() => abortRef.current?.abort(), []);

  return {
    enviando,
    error,
    confirmacionNuevoDoc,
    setConfirmacionNuevoDoc,
    destinoInicioRef,
    resetChatUI,
    chatEnviar,
    reintentar,
    detener,
    confirmarNuevoDocumentoDesdeChat,
    aplicarEnDocumentoActualDesdeChat
  };
}
