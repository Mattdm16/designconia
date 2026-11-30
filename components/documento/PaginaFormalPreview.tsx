"use client";

import type { BrandKit } from "@/lib/diseno";
import type { maquetarDocumentoFormal } from "@/lib/documentoFinal";

export type ZoomPreview = "ajustar" | 0.75 | 1;

export function PaginaFormalPreview({
  pagina,
  numero,
  total,
  activos,
  escala
}: {
  pagina: ReturnType<typeof maquetarDocumentoFormal>[number];
  numero: number;
  total: number;
  activos: BrandKit["activos"];
  escala: number;
}) {
  const activosPorId = new Map(activos.map((activo) => [activo.id, activo] as const));
  // 1 pt = 96/72 px ≈ 1.3333 px; reservamos caja con dimensiones escaladas para evitar scroll fantasma.
  const anchoPx = pagina.ancho * (96 / 72);
  const altoPx = pagina.alto * (96 / 72);

  return (
    <div
      className="shrink-0"
      style={{
        width: `${Math.round(anchoPx * escala)}px`,
        height: `${Math.round(altoPx * escala)}px`
      }}
    >
      <article
        className="relative origin-top-left overflow-hidden shadow-tarjeta"
        style={{
          width: `${pagina.ancho}pt`,
          height: `${pagina.alto}pt`,
          transform: `scale(${escala})`,
          backgroundColor: "#FFFFFF",
          color: "#111111"
        }}
        aria-label={`Página ${numero} de ${total}`}
        role="document"
      >
        {pagina.elementos.map((elemento, index) => {
          if (elemento.tipo === "rectangulo") {
            return (
              <div
                key={index}
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: `${elemento.x}pt`,
                  top: `${elemento.y}pt`,
                  width: `${elemento.ancho}pt`,
                  height: `${elemento.alto}pt`,
                  boxSizing: "border-box",
                  backgroundColor: elemento.relleno ?? "transparent",
                  border: elemento.borde ? `${elemento.grosorBorde}pt solid ${elemento.borde}` : "none"
                }}
              />
            );
          }
          if (elemento.tipo === "imagen") {
            const activo = activosPorId.get(elemento.activoId);
            if (!activo) return null;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={index}
                src={activo.dataUrl}
                alt=""
                style={{
                  position: "absolute",
                  left: `${elemento.x}pt`,
                  top: `${elemento.y}pt`,
                  width: `${elemento.ancho}pt`,
                  height: `${elemento.alto}pt`,
                  objectFit: "contain"
                }}
              />
            );
          }
          return (
            <div
              key={index}
              style={{
                position: "absolute",
                left: `${elemento.x}pt`,
                top: `${elemento.y}pt`,
                width: `${elemento.ancho}pt`,
                height: `${elemento.alto}pt`,
                display: "flex",
                alignItems: "center",
                justifyContent:
                  elemento.alineacion === "center"
                    ? "center"
                    : elemento.alineacion === "right"
                      ? "flex-end"
                      : "flex-start",
                overflow: "hidden",
                whiteSpace: "nowrap",
                fontFamily: "Arial, Helvetica, sans-serif",
                fontSize: `${elemento.tamano}pt`,
                fontWeight: elemento.negrita ? 700 : 400,
                fontStyle: elemento.cursiva ? "italic" : "normal",
                color: elemento.color,
                lineHeight: `${elemento.alto}pt`
              }}
            >
              {elemento.texto}
            </div>
          );
        })}
      </article>
    </div>
  );
}
