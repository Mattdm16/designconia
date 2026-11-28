"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { BotonMini, Campo, Rotulo } from "@/components/ficha/Campos";
import { Icono } from "@/components/Icono";
import {
  configFormalPorDefecto,
  construirDocumentoFormal,
  documentoFormalAPdf,
  firmantesSugeridosPorNivel,
  identidadInstitucionalPorDefecto,
  maquetarDocumentoFormal,
  OPCIONES_TAMANO_LOGO_FORMAL,
  rasterizarImagen,
  type ConfigDocumentoFormal,
  type EstadoDocumentoFormal,
  type FirmanteFormal,
  type IdentidadInstitucional,
  type RegistroCambioFormal,
  type SeccionesDocumentoFormal,
  type TamanoLogoFormal
} from "@/lib/documentoFinal";
import {
  brandKitPorDefecto,
  decodificarSvgDataUrl,
  esSvgSeguro,
  TOPE_KIT_BYTES,
  validarActivo,
  type BrandKit,
  type NivelDiseno,
  type TipoActivo
} from "@/lib/diseno";
import type { ProyectoCurricular } from "@/lib/proyecto";

type PanelFormal = "identidad" | "control" | "validacion" | "pie";
type TipoMarca = Extract<TipoActivo, "logo" | "logo_secundario" | "membrete">;

function leerArchivoComoDataUrl(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(archivo);
  });
}

function Toggle({
  etiqueta,
  ayuda,
  activo,
  onChange
}: {
  etiqueta: string;
  ayuda?: string;
  activo: boolean;
  onChange: (valor: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-2 rounded-xl border border-black/[0.07] bg-white px-2.5 py-1.5">
      <span className="min-w-0">
        <span className="block text-[11.5px] font-medium leading-snug">{etiqueta}</span>
        {ayuda && <span className="block text-[10px] leading-snug text-black/50">{ayuda}</span>}
      </span>
      <input
        type="checkbox"
        checked={activo}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#B25D3E]"
      />
    </label>
  );
}

function AcordeonFormal({
  titulo,
  resumen,
  abierta,
  onAlternar,
  children
}: {
  titulo: string;
  resumen: string;
  abierta: boolean;
  onAlternar: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[18px] border border-white/60 bg-crema/95 shadow-tarjeta">
      <h2>
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={abierta}
          className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
        >
          <Icono
            nombre="chevron"
            className={`h-3.5 w-3.5 shrink-0 text-black/45 transition-transform ${abierta ? "rotate-90" : ""}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[12.5px] font-semibold tracking-tight">{titulo}</span>
            {!abierta && <span className="block truncate text-[10.5px] text-black/45">{resumen}</span>}
          </span>
        </button>
      </h2>
      {abierta && <div className="space-y-2 border-t border-black/[0.07] p-3">{children}</div>}
    </section>
  );
}

/** Documento final formal y configurable: toggling de apartados, identidad, control, firmas y pie. */
export function DocumentoFinal({
  proyecto,
  nivel,
  documentoId,
  onVolver,
  onGuardarMarca,
  onGuardarFormal
}: {
  proyecto: ProyectoCurricular;
  nivel: NivelDiseno;
  documentoId: string;
  onVolver: () => void;
  onGuardarMarca: (kit: BrandKit) => void;
  onGuardarFormal?: (identidad: IdentidadInstitucional, config: ConfigDocumentoFormal) => void;
}) {
  const [kit, setKit] = useState<BrandKit>(() => proyecto.brandKits?.[0] ?? brandKitPorDefecto());
  const [kitId] = useState(() => kit.id);
  const [identidad, setIdentidad] = useState<IdentidadInstitucional>(
    () => proyecto.identidadInstitucional ?? identidadInstitucionalPorDefecto()
  );
  const [config, setConfig] = useState<ConfigDocumentoFormal>(
    () =>
      proyecto.configuracionesFormales?.find(
        (c) => c.nivel === nivel && c.documentoId === documentoId
      ) ?? configFormalPorDefecto(nivel, documentoId, proyecto, proyecto.identidadInstitucional)
  );
  const [panelAbierto, setPanelAbierto] = useState<PanelFormal | null>("identidad");
  const [aviso, setAviso] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [subiendo, setSubiendo] = useState<TipoMarca | null>(null);

  const logoInput = useRef<HTMLInputElement | null>(null);
  const logoSecInput = useRef<HTMLInputElement | null>(null);
  const membreteInput = useRef<HTMLInputElement | null>(null);

  const primerRender = useRef(true);
  const pendienteRef = useRef(false);
  const ultimoEstadoRef = useRef({ identidad, config, onGuardarFormal });
  ultimoEstadoRef.current = { identidad, config, onGuardarFormal };

  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    if (!onGuardarFormal) return;
    pendienteRef.current = true;
    const id = window.setTimeout(() => {
      pendienteRef.current = false;
      onGuardarFormal(identidad, config);
    }, 300);
    return () => window.clearTimeout(id);
  }, [identidad, config, onGuardarFormal]);

  useEffect(() => {
    return () => {
      if (pendienteRef.current && ultimoEstadoRef.current.onGuardarFormal) {
        pendienteRef.current = false;
        ultimoEstadoRef.current.onGuardarFormal(
          ultimoEstadoRef.current.identidad,
          ultimoEstadoRef.current.config
        );
      }
    };
  }, []);

  const documento = useMemo(
    () => construirDocumentoFormal(proyecto, nivel, documentoId, kit, config, identidad),
    [proyecto, nivel, documentoId, kit, config, identidad]
  );
  const paginas = useMemo(() => maquetarDocumentoFormal(documento), [documento]);
  const logo = kit.activos.find((a) => a.tipo === "logo") ?? null;
  const logoSecundario = kit.activos.find((a) => a.tipo === "logo_secundario") ?? null;
  const membrete = kit.activos.find((a) => a.tipo === "membrete") ?? null;

  function setSeccion<K extends keyof SeccionesDocumentoFormal>(clave: K, valor: boolean) {
    setConfig((prev) => ({
      ...prev,
      secciones: { ...prev.secciones, [clave]: valor }
    }));
  }

  function persistirMarca(siguiente: BrandKit, mensaje: string) {
    setKit(siguiente);
    onGuardarMarca({ ...siguiente, id: kitId });
    setAviso(mensaje);
  }

  async function subirMarca(archivo: File, tipo: TipoMarca) {
    const validacion = validarActivo(archivo.name, archivo.type, archivo.size);
    if (!validacion.ok) {
      setAviso(validacion.motivo);
      return;
    }
    const activosRestantes = kit.activos.filter((activo) => activo.tipo !== tipo);
    const pesoRestante = activosRestantes.reduce(
      (total, activo) => total + (Number.isFinite(activo.tamanoBytes) ? activo.tamanoBytes : 0),
      0
    );
    if (pesoRestante + archivo.size > TOPE_KIT_BYTES) {
      setAviso("El kit supera los 3 MB. Quita o reemplaza una imagen antes de cargarla.");
      return;
    }
    setSubiendo(tipo);
    try {
      const dataUrl = await leerArchivoComoDataUrl(archivo);
      if (archivo.type === "image/svg+xml") {
        const textoSvg = decodificarSvgDataUrl(dataUrl);
        if (!textoSvg || !esSvgSeguro(textoSvg)) {
          setAviso("Ese SVG contiene contenido activo o referencias externas y no se puede aceptar.");
          return;
        }
      }
      const nuevo = {
        id: `marca_${tipo}_${Date.now().toString(36)}`,
        nombre: archivo.name,
        tipo,
        mime: archivo.type,
        dataUrl,
        tamanoBytes: archivo.size
      } as const;
      const siguiente = { ...kit, activos: [...activosRestantes, nuevo] };
      if (tipo === "logo_secundario" && !config.secciones.logoSecundario) {
        setSeccion("logoSecundario", true);
      }
      if (tipo === "logo" && !config.secciones.logoPrincipal) {
        setSeccion("logoPrincipal", true);
      }
      if (tipo === "membrete" && !config.secciones.membretePortada) {
        setSeccion("membretePortada", true);
      }
      const etiqueta =
        tipo === "logo"
          ? "Logo principal"
          : tipo === "logo_secundario"
            ? "Logo de facultad"
            : "Membrete";
      persistirMarca(siguiente, `${etiqueta} guardado en el proyecto.`);
    } catch {
      setAviso("No se pudo leer el archivo.");
    } finally {
      setSubiendo(null);
    }
  }

  function quitarMarca(tipo: TipoMarca) {
    const siguiente = { ...kit, activos: kit.activos.filter((activo) => activo.tipo !== tipo) };
    const etiqueta =
      tipo === "logo"
        ? "Logo principal"
        : tipo === "logo_secundario"
          ? "Logo de facultad"
          : "Membrete";
    persistirMarca(siguiente, `${etiqueta} quitado del proyecto.`);
  }

  function agregarFirmante() {
    if (config.firmantes.length >= 6) return;
    const nuevo: FirmanteFormal = {
      id: `firm_${Date.now().toString(36)}_${config.firmantes.length}`,
      rol: "Revisó",
      nombre: "",
      cargo: ""
    };
    setConfig((prev) => ({ ...prev, firmantes: [...prev.firmantes, nuevo] }));
  }

  function actualizarFirmante(id: string, parche: Partial<FirmanteFormal>) {
    setConfig((prev) => ({
      ...prev,
      firmantes: prev.firmantes.map((f) => (f.id === id ? { ...f, ...parche } : f))
    }));
  }

  function moverFirmante(index: number, delta: -1 | 1) {
    const destino = index + delta;
    if (destino < 0 || destino >= config.firmantes.length) return;
    setConfig((prev) => {
      const lista = [...prev.firmantes];
      const [item] = lista.splice(index, 1);
      lista.splice(destino, 0, item);
      return { ...prev, firmantes: lista };
    });
  }

  function quitarFirmante(id: string) {
    setConfig((prev) => ({
      ...prev,
      firmantes: prev.firmantes.filter((f) => f.id !== id)
    }));
  }

  function agregarCambio() {
    if (config.historialCambios.length >= 20) return;
    const nuevo: RegistroCambioFormal = {
      id: `hist_${Date.now().toString(36)}_${config.historialCambios.length}`,
      version: config.versionDocumento || "v1.0",
      fecha: config.fechaActualizacion || "",
      descripcion: "",
      responsable: ""
    };
    setConfig((prev) => ({ ...prev, historialCambios: [...prev.historialCambios, nuevo] }));
  }

  function actualizarCambio(id: string, parche: Partial<RegistroCambioFormal>) {
    setConfig((prev) => ({
      ...prev,
      historialCambios: prev.historialCambios.map((c) => (c.id === id ? { ...c, ...parche } : c))
    }));
  }

  function quitarCambio(id: string) {
    setConfig((prev) => ({
      ...prev,
      historialCambios: prev.historialCambios.filter((c) => c.id !== id)
    }));
  }

  async function exportarPdf() {
    setExportando(true);
    setAviso(null);
    try {
      const imagenes = new Map<string, { bytes: Uint8Array; ancho: number; alto: number }>();
      for (const activo of [documento.logo, documento.logoSecundario, documento.membrete]) {
        if (!activo) continue;
        const raster = await rasterizarImagen(activo.dataUrl, activo.mime);
        if (!raster) throw new Error(`No se pudo preparar ${activo.nombre} para el PDF.`);
        imagenes.set(activo.id, raster);
      }
      const bytes = documentoFormalAPdf(documento, imagenes);
      if (bytes.length < 8 || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
        throw new Error("El archivo generado no tiene una cabecera PDF válida.");
      }
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const nombre = (documento.titulo || "documento").replace(/[^\wáéíóúñü-]+/gi, "-").slice(0, 48) || "documento";
      anchor.href = url;
      anchor.download = `documento-formal-${nivel}-${nombre}.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "No se pudo generar el PDF. Vuelve a la ficha y revisa los datos.");
    } finally {
      setExportando(false);
    }
  }

  function volverAFicha() {
    if (pendienteRef.current && onGuardarFormal) {
      pendienteRef.current = false;
      onGuardarFormal(identidad, config);
    }
    onVolver();
  }

  const nActivas = Object.values(config.secciones).filter(Boolean).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <header className="flex shrink-0 flex-wrap items-center gap-2 rounded-[18px] border border-white/60 bg-crema/95 px-3 py-2 shadow-tarjeta">
        <button
          type="button"
          onClick={volverAFicha}
          title="Volver a la ficha"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
        >
          <Icono nombre="flecha" className="h-3.5 w-3.5 rotate-180" /> Ficha
        </button>
        <span className="min-w-0 flex-1 truncate font-display text-[14px] font-semibold tracking-tight">
          Documento final — {documento.titulo}
        </span>
        <span className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] text-black/60">
          Carta apaisada · {nActivas}/12 apartados activos
        </span>
        <button
          type="button"
          onClick={exportarPdf}
          disabled={exportando}
          title="Descargar el PDF en formato académico"
          className="inline-flex items-center gap-1.5 rounded-full bg-sow px-3 py-1.5 text-xs font-medium text-papel hover:bg-black disabled:opacity-40"
        >
          <Icono nombre="descargar" className="h-3.5 w-3.5" /> {exportando ? "Generando…" : "Exportar PDF"}
        </button>
      </header>

      {aviso && (
        <p className="shrink-0 rounded-xl bg-terracotta/10 px-3 py-2 text-[12px] text-black/75" role="status">
          {aviso}
        </p>
      )}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[340px_1fr]">
        <aside
          aria-label="Configuración del documento final"
          className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-0.5"
        >
          <AcordeonFormal
            titulo="1. Identidad institucional"
            resumen={identidad.institucion.trim() || "Institución, facultad y logotipos"}
            abierta={panelAbierto === "identidad"}
            onAlternar={() => setPanelAbierto((p) => (p === "identidad" ? null : "identidad"))}
          >
            <p className="text-[10.5px] leading-relaxed text-black/55">
              Se guarda para todo el proyecto y se refleja en Macro, Meso y Micro.
            </p>
            <div className="space-y-1.5">
              <div>
                <Rotulo>Institución / universidad</Rotulo>
                <Campo
                  valor={identidad.institucion}
                  onChange={(institucion) => setIdentidad((prev) => ({ ...prev, institucion }))}
                  label="Nombre oficial de la institución"
                  placeholder="Universidad o institución"
                  className="bg-white text-[12px]"
                />
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <div>
                  <Rotulo>Facultad / escuela</Rotulo>
                  <Campo
                    valor={identidad.facultad}
                    onChange={(facultad) => setIdentidad((prev) => ({ ...prev, facultad }))}
                    label="Facultad o escuela"
                    placeholder="Opcional"
                    className="bg-white text-[12px]"
                  />
                </div>
                <div>
                  <Rotulo>Departamento</Rotulo>
                  <Campo
                    valor={identidad.departamento}
                    onChange={(departamento) => setIdentidad((prev) => ({ ...prev, departamento }))}
                    label="Departamento académico"
                    placeholder="Opcional"
                    className="bg-white text-[12px]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <Toggle
                etiqueta="Mostrar logo principal"
                ayuda="En la esquina superior izquierda de cada página."
                activo={config.secciones.logoPrincipal}
                onChange={(v) => setSeccion("logoPrincipal", v)}
              />
              <Toggle
                etiqueta="Mostrar logo secundario (facultad)"
                ayuda="En la cabecera derecha junto al bloque de control."
                activo={config.secciones.logoSecundario}
                onChange={(v) => setSeccion("logoSecundario", v)}
              />
              <Toggle
                etiqueta="Mostrar membrete de portada"
                ayuda="Solo en la primera página, antes del título."
                activo={config.secciones.membretePortada}
                onChange={(v) => setSeccion("membretePortada", v)}
              />
            </div>

            <div className="rounded-xl border border-black/[0.07] bg-white p-2">
              <Rotulo>Tamaño de logos en cabecera</Rotulo>
              <div className="mt-1 grid grid-cols-4 gap-1" role="group" aria-label="Tamaño de logos en cabecera">
                {OPCIONES_TAMANO_LOGO_FORMAL.map((opcion) => {
                  const actual = (identidad.tamanoLogo ?? "mediano") === opcion.valor;
                  return (
                    <button
                      key={opcion.valor}
                      type="button"
                      aria-pressed={actual}
                      onClick={() => setIdentidad((prev) => ({ ...prev, tamanoLogo: opcion.valor as TamanoLogoFormal }))}
                      className={`rounded-lg border px-1.5 py-1 text-center transition-colors ${
                        actual
                          ? "border-[#B25D3E] bg-[#B25D3E]/10 font-semibold text-[#8F4329]"
                          : "border-black/10 bg-black/[0.02] text-black/70 hover:border-black/25"
                      }`}
                    >
                      <span className="block text-[10.5px] leading-tight">{opcion.etiqueta}</span>
                      <span className="block font-mono text-[9.5px] text-black/45">{opcion.pt} pt</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <MarcaFija
              titulo="Logo principal · universidad"
              ayuda="Cabecera izquierda de cada hoja."
              activo={logo}
              tipo="logo"
              inputRef={logoInput}
              subiendo={subiendo === "logo"}
              onArchivo={(file) => void subirMarca(file, "logo")}
              onQuitar={() => quitarMarca("logo")}
            />
            <MarcaFija
              titulo="Logo secundario · facultad"
              ayuda="Opcional en la cabecera derecha."
              activo={logoSecundario}
              tipo="logo_secundario"
              inputRef={logoSecInput}
              subiendo={subiendo === "logo_secundario"}
              onArchivo={(file) => void subirMarca(file, "logo_secundario")}
              onQuitar={() => quitarMarca("logo_secundario")}
            />
            <MarcaFija
              titulo="Membrete · primera página"
              ayuda="Encabezado gráfico de portada."
              activo={membrete}
              tipo="membrete"
              inputRef={membreteInput}
              subiendo={subiendo === "membrete"}
              onArchivo={(file) => void subirMarca(file, "membrete")}
              onQuitar={() => quitarMarca("membrete")}
            />
          </AcordeonFormal>

          <AcordeonFormal
            titulo="2. Control y versiones"
            resumen={`${config.versionDocumento || "v1.0"} · ${config.estadoDocumento === "aprobado" ? "Aprobado" : config.estadoDocumento === "en_revision" ? "En revisión" : "Borrador"}`}
            abierta={panelAbierto === "control"}
            onAlternar={() => setPanelAbierto((p) => (p === "control" ? null : "control"))}
          >
            <Toggle
              etiqueta="Código de formato (Calidad/ISO)"
              ayuda="Caja en esquina superior derecha (ej. FOR-ACA-012)."
              activo={config.secciones.codigoFormato}
              onChange={(v) => setSeccion("codigoFormato", v)}
            />
            {config.secciones.codigoFormato && (
              <div>
                <Rotulo>Código de formato</Rotulo>
                <Campo
                  valor={config.codigoFormato}
                  onChange={(codigoFormato) => setConfig((prev) => ({ ...prev, codigoFormato }))}
                  label="Código de formato institucional"
                  placeholder="FOR-ACA-012"
                  className="bg-white font-mono text-[12px]"
                />
              </div>
            )}

            <Toggle
              etiqueta="Etiqueta de estado del documento"
              ayuda="Evita circular borradores como documentos oficiales."
              activo={config.secciones.estadoDocumento}
              onChange={(v) => setSeccion("estadoDocumento", v)}
            />
            {config.secciones.estadoDocumento && (
              <div>
                <Rotulo>Estado actual</Rotulo>
                <select
                  value={config.estadoDocumento}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, estadoDocumento: e.target.value as EstadoDocumentoFormal }))
                  }
                  aria-label="Estado formal del documento"
                  className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-[12px] focus:outline-none"
                >
                  <option value="borrador">Borrador</option>
                  <option value="en_revision">En revisión</option>
                  <option value="aprobado">Aprobado / Vigente</option>
                </select>
              </div>
            )}

            <Toggle
              etiqueta="Metadatos de versión y vigencia"
              ayuda="Versión, fechas y periodo de vigencia."
              activo={config.secciones.controlVersiones}
              onChange={(v) => setSeccion("controlVersiones", v)}
            />
            {config.secciones.controlVersiones && (
              <div className="grid gap-1.5 sm:grid-cols-2">
                <div>
                  <Rotulo>Versión</Rotulo>
                  <Campo
                    valor={config.versionDocumento}
                    onChange={(versionDocumento) => setConfig((prev) => ({ ...prev, versionDocumento }))}
                    label="Versión del documento"
                    placeholder="v1.0"
                    className="bg-white font-mono text-[12px]"
                  />
                </div>
                <div>
                  <Rotulo>Vigencia</Rotulo>
                  <Campo
                    valor={config.periodoVigencia}
                    onChange={(periodoVigencia) => setConfig((prev) => ({ ...prev, periodoVigencia }))}
                    label="Periodo de vigencia"
                    placeholder="2026–2030"
                    className="bg-white text-[12px]"
                  />
                </div>
                <div>
                  <Rotulo>Elaboración</Rotulo>
                  <Campo
                    valor={config.fechaElaboracion}
                    onChange={(fechaElaboracion) => setConfig((prev) => ({ ...prev, fechaElaboracion }))}
                    label="Fecha de elaboración"
                    placeholder="2026-11-26"
                    className="bg-white font-mono text-[12px]"
                  />
                </div>
                <div>
                  <Rotulo>Actualización</Rotulo>
                  <Campo
                    valor={config.fechaActualizacion}
                    onChange={(fechaActualizacion) => setConfig((prev) => ({ ...prev, fechaActualizacion }))}
                    label="Fecha de última actualización"
                    placeholder="2026-11-26"
                    className="bg-white font-mono text-[12px]"
                  />
                </div>
              </div>
            )}

            <Toggle
              etiqueta="Tabla de historial de cambios"
              ayuda="Registro de modificaciones, fecha y responsable."
              activo={config.secciones.historialCambios}
              onChange={(v) => setSeccion("historialCambios", v)}
            />
            {config.secciones.historialCambios && (
              <div className="space-y-1.5 rounded-xl border border-black/[0.07] bg-white p-2">
                <div className="flex items-center justify-between gap-2">
                  <Rotulo>Ubicación</Rotulo>
                  <select
                    value={config.ubicacionHistorial}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, ubicacionHistorial: e.target.value as "inicio" | "final" }))
                    }
                    aria-label="Ubicación del historial de cambios"
                    className="rounded-lg bg-black/[0.04] px-2 py-1 text-[11px] focus:outline-none"
                  >
                    <option value="inicio">Al inicio</option>
                    <option value="final">Al final</option>
                  </select>
                </div>
                {config.historialCambios.map((c, i) => (
                  <div key={c.id} className="space-y-1 rounded-lg border border-black/[0.06] p-1.5">
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-[10px] text-black/40">#{i + 1}</span>
                      <Campo
                        valor={c.version}
                        onChange={(version) => actualizarCambio(c.id, { version })}
                        label={`Versión del cambio ${i + 1}`}
                        placeholder="v1.0"
                        className="w-16 font-mono text-[11px]"
                      />
                      <Campo
                        valor={c.fecha}
                        onChange={(fecha) => actualizarCambio(c.id, { fecha })}
                        label={`Fecha del cambio ${i + 1}`}
                        placeholder="Fecha"
                        className="font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => quitarCambio(c.id)}
                        aria-label={`Quitar cambio ${i + 1}`}
                        className="shrink-0 rounded-full p-1 text-black/30 hover:text-terracotta"
                      >
                        <Icono nombre="papelera" className="h-3 w-3" />
                      </button>
                    </div>
                    <Campo
                      valor={c.descripcion}
                      onChange={(descripcion) => actualizarCambio(c.id, { descripcion })}
                      label={`Descripción del cambio ${i + 1}`}
                      placeholder="Descripción del cambio"
                      className="text-[11.5px]"
                    />
                    <Campo
                      valor={c.responsable}
                      onChange={(responsable) => actualizarCambio(c.id, { responsable })}
                      label={`Responsable del cambio ${i + 1}`}
                      placeholder="Responsable"
                      className="text-[11.5px]"
                    />
                  </div>
                ))}
                <BotonMini onClick={agregarCambio} disabled={config.historialCambios.length >= 20}>
                  Añadir cambio
                </BotonMini>
              </div>
            )}
          </AcordeonFormal>

          <AcordeonFormal
            titulo="3. Validación y firmas"
            resumen={
              config.secciones.cuadroFirmas
                ? `${config.firmantes.length} firma${config.firmantes.length === 1 ? "" : "s"}`
                : "Cuadro de firmas desactivado"
            }
            abierta={panelAbierto === "validacion"}
            onAlternar={() => setPanelAbierto((p) => (p === "validacion" ? null : "validacion"))}
          >
            <Toggle
              etiqueta="Dato legal / normativo adicional"
              ayuda={
                nivel === "macro"
                  ? "Número de acuerdo, acta o resolución."
                  : nivel === "meso"
                    ? "Registro oficial, RVOE o resolución."
                    : "Fecha de socialización u observación normativa."
              }
              activo={config.secciones.datoNormativo}
              onChange={(v) => setSeccion("datoNormativo", v)}
            />
            {config.secciones.datoNormativo && (
              <div className="space-y-1 rounded-xl border border-black/[0.07] bg-white p-2">
                <Rotulo>Etiqueta del campo</Rotulo>
                <Campo
                  valor={config.datoNormativoEtiqueta}
                  onChange={(datoNormativoEtiqueta) => setConfig((prev) => ({ ...prev, datoNormativoEtiqueta }))}
                  label="Etiqueta del dato normativo"
                  placeholder="Acuerdo / RVOE / Socialización"
                  className="text-[11.5px] font-medium"
                />
                <Rotulo>Valor</Rotulo>
                <Campo
                  valor={config.datoNormativoValor}
                  onChange={(datoNormativoValor) => setConfig((prev) => ({ ...prev, datoNormativoValor }))}
                  label="Valor del dato normativo"
                  placeholder="Ej. Acta 04-2026 / RVOE-123"
                  className="text-[12px]"
                />
              </div>
            )}

            <Toggle
              etiqueta="Incluir cuadro de firmas"
              ayuda="Puedes activar 1, 2, 3 o hasta 6 firmas y editar cada persona."
              activo={config.secciones.cuadroFirmas}
              onChange={(v) => setSeccion("cuadroFirmas", v)}
            />
            {config.secciones.cuadroFirmas && (
              <div className="space-y-2">
                {config.firmantes.map((f, i) => (
                  <div key={f.id} className="space-y-1 rounded-xl border border-black/[0.07] bg-white p-2">
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-[10px] text-black/40">Firma {i + 1}</span>
                      <span className="flex-1" />
                      <button
                        type="button"
                        onClick={() => moverFirmante(i, -1)}
                        disabled={i === 0}
                        aria-label={`Subir firma ${i + 1}`}
                        className="rounded px-1.5 py-0.5 text-[11px] text-black/50 hover:bg-black/[0.05] disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moverFirmante(i, 1)}
                        disabled={i === config.firmantes.length - 1}
                        aria-label={`Bajar firma ${i + 1}`}
                        className="rounded px-1.5 py-0.5 text-[11px] text-black/50 hover:bg-black/[0.05] disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => quitarFirmante(f.id)}
                        aria-label={`Quitar firma ${i + 1}`}
                        className="rounded-full p-1 text-black/30 hover:text-terracotta"
                      >
                        <Icono nombre="papelera" className="h-3 w-3" />
                      </button>
                    </div>
                    <Campo
                      valor={f.rol}
                      onChange={(rol) => actualizarFirmante(f.id, { rol })}
                      label={`Rol de la firma ${i + 1}`}
                      placeholder="Elaboró / Revisó / Aprobó"
                      className="text-[11.5px] font-semibold"
                    />
                    <Campo
                      valor={f.nombre}
                      onChange={(nombre) => actualizarFirmante(f.id, { nombre })}
                      label={`Nombre de quien firma ${i + 1}`}
                      placeholder="Nombre completo de la persona"
                      className="text-[12px]"
                    />
                    <Campo
                      valor={f.cargo}
                      onChange={(cargo) => actualizarFirmante(f.id, { cargo })}
                      label={`Cargo o instancia ${i + 1}`}
                      placeholder="Cargo o instancia académica"
                      className="text-[11.5px] text-black/70"
                    />
                  </div>
                ))}
                <div className="flex flex-wrap gap-1.5">
                  <BotonMini onClick={agregarFirmante} disabled={config.firmantes.length >= 6}>
                    Añadir firma
                  </BotonMini>
                  <BotonMini
                    icono="deshacer"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, firmantes: firmantesSugeridosPorNivel(nivel) }))
                    }
                  >
                    Restaurar sugerencia
                  </BotonMini>
                </div>
              </div>
            )}
          </AcordeonFormal>

          <AcordeonFormal
            titulo="4. Pie de página"
            resumen={config.secciones.paginacionPie ? "Página X de Y activa" : "Sin paginación"}
            abierta={panelAbierto === "pie"}
            onAlternar={() => setPanelAbierto((p) => (p === "pie" ? null : "pie"))}
          >
            <Toggle
              etiqueta="Paginación explícita (Página X de Y)"
              activo={config.secciones.paginacionPie}
              onChange={(v) => setSeccion("paginacionPie", v)}
            />
            <Toggle
              etiqueta="Dato de referencia en pie"
              ayuda="Código o nombre abreviado del documento."
              activo={config.secciones.referenciaPie}
              onChange={(v) => setSeccion("referenciaPie", v)}
            />
            {config.secciones.referenciaPie && (
              <div>
                <Rotulo>Referencia abreviada</Rotulo>
                <Campo
                  valor={config.referenciaPie}
                  onChange={(referenciaPie) => setConfig((prev) => ({ ...prev, referenciaPie }))}
                  label="Referencia en pie de página"
                  placeholder="Ej. ISW-201 · Fundamentos"
                  className="bg-white text-[12px]"
                />
              </div>
            )}
            <Toggle
              etiqueta="Leyenda de uso institucional"
              activo={config.secciones.leyendaPie}
              onChange={(v) => setSeccion("leyendaPie", v)}
            />
            {config.secciones.leyendaPie && (
              <div>
                <Rotulo>Leyenda del pie</Rotulo>
                <Campo
                  valor={config.leyendaPie}
                  onChange={(leyendaPie) => setConfig((prev) => ({ ...prev, leyendaPie }))}
                  label="Leyenda de uso institucional"
                  placeholder="Documento controlado para uso académico"
                  className="bg-white text-[12px]"
                />
              </div>
            )}
          </AcordeonFormal>

          <p className="px-1 text-[10.5px] leading-relaxed text-black/50">
            Maqueta formal de referencia; no sustituye el manual oficial de una institución. Los cambios se guardan automáticamente en el proyecto.
          </p>
        </aside>

        <section
          aria-label="Vista previa del documento formal"
          className="min-h-0 overflow-auto rounded-[18px] border border-white/60 bg-black/[0.04] p-4"
        >
          <div className="mx-auto flex w-fit flex-col items-center gap-4">
            {paginas.map((pagina, index) => (
              <PaginaFormal
                key={`${documento.id}-${index}`}
                pagina={pagina}
                numero={index + 1}
                total={paginas.length}
                activos={kit.activos}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function MarcaFija({
  titulo,
  ayuda,
  activo,
  tipo,
  inputRef,
  subiendo,
  onArchivo,
  onQuitar
}: {
  titulo: string;
  ayuda: string;
  activo: BrandKit["activos"][number] | null;
  tipo: TipoMarca;
  inputRef: { current: HTMLInputElement | null };
  subiendo: boolean;
  onArchivo: (archivo: File) => void;
  onQuitar: () => void;
}) {
  return (
    <div className="rounded-xl border border-black/10 bg-white px-2.5 py-2">
      <h3 className="text-[11px] font-semibold">{titulo}</h3>
      <p className="text-[10px] text-black/50">{ayuda}</p>
      {activo ? (
        <div className="mt-1.5 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activo.dataUrl} alt="" className="h-8 w-8 shrink-0 rounded bg-black/[0.03] object-contain" />
          <span className="min-w-0 flex-1 truncate text-[11px]">{activo.nombre}</span>
          <BotonMini onClick={() => inputRef.current?.click()} disabled={subiendo}>
            {subiendo ? "Cargando…" : "Cambiar"}
          </BotonMini>
          <BotonMini onClick={onQuitar} disabled={subiendo}>
            Quitar
          </BotonMini>
        </div>
      ) : (
        <div className="mt-1.5">
          <BotonMini onClick={() => inputRef.current?.click()} disabled={subiendo}>
            {subiendo ? "Cargando…" : `Cargar ${tipo === "logo_secundario" ? "logo secundario" : tipo}`}
          </BotonMini>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onArchivo(file);
        }}
      />
    </div>
  );
}

function PaginaFormal({
  pagina,
  numero,
  total,
  activos
}: {
  pagina: ReturnType<typeof maquetarDocumentoFormal>[number];
  numero: number;
  total: number;
  activos: BrandKit["activos"];
}) {
  const activosPorId = new Map(activos.map((activo) => [activo.id, activo] as const));
  return (
    <article
      className="relative shrink-0 overflow-hidden shadow-tarjeta"
      style={{
        width: `${pagina.ancho}pt`,
        height: `${pagina.alto}pt`,
        backgroundColor: "#FFFFFF",
        color: "#111111"
      }}
      aria-label={`Página ${numero} de ${total}`}
      role="document"
    >
      {pagina.elementos.map((elemento, index) => {
        if (elemento.tipo === "rectangulo") {
          return (
            <div
              key={index}
              aria-hidden="true"
              style={{
                position: "absolute",
                left: `${elemento.x}pt`,
                top: `${elemento.y}pt`,
                width: `${elemento.ancho}pt`,
                height: `${elemento.alto}pt`,
                boxSizing: "border-box",
                backgroundColor: elemento.relleno ?? "transparent",
                border: elemento.borde ? `${elemento.grosorBorde}pt solid ${elemento.borde}` : "none"
              }}
            />
          );
        }
        if (elemento.tipo === "imagen") {
          const activo = activosPorId.get(elemento.activoId);
          if (!activo) return null;
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={index}
              src={activo.dataUrl}
              alt=""
              style={{
                position: "absolute",
                left: `${elemento.x}pt`,
                top: `${elemento.y}pt`,
                width: `${elemento.ancho}pt`,
                height: `${elemento.alto}pt`,
                objectFit: "contain"
              }}
            />
          );
        }
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: `${elemento.x}pt`,
              top: `${elemento.y}pt`,
              width: `${elemento.ancho}pt`,
              height: `${elemento.alto}pt`,
              display: "flex",
              alignItems: "center",
              justifyContent:
                elemento.alineacion === "center"
                  ? "center"
                  : elemento.alineacion === "right"
                    ? "flex-end"
                    : "flex-start",
              overflow: "hidden",
              whiteSpace: "nowrap",
              fontFamily: "Arial, Helvetica, sans-serif",
              fontSize: `${elemento.tamano}pt`,
              fontWeight: elemento.negrita ? 700 : 400,
              fontStyle: elemento.cursiva ? "italic" : "normal",
              color: elemento.color,
              lineHeight: `${elemento.alto}pt`
            }}
          >
            {elemento.texto}
          </div>
        );
      })}
    </article>
  );
}
