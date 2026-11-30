/**
 * DesignConia — tipos, límites y estructuras base del microcurrículo.
 */

import type { Intencion } from "../prompt.ts";

export type { Intencion };

export const POR_DEFINIR = "[por definir]";
export const SIN_PRERREQUISITOS = "Sin prerrequisitos";

export type Horas = {
  teoricas: number;
  practicas: number;
  independientes: number;
};

export type Identificacion = {
  asignatura: string;
  codigo: string;
  programa: string;
  creditos: number;
  horas: Horas;
  prerrequisitos: string[];
  semestre: string;
};

export type Tema = {
  nombre: string;
  subtemas: string[];
};

export type ResultadoAprendizaje = {
  id: string;
  texto: string;
};

export type Unidad = {
  numero: number;
  titulo: string;
  resultadosAprendizaje: ResultadoAprendizaje[];
  temas: Tema[];
};

export type Estrategia = {
  nombre: string;
  descripcion: string;
};

export type FilaSesion = {
  docente: string;
  estudiante: string;
  recursos: string[];
};

export type TipoSesion = "teorica" | "practica" | "independiente";

export const TIPOS_SESION: TipoSesion[] = ["teorica", "practica", "independiente"];

export const ETIQUETA_TIPO_SESION: Record<TipoSesion, string> = {
  teorica: "Teórica",
  practica: "Práctica",
  independiente: "Trabajo independiente"
};

export type Sesion = {
  numero: number;
  unidad: number;
  tema: string;
  duracionMin: number;
  tipo: TipoSesion;
  inicio: FilaSesion[];
  desarrollo: FilaSesion[];
  cierre: FilaSesion[];
};

export type TrabajoIndependiente = {
  id: string;
  unidad: number;
  titulo: string;
  esfuerzoMin: number;
  descripcion: string;
};

export type ActividadEvaluacion = {
  id: string;
  nombre: string;
  descripcion: string;
  instrumento: string;
  herramientas: string[];
  mide: string;
  mideIds: string[];
};

export type Corte = {
  nombre: string;
  porcentaje: number;
  actividades: ActividadEvaluacion[];
};

export type Referencia = {
  autor: string;
  titulo: string;
  dato: string;
  anio: string;
  edicion: string;
  isbn: string;
  confirmada: boolean;
};

export type Microcurriculo = {
  folio: string;
  ident: Identificacion;
  justificacion: string;
  objetivos: {
    generales: string[];
    especificas: string[];
  };
  contenido: {
    unidades: Unidad[];
  };
  secuencia: {
    sesiones: Sesion[];
    trabajosIndependientes: TrabajoIndependiente[];
    reemplazoSecuencia: boolean;
  };
  metodologia: {
    estrategias: Estrategia[];
  };
  evaluacion: {
    cortes: Corte[];
  };
  bibliografia: {
    obligatorias: Referencia[];
    complementarias: Referencia[];
    recursos: string[];
  };
};

export type ChatMensaje = {
  id: string;
  role: "usuario" | "asistente";
  texto: string;
  incompleto?: boolean;
};

export const SECCIONES = [
  "justificacion",
  "objetivos",
  "contenido",
  "secuencia",
  "metodologia",
  "evaluacion",
  "ident",
  "bibliografia"
] as const;

export type SeccionId = (typeof SECCIONES)[number];

export const ETIQUETA_SECCION: Record<SeccionId, string> = {
  justificacion: "Justificación",
  objetivos: "Objetivos o competencias",
  contenido: "Contenido temático",
  secuencia: "Secuencia didáctica",
  metodologia: "Metodología",
  evaluacion: "Sistema de evaluación",
  ident: "Datos de identificación",
  bibliografia: "Bibliografía y recursos"
};

export const DESCRIPCION_SECCION: Record<SeccionId, string> = {
  justificacion: "Propósito de la asignatura y su lugar en el perfil de egreso",
  objetivos: "Meta del curso y destrezas, actitudes y conocimientos puntuales",
  contenido: "Unidades o módulos con sus temas, subtemas y resultados de aprendizaje",
  secuencia: "Las horas clase por clase, con Inicio, Desarrollo y Cierre",
  metodologia: "Estrategias pedagógicas que se aplicarán",
  evaluacion: "Cortes, actividades, instrumentos y porcentajes (deben sumar 100)",
  ident: "Asignatura, código, programa, créditos, horas, prerrequisitos y semestre",
  bibliografia: "Textos obligatorios y complementarios, bases de datos y software"
};

export const LIMITES = {
  unidades: 8,
  temasPorUnidad: 10,
  subtemasPorTema: 10,
  resultadosPorUnidad: 6,
  sesiones: 24,
  trabajosIndependientes: 20,
  filasPorFase: 8,
  cortes: 5,
  actividadesPorCorte: 8,
  objetivos: 12,
  estrategias: 10,
  referencias: 10,
  recursos: 12,
  horas: 200,
  prerrequisitos: 8
} as const;

export const TOLERANCIA_CARGA_MINUTOS = 30;

export type EstadoGuardado = {
  version: number;
  microcurriculo: Microcurriculo | null;
  mensajes: ChatMensaje[];
  sugerencias: string[];
  intencion: Intencion;
  seccionActiva: SeccionId | null;
  crudo: string;
};

export function folioNuevo(ahora = new Date()): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `MC-${ahora.getFullYear()}-${n}`;
}

export function microcurriculoVacioEstructura(): Microcurriculo {
  return {
    folio: folioNuevo(),
    ident: {
      asignatura: POR_DEFINIR,
      codigo: POR_DEFINIR,
      programa: POR_DEFINIR,
      creditos: 0,
      horas: { teoricas: 0, practicas: 0, independientes: 0 },
      prerrequisitos: [],
      semestre: POR_DEFINIR
    },
    justificacion: "",
    objetivos: { generales: [], especificas: [] },
    contenido: { unidades: [] },
    secuencia: { sesiones: [], trabajosIndependientes: [], reemplazoSecuencia: false },
    metodologia: { estrategias: [] },
    evaluacion: { cortes: [] },
    bibliografia: { obligatorias: [], complementarias: [], recursos: [] }
  };
}

export const SALUDO_APERTURA =
  "Hola. Soy tu asistente de diseño curricular para educación superior. ¿Qué quieres hacer hoy?";

export const SUGERENCIAS_APERTURA = [
  "Necesito armar el microcurrículo de una asignatura",
  "Tengo el syllabus y quiero ordenarlo",
  "Me pidieron actualizar el microcurrículo de mi materia"
];
