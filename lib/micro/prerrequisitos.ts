import { POR_DEFINIR, SIN_PRERREQUISITOS } from "./tipos.ts";

export type CandidataPrerrequisito = {
  id: string;
  nombre: string;
  codigo?: string;
  semestre: string;
  programaId?: string | null;
  programaNombre?: string;
};

export type EvaluacionPrerrequisito = {
  candidata: CandidataPrerrequisito;
  etiqueta: string;
  numeroSemestreActual: number | null;
  numeroSemestreCandidata: number | null;
  yaAgregada: boolean;
  compatiblePorSemestre: boolean;
  permitida: boolean;
  motivo: string | null;
};

const ORDINALES_ES: Record<string, number> = {
  primer: 1,
  primero: 1,
  primera: 1,
  segundo: 2,
  segunda: 2,
  tercer: 3,
  tercero: 3,
  tercera: 3,
  cuarto: 4,
  cuarta: 4,
  quinto: 5,
  quinta: 5,
  sexto: 6,
  sexta: 6,
  septimo: 7,
  septima: 7,
  octavo: 8,
  octava: 8,
  noveno: 9,
  novena: 9,
  decimo: 10,
  decima: 10,
  undecimo: 11,
  duodecimo: 12
};

const ROMANOS: [RegExp, number][] = [
  [/\bxii\b/, 12],
  [/\bxi\b/, 11],
  [/\bix\b/, 9],
  [/\bx\b/, 10],
  [/\bviii\b/, 8],
  [/\bvii\b/, 7],
  [/\bvi\b/, 6],
  [/\biv\b/, 4],
  [/\bv\b/, 5],
  [/\biii\b/, 3],
  [/\bii\b/, 2],
  [/\bi\b/, 1]
];

function normalizarTexto(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Extrae el número de semestre/nivel (1..20) desde expresiones comunes en
 * educación superior ("3", "3°", "3er semestre", "Tercer semestre", "IV").
 * Devuelve null para cadenas vacías, años calendarios o "[por definir]".
 */
export function extraerNumeroSemestre(semestre: string): number | null {
  const limpio = normalizarTexto(semestre);
  if (!limpio || limpio.includes("por definir")) return null;

  const conPalabra =
    limpio.match(/^(?:semestre|nivel|ciclo|cuatrimestre|trimestre|ano)\s*(\d{1,2})\b/) ??
    limpio.match(/\b(\d{1,2})\s*(?:[.]?[°º]|er|ro|do|to|mo|vo|no)?\s*(?:semestre|nivel|ciclo|cuatrimestre|trimestre)\b/);
  if (conPalabra) {
    const n = Number(conPalabra[1] ?? conPalabra[2]);
    return n >= 1 && n <= 20 ? n : null;
  }

  const soloNumero = limpio.match(/^(\d{1,2})\s*(?:[.]?[°º]|er|ro|do|to|mo|vo|no)?$/);
  if (soloNumero) {
    const n = Number(soloNumero[1]);
    return n >= 1 && n <= 20 ? n : null;
  }

  for (const [palabra, n] of Object.entries(ORDINALES_ES)) {
    if (new RegExp(`\\b${palabra}\\b`).test(limpio)) return n;
  }

  for (const [re, n] of ROMANOS) {
    if (re.test(limpio)) return n;
  }

  return null;
}

/** Etiqueta legible para insertar en `ident.prerrequisitos`. */
export function etiquetaPrerrequisito(c: CandidataPrerrequisito): string {
  const nombre = c.nombre.trim();
  if (!nombre || nombre === POR_DEFINIR) return "";
  const codigo = c.codigo?.trim() ?? "";
  return codigo && codigo !== POR_DEFINIR ? `${nombre} (${codigo})` : nombre;
}

/** Indica si un texto ya ingresado en prerrequisitos corresponde a esta asignatura. */
export function coincideConCandidata(textoPrerrequisito: string, candidata: CandidataPrerrequisito): boolean {
  const t = normalizarTexto(textoPrerrequisito);
  if (!t || t === normalizarTexto(SIN_PRERREQUISITOS)) return false;
  const etiqueta = normalizarTexto(etiquetaPrerrequisito(candidata));
  const nombre = normalizarTexto(candidata.nombre);
  const codigo = normalizarTexto(candidata.codigo ?? "");
  if (etiqueta && t === etiqueta) return true;
  if (nombre && nombre !== normalizarTexto(POR_DEFINIR) && t === nombre) return true;
  if (codigo && codigo !== normalizarTexto(POR_DEFINIR) && (t === codigo || t.includes(`(${codigo})`))) {
    return true;
  }
  return false;
}

/** Evalúa si una asignatura del proyecto puede agregarse como prerrequisito según el semestre. */
export function evaluarCandidataPrerrequisito(
  semestreActual: string,
  candidata: CandidataPrerrequisito,
  prerrequisitosActuales: string[]
): EvaluacionPrerrequisito {
  const etiqueta = etiquetaPrerrequisito(candidata);
  const numeroSemestreActual = extraerNumeroSemestre(semestreActual);
  const numeroSemestreCandidata = extraerNumeroSemestre(candidata.semestre);
  const yaAgregada = prerrequisitosActuales.some((p) => coincideConCandidata(p, candidata));

  if (!etiqueta) {
    return {
      candidata,
      etiqueta,
      numeroSemestreActual,
      numeroSemestreCandidata,
      yaAgregada,
      compatiblePorSemestre: false,
      permitida: false,
      motivo: "Asigna primero un nombre a esa asignatura."
    };
  }

  if (numeroSemestreActual === null) {
    return {
      candidata,
      etiqueta,
      numeroSemestreActual,
      numeroSemestreCandidata,
      yaAgregada,
      compatiblePorSemestre: false,
      permitida: false,
      motivo: "Define primero el semestre de esta asignatura (ej. 3)."
    };
  }

  if (numeroSemestreActual <= 1) {
    return {
      candidata,
      etiqueta,
      numeroSemestreActual,
      numeroSemestreCandidata,
      yaAgregada,
      compatiblePorSemestre: false,
      permitida: false,
      motivo: "El semestre 1 no admite asignaturas previas."
    };
  }

  if (numeroSemestreCandidata === null) {
    return {
      candidata,
      etiqueta,
      numeroSemestreActual,
      numeroSemestreCandidata,
      yaAgregada,
      compatiblePorSemestre: false,
      permitida: false,
      motivo: "Sin semestre numérico asignado."
    };
  }

  if (numeroSemestreCandidata >= numeroSemestreActual) {
    return {
      candidata,
      etiqueta,
      numeroSemestreActual,
      numeroSemestreCandidata,
      yaAgregada,
      compatiblePorSemestre: false,
      permitida: false,
      motivo:
        numeroSemestreCandidata === numeroSemestreActual
          ? `Mismo semestre (${numeroSemestreCandidata})`
          : `Semestre ${numeroSemestreCandidata} (debe ser anterior al ${numeroSemestreActual})`
    };
  }

  return {
    candidata,
    etiqueta,
    numeroSemestreActual,
    numeroSemestreCandidata,
    yaAgregada,
    compatiblePorSemestre: true,
    permitida: !yaAgregada,
    motivo: yaAgregada ? "Ya agregada" : null
  };
}

/**
 * Devuelve los prerrequisitos ya declarados que entran en conflicto con el
 * semestre actual (por ejemplo tras bajar el semestre de la asignatura).
 */
export function prerrequisitosIncompatibles(
  semestreActual: string,
  prerrequisitos: string[],
  candidatas: CandidataPrerrequisito[]
): string[] {
  const nActual = extraerNumeroSemestre(semestreActual);
  if (nActual === null) return [];
  const limpios = prerrequisitos.filter(
    (p) => p.trim() && normalizarTexto(p) !== normalizarTexto(SIN_PRERREQUISITOS)
  );
  if (nActual <= 1) return limpios;

  return limpios.filter((p) => {
    const match = candidatas.find((c) => coincideConCandidata(p, c));
    if (!match) return false;
    const nCand = extraerNumeroSemestre(match.semestre);
    return nCand !== null && nCand >= nActual;
  });
}
