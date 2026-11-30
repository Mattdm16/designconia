"use client";

import { AcordeonSeccion } from "@/components/ficha/AcordeonSeccion";
import { DESCRIPCION_SECCION, ETIQUETA_SECCION, type SeccionId } from "@/lib/schema";

/**
 * Contenedor de una sección del microcurrículo. Es controlado: la ficha
 * decide qué sección está abierta (acordeón exclusivo) y la abre sola cuando
 * el asistente la está trabajando.
 */
export function Seccion({
  id,
  completa,
  activa,
  resumen,
  extra,
  abierta,
  onAlternar,
  children
}: {
  id: SeccionId;
  completa: boolean;
  activa: boolean;
  resumen: string;
  /** Contenido a la derecha de la cabecera (p. ej. la suma de porcentajes). */
  extra?: React.ReactNode;
  /** true si esta sección es la abierta del acordeón. */
  abierta: boolean;
  /** Abre esta sección (o la cierra si ya era la abierta). */
  onAlternar: () => void;
  children: React.ReactNode;
}) {
  return (
    <AcordeonSeccion
      domId={`seccion-${id}`}
      titulo={ETIQUETA_SECCION[id]}
      descripcion={DESCRIPCION_SECCION[id]}
      completa={completa}
      activa={activa}
      resumen={resumen}
      extra={extra}
      abierta={abierta}
      onAlternar={onAlternar}
    >
      {children}
    </AcordeonSeccion>
  );
}
