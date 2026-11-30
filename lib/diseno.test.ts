/**
 * Suite autónoma para el kit de marca institucional y compatibilidad de diseños V3.
 * Uso: node lib/diseno.test.ts
 */

import {
  brandKitPorDefecto,
  decodificarSvgDataUrl,
  esBrandKit,
  esDisenoDocumento,
  esSvgSeguro,
  tamanoActivosKit,
  TOPE_ACTIVO_BYTES,
  validarActivo,
  type DisenoDocumento
} from "./diseno.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

prueba("validarActivo filtra formato, vacío y peso", () => {
  assert(validarActivo("logo.png", "image/png", 2048).ok, "png válido pasa");
  assert(!validarActivo("doc.pdf", "application/pdf", 1024).ok, "pdf rechazado");
  assert(!validarActivo("vacio.png", "image/png", 0).ok, "archivo vacío rechazado");
  assert(!validarActivo("grande.png", "image/png", TOPE_ACTIVO_BYTES + 1).ok, "sobrepaso de 1 MB rechazado");
});

prueba("esSvgSeguro bloquea contenido activo y entidades XML ofuscadas", () => {
  assert(esSvgSeguro('<svg xmlns="http://www.w3.org/2000/svg"><circle cx="10" cy="10" r="8"/></svg>'), "svg limpio");
  assert(!esSvgSeguro('<svg><script>alert(1)</script></svg>'), "script bloqueado");
  assert(!esSvgSeguro('<svg onload="alert(1)"></svg>'), "onload bloqueado");
  assert(!esSvgSeguro('<svg><image href="https://evil.example/a.png"/></svg>'), "href externo bloqueado");
  assert(!esSvgSeguro('<svg>&#x3c;script&#x3e;alert(1)</script></svg>'), "entidades hex bloqueadas");
});

prueba("tamanoActivosKit suma pesos de activos", () => {
  const kit = brandKitPorDefecto();
  kit.activos.push(
    { id: "a", nombre: "1.png", tipo: "logo", mime: "image/png", dataUrl: "data:image/png;base64,AA==", tamanoBytes: 1200 },
    { id: "b", nombre: "2.png", tipo: "membrete", mime: "image/png", dataUrl: "data:image/png;base64,AA==", tamanoBytes: 800 }
  );
  assert(tamanoActivosKit(kit) === 2000, "suma exacta");
});

prueba("los guardas de BrandKit y DisenoDocumento aceptan válidos y rechazan basura", () => {
  const diseno: DisenoDocumento = {
    id: "dis_macro_m",
    nivel: "macro",
    documentoId: "m",
    nombre: "Diseño legado",
    plantillaId: "institucional-clasica",
    pagina: {
      tamano: "carta",
      orientacion: "vertical",
      margenesMm: { arriba: 20, abajo: 20, izq: 20, der: 20 },
      encabezadoTexto: "",
      pieTexto: "",
      mostrarNumeroPagina: true
    },
    encabezadoTexto: "",
    pieTexto: "",
    mostrarNumeroPagina: true,
    bloques: [{ id: "b1", tipo: "parrafo", zona: "cuerpo", texto: "Texto", visible: true }],
    actualizadoEn: "2026-11-28T00:00:00Z"
  };
  assert(esDisenoDocumento(diseno), "diseño legado V3 válido");
  assert(!esDisenoDocumento({ ...diseno, bloques: [{ id: "", tipo: "parrafo", zona: "cuerpo", visible: true }] }), "bloque sin id inválido");
  assert(!esDisenoDocumento({ ...diseno, nivel: "escuela" }), "nivel inválido");

  const kit = brandKitPorDefecto();
  assert(esBrandKit(kit), "kit por defecto válido");
  assert(!esBrandKit({ ...kit, activos: [{ id: "a" }] }), "activo incompleto inválido");
  assert(
    !esBrandKit({
      ...kit,
      activos: [{ id: "a", nombre: "x.png", tipo: "logo", mime: "image/png", dataUrl: "https://evil.example/x.png", tamanoBytes: 10 }]
    }),
    "URL externa en activo rechazada"
  );
  const svgMal = btoa('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert(
    !esBrandKit({
      ...kit,
      activos: [{ id: "a", nombre: "x.svg", tipo: "logo", mime: "image/svg+xml", dataUrl: `data:image/svg+xml;base64,${svgMal}`, tamanoBytes: 80 }]
    }),
    "SVG malicioso en base64 rechazado por esBrandKit"
  );
  const svgOk = btoa('<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>');
  assert(
    decodificarSvgDataUrl(`data:image/svg+xml;base64,${svgOk}`)?.includes("<svg"),
    "decodificarSvgDataUrl decodifica base64"
  );
  assert(
    esBrandKit({
      ...kit,
      activos: [{ id: "a", nombre: "ok.svg", tipo: "logo", mime: "image/svg+xml", dataUrl: `data:image/svg+xml;base64,${svgOk}`, tamanoBytes: 64 }]
    }),
    "SVG limpio en base64 aceptado por esBrandKit"
  );
});

let fallos = 0;
for (const caso of casos) {
  try {
    caso.fn();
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
  console.log(`\n${casos.length} prueba(s) pasaron.`);
}
