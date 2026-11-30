"use client";

import { useEffect, useState } from "react";

import { Icono } from "@/components/Icono";
import { AcordeonSeccion } from "@/components/ficha/AcordeonSeccion";
import { IndiceSecciones } from "@/components/ficha/Indice";
import { BotonMini, Campo, Rotulo } from "@/components/ficha/Campos";
import { ListaAfirmaciones } from "@/components/ficha/Citas";
import {
  ETIQUETA_ESTADO_PROGRAMA,
  LIMITES_MESO,
  afirmacionesSinConfirmarMeso,
  resumenSeccionMeso,
  seccionMesoCompleta,
  type SeccionMeso
} from "@/lib/meso";
import { ETIQUETA_SECCION_MESO, SECCIONES_MESO } from "@/lib/promptMeso";
import type {
  AlineacionCurricular,
  EstadoPrograma,
  FuenteCurricular,
  NodoCurricular,
  ProgramaAcademico
} from "@/lib/proyecto";

const DESCRIPCION_SECCION_MESO: Record<SeccionMeso, string> = {
  identidad: "Nombre, código y estado del programa",
  perfiles: "Quién ingresa y qué distingue a quien egresa",
  resultados: "Desempeños observables de la persona egresada",
  vinculo: "Qué marco institucional lo orienta"
};

/** Orden del documento, que no es el orden de la conversación. */
const ORDEN_DOCUMENTO: SeccionMeso[] = ["identidad", "perfiles", "resultados", "vinculo"];

/** Las tres partes que cierran el documento; el vínculo se revisa aparte. */
const SECCIONES_PROGRESO: SeccionMeso[] = ["identidad", "perfiles", "resultados"];

export type MarcoOpcion = { id: string; nombre: string; estado: string };
export type AsignaturaVinculada = { id: string; nombre: string };
/** Principio del marco vinculado, para alinear con resultados del programa. */
export type PrincipioOpcion = { id: string; texto: string };
/** RA de una asignatura vinculada, para alinear con resultados del programa. */
export type RaOpcion = {
  asignaturaId: string;
  asignaturaNombre: string;
  asignaturaCodigo?: string;
  raId: string;
  texto: string;
  unidad: number;
};

/* ------------------------------------------------------------------ */
/* Acordeón propio del programa                                        */
/* ------------------------------------------------------------------ */

function SeccionMeso({
  id,
  completa,
  activa,
  resumen,
  abierta,
  onAlternar,
  children
}: {
  id: SeccionMeso;
  completa: boolean;
  activa: boolean;
  resumen: string;
  /** true si esta sección es la abierta del acordeón. */
  abierta: boolean;
  /** Abre esta sección (o la cierra si ya era la abierta). */
  onAlternar: () => void;
  children: React.ReactNode;
}) {
  return (
    <AcordeonSeccion
      domId={`seccion-meso-${id}`}
      titulo={ETIQUETA_SECCION_MESO[id]}
      descripcion={DESCRIPCION_SECCION_MESO[id]}
      completa={completa}
      activa={activa}
      resumen={resumen}
      abierta={abierta}
      onAlternar={onAlternar}
    >
      {children}
    </AcordeonSeccion>
  );
}

/* ------------------------------------------------------------------ */
/* Vincular una asignatura independiente                               */
/* ------------------------------------------------------------------ */

function VincularAsignatura({
  disponibles,
  onVincular
}: {
  disponibles: AsignaturaVinculada[];
  onVincular: (asignaturaId: string) => void;
}) {
  const [elegida, setElegida] = useState("");
  return (
    <div className="mt-1.5 flex items-center gap-1.5">
      <label className="sr-only" htmlFor="vincular-asignatura">
        Vincular una asignatura independiente a este programa
      </label>
      <select
        id="vincular-asignatura"
        value={elegida}
        onChange={(e) => setElegida(e.target.value)}
        className="min-w-0 flex-1 rounded-lg border border-black/10 bg-black/[0.04] px-2 py-1.5 text-[13px] focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
      >
        <option value="" disabled>
          Vincular asignatura independiente…
        </option>
        {disponibles.map((a) => (
          <option key={a.id} value={a.id}>
            {a.nombre}
          </option>
        ))}
      </select>
      <BotonMini onClick={() => elegida && (onVincular(elegida), setElegida(""))} disabled={!elegida}>
        Vincular
      </BotonMini>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trazabilidad: matrices Macro → programa → asignaturas                */
/* ------------------------------------------------------------------ */

function coincideContexto(a?: string, b?: string): boolean {
  if (!a || !b) return true;
  return a === b;
}

function coincide(
  alineaciones: AlineacionCurricular[],
  origen: NodoCurricular,
  destino: NodoCurricular
): boolean {
  return alineaciones.some(
    (a) =>
      a.origen.tipo === origen.tipo &&
      a.origen.id === origen.id &&
      coincideContexto(a.origen.contextoId, origen.contextoId) &&
      a.destino.tipo === destino.tipo &&
      a.destino.id === destino.id &&
      coincideContexto(a.destino.contextoId, destino.contextoId)
  );
}

function TrazabilidadMeso({
  programa,
  vinculoMarcoId,
  principiosMarco,
  nombreMarco,
  rasAsignaturas,
  alineaciones,
  onToggleAlineacion
}: {
  programa: ProgramaAcademico;
  vinculoMarcoId: string | null;
  principiosMarco: PrincipioOpcion[];
  nombreMarco: string | null;
  rasAsignaturas: RaOpcion[];
  alineaciones: AlineacionCurricular[];
  onToggleAlineacion: (origen: NodoCurricular, destino: NodoCurricular) => void;
}) {
  const [filtroAsig, setFiltroAsig] = useState<string>("todas");
  const resultados = programa.resultadosPrograma;
  const sinResultados = resultados.length === 0;

  const asignaturasUnicas = Array.from(
    new Map(
      rasAsignaturas.map((r) => [
        r.asignaturaId,
        { id: r.asignaturaId, nombre: r.asignaturaNombre, codigo: r.asignaturaCodigo }
      ])
    ).values()
  );

  const principiosDe = (resId: string) =>
    principiosMarco.filter((p) =>
      coincide(
        alineaciones,
        { tipo: "principio_marco", id: p.id, ...(vinculoMarcoId ? { contextoId: vinculoMarcoId } : {}) },
        { tipo: "resultado_programa", id: resId, contextoId: programa.id }
      )
    );
  const rasDe = (resId: string, asignaturaId?: string) =>
    rasAsignaturas.filter(
      (r) =>
        (asignaturaId === undefined || r.asignaturaId === asignaturaId) &&
        coincide(
          alineaciones,
          { tipo: "resultado_programa", id: resId, contextoId: programa.id },
          { tipo: "ra_micro", id: r.raId, contextoId: r.asignaturaId }
        )
    );

  const resultadosSinPrincipio = sinResultados
    ? 0
    : resultados.filter((r) => principiosDe(r.id).length === 0).length;
  const resultadosSinRa = sinResultados ? 0 : resultados.filter((r) => rasDe(r.id).length === 0).length;

  const asignaturasVisibles =
    filtroAsig === "todas"
      ? asignaturasUnicas
      : asignaturasUnicas.filter((a) => a.id === filtroAsig);

  return (
    <section
      aria-label="Trazabilidad del programa"
      className="overflow-hidden rounded-[18px] border border-white/60 bg-crema shadow-lienzo"
    >
      <div className="px-4 py-3">
        <h2 className="font-display text-sm font-semibold tracking-tight">Trazabilidad</h2>
        <p className="mt-0.5 text-[11px] leading-relaxed text-black/45">
          Qué principio sostiene cada resultado del programa y en qué RA de las asignaturas se concreta.
          {!sinResultados && (
            <>
              {" "}
              {resultadosSinPrincipio > 0 && (
                <span className="text-terracotta">
                  {resultadosSinPrincipio} resultado{resultadosSinPrincipio === 1 ? "" : "s"} sin principio.{" "}
                </span>
              )}
              {resultadosSinRa > 0 && (
                <span className="text-terracotta">
                  {resultadosSinRa} resultado{resultadosSinRa === 1 ? "" : "s"} sin RA vinculado.
                </span>
              )}
              {resultadosSinPrincipio === 0 && resultadosSinRa === 0 && (
                <span className="text-rainfall">Todo resultado está sostenido y concretado.</span>
              )}
            </>
          )}
        </p>
      </div>

      <div className="space-y-3 border-t border-black/[0.07] p-4">
        {sinResultados ? (
          <p className="rounded-xl border border-dashed border-black/15 px-3 py-3 text-center text-[12px] text-black/65">
            Redacta primero los resultados del programa para poder alinearlos.
          </p>
        ) : (
          <>
            <div>
              <Rotulo>Marco → programa{nombreMarco ? ` · ${nombreMarco}` : ""}</Rotulo>
              {principiosMarco.length === 0 ? (
                <p className="mt-1 text-[12px] text-black/65">
                  {nombreMarco
                    ? "El marco vinculado no tiene principios todavía."
                    : "Vincula un marco institucional para alinear sus principios."}
                </p>
              ) : (
                <ul className="mt-1.5 space-y-2">
                  {resultados.map((res) => (
                    <li key={res.id} className="rounded-xl border border-black/[0.07] bg-white p-2.5">
                      <p className="text-[12.5px] font-medium">{res.texto || "Resultado sin texto"}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {principiosMarco.map((p) => {
                          const origen: NodoCurricular = {
                            tipo: "principio_marco",
                            id: p.id,
                            ...(vinculoMarcoId ? { contextoId: vinculoMarcoId } : {})
                          };
                          const destino: NodoCurricular = {
                            tipo: "resultado_programa",
                            id: res.id,
                            contextoId: programa.id
                          };
                          const activo = coincide(alineaciones, origen, destino);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => onToggleAlineacion(origen, destino)}
                              aria-pressed={activo}
                              title={p.texto}
                              className={`inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] ${
                                activo
                                  ? "bg-rainfall/15 text-rainfall"
                                  : "bg-black/[0.04] text-black/55 hover:bg-black/[0.08] hover:text-black"
                              }`}
                            >
                              <span className="truncate">{p.texto}</span>
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Rotulo>Programa → asignaturas ({asignaturasUnicas.length})</Rotulo>
                {asignaturasUnicas.length > 1 && (
                  <select
                    value={filtroAsig}
                    onChange={(e) => setFiltroAsig(e.target.value)}
                    aria-label="Filtrar RAs por asignatura"
                    className="max-w-xs rounded-lg border border-black/15 bg-white px-2 py-1 text-[11.5px] text-black/80 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
                  >
                    <option value="todas">Todas las asignaturas ({asignaturasUnicas.length})</option>
                    {asignaturasUnicas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.codigo ? `${a.codigo} · ${a.nombre}` : a.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {rasAsignaturas.length === 0 ? (
                <p className="mt-1 text-[12px] text-black/65">
                  No hay RA en las asignaturas vinculadas. Vincula una asignatura con resultados redactados.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-2.5">
                  {resultados.map((res) => {
                    const totalVinculadosRes = rasDe(res.id).length;
                    return (
                      <li key={res.id} className="rounded-xl border border-black/[0.07] bg-white p-2.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-[12.5px] font-medium">{res.texto || "Resultado sin texto"}</p>
                          <span className="shrink-0 font-mono text-[10.5px] text-black/55">
                            {totalVinculadosRes} RA vinculados
                          </span>
                        </div>
                        <div className="mt-2 space-y-2">
                          {asignaturasVisibles.map((asig) => {
                            const rasDeAsig = rasAsignaturas.filter((r) => r.asignaturaId === asig.id);
                            if (rasDeAsig.length === 0) return null;
                            const activosEnAsig = rasDe(res.id, asig.id).length;
                            return (
                              <details
                                key={asig.id}
                                open={asignaturasVisibles.length <= 4 || activosEnAsig > 0}
                                className="rounded-lg border border-black/[0.06] bg-black/[0.015] px-2.5 py-1.5"
                              >
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11.5px] font-medium text-black/80">
                                  <span className="min-w-0 truncate">
                                    {asig.codigo ? (
                                      <span className="mr-1.5 font-mono text-[10.5px] text-black/60">{asig.codigo}</span>
                                    ) : null}
                                    {asig.nombre}
                                  </span>
                                  <span
                                    className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                                      activosEnAsig > 0
                                        ? "bg-rainfall/15 text-rainfall"
                                        : "bg-black/[0.05] text-black/55"
                                    }`}
                                  >
                                    {activosEnAsig}/{rasDeAsig.length}
                                  </span>
                                </summary>
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {rasDeAsig.map((r) => {
                                    const origen: NodoCurricular = {
                                      tipo: "resultado_programa",
                                      id: res.id,
                                      contextoId: programa.id
                                    };
                                    const destino: NodoCurricular = {
                                      tipo: "ra_micro",
                                      id: r.raId,
                                      contextoId: r.asignaturaId
                                    };
                                    const activo = coincide(alineaciones, origen, destino);
                                    return (
                                      <button
                                        key={`${r.asignaturaId}:${r.raId}`}
                                        type="button"
                                        onClick={() => onToggleAlineacion(origen, destino)}
                                        aria-pressed={activo}
                                        title={`${asig.codigo ? `${asig.codigo} · ` : ""}${r.asignaturaNombre} · Unidad ${r.unidad} · ${r.texto}`}
                                        className={`inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] ${
                                          activo
                                            ? "bg-rainfall/15 text-rainfall"
                                            : "bg-black/[0.04] text-black/55 hover:bg-black/[0.08] hover:text-black"
                                        }`}
                                      >
                                        <span className="shrink-0 font-mono">U{r.unidad}</span>
                                        <span className="truncate">{r.texto}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </details>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Ficha del programa                                                  */
/* ------------------------------------------------------------------ */

export function MesoFicha({
  programa,
  vinculoMarcoId,
  marcos,
  asignaturas,
  disponibles,
  fuentes,
  activa,
  onChange,
  onVincular,
  onDesvincular,
  principiosMarco,
  nombreMarco,
  rasAsignaturas,
  alineaciones,
  onToggleAlineacion
}: {
  programa: ProgramaAcademico;
  /** Id del marco principal activo, o null si no hay vínculo. */
  vinculoMarcoId: string | null;
  marcos: MarcoOpcion[];
  asignaturas: AsignaturaVinculada[];
  /** Asignaturas independientes que se pueden vincular a este programa. */
  disponibles: AsignaturaVinculada[];
  /** Fuentes del proyecto, para citar el respaldo de cada afirmación. */
  fuentes: FuenteCurricular[];
  /** Sección que el asistente está trabajando; si es null, la primera pendiente. */
  activa: SeccionMeso | null;
  onChange: (next: { programa: ProgramaAcademico; vinculoMarcoId: string | null }) => void;
  onVincular: (asignaturaId: string) => void;
  onDesvincular: (asignaturaId: string) => void;
  /** Principios del marco vinculado, para la matriz Marco → programa. */
  principiosMarco: PrincipioOpcion[];
  /** Nombre del marco vinculado, o null si no hay vínculo. */
  nombreMarco: string | null;
  /** RA de las asignaturas vinculadas, para la matriz programa → asignaturas. */
  rasAsignaturas: RaOpcion[];
  /** Alineaciones del proyecto (se filtran aquí por borde). */
  alineaciones: AlineacionCurricular[];
  /** Crea o quita la alineación de un borde. */
  onToggleAlineacion: (origen: NodoCurricular, destino: NodoCurricular) => void;
}) {
  const completas = SECCIONES_PROGRESO.filter((s) => seccionMesoCompleta(programa, s)).length;
  const enFoco =
    activa ?? (SECCIONES_PROGRESO.find((s) => !seccionMesoCompleta(programa, s)) as SeccionMeso | undefined) ?? null;
  const sinConfirmar = afirmacionesSinConfirmarMeso(programa);
  /* Varias secciones abiertas a la vez para comparar perfiles, resultados y vínculos. */
  const [abiertas, setAbiertas] = useState<Set<SeccionMeso>>(() => new Set(enFoco ? [enFoco] : []));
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
  function alternarSeccion(id: SeccionMeso) {
    setAbiertas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function elegirSeccion(id: SeccionMeso) {
    setAbiertas((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    requestAnimationFrame(() => {
      const reducir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById(`seccion-meso-${id}`)
        ?.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: "nearest" });
    });
  }
  const todasAbiertas = abiertas.size === ORDEN_DOCUMENTO.length;
  function alternarTodas() {
    setAbiertas(todasAbiertas ? new Set() : new Set(ORDEN_DOCUMENTO));
  }

  const seccionLista = (id: SeccionMeso) =>
    id === "vinculo" ? Boolean(vinculoMarcoId) : seccionMesoCompleta(programa, id);

  const conEstado = (id: SeccionMeso) => ({
    id,
    completa: seccionLista(id),
    activa: enFoco === id,
    abierta: abiertas.has(id),
    onAlternar: () => alternarSeccion(id),
    resumen:
      id === "vinculo"
        ? nombreMarco
          ? `Vinculado a ${nombreMarco}`
          : "Sin marco vinculado"
        : resumenSeccionMeso(programa, id)
  });

  const cambiarPrograma = (parche: Partial<ProgramaAcademico>) =>
    onChange({ programa: { ...programa, ...parche }, vinculoMarcoId });

  return (
    <div className="space-y-3">
      {/* Franja de identificación + progreso */}
      <header className="rounded-[18px] border border-white/60 bg-crema shadow-tarjeta">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 pt-3">
          <h1 className="min-w-0 flex-1 font-display text-[16px] font-semibold tracking-tight">
            {programa.nombre.trim() ? programa.nombre : "Programa sin nombre"}
          </h1>
          <span className="font-mono text-[11px] text-black/40">{programa.codigo?.trim() || "sin código"}</span>
        </div>

        <dl className="flex flex-wrap gap-x-5 gap-y-1 px-4 pt-1.5 text-[11.5px] text-black/55">
          <div className="flex gap-1">
            <dt className="text-black/40">Estado:</dt>
            <dd>{ETIQUETA_ESTADO_PROGRAMA[programa.estado]}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-black/40">Asignaturas:</dt>
            <dd className="font-mono tabular-nums">{asignaturas.length}</dd>
          </div>
        </dl>

        <div className="flex items-center gap-3 px-4 py-3">
          <div className="flex flex-1 gap-1" role="img" aria-label={`${completas} de 3 partes completas`}>
            {SECCIONES_MESO.filter((s) => s !== "vinculo").map((s) => {
              const ok = seccionMesoCompleta(programa, s);
              return (
                <span
                  key={s}
                  title={s}
                  className={`h-1.5 flex-1 rounded-full ${ok ? "bg-rainfall" : "bg-black/10"}`}
                />
              );
            })}
          </div>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-black/50">
            {completas}/{SECCIONES_PROGRESO.length}
          </span>
        </div>
      </header>

      {/* Índice de secciones: salta a cada parte sin recorrer el muro */}
      <IndiceSecciones
        titulo="Índice de secciones del programa"
        entradas={ORDEN_DOCUMENTO.map((id) => ({
          id,
          etiqueta: ETIQUETA_SECCION_MESO[id],
          completa: seccionLista(id),
          enFoco: enFoco === id,
          abierta: abiertas.has(id)
        }))}
        onElegir={elegirSeccion}
        todasAbiertas={todasAbiertas}
        onAlternarTodas={alternarTodas}
      />

      {sinConfirmar > 0 && (
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mora/10 px-3 py-1.5 text-[11.5px] text-black/75">
            <Icono nombre="alerta" className="h-3.5 w-3.5 text-mora" />
            {sinConfirmar} {sinConfirmar === 1 ? "afirmación" : "afirmaciones"} como sugerencia de IA
          </span>
        </div>
      )}

      <SeccionMeso {...conEstado("identidad")}>
        <div className="grid gap-2">
          <div>
            <Rotulo>Nombre del programa</Rotulo>
            <Campo
              valor={programa.nombre}
              onChange={(nombre) => cambiarPrograma({ nombre })}
              label="Nombre del programa académico"
              placeholder="Ingeniería de Software"
              className="font-display text-[14px] font-semibold"
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <Rotulo>Código</Rotulo>
              <Campo
                valor={programa.codigo ?? ""}
                onChange={(codigo) => cambiarPrograma({ codigo: codigo || undefined })}
                label="Código del programa"
                placeholder="ISW"
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <Rotulo>Estado</Rotulo>
              <select
                value={programa.estado}
                onChange={(e) => cambiarPrograma({ estado: e.target.value as EstadoPrograma })}
                aria-label="Estado del programa"
                className="w-full rounded-lg border border-black/10 bg-black/[0.04] px-2 py-1.5 text-[13px] focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
              >
                {(
                  [
                    ...(programa.estado === "pendiente_legado" ? (["pendiente_legado"] as EstadoPrograma[]) : []),
                    "borrador",
                    "vigente",
                    "archivado"
                  ] as EstadoPrograma[]
                ).map((e) => (
                  <option key={e} value={e}>
                    {ETIQUETA_ESTADO_PROGRAMA[e]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {programa.estado === "pendiente_legado" && (
            <p className="rounded-xl bg-terracotta/10 px-3 py-2 text-[12px] text-black/70">
              Este programa se creó a partir del nombre declarado en un microcurrículo anterior.
              Revisa sus datos y cámbialo a borrador o vigente cuando corresponda.
            </p>
          )}
        </div>
      </SeccionMeso>

      <SeccionMeso {...conEstado("perfiles")}>
        <div className="grid gap-4 lg:grid-cols-2">
          <ListaAfirmaciones
            etiqueta="Perfil de ingreso"
            items={programa.perfilIngreso}
            fuentes={fuentes}
            onChange={(perfilIngreso) => cambiarPrograma({ perfilIngreso })}
            max={LIMITES_MESO.ingreso}
            placeholder="Qué trae quien ingresa al programa."
          />
          <ListaAfirmaciones
            etiqueta="Perfil de egreso"
            items={programa.perfilEgreso}
            fuentes={fuentes}
            onChange={(perfilEgreso) => cambiarPrograma({ perfilEgreso })}
            max={LIMITES_MESO.egreso}
            placeholder="Qué distingue a quien egresa."
          />
        </div>
      </SeccionMeso>

      <SeccionMeso {...conEstado("resultados")}>
        <ListaAfirmaciones
          etiqueta="Resultados del programa"
          items={programa.resultadosPrograma}
          fuentes={fuentes}
          onChange={(resultadosPrograma) => cambiarPrograma({ resultadosPrograma })}
          max={LIMITES_MESO.resultados}
          placeholder="Desempeños observables del egresado, con verbo medible."
        />
      </SeccionMeso>

      <SeccionMeso {...conEstado("vinculo")}>
        <div>
          <Rotulo>Marco institucional que lo orienta</Rotulo>
          {marcos.length === 0 ? (
            <p className="mt-1 rounded-xl border border-dashed border-black/15 px-3 py-3 text-center text-[12px] text-black/45">
              Todavía no hay marcos en el proyecto. Crea el marco institucional primero y vuelve a vincularlo aquí.
            </p>
          ) : (
            <select
              value={vinculoMarcoId ?? ""}
              onChange={(e) => onChange({ programa, vinculoMarcoId: e.target.value || null })}
              aria-label="Marco institucional que orienta al programa"
              className="mt-1 w-full rounded-lg border border-black/10 bg-black/[0.04] px-2 py-1.5 text-[13px] focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
            >
              <option value="">Sin vínculo</option>
              {marcos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre || "Marco sin nombre"} · {m.estado}
                </option>
              ))}
            </select>
          )}
          <p className="mt-1 px-2 text-[11px] text-black/40">
            Solo se puede vincular un marco ya registrado. El vínculo anterior se conserva como historial.
          </p>
        </div>
        <div className="mt-2">
          <Rotulo>Asignaturas de este programa</Rotulo>
          {asignaturas.length === 0 ? (
            <p className="mt-1 rounded-xl border border-dashed border-black/15 px-3 py-3 text-center text-[12px] text-black/45">
              Todavía no hay asignaturas vinculadas a este programa.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {asignaturas.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center gap-1 rounded-lg border border-black/[0.07] bg-white px-2.5 py-1.5 text-[13px]"
                >
                  <span className="min-w-0 flex-1 truncate">{a.nombre}</span>
                  <button
                    type="button"
                    onClick={() => onDesvincular(a.id)}
                    aria-label={`Desvincular ${a.nombre} de este programa`}
                    title="Desvincular de este programa (la asignatura se conserva)"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
                  >
                    <Icono nombre="desvincular" className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {disponibles.length > 0 && (
            <VincularAsignatura disponibles={disponibles} onVincular={onVincular} />
          )}
        </div>
      </SeccionMeso>

      <TrazabilidadMeso
        programa={programa}
        vinculoMarcoId={vinculoMarcoId}
        principiosMarco={principiosMarco}
        nombreMarco={nombreMarco}
        rasAsignaturas={rasAsignaturas}
        alineaciones={alineaciones}
        onToggleAlineacion={onToggleAlineacion}
      />
    </div>
  );
}
