"use client";

import { Icono } from "@/components/Icono";

export type EntradaIndice<T extends string> = {
  id: T;
  etiqueta: string;
  completa: boolean;
  enFoco: boolean;
  abierta?: boolean;
};

/**
 * Índice de secciones: fila de chips con el estado de cada parte del
 * documento. Un toque abre esa sección y la lleva a la vista; permite además
 * expandir o contraer todas las secciones para comparar con comodidad.
 */
export function IndiceSecciones<T extends string>({
  titulo,
  entradas,
  onElegir,
  todasAbiertas,
  onAlternarTodas
}: {
  titulo: string;
  entradas: EntradaIndice<T>[];
  onElegir: (id: T) => void;
  todasAbiertas?: boolean;
  onAlternarTodas?: () => void;
}) {
  return (
    <nav aria-label={titulo} className="flex flex-wrap items-center gap-1.5">
      {entradas.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => onElegir(e.id)}
          aria-current={e.enFoco ? "true" : undefined}
          title={e.completa ? `${e.etiqueta} (completa)` : e.etiqueta}
          className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
            e.enFoco
              ? "border-pebble/60 bg-white text-black ring-1 ring-pebble/30"
              : e.abierta
                ? "border-black/25 bg-white text-black"
                : "border-black/10 bg-crema/80 text-black/70 hover:border-black/25 hover:text-black"
          }`}
        >
          <span
            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
              e.completa ? "border-rainfall bg-rainfall text-papel" : "border-black/25 text-transparent"
            }`}
            aria-hidden="true"
          >
            <Icono nombre="check" className="h-2 w-2" />
          </span>
          <span className="truncate">{e.etiqueta}</span>
        </button>
      ))}
      {onAlternarTodas && (
        <button
          type="button"
          onClick={onAlternarTodas}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-black/10 bg-crema/80 px-2.5 py-1 text-[12px] font-medium text-black/70 hover:border-black/25 hover:text-black"
        >
          {todasAbiertas ? "Contraer todo" : "Abrir todas"}
        </button>
      )}
    </nav>
  );
}
