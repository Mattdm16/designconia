/**
 * Utilidades HTTP compartidas por los route handlers de DesignConia:
 * comprobación de origen, límite de tasa en memoria y lectura acotada de JSON.
 */

type RegistroTasa = { conteo: number; reinicioEn: number };

const MAX_ENTRADAS_TASA = 5000;

function almacenTasa(): Map<string, RegistroTasa> {
  const g = globalThis as unknown as { __designconiaTasa?: Map<string, RegistroTasa> };
  if (!g.__designconiaTasa) g.__designconiaTasa = new Map();
  return g.__designconiaTasa;
}

/** Extrae una IP identificable del cliente para limitar ráfagas abusivas. */
export function ipCliente(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const primera = fwd.split(",")[0]?.trim();
    if (primera) return primera;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Limitador simple en memoria por proceso (ventana fija). Protege contra
 * ráfagas accidentales o abusos básicos en un despliegue de instancia única.
 */
export function permitirPorTasa(
  cubo: string,
  clave: string,
  maxPeticiones: number,
  ventanaMs: number
): boolean {
  const mapa = almacenTasa();
  const ahora = Date.now();
  if (mapa.size > 2000) {
    mapa.forEach((v, k) => {
      if (v.reinicioEn <= ahora) mapa.delete(k);
    });
  }
  const id = `${cubo}:${clave}`;
  const actual = mapa.get(id);
  if (!actual || actual.reinicioEn <= ahora) {
    if (!actual && mapa.size >= MAX_ENTRADAS_TASA) {
      const primero = mapa.keys().next().value;
      if (primero !== undefined) mapa.delete(primero);
    }
    mapa.set(id, { conteo: 1, reinicioEn: ahora + ventanaMs });
    return true;
  }
  if (actual.conteo >= maxPeticiones) return false;
  actual.conteo += 1;
  return true;
}

/**
 * Verifica que las peticiones POST con cabecera `Origin` provengan del mismo
 * host que atiende la aplicación (defensa CSRF básica para navegadores).
 */
export function esMismoOrigen(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

/**
 * Lee el cuerpo de una petición respetando un tope estricto de bytes antes de
 * parsear JSON, evitando cargar payloads arbitrariamente grandes en memoria.
 */
export async function leerJsonAcotado(
  req: Request,
  maxBytes: number
): Promise<{ ok: true; datos: unknown } | { ok: false; status: number; code: string; mensaje: string }> {
  const lenHeader = req.headers.get("content-length");
  if (lenHeader) {
    const len = Number(lenHeader);
    if (Number.isFinite(len) && len > maxBytes) {
      return {
        ok: false,
        status: 413,
        code: "cuerpo_grande",
        mensaje: "La petición supera el tamaño máximo permitido."
      };
    }
  }

  if (!req.body) {
    return { ok: false, status: 400, code: "cuerpo_invalido", mensaje: "El cuerpo de la petición está vacío." };
  }

  const lector = req.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await lector.cancel().catch(() => undefined);
        return {
          ok: false,
          status: 413,
          code: "cuerpo_grande",
          mensaje: "La petición supera el tamaño máximo permitido."
        };
      }
      trozos.push(value);
    }
  } catch {
    return {
      ok: false,
      status: 400,
      code: "cuerpo_invalido",
      mensaje: "No se pudo leer el cuerpo de la petición."
    };
  }

  const combinado = new Uint8Array(total);
  let offset = 0;
  for (const t of trozos) {
    combinado.set(t, offset);
    offset += t.byteLength;
  }

  try {
    const texto = new TextDecoder().decode(combinado);
    return { ok: true, datos: JSON.parse(texto) as unknown };
  } catch {
    return {
      ok: false,
      status: 400,
      code: "cuerpo_invalido",
      mensaje: "El cuerpo de la petición no es JSON válido."
    };
  }
}
