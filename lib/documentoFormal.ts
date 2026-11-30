import type { ActivoMarca, BrandKit, NivelDiseno } from "./diseno.ts";
import type {
  AfirmacionCurricular,
  ConfigDocumentoFormal,
  EstadoDocumentoFormal,
  FirmanteFormal,
  FuenteCurricular,
  IdentidadInstitucional,
  MarcoEducativoInstitucional,
  ProgramaAcademico,
  ProyectoCurricular,
  RegistroCambioFormal,
  SeccionesDocumentoFormal,
  TamanoLogoFormal
} from "./proyecto.ts";
import { ETIQUETA_TIPO_SESION, POR_DEFINIR, type Microcurriculo } from "./schema.ts";

export type {
  ConfigDocumentoFormal,
  EstadoDocumentoFormal,
  FirmanteFormal,
  IdentidadInstitucional,
  RegistroCambioFormal,
  SeccionesDocumentoFormal,
  TamanoLogoFormal
};

export const TAMANO_LOGO_FORMAL_PT: Record<TamanoLogoFormal, number> = {
  pequeno: 30,
  mediano: 44,
  grande: 58,
  destacado: 74
};

export const OPCIONES_TAMANO_LOGO_FORMAL: ReadonlyArray<{
  valor: TamanoLogoFormal;
  etiqueta: string;
  pt: number;
}> = [
  { valor: "pequeno", etiqueta: "Pequeño", pt: TAMANO_LOGO_FORMAL_PT.pequeno },
  { valor: "mediano", etiqueta: "Mediano", pt: TAMANO_LOGO_FORMAL_PT.mediano },
  { valor: "grande", etiqueta: "Grande", pt: TAMANO_LOGO_FORMAL_PT.grande },
  { valor: "destacado", etiqueta: "Destacado", pt: TAMANO_LOGO_FORMAL_PT.destacado }
];

export const ANCHO_CARTA_APAISADA = 792;
export const ALTO_CARTA_APAISADA = 612;
export const MARGEN_FORMAL_PT = 72;
export const GRIS_INSTITUCIONAL = "#D9D9D9";

export const ETIQUETA_ESTADO_FORMAL: Record<EstadoDocumentoFormal, string> = {
  borrador: "BORRADOR",
  en_revision: "EN REVISIÓN",
  aprobado: "APROBADO / VIGENTE"
};

export type RolCelda = "normal" | "etiqueta" | "encabezado";
export type CeldaFormal = { texto: string; rol?: RolCelda; alineacion?: "left" | "center" | "right" };
export type FilaFormal = { celdas: CeldaFormal[] };

export type BloqueFormal =
  | { tipo: "titulo"; etiqueta: string; titulo: string }
  | { tipo: "seccion"; titulo: string; nota?: string }
  | { tipo: "subseccion"; titulo: string; nota?: string }
  | { tipo: "parrafo"; texto: string; cursiva?: boolean }
  | { tipo: "tabla"; encabezados: string[]; pesos?: number[]; filas: FilaFormal[] }
  | { tipo: "firmas"; firmantes: FirmanteFormal[] };

export type ElementoFormal =
  | { tipo: "rectangulo"; x: number; y: number; ancho: number; alto: number; relleno: string | null; borde: string | null; grosorBorde: number }
  | { tipo: "texto"; x: number; y: number; ancho: number; alto: number; texto: string; tamano: number; negrita: boolean; cursiva: boolean; alineacion: "left" | "center" | "right"; color: string }
  | { tipo: "imagen"; activoId: string; x: number; y: number; ancho: number; alto: number };

export type PaginaFormal = { ancho: number; alto: number; elementos: ElementoFormal[] };

export type CajaControlFormal = {
  codigoFormato?: string;
  version?: string;
  vigencia?: string;
  estado?: string;
};

export type PieFormal = {
  referencia?: string;
  leyenda?: string;
  mostrarPaginacion: boolean;
};

export type DocumentoFormal = {
  id: string;
  nivel: NivelDiseno;
  titulo: string;
  cabecera: [string, string, string];
  logo: ActivoMarca | null;
  logoSecundario: ActivoMarca | null;
  tamanoLogo?: TamanoLogoFormal;
  membrete: ActivoMarca | null;
  cajaControl?: CajaControlFormal | null;
  pie?: PieFormal;
  bloques: BloqueFormal[];
};

export function identidadInstitucionalPorDefecto(): IdentidadInstitucional {
  return {
    institucion: "",
    facultad: "",
    departamento: "",
    leyendaPieDefault: "",
    tamanoLogo: "mediano"
  };
}

export function firmantesSugeridosPorNivel(nivel: NivelDiseno): FirmanteFormal[] {
  if (nivel === "macro") {
    return [
      { id: "firm_macro_1", rol: "Elaboró / Revisó", nombre: "", cargo: "Vicerrectoría Académica / Comité Institucional" },
      { id: "firm_macro_2", rol: "Aprobó", nombre: "", cargo: "Rectoría / Consejo Universitario" }
    ];
  }
  if (nivel === "meso") {
    return [
      { id: "firm_meso_1", rol: "Elaboró / Revisó", nombre: "", cargo: "Comité Curricular del Programa / Coordinación" },
      { id: "firm_meso_2", rol: "Aprobó", nombre: "", cargo: "Decanatura / Consejo de Facultad" }
    ];
  }
  return [
    { id: "firm_micro_1", rol: "Elaboró", nombre: "", cargo: "Docente titular" },
    { id: "firm_micro_2", rol: "Revisó", nombre: "", cargo: "Coordinador de área" },
    { id: "firm_micro_3", rol: "Aprobó", nombre: "", cargo: "Director de Programa / Jefe de Departamento" }
  ];
}

export function configFormalPorDefecto(
  nivel: NivelDiseno,
  documentoId: string,
  proyecto: ProyectoCurricular,
  identidad?: IdentidadInstitucional
): ConfigDocumentoFormal {
  const marcoDoc = nivel === "macro" ? proyecto.marcos.find((m) => m.id === documentoId) ?? null : null;
  const programaDoc = nivel === "meso" ? proyecto.programas.find((p) => p.id === documentoId) ?? null : null;
  const asigDoc = nivel === "micro" ? proyecto.asignaturas.find((a) => a.id === documentoId) ?? null : null;
  const micro = asigDoc?.microcurriculo ?? null;
  const marco =
    marcoDoc ??
    (programaDoc
      ? marcoVinculado(proyecto, programaDoc.id)
      : marcoVinculado(proyecto, asigDoc?.programaId ?? null));

  const vigenciaMarco = marco?.vigencia
    ? [marco.vigencia.desde, marco.vigencia.hasta].filter(Boolean).join(" – ")
    : "";
  const estadoBase: EstadoDocumentoFormal =
    marcoDoc?.estado === "vigente" || programaDoc?.estado === "vigente" ? "aprobado" : "borrador";
  const referenciaPie =
    nivel === "macro"
      ? marcoDoc?.nombre.trim() || "Marco institucional"
      : nivel === "meso"
        ? [programaDoc?.codigo?.trim(), programaDoc?.nombre.trim()].filter(Boolean).join(" · ") || "Programa académico"
        : [micro?.ident.codigo?.trim(), micro?.ident.asignatura?.trim()].filter((x) => x && x !== POR_DEFINIR).join(" · ") || "Microcurrículo";

  const datoNormativoEtiqueta =
    nivel === "macro"
      ? "Acuerdo / Acta / Resolución"
      : nivel === "meso"
        ? "Registro oficial / RVOE"
        : "Fecha de socialización";

  return {
    id: `formal:${nivel}:${documentoId}`,
    nivel,
    documentoId,
    secciones: {
      logoPrincipal: true,
      logoSecundario: false,
      membretePortada: true,
      codigoFormato: false,
      controlVersiones: true,
      estadoDocumento: true,
      historialCambios: nivel !== "micro",
      datoNormativo: nivel !== "micro",
      cuadroFirmas: true,
      paginacionPie: true,
      referenciaPie: true,
      leyendaPie: false
    },
    codigoFormato: "",
    versionDocumento: marcoDoc?.version.trim() || "v1.0",
    estadoDocumento: estadoBase,
    fechaElaboracion: "",
    fechaActualizacion: "",
    periodoVigencia: vigenciaMarco,
    ubicacionHistorial: "final",
    historialCambios: [],
    datoNormativoEtiqueta,
    datoNormativoValor: "",
    firmantes: firmantesSugeridosPorNivel(nivel),
    referenciaPie,
    leyendaPie: identidad?.leyendaPieDefault ?? proyecto.identidadInstitucional?.leyendaPieDefault ?? ""
  };
}

function dato(value: unknown): string {
  if (typeof value === "number") return String(value);
  if (typeof value !== "string") return POR_DEFINIR;
  return value.trim() || POR_DEFINIR;
}

function fila(...values: Array<string | number>): FilaFormal {
  return {
    celdas: values.map((value, index) => ({
      texto: dato(value),
      rol: index === 0 ? "etiqueta" : "normal"
    }))
  };
}

function marcoVinculado(proyecto: ProyectoCurricular, programaId: string | null): MarcoEducativoInstitucional | null {
  if (!programaId) return null;
  const vinculo = proyecto.vinculosProgramaMarco.find(
    (v) => v.programaId === programaId && v.principal && v.estado === "activo"
  );
  return vinculo ? proyecto.marcos.find((m) => m.id === vinculo.marcoId) ?? null : null;
}

/** Devuelve el id del Marco institucional que rige al documento dado, o null si es independiente. */
export function marcoIdDeDocumentoFormal(
  proyecto: ProyectoCurricular,
  nivel: NivelDiseno,
  documentoId: string
): string | null {
  if (nivel === "macro") {
    return proyecto.marcos.some((m) => m.id === documentoId) ? documentoId : null;
  }
  const programaId =
    nivel === "meso"
      ? documentoId
      : (proyecto.asignaturas.find((a) => a.id === documentoId)?.programaId ?? null);
  return marcoVinculado(proyecto, programaId)?.id ?? null;
}

/** Identidad institucional vigente para un documento formal (específica del marco o global por defecto). */
export function identidadDeDocumentoFormal(
  proyecto: ProyectoCurricular,
  nivel: NivelDiseno,
  documentoId: string
): IdentidadInstitucional {
  const marcoId = marcoIdDeDocumentoFormal(proyecto, nivel, documentoId);
  if (marcoId && proyecto.identidadesPorMarco?.[marcoId]) {
    return proyecto.identidadesPorMarco[marcoId];
  }
  return proyecto.identidadInstitucional ?? identidadInstitucionalPorDefecto();
}

function programaVinculado(proyecto: ProyectoCurricular, programaId: string | null): ProgramaAcademico | null {
  return programaId ? proyecto.programas.find((p) => p.id === programaId) ?? null : null;
}

function citasTexto(afirmacion: AfirmacionCurricular, fuentes: FuenteCurricular[]): string {
  if (!afirmacion.citas.length) return "Sin cita registrada";
  return afirmacion.citas.map((cita) => {
    const fuente = fuentes.find((f) => f.id === cita.fuenteId);
    if (!fuente) return "Fuente no localizada";
    const localizador = [cita.localizador, cita.seccion, cita.pagina !== undefined ? `p. ${cita.pagina}` : ""].filter(Boolean);
    return `${fuente.titulo}${localizador.length ? ` · ${localizador.join(" · ")}` : ""}`;
  }).join("\n");
}

function estadoTexto(estado: AfirmacionCurricular["estado"]): string {
  if (estado === "confirmado_por_docente") return "Confirmada por docente";
  if (estado === "contrastado_con_fuente") return "Contrastada con fuente";
  return "Pendiente de confirmación";
}

function origenTexto(origen: AfirmacionCurricular["origen"]): string {
  if (origen === "docente") return "Del docente";
  if (origen === "documento") return "De documento";
  if (origen === "sugerencia_IA") return "Sugerencia de IA";
  return "Derivada";
}

function filasAfirmaciones(items: AfirmacionCurricular[], fuentes: FuenteCurricular[], etiqueta: string): FilaFormal[] {
  if (!items.length) return [fila("—", POR_DEFINIR, "Pendiente", "—", "Sin cita registrada")];
  return items.map((item, index) => ({
    celdas: [
      { texto: `${etiqueta} ${String(index + 1).padStart(2, "0")}` },
      { texto: dato(item.texto) },
      { texto: estadoTexto(item.estado) },
      { texto: origenTexto(item.origen) },
      { texto: citasTexto(item, fuentes) }
    ]
  }));
}

function etiquetas(nivel: NivelDiseno) {
  if (nivel === "macro") return { tipo: "MARCO EDUCATIVO INSTITUCIONAL", cabecera: "DOCUMENTO DE MARCO" };
  if (nivel === "meso") return { tipo: "PROGRAMA ACADÉMICO", cabecera: "DOCUMENTO DE PROGRAMA" };
  return { tipo: "UNIDAD DE COMPETENCIA", cabecera: "MICROCURRÍCULO" };
}

function activosDe(kit: BrandKit) {
  return {
    logo: kit.activos.find((a) => a.tipo === "logo") ?? null,
    logoSecundario: kit.activos.find((a) => a.tipo === "logo_secundario") ?? null,
    membrete: kit.activos.find((a) => a.tipo === "membrete") ?? null
  };
}

function bloquesControl(config: ConfigDocumentoFormal): BloqueFormal[] {
  const { secciones } = config;
  const pares: Array<[string, string]> = [];
  if (secciones.codigoFormato) pares.push(["Código de formato", config.codigoFormato.trim() || POR_DEFINIR]);
  if (secciones.controlVersiones) {
    pares.push(["Versión", config.versionDocumento.trim() || "v1.0"]);
    pares.push(["Vigencia", config.periodoVigencia.trim() || POR_DEFINIR]);
    pares.push(["Fecha de elaboración", config.fechaElaboracion.trim() || POR_DEFINIR]);
    pares.push(["Última actualización", config.fechaActualizacion.trim() || POR_DEFINIR]);
  }
  if (secciones.estadoDocumento) pares.push(["Estado del documento", ETIQUETA_ESTADO_FORMAL[config.estadoDocumento]]);
  if (secciones.datoNormativo) {
    pares.push([config.datoNormativoEtiqueta.trim() || "Referencia normativa", config.datoNormativoValor.trim() || POR_DEFINIR]);
  }
  if (!pares.length) return [];

  const filas: FilaFormal[] = [];
  for (let i = 0; i < pares.length; i += 2) {
    const a = pares[i];
    const b = pares[i + 1];
    filas.push({
      celdas: [
        { texto: a[0], rol: "etiqueta" },
        { texto: a[1], rol: "normal" },
        { texto: b ? b[0] : "—", rol: "etiqueta" },
        { texto: b ? b[1] : "—", rol: "normal" }
      ]
    });
  }
  return [
    { tipo: "seccion", titulo: "CONTROL DOCUMENTAL Y VIGENCIA" },
    { tipo: "tabla", encabezados: ["Campo", "Valor", "Campo", "Valor"], pesos: [0.22, 0.28, 0.22, 0.28], filas }
  ];
}

function bloquesHistorial(config: ConfigDocumentoFormal): BloqueFormal[] {
  if (!config.secciones.historialCambios) return [];
  const filas: FilaFormal[] = config.historialCambios.length
    ? config.historialCambios.map((c) => ({
        celdas: [
          { texto: c.version.trim() || "—", alineacion: "center" },
          { texto: c.fecha.trim() || "—", alineacion: "center" },
          { texto: c.descripcion.trim() || POR_DEFINIR },
          { texto: c.responsable.trim() || POR_DEFINIR }
        ]
      }))
    : [{ celdas: [{ texto: config.versionDocumento.trim() || "v1.0", alineacion: "center" }, { texto: config.fechaElaboracion.trim() || "—", alineacion: "center" }, { texto: "Sin cambios registrados todavía" }, { texto: "—" }] }];

  return [
    { tipo: "seccion", titulo: "HISTORIAL DE CAMBIOS" },
    { tipo: "tabla", encabezados: ["Versión", "Fecha", "Descripción del cambio", "Responsable"], pesos: [0.11, 0.14, 0.51, 0.24], filas }
  ];
}

function bloquesFirmas(config: ConfigDocumentoFormal): BloqueFormal[] {
  if (!config.secciones.cuadroFirmas || config.firmantes.length === 0) return [];
  return [
    { tipo: "seccion", titulo: "VALIDACIÓN Y FIRMAS" },
    { tipo: "firmas", firmantes: config.firmantes }
  ];
}

function construirCabecera(
  identidad: IdentidadInstitucional,
  emisorFallback: string,
  tipoCabecera: string,
  subtituloDoc: string
): [string, string, string] {
  const institucion = identidad.institucion.trim() || emisorFallback.trim() || "DOCUMENTO ACADÉMICO";
  const unidad = [identidad.facultad.trim(), identidad.departamento.trim()].filter(Boolean).join(" · ");
  if (unidad) {
    return [institucion, unidad, `${tipoCabecera} · ${subtituloDoc}`];
  }
  return [institucion, tipoCabecera, subtituloDoc];
}

function construirCajaControl(config: ConfigDocumentoFormal): CajaControlFormal | null {
  const { secciones } = config;
  const caja: CajaControlFormal = {};
  if (secciones.codigoFormato) caja.codigoFormato = config.codigoFormato.trim() || POR_DEFINIR;
  if (secciones.controlVersiones) {
    caja.version = config.versionDocumento.trim() || "v1.0";
    if (config.periodoVigencia.trim()) caja.vigencia = config.periodoVigencia.trim();
  }
  if (secciones.estadoDocumento) caja.estado = ETIQUETA_ESTADO_FORMAL[config.estadoDocumento];
  return Object.keys(caja).length > 0 ? caja : null;
}

function construirPie(config: ConfigDocumentoFormal, tituloFallback: string): PieFormal {
  return {
    mostrarPaginacion: config.secciones.paginacionPie,
    ...(config.secciones.referenciaPie ? { referencia: config.referenciaPie.trim() || tituloFallback } : {}),
    ...(config.secciones.leyendaPie && config.leyendaPie.trim() ? { leyenda: config.leyendaPie.trim() } : {})
  };
}

/** Produce estructura formal por nivel; el PDF y la vista usan estos mismos bloques. */
export function construirDocumentoFormal(
  proyecto: ProyectoCurricular,
  nivel: NivelDiseno,
  documentoId: string,
  kit: BrandKit,
  configOverride?: ConfigDocumentoFormal,
  identidadOverride?: IdentidadInstitucional
): DocumentoFormal {
  const fuentes = proyecto.fuentesCurriculares ?? [];
  const tipo = etiquetas(nivel);
  const assets = activosDe(kit);
  const identidad = identidadOverride ?? identidadDeDocumentoFormal(proyecto, nivel, documentoId);
  const config =
    configOverride ??
    proyecto.configuracionesFormales?.find((c) => c.nivel === nivel && c.documentoId === documentoId) ??
    configFormalPorDefecto(nivel, documentoId, proyecto, identidad);

  const logo = config.secciones.logoPrincipal ? assets.logo : null;
  const logoSecundario = config.secciones.logoSecundario ? assets.logoSecundario : null;
  const membrete = config.secciones.membretePortada ? assets.membrete : null;
  const cajaControl = construirCajaControl(config);

  const control = bloquesControl(config);
  const historialInicio = config.ubicacionHistorial === "inicio" ? bloquesHistorial(config) : [];
  const historialFinal = config.ubicacionHistorial === "final" ? bloquesHistorial(config) : [];
  const firmas = bloquesFirmas(config);

  if (nivel === "macro") {
    const marco = proyecto.marcos.find((m) => m.id === documentoId) ?? null;
    const titulo = dato(marco?.nombre);
    const blocks: BloqueFormal[] = [
      { tipo: "titulo", etiqueta: tipo.tipo, titulo },
      ...control,
      ...historialInicio,
      { tipo: "seccion", titulo: "DATOS GENERALES" },
      { tipo: "tabla", encabezados: ["Campo", "Información"], pesos: [0.24, 0.76], filas: [
        fila("Nombre del marco", titulo),
        fila("Emisor", marco?.emisor ?? POR_DEFINIR),
        fila("Versión", marco?.version ?? POR_DEFINIR),
        fila("Vigencia desde", marco?.vigencia?.desde ?? POR_DEFINIR),
        fila("Vigencia hasta", marco?.vigencia?.hasta ?? POR_DEFINIR),
        fila("Estado", marco?.estado ?? POR_DEFINIR)
      ] },
      { tipo: "seccion", titulo: "PRINCIPIOS INSTITUCIONALES" },
      { tipo: "tabla", encabezados: ["Código", "Afirmación", "Estado", "Origen", "Fuente y localizador"], pesos: [0.13, 0.35, 0.16, 0.12, 0.24], filas: filasAfirmaciones(marco?.principios ?? [], fuentes, "Principio") },
      { tipo: "seccion", titulo: "ORIENTACIONES INSTITUCIONALES" },
      { tipo: "tabla", encabezados: ["Código", "Afirmación", "Estado", "Origen", "Fuente y localizador"], pesos: [0.13, 0.35, 0.16, 0.12, 0.24], filas: filasAfirmaciones(marco?.afirmaciones ?? [], fuentes, "Orientación") },
      { tipo: "seccion", titulo: "FUENTES CURRICULARES" },
      { tipo: "tabla", encabezados: ["Fuente", "Emisor", "Tipo", "Año", "Identificador / archivo"], pesos: [0.30, 0.21, 0.18, 0.09, 0.22], filas: fuentes.length
        ? fuentes.map((f) => fila(f.titulo, f.emisor ?? POR_DEFINIR, f.tipo.replaceAll("_", " "), f.anio ?? POR_DEFINIR, f.identificador ?? f.nombreArchivo ?? POR_DEFINIR))
        : [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)] },
      ...historialFinal,
      ...firmas
    ];
    return {
      id: `formal_macro_${documentoId}`,
      nivel,
      titulo,
      cabecera: construirCabecera(identidad, marco?.emisor ?? "", tipo.cabecera, titulo),
      logo,
      logoSecundario,
      tamanoLogo: identidad.tamanoLogo ?? "mediano",
      membrete,
      cajaControl,
      pie: construirPie(config, titulo),
      bloques: blocks
    };
  }

  if (nivel === "meso") {
    const programa = proyecto.programas.find((p) => p.id === documentoId) ?? null;
    const titulo = dato(programa?.nombre);
    const marco = marcoVinculado(proyecto, programa?.id ?? null);
    const alineaciones = proyecto.alineaciones.filter((a) =>
      a.destino.tipo === "resultado_programa" && a.destino.contextoId === programa?.id && a.origen.tipo === "principio_marco"
    );
    const principiosPorResultado = new Map<string, string[]>();
    for (const a of alineaciones) {
      const principio = marco?.principios.find((p) => p.id === a.origen.id);
      if (principio) principiosPorResultado.set(a.destino.id, [...(principiosPorResultado.get(a.destino.id) ?? []), principio.texto]);
    }
    const resultados: FilaFormal[] = programa?.resultadosPrograma.length
      ? programa.resultadosPrograma.map((r, i) => ({
          celdas: [
            { texto: `RP${String(i + 1).padStart(2, "0")}`, alineacion: "center" },
            { texto: dato(r.texto) },
            { texto: estadoTexto(r.estado) },
            { texto: origenTexto(r.origen) },
            { texto: (principiosPorResultado.get(r.id) ?? []).join("\n") || "Sin alineación registrada" },
            { texto: citasTexto(r, fuentes) }
          ]
        }))
      : [fila("—", POR_DEFINIR, "Pendiente", "—", "Sin alineación registrada", "Sin cita registrada")];
    const blocks: BloqueFormal[] = [
      { tipo: "titulo", etiqueta: tipo.tipo, titulo },
      ...control,
      ...historialInicio,
      { tipo: "seccion", titulo: "DATOS GENERALES" },
      { tipo: "tabla", encabezados: ["Campo", "Información"], pesos: [0.24, 0.76], filas: [
        fila("Programa académico", titulo),
        fila("Código", programa?.codigo ?? POR_DEFINIR),
        fila("Estado", programa?.estado ?? POR_DEFINIR),
        fila("Marco principal", marco?.nombre ?? "Sin marco vinculado"),
        fila("Emisor del marco", marco?.emisor ?? POR_DEFINIR)
      ] },
      { tipo: "seccion", titulo: "PERFIL DE INGRESO" },
      { tipo: "tabla", encabezados: ["Código", "Afirmación", "Estado", "Origen", "Fuente y localizador"], pesos: [0.13, 0.35, 0.16, 0.12, 0.24], filas: filasAfirmaciones(programa?.perfilIngreso ?? [], fuentes, "Ingreso") },
      { tipo: "seccion", titulo: "PERFIL DE EGRESO" },
      { tipo: "tabla", encabezados: ["Código", "Afirmación", "Estado", "Origen", "Fuente y localizador"], pesos: [0.13, 0.35, 0.16, 0.12, 0.24], filas: filasAfirmaciones(programa?.perfilEgreso ?? [], fuentes, "Egreso") },
      { tipo: "seccion", titulo: "RESULTADOS DEL PROGRAMA Y ALINEACIÓN" },
      { tipo: "tabla", encabezados: ["Código", "Resultado", "Estado", "Origen", "Principios vinculados", "Fuente y localizador"], pesos: [0.07, 0.27, 0.14, 0.11, 0.21, 0.20], filas: resultados },
      ...historialFinal,
      ...firmas
    ];
    const subtitulo = `${titulo}${programa?.codigo ? ` · ${programa.codigo}` : ""}`;
    return {
      id: `formal_meso_${documentoId}`,
      nivel,
      titulo,
      cabecera: construirCabecera(identidad, marco?.emisor ?? "", tipo.cabecera, subtitulo),
      logo,
      logoSecundario,
      tamanoLogo: identidad.tamanoLogo ?? "mediano",
      membrete,
      cajaControl,
      pie: construirPie(config, titulo),
      bloques: blocks
    };
  }

  const asignatura = proyecto.asignaturas.find((a) => a.id === documentoId) ?? null;
  const micro: Microcurriculo | null = asignatura?.microcurriculo ?? null;
  const programa = programaVinculado(proyecto, asignatura?.programaId ?? null);
  const marco = marcoVinculado(proyecto, programa?.id ?? null);
  const titulo = dato(micro?.ident.asignatura);
  const objetivos: FilaFormal[] = [];
  (micro?.objetivos.generales ?? []).forEach((o) => objetivos.push(fila("General", o)));
  (micro?.objetivos.especificas ?? []).forEach((o) => objetivos.push(fila("Específico", o)));
  if (!objetivos.length) objetivos.push(fila(POR_DEFINIR, POR_DEFINIR));
  const contenido: FilaFormal[] = micro?.contenido.unidades.length
    ? micro.contenido.unidades.map((u) => fila(
        `Unidad ${u.numero}: ${u.titulo}`,
        (u.temas ?? []).map((t) => [t.nombre, ...(t.subtemas ?? [])].filter(Boolean).join("\n  · ")).join("\n") || POR_DEFINIR,
        (u.resultadosAprendizaje ?? []).map((r) => r.texto).join("\n") || POR_DEFINIR
      ))
    : [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)];
  const blocks: BloqueFormal[] = [
    { tipo: "titulo", etiqueta: tipo.tipo, titulo },
    ...control,
    ...historialInicio,
    { tipo: "seccion", titulo: "DATOS DE IDENTIFICACIÓN" },
    { tipo: "tabla", encabezados: ["Campo", "Información"], pesos: [0.24, 0.76], filas: [
      fila("Unidad de competencia", titulo),
      fila("Folio", micro?.folio ?? POR_DEFINIR),
      fila("Código", micro?.ident.codigo ?? POR_DEFINIR),
      fila("Programa académico", programa?.nombre ?? micro?.ident.programa ?? POR_DEFINIR),
      fila("Semestre", micro?.ident.semestre ?? POR_DEFINIR),
      fila("Créditos", micro?.ident.creditos ?? 0),
      fila("Horas teóricas", micro?.ident.horas.teoricas ?? 0),
      fila("Horas prácticas", micro?.ident.horas.practicas ?? 0),
      fila("Horas independientes", micro?.ident.horas.independientes ?? 0),
      fila("Prerrequisitos", micro?.ident.prerrequisitos.filter(Boolean).join("; ") || POR_DEFINIR),
      fila("Marco principal", marco?.nombre ?? "Sin marco vinculado")
    ] },
    { tipo: "seccion", titulo: "JUSTIFICACIÓN" },
    { tipo: "parrafo", texto: dato(micro?.justificacion) },
    { tipo: "seccion", titulo: "OBJETIVOS GENERALES Y ESPECÍFICOS" },
    { tipo: "tabla", encabezados: ["Tipo", "Objetivo"], pesos: [0.20, 0.80], filas: objetivos },
    { tipo: "seccion", titulo: "CONTENIDO TEMÁTICO Y RESULTADOS DE APRENDIZAJE" },
    { tipo: "tabla", encabezados: ["Unidad", "Temas y subtemas", "Resultados de aprendizaje"], pesos: [0.22, 0.43, 0.35], filas: contenido },
    { tipo: "seccion", titulo: "SECUENCIA DIDÁCTICA" }
  ];
  const sesiones = [...(micro?.secuencia.sesiones ?? [])].sort((a, b) => a.numero - b.numero);
  if (!sesiones.length) blocks.push({ tipo: "tabla", encabezados: ["Sesión", "Unidad", "Fase", "Docente", "Estudiante", "Recursos"], pesos: [0.07, 0.08, 0.12, 0.25, 0.25, 0.23], filas: [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)] });
  for (const sesion of sesiones) {
    blocks.push({ tipo: "subseccion", titulo: `Sesión ${sesion.numero} · Unidad ${sesion.unidad} · ${dato(sesion.tema)} · ${ETIQUETA_TIPO_SESION[sesion.tipo]} · ${sesion.duracionMin} min` });
    const fases: Array<[string, typeof sesion.inicio]> = [["Inicio", sesion.inicio], ["Desarrollo", sesion.desarrollo], ["Cierre", sesion.cierre]];
    const filasFases: FilaFormal[] = [];
    for (const [nombreFase, actividades] of fases) {
      if (!actividades.length) filasFases.push(fila(nombreFase, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR));
      else for (const actividad of actividades) filasFases.push(fila(nombreFase, actividad.docente, actividad.estudiante, actividad.recursos.join("; ") || POR_DEFINIR));
    }
    blocks.push({ tipo: "tabla", encabezados: ["Fase", "Docente", "Estudiante", "Recursos"], pesos: [0.12, 0.29, 0.29, 0.30], filas: filasFases });
  }
  blocks.push(
    { tipo: "subseccion", titulo: "TRABAJO INDEPENDIENTE" },
    { tipo: "tabla", encabezados: ["Unidad", "Actividad", "Esfuerzo", "Descripción y verificación"], pesos: [0.10, 0.24, 0.12, 0.54], filas: (micro?.secuencia.trabajosIndependientes ?? []).length
      ? (micro?.secuencia.trabajosIndependientes ?? []).map((t) => fila(`Unidad ${t.unidad}`, t.titulo, `${t.esfuerzoMin} min`, t.descripcion))
      : [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)] },
    { tipo: "seccion", titulo: "ESTRATEGIAS DIDÁCTICAS" },
    { tipo: "tabla", encabezados: ["Estrategia", "Descripción"], pesos: [0.27, 0.73], filas: micro?.metodologia.estrategias.length
      ? micro.metodologia.estrategias.map((e) => fila(e.nombre, e.descripcion))
      : [fila(POR_DEFINIR, POR_DEFINIR)] },
    { tipo: "seccion", titulo: "EVALUACIÓN" },
    { tipo: "tabla", encabezados: ["Corte", "Porcentaje", "Actividad", "Instrumento"], pesos: [0.18, 0.10, 0.46, 0.26], filas: [] }
  );
  const evaluationRows: FilaFormal[] = [];
  for (const corte of micro?.evaluacion.cortes ?? []) {
    if (!corte.actividades.length) evaluationRows.push(fila(corte.nombre, `${corte.porcentaje}%`, POR_DEFINIR, POR_DEFINIR));
    else for (const actividad of corte.actividades) evaluationRows.push({ celdas: [
      { texto: corte.nombre },
      { texto: `${corte.porcentaje}%`, alineacion: "center" },
      { texto: `${dato(actividad.nombre)}\n${dato(actividad.descripcion)}` },
      { texto: dato(actividad.instrumento) }
    ] });
  }
  const evaluationIndex = blocks.findIndex((b) => b.tipo === "tabla" && b.encabezados[0] === "Corte");
  if (evaluationIndex >= 0 && blocks[evaluationIndex].tipo === "tabla") {
    blocks[evaluationIndex] = { ...blocks[evaluationIndex], filas: evaluationRows.length ? evaluationRows : [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)] };
  }
  const raById = new Map((micro?.contenido.unidades ?? []).flatMap((u) => u.resultadosAprendizaje.map((ra) => [ra.id, `U${u.numero}: ${ra.texto}`] as const)));
  const alignmentRows = (micro?.evaluacion.cortes ?? []).flatMap((c) => c.actividades.map((a) => fila(
    a.nombre,
    a.mideIds.length ? a.mideIds.map((id) => raById.get(id) ?? `RA ${id}`).join("\n") : a.mide || POR_DEFINIR,
    a.herramientas.join("; ") || POR_DEFINIR
  )));
  blocks.push({ tipo: "tabla", encabezados: ["Actividad", "Resultados que mide", "Herramientas"], pesos: [0.30, 0.45, 0.25], filas: alignmentRows.length ? alignmentRows : [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)] });

  for (const [sectionTitle, referencias] of [
    ["REFERENCIAS BÁSICAS", micro?.bibliografia.obligatorias ?? []] as const,
    ["REFERENCIAS COMPLEMENTARIAS", micro?.bibliografia.complementarias ?? []] as const
  ]) {
    blocks.push(
      { tipo: "seccion", titulo: sectionTitle },
      { tipo: "tabla", encabezados: ["Autor", "Título y datos", "Año", "Edición", "ISBN", "Estado"], pesos: [0.17, 0.34, 0.08, 0.12, 0.15, 0.14], filas: referencias.length
        ? referencias.map((r) => fila(r.autor, `${r.titulo}${r.dato ? ` · ${r.dato}` : ""}`, r.anio, r.edicion, r.isbn, r.confirmada ? "Confirmada" : "Sugerida / pendiente"))
        : [fila(POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR, POR_DEFINIR)] }
    );
  }
  blocks.push(
    { tipo: "seccion", titulo: "RECURSOS" },
    { tipo: "tabla", encabezados: ["Recurso o herramienta"], pesos: [1], filas: micro?.bibliografia.recursos.length
      ? micro.bibliografia.recursos.map((r) => fila(r))
      : [fila(POR_DEFINIR)] },
    ...historialFinal,
    ...firmas
  );

  return {
    id: `formal_micro_${documentoId}`,
    nivel,
    titulo,
    cabecera: construirCabecera(identidad, marco?.emisor ?? "", tipo.cabecera, `${dato(micro?.ident.programa)} · ${titulo}`),
    logo,
    logoSecundario,
    tamanoLogo: identidad.tamanoLogo ?? "mediano",
    membrete,
    cajaControl,
    pie: construirPie(config, titulo),
    bloques: blocks
  };
}
