"use client";

import { useId } from "react";

import { Icono } from "@/components/Icono";
import { BotonMini, Campo, ChipInput, Numero } from "@/components/ficha/Campos";
import {
  LIMITES,
  nuevaActividadEvaluacion,
  rasDelMicro,
  totalPorcentaje,
  type Corte,
  type Microcurriculo,
  type RaTrazable
} from "@/lib/schema";

function CorteEditor({
  corte,
  indice,
  ras,
  onChange,
  onQuitar
}: {
  corte: Corte;
  indice: number;
  ras: RaTrazable[];
  onChange: (c: Corte) => void;
  onQuitar: () => void;
}) {
  const datalistId = useId();
  return (
    <li className="rounded-xl border border-black/[0.07] bg-white p-2.5">
      <div className="flex items-center gap-1.5">
        <Campo
          valor={corte.nombre}
          onChange={(nombre) => onChange({ ...corte, nombre })}
          label={`Nombre del corte ${indice + 1}`}
          placeholder="Primer corte, Examen final…"
          className="text-[13px] font-medium"
        />
        <div className="flex shrink-0 items-center gap-1 rounded-full bg-black/[0.04] px-2 py-1">
          <Numero
            valor={corte.porcentaje}
            onChange={(porcentaje) => onChange({ ...corte, porcentaje })}
            label={`Porcentaje del corte ${indice + 1}`}
            min={0}
            max={100}
            className="w-10"
          />
          <span className="text-[11px] text-black/65">%</span>
        </div>
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar corte ${indice + 1}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="mt-1.5 space-y-2 pl-2">
        {corte.actividades.map((a, i) => {
          const sinInstrumento = Boolean(a.nombre.trim()) && !a.instrumento.trim();
          const cambiar = (parche: Partial<typeof a>) =>
            onChange({
              ...corte,
              actividades: corte.actividades.map((x, j) => (j === i ? { ...x, ...parche } : x))
            });
          return (
            <li key={i} className="rounded-lg border border-black/[0.06] p-2">
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <Campo
                    valor={a.nombre}
                    onChange={(nombre) => cambiar({ nombre })}
                    label={`Actividad ${i + 1} del corte ${indice + 1}`}
                    placeholder="Examen escrito, ensayo, exposición…"
                    className="text-[12.5px] font-medium"
                  />
                  <Campo
                    valor={a.descripcion}
                    onChange={(descripcion) => cambiar({ descripcion })}
                    label={`Detalle de la actividad ${i + 1} del corte ${indice + 1}`}
                    placeholder="Qué se evalúa o cómo"
                    className="text-[11.5px] text-black/60"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...corte, actividades: corte.actividades.filter((_, j) => j !== i) })
                  }
                  aria-label={`Quitar actividad ${i + 1} del corte ${indice + 1}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
                >
                  <Icono nombre="papelera" className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-1 grid gap-1 sm:grid-cols-2">
                <label className="flex items-center gap-1">
                  <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-black/65">
                    Instrumento
                  </span>
                  <input
                    value={a.instrumento}
                    onChange={(e) => cambiar({ instrumento: e.target.value })}
                    list={datalistId}
                    aria-label={`Instrumento de la actividad ${i + 1} del corte ${indice + 1}`}
                    placeholder="Rúbrica analítica"
                    className={`min-w-0 flex-1 rounded-lg border bg-white/70 px-2 py-0.5 text-[11.5px] placeholder:text-black/50 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none ${
                      sinInstrumento
                        ? "border-terracotta/60 text-black"
                        : "border-black/10 hover:border-black/25"
                    }`}
                  />
                </label>
                <label className="flex items-center gap-1">
                  <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-black/65">
                    Nota
                  </span>
                  <input
                    value={a.mide}
                    onChange={(e) => cambiar({ mide: e.target.value })}
                    aria-label={`Nota libre sobre qué mide la actividad ${i + 1} del corte ${indice + 1}`}
                    placeholder="Aclaración opcional"
                    className="min-w-0 flex-1 rounded-lg border border-black/10 bg-white/70 px-2 py-0.5 text-[11.5px] placeholder:text-black/50 hover:border-black/25 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none"
                  />
                </label>
              </div>

              <div className="mt-1 pl-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-black/65">Mide los RA</p>
                {ras.length === 0 ? (
                  <p className="mt-0.5 text-[11px] text-black/45">
                    Todavía no hay resultados de aprendizaje. Redáctalos en el contenido y vuelve aquí a vincularlos.
                  </p>
                ) : (
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {ras.map((r) => {
                      const activo = a.mideIds.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            cambiar({
                              mideIds: activo ? a.mideIds.filter((x) => x !== r.id) : [...a.mideIds, r.id]
                            })
                          }
                          aria-pressed={activo}
                          title={r.texto}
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
                )}
                {Boolean(a.nombre.trim()) && a.mideIds.length === 0 && (
                  <p className="mt-1 flex items-center gap-1 text-[10.5px] font-medium text-red-600 dark:text-red-300">
                    <Icono nombre="alerta" className="h-3 w-3 shrink-0" /> Sin RA vinculado: no se sabe qué resultado mide
                  </p>
                )}
              </div>

              {sinInstrumento && (
                <p className="mt-1 flex items-center gap-1 pl-1 text-[10.5px] font-medium text-red-600 dark:text-red-300">
                  <Icono nombre="alerta" className="h-3 w-3 shrink-0" /> Falta el instrumento con que se califica
                </p>
              )}

              <div className="mt-1 flex flex-wrap items-center gap-1 pl-1">
                {a.herramientas.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => cambiar({ herramientas: a.herramientas.filter((x) => x !== h) })}
                    title="Quitar herramienta"
                    className="inline-flex items-center gap-1 rounded-full bg-arena px-2 py-0.5 text-[10.5px] font-medium text-black/80 hover:bg-arena/75"
                  >
                    {h}
                    <Icono nombre="cerrar" className="h-2.5 w-2.5" />
                    <span className="sr-only">Quitar {h}</span>
                  </button>
                ))}
                <ChipInput
                  onAgregar={(h) => {
                    const yaExiste = a.herramientas.some((x) => x.trim().toLowerCase() === h.toLowerCase());
                    if (!yaExiste) cambiar({ herramientas: [...a.herramientas, h] });
                  }}
                  placeholder="+ herramienta"
                  ariaLabel="Añadir herramienta o producto exigido"
                  className="w-32 rounded-full border border-dashed border-black/25 bg-transparent px-2 py-0.5 text-[10.5px] placeholder:text-black/55 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none"
                />
              </div>
            </li>
          );
        })}
      </ul>

      <datalist id={datalistId}>
        <option value="Rúbrica analítica" />
        <option value="Rúbrica holística" />
        <option value="Lista de cotejo" />
        <option value="Guía de observación" />
        <option value="Escala de valoración" />
        <option value="Portafolio" />
      </datalist>

      <BotonMini
        onClick={() => onChange({ ...corte, actividades: [...corte.actividades, nuevaActividadEvaluacion()] })}
        disabled={corte.actividades.length >= LIMITES.actividadesPorCorte}
      >
        Añadir actividad
      </BotonMini>
    </li>
  );
}

export function EvaluacionSeccion({
  micro,
  onChange,
  onAjustar
}: {
  micro: Microcurriculo;
  onChange: (v: Microcurriculo["evaluacion"]) => void;
  onAjustar: () => void;
}) {
  const evaluacion = micro.evaluacion;
  const total = totalPorcentaje(evaluacion.cortes);
  const descuadra = evaluacion.cortes.length > 0 && total !== 100;
  const ras = rasDelMicro(micro);

  return (
    <div>
      {descuadra && (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/[0.11] px-3 py-2 text-red-950 dark:border-red-400/45 dark:bg-red-500/[0.14] dark:text-red-100">
          <Icono nombre="alerta" className="h-4 w-4 shrink-0 text-red-600 dark:text-red-300" />
          <p className="min-w-0 flex-1 text-[12px] leading-relaxed">
            Los porcentajes suman <strong className="font-semibold tabular-nums">{total}%</strong> y deben sumar 100%.
          </p>
          <BotonMini onClick={onAjustar} tono="acento" icono="ajustar">
            Ajustar a 100
          </BotonMini>
        </div>
      )}

      <ul className="space-y-2">
        {evaluacion.cortes.map((c, i) => (
          <CorteEditor
            key={i}
            corte={c}
            indice={i}
            ras={ras}
            onChange={(nuevo) =>
              onChange({ cortes: evaluacion.cortes.map((x, j) => (j === i ? nuevo : x)) })
            }
            onQuitar={() => onChange({ cortes: evaluacion.cortes.filter((_, j) => j !== i) })}
          />
        ))}
      </ul>

      {evaluacion.cortes.length === 0 && (
        <p className="rounded-xl border border-dashed border-black/15 px-3 py-4 text-center text-[12px] text-black/45">
          Sin cortes de evaluación todavía.
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <BotonMini
          onClick={() => onChange({ cortes: [...evaluacion.cortes, { nombre: "", porcentaje: 0, actividades: [] }] })}
          disabled={evaluacion.cortes.length >= LIMITES.cortes}
        >
          Añadir corte
        </BotonMini>
        {!descuadra && evaluacion.cortes.length > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] text-rainfall">
            <Icono nombre="check" className="h-3 w-3" /> Suma 100%
          </span>
        )}
      </div>
    </div>
  );
}
