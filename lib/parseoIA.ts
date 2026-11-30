/**
 * DesignConia — utilidades compartidas de streaming y parseo JSON tolerante de la IA.
 */

import { esObjeto } from "./utilidades.ts";

/** Cuántas sugerencias clicables se muestran como máximo. */
export const SUGERENCIAS_MAX = 4;

const CLAVE_MENSAJE = /"mensaje"\s*:\s*"/;

/**
 * Lee incrementalmente el valor de la clave "mensaje" del JSON que aún se
 * está recibiendo para mostrar texto conversacional en streaming.
 */
export function extraerMensajeParcial(textoAcumulado: string): string {
  if (!textoAcumulado) return "";

  const m = CLAVE_MENSAJE.exec(textoAcumulado);
  if (!m) return "";

  let i = m.index + m[0].length;
  let salida = "";

  while (i < textoAcumulado.length) {
    const ch = textoAcumulado[i];
    if (ch === '"') return salida;

    if (ch !== "\\") {
      salida += ch;
      i++;
      continue;
    }

    if (i + 1 >= textoAcumulado.length) return salida;

    const esc = textoAcumulado[i + 1];
    switch (esc) {
      case "n": salida += "\n"; i += 2; break;
      case "t": salida += "\t"; i += 2; break;
      case "r": salida += "\r"; i += 2; break;
      case "b": salida += "\b"; i += 2; break;
      case "f": salida += "\f"; i += 2; break;
      case '"': salida += '"'; i += 2; break;
      case "\\": salida += "\\"; i += 2; break;
      case "/": salida += "/"; i += 2; break;
      case "u": {
        const hex = textoAcumulado.slice(i + 2, i + 6);
        if (hex.length < 4 || !/^[0-9a-fA-F]{4}$/.test(hex)) return salida;
        salida += String.fromCharCode(parseInt(hex, 16));
        i += 6;
        break;
      }
      default:
        return salida;
    }
  }
  return salida;
}

/** Quita vallas de código y se queda con el primer objeto balanceado. */
export function aislarObjeto(crudo: string): string {
  let t = crudo.trim();
  const valla = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(t);
  if (valla) t = valla[1].trim();

  const inicio = t.indexOf("{");
  if (inicio === -1) return t;

  let profundidad = 0;
  let enCadena = false;
  for (let i = inicio; i < t.length; i++) {
    const ch = t[i];
    if (enCadena) {
      if (ch === "\\") i++;
      else if (ch === '"') enCadena = false;
      continue;
    }
    if (ch === '"') enCadena = true;
    else if (ch === "{") profundidad++;
    else if (ch === "}") {
      profundidad--;
      if (profundidad === 0) return t.slice(inicio, i + 1);
    }
  }
  return t.slice(inicio);
}

/** Repara un JSON desbalanceado solo al final; devuelve null si el daño es interno. */
export function repararJSON(crudo: string): string | null {
  const t = crudo.trim();
  if (!t) return null;

  const pila: string[] = [];
  let enCadena = false;
  let salida = t;

  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (enCadena) {
      if (ch === "\\") i++;
      else if (ch === '"') enCadena = false;
      continue;
    }
    if (ch === '"') enCadena = true;
    else if (ch === "{" || ch === "[") pila.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") {
      if (pila[pila.length - 1] === ch) pila.pop();
      else return null;
    }
  }

  if (enCadena) salida += '"';
  salida = salida.replace(/,\s*$/, "");
  while (pila.length > 0) salida += pila.pop();

  try {
    JSON.parse(salida);
    return salida;
  } catch {
    return null;
  }
}

/** Interpreta la respuesta JSON de la IA o devuelve un motivo legible de fallo. */
export function parsearObjetoIA(
  crudo: string,
  meta?: { fin?: string | null; error?: string | null }
): { ok: true; datos: Record<string, unknown> } | { ok: false; motivo: string } {
  const fin = meta?.fin ?? null;
  if (!crudo || !crudo.trim()) {
    return {
      ok: false,
      motivo: meta?.error
        ? `El asistente reportó un error: ${meta.error}`
        : fin === "length"
          ? "El asistente agotó el presupuesto de tokens antes de escribir nada. Pide un alcance más pequeño."
          : "La IA devolvió una respuesta vacía. Vuelve a intentarlo."
    };
  }

  const aislado = aislarObjeto(crudo);
  let datos: unknown;
  try {
    datos = JSON.parse(aislado);
  } catch {
    const arreglado = repararJSON(aislado);
    if (arreglado === null) {
      return {
        ok: false,
        motivo:
          `La respuesta llegó incompleta o con JSON inválido${fin ? ` (finish_reason: ${fin})` : ""}. ` +
          "Reintenta; si se repite, pide una modificación más acotada."
      };
    }
    try {
      datos = JSON.parse(arreglado);
    } catch {
      return { ok: false, motivo: "La IA devolvió un JSON que no se pudo interpretar. Reintenta." };
    }
  }

  if (!esObjeto(datos)) {
    return { ok: false, motivo: "La IA devolvió un JSON que no es un objeto." };
  }
  return { ok: true, datos };
}
