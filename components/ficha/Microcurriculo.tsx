"use client";

import { useEffect, useState } from "react";

import { Icono } from "@/components/Icono";
import { IndiceSecciones } from "@/components/ficha/Indice";
import { Seccion } from "@/components/ficha/Seccion";
import {
  BibliografiaSeccion,
  ContenidoSeccion,
  EvaluacionSeccion,
  IdentificacionSeccion,
  JustificacionSeccion,
  MetodologiaSeccion,
  ObjetivosSeccion,
  SecuenciaSeccion
} from "@/components/ficha/Secciones";
import {
  ETIQUETA_SECCION,
  POR_DEFINIR,
  actividadesSinInstrumento,
  ajustarCortesA100,
  herramientasNoDeclaradas,
  primeraIncompleta,
  recursosSinUso,
  referenciasSinConfirmar,
  resumenSeccion,
  seccionCompleta,
  seccionesCompletas,
  totalPorcentaje,
  unidadesConSesiones,
  unidadesSinResultados,
  unidadesSinSesiones,
  type CandidataPrerrequisito,
  type Microcurriculo,
  type SeccionId
} from "@/lib/schema";

/** Orden del documento oficial, que no es el orden de la conversación. */
const ORDEN_DOCUMENTO: SeccionId[] = [
  "ident",
  "justificacion",
  "objetivos",
  "contenido",
  "secuencia",
  "metodologia",
  "evaluacion",
  "bibliografia"
];

export function MicrocurriculoFicha({
  micro,
  activa,
  onChange,
  vinculosRa,
  programas,
  programaVinculadoId,
  onVincularPrograma,
  asignaturasProyecto
}: {
  micro: Microcurriculo;
  /** Sección que el asistente está trabajando; si es null, la primera pendiente. */
  activa: SeccionId | null;
  onChange: (next: Microcurriculo) => void;
  /** Resultado(s) del programa que responde cada RA (por id de RA). */
  vinculosRa?: Record<string, string[]>;
  /** Programas del proyecto para vincular la asignatura sin salir del microcurrículo. */
  programas?: { id: string; nombre: string }[];
  programaVinculadoId?: string | null;
  onVincularPrograma?: (programaId: string | null) => void;
  /** Otras asignaturas del proyecto para elegir como prerrequisitos según el semestre. */
  asignaturasProyecto?: CandidataPrerrequisito[];
}) {
  const completas = seccionesCompletas(micro);
  const enFoco = activa ?? primeraIncompleta(micro);
  /* Varias secciones pueden quedar abiertas a la vez para comparar objetivos,
     unidades, evaluación y secuencia sin cerrar la anterior. */
  const [abiertas, setAbiertas] = useState<Set<SeccionId>>(() => new Set(enFoco ? [enFoco] : []));
  useEffect(() => {
    if (activa !== null) {
      setAbiertas((prev) => {
        if (prev.has(activa)) return prev;
        const next = new Set(prev);
        next.add(activa);
        return next;
      });
    }
  }, [activa]);
  function alternarSeccion(id: SeccionId) {
    setAbiertas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function elegirSeccion(id: SeccionId) {
    setAbiertas((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    requestAnimationFrame(() => {
      const reducir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById(`seccion-${id}`)
        ?.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: "nearest" });
    });
  }
  const todasAbiertas = abiertas.size === ORDEN_DOCUMENTO.length;
  function alternarTodas() {
    setAbiertas(todasAbiertas ? new Set() : new Set(ORDEN_DOCUMENTO));
  }
  const total = totalPorcentaje(micro.evaluacion.cortes);
  const sinConfirmar = referenciasSinConfirmar(micro);
  const sinRa = unidadesSinResultados(micro);
  const sinSesiones = unidadesSinSesiones(micro);
  const sinInstrumento = actividadesSinInstrumento(micro);
  const sinUsoRecursos = recursosSinUso(micro).length;
  const faltanDeclarar = herramientasNoDeclaradas(micro).length;
  const horas =
    micro.ident.horas.teoricas + micro.ident.horas.practicas + micro.ident.horas.independientes;

  const conEstado = (id: SeccionId) => ({
    id,
    completa: seccionCompleta(micro, id),
    activa: enFoco === id,
    abierta: abiertas.has(id),
    onAlternar: () => alternarSeccion(id),
    resumen: resumenSeccion(micro, id)
  });

  return (
    <div className="space-y-3">
      {/* Franja de identificación + progreso */}
      <header className="rounded-[18px] border border-white/60 bg-crema shadow-tarjeta">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 pt-3">
          <h1 className="min-w-0 flex-1 font-display text-[16px] font-semibold tracking-tight">
            {micro.ident.asignatura === POR_DEFINIR ? "Microcurrículo sin asignatura" : micro.ident.asignatura}
          </h1>
          <span className="font-mono text-[11px] text-black/60">{micro.folio}</span>
        </div>

        <dl className="flex flex-wrap gap-x-5 gap-y-1 px-4 pt-1.5 text-[11.5px] text-black/75">
          <div className="flex gap-1">
            <dt className="text-black/60">Programa:</dt>
            <dd className="truncate">{micro.ident.programa}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-black/60">Semestre:</dt>
            <dd>{micro.ident.semestre}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-black/60">Créditos:</dt>
            <dd className="font-mono tabular-nums">{micro.ident.creditos}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-black/60">Horas:</dt>
            <dd className="font-mono tabular-nums">{horas}</dd>
          </div>
        </dl>

        {/* Progreso: una marca por sección. Se lee como el documento,
            no como una barra genérica. */}
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="flex flex-1 gap-1" role="img" aria-label={`${completas} de ${ORDEN_DOCUMENTO.length} secciones completas`}>
            {ORDEN_DOCUMENTO.map((s) => {
              const ok = seccionCompleta(micro, s);
              return (
                <span
                  key={s}
                  title={ETIQUETA_SECCION[s]}
                  className={`h-1.5 flex-1 rounded-full ${ok ? "bg-rainfall" : "bg-black/15"}`}
                />
              );
            })}
          </div>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-black/65">
            {completas}/{ORDEN_DOCUMENTO.length}
          </span>
        </div>
      </header>

      {/* Índice de secciones: salta a cada parte sin recorrer el muro */}
      <IndiceSecciones
        titulo="Índice de secciones del microcurrículo"
        entradas={ORDEN_DOCUMENTO.map((id) => ({
          id,
          etiqueta: ETIQUETA_SECCION[id],
          completa: seccionCompleta(micro, id),
          enFoco: enFoco === id,
          abierta: abiertas.has(id)
        }))}
        onElegir={elegirSeccion}
        todasAbiertas={todasAbiertas}
        onAlternarTodas={alternarTodas}
      />

      {/* Avisos globales: solo los que el docente necesita ver sin abrir nada */}
      {(micro.evaluacion.cortes.length > 0 && total !== 100) ||
      sinConfirmar > 0 ||
      sinRa > 0 ||
      sinSesiones > 0 ||
      sinInstrumento > 0 ||
      sinUsoRecursos > 0 ||
      faltanDeclarar > 0 ? (
        <div className="flex flex-wrap gap-2">
          {micro.evaluacion.cortes.length > 0 && total !== 100 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-[11.5px] font-medium text-red-800 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-red-600 dark:text-red-300" />
              Evaluación suma <strong className="font-semibold tabular-nums">{total}%</strong>
            </span>
          )}
          {sinRa > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-[11.5px] font-medium text-red-800 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-red-600 dark:text-red-300" />
              {sinRa} unidad{sinRa === 1 ? "" : "es"} sin resultados de aprendizaje
            </span>
          )}
          {sinSesiones > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-[11.5px] font-medium text-red-800 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-red-600 dark:text-red-300" />
              {sinSesiones} unidad{sinSesiones === 1 ? "" : "es"} sin sesiones
            </span>
          )}
          {sinInstrumento > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-[11.5px] font-medium text-red-800 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-red-600 dark:text-red-300" />
              {sinInstrumento} actividad{sinInstrumento === 1 ? "" : "es"} sin instrumento
            </span>
          )}
          {sinUsoRecursos > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-[11.5px] font-medium text-red-800 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-red-600 dark:text-red-300" />
              {sinUsoRecursos} recurso{sinUsoRecursos === 1 ? "" : "s"} sin usar
            </span>
          )}
          {faltanDeclarar > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-[11.5px] font-medium text-red-800 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-red-600 dark:text-red-300" />
              {faltanDeclarar} herramienta{faltanDeclarar === 1 ? "" : "s"} por declarar
            </span>
          )}
          {sinConfirmar > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-mora/10 px-3 py-1.5 text-[11.5px] text-black/75">
              <Icono nombre="alerta" className="h-3.5 w-3.5 text-mora" />
              {sinConfirmar} referencia{sinConfirmar === 1 ? "" : "s"} por confirmar
            </span>
          )}
        </div>
      ) : null}

      {ORDEN_DOCUMENTO.map((id) => {
        const estado = conEstado(id);
        switch (id) {
          case "ident":
            return (
              <Seccion key={id} {...estado}>
                <IdentificacionSeccion
                  ident={micro.ident}
                  onChange={(ident) => onChange({ ...micro, ident })}
                  programas={programas}
                  programaVinculadoId={programaVinculadoId}
                  onVincularPrograma={onVincularPrograma}
                  asignaturasProyecto={asignaturasProyecto}
                />
              </Seccion>
            );
          case "justificacion":
            return (
              <Seccion key={id} {...estado}>
                <JustificacionSeccion
                  valor={micro.justificacion}
                  onChange={(justificacion) => onChange({ ...micro, justificacion })}
                />
              </Seccion>
            );
          case "objetivos":
            return (
              <Seccion key={id} {...estado}>
                <ObjetivosSeccion
                  objetivos={micro.objetivos}
                  onChange={(objetivos) => onChange({ ...micro, objetivos })}
                />
              </Seccion>
            );
          case "contenido":
            return (
              <Seccion key={id} {...estado}>
                <ContenidoSeccion
                  contenido={micro.contenido}
                  onChange={(contenido) => {
                    // Si se eliminaron unidades o RAs, limpiamos y renumeramos secuencia y evaluacion atomically.
                    if (contenido.unidades.length < micro.contenido.unidades.length) {
                      const rasVivos = new Set(
                        contenido.unidades.flatMap((u) => u.resultadosAprendizaje.map((r) => r.id))
                      );
                      const supervivientes = new Set<number>();
                      const viejasPorRa = new Map<string, number>();
                      for (const u of micro.contenido.unidades) {
                        for (const r of u.resultadosAprendizaje) viejasPorRa.set(r.id, u.numero);
                      }
                      const remapUnidad = new Map<number, number>();
                      for (const nu of contenido.unidades) {
                        const viejoNum = nu.resultadosAprendizaje
                          .map((r) => viejasPorRa.get(r.id))
                          .find((n): n is number => n !== undefined);
                        if (viejoNum !== undefined) {
                          remapUnidad.set(viejoNum, nu.numero);
                          supervivientes.add(viejoNum);
                        }
                      }
                      const tieneRemap = remapUnidad.size === contenido.unidades.length;
                      const borrarNum =
                        !tieneRemap && micro.contenido.unidades.length - contenido.unidades.length === 1
                          ? micro.contenido.unidades.find(
                              (u, idx) => contenido.unidades[idx]?.titulo !== u.titulo
                            )?.numero ?? micro.contenido.unidades[micro.contenido.unidades.length - 1]?.numero
                          : undefined;
                      const mapearUnidad = (uNum: number): number | null => {
                        if (uNum <= 0) return uNum;
                        if (tieneRemap) return remapUnidad.get(uNum) ?? null;
                        if (borrarNum !== undefined) {
                          if (uNum === borrarNum) return null;
                          return uNum > borrarNum ? uNum - 1 : uNum;
                        }
                        return uNum <= contenido.unidades.length ? uNum : null;
                      };
                      const sesiones = micro.secuencia.sesiones
                        .map((s) => {
                          const mapped = mapearUnidad(s.unidad);
                          return mapped === null ? null : { ...s, unidad: mapped };
                        })
                        .filter((s): s is NonNullable<typeof s> => s !== null);
                      const trabajosIndependientes = micro.secuencia.trabajosIndependientes
                        .map((t) => {
                          const mapped = mapearUnidad(t.unidad);
                          return mapped === null ? null : { ...t, unidad: mapped };
                        })
                        .filter((t): t is NonNullable<typeof t> => t !== null);
                      const cortes = micro.evaluacion.cortes.map((c) => ({
                        ...c,
                        actividades: c.actividades.map((a) => ({
                          ...a,
                          mideIds: a.mideIds.filter((rid) => rasVivos.has(rid))
                        }))
                      }));
                      onChange({
                        ...micro,
                        contenido,
                        secuencia: { ...micro.secuencia, sesiones, trabajosIndependientes },
                        evaluacion: { cortes }
                      });
                      return;
                    }
                    const rasVivos = new Set(
                      contenido.unidades.flatMap((u) => u.resultadosAprendizaje.map((r) => r.id))
                    );
                    const cortes = micro.evaluacion.cortes.map((c) => ({
                      ...c,
                      actividades: c.actividades.map((a) => ({
                        ...a,
                        mideIds: a.mideIds.filter((rid) => rasVivos.has(rid))
                      }))
                    }));
                    onChange({ ...micro, contenido, evaluacion: { cortes } });
                  }}
                  vinculosRa={vinculosRa}
                />
              </Seccion>
            );
          case "secuencia":
            return (
              <Seccion
                key={id}
                {...estado}
                extra={
                  micro.contenido.unidades.length > 0 ? (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                        unidadesConSesiones(micro) === micro.contenido.unidades.length
                          ? "bg-rainfall/10 text-rainfall"
                          : "bg-terracotta/10 text-terracotta"
                      }`}
                      title="Unidades con al menos una sesión"
                    >
                      {unidadesConSesiones(micro)}/{micro.contenido.unidades.length}
                    </span>
                  ) : null
                }
              >
                <SecuenciaSeccion
                  micro={micro}
                  onChange={(secuencia) => onChange({ ...micro, secuencia })}
                />
              </Seccion>
            );
          case "metodologia":
            return (
              <Seccion key={id} {...estado}>
                <MetodologiaSeccion
                  metodologia={micro.metodologia}
                  onChange={(metodologia) => onChange({ ...micro, metodologia })}
                />
              </Seccion>
            );
          case "evaluacion":
            return (
              <Seccion
                key={id}
                {...estado}
                extra={
                  micro.evaluacion.cortes.length > 0 ? (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                        total === 100 ? "bg-rainfall/10 text-rainfall" : "bg-terracotta/10 text-terracotta"
                      }`}
                    >
                      {total}%
                    </span>
                  ) : null
                }
              >
                <EvaluacionSeccion
                  micro={micro}
                  onChange={(evaluacion) => onChange({ ...micro, evaluacion })}
                  onAjustar={() =>
                    onChange({
                      ...micro,
                      evaluacion: { cortes: ajustarCortesA100(micro.evaluacion.cortes) }
                    })
                  }
                />
              </Seccion>
            );
          case "bibliografia":
            return (
              <Seccion key={id} {...estado}>
                <BibliografiaSeccion
                  micro={micro}
                  onChange={(bibliografia) => onChange({ ...micro, bibliografia })}
                />
              </Seccion>
            );
        }
      })}
    </div>
  );
}
