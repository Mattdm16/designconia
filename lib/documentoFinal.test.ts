/** Pruebas de la plantilla académica formal y su maquetación paginada. */

import {
  brandKitPorDefecto,
  type BrandKit,
  type NivelDiseno
} from "./diseno.ts";
import {
  configFormalPorDefecto,
  construirDocumentoFormal,
  maquetarDocumentoFormal,
  documentoFormalAPdf,
  identidadInstitucionalPorDefecto,
  TAMANO_LOGO_FORMAL_PT,
  type ImagenFormal
} from "./documentoFinal.ts";
import { normalizarMarco } from "./macro.ts";
import { normalizarPrograma } from "./meso.ts";
import { normalizarMicrocurriculo } from "./schema.ts";
import type { ProyectoCurricular } from "./proyecto.ts";

type Caso = { nombre: string; fn: () => void | Promise<void> };
const casos: Caso[] = [];
function prueba(nombre: string, fn: Caso["fn"]) { casos.push({ nombre, fn }); }
function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

const marco = normalizarMarco({
  id: "marco-1",
  nombre: "Modelo Educativo",
  emisor: "Universidad de Ejemplo",
  version: "2026",
  principios: [{ texto: "Aprendizaje situado.", origen: "docente" }],
  orientaciones: [{ texto: "Usar metodologías activas.", origen: "documento", citas: [{ fuenteId: "fuente-1", localizador: "capítulo 2" }] }]
});
const programa = normalizarPrograma({
  id: "programa-1",
  nombre: "Ingeniería de Software",
  codigo: "ISW-01",
  perfilIngreso: [{ texto: "Interés por resolver problemas.", origen: "docente" }],
  perfilEgreso: [{ texto: "Diseña sistemas de calidad.", origen: "docente" }],
  resultadosPrograma: [{ id: "rp-1", texto: "Modela soluciones de software.", origen: "docente" }]
});
const micro = normalizarMicrocurriculo({
  folio: "MC-01",
  ident: {
    asignatura: "Fundamentos de Software",
    codigo: "ISW-201",
    programa: "Ingeniería de Software",
    creditos: 4,
    horas: { teoricas: 32, practicas: 32, independientes: 64 },
    prerrequisitos: ["Introducción a la Programación"],
    semestre: "Tercer semestre"
  },
  justificacion: "La unidad introduce principios profesionales de construcción de software. ".repeat(60),
  objetivos: { generales: ["Aplicar el ciclo de vida del software."], especificas: ["Diseñar pruebas." ] },
  contenido: { unidades: [{ numero: 1, titulo: "Ciclo de vida", resultadosAprendizaje: [{ id: "ra-1", texto: "Distingue modelos." }], temas: [{ nombre: "Modelos", subtemas: ["Cascada", "Ágil"] }] }] },
  secuencia: {
    sesiones: [{ numero: 1, unidad: 1, tema: "Introducción", duracionMin: 90, tipo: "teorica", inicio: [{ docente: "Presenta objetivo", estudiante: "Comparte ideas", recursos: ["Pizarra"] }], desarrollo: [], cierre: [] }],
    trabajosIndependientes: [{ id: "ti-1", unidad: 1, titulo: "Ensayo", esfuerzoMin: 120, descripcion: "Analiza un caso." }]
  },
  metodologia: { estrategias: [{ nombre: "Taller", descripcion: "Práctica guiada." }] },
  evaluacion: { cortes: [{ nombre: "Corte 1", porcentaje: 100, actividades: [{ nombre: "Parcial", descripcion: "Aplicación", instrumento: "Rúbrica", mideIds: ["ra-1"], herramientas: ["GitHub"] }] }] },
  bibliografia: {
    obligatorias: [{ autor: "Brown et al.", titulo: "Language Models", dato: "OpenAI", anio: "2020", edicion: "1a", isbn: "", confirmada: true }],
    complementarias: [{ autor: "Mollick", titulo: "Practical AI", dato: "", anio: "2023", edicion: "1a", isbn: "", confirmada: false }],
    recursos: ["Plataforma de IA"]
  }
});
if (micro.bibliografia.obligatorias[0]) micro.bibliografia.obligatorias[0].confirmada = true;
const fuente = { id: "fuente-1", titulo: "Lineamiento institucional", tipo: "lineamiento" as const, emisor: "Universidad de Ejemplo" };
const proyecto: ProyectoCurricular = {
  id: "proyecto-1",
  nombre: "Proyecto de prueba",
  marcos: [marco],
  programas: [programa],
  asignaturas: [{ id: "asignatura-1", programaId: "programa-1", microcurriculo: micro, finalizado: false }],
  fuentesCurriculares: [fuente],
  vinculosProgramaMarco: [{ id: "vinculo-1", programaId: "programa-1", marcoId: "marco-1", vigencia: null, estado: "activo", principal: true }],
  alineaciones: [{ id: "alineacion-1", origen: { tipo: "principio_marco", id: marco.principios[0].id }, destino: { tipo: "resultado_programa", id: programa.resultadosPrograma[0].id, contextoId: "programa-1" }, estado: "aceptado" }],
  brandKits: [],
  disenos: []
};

function kitConMarca() {
  const kit = brandKitPorDefecto();
  return {
    ...kit,
    activos: [
      { id: "logo-1", nombre: "logo.jpg", tipo: "logo" as const, mime: "image/jpeg", dataUrl: "data:image/jpeg;base64,AA==", tamanoBytes: 20 },
      { id: "membrete-1", nombre: "membrete.jpg", tipo: "membrete" as const, mime: "image/jpeg", dataUrl: "data:image/jpeg;base64,AA==", tamanoBytes: 20 }
    ]
  };
}

prueba("los tres niveles usan Carta apaisada con margen formal", () => {
  for (const nivel of ["macro", "meso", "micro"] as const satisfies readonly NivelDiseno[]) {
    const id = nivel === "macro" ? "marco-1" : nivel === "meso" ? "programa-1" : "asignatura-1";
    const doc = construirDocumentoFormal(proyecto, nivel, id, brandKitPorDefecto());
    const pagina = maquetarDocumentoFormal(doc)[0];
    assert(pagina.ancho === 792 && pagina.alto === 612, `${nivel} debe ser Carta horizontal`);
    assert(doc.logo === null && doc.membrete === null, `${nivel} no inventa marca`);
  }
});

prueba("el encabezado, las bandas grises y las tablas se maquetan", () => {
  const doc = construirDocumentoFormal(proyecto, "micro", "asignatura-1", brandKitPorDefecto());
  const page = maquetarDocumentoFormal(doc)[0];
  const text = page.elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join(" ");
  assert(text.includes("Universidad de Ejemplo"), "la cabecera usa el emisor proporcionado por el proyecto");
  assert(text.includes("DATOS DE IDENTIFICACIÓN"), "incluye bandas de sección");
  assert(page.elementos.some((e) => e.tipo === "rectangulo" && e.relleno === "#D9D9D9"), "usa banda gris de tabla");
  assert(page.elementos.some((e) => e.tipo === "rectangulo" && e.borde === "#222222"), "usa rejilla fina");
});

prueba("la marca usa ranuras fijas: logo en todas las páginas y membrete solo en la primera", () => {
  const doc = construirDocumentoFormal(proyecto, "micro", "asignatura-1", kitConMarca());
  const pages = maquetarDocumentoFinalTest(doc);
  assert(pages.length > 1, "el micro de prueba pagina en varias hojas");
  const logos = pages.map((p) => p.elementos.filter((e) => e.tipo === "imagen" && e.activoId === "logo-1").length);
  const membretes = pages.map((p) => p.elementos.filter((e) => e.tipo === "imagen" && e.activoId === "membrete-1").length);
  assert(logos.every((n) => n === 1), "logo repetido por hoja");
  assert(membretes[0] === 1 && membretes.slice(1).every((n) => n === 0), "membrete solo en primera hoja");
});

prueba("Micro conserva identificación, objetivos separados, secuencia, citas y bibliografía", () => {
  const doc = construirDocumentoFormal(proyecto, "micro", "asignatura-1", brandKitPorDefecto());
  const content = JSON.stringify(doc.bloques).toLowerCase();
  for (const texto of ["horas teóricas", "prerrequisitos", "general", "específico", "secuencia", "inicio", "básicas", "complementarias", "confirmada"]) {
    assert(content.includes(texto.toLowerCase()), `incluye ${texto}`);
  }
});

prueba("Macro y Meso conservan fuentes, estado y alineación", () => {
  const macro = JSON.stringify(construirDocumentoFormal(proyecto, "macro", "marco-1", brandKitPorDefecto()).bloques);
  const meso = JSON.stringify(construirDocumentoFormal(proyecto, "meso", "programa-1", brandKitPorDefecto()).bloques);
  assert(macro.includes("Fuente y localizador"), "macro muestra respaldo de fuentes");
  assert(meso.includes("Principios vinculados"), "meso muestra trazabilidad al marco");
  assert(meso.includes("Aprendizaje situado"), "meso incluye el principio relacionado");
});

prueba("la maqueta repite cabecera y numeración cuando el contenido pagina", () => {
  const doc = construirDocumentoFormal(proyecto, "micro", "asignatura-1", brandKitPorDefecto());
  const pages = maquetarDocumentoFinalTest(doc);
  assert(pages.length > 1, "contenido extenso crea varias páginas");
  pages.forEach((page, i) => {
    const text = page.elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join(" ");
    assert(text.includes("MICROCURRÍCULO"), `cabecera repetida en ${i + 1}`);
    assert(text.includes(`Página ${i + 1} de ${pages.length}`), `folio de página ${i + 1}`);
  });
});

prueba("el PDF final tiene cabecera válida y Carta apaisada", () => {
  const doc = construirDocumentoFormal(proyecto, "macro", "marco-1", brandKitPorDefecto());
  const pdf = documentoFormalAPdf(doc, new Map<string, ImagenFormal>());
  const texto = new TextDecoder().decode(pdf);
  assert(texto.startsWith("%PDF-1.4"), "cabecera PDF");
  assert(texto.includes("/MediaBox [0 0 792 612]"), "MediaBox Carta horizontal");
  assert(texto.includes("Universidad de Ejemplo"), "contiene el emisor del encabezado");
});

prueba("identidad institucional, logo secundario y caja de control ISO responden a sus toggles", () => {
  const baseKit = brandKitPorDefecto();
  const svg = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Crect width='10' height='10'/%3E%3C/svg%3E";
  const kit: BrandKit = {
    ...baseKit,
    activos: [
      { id: "logo-1", tipo: "logo", nombre: "Logo U", mime: "image/svg+xml", dataUrl: svg, tamanoBytes: svg.length },
      { id: "logo-2", tipo: "logo_secundario", nombre: "Logo Facultad", mime: "image/svg+xml", dataUrl: svg, tamanoBytes: svg.length }
    ]
  };
  const identidad = {
    ...identidadInstitucionalPorDefecto(),
    institucion: "Universidad Nacional Autónoma",
    facultad: "Facultad de Ingeniería",
    departamento: "Depto. de Software"
  };
  const config = configFormalPorDefecto("macro", "marco-1", proyecto, identidad);
  config.secciones.logoPrincipal = true;
  config.secciones.logoSecundario = true;
  config.secciones.codigoFormato = true;
  config.secciones.controlVersiones = true;
  config.secciones.estadoDocumento = true;
  config.codigoFormato = "FOR-ACA-012";
  config.versionDocumento = "v2.1";
  config.estadoDocumento = "en_revision";
  config.periodoVigencia = "2026-2030";

  const doc = construirDocumentoFormal(proyecto, "macro", "marco-1", kit, config, identidad);
  const pages = maquetarDocumentoFormal(doc);
  const textos = pages[0].elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join("\n");
  const imagenes = pages[0].elementos.filter((e) => e.tipo === "imagen").map((e) => e.activoId);

  assert(imagenes.includes("logo-1") && imagenes.includes("logo-2"), "renderiza logo principal y secundario");
  assert(textos.includes("Universidad Nacional Autónoma"), "usa la institución configurada");
  assert(textos.includes("Facultad de Ingeniería · Depto. de Software"), "usa facultad y departamento");
  assert(textos.includes("FOR-ACA-012"), "muestra código de formato ISO");
  assert(textos.includes("v2.1"), "muestra versión de control");
  assert(textos.includes("EN REVISIÓN"), "muestra etiqueta de estado");
  assert(textos.includes("2026-2030"), "muestra vigencia");

  config.secciones.logoPrincipal = false;
  config.secciones.logoSecundario = false;
  config.secciones.codigoFormato = false;
  config.secciones.controlVersiones = false;
  config.secciones.estadoDocumento = false;
  const docApagado = construirDocumentoFormal(proyecto, "macro", "marco-1", kit, config, identidad);
  const pagesApagado = maquetarDocumentoFormal(docApagado);
  const textosApagado = pagesApagado[0].elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join("\n");
  const imagenesApagado = pagesApagado[0].elementos.filter((e) => e.tipo === "imagen");
  assert(imagenesApagado.length === 0, "oculta ambos logos al desactivarlos");
  assert(!textosApagado.includes("FOR-ACA-012") && !textosApagado.includes("EN REVISIÓN"), "oculta la caja de control al desactivarla");
});

prueba("cuadro de firmas soporta firmantes personalizados y puede ocultarse", () => {
  const config = configFormalPorDefecto("micro", "asig-1", proyecto);
  config.secciones.cuadroFirmas = true;
  config.firmantes = [
    { id: "f1", rol: "Elaboró", nombre: "Dra. Ana López", cargo: "Docente" },
    { id: "f2", rol: "Revisó", nombre: "Dr. Carlos Ruiz", cargo: "Coordinador" },
    { id: "f3", rol: "Avaló", nombre: "Mtra. Elena Soto", cargo: "Academia" },
    { id: "f4", rol: "Vo. Bo.", nombre: "Ing. Mario Díaz", cargo: "Secretaría" },
    { id: "f5", rol: "Aprobó", nombre: "Dr. Jorge Vera", cargo: "Dirección" }
  ];
  const doc = construirDocumentoFormal(proyecto, "micro", "asig-1", brandKitPorDefecto(), config);
  const pages = maquetarDocumentoFormal(doc);
  const todosTextos = pages.flatMap((p) => p.elementos.filter((e) => e.tipo === "texto").map((e) => e.texto)).join("\n");
  const lineasFirma = pages.flatMap((p) => p.elementos.filter((e) => e.tipo === "rectangulo" && Math.abs(e.alto - 0.6) < 0.01));

  assert(lineasFirma.length === 5, "dibuja 5 líneas de firma para 5 firmantes");
  assert(todosTextos.includes("Dra. Ana López") && todosTextos.includes("Dr. Jorge Vera"), "incluye los firmantes de ambas filas");

  config.secciones.cuadroFirmas = false;
  const docSinFirmas = construirDocumentoFormal(proyecto, "micro", "asig-1", brandKitPorDefecto(), config);
  const pagesSinFirmas = maquetarDocumentoFormal(docSinFirmas);
  const textosSinFirmas = pagesSinFirmas.flatMap((p) => p.elementos.filter((e) => e.tipo === "texto").map((e) => e.texto)).join("\n");
  assert(!textosSinFirmas.includes("Dra. Ana López") && !textosSinFirmas.includes("VALIDACIÓN Y FIRMAS"), "oculta firmas cuando está desactivado");
});

prueba("historial de cambios respeta visibilidad y ubicación inicio o final", () => {
  const config = configFormalPorDefecto("macro", "marco-1", proyecto);
  config.secciones.historialCambios = true;
  config.historialCambios = [{ id: "h1", version: "v1.1", fecha: "2026-11-26", descripcion: "Ajuste de competencias", responsable: "Comité Curricular" }];

  config.ubicacionHistorial = "inicio";
  const docInicio = construirDocumentoFormal(proyecto, "macro", "marco-1", brandKitPorDefecto(), config);
  const idxHistInicio = docInicio.bloques.findIndex((b) => b.tipo === "seccion" && b.titulo === "HISTORIAL DE CAMBIOS");
  const idxOrientInicio = docInicio.bloques.findIndex((b) => b.tipo === "seccion" && b.titulo === "ORIENTACIONES INSTITUCIONALES");
  assert(idxHistInicio >= 0 && idxOrientInicio > idxHistInicio, "ubica el historial al inicio antes de las orientaciones");

  config.ubicacionHistorial = "final";
  const docFinal = construirDocumentoFormal(proyecto, "macro", "marco-1", brandKitPorDefecto(), config);
  const idxHistFinal = docFinal.bloques.findIndex((b) => b.tipo === "seccion" && b.titulo === "HISTORIAL DE CAMBIOS");
  const idxOrientFinal = docFinal.bloques.findIndex((b) => b.tipo === "seccion" && b.titulo === "ORIENTACIONES INSTITUCIONALES");
  const idxFirmasFinal = docFinal.bloques.findIndex((b) => b.tipo === "firmas");
  assert(idxHistFinal > idxOrientFinal && idxFirmasFinal > idxHistFinal, "ubica el historial al final antes de las firmas");

  config.secciones.historialCambios = false;
  const docOculto = construirDocumentoFormal(proyecto, "macro", "marco-1", brandKitPorDefecto(), config);
  assert(!docOculto.bloques.some((b) => b.tipo === "seccion" && b.titulo === "HISTORIAL DE CAMBIOS"), "omite historial al desactivarlo");
});

prueba("pie de página configurable y PDF reflejan referencia, leyenda y paginación", () => {
  const config = configFormalPorDefecto("micro", "asig-1", proyecto);
  config.secciones.referenciaPie = true;
  config.secciones.leyendaPie = true;
  config.secciones.paginacionPie = true;
  config.secciones.codigoFormato = true;
  config.codigoFormato = "FOR-MIC-09";
  config.referenciaPie = "ISW-201 · Fundamentos";
  config.leyendaPie = "Documento controlado para uso academico";

  const doc = construirDocumentoFormal(proyecto, "micro", "asig-1", brandKitPorDefecto(), config);
  const pages = maquetarDocumentoFormal(doc);
  const textosP1 = pages[0].elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join("\n");
  assert(textosP1.includes("ISW-201 · Fundamentos"), "incluye referencia en pie");
  assert(textosP1.includes("Documento controlado para uso academico"), "incluye leyenda en pie");
  assert(textosP1.includes(`Página 1 de ${pages.length}`), "incluye paginación explícita");

  const pdfTexto = new TextDecoder().decode(documentoFormalAPdf(doc, new Map<string, ImagenFormal>()));
  assert(pdfTexto.startsWith("%PDF-1.4"), "PDF válido con configuración formal");
  assert(pdfTexto.includes("FOR-MIC-09") && pdfTexto.includes("Documento controlado para uso academico"), "PDF incluye código ISO y leyenda");

  config.secciones.paginacionPie = false;
  const pagesSinPag = maquetarDocumentoFormal(construirDocumentoFormal(proyecto, "micro", "asig-1", brandKitPorDefecto(), config));
  const textosSinPag = pagesSinPag[0].elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join("\n");
  assert(!textosSinPag.includes("Página 1 de"), "oculta paginación al desactivar paginacionPie");
});

prueba("tamaño configurable de logos varía en cabecera y evita solapamiento con el cuerpo", () => {
  const baseKit = brandKitPorDefecto();
  const svg = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Crect width='10' height='10'/%3E%3C/svg%3E";
  const kit: BrandKit = {
    ...baseKit,
    activos: [
      { id: "logo-1", tipo: "logo", nombre: "Logo U", mime: "image/svg+xml", dataUrl: svg, tamanoBytes: svg.length },
      { id: "logo-2", tipo: "logo_secundario", nombre: "Logo Facultad", mime: "image/svg+xml", dataUrl: svg, tamanoBytes: svg.length }
    ]
  };
  for (const preset of ["pequeno", "mediano", "grande", "destacado"] as const) {
    const identidad = { ...identidadInstitucionalPorDefecto(), tamanoLogo: preset };
    const config = configFormalPorDefecto("macro", "marco-1", proyecto, identidad);
    config.secciones.logoPrincipal = true;
    config.secciones.logoSecundario = true;
    const doc = construirDocumentoFormal(proyecto, "macro", "marco-1", kit, config, identidad);
    const page = maquetarDocumentoFormal(doc)[0];
    const imgs = page.elementos.filter((e) => e.tipo === "imagen");
    const esperado = TAMANO_LOGO_FORMAL_PT[preset];
    assert(imgs.length === 2, `debe dibujar ambos logos en ${preset}`);
    assert(imgs.every((img) => img.ancho === esperado && img.alto === esperado), `logos deben medir ${esperado}pt en ${preset}`);
    const maxYLogo = Math.max(...imgs.map((img) => img.y + img.alto));
    const primerRectCuerpo = page.elementos.find((e) => e.tipo === "rectangulo" && e.y >= 80);
    assert(primerRectCuerpo && primerRectCuerpo.y > maxYLogo, `el contenido no debe solaparse con el logo en ${preset}`);
  }
});

prueba("tablas de afirmaciones en Macro y Meso conservan las citas en sus 5 columnas", () => {
  const docMacro = construirDocumentoFormal(proyecto, "macro", "marco-1", brandKitPorDefecto());
  const pagesMacro = maquetarDocumentoFormal(docMacro);
  const textosMacro = pagesMacro.flatMap((p) => p.elementos.filter((e) => e.tipo === "texto").map((e) => e.texto)).join("\n");
  assert(textosMacro.includes("capítulo 2"), "Macro incluye el localizador de la cita en el documento maquetado");
  assert(textosMacro.includes("Orientación 01"), "Macro mantiene columna de código separada de la afirmación");
});

prueba("documentoFormalAPdf incrusta imágenes JPEG reales desde el mapa", () => {
  const baseKit = brandKitPorDefecto();
  const svg = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Crect width='20' height='20'/%3E%3C/svg%3E";
  const kit: BrandKit = {
    ...baseKit,
    activos: [{ id: "logo-1", tipo: "logo", nombre: "Logo U", mime: "image/svg+xml", dataUrl: svg, tamanoBytes: svg.length }]
  };
  const doc = construirDocumentoFormal(proyecto, "macro", "marco-1", kit);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const bytes = documentoFormalAPdf(doc, new Map([["logo-1", { bytes: jpeg, ancho: 120, alto: 60 }]]));
  const latin1 = new TextDecoder("latin1").decode(bytes);
  assert(latin1.startsWith("%PDF-1.4"), "emite PDF válido");
  assert(latin1.includes("/Subtype /Image") && latin1.includes("/Im1"), "incrusta el XObject JPEG");
});

prueba("identidadesPorMarco aísla la cabecera institucional entre marcos en un mismo proyecto", () => {
  const multi = JSON.parse(JSON.stringify(proyecto)) as typeof proyecto;
  multi.marcos.push({
    ...multi.marcos[0],
    id: "marco-2",
    nombre: "Marco Sostenible",
    emisor: "Instituto Horizonte",
    principios: [],
    afirmaciones: []
  });
  multi.identidadesPorMarco = {
    "marco-1": {
      ...identidadInstitucionalPorDefecto(),
      institucion: "Universidad Politécnica Uno"
    }
  };
  const doc1 = construirDocumentoFormal(multi, "macro", "marco-1", brandKitPorDefecto());
  const doc2 = construirDocumentoFormal(multi, "macro", "marco-2", brandKitPorDefecto());
  assert(doc1.cabecera[0] === "Universidad Politécnica Uno", "Marco 1 usa su identidad propia");
  assert(doc2.cabecera[0] === "Instituto Horizonte", "Marco 2 conserva su emisor propio sin heredar la institución de Marco 1");
});

/* La exportación y la vista llaman a la misma función pura de maquetación. */
function maquetarDocumentoFinalTest(doc: ReturnType<typeof construirDocumentoFormal>) {
  return maquetarDocumentoFormal(doc);
}

async function ejecutarPruebas() {
  let fallos = 0;
  for (const caso of casos) {
    try {
      await caso.fn();
      console.log(`✓ ${caso.nombre}`);
    } catch (error) {
      fallos++;
      console.error(`✗ ${caso.nombre}`);
      console.error(error instanceof Error ? error.message : String(error));
    }
  }
  if (fallos > 0) {
    console.error(`\n${fallos}/${casos.length} prueba(s) fallaron.`);
    process.exitCode = 1;
  } else {
    console.log(`\n${casos.length} pruebas pasaron.`);
  }
}

void ejecutarPruebas();
