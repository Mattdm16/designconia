"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Icono } from "@/components/Icono";
import type { NivelCatalogo } from "@/lib/catalogo";
import {
  construirMapaArbol,
  listarArbolesProyecto,
  type AristaMapa,
  type NodoMapa
} from "@/lib/mapaCurricular";
import type { ProyectoCurricular } from "@/lib/proyecto";

type SegmentoSvg = {
  id: string;
  tipo: AristaMapa["tipo"];
  origenId: string;
  destinoId: string;
  d: string;
};

function nodosRelacionados(
  nodoId: string | null,
  aristasJerarquia: AristaMapa[],
  aristasPrerrequisito: AristaMapa[],
  mostrarPrerrequisitos: boolean
): Set<string> {
  const set = new Set<string>();
  if (!nodoId) return set;
  set.add(nodoId);

  // 1. Subir por la jerarquía (ancestros directos: Asignatura -> Programa -> Marco)
  const colaArriba = [nodoId];
  while (colaArriba.length > 0) {
    const actual = colaArriba.shift()!;
    for (const a of aristasJerarquia) {
      if (a.destinoId === actual && !set.has(a.origenId)) {
        set.add(a.origenId);
        colaArriba.push(a.origenId);
      }
    }
  }

  // 2. Bajar por la jerarquía (hijos directos y descendientes de Marco o Programa)
  const colaAbajo = [nodoId];
  while (colaAbajo.length > 0) {
    const actual = colaAbajo.shift()!;
    for (const a of aristasJerarquia) {
      if (a.origenId === actual && !set.has(a.destinoId)) {
        set.add(a.destinoId);
        colaAbajo.push(a.destinoId);
      }
    }
  }

  // 3. Cadena dirigida de prerrequisitos (hacia atrás y hacia adelante), sin contaminar hermanos
  if (mostrarPrerrequisitos) {
    const preAtras = [nodoId];
    while (preAtras.length > 0) {
      const actual = preAtras.shift()!;
      for (const a of aristasPrerrequisito) {
        if (a.destinoId === actual && !set.has(a.origenId)) {
          set.add(a.origenId);
          preAtras.push(a.origenId);
        }
      }
    }
    const preAdelante = [nodoId];
    while (preAdelante.length > 0) {
      const actual = preAdelante.shift()!;
      for (const a of aristasPrerrequisito) {
        if (a.origenId === actual && !set.has(a.destinoId)) {
          set.add(a.destinoId);
          preAdelante.push(a.destinoId);
        }
      }
    }
  }

  return set;
}

function TarjetaNodoMapa({
  nodo,
  seleccionado,
  atenuado,
  destacarPendiente,
  registrarRef,
  onSelect,
  onHover
}: {
  nodo: NodoMapa;
  seleccionado: boolean;
  atenuado: boolean;
  destacarPendiente: boolean;
  registrarRef: (id: string, el: HTMLButtonElement | null) => void;
  onSelect: (nodo: NodoMapa) => void;
  onHover: (id: string | null) => void;
}) {
  const tienePendiente =
    nodo.nivel === "micro"
      ? !nodo.finalizado || (nodo.totalAlineables > 0 && nodo.alineados === 0)
      : !nodo.completo || (nodo.totalAlineables > 0 && nodo.alineados < nodo.totalAlineables);

  const acentoNivel =
    nodo.nivel === "macro"
      ? "border-sow/30 bg-crema"
      : nodo.nivel === "meso"
        ? "border-rainfall/40 bg-white"
        : "border-black/10 bg-white";

  const bordeActivo = seleccionado
    ? "ring-2 ring-terracotta border-terracotta"
    : destacarPendiente && tienePendiente
      ? "border-terracotta/60 bg-terracotta/[0.04]"
      : acentoNivel;

  const etiquetaNivel =
    nodo.nivel === "macro" ? "Marco" : nodo.nivel === "meso" ? "Programa" : "Asignatura";

  const textoMetrica =
    nodo.nivel === "macro"
      ? `${nodo.alineados}/${nodo.totalAlineables} principios confirmados`
      : nodo.nivel === "meso"
        ? `${nodo.alineados}/${nodo.totalAlineables} resultados alineados`
        : nodo.totalAlineables > 0
          ? `${nodo.alineados}/${nodo.totalAlineables} RA vinculados`
          : "Sin RA definidos";

  return (
    <button
      ref={(el) => registrarRef(nodo.id, el)}
      type="button"
      onClick={() => onSelect(nodo)}
      onMouseEnter={() => onHover(nodo.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(nodo.id)}
      onBlur={() => onHover(null)}
      aria-pressed={seleccionado}
      className={`relative z-10 w-full rounded-xl border p-2.5 text-left shadow-sm transition-all hover:border-black/30 ${bordeActivo} ${
        atenuado ? "opacity-35" : "opacity-100"
      }`}
    >
      <div className="flex flex-wrap items-center gap-1">
        <span
          className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider ${
            nodo.nivel === "macro"
              ? "bg-sow text-papel"
              : nodo.nivel === "meso"
                ? "bg-rainfall/15 text-rainfall"
                : "bg-black/[0.05] text-black/60"
          }`}
        >
          {etiquetaNivel}
        </span>
        {nodo.semestreTexto && (
          <span className="rounded-full bg-arena px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-black">
            {nodo.semestreTexto}
          </span>
        )}
        <span className="min-w-0 flex-1" />
        <span
          className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-medium ${
            nodo.finalizado || nodo.estadoLabel === "Vigente"
              ? "bg-rainfall/15 text-rainfall"
              : "bg-black/[0.06] text-black/65"
          }`}
        >
          {nodo.finalizado ? "Finalizado" : nodo.estadoLabel}
        </span>
      </div>

      <p className="mt-1.5 line-clamp-2 text-[12.5px] font-semibold leading-snug">{nodo.titulo}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[10.5px] text-black/65">
        {nodo.codigo && <span className="font-mono">{nodo.codigo}</span>}
        <span className="truncate">{nodo.subtitulo}</span>
      </div>
      <p className="mt-1 text-[10px] text-black/65">{textoMetrica}</p>
    </button>
  );
}

/**
 * Mapa gráfico interactivo de un solo árbol curricular a la vez.
 * Muestra el árbol elegido (Marco → Programas → Asignaturas por semestre) con
 * curvas SVG de jerarquía y conectores opcionales de prerrequisitos.
 */
export function MapaArbolGrafico({
  proyecto,
  claveArbol,
  onCambiarArbol,
  onAbrir,
  onAbrirDocumentoFinal,
  onDuplicar
}: {
  proyecto: ProyectoCurricular;
  claveArbol: string | null;
  onCambiarArbol: (clave: string) => void;
  onAbrir: (nivel: NivelCatalogo, id: string) => void;
  onAbrirDocumentoFinal?: (nivel: NivelCatalogo, id: string) => void;
  onDuplicar: (nivel: NivelCatalogo, id: string) => void;
}) {
  const arboles = useMemo(() => listarArbolesProyecto(proyecto), [proyecto]);
  const mapa = useMemo(() => construirMapaArbol(proyecto, claveArbol), [proyecto, claveArbol]);

  const [mostrarPrerrequisitos, setMostrarPrerrequisitos] = useState(true);
  const [resaltarPendientes, setResaltarPendientes] = useState(false);
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [segmentos, setSegmentos] = useState<SegmentoSvg[]>([]);
  const [tamanoLienzo, setTamanoLienzo] = useState({ ancho: 800, alto: 400 });

  const scrollContenedorRef = useRef<HTMLElement | null>(null);
  const lienzoRef = useRef<HTMLDivElement | null>(null);
  const nodosRefs = useRef(new Map<string, HTMLButtonElement>());

  const registrarRef = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) nodosRefs.current.set(id, el);
    else nodosRefs.current.delete(id);
  }, []);

  useEffect(() => {
    setSeleccionadoId(null);
    setHoverId(null);
    if (scrollContenedorRef.current) {
      scrollContenedorRef.current.scrollLeft = 0;
    }
  }, [mapa?.resumen.clave]);

  const aristasActivas = useMemo(() => {
    if (!mapa) return [];
    return mostrarPrerrequisitos
      ? [...mapa.aristasJerarquia, ...mapa.aristasPrerrequisito]
      : mapa.aristasJerarquia;
  }, [mapa, mostrarPrerrequisitos]);

  const nodoFoco = hoverId ?? seleccionadoId;
  const conectados = useMemo(
    () =>
      mapa
        ? nodosRelacionados(
            nodoFoco,
            mapa.aristasJerarquia,
            mapa.aristasPrerrequisito,
            mostrarPrerrequisitos
          )
        : new Set<string>(),
    [nodoFoco, mapa, mostrarPrerrequisitos]
  );

  const recalcularTrazos = useCallback(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo || !mapa) {
      setSegmentos([]);
      return;
    }
    const rectLienzo = lienzo.getBoundingClientRect();
    setTamanoLienzo({
      ancho: Math.max(1, lienzo.scrollWidth),
      alto: Math.max(1, lienzo.scrollHeight)
    });

    const nuevos: SegmentoSvg[] = [];
    for (const arista of aristasActivas) {
      const elO = nodosRefs.current.get(arista.origenId);
      const elD = nodosRefs.current.get(arista.destinoId);
      if (!elO || !elD) continue;
      const rO = elO.getBoundingClientRect();
      const rD = elD.getBoundingClientRect();

      if (arista.tipo === "jerarquia") {
        const x1 = rO.right - rectLienzo.left;
        const y1 = rO.top + rO.height / 2 - rectLienzo.top;
        const x2 = rD.left - rectLienzo.left;
        const y2 = rD.top + rD.height / 2 - rectLienzo.top;
        const dx = Math.max(24, (x2 - x1) * 0.5);
        nuevos.push({
          id: arista.id,
          tipo: arista.tipo,
          origenId: arista.origenId,
          destinoId: arista.destinoId,
          d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
        });
      } else {
        // Curva suave por el borde derecho para prerrequisitos entre asignaturas.
        const x1 = rO.right - rectLienzo.left;
        const y1 = rO.top + rO.height * 0.72 - rectLienzo.top;
        const x2 = rD.right - rectLienzo.left;
        const y2 = rD.top + rD.height * 0.28 - rectLienzo.top;
        const curva = Math.max(22, Math.min(48, Math.abs(y2 - y1) * 0.3 + 20));
        nuevos.push({
          id: arista.id,
          tipo: arista.tipo,
          origenId: arista.origenId,
          destinoId: arista.destinoId,
          d: `M ${x1} ${y1} C ${x1 + curva} ${y1}, ${x2 + curva} ${y2}, ${x2} ${y2}`
        });
      }
    }
    setSegmentos(nuevos);
  }, [mapa, aristasActivas]);

  useLayoutEffect(() => {
    recalcularTrazos();
    const lienzo = lienzoRef.current;
    if (!lienzo || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(() => recalcularTrazos());
    obs.observe(lienzo);
    window.addEventListener("resize", recalcularTrazos);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", recalcularTrazos);
    };
  }, [recalcularTrazos]);

  const todosLosNodos = useMemo(() => {
    if (!mapa) return [];
    return [
      ...(mapa.marco ? [mapa.marco] : []),
      ...mapa.programas,
      ...Object.values(mapa.asignaturasPorPrograma).flat(),
      ...mapa.asignaturasSueltas
    ];
  }, [mapa]);

  const nodoSeleccionado = useMemo(
    () => todosLosNodos.find((n) => n.id === seleccionadoId) ?? null,
    [todosLosNodos, seleccionadoId]
  );

  if (arboles.length === 0 || !mapa) {
    return (
      <section className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-8 text-center shadow-tarjeta">
        <p className="text-[13px] font-medium text-black/65">Todavía no hay documentos para graficar.</p>
        <p className="mt-1 text-[11.5px] text-black/45">
          Crea un marco, programa o asignatura conversando con el asistente y verás aquí su árbol de conexiones.
        </p>
      </section>
    );
  }

  return (
    <div className="shrink-0 space-y-3">
      {/* Cabecera de selección de un único árbol */}
      <section
        aria-label="Selector de árbol curricular"
        className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[13.5px] font-semibold tracking-tight">
              Árbol curricular ({arboles.length} disponible{arboles.length === 1 ? "" : "s"})
            </h2>
            <p className="text-[11px] text-black/50">
              Se grafica un árbol completo a la vez para no mezclar documentos de distintos marcos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={mostrarPrerrequisitos}
              onClick={() => setMostrarPrerrequisitos((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                mostrarPrerrequisitos
                  ? "border-terracotta/50 bg-terracotta/10 text-terracotta"
                  : "border-black/10 bg-white text-black/60 hover:border-black/25"
              }`}
            >
              Prerrequisitos ({mapa.aristasPrerrequisito.length})
            </button>
            <button
              type="button"
              aria-pressed={resaltarPendientes}
              onClick={() => setResaltarPendientes((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                resaltarPendientes
                  ? "border-terracotta/50 bg-terracotta/10 text-terracotta"
                  : "border-black/10 bg-white text-black/60 hover:border-black/25"
              }`}
            >
              Resaltar pendientes
            </button>
          </div>
        </div>

        {/* Selector de árbol: píldoras rápidas si hay <= 4 árboles, o select + resumen */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {arboles.length <= 4 ? (
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Elegir árbol del mapa">
              {arboles.map((a) => {
                const activo = a.clave === mapa.resumen.clave;
                return (
                  <button
                    key={a.clave}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => onCambiarArbol(a.clave)}
                    className={`rounded-xl border px-3 py-1.5 text-left transition-colors ${
                      activo
                        ? "border-terracotta bg-terracotta text-papel"
                        : "border-black/15 bg-white text-black/80 hover:border-black/30"
                    }`}
                  >
                    <span className="block text-[12px] font-semibold">{a.titulo}</span>
                    <span className={`block text-[10px] ${activo ? "text-papel/90" : "text-black/65"}`}>
                      {a.subtitulo}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <label className="flex w-full max-w-md items-center gap-2">
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-black/50">
                Árbol:
              </span>
              <select
                value={mapa.resumen.clave}
                onChange={(e) => onCambiarArbol(e.target.value)}
                aria-label="Seleccionar árbol curricular"
                className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 py-1.5 text-[12.5px] font-medium focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
              >
                {arboles.map((a) => (
                  <option key={a.clave} value={a.clave}>
                    {a.titulo} ({a.subtitulo})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>

      {/* Lienzo gráfico del árbol seleccionado */}
      <section
        ref={scrollContenedorRef}
        aria-label={`Mapa gráfico de ${mapa.resumen.titulo}`}
        className="overflow-x-auto overflow-y-hidden rounded-[18px] border border-white/60 bg-crema/95 p-4 shadow-tarjeta"
      >
        <div
          ref={lienzoRef}
          className="relative grid min-w-[680px] gap-8"
          style={{
            gridTemplateColumns: mapa.marco
              ? "minmax(185px, 1fr) minmax(210px, 1.15fr) minmax(250px, 1.5fr)"
              : mapa.programas.length > 0
                ? "minmax(210px, 1fr) minmax(270px, 1.6fr)"
                : "minmax(260px, 1fr)"
          }}
        >
          {/* Capa SVG de conexiones */}
          <svg
            aria-hidden="true"
            width={tamanoLienzo.ancho}
            height={tamanoLienzo.alto}
            className="pointer-events-none absolute left-0 top-0 overflow-hidden"
          >
            <defs>
              <marker
                id="flecha-jer"
                viewBox="0 0 8 8"
                refX="6"
                refY="4"
                markerWidth="5"
                markerHeight="5"
                orient="auto"
              >
                <path d="M 0 1 L 7 4 L 0 7 z" fill="rgb(var(--rainfall))" />
              </marker>
              <marker
                id="flecha-pre"
                viewBox="0 0 8 8"
                refX="6"
                refY="4"
                markerWidth="5"
                markerHeight="5"
                orient="auto"
              >
                <path d="M 0 1 L 7 4 L 0 7 z" fill="rgb(var(--terracotta))" />
              </marker>
            </defs>
            {segmentos.map((seg) => {
              const relacionado =
                !nodoFoco || (conectados.has(seg.origenId) && conectados.has(seg.destinoId));
              const esPre = seg.tipo === "prerrequisito";
              return (
                <path
                  key={seg.id}
                  d={seg.d}
                  fill="none"
                  stroke={esPre ? "rgb(var(--terracotta))" : "rgb(var(--rainfall))"}
                  strokeWidth={relacionado ? (esPre ? 1.8 : 2) : 1.2}
                  strokeDasharray={esPre ? "4 4" : undefined}
                  strokeOpacity={relacionado ? (esPre ? 0.9 : 0.85) : 0.2}
                  markerEnd={esPre ? "url(#flecha-pre)" : "url(#flecha-jer)"}
                />
              );
            })}
          </svg>

          {/* Columna 1: Marco (cuando este árbol parte de un Marco) */}
          {mapa.marco && (
            <div className="flex flex-col gap-3">
              <p className="px-1 text-[10px] font-semibold uppercase tracking-widest text-black/40">
                1 · Marco institucional
              </p>
              <div className="flex flex-1 flex-col justify-start pt-1">
                <TarjetaNodoMapa
                  nodo={mapa.marco}
                  seleccionado={seleccionadoId === mapa.marco.id}
                  atenuado={Boolean(nodoFoco) && !conectados.has(mapa.marco.id)}
                  destacarPendiente={resaltarPendientes}
                  registrarRef={registrarRef}
                  onSelect={(n) => setSeleccionadoId((prev) => (prev === n.id ? null : n.id))}
                  onHover={setHoverId}
                />
              </div>
            </div>
          )}

          {/* Columnas 2 y 3 emparejadas por Programa para que sus asignaturas queden alineadas horizontalmente */}
          {mapa.programas.length > 0 ? (
            <div
              className="col-span-2 grid gap-x-8 gap-y-5"
              style={{ gridTemplateColumns: "minmax(200px, 1fr) minmax(240px, 1.4fr)" }}
            >
              <div className="text-[10px] font-semibold uppercase tracking-widest text-black/40">
                {mapa.marco ? "2 · Programas vinculados" : "1 · Programa académico"}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-black/40">
                {mapa.marco ? "3 · Asignaturas (por semestre)" : "2 · Asignaturas (por semestre)"}
              </div>

              {mapa.programas.map((prog) => {
                const asigs = mapa.asignaturasPorPrograma[prog.id] ?? [];
                return (
                  <div key={prog.id} className="contents">
                    <div className="flex flex-col justify-start pt-1">
                      <TarjetaNodoMapa
                        nodo={prog}
                        seleccionado={seleccionadoId === prog.id}
                        atenuado={Boolean(nodoFoco) && !conectados.has(prog.id)}
                        destacarPendiente={resaltarPendientes}
                        registrarRef={registrarRef}
                        onSelect={(n) => setSeleccionadoId((prev) => (prev === n.id ? null : n.id))}
                        onHover={setHoverId}
                      />
                    </div>
                    <div className="flex flex-col justify-start gap-2 pr-16">
                      {asigs.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-black/15 px-3 py-3 text-center text-[11px] text-black/45">
                          Sin asignaturas vinculadas todavía.
                        </div>
                      ) : (
                        asigs.map((asig) => (
                          <TarjetaNodoMapa
                            key={asig.id}
                            nodo={asig}
                            seleccionado={seleccionadoId === asig.id}
                            atenuado={Boolean(nodoFoco) && !conectados.has(asig.id)}
                            destacarPendiente={resaltarPendientes}
                            registrarRef={registrarRef}
                            onSelect={(n) => setSeleccionadoId((prev) => (prev === n.id ? null : n.id))}
                            onHover={setHoverId}
                          />
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : mapa.marco ? (
            <div className="col-span-2 flex items-center justify-center rounded-xl border border-dashed border-black/15 p-6 text-center text-[12px] text-black/45">
              Este marco todavía no tiene programas vinculados.
            </div>
          ) : (
            <div className="space-y-2 pr-6">
              <p className="px-1 text-[10px] font-semibold uppercase tracking-widest text-black/40">
                Asignaturas sin programa vinculado
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {mapa.asignaturasSueltas.map((asig) => (
                  <TarjetaNodoMapa
                    key={asig.id}
                    nodo={asig}
                    seleccionado={seleccionadoId === asig.id}
                    atenuado={Boolean(nodoFoco) && !conectados.has(asig.id)}
                    destacarPendiente={resaltarPendientes}
                    registrarRef={registrarRef}
                    onSelect={(n) => setSeleccionadoId((prev) => (prev === n.id ? null : n.id))}
                    onHover={setHoverId}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Leyenda discreta */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-black/[0.06] pt-2.5 text-[10.5px] text-black/50">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-rainfall" /> Vínculo jerárquico
          </span>
          {mostrarPrerrequisitos && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-terracotta" /> Prerrequisito
            </span>
          )}
          <span>Toca o pasa el cursor sobre una tarjeta para iluminar su cadena de conexiones.</span>
        </div>
      </section>

      {/* Panel de acciones rápidas del nodo seleccionado */}
      {nodoSeleccionado && (
        <section
          aria-label={`Detalle de ${nodoSeleccionado.titulo}`}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-terracotta/30 bg-crema px-4 py-3 shadow-tarjeta"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-terracotta">
              {nodoSeleccionado.nivel === "macro"
                ? "Marco seleccionado"
                : nodoSeleccionado.nivel === "meso"
                  ? "Programa seleccionado"
                  : "Asignatura seleccionada"}
            </p>
            <p className="truncate text-[13.5px] font-semibold">
              {nodoSeleccionado.titulo}{" "}
              {nodoSeleccionado.codigo ? (
                <span className="font-mono text-[11px] font-normal text-black/50">{nodoSeleccionado.codigo}</span>
              ) : null}
            </p>
            <p className="text-[11px] text-black/55">
              {nodoSeleccionado.subtitulo} · {nodoSeleccionado.estadoLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAbrir(nodoSeleccionado.nivel, nodoSeleccionado.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
            >
              <Icono nombre="abrir" className="h-3.5 w-3.5" /> Abrir ficha
            </button>
            {onAbrirDocumentoFinal && (
              <button
                type="button"
                onClick={() => onAbrirDocumentoFinal(nodoSeleccionado.nivel, nodoSeleccionado.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-black/75 hover:border-black/25"
              >
                <Icono nombre="libro" className="h-3.5 w-3.5" /> Documento final
              </button>
            )}
            <button
              type="button"
              onClick={() => onDuplicar(nodoSeleccionado.nivel, nodoSeleccionado.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-black/75 hover:border-black/25"
            >
              <Icono nombre="copiar" className="h-3.5 w-3.5" /> Duplicar
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
