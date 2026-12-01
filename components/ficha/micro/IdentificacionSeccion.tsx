"use client";

import { useEffect, useRef } from "react";

import { Icono } from "@/components/Icono";
import { BotonMini, Campo, ListaTextos, Numero, Rotulo } from "@/components/ficha/Campos";
import {
  LIMITES,
  POR_DEFINIR,
  SIN_PRERREQUISITOS,
  coincideConCandidata,
  evaluarCandidataPrerrequisito,
  extraerNumeroSemestre,
  prerrequisitosIncompatibles,
  type CandidataPrerrequisito,
  type Horas,
  type Identificacion
} from "@/lib/schema";

function HorasEditor({
  horas,
  onChange
}: {
  horas: Horas;
  onChange: (h: Horas) => void;
}) {
  const campos: { clave: keyof Horas; etiqueta: string; titulo: string }[] = [
    { clave: "teoricas", etiqueta: "HT", titulo: "Horas teóricas" },
    { clave: "practicas", etiqueta: "HP", titulo: "Horas prácticas" },
    { clave: "independientes", etiqueta: "HTI", titulo: "Horas de trabajo independiente" }
  ];
  return (
    <div>
      <Rotulo>Carga horaria</Rotulo>
      <div className="mt-1 flex flex-wrap gap-2">
        {campos.map(({ clave, etiqueta, titulo }) => (
          <label
            key={clave}
            title={titulo}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-1.5"
          >
            <span className="font-mono text-[11px] font-semibold text-black/50">{etiqueta}</span>
            <span className="sr-only">{titulo}</span>
            <Numero
              valor={horas[clave]}
              onChange={(v) => onChange({ ...horas, [clave]: v })}
              label={titulo}
              max={LIMITES.horas}
              className="w-11 bg-transparent"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function IdentificacionSeccion({
  ident,
  onChange,
  programas,
  programaVinculadoId,
  onVincularPrograma,
  asignaturasProyecto
}: {
  ident: Identificacion;
  onChange: (v: Identificacion) => void;
  programas?: { id: string; nombre: string }[];
  programaVinculadoId?: string | null;
  onVincularPrograma?: (programaId: string | null) => void;
  /** Otras asignaturas del proyecto para elegir como prerrequisito según el semestre. */
  asignaturasProyecto?: CandidataPrerrequisito[];
}) {
  const tieneProgramas = Boolean(programas && programas.length > 0 && onVincularPrograma);
  const programaVinculadoNombre =
    programaVinculadoId && programas
      ? (programas.find((p) => p.id === programaVinculadoId)?.nombre.trim() ?? "")
      : "";
  const ultimoRef = useRef({ ident, onChange });
  ultimoRef.current = { ident, onChange };

  useEffect(() => {
    if (!programaVinculadoNombre || programaVinculadoNombre === POR_DEFINIR) return;
    const actual = ultimoRef.current.ident.programa.trim();
    if (!actual || actual === POR_DEFINIR) {
      ultimoRef.current.onChange({ ...ultimoRef.current.ident, programa: programaVinculadoNombre });
    }
  }, [programaVinculadoId, programaVinculadoNombre, ident.programa]);

  const candidatas = asignaturasProyecto ?? [];
  const evaluaciones = candidatas.map((c) =>
    evaluarCandidataPrerrequisito(ident.semestre, c, ident.prerrequisitos)
  );
  const numeroSemestreActual = extraerNumeroSemestre(ident.semestre);
  const incompatibles = prerrequisitosIncompatibles(ident.semestre, ident.prerrequisitos, candidatas);

  function alternarCandidata(c: CandidataPrerrequisito, etiqueta: string, yaAgregada: boolean) {
    if (yaAgregada) {
      onChange({
        ...ident,
        prerrequisitos: ident.prerrequisitos.filter((p) => !coincideConCandidata(p, c))
      });
      return;
    }
    const baseSinMarcador = ident.prerrequisitos.filter(
      (p) => p.trim() && p.trim().toLowerCase() !== SIN_PRERREQUISITOS.toLowerCase()
    );
    if (baseSinMarcador.length >= LIMITES.prerrequisitos) return;
    onChange({ ...ident, prerrequisitos: [...baseSinMarcador, etiqueta] });
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0">
          <Rotulo>Asignatura</Rotulo>
          <Campo
            valor={ident.asignatura}
            onChange={(asignatura) => onChange({ ...ident, asignatura })}
            label="Nombre de la asignatura"
            className="text-[13px]"
          />
        </label>
        <label className="block min-w-0">
          <Rotulo>Código</Rotulo>
          <Campo
            valor={ident.codigo}
            onChange={(codigo) => onChange({ ...ident, codigo })}
            label="Código de la asignatura"
            className="font-mono text-[13px]"
          />
        </label>
        <div className="block min-w-0">
          <div className="flex items-center justify-between gap-2">
            <Rotulo>Programa académico</Rotulo>
            {programaVinculadoId ? (
              <span className="rounded-full bg-rainfall/15 px-2 py-0.5 text-[10px] font-medium text-rainfall">
                Vinculado
              </span>
            ) : null}
          </div>
          <Campo
            valor={ident.programa}
            onChange={(programa) => onChange({ ...ident, programa })}
            label="Programa académico"
            className="text-[13px]"
          />
          {tieneProgramas && (
            <select
              aria-label="Vincular asignatura a un programa del proyecto"
              value={programaVinculadoId ?? ""}
              onChange={(e) => onVincularPrograma?.(e.target.value || null)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-white px-2.5 py-1 text-[11.5px] text-black/80 transition focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
            >
              <option value="">Sin vincular a programa del proyecto</option>
              {programas!.map((p) => (
                <option key={p.id} value={p.id}>
                  Vincular con: {p.nombre}
                </option>
              ))}
            </select>
          )}
        </div>
        <label className="block min-w-0">
          <Rotulo>Semestre / nivel</Rotulo>
          <Campo
            valor={ident.semestre}
            onChange={(semestre) => onChange({ ...ident, semestre })}
            label="Semestre o nivel"
            className="text-[13px]"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Rotulo>Créditos</Rotulo>
          <label className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-1.5">
            <span className="font-mono text-[11px] font-semibold text-black/65">Créd.</span>
            <span className="sr-only">Créditos</span>
            <Numero
              valor={ident.creditos}
              onChange={(creditos) => onChange({ ...ident, creditos })}
              label="Créditos"
              max={60}
              className="w-10 border-transparent bg-transparent"
            />
          </label>
        </div>
        <div className="min-w-0 flex-1">
          <HorasEditor horas={ident.horas} onChange={(horas) => onChange({ ...ident, horas })} />
        </div>
      </div>

      <div className="space-y-2">
        <ListaTextos
          etiqueta="Prerrequisitos"
          items={ident.prerrequisitos}
          onChange={(prerrequisitos) => onChange({ ...ident, prerrequisitos })}
          max={LIMITES.prerrequisitos}
          placeholder="Asignatura que debe aprobarse antes"
        />

        {incompatibles.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/[0.11] px-3 py-2 text-[11.5px] text-red-950 dark:border-red-400/45 dark:bg-red-500/[0.14] dark:text-red-100">
            <span className="flex items-start gap-1.5">
              <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-300" />
              <span>
                {numeroSemestreActual === 1
                  ? "En semestre 1 no corresponde exigir asignaturas previas:"
                  : `Prerrequisito${incompatibles.length === 1 ? "" : "s"} de semestre igual o posterior al ${numeroSemestreActual}:`}{" "}
                <strong>{incompatibles.join(", ")}</strong>.
              </span>
            </span>
            <BotonMini
              icono="papelera"
              tono="acento"
              onClick={() =>
                onChange({
                  ...ident,
                  prerrequisitos: ident.prerrequisitos.filter((p) => !incompatibles.includes(p))
                })
              }
            >
              Quitar incompatibles
            </BotonMini>
          </div>
        )}

        {evaluaciones.length > 0 && (
          <div className="rounded-xl border border-black/[0.07] bg-white/70 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-black/65">
                Asignaturas del proyecto
              </p>
              <span className="text-[10.5px] text-black/65">
                {numeroSemestreActual === null
                  ? "Indica el semestre de esta asignatura para filtrar"
                  : numeroSemestreActual <= 1
                    ? "Semestre 1: sin asignaturas previas disponibles"
                    : `Solo anteriores al semestre ${numeroSemestreActual}`}
              </span>
            </div>
            <div className="mt-1.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
              {evaluaciones.map((ev) => {
                const { candidata, etiqueta, numeroSemestreCandidata, yaAgregada, compatiblePorSemestre, motivo } = ev;
                const topeAlcanzado =
                  !yaAgregada &&
                  ident.prerrequisitos.filter((p) => p.trim() && p.trim() !== SIN_PRERREQUISITOS).length >=
                    LIMITES.prerrequisitos;
                const deshabilitado = !yaAgregada && (!compatiblePorSemestre || topeAlcanzado);
                const sub = numeroSemestreCandidata !== null ? `S${numeroSemestreCandidata}` : "sin sem.";
                return (
                  <button
                    key={candidata.id}
                    type="button"
                    disabled={deshabilitado}
                    onClick={() => alternarCandidata(candidata, etiqueta, yaAgregada)}
                    title={motivo ?? `Añadir ${etiqueta} (${sub})`}
                    aria-pressed={yaAgregada}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                      yaAgregada
                        ? compatiblePorSemestre
                          ? "border-rainfall/40 bg-rainfall/15 font-medium text-rainfall hover:bg-rainfall/20"
                          : "border-terracotta/50 bg-terracotta/10 font-medium text-terracotta hover:bg-terracotta/20"
                        : compatiblePorSemestre && !topeAlcanzado
                          ? "border-black/15 bg-white text-black/80 hover:border-black/30 hover:text-black"
                          : "cursor-not-allowed border-black/10 bg-black/[0.03] text-black/50"
                    }`}
                  >
                    <span className="shrink-0 font-mono text-[10px] opacity-75">{sub}</span>
                    <span className="truncate">{etiqueta || candidata.nombre || "Sin nombre"}</span>
                    {yaAgregada ? (
                      <Icono nombre="check" className="h-3 w-3 shrink-0" />
                    ) : !compatiblePorSemestre && motivo ? (
                      <span className="hidden text-[9.5px] opacity-75 sm:inline">· {motivo}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {ident.prerrequisitos.length === 0 ? (
          <button
            type="button"
            onClick={() => onChange({ ...ident, prerrequisitos: [SIN_PRERREQUISITOS] })}
            className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-black/45 hover:text-black"
          >
            <Icono nombre="check" className="h-3 w-3" /> Marcar «{SIN_PRERREQUISITOS}»
          </button>
        ) : (
          ident.prerrequisitos.length === 1 &&
          ident.prerrequisitos[0] === SIN_PRERREQUISITOS && (
            <p className="mt-1 px-2 text-[11px] text-rainfall">Declarado explícitamente: no tiene prerrequisitos.</p>
          )
        )}
      </div>
    </div>
  );
}
