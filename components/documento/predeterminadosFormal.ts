import type { NivelDiseno } from "@/lib/diseno";
import { afirmacionesSinConfirmar } from "@/lib/macro";
import { afirmacionesSinConfirmarMeso } from "@/lib/meso";
import type { IdentidadInstitucional, ProyectoCurricular, TamanoLogoFormal } from "@/lib/proyecto";
import { POR_DEFINIR, referenciasSinConfirmar, totalPorcentaje } from "@/lib/schema";

const CLAVE_PREDETERMINADOS_IDENTIDAD = "designconia.formal.predeterminados.v1";

export function guardarIdentidadPredeterminada(identidad: IdentidadInstitucional): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(CLAVE_PREDETERMINADOS_IDENTIDAD, JSON.stringify(identidad));
    return true;
  } catch {
    return false;
  }
}

export function leerIdentidadPredeterminada(): Partial<IdentidadInstitucional> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CLAVE_PREDETERMINADOS_IDENTIDAD);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const o = parsed as Record<string, unknown>;
    return {
      ...(typeof o.institucion === "string" ? { institucion: o.institucion } : {}),
      ...(typeof o.facultad === "string" ? { facultad: o.facultad } : {}),
      ...(typeof o.departamento === "string" ? { departamento: o.departamento } : {}),
      ...(o.tamanoLogo === "pequeno" ||
      o.tamanoLogo === "mediano" ||
      o.tamanoLogo === "grande" ||
      o.tamanoLogo === "destacado"
        ? { tamanoLogo: o.tamanoLogo as TamanoLogoFormal }
        : {})
    };
  } catch {
    return null;
  }
}

function contarPorDefinir(valor: unknown): number {
  let cuenta = 0;
  const visitar = (v: unknown) => {
    if (typeof v === "string") {
      if (v.includes(POR_DEFINIR)) cuenta += 1;
      return;
    }
    if (Array.isArray(v)) {
      for (const item of v) visitar(item);
      return;
    }
    if (v && typeof v === "object") {
      for (const item of Object.values(v)) visitar(item);
    }
  };
  visitar(valor);
  return cuenta;
}

function emisorMarcoResuelto(
  proyecto: ProyectoCurricular,
  nivel: NivelDiseno,
  documentoId: string
): string {
  if (nivel === "macro") {
    return proyecto.marcos.find((m) => m.id === documentoId)?.emisor?.trim() ?? "";
  }
  const programaId =
    nivel === "meso"
      ? documentoId
      : (proyecto.asignaturas.find((a) => a.id === documentoId)?.programaId ?? null);
  if (!programaId) return "";
  const vinculo = proyecto.vinculosProgramaMarco.find(
    (v) => v.programaId === programaId && v.principal && v.estado === "activo"
  );
  if (!vinculo) return "";
  return proyecto.marcos.find((m) => m.id === vinculo.marcoId)?.emisor?.trim() ?? "";
}

/** Lista de chequeo informativa antes de exportar un documento oficial. */
export function advertenciasPreExportacion(
  proyecto: ProyectoCurricular,
  nivel: NivelDiseno,
  documentoId: string,
  identidad: IdentidadInstitucional
): string[] {
  const avisos: string[] = [];
  if (!identidad.institucion.trim() && !emisorMarcoResuelto(proyecto, nivel, documentoId)) {
    avisos.push("Falta indicar el nombre oficial de la institución.");
  }
  if (nivel === "macro") {
    const doc = proyecto.marcos.find((m) => m.id === documentoId);
    if (doc) {
      const porDef = contarPorDefinir(doc);
      if (porDef > 0) avisos.push(`${porDef} campo${porDef === 1 ? "" : "s"} todavía dice «${POR_DEFINIR}».`);
      const sinConf = afirmacionesSinConfirmar(doc);
      if (sinConf > 0) avisos.push(`${sinConf} ${sinConf === 1 ? "afirmación sigue" : "afirmaciones siguen"} sin confirmar.`);
    }
  } else if (nivel === "meso") {
    const doc = proyecto.programas.find((p) => p.id === documentoId);
    if (doc) {
      const porDef = contarPorDefinir(doc);
      if (porDef > 0) avisos.push(`${porDef} campo${porDef === 1 ? "" : "s"} todavía dice «${POR_DEFINIR}».`);
      const sinConf = afirmacionesSinConfirmarMeso(doc);
      if (sinConf > 0) avisos.push(`${sinConf} ${sinConf === 1 ? "afirmación sigue" : "afirmaciones siguen"} sin confirmar.`);
    }
  } else {
    const doc = proyecto.asignaturas.find((a) => a.id === documentoId);
    if (doc) {
      const m = doc.microcurriculo;
      const porDef = contarPorDefinir(m);
      if (porDef > 0) avisos.push(`${porDef} campo${porDef === 1 ? "" : "s"} todavía dice «${POR_DEFINIR}».`);
      const refs = referenciasSinConfirmar(m);
      if (refs > 0) avisos.push(`${refs} referencia${refs === 1 ? "" : "s"} bibliográfica${refs === 1 ? "" : "s"} sigue${refs === 1 ? "" : "n"} como sugerencia.`);
      const totalEval = totalPorcentaje(m.evaluacion.cortes);
      if (m.evaluacion.cortes.length > 0 && totalEval !== 100) {
        avisos.push(`La evaluación suma ${totalEval}% en lugar de 100%.`);
      }
    }
  }
  return avisos;
}
