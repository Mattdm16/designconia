/**
 * DesignConia — análisis de secciones, carga horaria, herramientas y validación del microcurrículo.
 */

import { textoReal as textoRealBase } from "../utilidades.ts";
import {
  POR_DEFINIR,
  SECCIONES,
  TOLERANCIA_CARGA_MINUTOS,
  type Corte,
  type Horas,
  type Microcurriculo,
  type SeccionId,
  type Sesion,
  type TrabajoIndependiente
} from "./tipos.ts";

const MINIMO_JUSTIFICACION = 30;
const textoReal = (v: string) => textoRealBase(v, POR_DEFINIR);

function sumaHoras(h: Horas): number {
  return h.teoricas + h.practicas + h.independientes;
}

export function microcurriculoVacio(m: Microcurriculo): boolean {
  return (
    !textoReal(m.ident.asignatura) &&
    !textoReal(m.justificacion) &&
    m.objetivos.generales.length === 0 &&
    m.objetivos.especificas.length === 0 &&
    m.contenido.unidades.length === 0 &&
    m.secuencia.sesiones.length === 0 &&
    m.secuencia.trabajosIndependientes.length === 0 &&
    m.metodologia.estrategias.length === 0 &&
    m.evaluacion.cortes.length === 0 &&
    m.bibliografia.obligatorias.length === 0 &&
    m.bibliografia.complementarias.length === 0 &&
    m.bibliografia.recursos.length === 0
  );
}

export function seccionCompleta(m: Microcurriculo, s: SeccionId): boolean {
  switch (s) {
    case "ident":
      return (
        textoReal(m.ident.asignatura) &&
        textoReal(m.ident.codigo) &&
        textoReal(m.ident.programa) &&
        m.ident.creditos > 0 &&
        sumaHoras(m.ident.horas) > 0 &&
        textoReal(m.ident.semestre) &&
        m.ident.prerrequisitos.length > 0
      );
    case "justificacion":
      return m.justificacion.trim().length >= MINIMO_JUSTIFICACION && textoReal(m.justificacion);
    case "objetivos":
      return m.objetivos.generales.length > 0 && m.objetivos.especificas.length > 0;
    case "contenido":
      return (
        m.contenido.unidades.length > 0 &&
        m.contenido.unidades.every(
          (u) => textoReal(u.titulo) && u.temas.length > 0 && (u.resultadosAprendizaje ?? []).length > 0
        )
      );
    case "secuencia":
      return (
        m.secuencia.sesiones.length > 0 &&
        m.contenido.unidades.every(
          (u) => u.temas.length === 0 || m.secuencia.sesiones.some((s) => s.unidad === u.numero)
        )
      );
    case "metodologia":
      return m.metodologia.estrategias.length > 0;
    case "evaluacion":
      return (
        m.evaluacion.cortes.length > 0 &&
        totalPorcentaje(m.evaluacion.cortes) === 100 &&
        m.evaluacion.cortes.every((c) =>
          c.actividades.every(
            (a) =>
              !a.nombre.trim() ||
              (a.instrumento.trim().length > 0 && (a.mideIds ?? []).length > 0)
          )
        ) &&
        herramientasNoDeclaradas(m).length === 0
      );
    case "bibliografia":
      return (
        m.bibliografia.obligatorias.length > 0 &&
        recursosSinUso(m).length === 0 &&
        herramientasNoDeclaradas(m).length === 0
      );
  }
}

export function unidadesSinResultados(m: Microcurriculo): number {
  return m.contenido.unidades.filter((u) => (u.resultadosAprendizaje ?? []).length === 0).length;
}

export function unidadesSinSesiones(m: Microcurriculo): number {
  return m.contenido.unidades.filter(
    (u) => u.temas.length > 0 && !m.secuencia.sesiones.some((s) => s.unidad === u.numero)
  ).length;
}

export function actividadesSinInstrumento(m: Microcurriculo): number {
  return m.evaluacion.cortes.reduce(
    (a, c) => a + c.actividades.filter((x) => x.nombre.trim() && !x.instrumento.trim()).length,
    0
  );
}

export type RaTrazable = {
  id: string;
  texto: string;
  unidad: number;
};

export function rasDelMicro(m: Microcurriculo): RaTrazable[] {
  return m.contenido.unidades.flatMap((u) =>
    (u.resultadosAprendizaje ?? []).map((ra) => ({ id: ra.id, texto: ra.texto, unidad: u.numero }))
  );
}

export function raPorId(m: Microcurriculo, id: string): RaTrazable | null {
  for (const u of m.contenido.unidades) {
    const ra = (u.resultadosAprendizaje ?? []).find((r) => r.id === id);
    if (ra) return { id: ra.id, texto: ra.texto, unidad: u.numero };
  }
  return null;
}

export function textoRa(m: Microcurriculo, id: string): string | null {
  return raPorId(m, id)?.texto ?? null;
}

export function actividadesDelMicro(
  m: Microcurriculo
): { id: string; nombre: string; corte: string; mideIds: string[]; instrumento: string }[] {
  return m.evaluacion.cortes.flatMap((c) =>
    c.actividades.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      corte: c.nombre,
      mideIds: [...(a.mideIds ?? [])],
      instrumento: a.instrumento
    }))
  );
}

export function actividadesSinVinculo(m: Microcurriculo): number {
  return m.evaluacion.cortes.reduce(
    (a, c) => a + c.actividades.filter((x) => x.nombre.trim() && (x.mideIds ?? []).length === 0).length,
    0
  );
}

export function rasSinMedir(m: Microcurriculo): number {
  const medidos = new Set(m.evaluacion.cortes.flatMap((c) => c.actividades.flatMap((a) => a.mideIds ?? [])));
  return rasDelMicro(m).filter((ra) => !medidos.has(ra.id)).length;
}

export function horasPorTipo(sesiones: Sesion[], trabajos: TrabajoIndependiente[] = []): Horas {
  const mins = minutosPorTipo(sesiones, trabajos);
  const redondear = (min: number) => Math.round((min / 60) * 10) / 10;
  return {
    teoricas: redondear(mins.teoricas),
    practicas: redondear(mins.practicas),
    independientes: redondear(mins.independientes)
  };
}

export function horasTotales(sesiones: Sesion[]): number {
  return Math.round(sesiones.reduce((a, s) => a + s.duracionMin / 60, 0) * 10) / 10;
}

export function sesionesDeUnidad(m: Microcurriculo, unidad: number): Sesion[] {
  return m.secuencia.sesiones.filter((s) => s.unidad === unidad);
}

export type GrupoSecuencia = {
  numero: number;
  titulo: string;
  temas: number;
  sesiones: number;
  horas: number;
  existe: boolean;
};

export const GRUPO_SIN_UNIDAD = -1;

export function unidadesDeSecuencia(m: Microcurriculo): GrupoSecuencia[] {
  const porUnidad = new Map<number, Sesion[]>();
  for (const s of m.secuencia.sesiones) {
    const grupo = porUnidad.get(s.unidad) ?? [];
    grupo.push(s);
    porUnidad.set(s.unidad, grupo);
  }

  const grupos: GrupoSecuencia[] = m.contenido.unidades.map((u) => {
    const sesiones = porUnidad.get(u.numero) ?? [];
    return {
      numero: u.numero,
      titulo: u.titulo,
      temas: u.temas.length,
      sesiones: sesiones.length,
      horas: horasTotales(sesiones),
      existe: true
    };
  });

  if (m.contenido.unidades.length === 0) {
    const numeros = Array.from(new Set(m.secuencia.sesiones.map((s) => s.unidad))).sort((a, b) => a - b);
    for (const n of numeros) {
      const sesiones = porUnidad.get(n) ?? [];
      grupos.push({
        numero: n,
        titulo: `Unidad ${n}`,
        temas: 0,
        sesiones: sesiones.length,
        horas: horasTotales(sesiones),
        existe: false
      });
    }
    return grupos;
  }

  const numerosValidos = new Set(m.contenido.unidades.map((u) => u.numero));
  const huerfanas = m.secuencia.sesiones.filter((s) => !numerosValidos.has(s.unidad));
  if (huerfanas.length > 0) {
    grupos.push({
      numero: GRUPO_SIN_UNIDAD,
      titulo: "Sesiones sin unidad",
      temas: 0,
      sesiones: huerfanas.length,
      horas: horasTotales(huerfanas),
      existe: false
    });
  }

  return grupos;
}

export function unidadesConSesiones(m: Microcurriculo): number {
  return m.contenido.unidades.filter((u) => m.secuencia.sesiones.some((s) => s.unidad === u.numero)).length;
}

export function normalizarHerramienta(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokensSignificativos(normalizado: string): string[] {
  return normalizado.split(" ").filter((t) => t.length >= 3);
}

export function mismaHerramienta(a: string, b: string): boolean {
  const na = normalizarHerramienta(a);
  const nb = normalizarHerramienta(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const ta = tokensSignificativos(na);
  const tb = tokensSignificativos(nb);
  if (ta.length === 0 || tb.length === 0) return false;
  const corta = ta.length <= tb.length ? ta : tb;
  const larga = ta.length <= tb.length ? nb : na;
  return corta.every((t) => larga.includes(t));
}

function coincideConAlguna(mencion: string, opciones: string[]): boolean {
  return opciones.some((candidata) => mismaHerramienta(mencion, candidata));
}

export function recursosSinUso(m: Microcurriculo): string[] {
  const usadas = [
    ...m.evaluacion.cortes.flatMap((c) => c.actividades.flatMap((a) => a.herramientas ?? [])),
    ...m.secuencia.sesiones.flatMap((s) =>
      [...s.inicio, ...s.desarrollo, ...s.cierre].flatMap((f) => f.recursos ?? [])
    )
  ];
  return m.bibliografia.recursos.filter((r) => r.trim() && !coincideConAlguna(r, usadas));
}

export function usosDeRecurso(m: Microcurriculo, recurso: string): number {
  const enAct = m.evaluacion.cortes.reduce(
    (a, c) => a + c.actividades.filter((x) => (x.herramientas ?? []).some((h) => mismaHerramienta(h, recurso))).length,
    0
  );
  const enSes = m.secuencia.sesiones.filter((s) =>
    [...s.inicio, ...s.desarrollo, ...s.cierre].some((f) =>
      (f.recursos ?? []).some((r) => mismaHerramienta(r, recurso))
    )
  ).length;
  return enAct + enSes;
}

export function herramientasNoDeclaradas(m: Microcurriculo): string[] {
  const declaradas = m.bibliografia.recursos;
  const usadas = m.evaluacion.cortes.flatMap((c) => c.actividades.flatMap((a) => a.herramientas ?? []));
  const faltantes: string[] = [];
  for (const h of usadas) {
    if (!h.trim()) continue;
    if (!coincideConAlguna(h, declaradas) && !faltantes.some((x) => mismaHerramienta(x, h))) {
      faltantes.push(h);
    }
  }
  return faltantes;
}

export function minutosPorTipo(sesiones: Sesion[], trabajos: TrabajoIndependiente[] = []): Horas {
  const acc: Horas = { teoricas: 0, practicas: 0, independientes: 0 };
  for (const s of sesiones) {
    const min = Number.isFinite(s.duracionMin) ? s.duracionMin : 0;
    if (s.tipo === "practica") acc.practicas += min;
    else if (s.tipo === "independiente") acc.independientes += min;
    else acc.teoricas += min;
  }
  for (const t of trabajos) {
    if (Number.isFinite(t.esfuerzoMin) && t.esfuerzoMin > 0) acc.independientes += t.esfuerzoMin;
  }
  return acc;
}

export function cargaHorariaCuadra(m: Microcurriculo, toleranciaMin = TOLERANCIA_CARGA_MINUTOS): boolean {
  return resumenCargaHoraria(m, toleranciaMin).cuadra;
}

export type DiferenciaCarga = {
  teoricas: number;
  practicas: number;
  independientes: number;
};

export function resumenCargaHoraria(
  m: Microcurriculo,
  toleranciaMin = TOLERANCIA_CARGA_MINUTOS
): {
  mapeadosMin: Horas;
  declaradosMin: Horas;
  deltaMin: DiferenciaCarga;
  hayDeclarada: boolean;
  cuadra: boolean;
} {
  const mapeadosMin = minutosPorTipo(m.secuencia.sesiones, m.secuencia.trabajosIndependientes ?? []);
  const declaradosMin: Horas = {
    teoricas: m.ident.horas.teoricas * 60,
    practicas: m.ident.horas.practicas * 60,
    independientes: m.ident.horas.independientes * 60
  };
  const deltaMin: DiferenciaCarga = {
    teoricas: mapeadosMin.teoricas - declaradosMin.teoricas,
    practicas: mapeadosMin.practicas - declaradosMin.practicas,
    independientes: mapeadosMin.independientes - declaradosMin.independientes
  };
  const hayPlanificado =
    m.secuencia.sesiones.length > 0 || (m.secuencia.trabajosIndependientes ?? []).length > 0;
  const hayDeclarada = sumaHoras(m.ident.horas) > 0;
  const cuadra =
    !hayPlanificado ||
    !hayDeclarada ||
    (Math.abs(deltaMin.teoricas) <= toleranciaMin &&
      Math.abs(deltaMin.practicas) <= toleranciaMin &&
      Math.abs(deltaMin.independientes) <= toleranciaMin);
  return { mapeadosMin, declaradosMin, deltaMin, hayDeclarada, cuadra };
}

export function seccionesCompletas(m: Microcurriculo): number {
  return SECCIONES.filter((s) => seccionCompleta(m, s)).length;
}

export function primeraIncompleta(m: Microcurriculo): SeccionId | null {
  return SECCIONES.find((s) => !seccionCompleta(m, s)) ?? null;
}

export function referenciasSinConfirmar(m: Microcurriculo): number {
  return [...m.bibliografia.obligatorias, ...m.bibliografia.complementarias].filter((r) => !r.confirmada).length;
}

export function resumenSeccion(m: Microcurriculo, s: SeccionId): string {
  switch (s) {
    case "ident": {
      const partes = [
        textoReal(m.ident.codigo) ? m.ident.codigo : null,
        textoReal(m.ident.programa) ? m.ident.programa : null,
        m.ident.creditos > 0 ? `${m.ident.creditos} cr.` : null,
        sumaHoras(m.ident.horas) > 0 ? `${sumaHoras(m.ident.horas)} h` : null,
        textoReal(m.ident.semestre) ? m.ident.semestre : null
      ].filter(Boolean);
      return partes.length ? partes.join(" · ") : "Sin datos todavía";
    }
    case "justificacion":
      return textoReal(m.justificacion)
        ? m.justificacion.slice(0, 90) + (m.justificacion.length > 90 ? "…" : "")
        : "Sin justificar";
    case "objetivos":
      return `${m.objetivos.generales.length} general${m.objetivos.generales.length === 1 ? "" : "es"} · ${m.objetivos.especificas.length} específica${m.objetivos.especificas.length === 1 ? "" : "s"}`;
    case "contenido": {
      const temas = m.contenido.unidades.reduce((a, u) => a + u.temas.length, 0);
      const sinRa = unidadesSinResultados(m);
      const base = `${m.contenido.unidades.length} unidad${m.contenido.unidades.length === 1 ? "" : "es"} · ${temas} tema${temas === 1 ? "" : "s"}`;
      return sinRa ? `${base} · ${sinRa} sin RA` : base;
    }
    case "secuencia": {
      const n = m.secuencia.sesiones.length;
      const trabajos = m.secuencia.trabajosIndependientes ?? [];
      const ti = trabajos.length;
      if (n === 0 && ti === 0) return "Sin sesiones";
      const horas = horasPorTipo(m.secuencia.sesiones, trabajos);
      const total = Math.round((horas.teoricas + horas.practicas + horas.independientes) * 10) / 10;
      const sinSesiones = unidadesSinSesiones(m);
      let base = `${n} ${n === 1 ? "sesión" : "sesiones"} · ${total} h`;
      if (ti > 0) base += ` · ${ti} trabajo${ti === 1 ? "" : "s"} autónomo${ti === 1 ? "" : "s"}`;
      return sinSesiones
        ? `${base} · ${sinSesiones} ${sinSesiones === 1 ? "unidad" : "unidades"} sin sesiones`
        : base;
    }
    case "metodologia":
      return m.metodologia.estrategias.length
        ? m.metodologia.estrategias.map((e) => e.nombre).join(" · ").slice(0, 90)
        : "Sin estrategias";
    case "evaluacion": {
      const total = totalPorcentaje(m.evaluacion.cortes);
      const n = m.evaluacion.cortes.length;
      const sinInst = actividadesSinInstrumento(m);
      const sinVinc = actividadesSinVinculo(m);
      if (!n) return "Sin cortes";
      let base = `${n} corte${n === 1 ? "" : "s"} · ${total}%`;
      if (sinInst) base += ` · ${sinInst} sin instrumento`;
      if (sinVinc) base += ` · ${sinVinc} sin RA`;
      return base;
    }
    case "bibliografia": {
      const n = m.bibliografia.obligatorias.length + m.bibliografia.complementarias.length;
      const pend = referenciasSinConfirmar(m);
      return n ? `${n} referencia${n === 1 ? "" : "s"}${pend ? ` · ${pend} sin confirmar` : ""}` : "Sin referencias";
    }
  }
}

export function totalPorcentaje(cortes: Corte[]): number {
  return cortes.reduce((a, c) => a + (Number.isFinite(c.porcentaje) ? c.porcentaje : 0), 0);
}

function repartir100(pesos: number[]): number[] {
  if (pesos.length === 0) return [];
  const suma = pesos.reduce((a, b) => a + Math.max(0, b), 0);
  const base =
    suma > 0
      ? pesos.map((p) => (Math.max(0, p) * 100) / suma)
      : pesos.map(() => 100 / pesos.length);

  const suelos = base.map((v) => Math.floor(v));
  const resto = 100 - suelos.reduce((a, b) => a + b, 0);
  const orden = base
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);

  const salida = [...suelos];
  for (let k = 0; k < resto; k++) salida[orden[k % orden.length].i] += 1;
  return salida;
}

export function ajustarCortesA100(cortes: Corte[]): Corte[] {
  if (cortes.length === 0) return cortes;
  const nuevos = repartir100(cortes.map((c) => c.porcentaje));
  return cortes.map((c, i) => ({ ...c, porcentaje: nuevos[i] }));
}

export function validarMicrocurriculo(m: Microcurriculo): string[] {
  const problemas: string[] = [];

  if (microcurriculoVacio(m)) {
    problemas.push("La respuesta no trae ninguna sección con contenido: no hay nada que mostrar en la ficha.");
  }

  const total = totalPorcentaje(m.evaluacion.cortes);
  if (m.evaluacion.cortes.length > 0 && total !== 100) {
    problemas.push(
      `Los porcentajes de evaluación suman ${total}% en lugar de 100%. Puedes ajustarlos con un botón en la ficha.`
    );
  }

  m.contenido.unidades.forEach((u) => {
    if (!textoReal(u.titulo)) problemas.push(`La unidad ${u.numero} no tiene título.`);
  });

  const sinRa = unidadesSinResultados(m);
  if (sinRa > 0) {
    problemas.push(
      `${sinRa} unidad${sinRa === 1 ? "" : "es"} sin resultados de aprendizaje. Sin ellos no se puede trazar la evaluación.`
    );
  }

  const sinSesiones = unidadesSinSesiones(m);
  if (sinSesiones > 0) {
    problemas.push(
      `${sinSesiones} unidad${sinSesiones === 1 ? "" : "es"} sin sesiones en la secuencia didáctica.`
    );
  }

  const sinInstrumento = actividadesSinInstrumento(m);
  if (sinInstrumento > 0) {
    problemas.push(
      `${sinInstrumento} actividad${sinInstrumento === 1 ? "" : "es"} de evaluación sin instrumento declarado.`
    );
  }

  const sinVinculo = actividadesSinVinculo(m);
  if (sinVinculo > 0) {
    problemas.push(
      `${sinVinculo} actividad${sinVinculo === 1 ? "" : "es"} sin RA vinculado: no se sabe qué resultado mide.`
    );
  }

  const huerfanos = rasSinMedir(m);
  if (huerfanos > 0 && actividadesDelMicro(m).length > 0) {
    problemas.push(
      `${huerfanos} resultado${huerfanos === 1 ? "" : "s"} de aprendizaje sin actividad que lo mida.`
    );
  }

  const sinUso = recursosSinUso(m);
  if (sinUso.length > 0 && m.bibliografia.recursos.length > 0) {
    problemas.push(
      `${sinUso.join(", ")} ${sinUso.length === 1 ? "está declarado" : "están declarados"} en recursos pero sin uso en ninguna actividad ni sesión. Exige su uso en el Sistema de evaluación (herramientas del entregable) o úsalo en una sesión.`
    );
  }

  const noDeclaradas = herramientasNoDeclaradas(m);
  if (noDeclaradas.length > 0) {
    problemas.push(
      `${noDeclaradas.join(", ")} ${noDeclaradas.length === 1 ? "se exige" : "se exigen"} en la evaluación pero no ${noDeclaradas.length === 1 ? "está" : "están"} en los recursos. ${noDeclaradas.length === 1 ? "Declárala" : "Decláralas"} en Bibliografía y recursos.`
    );
  }

  return problemas.slice(0, 4);
}
