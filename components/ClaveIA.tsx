"use client";

import { useEffect, useState } from "react";

import { Icono } from "@/components/Icono";
import type { EntradaConfigIA } from "@/hooks/useClaveIA";
import { leerClaveSesion, type ConfigIASesion } from "@/lib/clave";
import { normalizarClave } from "@/lib/errores";
import {
  normalizarModeloIA,
  obtenerProveedorIA,
  PROVEEDORES_IA,
  type ProveedorIAId
} from "@/lib/proveedorIA";

/**
 * Configuración de IA aportada por el docente (BYOK): proveedor, modelo,
 * URL opcional y API key. Vive solo en la memoria de la pestaña y en
 * sessionStorage: nunca se guarda en el proyecto ni en respaldos.
 */
export function ClaveIAPanel({
  hayClave,
  configGuardada,
  onGuardar,
  onBorrar
}: {
  /** true si ya hay una clave guardada para esta sesión. */
  hayClave: boolean;
  configGuardada?: ConfigIASesion | null;
  onGuardar: (config: EntradaConfigIA) => boolean | void;
  onBorrar: () => void;
}) {
  const [proveedor, setProveedor] = useState<ProveedorIAId>(
    () => configGuardada?.proveedor ?? "deepseek"
  );
  const [modelo, setModelo] = useState<string>(
    () =>
      configGuardada?.modelo ??
      obtenerProveedorIA(configGuardada?.proveedor ?? "deepseek")?.modeloPorDefecto ??
      "deepseek-chat"
  );
  const [urlBase, setUrlBase] = useState<string>(() => configGuardada?.urlBase ?? "");
  const [valor, setValor] = useState("");
  const [visible, setVisible] = useState(false);
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);

  useEffect(() => {
    if (!configGuardada) return;
    setProveedor(configGuardada.proveedor);
    setModelo(
      configGuardada.modelo ??
        obtenerProveedorIA(configGuardada.proveedor)?.modeloPorDefecto ??
        ""
    );
    setUrlBase(configGuardada.urlBase ?? "");
  }, [configGuardada]);

  const defProveedor = obtenerProveedorIA(proveedor) ?? PROVEEDORES_IA[0];
  const datalistId = `modelos-sugeridos-${proveedor}`;

  function cambiarProveedor(nuevo: ProveedorIAId) {
    setProveedor(nuevo);
    const def = obtenerProveedorIA(nuevo);
    if (def) {
      setModelo(def.modeloPorDefecto);
      if (nuevo !== "custom") setUrlBase("");
    }
    setResultado(null);
  }

  async function probar() {
    const candidata = normalizarClave(valor) || (hayClave ? (leerClaveSesion() ?? "") : "");
    if (!candidata) {
      setResultado("Escribe tu clave de API para probarla.");
      return;
    }
    if (proveedor === "custom" && !urlBase.trim()) {
      setResultado("Escribe la URL base compatible con OpenAI para probarla.");
      return;
    }
    const modeloLimpio = normalizarModeloIA(modelo) || defProveedor.modeloPorDefecto;
    if (proveedor === "custom" && !modeloLimpio) {
      setResultado("Escribe el nombre del modelo para probar la API personalizada.");
      return;
    }
    setProbando(true);
    setResultado(null);
    try {
      const headers: Record<string, string> = {
        "x-clave-ia": candidata,
        "x-proveedor-ia": proveedor
      };
      if (modeloLimpio) headers["x-modelo-ia"] = modeloLimpio;
      if (proveedor === "custom" && urlBase.trim()) headers["x-url-ia"] = urlBase.trim();

      const res = await fetch("/api/salud", {
        method: "POST",
        headers
      });
      const cuerpo = (await res.json()) as { conexion?: string; mensaje?: string; proveedor?: string; modelo?: string };
      setResultado(
        cuerpo.conexion === "ok"
          ? `Conexión válida (${cuerpo.proveedor ?? defProveedor.nombre} · ${cuerpo.modelo ?? modeloLimpio}). El asistente puede generar.`
          : (cuerpo.mensaje ?? "No se pudo comprobar la configuración.")
      );
    } catch {
      setResultado("No se pudo contactar al servidor para probar la clave.");
    } finally {
      setProbando(false);
    }
  }

  function guardar() {
    const limpia = normalizarClave(valor);
    if (!limpia && !hayClave) {
      setResultado("Escribe una clave válida antes de guardarla.");
      return;
    }
    if (proveedor === "custom" && !urlBase.trim()) {
      setResultado("Indica la URL base del proveedor personalizado.");
      return;
    }
    const modeloLimpio = normalizarModeloIA(modelo) || defProveedor.modeloPorDefecto;
    if (!modeloLimpio) {
      setResultado("Indica el identificador del modelo (p. ej. gpt-4o-mini).");
      return;
    }

    const ok = onGuardar({
      ...(limpia ? { clave: limpia } : {}),
      proveedor,
      modelo: modeloLimpio,
      ...(proveedor === "custom" ? { urlBase: urlBase.trim() } : {})
    });
    if (ok === false) {
      setResultado("No se pudo guardar la configuración ingresada.");
      return;
    }
    setValor("");
    setResultado(`Guardado para esta sesión: ${defProveedor.nombre} (${modeloLimpio}).`);
  }

  function borrar() {
    onBorrar();
    setValor("");
    setResultado("Configuración olvidada. El asistente usará la del servidor, si hay.");
  }

  return (
    <section
      aria-label="Clave y proveedor de IA"
      className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Icono nombre="llave" className="h-4 w-4 shrink-0 text-black/50" />
        <h2 className="font-display text-[13px] font-semibold tracking-tight">Clave y proveedor de IA</h2>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            hayClave ? "bg-rainfall/15 text-rainfall" : "bg-black/[0.04] text-black/55"
          }`}
        >
          {hayClave ? "guardada en esta sesión" : "sin clave propia"}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] leading-relaxed text-black/60">
        Usa tu propia API de DeepSeek, OpenAI, Claude, Gemini, Groq, OpenRouter o cualquier endpoint
        compatible con OpenAI. Vive solo mientras esta pestaña siga abierta; nunca se guarda en el
        proyecto ni en sus copias.
      </p>

      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-black/65">Proveedor</span>
          <select
            value={proveedor}
            onChange={(e) => cambiarProveedor(e.target.value as ProveedorIAId)}
            className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[12px] text-black focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
          >
            {PROVEEDORES_IA.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-black/65">Modelo</span>
          <input
            type="text"
            list={defProveedor.modelosSugeridos.length > 0 ? datalistId : undefined}
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            placeholder={defProveedor.modeloPorDefecto || "nombre-del-modelo"}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[12px] placeholder:text-black/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
          />
          {defProveedor.modelosSugeridos.length > 0 && (
            <datalist id={datalistId}>
              {defProveedor.modelosSugeridos.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          )}
        </label>
      </div>

      {proveedor === "custom" && (
        <label className="mt-2 block">
          <span className="mb-1 block text-[11px] font-medium text-black/65">
            URL base compatible con OpenAI
          </span>
          <input
            type="url"
            value={urlBase}
            onChange={(e) => setUrlBase(e.target.value)}
            placeholder="https://api.tu-proveedor.com/v1"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[12px] placeholder:text-black/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
          />
        </label>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <label className="min-w-0 flex-1 basis-48">
          <span className="sr-only">Tu clave de API</span>
          <input
            type={visible ? "text" : "password"}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder={hayClave ? "•••••••• (mantener clave guardada o pegar otra)" : defProveedor.placeholderClave}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-[12px] placeholder:text-black/55 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
          />
        </label>
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          title={visible ? "Ocultar la clave" : "Mostrar la clave"}
          aria-label={visible ? "Ocultar la clave" : "Mostrar la clave"}
          className="rounded-full border border-black/10 bg-white p-1.5 text-black/60 hover:border-black/25 hover:text-black"
        >
          <Icono nombre={visible ? "ojoCerrado" : "ojo"} className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={guardar}
          className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
        >
          Guardar
        </button>
        <button
          type="button"
          onClick={probar}
          disabled={probando}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25 disabled:opacity-40"
        >
          {probando ? "Probando…" : "Probar"}
        </button>
        {hayClave && (
          <button
            type="button"
            onClick={borrar}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-terracotta hover:border-terracotta/40"
          >
            Olvidar
          </button>
        )}
      </div>

      {resultado && (
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-black/70" role="status">
          {resultado}
        </p>
      )}
    </section>
  );
}
