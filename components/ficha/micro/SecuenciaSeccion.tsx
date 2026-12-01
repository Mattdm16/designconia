"use client";

import { useState } from "react";

import { Icono } from "@/components/Icono";
import { Area, BotonMini, Campo, ChipInput, Numero, Rotulo } from "@/components/ficha/Campos";
import {
  ETIQUETA_TIPO_SESION,
  GRUPO_SIN_UNIDAD,
  LIMITES,
  TIPOS_SESION,
  TOLERANCIA_CARGA_MINUTOS,
  horasPorTipo,
  nuevoTrabajoIndependiente,
  resumenCargaHoraria,
  sesionesDeUnidad,
  unidadesDeSecuencia,
  type FilaSesion,
  type Microcurriculo,
  type Sesion,
  type TipoSesion,
  type TrabajoIndependiente,
  type Unidad
} from "@/lib/schema";

const FASES: ("inicio" | "desarrollo" | "cierre")[] = ["inicio", "desarrollo", "cierre"];
const ETIQUETA_FASE = { inicio: "Inicio", desarrollo: "Desarrollo", cierre: "Cierre" } as const;

function FilaEditor({
  fila,
  indice,
  fase,
  sesion,
  onChange,
  onQuitar
}: {
  fila: FilaSesion;
  indice: number;
  fase: "inicio" | "desarrollo" | "cierre";
  sesion: number;
  onChange: (f: FilaSesion) => void;
  onQuitar: () => void;
}) {
  return (
    <li className="rounded-lg border border-black/[0.06] bg-white p-1.5">
      <div className="flex items-start gap-1.5">
        <span className="mt-1.5 shrink-0 font-mono text-[11px] text-black/60">
          {String(indice + 1).padStart(2, "0")}
        </span>
        <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-2">
          <input
            value={fila.docente}
            onChange={(e) => onChange({ ...fila, docente: e.target.value })}
            aria-label={`Docente, sesión ${sesion}, ${fase}, fila ${indice + 1}`}
            placeholder="Qué hace el docente"
            className="min-w-0 rounded-lg border border-black/10 bg-white/70 px-2.5 py-1.5 text-[13px] leading-snug placeholder:text-black/50 hover:border-black/25 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none"
          />
          <input
            value={fila.estudiante}
            onChange={(e) => onChange({ ...fila, estudiante: e.target.value })}
            aria-label={`Estudiante, sesión ${sesion}, ${fase}, fila ${indice + 1}`}
            placeholder="Qué hace el estudiante"
            className="min-w-0 rounded-lg border border-black/10 bg-white/70 px-2.5 py-1.5 text-[13px] leading-snug placeholder:text-black/50 hover:border-black/25 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar fila ${indice + 1} de ${fase} de la sesión ${sesion}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-1 pl-5">
        {fila.recursos.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onChange({ ...fila, recursos: fila.recursos.filter((x) => x !== r) })}
            title="Quitar recurso"
            className="inline-flex items-center gap-1 rounded-full bg-arena px-2 py-0.5 text-[10.5px] font-medium text-black/80 hover:bg-arena/75"
          >
            {r}
            <Icono nombre="cerrar" className="h-2.5 w-2.5" />
            <span className="sr-only">Quitar {r}</span>
          </button>
        ))}
        <ChipInput
          onAgregar={(r) => {
            const yaExiste = fila.recursos.some((x) => x.trim().toLowerCase() === r.toLowerCase());
            if (!yaExiste) onChange({ ...fila, recursos: [...fila.recursos, r] });
          }}
          placeholder="+ recurso"
          ariaLabel="Añadir recurso usado en esta fila"
        />
      </div>
    </li>
  );
}

function SesionEditor({
  sesion,
  unidades,
  onChange,
  onQuitar
}: {
  sesion: Sesion;
  unidades: Unidad[];
  onChange: (s: Sesion) => void;
  onQuitar: () => void;
}) {
  return (
    <li className="rounded-xl border border-black/[0.07] bg-white p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-sow px-1.5 font-mono text-[10px] font-semibold text-papel">
          S{sesion.numero}
        </span>
        <Campo
          valor={sesion.tema}
          onChange={(tema) => onChange({ ...sesion, tema })}
          label={`Tema de la sesión ${sesion.numero}`}
          placeholder="Tema de la sesión"
          className="min-w-[8rem] flex-1 text-[12.5px] font-medium"
        />
        <label className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5">
          <span className="sr-only">Unidad de la sesión {sesion.numero}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-black/65">U</span>
          <select
            value={sesion.unidad}
            onChange={(e) => onChange({ ...sesion, unidad: Number(e.target.value) })}
            aria-label={`Unidad de la sesión ${sesion.numero}`}
            className="rounded bg-transparent font-mono text-[11px] focus-visible:ring-2 focus-visible:ring-terracotta/40"
          >
            {(unidades.length ? unidades : [{ numero: 1, titulo: "", resultadosAprendizaje: [], temas: [] }]).map((u) => (
              <option key={u.numero} value={u.numero}>
                {u.numero}
              </option>
            ))}
          </select>
        </label>
        <select
          value={sesion.tipo}
          onChange={(e) => onChange({ ...sesion, tipo: e.target.value as TipoSesion })}
          aria-label={`Tipo de la sesión ${sesion.numero}`}
          className="rounded-full border border-black/10 bg-black/[0.04] px-2 py-1 text-[11px] focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
        >
          {TIPOS_SESION.map((t) => (
            <option key={t} value={t}>
              {ETIQUETA_TIPO_SESION[t]}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5">
          <Numero
            valor={sesion.duracionMin}
            onChange={(duracionMin) => onChange({ ...sesion, duracionMin })}
            label={`Duración de la sesión ${sesion.numero} en minutos`}
            min={1}
            max={2400}
            className="w-11 border-transparent bg-transparent"
          />
          <span className="text-[10px] text-black/65">min</span>
        </label>
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar la sesión ${sesion.numero}`}
          className="shrink-0 rounded-full p-1 text-black/55 hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-3 w-3" />
        </button>
      </div>

      <div className="mt-2 space-y-2">
        {FASES.map((fase) => (
          <div key={fase} className="rounded-xl bg-arena/40 p-2">
            <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-black/65">
              {ETIQUETA_FASE[fase]}
            </p>
            <ul className="space-y-1.5">
              {sesion[fase].map((f, i) => (
                <FilaEditor
                  key={i}
                  fila={f}
                  indice={i}
                  fase={fase}
                  sesion={sesion.numero}
                  onChange={(nuevaFila) =>
                    onChange({ ...sesion, [fase]: sesion[fase].map((x, j) => (j === i ? nuevaFila : x)) })
                  }
                  onQuitar={() => onChange({ ...sesion, [fase]: sesion[fase].filter((_, j) => j !== i) })}
                />
              ))}
            </ul>
            <BotonMini
              onClick={() =>
                onChange({
                  ...sesion,
                  [fase]: [...sesion[fase], { docente: "", estudiante: "", recursos: [] }]
                })
              }
              disabled={sesion[fase].length >= LIMITES.filasPorFase}
            >
              Añadir
            </BotonMini>
          </div>
        ))}
      </div>
    </li>
  );
}

function TrabajoEditor({
  trabajo,
  unidades,
  onChange,
  onQuitar
}: {
  trabajo: TrabajoIndependiente;
  unidades: Unidad[];
  onChange: (t: TrabajoIndependiente) => void;
  onQuitar: () => void;
}) {
  const horas = Math.round((trabajo.esfuerzoMin / 60) * 10) / 10;
  return (
    <li className="rounded-xl border border-black/[0.07] bg-white p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-rainfall px-1.5 font-mono text-[10px] font-semibold text-papel">
          U{trabajo.unidad}
        </span>
        <Campo
          valor={trabajo.titulo}
          onChange={(titulo) => onChange({ ...trabajo, titulo })}
          label="Qué debe producir o hacer el estudiante"
          placeholder="Entrega, lectura, investigación…"
          className="min-w-[8rem] flex-1 text-[12.5px] font-medium"
        />
        <label className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5">
          <span className="sr-only">Unidad del trabajo</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-black/65">U</span>
          <select
            value={trabajo.unidad}
            onChange={(e) => onChange({ ...trabajo, unidad: Number(e.target.value) })}
            aria-label="Unidad del trabajo independiente"
            className="rounded bg-transparent font-mono text-[11px] focus-visible:ring-2 focus-visible:ring-terracotta/40"
          >
            {(unidades.length ? unidades : [{ numero: 1, titulo: "", resultadosAprendizaje: [], temas: [] }]).map((u) => (
              <option key={u.numero} value={u.numero}>
                {u.numero}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5">
          <Numero
            valor={horas}
            onChange={(h) => onChange({ ...trabajo, esfuerzoMin: Math.max(0, Math.min(6000, Math.round(h * 60))) })}
            label="Esfuerzo estimado en horas"
            min={0}
            max={100}
            paso={0.5}
            className="w-12 border-transparent bg-transparent"
          />
          <span className="text-[10px] text-black/65">h</span>
        </label>
        <button
          type="button"
          onClick={onQuitar}
          aria-label="Quitar el trabajo independiente"
          className="shrink-0 rounded-full p-1 text-black/55 hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-3 w-3" />
        </button>
      </div>
      <Area
        valor={trabajo.descripcion}
        onChange={(descripcion) => onChange({ ...trabajo, descripcion })}
        label="Cómo se desarrolla y cómo se verifica"
        placeholder="Qué hace el estudiante por su cuenta y qué evidencia entrega."
        rows={2}
        className="mt-1.5 text-[12px]"
      />
    </li>
  );
}

export function SecuenciaSeccion({
  micro,
  onChange
}: {
  micro: Microcurriculo;
  onChange: (v: Microcurriculo["secuencia"]) => void;
}) {
  const { sesiones, trabajosIndependientes } = micro.secuencia;
  const [unidadAbierta, setUnidadAbierta] = useState<number | null>(null);

  const grupos = unidadesDeSecuencia(micro);
  const grupoActual = unidadAbierta === null ? null : (grupos.find((g) => g.numero === unidadAbierta) ?? null);

  const mapeadas = horasPorTipo(sesiones, trabajosIndependientes);
  const declaradas = micro.ident.horas;
  const totalDeclarado = declaradas.teoricas + declaradas.practicas + declaradas.independientes;
  const hayPlanificado = sesiones.length > 0 || trabajosIndependientes.length > 0;
  const resumenCarga = resumenCargaHoraria(micro);
  const aHoras = (min: number) => Math.round((min / 60) * 10) / 10;
  const faltantesCarga: string[] = [];
  if (totalDeclarado > 0 && hayPlanificado && !resumenCarga.cuadra) {
    if (resumenCarga.declaradosMin.teoricas - resumenCarga.mapeadosMin.teoricas > TOLERANCIA_CARGA_MINUTOS) {
      faltantesCarga.push(`faltan ${aHoras(resumenCarga.declaradosMin.teoricas - resumenCarga.mapeadosMin.teoricas)} h T`);
    }
    if (resumenCarga.declaradosMin.practicas - resumenCarga.mapeadosMin.practicas > TOLERANCIA_CARGA_MINUTOS) {
      faltantesCarga.push(`faltan ${aHoras(resumenCarga.declaradosMin.practicas - resumenCarga.mapeadosMin.practicas)} h P`);
    }
    if (resumenCarga.declaradosMin.independientes - resumenCarga.mapeadosMin.independientes > TOLERANCIA_CARGA_MINUTOS) {
      faltantesCarga.push(`faltan ${aHoras(resumenCarga.declaradosMin.independientes - resumenCarga.mapeadosMin.independientes)} h I`);
    }
  }
  const difiere = hayPlanificado && totalDeclarado > 0 && !resumenCarga.cuadra;
  const sinDeclarada = hayPlanificado && totalDeclarado <= 0;

  const numerar = (lista: Sesion[]): Sesion[] =>
    [...lista].sort((a, b) => a.unidad - b.unidad).map((s, i) => ({ ...s, numero: i + 1 }));

  const nueva = (unidad: number): Sesion => ({
    numero: sesiones.length + 1,
    unidad,
    tema: "",
    duracionMin: 90,
    tipo: "teorica",
    inicio: [{ docente: "", estudiante: "", recursos: [] }],
    desarrollo: [{ docente: "", estudiante: "", recursos: [] }],
    cierre: [{ docente: "", estudiante: "", recursos: [] }]
  });

  function agregarAUnidad(unidad: number) {
    const lista = [...sesiones];
    const ultima = lista.map((s) => s.unidad).lastIndexOf(unidad);
    lista.splice(ultima === -1 ? lista.length : ultima + 1, 0, nueva(unidad));
    onChange({ ...micro.secuencia, sesiones: numerar(lista), reemplazoSecuencia: false });
  }

  function editarSesion(numero: number, cambiada: Sesion) {
    onChange({
      ...micro.secuencia,
      sesiones: numerar(sesiones.map((s) => (s.numero === numero ? cambiada : s))),
      reemplazoSecuencia: false
    });
  }

  function quitarSesion(numero: number) {
    onChange({
      ...micro.secuencia,
      sesiones: numerar(sesiones.filter((s) => s.numero !== numero)),
      reemplazoSecuencia: false
    });
  }

  function agregarTrabajo(unidad: number) {
    onChange({
      ...micro.secuencia,
      trabajosIndependientes: [...trabajosIndependientes, nuevoTrabajoIndependiente(unidad)],
      reemplazoSecuencia: false
    });
  }

  function editarTrabajo(id: string, cambiado: TrabajoIndependiente) {
    onChange({
      ...micro.secuencia,
      trabajosIndependientes: trabajosIndependientes.map((t) => (t.id === id ? cambiado : t)),
      reemplazoSecuencia: false
    });
  }

  function quitarTrabajo(id: string) {
    onChange({
      ...micro.secuencia,
      trabajosIndependientes: trabajosIndependientes.filter((t) => t.id !== id),
      reemplazoSecuencia: false
    });
  }

  if (!grupoActual) {
    return (
      <div>
        {hayPlanificado && (
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-black/[0.03] px-3 py-1.5 text-[11px] text-black/60">
            <span>
              Mapeadas: <strong className="font-mono tabular-nums">{mapeadas.teoricas}</strong> T ·{" "}
              <strong className="font-mono tabular-nums">{mapeadas.practicas}</strong> P ·{" "}
              <strong className="font-mono tabular-nums">{mapeadas.independientes}</strong> I
            </span>
            <span>
              Declaradas: <strong className="font-mono tabular-nums">{declaradas.teoricas}</strong> T ·{" "}
              <strong className="font-mono tabular-nums">{declaradas.practicas}</strong> P ·{" "}
              <strong className="font-mono tabular-nums">{declaradas.independientes}</strong> I
            </span>
            {difiere && (
              <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-300">
                <Icono nombre="alerta" className="h-3 w-3" />
                no cuadra con la carga horaria
                {faltantesCarga.length > 0 && <span className="font-semibold">({faltantesCarga.join(", ")})</span>}
              </span>
            )}
            {!difiere && !sinDeclarada && (
              <span className="inline-flex items-center gap-1 text-rainfall">
                <Icono nombre="check" className="h-3 w-3" /> cuadra con la carga horaria
              </span>
            )}
            {sinDeclarada && (
              <span className="inline-flex items-center gap-1 text-black/45">sin horas declaradas para comparar</span>
            )}
          </div>
        )}

        {grupos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-black/15 px-3 py-4 text-center text-[12px] leading-relaxed text-black/45">
            Todavía no hay unidades en el contenido temático. Créalas allí y aquí podrás planificar las sesiones de
            cada una.
          </p>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {grupos.map((g) => (
              <li key={g.numero}>
                <button
                  type="button"
                  onClick={() => setUnidadAbierta(g.numero)}
                  aria-label={`Abrir ${g.titulo || `la unidad ${g.numero}`}: ${g.sesiones} ${
                    g.sesiones === 1 ? "sesión" : "sesiones"
                  }`}
                  className={`flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                    g.sesiones > 0
                      ? "border-black/[0.07] bg-white hover:border-black/20"
                      : "border-dashed border-black/15 bg-white/60 hover:border-black/25"
                  }`}
                >
                  <span
                    className={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold ${
                      g.existe ? "bg-sow text-papel" : "bg-mora/15 text-mora"
                    }`}
                  >
                    {g.numero === GRUPO_SIN_UNIDAD ? "—" : g.numero}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium">
                      {g.titulo || `Unidad ${g.numero}`}
                    </span>
                    <span className="block truncate text-[10.5px] text-black/45">
                      {g.temas > 0 ? `${g.temas} tema${g.temas === 1 ? "" : "s"} · ` : ""}
                      {g.sesiones > 0
                        ? `${g.sesiones} ${g.sesiones === 1 ? "sesión" : "sesiones"} · ${g.horas} h`
                        : "sin sesiones"}
                    </span>
                  </span>
                  <Icono nombre="chevron" className="h-3.5 w-3.5 shrink-0 text-black/30" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Rotulo>Trabajo independiente</Rotulo>
            <span className="font-mono text-[11px] tabular-nums text-black/50">
              {trabajosIndependientes.length > 0
                ? `${aHoras(trabajosIndependientes.reduce((a, t) => a + t.esfuerzoMin, 0))} h estimadas`
                : "sin estimar"}
            </span>
          </div>
          {trabajosIndependientes.length > 0 && (
            <ul className="space-y-2">
              {trabajosIndependientes.map((t) => (
                <TrabajoEditor
                  key={t.id}
                  trabajo={t}
                  unidades={micro.contenido.unidades}
                  onChange={(cambiado) => editarTrabajo(t.id, cambiado)}
                  onQuitar={() => quitarTrabajo(t.id)}
                />
              ))}
            </ul>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {trabajosIndependientes.length < LIMITES.trabajosIndependientes && (
              <BotonMini onClick={() => agregarTrabajo(micro.contenido.unidades[0]?.numero ?? 1)}>
                Añadir trabajo independiente
              </BotonMini>
            )}
            <span className="text-[10.5px] text-black/40">
              Esfuerzo del estudiante fuera de clase (lectura, investigación, entregas). Cada trabajo estima sus
              horas; la suma cuenta en las horas independientes mapeadas.
            </span>
          </div>
        </div>
      </div>
    );
  }

  const sesionesUnidad = sesionesDeUnidad(micro, grupoActual.numero);
  const trabajosUnidad = trabajosIndependientes.filter((t) => t.unidad === grupoActual.numero);
  const puedeAgregar = sesiones.length < LIMITES.sesiones && grupoActual.numero !== GRUPO_SIN_UNIDAD;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <button
          type="button"
          onClick={() => setUnidadAbierta(null)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-black/70 hover:border-black/25 hover:text-black"
        >
          <Icono nombre="chevron" className="h-3 w-3 rotate-180" /> Volver a unidades
        </button>
        <span className="min-w-0 flex-1 truncate font-display text-[13px] font-semibold tracking-tight">
          {grupoActual.numero === GRUPO_SIN_UNIDAD
            ? grupoActual.titulo
            : `Unidad ${grupoActual.numero} — ${grupoActual.titulo || "sin título"}`}
        </span>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-black/50">
          {grupoActual.sesiones} {grupoActual.sesiones === 1 ? "sesión" : "sesiones"} · {grupoActual.horas} h
        </span>
      </div>

      {sesionesUnidad.length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/15 px-3 py-4 text-center text-[12px] leading-relaxed text-black/45">
          Esta unidad todavía no tiene sesiones. Añade la primera y quedará ligada a la unidad{" "}
          {grupoActual.numero}.
        </p>
      ) : (
        <ul className="space-y-2">
          {sesionesUnidad.map((s) => (
            <SesionEditor
              key={s.numero}
              sesion={s}
              unidades={micro.contenido.unidades}
              onChange={(cambiada) => editarSesion(s.numero, cambiada)}
              onQuitar={() => quitarSesion(s.numero)}
            />
          ))}
        </ul>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {puedeAgregar && (
          <BotonMini onClick={() => agregarAUnidad(grupoActual.numero)} disabled={!puedeAgregar}>
            Añadir sesión
          </BotonMini>
        )}
        <span className="text-[10.5px] text-black/40">
          {grupoActual.numero === GRUPO_SIN_UNIDAD
            ? "Estas sesiones apuntan a una unidad que ya no existe: asígnales una unidad para recuperarlas."
            : "Cambiar la unidad de una sesión la mueve a la lista de esa unidad."}
        </span>
      </div>

      {grupoActual.numero !== GRUPO_SIN_UNIDAD && (
        <div className="mt-3">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Rotulo>Trabajo independiente de esta unidad</Rotulo>
            <span className="font-mono text-[11px] tabular-nums text-black/50">
              {trabajosUnidad.length > 0
                ? `${aHoras(trabajosUnidad.reduce((a, t) => a + t.esfuerzoMin, 0))} h estimadas`
                : "sin estimar"}
            </span>
          </div>
          {trabajosUnidad.length > 0 && (
            <ul className="space-y-2">
              {trabajosUnidad.map((t) => (
                <TrabajoEditor
                  key={t.id}
                  trabajo={t}
                  unidades={micro.contenido.unidades}
                  onChange={(cambiado) => editarTrabajo(t.id, cambiado)}
                  onQuitar={() => quitarTrabajo(t.id)}
                />
              ))}
            </ul>
          )}
          <div className="mt-1.5">
            {trabajosIndependientes.length < LIMITES.trabajosIndependientes && (
              <BotonMini onClick={() => agregarTrabajo(grupoActual.numero)}>Añadir trabajo independiente</BotonMini>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
