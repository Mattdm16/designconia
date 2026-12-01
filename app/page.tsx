"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AuthModal } from "@/components/AuthModal";
import { BarraSuperior } from "@/components/BarraSuperior";
import { type DocMenuItem } from "@/components/Chat";
import { ChatPanel } from "@/components/ChatPanel";
import { DocumentoFinal } from "@/components/DocumentoFinal";
import { Icono } from "@/components/Icono";
import { ProyectoHub, type AccionDocumento, type PestanaProyecto } from "@/components/Proyecto";
import { MarcoFicha } from "@/components/ficha/Marco";
import { MesoFicha } from "@/components/ficha/Meso";
import { MicrocurriculoFicha } from "@/components/ficha/Microcurriculo";
import { useAdjuntosPdf } from "@/hooks/useAdjuntosPdf";
import { useChatCurricular } from "@/hooks/useChatCurricular";
import { useClaveIA } from "@/hooks/useClaveIA";
import { useExportacion } from "@/hooks/useExportacion";
import { useNube } from "@/hooks/useNube";
import { useProyectoStore } from "@/hooks/useProyectoStore";
import { asignaturasDelPrograma, asignaturasSinPrograma } from "@/lib/estadoMeso";
import type { ContextoProgramaTexto } from "@/lib/exportarMesoTexto";
import { SUGERENCIAS_APERTURA_NEUTRAS } from "@/lib/inicio";
import { sugerenciasPdfPorPartes } from "@/lib/pdf";
import { SALUDO_APERTURA, rasDelMicro } from "@/lib/schema";

export default function Page() {
  const [aviso, setAviso] = useState<string | null>(null);
  const [pildoraBorrador, setPildoraBorrador] = useState(false);
  const [chatVisible, setChatVisible] = useState(true);
  const [espacio, setEspacio] = useState<"trabajo" | "proyecto">("trabajo");
  const [pestanaProyectoSolicitada, setPestanaProyectoSolicitada] = useState<{
    id: PestanaProyecto;
    seq: number;
  } | null>(null);
  const [modoDiseno, setModoDiseno] = useState(false);
  const [temaOscuro, setTemaOscuro] = useState(false);

  const avisoRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const mostrarAviso = useCallback((texto: string) => {
    setAviso(texto);
    if (avisoRef.current) window.clearTimeout(avisoRef.current);
    avisoRef.current = window.setTimeout(() => setAviso(null), 6000);
  }, []);

  useEffect(() => {
    setTemaOscuro(document.documentElement.classList.contains("dark"));
  }, []);

  function alternarTema() {
    setTemaOscuro((anterior) => {
      const siguiente = !anterior;
      document.documentElement.classList.toggle("dark", siguiente);
      try {
        window.localStorage.setItem("designconia.tema", siguiente ? "oscuro" : "claro");
      } catch {
        /* sin almacenamiento: el tema vive solo en la sesión */
      }
      return siguiente;
    });
  }

  const resetChatUIRef = useRef<() => void>(() => undefined);

  const store = useProyectoStore(mostrarAviso, () => {
    setPildoraBorrador(false);
    setChatVisible(true);
    setModoDiseno(false);
    setEspacio("trabajo");
    resetChatUIRef.current();
  });

  const claveIA = useClaveIA(mostrarAviso);
  const adjuntosPdf = useAdjuntosPdf(mostrarAviso, store.registrarFuenteDesdeAdjunto);
  const exportacion = useExportacion(mostrarAviso);

  const chat = useChatCurricular({
    store,
    saludRef: claveIA.saludRef,
    cabecerasIA: claveIA.cabecerasIA,
    fuentesPdfParaEnvio: adjuntosPdf.fuentesPdfParaEnvio,
    limpiarAdjuntos: adjuntosPdf.limpiarAdjuntos,
    mostrarAviso,
    setPildoraBorrador,
    setChatVisible
  });
  resetChatUIRef.current = chat.resetChatUI;

  const nube = useNube({
    hidratado: store.hidratado,
    versionProyecto: store.versionProyecto,
    obtenerEstadoActual: () => store.guardarVistaActual() ?? store.estadoV3Ref.current,
    reemplazarEstadoProyecto: store.reemplazarEstadoProyecto,
    renombrarProyectoActual: store.renombrarProyectoActual,
    mostrarAviso
  });

  const irAProyecto = (pestana?: PestanaProyecto) => {
    if (pestana) {
      setPestanaProyectoSolicitada((prev) => ({ id: pestana, seq: (prev?.seq ?? 0) + 1 }));
    }
    setEspacio("proyecto");
  };

  const modalAuth = (
    <AuthModal
      abierto={nube.modalAuthAbierto}
      modo={nube.modoAuth}
      ocupado={nube.nubeOcupado}
      mensaje={nube.authMensaje}
      onCambiarModo={nube.setModoAuth}
      onCerrar={nube.cerrarModalAuth}
      onEntrarContrasena={nube.entrarContrasena}
      onCrearCuenta={nube.crearCuenta}
      onEntrarEnlace={nube.entrarEnlaceMagico}
      onRecuperar={nube.recuperarContrasena}
      onCambiarContrasena={nube.cambiarContrasena}
    />
  );

  const esMacro = store.moduloActivo === "macro";
  const esMeso = store.moduloActivo === "meso";
  const chatMensajes = esMacro ? store.mensajesMacro : esMeso ? store.mensajesMeso : store.mensajes;
  const chatSugerencias = esMacro
    ? store.sugerenciasMacro
    : esMeso
      ? store.sugerenciasMeso
      : store.sugerencias;
  const hayBorrador = esMacro
    ? store.marco !== null
    : esMeso
      ? store.programa !== null
      : store.micro !== null;
  const tienePdfListo = adjuntosPdf.adjuntosChips.some((a) => a.estado === "listo");
  const sugerenciasPdfActivas = tienePdfListo ? sugerenciasPdfPorPartes(store.moduloActivo) : [];

  useEffect(() => {
    const reducir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: reducir ? "auto" : "smooth"
    });
  }, [chatMensajes.length, chat.enviando]);

  /* -------- Derivados de vista y trazabilidad -------- */
  const proyectoEnVista = store.proyectoEnVista;
  const seleccionEnVista = store.seleccionEnVista;

  const limpiarCodigo = (c?: string) => {
    const t = c?.trim() ?? "";
    return t && t !== "[por definir]" ? t : undefined;
  };

  const documentosMenu: DocMenuItem[] = proyectoEnVista
    ? [
        ...proyectoEnVista.marcos.map((m) => ({
          id: m.id,
          nombre: m.nombre.trim() || "Marco sin nombre",
          nivel: "macro" as const
        })),
        ...proyectoEnVista.programas.map((p) => ({
          id: p.id,
          nombre: p.nombre.trim() || "Programa sin nombre",
          codigo: limpiarCodigo(p.codigo),
          nivel: "meso" as const
        })),
        ...proyectoEnVista.asignaturas.map((a) => ({
          id: a.id,
          nombre: a.microcurriculo.ident.asignatura.trim() || `Asignatura ${a.microcurriculo.folio}`,
          codigo: limpiarCodigo(a.microcurriculo.ident.codigo),
          nivel: "micro" as const
        }))
      ]
    : [];

  const etiquetaContexto = (() => {
    if (!proyectoEnVista || !seleccionEnVista || seleccionEnVista.modulo === "inicio") {
      return "Conversación inicial";
    }
    if (seleccionEnVista.modulo === "macro") {
      const m = proyectoEnVista.marcos.find((x) => x.id === seleccionEnVista.documentoId);
      return `Marco · ${m?.nombre.trim() || "sin nombre"}`;
    }
    if (seleccionEnVista.modulo === "meso") {
      const p = proyectoEnVista.programas.find((x) => x.id === seleccionEnVista.documentoId);
      const cod = limpiarCodigo(p?.codigo);
      return `Programa · ${cod ? `${cod} · ` : ""}${p?.nombre.trim() || "sin nombre"}`;
    }
    const a = proyectoEnVista.asignaturas.find((x) => x.id === seleccionEnVista.documentoId);
    const cod = limpiarCodigo(a?.microcurriculo.ident.codigo);
    return `Asignatura · ${cod ? `${cod} · ` : ""}${a?.microcurriculo.ident.asignatura.trim() || "sin nombre"}`;
  })();

  const marcosDisponibles = (proyectoEnVista?.marcos ?? []).map((m) => ({
    id: m.id,
    nombre: m.nombre,
    estado: m.estado
  }));
  const asignaturasVinculadas =
    store.programa === null || !proyectoEnVista ? [] : asignaturasDelPrograma(proyectoEnVista, store.programa.id);
  const asignaturasDisponibles = proyectoEnVista ? asignaturasSinPrograma(proyectoEnVista) : [];
  const marcoVinculado =
    store.vinculoMarcoId && proyectoEnVista
      ? (proyectoEnVista.marcos.find((m) => m.id === store.vinculoMarcoId) ?? null)
      : null;
  const principiosMarco = (marcoVinculado?.principios ?? []).map((a) => ({ id: a.id, texto: a.texto }));
  const microsDelPrograma =
    store.programa === null || !proyectoEnVista
      ? []
      : proyectoEnVista.asignaturas.filter((a) => a.programaId === store.programa?.id);
  const rasAsignaturas = microsDelPrograma.flatMap((a) => {
    const nombre = a.microcurriculo.ident.asignatura.trim() || "Asignatura sin nombre";
    const codigo = a.microcurriculo.ident.codigo.trim();
    return rasDelMicro(a.microcurriculo).map((r) => ({
      asignaturaId: a.id,
      asignaturaNombre: nombre,
      asignaturaCodigo: codigo && codigo !== "[por definir]" ? codigo : undefined,
      raId: r.id,
      texto: r.texto,
      unidad: r.unidad
    }));
  });

  const alineacionesEnVista = proyectoEnVista?.alineaciones ?? [];
  const asignaturaActualId =
    seleccionEnVista?.modulo === "micro" ? seleccionEnVista.documentoId : null;
  const asignaturaActual =
    asignaturaActualId && proyectoEnVista
      ? (proyectoEnVista.asignaturas.find((a) => a.id === asignaturaActualId) ?? null)
      : null;

  const vinculosRa: Record<string, string[]> = {};
  if (asignaturaActualId && proyectoEnVista) {
    const textosResultado = new Map<string, string>();
    for (const p of proyectoEnVista.programas) {
      for (const r of p.resultadosPrograma) textosResultado.set(`${p.id}:${r.id}`, r.texto);
    }
    for (const a of alineacionesEnVista) {
      if (a.destino.tipo !== "ra_micro" || (a.destino.contextoId ?? null) !== asignaturaActualId) continue;
      if (a.origen.tipo !== "resultado_programa") continue;
      const programaId =
        a.origen.contextoId ??
        proyectoEnVista.programas.find((p) => p.resultadosPrograma.some((r) => r.id === a.origen.id))?.id;
      const texto = programaId ? (textosResultado.get(`${programaId}:${a.origen.id}`) ?? null) : null;
      if (!texto) continue;
      const lista = vinculosRa[a.destino.id] ?? [];
      if (!lista.includes(texto)) lista.push(texto);
      vinculosRa[a.destino.id] = lista;
    }
  }

  function contextoPrograma(): ContextoProgramaTexto | null {
    if (!store.programa || !proyectoEnVista) return null;
    const principiosPorId = new Map((marcoVinculado?.principios ?? []).map((a) => [a.id, a.texto] as const));
    const rasPorId = new Map(
      rasAsignaturas.map((r) => [r.raId, `${r.texto} (${r.asignaturaNombre} · U${r.unidad})`] as const)
    );
    const principiosPorResultado: Record<string, string[]> = {};
    const rasPorResultado: Record<string, string[]> = {};
    for (const al of alineacionesEnVista) {
      if (al.origen.tipo === "principio_marco" && al.destino.tipo === "resultado_programa") {
        const t = principiosPorId.get(al.origen.id);
        if (t) (principiosPorResultado[al.destino.id] ??= []).push(t);
      }
      if (al.origen.tipo === "resultado_programa" && al.destino.tipo === "ra_micro") {
        const t = rasPorId.get(al.destino.id);
        if (t) (rasPorResultado[al.origen.id] ??= []).push(t);
      }
    }
    return {
      marcoNombre: marcoVinculado?.nombre ?? null,
      principiosPorResultado,
      rasPorResultado,
      asignaturas: microsDelPrograma.map((a) => a.microcurriculo.ident.asignatura.trim() || "Asignatura sin nombre"),
      fuentes: proyectoEnVista.fuentesCurriculares
    };
  }

  const hayAlgoQueBorrar =
    store.mensajes.length > 0 ||
    store.micro !== null ||
    store.mensajesMacro.length > 0 ||
    store.marco !== null ||
    store.mensajesMeso.length > 0 ||
    store.programa !== null ||
    (store.persistenciaBloqueada && !store.scopeV3NoSoportado);

  const abrirFormalDesdeProyecto = () => {
    setEspacio("trabajo");
    setModoDiseno(true);
  };

  const accionNivel: AccionDocumento | null = !hayBorrador
    ? null
    : esMacro
      ? store.marco
        ? {
            etiqueta: "marco",
            onCopiar: () => void exportacion.copiarMarco(store.marco, store.fuentes),
            onAbrirDocumentoFinal: abrirFormalDesdeProyecto
          }
        : null
      : esMeso
        ? store.programa
          ? {
              etiqueta: "programa",
              onCopiar: () => void exportacion.copiarPrograma(store.programa, contextoPrograma()),
              onAbrirDocumentoFinal: abrirFormalDesdeProyecto
            }
          : null
        : store.micro
          ? {
              etiqueta: "microcurrículo",
              onCopiar: () => void exportacion.copiarMicro(store.micro),
              onAbrirDocumentoFinal: abrirFormalDesdeProyecto
            }
          : null;

  const hayExpediente =
    !!proyectoEnVista &&
    (proyectoEnVista.marcos.length > 0 ||
      proyectoEnVista.programas.length > 0 ||
      proyectoEnVista.asignaturas.length > 0);

  const abrirConGuarda = (modulo: "macro" | "meso" | "micro", id: string) => {
    if (chat.enviando) return;
    chat.detener();
    store.abrirDocumento(modulo, id);
  };

  const nuevoDocConGuarda = (modulo: "macro" | "meso" | "micro") => {
    if (chat.enviando) return;
    chat.detener();
    chat.destinoInicioRef.current = modulo === "micro" ? "micro" : null;
    store.nuevoDocumento(modulo);
  };

  const nuevoHiloConGuarda = () => {
    if (chat.enviando) return;
    chat.detener();
    chat.destinoInicioRef.current = null;
    store.nuevoHilo();
  };

  /* ------------------------------------------------------------------ */
  /* Espacio Proyecto                                                   */
  /* ------------------------------------------------------------------ */
  if (espacio === "proyecto") {
    return (
      <div className="relative flex h-dvh flex-col overflow-hidden bg-seedling">
        <Ondas />
        {store.avisoPersistencia && (
          <div className="relative z-10 shrink-0 px-3 pt-3 sm:px-6">
            <AvisoPersistencia texto={store.avisoPersistencia} />
          </div>
        )}
        <ProyectoHub
          proyecto={proyectoEnVista}
          estadoCompleto={store.estadoV3Ref.current}
          accionDocumento={accionNivel}
          hayExpediente={hayExpediente}
          onCopiarExpediente={(sub) => void exportacion.copiarExpediente(sub ?? proyectoEnVista)}
          onDescargarExpedientePdf={(sub) => exportacion.descargarExpedientePdf(sub ?? proyectoEnVista)}
          onAbrir={(nivel, id) => {
            abrirConGuarda(nivel, id);
            setModoDiseno(false);
            setEspacio("trabajo");
          }}
          onAbrirDocumentoFinal={(nivel, id) => {
            abrirConGuarda(nivel, id);
            setEspacio("trabajo");
            setModoDiseno(true);
          }}
          onNuevoDocumento={(nivel) => {
            nuevoDocConGuarda(nivel);
            setModoDiseno(false);
            setEspacio("trabajo");
          }}
          onDuplicar={(nivel, id) => store.duplicarDesdeCatalogo(nivel, id)}
          onFinalizar={store.alternarFinalizado}
          onEliminar={store.eliminarDocumento}
          onDescargarRespaldo={store.descargarRespaldo}
          onDescargarRespaldoArbol={store.descargarRespaldoArbol}
          onRestaurarRespaldo={store.importarRespaldo}
          onLeerRespaldo={store.leerRespaldoParaFusion}
          onImportarDocumento={store.importarDocumentoDeRespaldo}
          nubeLista={nube.nubeLista}
          nubeEmail={nube.nubeEmail}
          nubeOcupado={nube.nubeOcupado}
          nubeMensaje={nube.nubeMensaje}
          proyectosNube={nube.proyectosNube}
          proyectoActivoId={nube.proyectoActivoId}
          proyectoActivoNombre={nube.proyectoActivoNombre}
          estadoSync={nube.estadoSync}
          onAbrirAuth={nube.abrirModalAuth}
          onSalirNube={nube.salirNube}
          onRefrescarNube={nube.refrescarProyectosNube}
          onCrearProyectoNube={nube.crearProyectoEnNube}
          onAbrirProyectoNube={nube.abrirDesdeNube}
          onGuardarAhoraNube={nube.guardarAhoraNube}
          onRecargarRemotoNube={nube.recargarDesdeNubeActivo}
          onRenombrarProyectoNube={nube.renombrarEnNube}
          onEliminarProyectoNube={nube.eliminarDeNube}
          pestanaSolicitada={pestanaProyectoSolicitada}
          estadoAsistente={claveIA.etiquetaSalud}
          asistenteFalla={claveIA.asistenteFalla}
          hayClave={claveIA.claveUsuario !== null}
          configIA={claveIA.configUsuario}
          onGuardarClave={claveIA.guardarClavePropia}
          onBorrarClave={claveIA.borrarClavePropia}
          temaOscuro={temaOscuro}
          onCambiarTema={alternarTema}
          hayAlgoQueBorrar={hayAlgoQueBorrar}
          alcanceBloqueado={store.scopeV3NoSoportado}
          onEmpezarDeCero={() => store.nuevo(chat.detener, hayAlgoQueBorrar)}
          onVolver={() => setEspacio("trabajo")}
        />
        {aviso && <Aviso texto={aviso} onCerrar={() => setAviso(null)} />}
        {modalAuth}
      </div>
    );
  }

  const motivoDeshabilitado = store.scopeV3NoSoportado
    ? "Este proyecto está en un módulo que esta página todavía no puede abrir."
    : !store.hidratado
      ? "Recuperando el proyecto guardado…"
      : claveIA.salud?.mensaje;

  /* ------------------------------------------------------------------ */
  /* Modo conversación inicial (sin borrador visible)                    */
  /* ------------------------------------------------------------------ */
  if (!hayBorrador) {
    return (
      <div className="relative flex h-dvh flex-col overflow-hidden bg-seedling">
        <Ondas />
        <BarraSuperior
          variante="inicio"
          asistenteFalla={claveIA.asistenteFalla}
          etiquetaSalud={claveIA.etiquetaSalud}
          etiquetaContexto={etiquetaContexto}
          documentos={documentosMenu}
          onAbrirDocumento={abrirConGuarda}
          onNuevoDocumento={nuevoDocConGuarda}
          onNuevoHilo={nuevoHiloConGuarda}
          hayCambiosSinSubir={nube.hayCambiosSinSubir}
          nubeLista={nube.nubeLista}
          nubeEmail={nube.nubeEmail}
          proyectoActivoNombre={nube.proyectoActivoNombre}
          estadoSync={nube.estadoSync}
          onAbrirAuth={() => nube.abrirModalAuth("login")}
          onGuardarNube={() => void nube.guardarAhoraNube()}
          onIrNube={() => irAProyecto("ajustes")}
          onSalirNube={() => void nube.salirNube()}
          temaOscuro={temaOscuro}
          onAlternarTema={alternarTema}
          onIrProyecto={() => irAProyecto()}
        />
        <main className="relative z-10 flex min-h-0 flex-1 flex-col px-3 pb-4 sm:px-6">
          {store.avisoPersistencia && <AvisoPersistencia texto={store.avisoPersistencia} />}
          {claveIA.problemaClave && claveIA.salud && (
            <div className="mx-auto w-full max-w-[640px] pb-2">
              <p className="flex items-start gap-2 rounded-xl bg-terracotta/10 px-3 py-2 text-[12px] leading-relaxed text-black/75">
                <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta" />
                <span>
                  {claveIA.salud.mensaje} Puedes intentar enviar igual, pero lo más probable es que falle.
                </span>
              </p>
            </div>
          )}
          <ChatPanel
            variante="limpio"
            mensajes={chatMensajes}
            enviando={chat.enviando}
            error={chat.error}
            sugerencias={chatMensajes.length === 0 ? SUGERENCIAS_APERTURA_NEUTRAS : chatSugerencias}
            saludo={SALUDO_APERTURA}
            adjuntos={adjuntosPdf.adjuntosChips}
            sugerenciasPdf={sugerenciasPdfActivas}
            documentosMenu={documentosMenu}
            confirmacionNuevoDoc={chat.confirmacionNuevoDoc}
            deshabilitado={!store.hidratado || claveIA.sinClave || store.scopeV3NoSoportado}
            motivoDeshabilitado={motivoDeshabilitado}
            scrollRef={scrollRef}
            puedeDeshacerIA={store.puedeDeshacerIA}
            onDeshacerTurnoIA={store.deshacerUltimoTurnoIA}
            onEnviar={chat.chatEnviar}
            onDetener={chat.detener}
            onReintentar={chat.reintentar}
            onQuitarAdjunto={adjuntosPdf.quitarAdjunto}
            onConfirmarAnio={adjuntosPdf.confirmarAnioAdjunto}
            onNuevoDocumento={nuevoHiloConGuarda}
            onAbrirDocumento={abrirConGuarda}
            onAdjuntar={adjuntosPdf.adjuntarArchivos}
            onConfirmarNuevoDoc={chat.confirmarNuevoDocumentoDesdeChat}
            onAplicarEnDocActual={chat.aplicarEnDocumentoActualDesdeChat}
            onCancelarNuevoDoc={() => chat.setConfirmacionNuevoDoc(null)}
          />
        </main>
        {aviso && <Aviso texto={aviso} onCerrar={() => setAviso(null)} />}
        {modalAuth}
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Documento final                                                    */
  /* ------------------------------------------------------------------ */
  if (modoDiseno && store.disenoScope && proyectoEnVista) {
    const scope = store.disenoScope;
    return (
      <div className="relative flex h-dvh flex-col gap-3 overflow-hidden bg-seedling p-3 sm:p-4">
        <Ondas />
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <DocumentoFinal
            key={`${scope.nivel}:${scope.documentoId}`}
            proyecto={proyectoEnVista}
            nivel={scope.nivel}
            documentoId={scope.documentoId}
            onVolver={() => setModoDiseno(false)}
            onGuardarMarca={store.guardarMarca}
            onGuardarFormal={store.guardarFormal}
          />
        </div>
        {aviso && <Aviso texto={aviso} onCerrar={() => setAviso(null)} />}
        {modalAuth}
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Modo trabajo: chat + ficha                                         */
  /* ------------------------------------------------------------------ */
  const textoPildora = esMacro
    ? "Aquí va tomando forma tu marco. Sigue conversando: cada dato cae en su sección."
    : esMeso
      ? "Aquí va tomando forma tu programa. Sigue conversando: cada dato cae en su sección."
      : "Aquí va tomando forma tu microcurrículo. Sigue conversando: cada dato cae en su sección.";
  const notaGuardado = esMacro
    ? "Tu marco se guarda en este navegador. Lo que genera el asistente es una propuesta: revísalo, confirma cada afirmación y ajústalo antes de presentarlo."
    : esMeso
      ? "Tu programa se guarda en este navegador. Lo que genera el asistente es una propuesta: revísalo, confirma cada afirmación y ajústalo antes de presentarlo."
      : "Tu microcurrículo se guarda en este navegador. Lo que genera el asistente es una propuesta: revísalo, confirma la bibliografía y ajústalo antes de presentarlo.";

  return (
    <div className="relative flex h-dvh flex-col gap-3 overflow-hidden bg-seedling p-3 sm:p-4 xl:flex-row">
      <Ondas />

      {chatVisible && (
        <ChatPanel
          variante="lateral"
          mensajes={chatMensajes}
          enviando={chat.enviando}
          error={chat.error}
          sugerencias={chatSugerencias}
          saludo={SALUDO_APERTURA}
          adjuntos={adjuntosPdf.adjuntosChips}
          sugerenciasPdf={sugerenciasPdfActivas}
          documentosMenu={documentosMenu}
          confirmacionNuevoDoc={chat.confirmacionNuevoDoc}
          deshabilitado={!store.hidratado || claveIA.sinClave || store.scopeV3NoSoportado}
          motivoDeshabilitado={motivoDeshabilitado}
          scrollRef={scrollRef}
          puedeDeshacerIA={store.puedeDeshacerIA}
          onDeshacerTurnoIA={store.deshacerUltimoTurnoIA}
          onEnviar={chat.chatEnviar}
          onDetener={chat.detener}
          onReintentar={chat.reintentar}
          onQuitarAdjunto={adjuntosPdf.quitarAdjunto}
          onConfirmarAnio={adjuntosPdf.confirmarAnioAdjunto}
          onNuevoDocumento={nuevoHiloConGuarda}
          onAbrirDocumento={abrirConGuarda}
          onAdjuntar={adjuntosPdf.adjuntarArchivos}
          onConfirmarNuevoDoc={chat.confirmarNuevoDocumentoDesdeChat}
          onAplicarEnDocActual={chat.aplicarEnDocumentoActualDesdeChat}
          onCancelarNuevoDoc={() => chat.setConfirmacionNuevoDoc(null)}
          onOcultar={() => setChatVisible(false)}
        />
      )}

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden">
        {store.avisoPersistencia && <AvisoPersistencia texto={store.avisoPersistencia} />}
        <BarraSuperior
          variante="trabajo"
          chatVisible={chatVisible}
          onMostrarChat={() => setChatVisible(true)}
          asistenteFalla={claveIA.asistenteFalla}
          etiquetaSalud={claveIA.etiquetaSalud}
          etiquetaContexto={etiquetaContexto}
          documentos={documentosMenu}
          onAbrirDocumento={abrirConGuarda}
          onNuevoDocumento={nuevoDocConGuarda}
          onNuevoHilo={nuevoHiloConGuarda}
          hayCambiosSinSubir={nube.hayCambiosSinSubir}
          nubeLista={nube.nubeLista}
          nubeEmail={nube.nubeEmail}
          proyectoActivoNombre={nube.proyectoActivoNombre}
          estadoSync={nube.estadoSync}
          onAbrirAuth={() => nube.abrirModalAuth("login")}
          onGuardarNube={() => void nube.guardarAhoraNube()}
          onIrNube={() => irAProyecto("ajustes")}
          onSalirNube={() => void nube.salirNube()}
          temaOscuro={temaOscuro}
          onAlternarTema={alternarTema}
          onIrProyecto={() => irAProyecto()}
          disenoDisponible={Boolean(store.disenoScope)}
          fichaLista={store.fichaLista}
          onAbrirDocumentoFinal={() => {
            store.guardarVistaActual();
            store.setVersionProyecto((v) => v + 1);
            setModoDiseno(true);
          }}
        />

        {pildoraBorrador && (
          <div className="flex shrink-0 items-center gap-2.5 rounded-[18px] border border-white/60 bg-sprout/50 px-3 py-2 text-[12px] text-black/75">
            <Icono nombre="chispa" className="h-4 w-4 shrink-0 text-redwood" />
            <p className="min-w-0 flex-1">{textoPildora}</p>
            <button
              type="button"
              onClick={() => setPildoraBorrador(false)}
              aria-label="Descartar el aviso"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/65 hover:bg-black/10 hover:text-black"
            >
              <Icono nombre="cerrar" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
          {esMacro ? (
            store.marco && (
              <MarcoFicha
                key={seleccionEnVista?.documentoId ?? "marco-lienzo"}
                marco={store.marco}
                fuentes={store.fuentes}
                activa={store.seccionActivaMacro}
                onChange={(siguiente) => {
                  store.setMarco(siguiente.marco);
                  store.setFuentes(siguiente.fuentes);
                }}
              />
            )
          ) : esMeso ? (
            store.programa && (
              <MesoFicha
                key={seleccionEnVista?.documentoId ?? "meso-lienzo"}
                programa={store.programa}
                vinculoMarcoId={store.vinculoMarcoId}
                marcos={marcosDisponibles}
                asignaturas={asignaturasVinculadas}
                disponibles={asignaturasDisponibles}
                fuentes={proyectoEnVista?.fuentesCurriculares ?? []}
                activa={store.seccionActivaMeso}
                onChange={(siguiente) => {
                  store.setPrograma(siguiente.programa);
                  store.setVinculoMarcoId(siguiente.vinculoMarcoId);
                }}
                onVincular={store.vincularAsignaturaAlPrograma}
                onDesvincular={store.desvincularAsignaturaDelPrograma}
                principiosMarco={principiosMarco}
                nombreMarco={marcoVinculado?.nombre ?? null}
                rasAsignaturas={rasAsignaturas}
                alineaciones={alineacionesEnVista}
                onToggleAlineacion={store.alternarAlineacion}
              />
            )
          ) : (
            store.micro && (
              <MicrocurriculoFicha
                key={seleccionEnVista?.documentoId ?? "micro-lienzo"}
                micro={store.micro}
                activa={store.seccionActiva}
                onChange={store.setMicro}
                vinculosRa={vinculosRa}
                programas={(proyectoEnVista?.programas ?? []).map((p) => ({
                  id: p.id,
                  nombre: p.nombre.trim() || "Programa sin nombre"
                }))}
                programaVinculadoId={asignaturaActual?.programaId ?? null}
                onVincularPrograma={store.vincularProgramaDesdeMicro}
                asignaturasProyecto={(proyectoEnVista?.asignaturas ?? [])
                  .filter(
                    (a) =>
                      a.id !== asignaturaActualId &&
                      (!asignaturaActual?.programaId || a.programaId === asignaturaActual.programaId)
                  )
                  .map((a) => ({
                    id: a.id,
                    nombre: a.microcurriculo.ident.asignatura,
                    codigo: a.microcurriculo.ident.codigo,
                    semestre: a.microcurriculo.ident.semestre,
                    programaId: a.programaId
                  }))}
              />
            )
          )}
          <p className="px-1 pb-2 pt-3 text-[11px] leading-relaxed text-black/60">{notaGuardado}</p>
        </div>
      </div>

      {aviso && <Aviso texto={aviso} onCerrar={() => setAviso(null)} />}
      {modalAuth}
    </div>
  );
}

function Ondas() {
  return (
    <svg
      aria-hidden="true"
      className="ondas pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      viewBox="0 0 1440 900"
    >
      <path
        d="M-40 620 C 240 540, 420 700, 720 640 S 1180 560, 1500 640 L1500 940 L-40 940 Z"
        fill="#B6B7A5"
        opacity="0.55"
      />
      <path
        d="M-40 700 C 260 630, 480 770, 780 710 S 1200 650, 1500 720 L1500 940 L-40 940 Z"
        fill="#7E7B62"
        opacity="0.45"
      />
    </svg>
  );
}

function AvisoPersistencia({ texto }: { texto: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-[840px] rounded-xl border border-terracotta/20 bg-terracotta/10 px-3 py-2 text-[11.5px] leading-relaxed text-black/75"
    >
      <p className="flex items-start gap-2">
        <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta" />
        <span>{texto}</span>
      </p>
    </div>
  );
}

function Aviso({ texto, onCerrar }: { texto: string; onCerrar: () => void }) {
  const esAlerta = /\b(no se pudo|no pude|no es\b|no contiene|no se encontr|error|fall[oó]|falta|supera|inv[áa]lid|rechaz|incompatibl|l[ií]mite|aviso:)/i.test(
    texto
  );
  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full border border-white/60 bg-sow px-4 py-2 text-[12.5px] text-papel shadow-burbuja"
    >
      <Icono nombre={esAlerta ? "alerta" : "exito"} className="h-4 w-4 shrink-0" />
      <span className="max-w-[70ch]">{texto}</span>
      <button
        type="button"
        onClick={onCerrar}
        aria-label="Cerrar el aviso"
        className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-75 hover:bg-papel/15 hover:opacity-100"
      >
        <Icono nombre="cerrar" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
