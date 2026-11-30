/**
 * DesignConia — coerciones defensivas, normalización, fusión y migración V1 del microcurrículo.
 */

import { esIntencion } from "../prompt.ts";
import { esObjeto, fnv1a32 } from "../utilidades.ts";
import {
  LIMITES,
  POR_DEFINIR,
  SECCIONES,
  type ActividadEvaluacion,
  type ChatMensaje,
  type Corte,
  type EstadoGuardado,
  type Estrategia,
  type FilaSesion,
  type Horas,
  type Identificacion,
  type Microcurriculo,
  type Referencia,
  type ResultadoAprendizaje,
  type SeccionId,
  type Sesion,
  type Tema,
  type TipoSesion,
  type TrabajoIndependiente,
  type Unidad
} from "./tipos.ts";

export function texto(v: unknown, respaldo = POR_DEFINIR): string {
  if (typeof v === "string") {
    const t = v.trim();
    if (t && t !== "null" && t !== "undefined") return t;
    return respaldo;
  }
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return respaldo;
}

export function textoOpcional(v: unknown): string {
  return texto(v, "");
}

export function numero(v: unknown, respaldo: number, min = 0, max: number): number {
  let n: number;
  if (typeof v === "number" && Number.isFinite(v)) n = v;
  else if (typeof v === "string") {
    const limpio = v.replace(",", ".").replace(/[^\d.-]/g, "");
    if (!limpio) return respaldo;
    const parsed = Number(limpio);
    if (!Number.isFinite(parsed)) return respaldo;
    n = parsed;
  } else return respaldo;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function booleano(v: unknown, respaldo = false): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (["true", "1", "sí", "si", "yes"].includes(t)) return true;
    if (["false", "0", "no", ""].includes(t)) return false;
  }
  return respaldo;
}

export function lista(v: unknown, max: number): string[] {
  const fuente = Array.isArray(v) ? v : typeof v === "string" && v.trim() ? [v] : [];
  const salida: string[] = [];
  for (const item of fuente) {
    const t =
      typeof item === "string"
        ? item.trim()
        : esObjeto(item)
          ? texto(item.nombre ?? item.texto ?? item.descripcion ?? item.valor, "")
          : "";
    if (t) salida.push(t);
    if (salida.length >= max) break;
  }
  return salida;
}

function normalizarHoras(v: unknown): Horas {
  const o = esObjeto(v) ? v : {};
  return {
    teoricas: numero(o.teoricas ?? o.ht ?? o.horasTeoricas, 0, 0, LIMITES.horas),
    practicas: numero(o.practicas ?? o.hp ?? o.horasPracticas, 0, 0, LIMITES.horas),
    independientes: numero(
      o.independientes ?? o.hti ?? o.horasIndependientes ?? o.horasTrabajoIndependiente,
      0,
      0,
      LIMITES.horas
    )
  };
}

function normalizarIdent(v: unknown): Identificacion {
  const o = esObjeto(v) ? v : {};
  return {
    asignatura: texto(o.asignatura ?? o.nombre ?? o.materia),
    codigo: texto(o.codigo ?? o.clave ?? o.codigoAsignatura),
    programa: texto(o.programa ?? o.programaAcademico ?? o.carrera),
    creditos: numero(o.creditos ?? o.credito, 0, 0, 60),
    horas: normalizarHoras(o.horas ?? o.cargaHoraria),
    prerrequisitos: lista(o.prerrequisitos ?? o.requisitos, LIMITES.prerrequisitos),
    semestre: texto(o.semestre ?? o.nivel ?? o.ciclo)
  };
}

function normalizarTema(v: unknown): Tema {
  const o = esObjeto(v) ? v : {};
  return {
    nombre: texto(o.nombre ?? o.tema ?? o.titulo, ""),
    subtemas: lista(o.subtemas ?? o.contenidos, LIMITES.subtemasPorTema)
  };
}

function idRaDesdeTexto(textoNormalizado: string): string {
  return `ra_${fnv1a32(`ra:${textoNormalizado}`)}`;
}

function idActividadDesdeNombre(nombreNormalizado: string): string {
  return `act_${fnv1a32(`act:${nombreNormalizado}`)}`;
}

function idTrabajoDesdeTitulo(tituloNormalizado: string): string {
  return `ti_${fnv1a32(`ti:${tituloNormalizado}`)}`;
}

export function nuevoTrabajoIndependiente(unidad = 1): TrabajoIndependiente {
  return {
    id: `ti_nuevo_${fnv1a32(`${Date.now()}:${Math.random()}`)}`,
    unidad,
    titulo: "",
    esfuerzoMin: 180,
    descripcion: ""
  };
}

function esIdTrazable(v: unknown): v is string {
  return typeof v === "string" && /^[a-z]+_[a-z0-9]+(?:_[a-z0-9]+)*$/.test(v.trim());
}

export function crearResultado(textoValor: string): ResultadoAprendizaje {
  const limpio = textoValor.trim().replace(/\s+/g, " ");
  const base = limpio ? idRaDesdeTexto(limpio.toLowerCase()) : `ra_nuevo_${fnv1a32(`${Date.now()}:${Math.random()}`)}`;
  return { id: base, texto: limpio };
}

export function nuevaActividadEvaluacion(): ActividadEvaluacion {
  return {
    id: `act_nueva_${fnv1a32(`${Date.now()}:${Math.random()}`)}`,
    nombre: "",
    descripcion: "",
    instrumento: "",
    herramientas: [],
    mide: "",
    mideIds: []
  };
}

function normalizarResultado(v: unknown): ResultadoAprendizaje | null {
  if (typeof v === "string") {
    const textoNormalizado = v.trim().replace(/\s+/g, " ");
    if (!textoNormalizado) return null;
    return { id: idRaDesdeTexto(textoNormalizado.toLowerCase()), texto: textoNormalizado };
  }
  if (!esObjeto(v)) return null;
  const textoNormalizado = texto(
    v.texto ?? v.nombre ?? v.resultado ?? v.descripcion ?? v.valor,
    ""
  ).replace(/\s+/g, " ");
  if (!textoNormalizado) return null;
  const id = esIdTrazable(v.id) ? (v.id as string).trim() : idRaDesdeTexto(textoNormalizado.toLowerCase());
  return { id, texto: textoNormalizado };
}

function normalizarUnidad(v: unknown, indice: number): Unidad {
  const o = esObjeto(v) ? v : {};
  const temasCrudos = Array.isArray(o.temas) ? o.temas : Array.isArray(o.contenidos) ? o.contenidos : [];
  const crudos = o.resultadosAprendizaje ?? o.resultados ?? o.ra;
  const listaCruda = Array.isArray(crudos) ? crudos : typeof crudos === "string" ? [crudos] : [];
  const vistos = new Set<string>();
  const resultadosAprendizaje: ResultadoAprendizaje[] = [];
  for (const item of listaCruda.slice(0, LIMITES.resultadosPorUnidad)) {
    const ra = normalizarResultado(item);
    if (!ra || vistos.has(ra.id)) continue;
    vistos.add(ra.id);
    resultadosAprendizaje.push(ra);
  }
  return {
    numero: indice + 1,
    titulo: texto(o.titulo ?? o.nombre ?? o.unidad, ""),
    resultadosAprendizaje,
    temas: temasCrudos
      .slice(0, LIMITES.temasPorUnidad)
      .map(normalizarTema)
      .filter((t) => t.nombre || t.subtemas.length > 0)
  };
}

function normalizarEstrategia(v: unknown): Estrategia {
  if (typeof v === "string") return { nombre: v.trim(), descripcion: "" };
  const o = esObjeto(v) ? v : {};
  return {
    nombre: texto(o.nombre ?? o.estrategia ?? o.metodo, ""),
    descripcion: textoOpcional(o.descripcion ?? o.detalle)
  };
}

function normalizarFila(v: unknown): FilaSesion {
  const o = esObjeto(v) ? v : {};
  return {
    docente: textoOpcional(o.docente ?? o.actividadDocente),
    estudiante: textoOpcional(o.estudiante ?? o.actividadEstudiante),
    recursos: lista(o.recursos ?? o.recursosDidacticos, LIMITES.recursos)
  };
}

function normalizarFase(v: unknown): FilaSesion[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, LIMITES.filasPorFase).map(normalizarFila);
}

function sinAcentos(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizarSesion(v: unknown, indice: number): Sesion {
  const o = esObjeto(v) ? v : {};
  const tipoCrudo = sinAcentos(textoOpcional(o.tipo).toLowerCase());
  const tipo: TipoSesion = tipoCrudo.includes("pract")
    ? "practica"
    : tipoCrudo.includes("indep") || tipoCrudo.includes("auto") || tipoCrudo.includes("trabajo")
      ? "independiente"
      : "teorica";
  return {
    numero: indice + 1,
    unidad: numero(o.unidad ?? o.unidadRef ?? o.modulo, 1, 1, LIMITES.unidades),
    tema: textoOpcional(o.tema ?? o.titulo),
    duracionMin: numero(o.duracionMin ?? o.duracion ?? o.minutos, 60, 1, 2400),
    tipo,
    inicio: normalizarFase(o.inicio),
    desarrollo: normalizarFase(o.desarrollo),
    cierre: normalizarFase(o.cierre)
  };
}

function normalizarActividad(v: unknown): ActividadEvaluacion {
  if (typeof v === "string") {
    const nombre = v.trim();
    return {
      id: idActividadDesdeNombre(nombre.toLowerCase() || "sin_nombre"),
      nombre,
      descripcion: "",
      instrumento: "",
      herramientas: [],
      mide: "",
      mideIds: []
    };
  }
  const o = esObjeto(v) ? v : {};
  const nombre = texto(o.nombre ?? o.actividad ?? o.evidencia, "");
  const crudos = o.mideIds ?? o.mide_ids ?? o.raIds;
  const listaCruda = Array.isArray(crudos) ? crudos : [];
  const vistos = new Set<string>();
  const mideIds: string[] = [];
  for (const item of listaCruda) {
    if (!esIdTrazable(item) || vistos.has((item as string).trim())) continue;
    vistos.add((item as string).trim());
    mideIds.push((item as string).trim());
  }
  return {
    id: esIdTrazable(o.id) ? (o.id as string).trim() : idActividadDesdeNombre(nombre.toLowerCase() || "sin_nombre"),
    nombre,
    descripcion: textoOpcional(o.descripcion ?? o.detalle ?? o.criterio),
    instrumento: textoOpcional(o.instrumento ?? o.instrumentoEvaluacion),
    herramientas: lista(o.herramientas, LIMITES.recursos),
    mide: textoOpcional(o.mide ?? o.resultadoQueMide ?? o.ra),
    mideIds
  };
}

function normalizarCorte(v: unknown): Corte {
  const o = esObjeto(v) ? v : {};
  const actividadesCrudas = Array.isArray(o.actividades) ? o.actividades : [];
  return {
    nombre: texto(o.nombre ?? o.corte ?? o.titulo, ""),
    porcentaje: numero(o.porcentaje ?? o.peso, 0, 0, 100),
    actividades: actividadesCrudas.slice(0, LIMITES.actividadesPorCorte).map(normalizarActividad)
  };
}

function normalizarReferencia(v: unknown, preservarConfirmacion = false): Referencia {
  if (typeof v === "string") {
    return { autor: "", titulo: v.trim(), dato: "", anio: "", edicion: "", isbn: "", confirmada: false };
  }
  const o = esObjeto(v) ? v : {};
  const anioCrudo = o.anio ?? o.año ?? o.year;
  return {
    autor: textoOpcional(o.autor ?? o.autores),
    titulo: texto(o.titulo ?? o.nombre ?? o.referencia, ""),
    dato: textoOpcional(o.dato ?? o.editorial ?? o.detalle),
    anio: anioCrudo === undefined ? "" : String(numero(anioCrudo, 0, 0, 9999) || "").trim(),
    edicion: textoOpcional(o.edicion ?? o.edición),
    isbn: textoOpcional(o.isbn),
    confirmada: preservarConfirmacion && typeof o.confirmada === "boolean" ? o.confirmada : false
  };
}

function normalizarTrabajoIndependiente(v: unknown): TrabajoIndependiente | null {
  if (!esObjeto(v)) return null;
  const titulo = textoOpcional(v.titulo ?? v.nombre ?? v.actividad ?? v.tarea).replace(/\s+/g, " ");
  const descripcion = textoOpcional(v.descripcion ?? v.detalle ?? v.verificacion ?? v.evidencia);
  let esfuerzoMin = numero(
    v.esfuerzoMin ?? v.esfuerzo ?? v.duracionMin ?? v.duracion ?? v.minutos,
    0,
    0,
    6000
  );
  if (esfuerzoMin === 0 && v.horas !== undefined) {
    const crudo = typeof v.horas === "number" ? v.horas : Number(String(v.horas).replace(",", "."));
    if (Number.isFinite(crudo) && crudo > 0) esfuerzoMin = Math.min(6000, Math.round(crudo * 60));
  }
  if (!titulo && !descripcion) return null;
  const unidad = numero(v.unidad ?? v.unidadRef ?? v.modulo, 1, 1, LIMITES.unidades);
  return {
    id: esIdTrazable(v.id) ? (v.id as string).trim() : idTrabajoDesdeTitulo((titulo || "sin_titulo").toLowerCase()),
    unidad,
    titulo,
    esfuerzoMin,
    descripcion
  };
}

function normalizarSecuencia(v: unknown): Microcurriculo["secuencia"] {
  const o = esObjeto(v) ? v : {};
  const crudas = Array.isArray(o.sesiones) ? o.sesiones : Array.isArray(o.sesion) ? o.sesion : [];
  const sesiones = crudas
    .slice(0, LIMITES.sesiones)
    .map(normalizarSesion)
    .filter((s) => s.tema || s.inicio.length || s.desarrollo.length || s.cierre.length)
    .sort((a, b) => a.unidad - b.unidad)
    .map((s, i) => ({ ...s, numero: i + 1 }));

  const crudosTi = Array.isArray(o.trabajosIndependientes)
    ? o.trabajosIndependientes
    : Array.isArray(o.trabajoIndependiente)
      ? o.trabajoIndependiente
      : [];
  const trabajosIndependientes = crudosTi
    .slice(0, LIMITES.trabajosIndependientes)
    .map(normalizarTrabajoIndependiente)
    .filter((t): t is TrabajoIndependiente => t !== null)
    .sort((a, b) => a.unidad - b.unidad);

  const reemplazoSecuencia =
    booleano(o.reemplazoSecuencia, false) ||
    booleano(o.reemplazo, false) ||
    (typeof o.modo === "string" && o.modo.toLowerCase() === "completa");

  return { sesiones, trabajosIndependientes, reemplazoSecuencia };
}

function normalizarObjetivos(v: unknown): Microcurriculo["objetivos"] {
  const o = esObjeto(v) ? v : {};
  const generales = o.generales ?? o.general ?? o.generale;
  const especificas = o.especificas ?? o.especificos ?? o.especifica ?? o.especifico;
  return {
    generales: lista(generales, LIMITES.objetivos),
    especificas: lista(especificas, LIMITES.objetivos)
  };
}

function normalizarContenido(v: unknown, conservarVacias = false): Microcurriculo["contenido"] {
  const o = esObjeto(v) ? v : {};
  const crudas = Array.isArray(o.unidades) ? o.unidades : Array.isArray(o.modulos) ? o.modulos : [];
  const unidades = crudas.slice(0, LIMITES.unidades).map(normalizarUnidad);
  return {
    unidades: conservarVacias
      ? unidades
      : unidades.filter((u) => u.titulo || u.temas.length > 0 || u.resultadosAprendizaje.length > 0)
  };
}

function normalizarMetodologia(v: unknown, conservarVacias = false): Microcurriculo["metodologia"] {
  const o = esObjeto(v) ? v : {};
  const crudas = Array.isArray(o.estrategias) ? o.estrategias : Array.isArray(o.metodologia) ? o.metodologia : [];
  const estrategias = crudas.slice(0, LIMITES.estrategias).map(normalizarEstrategia);
  return {
    estrategias: conservarVacias ? estrategias : estrategias.filter((e) => e.nombre)
  };
}

function normalizarEvaluacion(v: unknown, conservarVacias = false): Microcurriculo["evaluacion"] {
  const o = esObjeto(v) ? v : {};
  const crudos = Array.isArray(o.cortes) ? o.cortes : Array.isArray(o.actividades) ? o.actividades : [];
  const cortes = crudos.slice(0, LIMITES.cortes).map(normalizarCorte);
  return {
    cortes: conservarVacias ? cortes : cortes.filter((c) => c.nombre || c.actividades.length > 0)
  };
}

function normalizarBibliografia(
  v: unknown,
  opciones: OpcionesNormalizacionMicro = {}
): Microcurriculo["bibliografia"] {
  const o = esObjeto(v) ? v : {};
  const preservarConf = Boolean(opciones.preservarConfirmaciones);
  const preservarVacias = Boolean(opciones.preservarBorradoresEdicion);
  const obligatorias = (Array.isArray(o.obligatorias) ? o.obligatorias : [])
    .slice(0, LIMITES.referencias)
    .map((r) => normalizarReferencia(r, preservarConf));
  const complementarias = (Array.isArray(o.complementarias) ? o.complementarias : [])
    .slice(0, LIMITES.referencias)
    .map((r) => normalizarReferencia(r, preservarConf));
  return {
    obligatorias: preservarVacias ? obligatorias : obligatorias.filter((r) => r.titulo),
    complementarias: preservarVacias ? complementarias : complementarias.filter((r) => r.titulo),
    recursos: lista(o.recursos, LIMITES.recursos)
  };
}

function resolverMideContraUnidades(mideTexto: string, unidades: Unidad[]): string[] {
  const clave = mideTexto.trim().toLowerCase().replace(/\s+/g, " ");
  if (!clave || unidades.length === 0) return [];
  const listaRas: Array<{ id: string; texto: string; unidad: number }> = [];
  const porTexto = new Map<string, string>();
  const porUnidad = new Map<number, string[]>();
  for (const u of unidades) {
    const deUnidad: string[] = [];
    for (const ra of u.resultadosAprendizaje ?? []) {
      const c = ra.texto.trim().toLowerCase().replace(/\s+/g, " ");
      if (!porTexto.has(c)) porTexto.set(c, ra.id);
      listaRas.push({ id: ra.id, texto: c, unidad: u.numero });
      deUnidad.push(ra.id);
    }
    porUnidad.set(u.numero, deUnidad);
  }

  const exacto = porTexto.get(clave);
  if (exacto) return [exacto];

  const encontrados = new Set<string>();
  for (const ra of listaRas) {
    if (ra.texto.length >= 20 && (clave.includes(ra.texto) || (clave.length >= 20 && ra.texto.includes(clave)))) {
      encontrados.add(ra.id);
    }
  }
  if (encontrados.size > 0) return Array.from(encontrados);

  const sinTilde = sinAcentos(clave);
  let mRa: RegExpExecArray | null;
  const reRa = /\bra\s*[-_#.:]?\s*(\d{1,2})\b/g;
  while ((mRa = reRa.exec(sinTilde)) !== null) {
    const idx = Number(mRa[1]) - 1;
    if (idx >= 0 && idx < listaRas.length) encontrados.add(listaRas[idx].id);
  }
  if (encontrados.size > 0) return Array.from(encontrados);

  let mUni: RegExpExecArray | null;
  const reUni = /\b(?:unidad|u)\s*\.?\s*(\d{1,2})\b/g;
  while ((mUni = reUni.exec(sinTilde)) !== null) {
    const uNum = Number(mUni[1]);
    for (const idRa of porUnidad.get(uNum) ?? []) encontrados.add(idRa);
  }
  return Array.from(encontrados);
}

function asegurarTrazabilidadMicro(m: Microcurriculo): Microcurriculo {
  const usadosRa = new Set<string>();
  for (const u of m.contenido.unidades) {
    for (const ra of u.resultadosAprendizaje) {
      const base = ra.id;
      let id = base;
      let n = 2;
      while (usadosRa.has(id)) {
        id = `${base}_${n}`;
        n++;
      }
      ra.id = id;
      usadosRa.add(id);
    }
  }

  const tieneContenido = m.contenido.unidades.length > 0;
  const usadosAct = new Set<string>();
  for (const c of m.evaluacion.cortes) {
    for (const a of c.actividades) {
      const base = a.id;
      let id = base;
      let n = 2;
      while (usadosAct.has(id)) {
        id = `${base}_${n}`;
        n++;
      }
      a.id = id;
      usadosAct.add(id);

      let ids = tieneContenido ? a.mideIds.filter((x) => usadosRa.has(x)) : [...a.mideIds];
      if (tieneContenido && ids.length === 0 && a.mide.trim()) {
        ids = resolverMideContraUnidades(a.mide, m.contenido.unidades);
      }
      a.mideIds = ids;
    }
  }
  return m;
}

export type OpcionesNormalizacionMicro = {
  preservarConfirmaciones?: boolean;
  preservarBorradoresEdicion?: boolean;
};

export function normalizarMicrocurriculo(
  v: unknown,
  opciones: OpcionesNormalizacionMicro = {}
): Microcurriculo {
  const o = esObjeto(v) ? v : {};
  const conservarVacias = Boolean(opciones.preservarBorradoresEdicion);
  return asegurarTrazabilidadMicro({
    folio: texto(o.folio, ""),
    ident: normalizarIdent(o.ident ?? o.identificacion),
    justificacion: texto(o.justificacion ?? o.proposito, ""),
    objetivos: normalizarObjetivos(o.objetivos ?? o.competencias),
    contenido: normalizarContenido(o.contenido ?? o.contenidoTematico, conservarVacias),
    secuencia: normalizarSecuencia(o.secuencia ?? o.secuenciaDidactica),
    metodologia: normalizarMetodologia(o.metodologia, conservarVacias),
    evaluacion: normalizarEvaluacion(o.evaluacion ?? o.sistemaEvaluacion, conservarVacias),
    bibliografia: normalizarBibliografia(o.bibliografia ?? o.recursos, opciones)
  });
}

function conservarSiVacio(nuevo: string, anterior: string): string {
  if (!nuevo || nuevo === POR_DEFINIR) return anterior || nuevo;
  return nuevo;
}

function claveReferencia(r: Referencia): string {
  return `${r.autor}|${r.titulo}`.toLowerCase().replace(/\s+/g, " ").trim();
}

function fusionarReferencias(nuevas: Referencia[], anteriores: Referencia[]): Referencia[] {
  const confirmadas = new Set(anteriores.filter((r) => r.confirmada).map(claveReferencia));
  return nuevas.map((r) => (confirmadas.has(claveReferencia(r)) ? { ...r, confirmada: true } : r));
}

function fusionarSesiones(anteriores: Sesion[], nuevas: Sesion[]): Sesion[] {
  const unidadesNuevas = new Set(nuevas.map((s) => s.unidad));
  const conservadas = anteriores.filter((s) => !unidadesNuevas.has(s.unidad));
  return [...conservadas, ...nuevas]
    .sort((a, b) => a.unidad - b.unidad || a.numero - b.numero)
    .map((s, i) => ({ ...s, numero: i + 1 }));
}

function fusionarTrabajos(
  anteriores: TrabajoIndependiente[],
  nuevos: TrabajoIndependiente[]
): TrabajoIndependiente[] {
  const unidadesNuevas = new Set(nuevos.map((t) => t.unidad));
  const conservados = anteriores.filter((t) => !unidadesNuevas.has(t.unidad));
  const usados = new Set<string>();
  const salida = [...conservados, ...nuevos].sort((a, b) => a.unidad - b.unidad);
  return salida.map((t) => {
    const base = t.id;
    let id = base;
    let n = 2;
    while (usados.has(id)) {
      id = `${base}_${n}`;
      n++;
    }
    usados.add(id);
    return id === base ? t : { ...t, id };
  });
}

function claveTexto(t: string): string {
  return t.trim().toLowerCase().replace(/\s+/g, " ");
}

function fusionarUnidades(anteriores: Unidad[], nuevas: Unidad[]): Unidad[] {
  const porTexto = new Map<string, string>();
  for (const u of anteriores) {
    for (const ra of u.resultadosAprendizaje ?? []) {
      const clave = claveTexto(ra.texto);
      if (clave && !porTexto.has(clave)) porTexto.set(clave, ra.id);
    }
  }
  const copiadas: Unidad[] = nuevas.map((u) => ({
    ...u,
    resultadosAprendizaje: u.resultadosAprendizaje.map((ra) => {
      const heredado = porTexto.get(claveTexto(ra.texto));
      return heredado && heredado !== ra.id ? { ...ra, id: heredado } : ra;
    })
  }));
  const usados = new Set<string>();
  for (const u of copiadas) {
    for (const ra of u.resultadosAprendizaje) {
      const base = ra.id;
      let id = base;
      let n = 2;
      while (usados.has(id)) {
        id = `${base}_${n}`;
        n++;
      }
      ra.id = id;
      usados.add(id);
    }
  }
  return copiadas;
}

function fusionarCortes(
  anteriores: Corte[],
  nuevos: Corte[],
  unidades: Unidad[]
): Corte[] {
  const rasDisponibles = new Set(unidades.flatMap((u) => (u.resultadosAprendizaje ?? []).map((ra) => ra.id)));
  const porNombre = new Map<string, ActividadEvaluacion>();
  for (const c of anteriores) {
    for (const a of c.actividades) {
      const clave = claveTexto(a.nombre);
      if (clave && !porNombre.has(clave)) porNombre.set(clave, a);
    }
  }
  return nuevos.map((c) => ({
    ...c,
    actividades: c.actividades.map((a) => {
      const previa = porNombre.get(claveTexto(a.nombre));
      let mideIds = a.mideIds.filter((x) => rasDisponibles.has(x));
      if (mideIds.length === 0 && a.mide.trim()) {
        mideIds = resolverMideContraUnidades(a.mide, unidades);
      }
      if (!previa) return { ...a, mideIds };
      if (mideIds.length === 0) {
        mideIds = (previa.mideIds ?? []).filter((x) => rasDisponibles.has(x));
      }
      return { ...a, id: previa.id, mideIds };
    })
  }));
}

export function mergeMicrocurriculo(anterior: Microcurriculo | null, nueva: Microcurriculo): Microcurriculo {
  if (!anterior) return nueva;

  const ident = nueva.ident;
  const prev = anterior.ident;

  const unidades = nueva.contenido.unidades.length
    ? fusionarUnidades(anterior.contenido.unidades, nueva.contenido.unidades)
    : anterior.contenido.unidades;
  const rasDisponibles = new Set(unidades.flatMap((u) => (u.resultadosAprendizaje ?? []).map((ra) => ra.id)));
  const horasNuevaSuma = ident.horas.teoricas + ident.horas.practicas + ident.horas.independientes;
  const horasMerge: Horas =
    horasNuevaSuma > 0
      ? {
          teoricas: ident.horas.teoricas,
          practicas: ident.horas.practicas,
          independientes: ident.horas.independientes
        }
      : { ...prev.horas };

  return {
    folio: anterior.folio || nueva.folio,
    ident: {
      asignatura: conservarSiVacio(ident.asignatura, prev.asignatura),
      codigo: conservarSiVacio(ident.codigo, prev.codigo),
      programa: conservarSiVacio(ident.programa, prev.programa),
      creditos: ident.creditos || prev.creditos,
      horas: horasMerge,
      prerrequisitos: ident.prerrequisitos.length ? ident.prerrequisitos : prev.prerrequisitos,
      semestre: conservarSiVacio(ident.semestre, prev.semestre)
    },
    justificacion: conservarSiVacio(nueva.justificacion, anterior.justificacion),
    objetivos: {
      generales: nueva.objetivos.generales.length ? nueva.objetivos.generales : anterior.objetivos.generales,
      especificas: nueva.objetivos.especificas.length
        ? nueva.objetivos.especificas
        : anterior.objetivos.especificas
    },
    contenido: { unidades },
    secuencia: (() => {
      if (nueva.secuencia.reemplazoSecuencia) {
        const porClaveTi = new Map<string, string>();
        for (const t of anterior.secuencia.trabajosIndependientes ?? []) {
          porClaveTi.set(`${t.unidad}:${claveTexto(t.titulo)}`, t.id);
        }
        return {
          sesiones: [...nueva.secuencia.sesiones],
          trabajosIndependientes: nueva.secuencia.trabajosIndependientes.map((t) => {
            const previoId = porClaveTi.get(`${t.unidad}:${claveTexto(t.titulo)}`);
            return previoId ? { ...t, id: previoId } : t;
          }),
          reemplazoSecuencia: false
        };
      }
      return {
        sesiones: nueva.secuencia.sesiones.length
          ? fusionarSesiones(anterior.secuencia.sesiones, nueva.secuencia.sesiones)
          : anterior.secuencia.sesiones,
        trabajosIndependientes: nueva.secuencia.trabajosIndependientes.length
          ? fusionarTrabajos(
              anterior.secuencia.trabajosIndependientes ?? [],
              nueva.secuencia.trabajosIndependientes
            )
          : (anterior.secuencia.trabajosIndependientes ?? []),
        reemplazoSecuencia: false
      };
    })(),
    metodologia: {
      estrategias: nueva.metodologia.estrategias.length
        ? nueva.metodologia.estrategias
        : anterior.metodologia.estrategias
    },
    evaluacion: {
      cortes: nueva.evaluacion.cortes.length
        ? fusionarCortes(anterior.evaluacion.cortes, nueva.evaluacion.cortes, unidades)
        : anterior.evaluacion.cortes.map((c) => ({
            ...c,
            actividades: c.actividades.map((a) => ({
              ...a,
              mideIds: (a.mideIds ?? []).filter((id) => rasDisponibles.has(id))
            }))
          }))
    },
    bibliografia: {
      obligatorias: nueva.bibliografia.obligatorias.length
        ? fusionarReferencias(nueva.bibliografia.obligatorias, anterior.bibliografia.obligatorias)
        : anterior.bibliografia.obligatorias,
      complementarias: nueva.bibliografia.complementarias.length
        ? fusionarReferencias(nueva.bibliografia.complementarias, anterior.bibliografia.complementarias)
        : anterior.bibliografia.complementarias,
      recursos: nueva.bibliografia.recursos.length
        ? nueva.bibliografia.recursos
        : anterior.bibliografia.recursos
    }
  };
}

function esSeccion(v: unknown): v is SeccionId {
  return typeof v === "string" && (SECCIONES as readonly string[]).includes(v);
}

export function esMicrocurriculo(v: unknown): v is Microcurriculo {
  if (!esObjeto(v)) return false;
  const o = v;

  const referenciaOk = (r: unknown) =>
    esObjeto(r) && typeof r.titulo === "string" && typeof r.confirmada === "boolean";
  const listaRefsOk = (arr: unknown) => Array.isArray(arr) && arr.every(referenciaOk);
  const temaOk = (t: unknown) => esObjeto(t) && typeof t.nombre === "string" && Array.isArray(t.subtemas);
  const unidadOk = (u: unknown) =>
    esObjeto(u) &&
    typeof u.numero === "number" &&
    typeof u.titulo === "string" &&
    Array.isArray(u.resultadosAprendizaje) &&
    Array.isArray(u.temas) &&
    u.temas.every(temaOk);
  const corteOk = (c: unknown) =>
    esObjeto(c) && typeof c.porcentaje === "number" && Array.isArray(c.actividades);
  const filaOk = (f: unknown) => esObjeto(f) && Array.isArray(f.recursos);
  const sesionOk = (s: unknown) =>
    esObjeto(s) &&
    typeof s.numero === "number" &&
    typeof s.unidad === "number" &&
    typeof s.duracionMin === "number" &&
    Array.isArray(s.inicio) &&
    Array.isArray(s.desarrollo) &&
    Array.isArray(s.cierre) &&
    [...s.inicio, ...s.desarrollo, ...s.cierre].every(filaOk);

  return (
    typeof o.folio === "string" &&
    esObjeto(o.ident) &&
    esObjeto(o.ident.horas) &&
    typeof o.justificacion === "string" &&
    esObjeto(o.objetivos) &&
    Array.isArray(o.objetivos.generales) &&
    Array.isArray(o.objetivos.especificas) &&
    esObjeto(o.contenido) &&
    Array.isArray(o.contenido.unidades) &&
    o.contenido.unidades.every(unidadOk) &&
    esObjeto(o.secuencia) &&
    Array.isArray(o.secuencia.sesiones) &&
    o.secuencia.sesiones.every(sesionOk) &&
    esObjeto(o.metodologia) &&
    Array.isArray(o.metodologia.estrategias) &&
    esObjeto(o.evaluacion) &&
    Array.isArray(o.evaluacion.cortes) &&
    o.evaluacion.cortes.every(corteOk) &&
    esObjeto(o.bibliografia) &&
    listaRefsOk(o.bibliografia.obligatorias) &&
    listaRefsOk(o.bibliografia.complementarias)
  );
}

export function migrarEstadoV1(v: unknown): EstadoGuardado | null {
  if (!esObjeto(v)) return null;
  if (!Array.isArray(v.mensajes)) return null;

  const micro =
    v.microcurriculo === null || v.microcurriculo === undefined
      ? null
      : normalizarMicrocurriculo(v.microcurriculo);

  if (micro && esObjeto(v.microcurriculo)) {
    const original = v.microcurriculo;
    const biblio = esObjeto(original.bibliografia) ? original.bibliografia : null;
    if (biblio) {
      const confirmadas = new Set(
        [
          ...(Array.isArray(biblio.obligatorias) ? biblio.obligatorias : []),
          ...(Array.isArray(biblio.complementarias) ? biblio.complementarias : [])
        ]
          .filter((r) => esObjeto(r) && r.confirmada === true)
          .map((r) =>
            `${textoOpcional((r as Record<string, unknown>).autor)}|${textoOpcional((r as Record<string, unknown>).titulo)}`
              .trim()
              .toLowerCase()
              .replace(/\s+/g, " ")
          )
      );
      const marcar = (refs: Referencia[]) =>
        refs.map((r) => (confirmadas.has(claveReferencia(r)) ? { ...r, confirmada: true } : r));
      micro.bibliografia = {
        ...micro.bibliografia,
        obligatorias: marcar(micro.bibliografia.obligatorias),
        complementarias: marcar(micro.bibliografia.complementarias)
      };
    }
  }

  return {
    version: 2,
    microcurriculo: micro,
    mensajes: v.mensajes as ChatMensaje[],
    sugerencias: lista(v.sugerencias, 4),
    intencion: esIntencion(v.intencion) ? v.intencion : "entender",
    seccionActiva: esSeccion(v.seccionActiva) ? v.seccionActiva : null,
    crudo: typeof v.crudo === "string" ? v.crudo : ""
  };
}

export function esEstadoGuardado(v: unknown): v is EstadoGuardado {
  if (!esObjeto(v)) return false;
  const microOk = v.microcurriculo === null || esMicrocurriculo(v.microcurriculo);
  const mensajesOk =
    Array.isArray(v.mensajes) &&
    v.mensajes.every(
      (m) =>
        esObjeto(m) &&
        typeof m.texto === "string" &&
        (m.role === "usuario" || m.role === "asistente")
    );
  return (
    v.version === 2 &&
    microOk &&
    mensajesOk &&
    Array.isArray(v.sugerencias) &&
    typeof v.crudo === "string" &&
    esIntencion(v.intencion) &&
    (v.seccionActiva === null || esSeccion(v.seccionActiva))
  );
}
