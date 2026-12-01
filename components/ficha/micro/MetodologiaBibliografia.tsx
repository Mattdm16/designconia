"use client";

import { Icono } from "@/components/Icono";
import { Area, BotonMini, Campo, Rotulo } from "@/components/ficha/Campos";
import {
  LIMITES,
  herramientasNoDeclaradas,
  recursosSinUso,
  usosDeRecurso,
  type Microcurriculo,
  type Referencia
} from "@/lib/schema";

export function MetodologiaSeccion({
  metodologia,
  onChange
}: {
  metodologia: Microcurriculo["metodologia"];
  onChange: (v: Microcurriculo["metodologia"]) => void;
}) {
  return (
    <div>
      <ul className="space-y-2">
        {metodologia.estrategias.map((e, i) => (
          <li key={i} className="rounded-xl border border-black/[0.07] bg-white p-2.5">
            <div className="flex items-center gap-1.5">
              <Campo
                valor={e.nombre}
                onChange={(nombre) =>
                  onChange({
                    estrategias: metodologia.estrategias.map((x, j) => (j === i ? { ...x, nombre } : x))
                  })
                }
                label={`Estrategia ${i + 1}`}
                placeholder="Aprendizaje basado en proyectos, estudio de caso…"
                className="text-[13px] font-medium"
              />
              <button
                type="button"
                onClick={() => onChange({ estrategias: metodologia.estrategias.filter((_, j) => j !== i) })}
                aria-label={`Quitar estrategia ${i + 1}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
              >
                <Icono nombre="papelera" className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-1">
              <Area
                valor={e.descripcion}
                onChange={(descripcion) =>
                  onChange({
                    estrategias: metodologia.estrategias.map((x, j) => (j === i ? { ...x, descripcion } : x))
                  })
                }
                label={`Cómo se aplica la estrategia ${i + 1}`}
                placeholder="Cómo se aplica en esta asignatura"
                rows={2}
                className="text-[12.5px]"
              />
            </div>
          </li>
        ))}
      </ul>

      {metodologia.estrategias.length === 0 && (
        <p className="rounded-xl border border-dashed border-black/15 px-3 py-4 text-center text-[12px] text-black/45">
          Sin estrategias todavía.
        </p>
      )}

      <div className="mt-2">
        <BotonMini
          onClick={() => onChange({ estrategias: [...metodologia.estrategias, { nombre: "", descripcion: "" }] })}
          disabled={metodologia.estrategias.length >= LIMITES.estrategias}
        >
          Añadir estrategia
        </BotonMini>
      </div>
    </div>
  );
}

/**
 * Nota: la prop NO se llama `ref`. React reserva ese nombre —lo intercepta
 * antes de llegar al componente— y el parámetro llegaría undefined. De ahí el
 * TypeError leyendo `confirmada`.
 */
function ReferenciaEditor({
  referencia: r,
  indice,
  etiqueta,
  onChange,
  onQuitar
}: {
  referencia: Referencia;
  indice: number;
  etiqueta: string;
  onChange: (r: Referencia) => void;
  onQuitar: () => void;
}) {
  return (
    <li
      className={`rounded-xl border p-2.5 ${
        r.confirmada ? "border-black/[0.07] bg-white" : "border-mora/25 bg-mora/[0.04]"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <Campo
          valor={r.titulo}
          onChange={(titulo) => onChange({ ...r, titulo })}
          label={`Título de la referencia ${indice + 1} (${etiqueta})`}
          placeholder="Título del texto"
          className="text-[13px] font-medium"
        />
        <button
          type="button"
          aria-pressed={r.confirmada}
          onClick={() => onChange({ ...r, confirmada: !r.confirmada })}
          title={r.confirmada ? "Confirmada: se cuenta como obligatoria" : "Sugerencia: verifícala antes de usarla"}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
            r.confirmada ? "bg-rainfall text-papel hover:bg-rainfall/90" : "bg-mora text-papel hover:bg-mora/90"
          }`}
        >
          <Icono nombre={r.confirmada ? "check" : "alerta"} className="h-3 w-3" />
          {r.confirmada ? "Confirmada" : "Sugerencia"}
        </button>
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar referencia ${indice + 1} de ${etiqueta}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-1 grid gap-1 sm:grid-cols-2">
        <Campo
          valor={r.autor}
          onChange={(autor) => onChange({ ...r, autor })}
          label={`Autor de la referencia ${indice + 1} (${etiqueta})`}
          placeholder="Autor"
          className="text-[12px] text-black/70"
        />
        <Campo
          valor={r.dato}
          onChange={(dato) => onChange({ ...r, dato })}
          label={`Datos de la referencia ${indice + 1} (${etiqueta})`}
          placeholder="Editorial"
          className="text-[12px] text-black/70"
        />
      </div>

      <div className="mt-1 grid gap-1 sm:grid-cols-3">
        <label className="flex items-center gap-1">
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-black/40">Año</span>
          <Campo
            valor={r.anio}
            onChange={(anio) => onChange({ ...r, anio })}
            label={`Año de la referencia ${indice + 1} (${etiqueta})`}
            placeholder="2019"
            className="font-mono text-[12px]"
          />
        </label>
        <label className="flex items-center gap-1">
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-black/40">Ed.</span>
          <Campo
            valor={r.edicion}
            onChange={(edicion) => onChange({ ...r, edicion })}
            label={`Edición de la referencia ${indice + 1} (${etiqueta})`}
            placeholder="9.ª"
            className="text-[12px]"
          />
        </label>
        <label className="flex items-center gap-1">
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-black/40">ISBN</span>
          <Campo
            valor={r.isbn}
            onChange={(isbn) => onChange({ ...r, isbn })}
            label={`ISBN de la referencia ${indice + 1} (${etiqueta})`}
            placeholder={r.confirmada ? "978-…" : "pídelo al asistente"}
            className="font-mono text-[11.5px]"
          />
        </label>
      </div>

      {!r.isbn.trim() && (
        <p className="mt-1 pl-1 text-[10.5px] leading-relaxed text-black/45">
          El asistente <strong className="font-medium text-black/60">no inventa ISBN</strong>: un número falso parece
          oficial. Pídelo o escríbelo tú.
        </p>
      )}
    </li>
  );
}

export function BibliografiaSeccion({
  micro,
  onChange
}: {
  micro: Microcurriculo;
  onChange: (v: Microcurriculo["bibliografia"]) => void;
}) {
  const bibliografia = micro.bibliografia;
  const nueva = (): Referencia => ({
    autor: "",
    titulo: "",
    dato: "",
    anio: "",
    edicion: "",
    isbn: "",
    confirmada: false
  });

  const bloque = (clave: "obligatorias" | "complementarias", etiqueta: string) => (
    <div>
      <Rotulo>{etiqueta}</Rotulo>
      <ul className="mt-1 space-y-1.5">
        {bibliografia[clave].map((r, i) => (
          <ReferenciaEditor
            key={i}
            referencia={r}
            indice={i}
            etiqueta={etiqueta}
            onChange={(nuevaRef) =>
              onChange({
                ...bibliografia,
                [clave]: bibliografia[clave].map((x, j) => (j === i ? nuevaRef : x))
              })
            }
            onQuitar={() =>
              onChange({ ...bibliografia, [clave]: bibliografia[clave].filter((_, j) => j !== i) })
            }
          />
        ))}
      </ul>
      {bibliografia[clave].length === 0 && (
        <p className="mt-1 rounded-xl border border-dashed border-black/15 px-3 py-2 text-center text-[11.5px] text-black/45">
          Sin referencias.
        </p>
      )}
      <div className="mt-1">
        <BotonMini
          onClick={() => onChange({ ...bibliografia, [clave]: [...bibliografia[clave], nueva()] })}
          disabled={bibliografia[clave].length >= LIMITES.referencias}
        >
          Añadir
        </BotonMini>
      </div>
    </div>
  );

  const pendientes = [...bibliografia.obligatorias, ...bibliografia.complementarias].filter(
    (r) => !r.confirmada
  ).length;
  const sinUso = recursosSinUso(micro);
  const faltantesEvaluacion = herramientasNoDeclaradas(micro);

  return (
    <div className="space-y-3">
      {pendientes > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mora/[0.06] px-3 py-2 text-[11.5px] leading-relaxed text-black/70">
          <span>
            <strong className="font-semibold">{pendientes}</strong> referencia
            {pendientes === 1 ? "" : "s"} marcada{pendientes === 1 ? "" : "s"} como{" "}
            <span className="font-medium text-mora">sugerencia</span>. Verifícalas y confírmalas antes de presentar el
            microcurrículo.
          </span>
          <BotonMini
            icono="check"
            onClick={() =>
              onChange({
                ...bibliografia,
                obligatorias: bibliografia.obligatorias.map((r) => (r.confirmada ? r : { ...r, confirmada: true })),
                complementarias: bibliografia.complementarias.map((r) =>
                  r.confirmada ? r : { ...r, confirmada: true }
                )
              })
            }
          >
            Confirmar todas ({pendientes})
          </BotonMini>
        </div>
      )}
      {bloque("obligatorias", "Obligatorias")}
      {bloque("complementarias", "Complementarias")}

      <div>
        <Rotulo>Recursos y herramientas</Rotulo>
        <ul className="mt-1 space-y-1">
          {bibliografia.recursos.map((r, i) => {
            const usos = usosDeRecurso(micro, r);
            const sinUsar = Boolean(r.trim()) && usos === 0;
            return (
              <li key={i} className="flex items-center gap-1">
                <input
                  value={r}
                  onChange={(e) =>
                    onChange({
                      ...bibliografia,
                      recursos: bibliografia.recursos.map((x, j) => (j === i ? e.target.value : x))
                    })
                  }
                  aria-label={`Recurso ${i + 1}`}
                  placeholder="Base de datos, software, repositorio"
                  className={`min-w-0 flex-1 rounded-lg border px-2 py-1 text-[12.5px] placeholder:text-black/50 focus-visible:bg-white focus-visible:ring-2 focus-visible:outline-none ${
                    sinUsar
                      ? "border-red-500/45 bg-red-500/[0.06] hover:border-red-500/70 focus-visible:border-red-500 focus-visible:ring-red-500/25 dark:border-red-400/50 dark:bg-red-500/[0.08]"
                      : "border-black/10 bg-white/70 hover:border-black/25 focus-visible:border-terracotta focus-visible:ring-terracotta/25"
                  }`}
                />
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    usos > 0
                      ? "bg-rainfall/15 text-rainfall"
                      : sinUsar
                        ? "border border-red-500/35 bg-red-500/15 font-semibold text-red-700 dark:border-red-400/40 dark:bg-red-500/20 dark:text-red-200"
                        : "bg-black/[0.06] text-black/65"
                  }`}
                  title={usos > 0 ? "Aparece en actividades o sesiones" : "Declarada pero sin usar"}
                >
                  {usos > 0 ? `${usos} ${usos === 1 ? "uso" : "usos"}` : "sin uso"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...bibliografia, recursos: bibliografia.recursos.filter((_, j) => j !== i) })
                  }
                  aria-label={`Quitar recurso ${i + 1}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
                >
                  <Icono nombre="papelera" className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-1">
          <BotonMini
            onClick={() => onChange({ ...bibliografia, recursos: [...bibliografia.recursos, ""] })}
            disabled={bibliografia.recursos.length >= LIMITES.recursos}
          >
            Añadir recurso
          </BotonMini>
        </div>
        {sinUso.length > 0 && (
          <div
            role="status"
            className="mt-2 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/[0.11] px-3 py-2.5 text-[11.5px] leading-relaxed text-red-950 dark:border-red-400/45 dark:bg-red-500/[0.14] dark:text-red-100"
          >
            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-300" />
            <p className="min-w-0 flex-1">
              <strong className="font-semibold text-red-700 dark:text-red-200">
                {sinUso.join(", ")}
              </strong>{" "}
              {sinUso.length === 1 ? "está declarado" : "están declarados"} pero no aparece
              {sinUso.length === 1 ? "" : "n"} en ninguna actividad ni sesión. Exige su uso en el
              Sistema de evaluación (herramientas del entregable, con su instrumento y sus RA) o en una sesión: una
              herramienta que no se usa no alinea nada.
            </p>
          </div>
        )}
        {faltantesEvaluacion.length > 0 && (
          <div
            role="status"
            className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/[0.11] px-3 py-2.5 text-[11.5px] leading-relaxed text-red-950 dark:border-red-400/45 dark:bg-red-500/[0.14] dark:text-red-100"
          >
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-300" />
              <p className="min-w-0">
                <strong className="font-semibold text-red-700 dark:text-red-200">
                  {faltantesEvaluacion.join(", ")}
                </strong>{" "}
                {faltantesEvaluacion.length === 1 ? "se exige" : "se exigen"} en la evaluación pero no
                {faltantesEvaluacion.length === 1 ? " está" : " están"} en esta lista.{" "}
                {faltantesEvaluacion.length === 1 ? "Declárala" : "Decláralas"} aquí para que el recurso
                quede trazado.
              </p>
            </div>
            {bibliografia.recursos.length < LIMITES.recursos && (
              <button
                type="button"
                onClick={() => {
                  const existentes = new Set(bibliografia.recursos.map((x) => x.trim().toLowerCase()));
                  const porAgregar = faltantesEvaluacion.filter((x) => !existentes.has(x.trim().toLowerCase()));
                  const combinados = [...bibliografia.recursos, ...porAgregar].slice(0, LIMITES.recursos);
                  onChange({ ...bibliografia, recursos: combinados });
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-500/45 bg-red-600 px-3 py-1 text-[11px] font-medium text-white hover:bg-red-700 dark:border-red-400/50 dark:bg-red-500 dark:hover:bg-red-400"
              >
                <Icono nombre="mas" className="h-3 w-3" />
                Añadir {faltantesEvaluacion.length === 1 ? "a la lista" : "faltantes"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
