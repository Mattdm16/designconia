"use client";

import { useEffect, useState } from "react";

import { Icono } from "@/components/Icono";
import type { ModoAuthNube } from "@/hooks/useNube";

/**
 * Modal de autenticación opcional con Supabase:
 * correo + contraseña, registro, enlace mágico y recuperación de clave.
 */
export function AuthModal({
  abierto,
  modo,
  ocupado,
  mensaje,
  onCambiarModo,
  onCerrar,
  onEntrarContrasena,
  onCrearCuenta,
  onEntrarEnlace,
  onRecuperar,
  onCambiarContrasena
}: {
  abierto: boolean;
  modo: ModoAuthNube;
  ocupado: boolean;
  mensaje: string | null;
  onCambiarModo: (modo: ModoAuthNube) => void;
  onCerrar: () => void;
  onEntrarContrasena: (email: string, password: string) => Promise<boolean>;
  onCrearCuenta: (email: string, password: string) => Promise<boolean>;
  onEntrarEnlace: (email: string) => Promise<boolean>;
  onRecuperar: (email: string) => Promise<boolean>;
  onCambiarContrasena: (password: string) => Promise<boolean>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setErrorLocal(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [abierto, onCerrar]);

  useEffect(() => {
    setErrorLocal(null);
  }, [modo]);

  if (!abierto) return null;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErrorLocal(null);

    if (modo === "login") {
      await onEntrarContrasena(email, password);
      return;
    }
    if (modo === "registro") {
      if (password !== passwordConfirm) {
        setErrorLocal("Las contraseñas no coinciden.");
        return;
      }
      await onCrearCuenta(email, password);
      return;
    }
    if (modo === "enlace") {
      await onEntrarEnlace(email);
      return;
    }
    if (modo === "recuperar") {
      await onRecuperar(email);
      return;
    }
    if (modo === "nueva_clave") {
      if (password !== passwordConfirm) {
        setErrorLocal("Las contraseñas no coinciden.");
        return;
      }
      const ok = await onCambiarContrasena(password);
      if (ok) {
        setPassword("");
        setPasswordConfirm("");
      }
    }
  }

  const titulo =
    modo === "registro"
      ? "Crear cuenta"
      : modo === "enlace"
        ? "Entrar con enlace mágico"
        : modo === "recuperar"
          ? "Recuperar contraseña"
          : modo === "nueva_clave"
            ? "Nueva contraseña"
            : "Iniciar sesión";

  const avisoVisible = errorLocal ?? mensaje;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-titulo"
        className="w-full max-w-md rounded-[22px] border border-white/60 bg-crema p-5 shadow-burbuja"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sow text-papel">
                <Icono nombre="nube" className="h-4 w-4" />
              </span>
              <h2 id="auth-modal-titulo" className="font-display text-[17px] font-semibold tracking-tight">
                {titulo}
              </h2>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-black/65">
              Sincroniza tus proyectos curriculares en la nube y ábrelos desde cualquier dispositivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar ventana"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-black/60 hover:bg-black/[0.06] hover:text-black"
          >
            <Icono nombre="cerrar" className="h-4 w-4" />
          </button>
        </div>

        {modo !== "nueva_clave" && (
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-black/[0.05] p-1">
            {(
              [
                ["login", "Contraseña"],
                ["registro", "Crear cuenta"],
                ["enlace", "Enlace mágico"]
              ] as const
            ).map(([id, etiqueta]) => {
              const activo = modo === id || (modo === "recuperar" && id === "login");
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onCambiarModo(id)}
                  className={`rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition-colors ${
                    activo
                      ? "bg-white text-black shadow-sm"
                      : "text-black/65 hover:text-black"
                  }`}
                >
                  {etiqueta}
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={(e) => void enviar(e)} className="mt-4 space-y-3">
          {modo !== "nueva_clave" && (
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-medium text-black/70">Correo electrónico</span>
              <input
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.edu"
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-[13px] placeholder:text-black/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
              />
            </label>
          )}

          {(modo === "login" || modo === "registro" || modo === "nueva_clave") && (
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-medium text-black/70">
                {modo === "nueva_clave" ? "Nueva contraseña" : "Contraseña"}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type={mostrarPassword ? "text" : "password"}
                  required
                  minLength={modo === "login" ? 1 : 6}
                  autoComplete={modo === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={modo === "login" ? "••••••••" : "Mínimo 6 caracteres"}
                  className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 py-2 text-[13px] placeholder:text-black/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassword((v) => !v)}
                  aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="rounded-xl border border-black/10 bg-white p-2 text-black/60 hover:border-black/25 hover:text-black"
                >
                  <Icono nombre={mostrarPassword ? "ojoCerrado" : "ojo"} className="h-4 w-4" />
                </button>
              </div>
            </label>
          )}

          {(modo === "registro" || modo === "nueva_clave") && (
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-medium text-black/70">
                Confirmar contraseña
              </span>
              <input
                type={mostrarPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                placeholder="Repite tu contraseña"
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-[13px] placeholder:text-black/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
              />
            </label>
          )}

          {modo === "login" && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onCambiarModo("recuperar")}
                className="text-[11.5px] font-medium text-terracotta hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          )}

          {modo === "recuperar" && (
            <div className="flex justify-between text-[11.5px]">
              <span className="text-black/60">Te enviaremos un enlace para restablecerla.</span>
              <button
                type="button"
                onClick={() => onCambiarModo("login")}
                className="font-medium text-terracotta hover:underline"
              >
                Volver
              </button>
            </div>
          )}

          {avisoVisible && (
            <p
              role="status"
              className="rounded-xl border border-terracotta/25 bg-terracotta/10 px-3 py-2 text-[12px] leading-relaxed text-black/80"
            >
              {avisoVisible}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCerrar}
              className="rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-black/70 hover:border-black/25"
            >
              Seguir sin cuenta
            </button>
            <button
              type="submit"
              disabled={ocupado}
              className="rounded-full bg-terracotta px-4 py-2 text-xs font-medium text-papel hover:bg-redwood disabled:opacity-45"
            >
              {ocupado
                ? "Procesando…"
                : modo === "registro"
                  ? "Crear cuenta"
                  : modo === "enlace"
                    ? "Enviar enlace"
                    : modo === "recuperar"
                      ? "Enviar recuperación"
                      : modo === "nueva_clave"
                        ? "Guardar contraseña"
                        : "Entrar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
