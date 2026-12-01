"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { definirAlineacion, existeAlineacion, quitarAlineacion } from "@/lib/alineaciones";
import {
  duplicarDocumento,
  eliminarDocumentoDelEstado,
  marcarFinalizado,
  type NivelCatalogo
} from "@/lib/catalogo";
import { nombreArchivo } from "@/lib/exportarPdf";
import { filtrarEstadoPorArbol } from "@/lib/mapaCurricular";
import type { BrandKit } from "@/lib/diseno";
import {
  aplicarVistaMacroV3,
  leerVistaMacroV3,
  vistaMacroVacia,
  type VistaMacroPersistible
} from "@/lib/estadoMacro";
import {
  aplicarVistaMesoV3,
  desvincularAsignatura,
  leerVistaMesoV3,
  vincularAsignaturaAPrograma,
  vistaMesoVacia,
  type VistaMesoPersistible
} from "@/lib/estadoMeso";
import {
  aplicarVistaMicroV3,
  crearEstadoGuardadoV3Vacio,
  leerVistaMicroV3,
  vistaMicroVacia,
  type VistaMicroPersistible
} from "@/lib/estadoMicro";
import { seccionMacroCompleta, type SeccionMacro } from "@/lib/macro";
import { seccionMesoCompleta, type SeccionMeso } from "@/lib/meso";
import {
  CLAVE_MICRO_V1,
  CLAVE_MICRO_V2,
  CLAVE_PROYECTO_V3,
  CLAVE_PROYECTO_V3_RECUPERACION,
  CLAVE_PROYECTO_V3_RESPALDO,
  CLAVE_PROYECTO_V3_TEMP,
  CLAVE_PROYECTO_V3_TEMP_RECUPERACION,
  cargarEstadoPersistido,
  guardarEstadoV3
} from "@/lib/persistencia";
import type {
  ConfigDocumentoFormal,
  EstadoGuardadoV3,
  FuenteCurricular,
  IdentidadInstitucional,
  MarcoEducativoInstitucional,
  NodoCurricular,
  ProgramaAcademico
} from "@/lib/proyecto";
import {
  MAX_RESPALDO_BYTES,
  fusionarDocumentoDesdeRespaldo,
  nombreRespaldo,
  parsearRespaldo,
  serializarRespaldo
} from "@/lib/respaldo";
import { SUGERENCIAS_APERTURA_MACRO } from "@/lib/promptMacro";
import { SUGERENCIAS_APERTURA_MESO } from "@/lib/promptMeso";
import { SUGERENCIAS_APERTURA_NEUTRAS } from "@/lib/inicio";
import {
  POR_DEFINIR,
  SECCIONES,
  SUGERENCIAS_APERTURA,
  folioNuevo,
  seccionesCompletas,
  type ChatMensaje,
  type Intencion,
  type Microcurriculo,
  type SeccionId
} from "@/lib/schema";
import { clonarJson } from "@/lib/utilidades";

export type ModuloActivo = "micro" | "macro" | "meso";

const CLAVES_PERSISTENCIA_PROYECTO = [
  CLAVE_PROYECTO_V3,
  CLAVE_PROYECTO_V3_TEMP,
  CLAVE_PROYECTO_V3_TEMP_RECUPERACION,
  CLAVE_PROYECTO_V3_RESPALDO,
  CLAVE_PROYECTO_V3_RECUPERACION,
  CLAVE_MICRO_V2,
  CLAVE_MICRO_V1
] as const;

const MAX_UNDO_IA = 8;

type SnapshotUndo = {
  modulo: ModuloActivo;
  documentoId: string | null;
  micro?: Microcurriculo | null;
  marco?: MarcoEducativoInstitucional | null;
  fuentes?: FuenteCurricular[];
  programa?: ProgramaAcademico | null;
  vinculoMarcoId?: string | null;
  mensajes: ChatMensaje[];
  sugerencias: string[];
  intencion: Intencion;
  seccionActiva: string | null;
  crudo: string;
};

function esSeccionMicro(valor: string | null): valor is SeccionId {
  return valor !== null && (SECCIONES as readonly string[]).includes(valor);
}

function nombreErrorPersistencia(error: unknown): string {
  return error instanceof Error ? error.message : "Error de almacenamiento no identificado.";
}

export function useProyectoStore(
  mostrarAviso: (texto: string) => void,
  onResetUI?: () => void
) {
  const [moduloActivo, setModuloActivo] = useState<ModuloActivo>("micro");
  const [hidratado, setHidratado] = useState(false);
  const [avisoPersistencia, setAvisoPersistencia] = useState<string | null>(null);
  const [persistenciaBloqueada, setPersistenciaBloqueada] = useState(false);
  const [datosNoRecuperables, setDatosNoRecuperables] = useState(false);
  const [scopeV3NoSoportado, setScopeV3NoSoportado] = useState(false);
  const [versionProyecto, setVersionProyecto] = useState(0);

  /* Estados visibles del nivel Micro */
  const [micro, setMicro] = useState<Microcurriculo | null>(null);
  const [mensajes, setMensajes] = useState<ChatMensaje[]>([]);
  const [sugerencias, setSugerencias] = useState<string[]>(SUGERENCIAS_APERTURA);
  const [intencion, setIntencion] = useState<Intencion>("entender");
  const [seccionActiva, setSeccionActiva] = useState<SeccionId | null>(null);
  const [crudoUltimo, setCrudoUltimo] = useState("");

  /* Estados visibles del nivel Macro */
  const [marco, setMarco] = useState<MarcoEducativoInstitucional | null>(null);
  const [fuentes, setFuentes] = useState<FuenteCurricular[]>([]);
  const [mensajesMacro, setMensajesMacro] = useState<ChatMensaje[]>([]);
  const [sugerenciasMacro, setSugerenciasMacro] = useState<string[]>(SUGERENCIAS_APERTURA_MACRO);
  const [intencionMacro, setIntencionMacro] = useState<Intencion>("entender");
  const [seccionActivaMacro, setSeccionActivaMacro] = useState<SeccionMacro | null>(null);
  const [crudoMacro, setCrudoMacro] = useState("");

  /* Estados visibles del nivel Meso */
  const [programa, setPrograma] = useState<ProgramaAcademico | null>(null);
  const [vinculoMarcoId, setVinculoMarcoId] = useState<string | null>(null);
  const [mensajesMeso, setMensajesMeso] = useState<ChatMensaje[]>([]);
  const [sugerenciasMeso, setSugerenciasMeso] = useState<string[]>(SUGERENCIAS_APERTURA_MESO);
  const [intencionMeso, setIntencionMeso] = useState<Intencion>("entender");
  const [seccionActivaMeso, setSeccionActivaMeso] = useState<SeccionMeso | null>(null);
  const [crudoMeso, setCrudoMeso] = useState("");

  /* Pila de deshacer por turno IA (hasta 8 pasos) */
  const undoStackRef = useRef<SnapshotUndo[]>([]);
  const [puedeDeshacerIA, setPuedeDeshacerIA] = useState(false);

  const moduloActivoRef = useRef<ModuloActivo>(moduloActivo);
  moduloActivoRef.current = moduloActivo;
  const microRef = useRef<Microcurriculo | null>(null);
  microRef.current = micro;
  const marcoRef = useRef<MarcoEducativoInstitucional | null>(null);
  marcoRef.current = marco;
  const fuentesRef = useRef<FuenteCurricular[]>([]);
  fuentesRef.current = fuentes;
  const programaRef = useRef<ProgramaAcademico | null>(null);
  programaRef.current = programa;
  const crudoRef = useRef("");
  crudoRef.current = crudoUltimo;
  const crudoMacroRef = useRef("");
  crudoMacroRef.current = crudoMacro;
  const crudoMesoRef = useRef("");
  crudoMesoRef.current = crudoMeso;

  const estadoV3Ref = useRef<EstadoGuardadoV3 | null>(null);
  const idProyectoNuevoRef = useRef<string | null>(null);
  const bloqueoPersistenciaRef = useRef(false);
  const scopeV3NoSoportadoRef = useRef(false);
  const legadosPendientesRef = useRef(false);
  const docIdPorModuloRef = useRef<Record<ModuloActivo, string | null>>({
    micro: null,
    macro: null,
    meso: null
  });

  const mostrarAvisoRef = useRef(mostrarAviso);
  mostrarAvisoRef.current = mostrarAviso;
  const onResetUIRef = useRef(onResetUI);
  onResetUIRef.current = onResetUI;

  const idProyectoActual = useCallback((): string => {
    if (estadoV3Ref.current?.proyecto.id) return estadoV3Ref.current.proyecto.id;
    if (!idProyectoNuevoRef.current) idProyectoNuevoRef.current = `proyecto_${folioNuevo()}`;
    return idProyectoNuevoRef.current;
  }, []);

  const mostrarVistaMacro = useCallback((base: EstadoGuardadoV3) => {
    const r = leerVistaMacroV3(base);
    if (!r.ok) throw new Error("la vista del marco no está disponible");
    setMarco(r.vista.marco);
    setFuentes(r.vista.fuentes);
    setMensajesMacro(r.vista.mensajes);
    setSugerenciasMacro(r.vista.sugerencias.length ? r.vista.sugerencias : SUGERENCIAS_APERTURA_MACRO);
    setIntencionMacro(r.vista.intencion);
    setSeccionActivaMacro(r.vista.seccionActiva);
    setCrudoMacro(r.vista.crudo);
    crudoMacroRef.current = r.vista.crudo;
  }, []);

  const recargarMeso = useCallback((estado: EstadoGuardadoV3) => {
    const r = leerVistaMesoV3(estado);
    if (!r.ok) throw new Error("la vista del programa no está disponible");
    setPrograma(r.vista.programa);
    setVinculoMarcoId(r.vista.vinculoMarcoId);
    setMensajesMeso(r.vista.mensajes);
    setSugerenciasMeso(r.vista.sugerencias.length ? r.vista.sugerencias : SUGERENCIAS_APERTURA_MESO);
    setIntencionMeso(r.vista.intencion);
    setSeccionActivaMeso(r.vista.seccionActiva);
    setCrudoMeso(r.vista.crudo);
    crudoMesoRef.current = r.vista.crudo;
  }, []);

  const mostrarVistaMicro = useCallback((base: EstadoGuardadoV3) => {
    const r = leerVistaMicroV3(base);
    if (!r.ok) throw new Error("la vista del microcurrículo no está disponible");
    let microCargado = r.vista.microcurriculo;
    const asigId = base.seleccion.modulo === "micro" ? base.seleccion.documentoId : null;
    const asig = asigId ? base.proyecto.asignaturas.find((a) => a.id === asigId) : null;
    if (microCargado && asig?.programaId) {
      const nombreProg =
        base.proyecto.programas.find((p) => p.id === asig.programaId)?.nombre.trim() ?? "";
      const identProg = microCargado.ident.programa.trim();
      if (nombreProg && nombreProg !== POR_DEFINIR && (!identProg || identProg === POR_DEFINIR)) {
        microCargado = { ...microCargado, ident: { ...microCargado.ident, programa: nombreProg } };
      }
    }
    setMicro(microCargado);
    setMensajes(r.vista.mensajes);
    setSugerencias(r.vista.sugerencias);
    setIntencion(r.vista.intencion);
    setSeccionActiva(esSeccionMicro(r.vista.seccionActiva) ? r.vista.seccionActiva : null);
    setCrudoUltimo(r.vista.crudo);
    crudoRef.current = r.vista.crudo;
  }, []);

  const recargarVistaActiva = useCallback(
    (estado: EstadoGuardadoV3) => {
      if (estado.seleccion.modulo === "macro") mostrarVistaMacro(estado);
      else if (estado.seleccion.modulo === "meso") recargarMeso(estado);
      else if (estado.seleccion.modulo === "micro" || estado.seleccion.modulo === "inicio") {
        mostrarVistaMicro(estado);
      }
    },
    [mostrarVistaMacro, recargarMeso, mostrarVistaMicro]
  );

  /* -------- hidratación inicial desde localStorage -------- */
  useEffect(() => {
    try {
      const carga = cargarEstadoPersistido(window.localStorage);
      if (carga.ok) {
        estadoV3Ref.current = carga.estado;
        idProyectoNuevoRef.current = carga.estado.proyecto.id;
        legadosPendientesRef.current =
          carga.clavesLegadasPendientes.length > 0 ||
          carga.clavesTemporalesPendientes.length > 0 ||
          carga.clavesConflictivas.length > 0;

        const avisarCarga = () => {
          if (!carga.guardado) {
            setAvisoPersistencia(
              "Pude recuperar tu trabajo y está disponible en esta sesión, pero el navegador no confirmó el nuevo guardado. No cierres la pestaña hasta resolverlo."
            );
          } else if (carga.clavesLegadasPendientes.length || carga.clavesTemporalesPendientes.length) {
            setAvisoPersistencia(
              "El proyecto está abierto; quedaron copias locales pendientes de limpieza y no se eliminaron sin confirmación del almacén."
            );
          } else if (carga.clavesConflictivas.length) {
            setAvisoPersistencia(
              "El proyecto está abierto. Conservé algunas claves antiguas que no pude validar; no se sobrescribieron."
            );
          } else {
            setAvisoPersistencia(null);
          }
        };

        const bloquearScope = () => {
          bloqueoPersistenciaRef.current = true;
          scopeV3NoSoportadoRef.current = true;
          setPersistenciaBloqueada(true);
          setScopeV3NoSoportado(true);
          setAvisoPersistencia(
            "Este proyecto está guardado, pero esta página todavía no puede abrir ese módulo. No cambié la selección ni el guardado para proteger sus datos."
          );
        };

        const desbloquear = () => {
          bloqueoPersistenciaRef.current = false;
          scopeV3NoSoportadoRef.current = false;
          setPersistenciaBloqueada(false);
          setScopeV3NoSoportado(false);
          setDatosNoRecuperables(false);
        };

        if (carga.estado.seleccion.modulo === "macro") {
          try {
            mostrarVistaMacro(carga.estado);
            desbloquear();
            docIdPorModuloRef.current = {
              micro: carga.estado.proyecto.asignaturas[0]?.id ?? null,
              macro: carga.estado.seleccion.documentoId,
              meso: carga.estado.proyecto.programas[0]?.id ?? null
            };
            setModuloActivo("macro");
            avisarCarga();
            if (carga.migrado && carga.guardado) mostrarAvisoRef.current("Tu proyecto se migró al formato V3.");
          } catch {
            bloquearScope();
          }
        } else if (carga.estado.seleccion.modulo === "meso") {
          try {
            recargarMeso(carga.estado);
            desbloquear();
            docIdPorModuloRef.current = {
              micro: carga.estado.proyecto.asignaturas[0]?.id ?? null,
              macro: carga.estado.proyecto.marcos[0]?.id ?? null,
              meso: carga.estado.seleccion.documentoId
            };
            setModuloActivo("meso");
            avisarCarga();
            if (carga.migrado && carga.guardado) mostrarAvisoRef.current("Tu proyecto se migró al formato V3.");
          } catch {
            bloquearScope();
          }
        } else {
          try {
            mostrarVistaMicro(carga.estado);
            desbloquear();
            docIdPorModuloRef.current = {
              micro:
                carga.estado.seleccion.modulo === "micro"
                  ? carga.estado.seleccion.documentoId
                  : (carga.estado.proyecto.asignaturas[0]?.id ?? null),
              macro: carga.estado.proyecto.marcos[0]?.id ?? null,
              meso: carga.estado.proyecto.programas[0]?.id ?? null
            };
            avisarCarga();
            if (carga.migrado && carga.guardado) {
              mostrarAvisoRef.current("Tu microcurrículo y conversación se migraron al proyecto V3.");
            }
          } catch {
            bloquearScope();
          }
        }
      } else if (carga.estadoCarga === "sin_datos") {
        estadoV3Ref.current = null;
        idProyectoNuevoRef.current = null;
        bloqueoPersistenciaRef.current = false;
        scopeV3NoSoportadoRef.current = false;
        legadosPendientesRef.current = false;
        setPersistenciaBloqueada(false);
        setScopeV3NoSoportado(false);
        setDatosNoRecuperables(false);
        setAvisoPersistencia(null);
      } else {
        estadoV3Ref.current = null;
        bloqueoPersistenciaRef.current = true;
        legadosPendientesRef.current = false;
        setPersistenciaBloqueada(true);
        setDatosNoRecuperables(true);
        setAvisoPersistencia(
          carga.estadoCarga === "almacen_inaccesible"
            ? "No pude leer el almacenamiento de este navegador. No guardé ni borré nada; puedes seguir solo en memoria o elegir explícitamente empezar de cero."
            : "Encontré datos guardados que no pude leer. Los conservé y bloqueé el guardado automático; puedes elegir explícitamente descartarlos para empezar de cero."
        );
      }
    } catch {
      estadoV3Ref.current = null;
      bloqueoPersistenciaRef.current = true;
      setPersistenciaBloqueada(true);
      setDatosNoRecuperables(true);
      setAvisoPersistencia(
        "No pude acceder al guardado de este navegador. No se sobrescribió nada; elige explícitamente empezar de cero si quieres descartarlo."
      );
    }
    setHidratado(true);
  }, [mostrarVistaMacro, recargarMeso, mostrarVistaMicro]);

  const vistaMicroActual = useCallback(
    (): VistaMicroPersistible => ({
      microcurriculo: microRef.current,
      mensajes,
      sugerencias,
      intencion,
      seccionActiva,
      crudo: crudoUltimo
    }),
    [mensajes, sugerencias, intencion, seccionActiva, crudoUltimo]
  );

  const vistaMacroActual = useCallback(
    (): VistaMacroPersistible => ({
      marco: marcoRef.current,
      fuentes,
      mensajes: mensajesMacro,
      sugerencias: sugerenciasMacro,
      intencion: intencionMacro,
      seccionActiva: seccionActivaMacro,
      crudo: crudoMacro
    }),
    [fuentes, mensajesMacro, sugerenciasMacro, intencionMacro, seccionActivaMacro, crudoMacro]
  );

  const vistaMesoActual = useCallback(
    (): VistaMesoPersistible => ({
      programa: programaRef.current,
      vinculoMarcoId,
      mensajes: mensajesMeso,
      sugerencias: sugerenciasMeso,
      intencion: intencionMeso,
      seccionActiva: seccionActivaMeso,
      crudo: crudoMeso
    }),
    [vinculoMarcoId, mensajesMeso, sugerenciasMeso, intencionMeso, seccionActivaMeso, crudoMeso]
  );

  const guardarVistaActual = useCallback((): EstadoGuardadoV3 | null => {
    const base = estadoV3Ref.current;
    if (!base) return null;
    if (moduloActivoRef.current === "micro") {
      const vista = vistaMicroActual();
      if (vista.microcurriculo === null && vista.mensajes.length === 0) return base;
      const siguiente = aplicarVistaMicroV3(base, vista, idProyectoActual());
      estadoV3Ref.current = siguiente;
      return siguiente;
    }
    if (moduloActivoRef.current === "macro") {
      const vista = vistaMacroActual();
      if (vista.marco === null && vista.mensajes.length === 0) return base;
      const siguiente = aplicarVistaMacroV3(base, vista, idProyectoActual());
      estadoV3Ref.current = siguiente;
      return siguiente;
    }
    const vista = vistaMesoActual();
    if (vista.programa === null && vista.mensajes.length === 0) return base;
    const siguiente = aplicarVistaMesoV3(base, vista, idProyectoActual());
    estadoV3Ref.current = siguiente;
    return siguiente;
  }, [vistaMicroActual, vistaMacroActual, vistaMesoActual, idProyectoActual]);

  /* -------- autosave único y unificado para los tres niveles -------- */
  useEffect(() => {
    if (!hidratado || bloqueoPersistenciaRef.current || scopeV3NoSoportadoRef.current) return;
    if (moduloActivo === "micro" && micro === null && mensajes.length === 0) return;
    if (moduloActivo === "macro" && marco === null && mensajesMacro.length === 0) return;
    if (moduloActivo === "meso" && programa === null && mensajesMeso.length === 0) return;

    const id = window.setTimeout(() => {
      try {
        const pid = idProyectoActual();
        const base = estadoV3Ref.current ?? crearEstadoGuardadoV3Vacio(pid);
        const siguiente =
          moduloActivo === "micro"
            ? aplicarVistaMicroV3(base, vistaMicroActual(), pid)
            : moduloActivo === "macro"
              ? aplicarVistaMacroV3(base, vistaMacroActual(), pid)
              : aplicarVistaMesoV3(base, vistaMesoActual(), pid);
        estadoV3Ref.current = siguiente;
        const guardado = guardarEstadoV3(window.localStorage, siguiente);
        if (!guardado.ok) {
          setAvisoPersistencia(
            `El proyecto sigue disponible en esta sesión, pero no se pudo guardar en el navegador (${guardado.error}). No cierres la pestaña hasta resolverlo.`
          );
          return;
        }
        estadoV3Ref.current = guardado.estado;
        setVersionProyecto((v) => v + 1);

        if (guardado.estado.seleccion.modulo === "macro" && guardado.estado.seleccion.documentoId) {
          const mid = guardado.estado.seleccion.documentoId;
          setMarco((prev) => (prev && prev.id !== mid ? { ...prev, id: mid } : prev));
        } else if (guardado.estado.seleccion.modulo === "meso" && guardado.estado.seleccion.documentoId) {
          const pidDoc = guardado.estado.seleccion.documentoId;
          setPrograma((prev) => (prev && prev.id !== pidDoc ? { ...prev, id: pidDoc } : prev));
        }

        const temporalPendiente = guardado.clavesTemporalesPendientes.length > 0;
        if (legadosPendientesRef.current) {
          const limpieza = cargarEstadoPersistido(window.localStorage);
          if (limpieza.ok && limpieza.guardado) {
            estadoV3Ref.current = limpieza.estado;
            legadosPendientesRef.current =
              limpieza.clavesLegadasPendientes.length > 0 ||
              limpieza.clavesTemporalesPendientes.length > 0 ||
              limpieza.clavesConflictivas.length > 0;
            if (limpieza.clavesConflictivas.length) {
              setAvisoPersistencia("El proyecto se guardó; conservé copias antiguas que no pude validar.");
              return;
            }
          }
        }
        setAvisoPersistencia(
          temporalPendiente || legadosPendientesRef.current
            ? "El proyecto se guardó, pero quedaron claves locales pendientes de limpieza."
            : null
        );
      } catch (err) {
        setAvisoPersistencia(
          `El proyecto sigue disponible en esta sesión, pero no se pudo guardar (${nombreErrorPersistencia(err)}). No cierres la pestaña hasta resolverlo.`
        );
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [
    hidratado,
    moduloActivo,
    micro,
    mensajes,
    sugerencias,
    intencion,
    seccionActiva,
    crudoUltimo,
    marco,
    fuentes,
    mensajesMacro,
    sugerenciasMacro,
    intencionMacro,
    seccionActivaMacro,
    crudoMacro,
    programa,
    vinculoMarcoId,
    mensajesMeso,
    sugerenciasMeso,
    intencionMeso,
    seccionActivaMeso,
    crudoMeso,
    idProyectoActual,
    vistaMicroActual,
    vistaMacroActual,
    vistaMesoActual
  ]);

  const persistirProyecto = useCallback(
    (estado: EstadoGuardadoV3, exito?: string): boolean => {
      const guardado = guardarEstadoV3(window.localStorage, estado);
      if (!guardado.ok) {
        setAvisoPersistencia(
          "El proyecto sigue disponible en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
        );
        return false;
      }
      estadoV3Ref.current = guardado.estado;
      idProyectoNuevoRef.current = guardado.estado.proyecto.id;
      recargarVistaActiva(guardado.estado);
      setVersionProyecto((v) => v + 1);
      setAvisoPersistencia(null);
      if (exito) mostrarAvisoRef.current(exito);
      return true;
    },
    [recargarVistaActiva]
  );

  /** Limpia las vistas y el almacenamiento local sin recargar la pestaña (uso interno y multi-proyecto). */
  const limpiarProyectoLocalSilencioso = useCallback((): boolean => {
    const vistaVacia = vistaMicroVacia();
    setMicro(vistaVacia.microcurriculo);
    setMensajes(vistaVacia.mensajes);
    setSugerencias(SUGERENCIAS_APERTURA_NEUTRAS);
    setIntencion(vistaVacia.intencion);
    setSeccionActiva(null);
    setCrudoUltimo(vistaVacia.crudo);

    const vistaMacroVaciaNueva = vistaMacroVacia();
    setMarco(vistaMacroVaciaNueva.marco);
    setFuentes(vistaMacroVaciaNueva.fuentes);
    setMensajesMacro(vistaMacroVaciaNueva.mensajes);
    setSugerenciasMacro(SUGERENCIAS_APERTURA_MACRO);
    setIntencionMacro(vistaMacroVaciaNueva.intencion);
    setSeccionActivaMacro(vistaMacroVaciaNueva.seccionActiva);
    setCrudoMacro(vistaMacroVaciaNueva.crudo);

    const vistaMesoVaciaNueva = vistaMesoVacia();
    setPrograma(vistaMesoVaciaNueva.programa);
    setVinculoMarcoId(vistaMesoVaciaNueva.vinculoMarcoId);
    setMensajesMeso(vistaMesoVaciaNueva.mensajes);
    setSugerenciasMeso(SUGERENCIAS_APERTURA_MESO);
    setIntencionMeso(vistaMesoVaciaNueva.intencion);
    setSeccionActivaMeso(vistaMesoVaciaNueva.seccionActiva);
    setCrudoMeso(vistaMesoVaciaNueva.crudo);

    setModuloActivo("micro");
    undoStackRef.current = [];
    setPuedeDeshacerIA(false);
    onResetUIRef.current?.();

    estadoV3Ref.current = null;
    idProyectoNuevoRef.current = null;
    legadosPendientesRef.current = false;
    docIdPorModuloRef.current = { micro: null, macro: null, meso: null };
    scopeV3NoSoportadoRef.current = false;
    setScopeV3NoSoportado(false);

    const clavesFallidas: string[] = [];
    for (const clave of CLAVES_PERSISTENCIA_PROYECTO) {
      try {
        window.localStorage.removeItem(clave);
        if (window.localStorage.getItem(clave) !== null) clavesFallidas.push(clave);
      } catch {
        clavesFallidas.push(clave);
      }
    }

    if (clavesFallidas.length) {
      bloqueoPersistenciaRef.current = true;
      setPersistenciaBloqueada(true);
      setDatosNoRecuperables(true);
      setAvisoPersistencia(
        "No pude confirmar la limpieza de todas las claves del proyecto. No guardaré encima de los restos."
      );
      return false;
    }

    bloqueoPersistenciaRef.current = false;
    setPersistenciaBloqueada(false);
    setDatosNoRecuperables(false);
    setAvisoPersistencia(null);
    setVersionProyecto((v) => v + 1);
    return true;
  }, []);

  /** Reemplaza todo el proyecto activo sin recargar la ventana (al abrir o crear en la nube). */
  const reemplazarEstadoProyecto = useCallback(
    (estado: EstadoGuardadoV3 | null, opciones?: { mensaje?: string; silencioso?: boolean }): boolean => {
      if (estado === null) {
        const ok = limpiarProyectoLocalSilencioso();
        if (ok && opciones?.mensaje && !opciones.silencioso) {
          mostrarAvisoRef.current(opciones.mensaje);
        }
        return ok;
      }
      const guardado = guardarEstadoV3(window.localStorage, estado);
      if (!guardado.ok) {
        setAvisoPersistencia(
          "No se pudo guardar el proyecto recibido en el almacenamiento de este navegador."
        );
        return false;
      }
      const limpio = guardado.estado;
      estadoV3Ref.current = limpio;
      idProyectoNuevoRef.current = limpio.proyecto.id;
      bloqueoPersistenciaRef.current = false;
      scopeV3NoSoportadoRef.current = false;
      legadosPendientesRef.current = false;
      setPersistenciaBloqueada(false);
      setScopeV3NoSoportado(false);
      setDatosNoRecuperables(false);
      setAvisoPersistencia(null);

      docIdPorModuloRef.current = {
        micro:
          limpio.seleccion.modulo === "micro"
            ? limpio.seleccion.documentoId
            : (limpio.proyecto.asignaturas[0]?.id ?? null),
        macro:
          limpio.seleccion.modulo === "macro"
            ? limpio.seleccion.documentoId
            : (limpio.proyecto.marcos[0]?.id ?? null),
        meso:
          limpio.seleccion.modulo === "meso"
            ? limpio.seleccion.documentoId
            : (limpio.proyecto.programas[0]?.id ?? null)
      };

      const sigModulo: ModuloActivo =
        limpio.seleccion.modulo === "macro"
          ? "macro"
          : limpio.seleccion.modulo === "meso"
            ? "meso"
            : "micro";
      setModuloActivo(sigModulo);
      recargarVistaActiva(limpio);
      undoStackRef.current = [];
      setPuedeDeshacerIA(false);
      onResetUIRef.current?.();
      setVersionProyecto((v) => v + 1);
      if (opciones?.mensaje && !opciones.silencioso) {
        mostrarAvisoRef.current(opciones.mensaje);
      }
      return true;
    },
    [limpiarProyectoLocalSilencioso, recargarVistaActiva]
  );

  /** Actualiza el nombre visible del proyecto activo en el estado local. */
  const renombrarProyectoActual = useCallback((nuevoNombre: string): boolean => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base) return false;
    const limpio = nuevoNombre.trim().slice(0, 120);
    if (!limpio) return false;
    const siguiente: EstadoGuardadoV3 = {
      ...base,
      proyecto: { ...base.proyecto, nombre: limpio }
    };
    return persistirProyectoRef.current(siguiente);
  }, []);

  /* -------- Deshacer último turno de IA -------- */
  const guardarSnapshotUndo = useCallback((modulo: ModuloActivo) => {
    const sel = estadoV3Ref.current?.seleccion;
    const documentoId = sel && sel.modulo === modulo ? sel.documentoId : null;
    const snap: SnapshotUndo =
      modulo === "micro"
        ? {
            modulo,
            documentoId,
            micro: clonarJson(microRef.current),
            mensajes: clonarJson(mensajes),
            sugerencias: [...sugerencias],
            intencion,
            seccionActiva,
            crudo: crudoRef.current
          }
        : modulo === "macro"
          ? {
              modulo,
              documentoId,
              marco: clonarJson(marcoRef.current),
              fuentes: clonarJson(fuentesRef.current),
              mensajes: clonarJson(mensajesMacro),
              sugerencias: [...sugerenciasMacro],
              intencion: intencionMacro,
              seccionActiva: seccionActivaMacro,
              crudo: crudoMacroRef.current
            }
          : {
              modulo,
              documentoId,
              programa: clonarJson(programaRef.current),
              vinculoMarcoId,
              mensajes: clonarJson(mensajesMeso),
              sugerencias: [...sugerenciasMeso],
              intencion: intencionMeso,
              seccionActiva: seccionActivaMeso,
              crudo: crudoMesoRef.current
            };
    undoStackRef.current = [...undoStackRef.current.slice(-(MAX_UNDO_IA - 1)), snap];
    setPuedeDeshacerIA(true);
  }, [
    mensajes,
    sugerencias,
    intencion,
    seccionActiva,
    mensajesMacro,
    sugerenciasMacro,
    intencionMacro,
    seccionActivaMacro,
    vinculoMarcoId,
    mensajesMeso,
    sugerenciasMeso,
    intencionMeso,
    seccionActivaMeso
  ]);

  const deshacerUltimoTurnoIA = useCallback(() => {
    const snap = undoStackRef.current.pop();
    setPuedeDeshacerIA(undoStackRef.current.length > 0);
    if (!snap) return;
    if (snap.modulo === "micro") {
      setMicro(snap.micro ?? null);
      setMensajes(snap.mensajes);
      setSugerencias(snap.sugerencias);
      setIntencion(snap.intencion);
      setSeccionActiva(esSeccionMicro(snap.seccionActiva) ? snap.seccionActiva : null);
      setCrudoUltimo(snap.crudo);
      crudoRef.current = snap.crudo;
    } else if (snap.modulo === "macro") {
      setMarco(snap.marco ?? null);
      if (snap.fuentes) setFuentes(snap.fuentes);
      setMensajesMacro(snap.mensajes);
      setSugerenciasMacro(snap.sugerencias);
      setIntencionMacro(snap.intencion);
      setSeccionActivaMacro(snap.seccionActiva as SeccionMacro | null);
      setCrudoMacro(snap.crudo);
      crudoMacroRef.current = snap.crudo;
    } else {
      setPrograma(snap.programa ?? null);
      setVinculoMarcoId(snap.vinculoMarcoId ?? null);
      setMensajesMeso(snap.mensajes);
      setSugerenciasMeso(snap.sugerencias);
      setIntencionMeso(snap.intencion);
      setSeccionActivaMeso(snap.seccionActiva as SeccionMeso | null);
      setCrudoMeso(snap.crudo);
      crudoMesoRef.current = snap.crudo;
    }
    setModuloActivo(snap.modulo);
    mostrarAvisoRef.current("Se revirtió el último cambio generado por el asistente.");
  }, []);

  /* -------- Marca y documento formal -------- */
  const guardarVistaActualRef = useRef(guardarVistaActual);
  guardarVistaActualRef.current = guardarVistaActual;
  const persistirProyectoRef = useRef(persistirProyecto);
  persistirProyectoRef.current = persistirProyecto;

  const guardarMarca = useCallback((kit: BrandKit) => {
    if (bloqueoPersistenciaRef.current || scopeV3NoSoportadoRef.current) return;
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base) {
      mostrarAvisoRef.current("Todavía no hay proyecto donde guardar la marca.");
      return;
    }
    const proyecto = clonarJson(base.proyecto);
    const ik = proyecto.brandKits.findIndex((k) => k.id === kit.id);
    if (ik === -1) proyecto.brandKits.push({ ...kit });
    else proyecto.brandKits[ik] = { ...kit };
    persistirProyectoRef.current({ ...base, proyecto }, "Marca guardada en el proyecto.");
  }, []);

  const guardarFormal = useCallback(
    (identidad: IdentidadInstitucional, config: ConfigDocumentoFormal, marcoId?: string | null) => {
      if (bloqueoPersistenciaRef.current || scopeV3NoSoportadoRef.current) return;
      const base = estadoV3Ref.current;
      if (!base) return;
      const proyecto = clonarJson(base.proyecto);
      if (marcoId && proyecto.marcos.some((m) => m.id === marcoId)) {
        proyecto.identidadesPorMarco = {
          ...(proyecto.identidadesPorMarco ?? {}),
          [marcoId]: { ...identidad }
        };
        if (proyecto.marcos.length <= 1) {
          proyecto.identidadInstitucional = { ...identidad };
        }
      } else {
        proyecto.identidadInstitucional = { ...identidad };
      }
    const lista = [...(proyecto.configuracionesFormales ?? [])];
    const idx = lista.findIndex((c) => c.nivel === config.nivel && c.documentoId === config.documentoId);
    if (idx === -1) lista.push({ ...config });
    else lista[idx] = { ...config };
    proyecto.configuracionesFormales = lista;
    const guardado = guardarEstadoV3(window.localStorage, { ...base, proyecto });
    if (!guardado.ok) {
      setAvisoPersistencia(
        "Los cambios del documento final siguen en esta sesión, pero no se pudieron guardar en el navegador."
      );
      return;
    }
    estadoV3Ref.current = guardado.estado;
    setVersionProyecto((v) => v + 1);
  }, []);

  /* -------- Navegación entre documentos y vínculos -------- */
  function existeDocumento(base: EstadoGuardadoV3, modulo: ModuloActivo, id: string): boolean {
    if (modulo === "micro") return base.proyecto.asignaturas.some((a) => a.id === id);
    if (modulo === "macro") return base.proyecto.marcos.some((m) => m.id === id);
    return base.proyecto.programas.some((p) => p.id === id);
  }

  const abrirDocumento = useCallback(
    (modulo: ModuloActivo, id: string | null) => {
      try {
        const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
        if (!base) {
          if (modulo !== moduloActivoRef.current) setModuloActivo(modulo);
          return;
        }
        if (id !== null && !existeDocumento(base, modulo, id)) {
          throw new Error("ese documento ya no existe en el proyecto");
        }
        const seleccion =
          modulo === "micro"
            ? id === null
              ? { modulo: "inicio" as const, documentoId: null }
              : { modulo: "micro" as const, documentoId: id }
            : { modulo, documentoId: id };
        const conSeleccion: EstadoGuardadoV3 = { ...base, seleccion };
        estadoV3Ref.current = conSeleccion;
        docIdPorModuloRef.current[modulo] = id;

        if (modulo === "macro") mostrarVistaMacro(conSeleccion);
        else if (modulo === "meso") recargarMeso(conSeleccion);
        else mostrarVistaMicro(conSeleccion);
        if (modulo !== moduloActivoRef.current) setModuloActivo(modulo);

        const guardado = guardarEstadoV3(window.localStorage, conSeleccion);
        if (!guardado.ok) {
          setAvisoPersistencia(
            "El proyecto sigue disponible en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
          );
        } else {
          estadoV3Ref.current = guardado.estado;
        }
        setVersionProyecto((v) => v + 1);
      } catch (err) {
        setAvisoPersistencia(
          `No pude abrir ese documento (${nombreErrorPersistencia(err)}). No se perdió nada: sigues donde estabas.`
        );
      }
    },
    [mostrarVistaMacro, recargarMeso, mostrarVistaMicro]
  );

  const nuevoDocumento = useCallback(
    (modulo: ModuloActivo, opciones?: { silencioso?: boolean }) => {
      if (scopeV3NoSoportadoRef.current) return;
      try {
        const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
        if (!base) {
          if (modulo === "macro" || modulo === "meso") {
            const inicial = crearEstadoGuardadoV3Vacio(idProyectoActual());
            inicial.seleccion = { modulo, documentoId: null };
            estadoV3Ref.current = inicial;
            docIdPorModuloRef.current[modulo] = null;
            if (modulo === "macro") mostrarVistaMacro(inicial);
            else recargarMeso(inicial);
            if (modulo !== moduloActivoRef.current) setModuloActivo(modulo);
            setVersionProyecto((v) => v + 1);
            if (!opciones?.silencioso) {
              mostrarAvisoRef.current(
                modulo === "meso"
                  ? "Listo para un nuevo programa: descríbelo en el chat."
                  : "Listo para un nuevo marco institucional: descríbelo en el chat."
              );
            }
            return;
          }
          const vacia = vistaMicroVacia();
          setMicro(vacia.microcurriculo);
          setMensajes(vacia.mensajes);
          setSugerencias(SUGERENCIAS_APERTURA);
          setIntencion(vacia.intencion);
          setSeccionActiva(null);
          setCrudoUltimo(vacia.crudo);
          if (modulo !== moduloActivoRef.current) setModuloActivo(modulo);
          if (!opciones?.silencioso) {
            mostrarAvisoRef.current("Listo para una nueva asignatura: descríbela en el chat.");
          }
          return;
        }
        const seleccion =
          modulo === "micro"
            ? { modulo: "inicio" as const, documentoId: null }
            : { modulo, documentoId: null };
        const conversaciones = { ...base.conversaciones };
        delete conversaciones[modulo === "micro" ? "inicio" : `${modulo}:sin-documento`];
        const conSeleccion: EstadoGuardadoV3 = { ...base, conversaciones, seleccion };
        estadoV3Ref.current = conSeleccion;
        docIdPorModuloRef.current[modulo] = null;

        if (modulo === "macro") mostrarVistaMacro(conSeleccion);
        else if (modulo === "meso") recargarMeso(conSeleccion);
        else mostrarVistaMicro(conSeleccion);
        if (modulo !== moduloActivoRef.current) setModuloActivo(modulo);

        const guardado = guardarEstadoV3(window.localStorage, conSeleccion);
        if (!guardado.ok) {
          setAvisoPersistencia(
            "El proyecto sigue disponible en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
          );
        } else {
          estadoV3Ref.current = guardado.estado;
        }
        setVersionProyecto((v) => v + 1);
        if (!opciones?.silencioso) {
          mostrarAvisoRef.current(
            modulo === "micro"
              ? "Listo para una nueva asignatura: lo anterior quedó guardado en el proyecto."
              : modulo === "meso"
                ? "Listo para un nuevo programa: lo anterior quedó guardado en el proyecto."
                : "Listo para un nuevo marco: lo anterior quedó guardado en el proyecto."
          );
        }
      } catch (err) {
        setAvisoPersistencia(
          `No pude empezar un documento nuevo (${nombreErrorPersistencia(err)}). No se perdió nada: sigues donde estabas.`
        );
      }
    },
    [mostrarVistaMacro, recargarMeso, mostrarVistaMicro]
  );

  const ejecutarCambioModulo = useCallback(
    (destino: ModuloActivo) => {
      try {
        let base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
        if (base) {
          const sel = base.seleccion;
          if (sel.modulo === "micro" || sel.modulo === "macro" || sel.modulo === "meso") {
            docIdPorModuloRef.current[sel.modulo] = sel.documentoId;
          }
          const recordado = docIdPorModuloRef.current[destino];
          const primero =
            destino === "micro"
              ? base.proyecto.asignaturas[0]?.id
              : destino === "macro"
                ? base.proyecto.marcos[0]?.id
                : base.proyecto.programas[0]?.id;
          const candidato = recordado ?? primero ?? null;
          const existe = candidato === null || existeDocumento(base, destino, candidato);
          const elegido = existe ? candidato : null;
          const conSeleccion: EstadoGuardadoV3 =
            destino === "micro" && elegido === null
              ? { ...base, seleccion: { modulo: "inicio", documentoId: null } }
              : { ...base, seleccion: { modulo: destino, documentoId: elegido } };
          base = conSeleccion;
          estadoV3Ref.current = base;

          if (destino === "macro") mostrarVistaMacro(base);
          else if (destino === "meso") recargarMeso(base);
          else mostrarVistaMicro(base);
          docIdPorModuloRef.current[destino] = destino === "micro" && elegido === null ? null : elegido;
          setModuloActivo(destino);

          const guardado = guardarEstadoV3(window.localStorage, base);
          if (!guardado.ok) {
            setAvisoPersistencia(
              "El proyecto sigue disponible en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
            );
          } else {
            estadoV3Ref.current = guardado.estado;
          }
          setVersionProyecto((v) => v + 1);
        } else {
          setModuloActivo(destino);
        }
      } catch (err) {
        setAvisoPersistencia(
          `No pude cambiar de módulo (${nombreErrorPersistencia(err)}). No se perdió nada: sigues donde estabas.`
        );
      }
    },
    [mostrarVistaMacro, recargarMeso, mostrarVistaMicro]
  );

  const nuevoHilo = useCallback(() => {
    if (scopeV3NoSoportadoRef.current) return;
    try {
      const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
      if (!base) {
        const vacia = vistaMicroVacia();
        setMicro(vacia.microcurriculo);
        setMensajes(vacia.mensajes);
        setSugerencias(SUGERENCIAS_APERTURA_NEUTRAS);
        setIntencion(vacia.intencion);
        setSeccionActiva(null);
        setCrudoUltimo(vacia.crudo);
        setModuloActivo("micro");
        return;
      }
      const conInicio: EstadoGuardadoV3 = { ...base, seleccion: { modulo: "inicio", documentoId: null } };
      const limpio = aplicarVistaMicroV3(
        conInicio,
        { ...vistaMicroVacia(), mensajes: [], sugerencias: SUGERENCIAS_APERTURA_NEUTRAS },
        idProyectoActual()
      );
      estadoV3Ref.current = limpio;
      mostrarVistaMicro(limpio);
      setSugerencias(SUGERENCIAS_APERTURA_NEUTRAS);
      setModuloActivo("micro");
      const guardado = guardarEstadoV3(window.localStorage, limpio);
      if (!guardado.ok) {
        setAvisoPersistencia(
          "El proyecto sigue disponible en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
        );
      } else {
        estadoV3Ref.current = guardado.estado;
      }
      setVersionProyecto((v) => v + 1);
    } catch (err) {
      setAvisoPersistencia(
        `No pude empezar un documento nuevo (${nombreErrorPersistencia(err)}). No se perdió nada: sigues donde estabas.`
      );
    }
  }, [idProyectoActual, mostrarVistaMicro]);

  const nuevo = useCallback(
    (abortarEnCurso: () => void, hayAlgoQueBorrar: boolean) => {
      if (scopeV3NoSoportadoRef.current) return;
      if (hayAlgoQueBorrar) {
        const detalleRecuperacion = datosNoRecuperables
          ? " También se eliminarán las claves guardadas que no se pudieron leer y sus respaldos."
          : "";
        const ok = window.confirm(
          `¿Descartar este proyecto y empezar de cero?\n\nSe borrarán de este navegador las conversaciones, el microcurrículo, el marco, el programa y los respaldos del proyecto. No se puede deshacer.${detalleRecuperacion}`
        );
        if (!ok) return;
      }

      abortarEnCurso();
      const vistaVacia = vistaMicroVacia();
      setMicro(vistaVacia.microcurriculo);
      setMensajes(vistaVacia.mensajes);
      setSugerencias(SUGERENCIAS_APERTURA_NEUTRAS);
      setIntencion(vistaVacia.intencion);
      setSeccionActiva(null);
      setCrudoUltimo(vistaVacia.crudo);

      const vistaMacroVaciaNueva = vistaMacroVacia();
      setMarco(vistaMacroVaciaNueva.marco);
      setFuentes(vistaMacroVaciaNueva.fuentes);
      setMensajesMacro(vistaMacroVaciaNueva.mensajes);
      setSugerenciasMacro(SUGERENCIAS_APERTURA_MACRO);
      setIntencionMacro(vistaMacroVaciaNueva.intencion);
      setSeccionActivaMacro(vistaMacroVaciaNueva.seccionActiva);
      setCrudoMacro(vistaMacroVaciaNueva.crudo);

      const vistaMesoVaciaNueva = vistaMesoVacia();
      setPrograma(vistaMesoVaciaNueva.programa);
      setVinculoMarcoId(vistaMesoVaciaNueva.vinculoMarcoId);
      setMensajesMeso(vistaMesoVaciaNueva.mensajes);
      setSugerenciasMeso(SUGERENCIAS_APERTURA_MESO);
      setIntencionMeso(vistaMesoVaciaNueva.intencion);
      setSeccionActivaMeso(vistaMesoVaciaNueva.seccionActiva);
      setCrudoMeso(vistaMesoVaciaNueva.crudo);

      setModuloActivo("micro");
      undoStackRef.current = [];
      setPuedeDeshacerIA(false);
      onResetUI?.();

      estadoV3Ref.current = null;
      idProyectoNuevoRef.current = null;
      legadosPendientesRef.current = false;
      docIdPorModuloRef.current = { micro: null, macro: null, meso: null };
      scopeV3NoSoportadoRef.current = false;
      setScopeV3NoSoportado(false);

      const clavesFallidas: string[] = [];
      for (const clave of CLAVES_PERSISTENCIA_PROYECTO) {
        try {
          window.localStorage.removeItem(clave);
          if (window.localStorage.getItem(clave) !== null) clavesFallidas.push(clave);
        } catch {
          clavesFallidas.push(clave);
        }
      }

      if (clavesFallidas.length) {
        bloqueoPersistenciaRef.current = true;
        setPersistenciaBloqueada(true);
        setDatosNoRecuperables(true);
        setAvisoPersistencia(
          "No pude confirmar la limpieza de todas las claves del proyecto. No guardaré encima de los restos; puedes volver a intentar «Conversación nueva»."
        );
        return;
      }

      bloqueoPersistenciaRef.current = false;
      setPersistenciaBloqueada(false);
      setDatosNoRecuperables(false);
      setAvisoPersistencia(null);
      setVersionProyecto((v) => v + 1);
      mostrarAvisoRef.current("Empezamos una conversación nueva. Lo anterior se descartó de este navegador.");
    },
    [datosNoRecuperables, onResetUI]
  );

  /* -------- Acciones sobre vínculos, catálogo y respaldo -------- */
  const registrarFuenteDesdeAdjunto = useCallback(
    (fuente: FuenteCurricular) => {
      const base = estadoV3Ref.current ?? crearEstadoGuardadoV3Vacio(idProyectoActual());
      if (!estadoV3Ref.current) estadoV3Ref.current = base;
      const yaExiste = base.proyecto.fuentesCurriculares.some((f) => f.id === fuente.id);
      const previa = base.proyecto.fuentesCurriculares.find((f) => f.id === fuente.id);
      const siguiente: EstadoGuardadoV3 = {
        ...base,
        proyecto: {
          ...base.proyecto,
          fuentesCurriculares: yaExiste
            ? base.proyecto.fuentesCurriculares
            : [...base.proyecto.fuentesCurriculares, fuente]
        }
      };
      estadoV3Ref.current = siguiente;
      if (!yaExiste) setFuentes((lista) => [...lista, fuente]);
      const guardado = guardarEstadoV3(window.localStorage, siguiente);
      if (!guardado.ok) {
        setAvisoPersistencia(
          "La fuente se registró en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
        );
      } else {
        estadoV3Ref.current = guardado.estado;
      }
      setVersionProyecto((v) => v + 1);
      return { yaExiste, titulo: previa?.titulo ?? fuente.titulo };
    },
    [idProyectoActual]
  );

  const vincularAsignaturaAlPrograma = useCallback((asignaturaId: string) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    const prog = programaRef.current;
    if (!base || !prog) return;
    const programaId = (base.seleccion.modulo === "meso" ? base.seleccion.documentoId : null) || prog.id;
    if (!programaId) {
      setAvisoPersistencia("No pude vincular esa asignatura. No se cambió nada.");
      return;
    }
    const siguiente = vincularAsignaturaAPrograma(base, programaId, asignaturaId);
    if (!siguiente) {
      setAvisoPersistencia("No pude vincular esa asignatura. No se cambió nada.");
      return;
    }
    setAvisoPersistencia(null);
    persistirProyectoRef.current(siguiente, "Asignatura vinculada al programa.");
  }, []);

  const desvincularAsignaturaDelPrograma = useCallback((asignaturaId: string) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base) return;
    const siguiente = desvincularAsignatura(base, asignaturaId);
    if (!siguiente) {
      setAvisoPersistencia("No pude desvincular esa asignatura. No se cambió nada.");
      return;
    }
    setAvisoPersistencia(null);
    persistirProyectoRef.current(siguiente, "Asignatura desvinculada. La ficha se conserva.");
  }, []);

  /** Vincula o desvincula la asignatura visible directamente desde el editor Micro. */
  const vincularProgramaDesdeMicro = useCallback((programaId: string | null) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base || base.seleccion.modulo !== "micro" || !base.seleccion.documentoId) {
      mostrarAvisoRef.current("Guarda o genera primero la asignatura para vincularla con un programa.");
      return;
    }
    const asigId = base.seleccion.documentoId;
    if (!programaId) {
      const siguiente = desvincularAsignatura(base, asigId);
      if (siguiente) persistirProyectoRef.current(siguiente, "Asignatura desvinculada del programa.");
      return;
    }
    const conVinculo = vincularAsignaturaAPrograma(base, programaId, asigId);
    if (!conVinculo) {
      mostrarAvisoRef.current("No se pudo vincular con el programa elegido.");
      return;
    }
    const nombreProg = conVinculo.proyecto.programas.find((p) => p.id === programaId)?.nombre?.trim();
    if (nombreProg && microRef.current) {
      const actualizado = {
        ...microRef.current,
        ident: { ...microRef.current.ident, programa: nombreProg }
      };
      setMicro(actualizado);
      const conNombre = aplicarVistaMicroV3(
        conVinculo,
        {
          microcurriculo: actualizado,
          mensajes,
          sugerencias,
          intencion,
          seccionActiva,
          crudo: crudoRef.current
        },
        conVinculo.proyecto.id
      );
      persistirProyectoRef.current(conNombre, `Asignatura vinculada a «${nombreProg}».`);
    } else {
      persistirProyectoRef.current(conVinculo, "Asignatura vinculada al programa.");
    }
  }, [mensajes, sugerencias, intencion, seccionActiva]);

  const alternarAlineacion = useCallback((origen: NodoCurricular, destino: NodoCurricular) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base || scopeV3NoSoportadoRef.current) return;
    const progIdActivo = base.seleccion.modulo === "meso" ? base.seleccion.documentoId : null;
    const existe = existeAlineacion(base.proyecto, origen, destino);
    const siguienteEstado = existe
      ? quitarAlineacion(base, origen, destino)
      : definirAlineacion(base, origen, destino);
    if (!siguienteEstado) {
      mostrarAvisoRef.current("No se pudo actualizar ese vínculo en la trazabilidad.");
      return;
    }
    if (progIdActivo && base.seleccion.modulo === "meso") {
      const prog = siguienteEstado.proyecto.programas.find((p) => p.id === progIdActivo);
      if (prog) setPrograma(prog);
    }
    const guardado = guardarEstadoV3(window.localStorage, siguienteEstado);
    if (!guardado.ok) {
      setAvisoPersistencia(
        "El vínculo quedó en esta sesión, pero no se pudo guardar en el navegador. No cierres la pestaña hasta resolverlo."
      );
      return;
    }
    estadoV3Ref.current = guardado.estado;
    setVersionProyecto((v) => v + 1);
  }, []);

  const duplicarDesdeCatalogo = useCallback(
    (nivel: NivelCatalogo, id: string, onAbrirTrabajo?: () => void) => {
      const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
      if (!base) return;
      const r = duplicarDocumento(base.proyecto, nivel, id);
      if (!r.ok) {
        mostrarAvisoRef.current(r.motivo);
        return;
      }
      if (onAbrirTrabajo) {
        if (!persistirProyectoRef.current({ ...base, proyecto: r.proyecto }, "Documento duplicado como base.")) return;
        abrirDocumento(nivel, r.nuevoId);
        onAbrirTrabajo();
        return;
      }
      persistirProyectoRef.current(
        { ...base, proyecto: r.proyecto },
        "Copia creada en el proyecto. Pulsa «Abrir» cuando quieras editarla."
      );
    },
    [abrirDocumento]
  );

  const alternarFinalizado = useCallback((nivel: NivelCatalogo, id: string, valor: boolean) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base) return;
    const r = marcarFinalizado(base.proyecto, nivel, id, valor);
    if (!r.ok) {
      mostrarAvisoRef.current(r.motivo);
      return;
    }
    persistirProyectoRef.current(
      { ...base, proyecto: r.proyecto },
      valor ? "Documento marcado como finalizado." : "Marca de finalizado quitada."
    );
  }, []);

  const eliminarDocumento = useCallback((nivel: NivelCatalogo, id: string) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base || scopeV3NoSoportadoRef.current) return;
    const avisoVinculos =
      nivel === "macro"
        ? "Los programas vinculados no se borrarán, pero perderán el vínculo con este marco."
        : nivel === "meso"
          ? "Las asignaturas vinculadas no se borrarán; quedarán independientes."
          : "Se borrarán también su ficha y su conversación.";
    if (!window.confirm(`¿Eliminar este documento de forma permanente? ${avisoVinculos}`)) return;

    const eraActivo = base.seleccion.modulo === nivel && base.seleccion.documentoId === id;
    const r = eliminarDocumentoDelEstado(base, nivel, id);
    if (!r.ok) {
      mostrarAvisoRef.current(r.motivo);
      return;
    }
    const sel = r.estado.seleccion;
    const siguienteModulo: ModuloActivo =
      sel.modulo === "macro" ? "macro" : sel.modulo === "meso" ? "meso" : "micro";
    if (sel.modulo === "macro" || sel.modulo === "meso" || sel.modulo === "micro") {
      docIdPorModuloRef.current[sel.modulo] = sel.documentoId;
    } else {
      docIdPorModuloRef.current.micro = null;
    }
    if (siguienteModulo !== moduloActivoRef.current) setModuloActivo(siguienteModulo);
    const ok = persistirProyectoRef.current(r.estado, `Eliminado «${r.nombre}».`);
    if (ok && eraActivo) {
      setSugerencias(SUGERENCIAS_APERTURA_NEUTRAS);
      undoStackRef.current = [];
      setPuedeDeshacerIA(false);
      onResetUIRef.current?.();
    }
  }, []);

  const descargarRespaldo = useCallback(() => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base) {
      mostrarAvisoRef.current("Todavía no hay proyecto que respaldar.");
      return;
    }
    try {
      const blob = new Blob([serializarRespaldo(base)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreRespaldo();
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      mostrarAvisoRef.current("Copia de respaldo descargada. Guárdala en un lugar seguro.");
    } catch {
      mostrarAvisoRef.current("No se pudo generar la copia de respaldo.");
    }
  }, []);

  const descargarRespaldoArbol = useCallback((claveArbol: string) => {
    const base = guardarVistaActualRef.current() ?? estadoV3Ref.current;
    if (!base) return;
    const recorte = filtrarEstadoPorArbol(base, claveArbol);
    if (!recorte) {
      mostrarAvisoRef.current("No se encontró ese árbol para respaldar.");
      return;
    }
    try {
      const blob = new Blob([serializarRespaldo(recorte.estado)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreArchivo(`respaldo-${recorte.nombre}`, "json");
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      mostrarAvisoRef.current(`Copia parcial de «${recorte.nombre}» descargada.`);
    } catch {
      mostrarAvisoRef.current("No se pudo generar la copia de ese árbol.");
    }
  }, []);

  const importarRespaldo = useCallback((archivo: File) => {
    if (archivo.size > MAX_RESPALDO_BYTES) {
      mostrarAvisoRef.current("El archivo de respaldo supera los 15 MB permitidos. No se cambió nada.");
      return;
    }
    archivo
      .text()
      .then((texto) => {
        const r = parsearRespaldo(texto);
        if (!r.ok) {
          mostrarAvisoRef.current(`${r.motivo} No se cambió nada.`);
          return;
        }
        if (!window.confirm("Esto reemplazará el proyecto actual por la copia del archivo. ¿Continuar?")) {
          return;
        }
        const guardado = guardarEstadoV3(window.localStorage, r.estado);
        if (!guardado.ok) {
          mostrarAvisoRef.current("La copia es válida pero no se pudo guardar. No se cambió nada.");
          return;
        }
        window.location.reload();
      })
      .catch(() => mostrarAvisoRef.current("No se pudo leer el archivo."));
  }, []);

  /** Lee un archivo de respaldo para ofrecer importación selectiva sin reemplazar el proyecto. */
  const leerRespaldoParaFusion = useCallback(async (archivo: File): Promise<EstadoGuardadoV3 | null> => {
    if (archivo.size > MAX_RESPALDO_BYTES) {
      mostrarAvisoRef.current("El archivo supera los 15 MB permitidos.");
      return null;
    }
    try {
      const texto = await archivo.text();
      const r = parsearRespaldo(texto);
      if (!r.ok) {
        mostrarAvisoRef.current(r.motivo);
        return null;
      }
      return r.estado;
    } catch {
      mostrarAvisoRef.current("No se pudo leer el archivo.");
      return null;
    }
  }, []);

  const importarDocumentoDeRespaldo = useCallback(
    (origen: EstadoGuardadoV3, seleccion: { nivel: "macro" | "meso" | "micro"; id: string }) => {
      const base =
        guardarVistaActualRef.current() ??
        estadoV3Ref.current ??
        crearEstadoGuardadoV3Vacio(idProyectoActual());
      const res = fusionarDocumentoDesdeRespaldo(base, origen, seleccion);
      if (!res.ok) {
        mostrarAvisoRef.current(res.motivo);
        return false;
      }
      if (!persistirProyectoRef.current(res.estado, `Importado «${res.nombreDoc}» sin sobrescribir tu proyecto.`)) {
        return false;
      }
      return true;
    },
    [idProyectoActual]
  );

  const proyectoEnVista = estadoV3Ref.current?.proyecto ?? null;
  const seleccionEnVista = estadoV3Ref.current?.seleccion ?? null;

  const disenoScope =
    seleccionEnVista && seleccionEnVista.modulo !== "inicio" && seleccionEnVista.documentoId
      ? { nivel: seleccionEnVista.modulo, documentoId: seleccionEnVista.documentoId }
      : null;

  const fichaLista =
    disenoScope?.nivel === "micro"
      ? micro !== null && seccionesCompletas(micro) >= SECCIONES.length
      : disenoScope?.nivel === "macro"
        ? marco !== null &&
          seccionMacroCompleta(marco, "identidad") &&
          seccionMacroCompleta(marco, "principios") &&
          seccionMacroCompleta(marco, "orientaciones")
        : disenoScope?.nivel === "meso"
          ? programa !== null &&
            seccionMesoCompleta(programa, "identidad") &&
            seccionMesoCompleta(programa, "perfiles") &&
            seccionMesoCompleta(programa, "resultados")
          : false;

  return {
    moduloActivo,
    setModuloActivo,
    moduloActivoRef,
    hidratado,
    avisoPersistencia,
    persistenciaBloqueada,
    datosNoRecuperables,
    scopeV3NoSoportado,
    scopeV3NoSoportadoRef,
    versionProyecto,
    setVersionProyecto,
    estadoV3Ref,
    proyectoEnVista,
    seleccionEnVista,
    disenoScope,
    fichaLista,
    /* Micro */
    micro,
    setMicro,
    microRef,
    mensajes,
    setMensajes,
    sugerencias,
    setSugerencias,
    intencion,
    setIntencion,
    seccionActiva,
    setSeccionActiva,
    crudoUltimo,
    setCrudoUltimo,
    crudoRef,
    /* Macro */
    marco,
    setMarco,
    marcoRef,
    fuentes,
    setFuentes,
    fuentesRef,
    mensajesMacro,
    setMensajesMacro,
    sugerenciasMacro,
    setSugerenciasMacro,
    intencionMacro,
    setIntencionMacro,
    seccionActivaMacro,
    setSeccionActivaMacro,
    crudoMacro,
    setCrudoMacro,
    crudoMacroRef,
    /* Meso */
    programa,
    setPrograma,
    programaRef,
    vinculoMarcoId,
    setVinculoMarcoId,
    mensajesMeso,
    setMensajesMeso,
    sugerenciasMeso,
    setSugerenciasMeso,
    intencionMeso,
    setIntencionMeso,
    seccionActivaMeso,
    setSeccionActivaMeso,
    crudoMeso,
    setCrudoMeso,
    crudoMesoRef,
    /* Operaciones */
    idProyectoActual,
    guardarVistaActual,
    mostrarVistaMacro,
    recargarMeso,
    mostrarVistaMicro,
    abrirDocumento,
    nuevoDocumento,
    ejecutarCambioModulo,
    nuevoHilo,
    nuevo,
    registrarFuenteDesdeAdjunto,
    vincularAsignaturaAlPrograma,
    desvincularAsignaturaDelPrograma,
    vincularProgramaDesdeMicro,
    alternarAlineacion,
    duplicarDesdeCatalogo,
    alternarFinalizado,
    eliminarDocumento,
    descargarRespaldo,
    descargarRespaldoArbol,
    importarRespaldo,
    leerRespaldoParaFusion,
    importarDocumentoDeRespaldo,
    reemplazarEstadoProyecto,
    renombrarProyectoActual,
    guardarMarca,
    guardarFormal,
    puedeDeshacerIA,
    guardarSnapshotUndo,
    deshacerUltimoTurnoIA
  };
}
