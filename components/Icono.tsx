import type { SVGProps } from "react";

/**
 * Sistema de iconos: SVG dibujado a mano, un solo trazo de 1.7 y remates
 * redondeados, como el resto del mundo visual. Nada de emoji ni de glifos
 * de fuente haciéndose pasar por iconos.
 */

const RUTAS = {
  mas: "M12 5v14 M5 12h14",
  buscar: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M21 21l-4.3-4.3",
  enviar: "M5 12l14-6-4 14-3.5-5.5L5 12z M11.5 14.5L20 6",
  detener: "M8 8h8v8H8z",
  check: "M4 12.5l5 5L20 6.5",
  copiar: "M9 9h11v11H9z M5 15V4h11",
  descargar: "M12 4v11 M7 11l5 5 5-5 M4 20h16",
  papelera: "M4 7h16 M9 7V5h6v2 M6 7l1 13h10l1-13 M10 11v6 M14 11v6",
  chispa: "M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z",
  alerta: "M12 8v5 M12 16.5h.01 M10.3 3.9L2.5 17.4A2 2 0 0 0 4.2 20.4h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  carpeta: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  documento: "M6 3h8l4 4v14H6z M14 3v4h4 M9 12h6 M9 16h6",
  libro: "M4 5a2 2 0 0 1 2-2h11v18H6a2 2 0 0 1-2-2z M17 3h1v18 M8 8h6 M8 12h6",
  ajustar: "M4 7h10 M18 7h2 M4 17h4 M12 17h8 M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0",
  chevron: "M9 6l6 6-6 6",
  flecha: "M5 12h14 M13 6l6 6-6 6",
  panel: "M4 5h16v14H4z M11 5v14",
  deshacer: "M4 9h11a5 5 0 0 1 0 10H8 M4 9l4-4 M4 9l4 4",
  reintentar: "M20 11a8 8 0 1 0 2 5.3 M20 4v7h-7",
  cerrar: "M6 6l12 12 M18 6L6 18",
  subir: "M12 15V4 M7 9l5-5 5 5 M4 20h16",
  adjuntar: "M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3L15 7.5",
  desvincular: "M9.5 14.5a3.5 3.5 0 0 1 0-5l2-2a3.5 3.5 0 0 1 5 5l-1 1 M14.5 9.5a3.5 3.5 0 0 1 0 5l-2 2a3.5 3.5 0 0 1-5-5l1-1 M4 4l16 16",
  mapa: "M4 6h5v4H4z M15 4h5v4h-5z M15 16h5v4h-5z M9 8h3V6h3 M12 8v10h3",
  flechaArriba: "M12 18V6 M7 11l5-5 5 5",
  flechaAbajo: "M12 6v12 M7 13l5 5 5-5",
  exito: "M12 21a9 9 0 1 0 0-18a9 9 0 1 0 0 18 M8.5 12.5l2.5 2.5 4.8-5.2",
  abrir: "M14 5h5v5 M10 14L19 5 M19 14v5H5V5h5",
  sol: "M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M19.1 4.9l-1.4 1.4 M6.3 17.7l-1.4 1.4",
  luna: "M20 13.5A8 8 0 1 1 10.5 4a6.5 6.5 0 0 0 9.5 9.5z",
  llave: "M7.5 14a3.5 3.5 0 1 0 0-7a3.5 3.5 0 1 0 0 7 M11 10.5H21 M17 10.5v3 M20 10.5v2",
  ojo: "M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
  ojoCerrado: "M4 4l16 16 M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17.5 17.5 0 0 1-3.2 3.6 M6.2 8.4A16.4 16.4 0 0 0 2 12s3.5 6.5 10 6.5c1.5 0 2.9-.3 4.1-.8",
  nube: "M7 18a4 4 0 1 1 .6-7.97A5.5 5.5 0 0 1 18.3 11.5H18a3 3 0 0 1 0 6H7z"
} as const;

export type NombreIcono = keyof typeof RUTAS;

type Props = SVGProps<SVGSVGElement> & {
  nombre: NombreIcono;
  /** Clases de tamaño; por defecto 16px. */
  className?: string;
};

export function Icono({ nombre, className = "h-4 w-4", ...resto }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...resto}
    >
      <path d={RUTAS[nombre]} />
    </svg>
  );
}
