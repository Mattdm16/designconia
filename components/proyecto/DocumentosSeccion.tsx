"use client";

import { useMemo, useState } from "react";

import { Icono } from "@/components/Icono";
import {
  buscarCatalogo,
  catalogar,
  type ItemCatalogo,
  type NivelCatalogo
} from "@/lib/catalogo";
import { marcoPrincipalDePrograma } from "@/lib/mapaCurricular";
import type { ProyectoCurricular } from "@/lib/proyecto";
import { extraerNumeroSemestre } from "@/lib/schema";

const ETIQUETA_NIVEL: Record<NivelCatalogo, string> = {
  macro: "Marco",
  meso: "Programa",
  micro: "Asignatura"
};

type FiltroNivel = "todos" | NivelCatalogo;
type FiltroEstado = "todos" | "finalizados" | "borradores";
type ModoVistaDocs = "agrupado" | "lista";

type MetadatoItem = {
  semestreTexto: string;
  semestreNum: number | null;
  grupoClave: string;
  perteneceA: string | null;
};

function FilaDocumento({
  item,
  meta,
  onAbrir,
  onAbrirDocumentoFinal,
  onDuplicar,
  onFinalizar,
  onEliminar
}: {
  item: ItemCatalogo;
  meta: MetadatoItem;
  onAbrir: () => void;
  onAbrirDocumentoFinal?: () => void;
  onDuplicar: () => void;
  onFinalizar: (valor: boolean) => void;
  onEliminar?: () => void;
}) {
  return (
    <li className="rounded-xl border border-black/[0.08] bg-white p-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-black">
              {item.nombre || "Documento sin nombre"}
            </p>
            {item.codigo ? (
              <span className="shrink-0 font-mono text-[12px] text-black/65">{item.codigo}</span>
            ) : null}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="shrink-0 rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-black/70">
              {ETIQUETA_NIVEL[item.nivel]}
            </span>
            {meta.semestreTexto && (
              <span className="shrink-0 rounded-full bg-arena px-2 py-0.5 font-mono text-[11px] font-semibold text-black">
                {meta.semestreTexto}
              </span>
            )}
            <button
              type="button"
              onClick={() => onFinalizar(!item.finalizado)}
              title={item.finalizado ? "Quitar la marca de finalizado" : "Marcar como terminado y listo para reutilizar"}
              aria-label={`${item.finalizado ? "Quitar finalizado a" : "Marcar como finalizado"} ${item.nombre || "documento"}`}
              aria-pressed={item.finalizado}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                item.finalizado
                  ? "border-rainfall/45 bg-rainfall/15 text-rainfall hover:border-rainfall"
                  : "border-black/15 text-black/70 hover:border-black/30 hover:text-black"
              }`}
            >
              <Icono nombre="check" className="h-3 w-3" />
              {item.finalizado ? "Finalizado" : "Marcar finalizado"}
            </button>
          </div>

          {(meta.perteneceA || item.origenCopia) && (
            <div className="mt-1.5 flex flex-wrap gap-x-3 text-[12px] text-black/65">
              {meta.perteneceA && <span>{meta.perteneceA}</span>}
              {item.origenCopia && <span>Copia de “{item.origenCopia.nombre}”</span>}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onAbrir}
            title="Abrir este documento en el editor"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-[12px] font-medium text-papel hover:bg-redwood"
          >
            <Icono nombre="abrir" className="h-3.5 w-3.5" /> Abrir
          </button>
          {onAbrirDocumentoFinal && (
            <button
              type="button"
              onClick={onAbrirDocumentoFinal}
              title="Ir a la vista formal PDF / Word"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1.5 text-[12px] font-medium text-black/80 hover:border-black/30 hover:text-black"
            >
              <Icono nombre="libro" className="h-3.5 w-3.5" /> Doc. final
            </button>
          )}
          <button
            type="button"
            onClick={onDuplicar}
            title="Crear una copia como base de otro documento"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1.5 text-[12px] font-medium text-black/80 hover:border-black/30 hover:text-black"
          >
            <Icono nombre="copiar" className="h-3.5 w-3.5" /> Duplicar
          </button>
          {onEliminar && (
            <button
              type="button"
              onClick={onEliminar}
              title="Eliminar este documento del proyecto"
              aria-label={`Eliminar ${item.nombre || "documento"}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
            >
              <Icono nombre="papelera" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Vista principal de gestión de documentos del proyecto: filtros por nivel y
 * estado, agrupación plegable por árbol/programa, búsqueda y acciones directas.
 */
export function DocumentosSeccion({
  proyecto,
  onAbrir,
  onAbrirDocumentoFinal,
  onNuevoDocumento,
  onDuplicar,
  onFinalizar,
  onEliminar
}: {
  proyecto: ProyectoCurricular | null;
  onAbrir: (nivel: NivelCatalogo, id: string) => void;
  onAbrirDocumentoFinal?: (nivel: NivelCatalogo, id: string) => void;
  onNuevoDocumento?: (nivel: NivelCatalogo) => void;
  onDuplicar: (nivel: NivelCatalogo, id: string) => void;
  onFinalizar: (nivel: NivelCatalogo, id: string, valor: boolean) => void;
  onEliminar?: (nivel: NivelCatalogo, id: string) => void;
}) {
  const [consulta, setConsulta] = useState("");
  const [filtroNivel, setFiltroNivel] = useState<FiltroNivel>("todos");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("todos");
  const [modoVista, setModoVista] = useState<ModoVistaDocs>("agrupado");
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});

  const todos = useMemo(() => (proyecto ? catalogar(proyecto) : []), [proyecto]);

  const metadatos = useMemo(() => {
    const mapa = new Map<string, MetadatoItem>();
    if (!proyecto) return mapa;
    const marcosPorId = new Map(proyecto.marcos.map((m) => [m.id, m.nombre.trim() || "Marco sin nombre"]));
    const progsPorId = new Map(proyecto.programas.map((p) => [p.id, p.nombre.trim() || "Programa sin nombre"]));

    for (const m of proyecto.marcos) {
      mapa.set(`macro:${m.id}`, {
        semestreTexto: "",
        semestreNum: null,
        grupoClave: "marcos",
        perteneceA: null
      });
    }
    for (const p of proyecto.programas) {
      const mId = marcoPrincipalDePrograma(proyecto, p.id);
      mapa.set(`meso:${p.id}`, {
        semestreTexto: "",
        semestreNum: null,
        grupoClave: mId ? `marco:${mId}` : "programas_sueltos",
        perteneceA: mId ? `Marco: ${marcosPorId.get(mId) ?? ""}` : "Sin marco vinculado"
      });
    }
    for (const a of proyecto.asignaturas) {
      const semTexto = a.microcurriculo.ident.semestre.trim();
      const semNum = extraerNumeroSemestre(semTexto);
      const progNombre = a.programaId ? progsPorId.get(a.programaId) ?? null : null;
      mapa.set(`micro:${a.id}`, {
        semestreTexto: semNum !== null ? `S${semNum}` : "",
        semestreNum: semNum,
        grupoClave: a.programaId && progNombre ? `prog:${a.programaId}` : "sin_programa",
        perteneceA: progNombre ? `Programa: ${progNombre}` : "Sin programa vinculado"
      });
    }
    return mapa;
  }, [proyecto]);

  const compararItems = (x: ItemCatalogo, y: ItemCatalogo) => {
    const ordenNivel: Record<NivelCatalogo, number> = { macro: 0, meso: 1, micro: 2 };
    if (x.nivel !== y.nivel) return ordenNivel[x.nivel] - ordenNivel[y.nivel];
    if (x.nivel === "micro") {
      const sx = metadatos.get(`micro:${x.id}`)?.semestreNum ?? 99;
      const sy = metadatos.get(`micro:${y.id}`)?.semestreNum ?? 99;
      if (sx !== sy) return sx - sy;
    }
    const cx = (x.codigo ?? "").trim();
    const cy = (y.codigo ?? "").trim();
    if (cx && cy && cx !== cy) return cx.localeCompare(cy, "es", { numeric: true });
    return x.nombre.localeCompare(y.nombre, "es");
  };

  const visibles = useMemo(() => {
    const porBusqueda = buscarCatalogo(todos, consulta);
    return porBusqueda
      .filter((item) => {
        if (filtroNivel !== "todos" && item.nivel !== filtroNivel) return false;
        if (filtroEstado === "finalizados" && !item.finalizado) return false;
        if (filtroEstado === "borradores" && item.finalizado) return false;
        return true;
      })
      .sort(compararItems);
  }, [todos, consulta, filtroNivel, filtroEstado, metadatos]);

  const conteos = useMemo(() => {
    let macro = 0;
    let meso = 0;
    let micro = 0;
    let fin = 0;
    for (const i of todos) {
      if (i.nivel === "macro") macro++;
      else if (i.nivel === "meso") meso++;
      else micro++;
      if (i.finalizado) fin++;
    }
    return { total: todos.length, macro, meso, micro, fin };
  }, [todos]);

  const gruposAgrupados = useMemo(() => {
    if (!proyecto || modoVista !== "agrupado") return [];
    const visSet = new Set(visibles.map((v) => `${v.nivel}:${v.id}`));
    const grupos: { clave: string; titulo: string; items: ItemCatalogo[] }[] = [];

    const marcosVisibles = visibles.filter((v) => v.nivel === "macro");
    if (marcosVisibles.length > 0) {
      grupos.push({ clave: "marcos", titulo: "Marcos institucionales", items: marcosVisibles });
    }

    for (const p of proyecto.programas) {
      const itemsGrupo: ItemCatalogo[] = [];
      const progItem = visibles.find((v) => v.nivel === "meso" && v.id === p.id);
      if (progItem) itemsGrupo.push(progItem);
      const asigsGrupo = visibles
        .filter((v) => v.nivel === "micro" && metadatos.get(`micro:${v.id}`)?.grupoClave === `prog:${p.id}`)
        .sort(compararItems);
      itemsGrupo.push(...asigsGrupo);
      if (itemsGrupo.length > 0) {
        grupos.push({
          clave: `prog:${p.id}`,
          titulo: p.nombre.trim() || "Programa sin nombre",
          items: itemsGrupo
        });
      }
    }

    const sueltas = visibles.filter(
      (v) => v.nivel === "micro" && metadatos.get(`micro:${v.id}`)?.grupoClave === "sin_programa"
    );
    if (sueltas.length > 0) {
      grupos.push({ clave: "sin_programa", titulo: "Asignaturas independientes", items: sueltas });
    }

    void visSet;
    return grupos;
  }, [proyecto, modoVista, visibles, metadatos]);

  if (!proyecto || todos.length === 0) {
    return (
      <section className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-6 text-center shadow-tarjeta">
        <p className="text-[13px] font-medium text-black/65">Todavía no hay documentos guardados en este proyecto.</p>
        <p className="mt-1 text-[11.5px] text-black/45">
          Conversa con el asistente para crear el primero o arranca uno directamente desde aquí:
        </p>
        {onNuevoDocumento && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onNuevoDocumento("macro")}
              className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="mas" className="h-3.5 w-3.5" /> Nuevo marco
            </button>
            <button
              type="button"
              onClick={() => onNuevoDocumento("meso")}
              className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
            >
              <Icono nombre="mas" className="h-3.5 w-3.5" /> Nuevo programa
            </button>
            <button
              type="button"
              onClick={() => onNuevoDocumento("micro")}
              className="inline-flex items-center gap-1 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
            >
              <Icono nombre="mas" className="h-3.5 w-3.5" /> Nueva asignatura
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filtros y creación rápida */}
      <section
        aria-label="Filtros de documentos"
        className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Icono nombre="carpeta" className="h-4 w-4 shrink-0 text-black/50" />
          <h2 className="font-display text-[13.5px] font-semibold tracking-tight">Documentos del proyecto</h2>
          <span className="font-mono text-[11px] tabular-nums text-black/50">
            {visibles.length}/{conteos.total} · {conteos.fin} finalizado{conteos.fin === 1 ? "" : "s"}
          </span>
          <span className="min-w-0 flex-1" />
          {onNuevoDocumento && (
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { nivel: "macro", texto: "+ Marco" },
                  { nivel: "meso", texto: "+ Programa" },
                  { nivel: "micro", texto: "+ Asignatura" }
                ] as const
              ).map((b) => (
                <button
                  key={b.nivel}
                  type="button"
                  onClick={() => onNuevoDocumento(b.nivel)}
                  className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-black/75 hover:border-black/25 hover:text-black"
                >
                  {b.texto}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por nivel">
            {(
              [
                { valor: "todos", etiqueta: `Todos (${conteos.total})` },
                { valor: "macro", etiqueta: `Marcos (${conteos.macro})` },
                { valor: "meso", etiqueta: `Programas (${conteos.meso})` },
                { valor: "micro", etiqueta: `Asignaturas (${conteos.micro})` }
              ] as const
            ).map((op) => (
              <button
                key={op.valor}
                type="button"
                aria-pressed={filtroNivel === op.valor}
                onClick={() => setFiltroNivel(op.valor)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  filtroNivel === op.valor
                    ? "bg-terracotta text-papel"
                    : "border border-black/10 bg-white text-black/75 hover:border-black/25"
                }`}
              >
                {op.etiqueta}
              </button>
            ))}
          </div>

          <span className="min-w-0 flex-1" />

          <label className="flex min-w-0 flex-1 basis-44 items-center gap-1.5 sm:max-w-56">
            <span className="sr-only">Buscar por código o nombre</span>
            <Icono nombre="buscar" className="h-3.5 w-3.5 shrink-0 text-black/60" />
            <input
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              placeholder="Buscar por nombre o código…"
              className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-2.5 py-1 text-[12px] placeholder:text-black/55 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
            />
          </label>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por estado">
            {(
              [
                { valor: "todos", etiqueta: "Cualquier estado" },
                { valor: "finalizados", etiqueta: "Solo finalizados" },
                { valor: "borradores", etiqueta: "Solo borradores" }
              ] as const
            ).map((op) => (
              <button
                key={op.valor}
                type="button"
                aria-pressed={filtroEstado === op.valor}
                onClick={() => setFiltroEstado(op.valor)}
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${
                  filtroEstado === op.valor
                    ? "border-rainfall/50 bg-rainfall/10 text-rainfall"
                    : "border-black/10 bg-white text-black/55 hover:border-black/25"
                }`}
              >
                {op.etiqueta}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Organización de la lista"
            className="inline-flex rounded-full border border-black/10 bg-white p-0.5 text-[10.5px]"
          >
            <button
              type="button"
              aria-pressed={modoVista === "agrupado"}
              onClick={() => setModoVista("agrupado")}
              className={`rounded-full px-2.5 py-0.5 font-medium ${
                modoVista === "agrupado" ? "bg-terracotta text-papel" : "text-black/70 hover:text-black"
              }`}
            >
              Agrupado
            </button>
            <button
              type="button"
              aria-pressed={modoVista === "lista"}
              onClick={() => setModoVista("lista")}
              className={`rounded-full px-2.5 py-0.5 font-medium ${
                modoVista === "lista" ? "bg-terracotta text-papel" : "text-black/70 hover:text-black"
              }`}
            >
              Lista
            </button>
          </div>
        </div>
      </section>

      {visibles.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-black/15 bg-crema/70 px-4 py-6 text-center">
          <p className="text-[12.5px] text-black/65">Ningún documento coincide con los filtros actuales.</p>
          <button
            type="button"
            onClick={() => {
              setConsulta("");
              setFiltroNivel("todos");
              setFiltroEstado("todos");
            }}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1 text-[12px] font-medium text-black/80 hover:border-terracotta hover:text-terracotta"
          >
            Limpiar filtros
          </button>
        </div>
      ) : modoVista === "lista" ? (
        <ul className="space-y-2">
          {visibles.map((item) => {
            const key = `${item.nivel}:${item.id}`;
            const meta = metadatos.get(key) ?? {
              semestreTexto: "",
              semestreNum: null,
              grupoClave: "",
              perteneceA: null
            };
            return (
              <FilaDocumento
                key={key}
                item={item}
                meta={meta}
                onAbrir={() => onAbrir(item.nivel, item.id)}
                onAbrirDocumentoFinal={
                  onAbrirDocumentoFinal ? () => onAbrirDocumentoFinal(item.nivel, item.id) : undefined
                }
                onDuplicar={() => onDuplicar(item.nivel, item.id)}
                onFinalizar={(v) => onFinalizar(item.nivel, item.id, v)}
                onEliminar={onEliminar ? () => onEliminar(item.nivel, item.id) : undefined}
              />
            );
          })}
        </ul>
      ) : (
        <div className="space-y-2.5">
          {gruposAgrupados.map((g) => {
            const cerrado = Boolean(colapsados[g.clave]);
            return (
              <section
                key={g.clave}
                className="overflow-hidden rounded-[18px] border border-white/60 bg-crema/95 shadow-tarjeta"
              >
                <button
                  type="button"
                  aria-expanded={!cerrado}
                  onClick={() => setColapsados((prev) => ({ ...prev, [g.clave]: !cerrado }))}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-black/[0.02]"
                >
                  <Icono
                    nombre="chevron"
                    className={`h-3.5 w-3.5 shrink-0 text-black/45 transition-transform ${cerrado ? "" : "rotate-90"}`}
                  />
                  <span className="min-w-0 flex-1 truncate font-display text-[13px] font-semibold">
                    {g.titulo}
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] text-black/45">
                    {g.items.length} doc{g.items.length === 1 ? "" : "s"}
                  </span>
                </button>
                {!cerrado && (
                  <ul className="space-y-1.5 border-t border-black/[0.06] p-3">
                    {g.items.map((item) => {
                      const key = `${item.nivel}:${item.id}`;
                      const meta = metadatos.get(key) ?? {
                        semestreTexto: "",
                        semestreNum: null,
                        grupoClave: g.clave,
                        perteneceA: null
                      };
                      return (
                        <FilaDocumento
                          key={key}
                          item={item}
                          meta={meta}
                          onAbrir={() => onAbrir(item.nivel, item.id)}
                          onAbrirDocumentoFinal={
                            onAbrirDocumentoFinal
                              ? () => onAbrirDocumentoFinal(item.nivel, item.id)
                              : undefined
                          }
                          onDuplicar={() => onDuplicar(item.nivel, item.id)}
                          onFinalizar={(v) => onFinalizar(item.nivel, item.id, v)}
                          onEliminar={onEliminar ? () => onEliminar(item.nivel, item.id) : undefined}
                        />
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
