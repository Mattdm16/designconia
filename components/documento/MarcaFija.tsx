"use client";

import { BotonMini } from "@/components/ficha/Campos";
import type { BrandKit, TipoActivo } from "@/lib/diseno";

export type TipoMarca = Extract<TipoActivo, "logo" | "logo_secundario" | "membrete">;

export function MarcaFija({
  titulo,
  ayuda,
  activo,
  tipo,
  inputRef,
  subiendo,
  onArchivo,
  onQuitar
}: {
  titulo: string;
  ayuda: string;
  activo: BrandKit["activos"][number] | null;
  tipo: TipoMarca;
  inputRef: { current: HTMLInputElement | null };
  subiendo: boolean;
  onArchivo: (archivo: File) => void;
  onQuitar: () => void;
}) {
  return (
    <div className="rounded-xl border border-black/10 bg-white px-2.5 py-2">
      <h3 className="text-[11px] font-semibold">{titulo}</h3>
      <p className="text-[10px] text-black/50">{ayuda}</p>
      {activo ? (
        <div className="mt-1.5 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activo.dataUrl} alt="" className="h-8 w-8 shrink-0 rounded bg-black/[0.03] object-contain" />
          <span className="min-w-0 flex-1 truncate text-[11px]">{activo.nombre}</span>
          <BotonMini icono="subir" onClick={() => inputRef.current?.click()} disabled={subiendo}>
            {subiendo ? "Cargando…" : "Cambiar"}
          </BotonMini>
          <BotonMini icono="papelera" onClick={onQuitar} disabled={subiendo}>
            Quitar
          </BotonMini>
        </div>
      ) : (
        <div className="mt-1.5">
          <BotonMini icono="subir" onClick={() => inputRef.current?.click()} disabled={subiendo}>
            {subiendo ? "Cargando…" : `Cargar ${tipo === "logo_secundario" ? "logo secundario" : tipo}`}
          </BotonMini>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onArchivo(file);
        }}
      />
    </div>
  );
}
