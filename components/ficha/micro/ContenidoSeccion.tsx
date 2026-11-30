"use client";

import { Icono } from "@/components/Icono";
import { Area, BotonMini, Campo, ListaTextos, Rotulo } from "@/components/ficha/Campos";
import { LIMITES, crearResultado, type Microcurriculo, type Unidad } from "@/lib/schema";

export function JustificacionSeccion({
  valor,
  onChange
}: {
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Area
        valor={valor}
        onChange={onChange}
        label="Justificación de la asignatura"
        placeholder="El propósito de la asignatura y por qué importa para el perfil de egreso."
        rows={4}
        className="text-[13px] leading-relaxed"
      />
      <p className="mt-1 px-2 text-[11px] text-black/40">
        El asistente la redacta a partir de lo que le cuentes; puedes sobrescribirla aquí.
      </p>
    </div>
  );
}

export function ObjetivosSeccion({
  objetivos,
  onChange
}: {
  objetivos: Microcurriculo["objetivos"];
  onChange: (v: Microcurriculo["objetivos"]) => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ListaTextos
        etiqueta="Generales"
        items={objetivos.generales}
        onChange={(generales) => onChange({ ...objetivos, generales })}
        max={LIMITES.objetivos}
        placeholder="La meta o aprendizaje principal del curso"
      />
      <ListaTextos
        etiqueta="Específicas"
        items={objetivos.especificas}
        onChange={(especificas) => onChange({ ...objetivos, especificas })}
        max={LIMITES.objetivos}
        placeholder="Destreza, actitud o conocimiento puntual"
      />
    </div>
  );
}

function TemaEditor({
  tema,
  indice,
  onChange,
  onQuitar
}: {
  tema: Microcurriculo["contenido"]["unidades"][number]["temas"][number];
  indice: number;
  onChange: (t: Microcurriculo["contenido"]["unidades"][number]["temas"][number]) => void;
  onQuitar: () => void;
}) {
  return (
    <li className="rounded-xl border border-black/[0.07] bg-white p-2.5">
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-black/60">T{String(indice + 1).padStart(2, "0")}</span>
        <Campo
          valor={tema.nombre}
          onChange={(nombre) => onChange({ ...tema, nombre })}
          label={`Tema ${indice + 1}`}
          placeholder="Nombre del tema"
          className="text-[13px] font-medium"
        />
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar tema ${indice + 1}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-1.5 pl-2">
        <ListaTextos
          etiqueta="Subtemas"
          items={tema.subtemas}
          onChange={(subtemas) => onChange({ ...tema, subtemas })}
          max={LIMITES.subtemasPorTema}
          placeholder="Subtema"
        />
      </div>
    </li>
  );
}

function UnidadEditor({
  unidad,
  onChange,
  onQuitar,
  vinculosRa
}: {
  unidad: Unidad;
  onChange: (u: Unidad) => void;
  onQuitar: () => void;
  /** Resultado(s) del programa que responde cada RA (por id de RA). */
  vinculosRa?: Record<string, string[]>;
}) {
  return (
    <li className="rounded-xl border border-black/[0.07] bg-arena/40 p-3">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sow font-mono text-[10px] font-semibold text-papel">
          {unidad.numero}
        </span>
        <Campo
          valor={unidad.titulo}
          onChange={(titulo) => onChange({ ...unidad, titulo })}
          label={`Título de la unidad ${unidad.numero}`}
          placeholder="Título de la unidad"
          className="font-display text-[13px] font-semibold"
        />
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar unidad ${unidad.numero}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
        >
          <Icono nombre="papelera" className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2">
        <Rotulo>Resultados de aprendizaje</Rotulo>
        <ul className="mt-1 space-y-1">
          {unidad.resultadosAprendizaje.map((ra, i) => (
            <li key={ra.id || i}>
              <div className="flex items-start gap-1">
                <input
                  value={ra.texto}
                  onChange={(e) =>
                    onChange({
                      ...unidad,
                      resultadosAprendizaje: unidad.resultadosAprendizaje.map((x, j) =>
                        j === i ? { ...x, texto: e.target.value } : x
                      )
                    })
                  }
                  aria-label={`Resultado de aprendizaje ${i + 1} de la unidad ${unidad.numero}`}
                  placeholder="Qué podrá hacer el estudiante (diseña, evalúa, distingue…)"
                  className="min-w-0 flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-[13px] placeholder:text-black/50 hover:border-black/25 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...unidad,
                      resultadosAprendizaje: unidad.resultadosAprendizaje.filter((_, j) => j !== i)
                    })
                  }
                  aria-label={`Quitar resultado de aprendizaje ${i + 1} de la unidad ${unidad.numero}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
                >
                  <Icono nombre="papelera" className="h-3.5 w-3.5" />
                </button>
              </div>
              {vinculosRa?.[ra.id]?.length ? (
                <p className="truncate pl-1 text-[10.5px] text-rainfall" title={vinculosRa[ra.id].join(" · ")}>
                  ↳ Responde a: {vinculosRa[ra.id].join(" · ")}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() =>
            onChange({ ...unidad, resultadosAprendizaje: [...unidad.resultadosAprendizaje, crearResultado("")] })
          }
          disabled={unidad.resultadosAprendizaje.length >= LIMITES.resultadosPorUnidad}
          className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-black/45 hover:text-black disabled:opacity-35"
        >
          <Icono nombre="mas" className="h-3 w-3" /> Añadir
        </button>
      </div>

      <ul className="mt-2 space-y-1.5">
        {unidad.temas.map((t, i) => (
          <TemaEditor
            key={i}
            tema={t}
            indice={i}
            onChange={(nuevo) => onChange({ ...unidad, temas: unidad.temas.map((x, j) => (j === i ? nuevo : x)) })}
            onQuitar={() => onChange({ ...unidad, temas: unidad.temas.filter((_, j) => j !== i) })}
          />
        ))}
      </ul>

      <BotonMini
        onClick={() => onChange({ ...unidad, temas: [...unidad.temas, { nombre: "", subtemas: [] }] })}
        disabled={unidad.temas.length >= LIMITES.temasPorUnidad}
      >
        Añadir tema
      </BotonMini>
    </li>
  );
}

export function ContenidoSeccion({
  contenido,
  onChange,
  vinculosRa
}: {
  contenido: Microcurriculo["contenido"];
  onChange: (v: Microcurriculo["contenido"]) => void;
  /** Resultado(s) del programa que responde cada RA (por id de RA). */
  vinculosRa?: Record<string, string[]>;
}) {
  const vacia = (numero: number): Unidad => ({
    numero,
    titulo: "",
    resultadosAprendizaje: [],
    temas: []
  });

  return (
    <div>
      {contenido.unidades.length === 0 && (
        <p className="rounded-xl border border-dashed border-black/15 px-3 py-4 text-center text-[12px] text-black/45">
          Sin unidades todavía. Pídelas al asistente o crea la primera.
        </p>
      )}

      <ul className="space-y-2">
        {contenido.unidades.map((u, i) => (
          <UnidadEditor
            key={i}
            unidad={u}
            vinculosRa={vinculosRa}
            onChange={(nueva) => onChange({ unidades: contenido.unidades.map((x, j) => (j === i ? nueva : x)) })}
            onQuitar={() =>
              onChange({
                unidades: contenido.unidades
                  .filter((_, j) => j !== i)
                  .map((x, k) => ({ ...x, numero: k + 1 }))
              })
            }
          />
        ))}
      </ul>

      <div className="mt-2">
        <BotonMini
          onClick={() => onChange({ unidades: [...contenido.unidades, vacia(contenido.unidades.length + 1)] })}
          disabled={contenido.unidades.length >= LIMITES.unidades}
        >
          Añadir unidad
        </BotonMini>
      </div>
    </div>
  );
}
