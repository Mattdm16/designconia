"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Icono, type NombreIcono } from "@/components/Icono";

/**
 * Campos editables de la ficha. Todos comparten la misma piel: sin bordes
 * hasta el foco, fondo blanco al escribir, y el texto que escribe la IA se
 * puede sobrescribir en el mismo sitio.
 */

const BASE =
  "w-full min-w-0 rounded-lg border border-black/10 bg-white/70 px-2.5 py-1.5 text-sm leading-snug transition-colors placeholder:text-black/50 hover:border-black/25 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none";

export function Campo({
  valor,
  onChange,
  label,
  placeholder,
  className = ""
}: {
  valor: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <input
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      placeholder={placeholder}
      className={`${BASE} ${className}`}
    />
  );
}

export function Area({
  valor,
  onChange,
  label,
  placeholder,
  rows = 3,
  className = ""
}: {
  valor: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  rows?: number;
  className?: string;
}) {
  return (
    <textarea
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      placeholder={placeholder}
      rows={rows}
      className={`${BASE} resize-y ${className}`}
    />
  );
}

export function Numero({
  valor,
  onChange,
  label,
  min = 0,
  max = 200,
  paso,
  className = ""
}: {
  valor: number;
  onChange: (v: number) => void;
  label: string;
  min?: number;
  max?: number;
  paso?: number;
  className?: string;
}) {
  const seguro = Number.isFinite(valor) ? valor : 0;
  const [texto, setTexto] = useState(String(seguro));
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (!editando) setTexto(String(seguro));
  }, [seguro, editando]);

  const acotar = (raw: string) => {
    const parsed = Number(raw);
    if (!raw.trim() || !Number.isFinite(parsed)) return min;
    return Math.max(min, Math.min(max, parsed));
  };

  return (
    <input
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={paso}
      value={editando ? texto : String(seguro)}
      onFocus={() => {
        setEditando(true);
        setTexto(String(seguro));
      }}
      onChange={(e) => {
        const next = e.target.value;
        setTexto(next);
        if (!next.trim()) return;
        const n = Number(next);
        if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
      }}
      onBlur={() => {
        const final = acotar(texto);
        setEditando(false);
        setTexto(String(final));
        if (final !== seguro) onChange(final);
      }}
      aria-label={label}
      className={`${BASE} text-right font-mono text-[13px] tabular-nums ${className}`}
    />
  );
}

/** Etiqueta pequeña en mayúsculas, para no repetir el estilo en cada sección. */
export function Rotulo({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-wider text-black/65">{children}</p>;
}

/**
 * Lista de textos editables con alta y baja. Se usa en objetivos, resultados
 * de aprendizaje, prerrequisitos y recursos.
 */
export function ListaTextos({
  etiqueta,
  items,
  onChange,
  max,
  placeholder = "Escribe una línea",
  ancho = false
}: {
  etiqueta: string;
  items: string[];
  onChange: (v: string[]) => void;
  max: number;
  placeholder?: string;
  /** true = los campos ocupan todo el ancho; false = fila compacta */
  ancho?: boolean;
}) {
  return (
    <div className={ancho ? "" : "min-w-0"}>
      <Rotulo>{etiqueta}</Rotulo>
      <ul className="mt-1 space-y-1">
        {items.map((v, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <input
              value={v}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              aria-label={`${etiqueta} ${i + 1}`}
              placeholder={placeholder}
              className={`${BASE} text-sm`}
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              aria-label={`Quitar ${etiqueta} ${i + 1}`}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/55 hover:bg-black/[0.05] hover:text-terracotta"
            >
              <Icono nombre="papelera" className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => onChange([...items, ""])}
        disabled={items.length >= max}
        className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-black/70 hover:bg-black/[0.04] hover:text-black disabled:opacity-45"
      >
        <Icono nombre="mas" className="h-3.5 w-3.5" /> Añadir
      </button>
    </div>
  );
}

/** Botón pill pequeño, para acciones dentro de una sección. */
export function BotonMini({
  onClick,
  children,
  icono = "mas",
  tono = "fantasma",
  disabled
}: {
  onClick: () => void;
  children: React.ReactNode;
  icono?: NombreIcono;
  tono?: "fantasma" | "acento" | "sow";
  disabled?: boolean;
}) {
  const piel =
    tono === "acento"
      ? "bg-terracotta text-papel hover:bg-redwood"
      : tono === "sow"
        ? "bg-sow text-papel hover:opacity-90"
        : "border border-black/10 bg-white text-black/70 hover:border-black/25 hover:text-black";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium disabled:opacity-45 ${piel}`}
    >
      <Icono nombre={icono} className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

/** Campo rápido inline para agregar un chip o recurso con Enter o blur no vacío. */
export function ChipInput({
  onAgregar,
  placeholder,
  ariaLabel,
  listId,
  className = "w-32 rounded-full border border-dashed border-black/25 bg-transparent px-2.5 py-1 text-[12px] placeholder:text-black/55 focus-visible:border-terracotta focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-terracotta/25 focus-visible:outline-none"
}: {
  onAgregar: (valor: string) => void;
  placeholder: string;
  ariaLabel: string;
  listId?: string;
  className?: string;
}) {
  const [texto, setTexto] = useState("");
  const enviar = (e?: FormEvent) => {
    e?.preventDefault();
    const limpio = texto.trim();
    if (!limpio) return;
    onAgregar(limpio);
    setTexto("");
  };
  return (
    <form onSubmit={enviar} className="inline-flex">
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        list={listId}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            enviar();
          }
        }}
        className={className}
      />
    </form>
  );
}
