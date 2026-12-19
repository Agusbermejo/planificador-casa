import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  DoorOpen,
  Layers,
  Plus,
  Square,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  AnclajeElemento,
  DIRECCIONES_PARED,
  DireccionPared,
  ETIQUETAS_ELEMENTO,
  ETIQUETAS_INSTALACION,
  ETIQUETAS_PARED,
  ETIQUETAS_TIPO_HABITACION,
  ElementoArquitectonico,
  Habitacion,
  InstalacionElectrica,
  ParedInstalacion,
  Planta,
  Puerta,
  TipoApertura,
  TipoElementoArquitectonico,
  TipoHabitacion,
  TipoInstalacion,
  TipoPared,
  Ventana,
  ZonaTecho,
} from '../types/casa';
import { generarId } from '../utils/storage';

interface RoomEditorPanelProps {
  planta: Planta;
  habitacion: Habitacion | null;
  onSeleccionarHabitacion: (id: string) => void;
  onActualizarHabitacion: (hab: Habitacion) => void;
  onAnadirHabitacion: () => void;
  onEliminarHabitacion: (id: string) => void;
  onCerrarMovil?: () => void;
}

interface DecimalFieldProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  suffix?: string;
}

const DecimalField: React.FC<DecimalFieldProps> = ({
  label,
  value,
  onChange,
  min,
  suffix = 'cm',
}) => {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const handleChange = (raw: string) => {
    setText(raw);
    const normalized = raw.replace(',', '.').trim();
    if (normalized === '' || normalized === '-') return;
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      const clamped = min !== undefined ? Math.max(min, parsed) : parsed;
      onChange(clamped);
    }
  };

  const handleBlur = () => {
    setText(String(value));
  };

  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </span>
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="decimal"
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
          className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-10 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:outline-none"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-2.5 text-xs font-medium text-slate-400">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
};

interface AccordionSectionProps {
  title: string;
  count?: number;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  onAdd?: () => void;
  addLabel?: string;
  children: React.ReactNode;
}

const AccordionSection: React.FC<AccordionSectionProps> = ({
  title,
  count,
  icon,
  open,
  onToggle,
  onAdd,
  addLabel = 'Añadir',
  children,
}) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="flex items-center justify-between bg-slate-50/80 px-3 py-2">
      <button
        type="button"
        onClick={onToggle}
        className="flex min-h-[40px] flex-1 items-center gap-2 text-left text-sm font-bold text-slate-800"
      >
        {open ? (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronRight className="h-4 w-4 text-slate-500" />
        )}
        <span className="text-sky-600">{icon}</span>
        <span>{title}</span>
        {count !== undefined && (
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
            {count}
          </span>
        )}
      </button>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-sky-600 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-sky-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </button>
      )}
    </div>
    {open && <div className="space-y-3 border-t border-slate-200 p-3">{children}</div>}
  </div>
);

export const RoomEditorPanel: React.FC<RoomEditorPanelProps> = ({
  planta,
  habitacion,
  onSeleccionarHabitacion,
  onActualizarHabitacion,
  onAnadirHabitacion,
  onEliminarHabitacion,
  onCerrarMovil,
}) => {
  const [secciones, setSecciones] = useState<Record<string, boolean>>({
    paredes: false,
    zonasTecho: false,
    puertas: false,
    ventanas: false,
    instalaciones: false,
    elementos: false,
  });

  const toggle = (k: string) => setSecciones((prev) => ({ ...prev, [k]: !prev[k] }));

  const patchHab = (parcial: Partial<Habitacion>) => {
    if (!habitacion) return;
    onActualizarHabitacion({ ...habitacion, ...parcial });
  };

  // --- Helpers CRUD ---
  const addZonaTecho = () => {
    if (!habitacion) return;
    const nueva: ZonaTecho = {
      id: generarId('ztecho'),
      nombre: `Falso techo ${habitacion.zonasTecho.length + 1}`,
      x: 0,
      y: 0,
      anchoCm: Math.min(120, habitacion.anchoCm),
      largoCm: Math.min(120, habitacion.largoCm),
      alturaCm: Math.max(200, habitacion.alturaTechoCm - 25),
      colorHex: '#E0F2FE',
      medidaConfirmada: false,
    };
    setSecciones((s) => ({ ...s, zonasTecho: true }));
    patchHab({ zonasTecho: [...habitacion.zonasTecho, nueva] });
  };

  const addPuerta = () => {
    if (!habitacion) return;
    const nueva: Puerta = {
      id: generarId('puerta'),
      pared: 'norte',
      posicionCm: 20,
      anchoCm: 72,
      altoCm: 205,
      apertura: 'interior',
      medidaConfirmada: false,
    };
    setSecciones((s) => ({ ...s, puertas: true }));
    patchHab({ puertas: [...habitacion.puertas, nueva] });
  };

  const addVentana = () => {
    if (!habitacion) return;
    const nueva: Ventana = {
      id: generarId('ventana'),
      pared: 'sur',
      posicionCm: 40,
      anchoCm: 100,
      altoCm: 120,
      alturaSueloCm: 100,
      medidaConfirmada: false,
    };
    setSecciones((s) => ({ ...s, ventanas: true }));
    patchHab({ ventanas: [...habitacion.ventanas, nueva] });
  };

  const addInstalacion = () => {
    if (!habitacion) return;
    const nueva: InstalacionElectrica = {
      id: generarId('inst'),
      tipo: 'enchufe',
      pared: 'norte',
      posicionCm: 50,
      alturaSueloCm: 30,
      unidades: 1,
      notas: '',
    };
    setSecciones((s) => ({ ...s, instalaciones: true }));
    patchHab({ instalaciones: [...habitacion.instalaciones, nueva] });
  };

  const addElemento = () => {
    if (!habitacion) return;
    const nuevo: ElementoArquitectonico = {
      id: generarId('elem'),
      nombre: 'Elemento nuevo',
      tipo: 'armario_empotrado',
      anclaje: 'pared',
      pared: 'norte',
      x: 0,
      y: 0,
      posicionParedCm: 0,
      anchoCm: 100,
      fondoCm: 55,
      altoCm: 240,
      alturaSueloCm: 0,
      medidaConfirmada: false,
    };
    setSecciones((s) => ({ ...s, elementos: true }));
    patchHab({ elementosArquitectonicos: [...habitacion.elementosArquitectonicos, nuevo] });
  };

  return (
    <aside className="flex h-full flex-col border-r border-slate-200 bg-slate-50">
      {/* Cabecera del editor */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Editor de estancia</h2>
          <p className="text-[11px] text-slate-500">{planta.nombre} · medidas en cm</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAnadirHabitacion}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Habitación
          </button>
          {onCerrarMovil && (
            <button
              type="button"
              onClick={onCerrarMovil}
              aria-label="Cerrar editor"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Selector rápido de habitación de la planta */}
      <div className="border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <select
            value={habitacion?.id ?? ''}
            onChange={(e) => onSeleccionarHabitacion(e.target.value)}
            disabled={planta.habitaciones.length === 0}
            className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
          >
            {planta.habitaciones.length === 0 ? (
              <option value="">Sin habitaciones en esta planta</option>
            ) : (
              planta.habitaciones.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nombre} ({h.anchoCm}×{h.largoCm} cm)
                </option>
              ))
            )}
          </select>
          {habitacion && (
            <button
              type="button"
              onClick={() => onEliminarHabitacion(habitacion.id)}
              title="Eliminar habitación"
              aria-label="Eliminar habitación"
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Cuerpo desplazable */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 pb-10">
        {!habitacion ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Añade o selecciona una habitación para editar sus medidas y elementos.
          </div>
        ) : (
          <>
            {/* Propiedades principales */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Nombre de habitación
                  </span>
                  <input
                    type="text"
                    value={habitacion.nombre}
                    onChange={(e) => patchHab({ nombre: e.target.value })}
                    className="min-h-[42px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Tipo
                  </span>
                  <select
                    value={habitacion.tipo}
                    onChange={(e) => patchHab({ tipo: e.target.value as TipoHabitacion })}
                    className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
                  >
                    {(Object.keys(ETIQUETAS_TIPO_HABITACION) as TipoHabitacion[]).map((t) => (
                      <option key={t} value={t}>
                        {ETIQUETAS_TIPO_HABITACION[t]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Grupo en L (opcional)
                  </span>
                  <input
                    type="text"
                    placeholder="ej. pb-salon"
                    value={habitacion.grupoHabitacion ?? ''}
                    onChange={(e) =>
                      patchHab({
                        grupoHabitacion: e.target.value.trim() === '' ? undefined : e.target.value,
                      })
                    }
                    className="min-h-[42px] rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
                  />
                </label>
              </div>

              {/* Medidas principales */}
              <div className="grid grid-cols-2 gap-2.5">
                <DecimalField
                  label="Ancho (E–O)"
                  value={habitacion.anchoCm}
                  min={20}
                  onChange={(v) => patchHab({ anchoCm: v })}
                />
                <DecimalField
                  label="Largo (N–S)"
                  value={habitacion.largoCm}
                  min={20}
                  onChange={(v) => patchHab({ largoCm: v })}
                />
                <DecimalField
                  label="Posición X"
                  value={habitacion.x}
                  onChange={(v) => patchHab({ x: v })}
                />
                <DecimalField
                  label="Posición Y"
                  value={habitacion.y}
                  onChange={(v) => patchHab({ y: v })}
                />
                <DecimalField
                  label="Altura techo"
                  value={habitacion.alturaTechoCm}
                  min={100}
                  onChange={(v) => patchHab({ alturaTechoCm: v })}
                />
                <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 self-end rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 select-none">
                  <input
                    type="checkbox"
                    checked={habitacion.esExterior}
                    onChange={(e) => patchHab({ esExterior: e.target.checked })}
                    className="h-5 w-5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Es exterior</span>
                </label>
              </div>

              {/* Flags de confirmación + colores */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={habitacion.medidaConfirmada}
                    onChange={(e) => patchHab({ medidaConfirmada: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  Medida confirmada
                </label>
                <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={habitacion.alturaTechoConfirmada}
                    onChange={(e) => patchHab({ alturaTechoConfirmada: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  Techo confirmado
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
                  <span>Color suelo</span>
                  <input
                    type="color"
                    value={habitacion.sueloColorHex}
                    onChange={(e) => patchHab({ sueloColorHex: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
                  <span>Color techo</span>
                  <input
                    type="color"
                    value={habitacion.techoColorHex}
                    onChange={(e) => patchHab({ techoColorHex: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>
            </div>

            {/* 1. Paredes (tabique / abierta / parcial) */}
            <AccordionSection
              title="Paredes (N / S / E / O)"
              icon={<Square className="h-4 w-4" />}
              open={secciones.paredes}
              onToggle={() => toggle('paredes')}
            >
              {DIRECCIONES_PARED.map((dir) => {
                const p = habitacion.paredes[dir];
                const updatePared = (next: typeof p) =>
                  patchHab({
                    paredes: {
                      ...habitacion.paredes,
                      [dir]: next,
                    },
                  });
                return (
                  <div
                    key={dir}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        Pared {ETIQUETAS_PARED[dir]}
                      </span>
                      <input
                        type="color"
                        value={p.colorHex}
                        onChange={(e) => updatePared({ ...p, colorHex: e.target.value })}
                        className="h-6 w-9 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={p.tipo}
                        onChange={(e) => {
                          const tipo = e.target.value as TipoPared;
                          const next = { ...p, tipo };
                          if (tipo === 'parcial') {
                            next.tramoAbiertoCm = p.tramoAbiertoCm ?? 100;
                          } else {
                            delete next.tramoAbiertoCm;
                          }
                          updatePared(next);
                        }}
                        className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                      >
                        <option value="tabique">Tabique</option>
                        <option value="abierta">Abierta (sin muro)</option>
                        <option value="parcial">Parcial</option>
                      </select>
                      {p.tipo === 'parcial' && (
                        <DecimalField
                          label="Tramo abierto"
                          value={p.tramoAbiertoCm ?? 0}
                          min={0}
                          onChange={(v) => updatePared({ ...p, tramoAbiertoCm: v })}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </AccordionSection>

            {/* 2. Zonas de techo (dos o más alturas) */}
            <AccordionSection
              title="Zonas de techo (desniveles)"
              count={habitacion.zonasTecho.length}
              icon={<Layers className="h-4 w-4" />}
              open={secciones.zonasTecho}
              onToggle={() => toggle('zonasTecho')}
              onAdd={addZonaTecho}
            >
              {habitacion.zonasTecho.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Sin desniveles. Añade una zona si parte del techo tiene distinta altura (falso
                  techo, cajón de A/A, viga rebajada...).
                </p>
              ) : (
                habitacion.zonasTecho.map((z, idx) => {
                  const updateZ = (next: Partial<ZonaTecho>) =>
                    patchHab({
                      zonasTecho: habitacion.zonasTecho.map((item, i) =>
                        i === idx ? { ...item, ...next } : item,
                      ),
                    });
                  const removeZ = () =>
                    patchHab({
                      zonasTecho: habitacion.zonasTecho.filter((_, i) => i !== idx),
                    });
                  return (
                    <div
                      key={z.id}
                      className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={z.nombre}
                          onChange={(e) => updateZ({ nombre: e.target.value })}
                          className="min-h-[38px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={removeZ}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <DecimalField
                          label="Altura zona"
                          value={z.alturaCm}
                          min={100}
                          onChange={(v) => updateZ({ alturaCm: v })}
                        />
                        <DecimalField
                          label="Ancho"
                          value={z.anchoCm}
                          min={10}
                          onChange={(v) => updateZ({ anchoCm: v })}
                        />
                        <DecimalField
                          label="Largo"
                          value={z.largoCm}
                          min={10}
                          onChange={(v) => updateZ({ largoCm: v })}
                        />
                        <DecimalField
                          label="X local"
                          value={z.x}
                          min={0}
                          onChange={(v) => updateZ({ x: v })}
                        />
                        <DecimalField
                          label="Y local"
                          value={z.y}
                          min={0}
                          onChange={(v) => updateZ({ y: v })}
                        />
                        <label className="flex items-center justify-between self-end rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700">
                          <span>Color</span>
                          <input
                            type="color"
                            value={z.colorHex}
                            onChange={(e) => updateZ({ colorHex: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })
              )}
            </AccordionSection>

            {/* 3. Puertas */}
            <AccordionSection
              title="Puertas"
              count={habitacion.puertas.length}
              icon={<DoorOpen className="h-4 w-4" />}
              open={secciones.puertas}
              onToggle={() => toggle('puertas')}
              onAdd={addPuerta}
            >
              {habitacion.puertas.length === 0 ? (
                <p className="text-xs text-slate-500">No hay puertas en esta habitación.</p>
              ) : (
                habitacion.puertas.map((p, idx) => {
                  const updateP = (next: Partial<Puerta>) =>
                    patchHab({
                      puertas: habitacion.puertas.map((item, i) =>
                        i === idx ? { ...item, ...next } : item,
                      ),
                    });
                  const removeP = () =>
                    patchHab({ puertas: habitacion.puertas.filter((_, i) => i !== idx) });
                  return (
                    <div
                      key={p.id}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          Puerta #{idx + 1} · {ETIQUETAS_PARED[p.pared]}
                        </span>
                        <button
                          type="button"
                          onClick={removeP}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Pared
                          </span>
                          <select
                            value={p.pared}
                            onChange={(e) => updateP({ pared: e.target.value as DireccionPared })}
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-medium"
                          >
                            {DIRECCIONES_PARED.map((d) => (
                              <option key={d} value={d}>
                                {ETIQUETAS_PARED[d]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Apertura
                          </span>
                          <select
                            value={p.apertura}
                            onChange={(e) => updateP({ apertura: e.target.value as TipoApertura })}
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-medium"
                          >
                            <option value="interior">Interior</option>
                            <option value="exterior">Exterior</option>
                            <option value="corredera">Corredera</option>
                          </select>
                        </label>
                        <DecimalField
                          label="Posición"
                          value={p.posicionCm}
                          min={0}
                          onChange={(v) => updateP({ posicionCm: v })}
                        />
                        <DecimalField
                          label="Ancho"
                          value={p.anchoCm}
                          min={30}
                          onChange={(v) => updateP({ anchoCm: v })}
                        />
                        <DecimalField
                          label="Alto"
                          value={p.altoCm}
                          min={100}
                          onChange={(v) => updateP({ altoCm: v })}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </AccordionSection>

            {/* 4. Ventanas */}
            <AccordionSection
              title="Ventanas"
              count={habitacion.ventanas.length}
              icon={<Square className="h-4 w-4" />}
              open={secciones.ventanas}
              onToggle={() => toggle('ventanas')}
              onAdd={addVentana}
            >
              {habitacion.ventanas.length === 0 ? (
                <p className="text-xs text-slate-500">No hay ventanas en esta habitación.</p>
              ) : (
                habitacion.ventanas.map((v, idx) => {
                  const updateV = (next: Partial<Ventana>) =>
                    patchHab({
                      ventanas: habitacion.ventanas.map((item, i) =>
                        i === idx ? { ...item, ...next } : item,
                      ),
                    });
                  const removeV = () =>
                    patchHab({ ventanas: habitacion.ventanas.filter((_, i) => i !== idx) });
                  return (
                    <div
                      key={v.id}
                      className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/40 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          Ventana #{idx + 1} · {ETIQUETAS_PARED[v.pared]}
                        </span>
                        <button
                          type="button"
                          onClick={removeV}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1 sm:col-span-2">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Pared
                          </span>
                          <select
                            value={v.pared}
                            onChange={(e) => updateV({ pared: e.target.value as DireccionPared })}
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-medium"
                          >
                            {DIRECCIONES_PARED.map((d) => (
                              <option key={d} value={d}>
                                {ETIQUETAS_PARED[d]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <DecimalField
                          label="Posición"
                          value={v.posicionCm}
                          min={0}
                          onChange={(val) => updateV({ posicionCm: val })}
                        />
                        <DecimalField
                          label="Ancho"
                          value={v.anchoCm}
                          min={20}
                          onChange={(val) => updateV({ anchoCm: val })}
                        />
                        <DecimalField
                          label="Alto"
                          value={v.altoCm}
                          min={20}
                          onChange={(val) => updateV({ altoCm: val })}
                        />
                        <DecimalField
                          label="Altura suelo"
                          value={v.alturaSueloCm}
                          min={0}
                          onChange={(val) => updateV({ alturaSueloCm: val })}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </AccordionSection>

            {/* 5. Instalaciones eléctricas */}
            <AccordionSection
              title="Instalaciones eléctricas"
              count={habitacion.instalaciones.length}
              icon={<Zap className="h-4 w-4" />}
              open={secciones.instalaciones}
              onToggle={() => toggle('instalaciones')}
              onAdd={addInstalacion}
            >
              {habitacion.instalaciones.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Sin enchufes ni interruptores aún. Añádelos aquí y aparecerán con cotas en el
                  Alzado de Pared.
                </p>
              ) : (
                habitacion.instalaciones.map((inst, idx) => {
                  const updateI = (next: Partial<InstalacionElectrica>) =>
                    patchHab({
                      instalaciones: habitacion.instalaciones.map((item, i) =>
                        i === idx ? { ...item, ...next } : item,
                      ),
                    });
                  const removeI = () =>
                    patchHab({
                      instalaciones: habitacion.instalaciones.filter((_, i) => i !== idx),
                    });
                  return (
                    <div
                      key={inst.id}
                      className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/40 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {ETIQUETAS_INSTALACION[inst.tipo]} #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={removeI}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Tipo
                          </span>
                          <select
                            value={inst.tipo}
                            onChange={(e) =>
                              updateI({ tipo: e.target.value as TipoInstalacion })
                            }
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium"
                          >
                            {(Object.keys(ETIQUETAS_INSTALACION) as TipoInstalacion[]).map((t) => (
                              <option key={t} value={t}>
                                {ETIQUETAS_INSTALACION[t]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Ubicación
                          </span>
                          <select
                            value={inst.pared}
                            onChange={(e) =>
                              updateI({ pared: e.target.value as ParedInstalacion })
                            }
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium"
                          >
                            {DIRECCIONES_PARED.map((d) => (
                              <option key={d} value={d}>
                                {ETIQUETAS_PARED[d]}
                              </option>
                            ))}
                            <option value="techo">Techo</option>
                          </select>
                        </label>
                        <DecimalField
                          label="Dist. izq."
                          value={inst.posicionCm}
                          min={0}
                          onChange={(val) => updateI({ posicionCm: val })}
                        />
                        <DecimalField
                          label="Altura suelo"
                          value={inst.alturaSueloCm}
                          min={0}
                          onChange={(val) => updateI({ alturaSueloCm: val })}
                        />
                        <DecimalField
                          label="Unidades"
                          value={inst.unidades}
                          min={1}
                          suffix="ud"
                          onChange={(val) => updateI({ unidades: Math.max(1, Math.round(val)) })}
                        />
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Notas
                          </span>
                          <input
                            type="text"
                            value={inst.notas}
                            onChange={(e) => updateI({ notas: e.target.value })}
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })
              )}
            </AccordionSection>

            {/* 6. Elementos arquitectónicos */}
            <AccordionSection
              title="Elementos arquitectónicos"
              count={habitacion.elementosArquitectonicos.length}
              icon={<Wrench className="h-4 w-4" />}
              open={secciones.elementos}
              onToggle={() => toggle('elementos')}
              onAdd={addElemento}
            >
              {habitacion.elementosArquitectonicos.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Sin pilares, armarios empotrados, radiadores ni escaleras en esta habitación.
                </p>
              ) : (
                habitacion.elementosArquitectonicos.map((el, idx) => {
                  const updateE = (next: Partial<ElementoArquitectonico>) =>
                    patchHab({
                      elementosArquitectonicos: habitacion.elementosArquitectonicos.map(
                        (item, i) => (i === idx ? { ...item, ...next } : item),
                      ),
                    });
                  const removeE = () =>
                    patchHab({
                      elementosArquitectonicos: habitacion.elementosArquitectonicos.filter(
                        (_, i) => i !== idx,
                      ),
                    });
                  return (
                    <div
                      key={el.id}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={el.nombre}
                          onChange={(e) => updateE({ nombre: e.target.value })}
                          className="min-h-[38px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={removeE}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Tipo
                          </span>
                          <select
                            value={el.tipo}
                            onChange={(e) =>
                              updateE({ tipo: e.target.value as TipoElementoArquitectonico })
                            }
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium"
                          >
                            {(Object.keys(ETIQUETAS_ELEMENTO) as TipoElementoArquitectonico[]).map(
                              (t) => (
                                <option key={t} value={t}>
                                  {ETIQUETAS_ELEMENTO[t]}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold uppercase text-slate-500">
                            Anclaje
                          </span>
                          <select
                            value={el.anclaje}
                            onChange={(e) => {
                              const anclaje = e.target.value as AnclajeElemento;
                              updateE({
                                anclaje,
                                pared: anclaje === 'pared' ? (el.pared ?? 'norte') : null,
                              });
                            }}
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium"
                          >
                            <option value="suelo">Suelo</option>
                            <option value="pared">Pared</option>
                            <option value="techo">Techo</option>
                          </select>
                        </label>
                        {el.anclaje === 'pared' && (
                          <>
                            <label className="flex flex-col gap-1">
                              <span className="text-[11px] font-semibold uppercase text-slate-500">
                                Pared
                              </span>
                              <select
                                value={el.pared ?? 'norte'}
                                onChange={(e) =>
                                  updateE({ pared: e.target.value as DireccionPared })
                                }
                                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium"
                              >
                                {DIRECCIONES_PARED.map((d) => (
                                  <option key={d} value={d}>
                                    {ETIQUETAS_PARED[d]}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <DecimalField
                              label="Pos. pared"
                              value={el.posicionParedCm}
                              min={0}
                              onChange={(val) => updateE({ posicionParedCm: val })}
                            />
                          </>
                        )}
                        <DecimalField
                          label="Ancho"
                          value={el.anchoCm}
                          min={5}
                          onChange={(val) => updateE({ anchoCm: val })}
                        />
                        <DecimalField
                          label="Fondo"
                          value={el.fondoCm}
                          min={5}
                          onChange={(val) => updateE({ fondoCm: val })}
                        />
                        <DecimalField
                          label="Alto"
                          value={el.altoCm}
                          min={5}
                          onChange={(val) => updateE({ altoCm: val })}
                        />
                        <DecimalField
                          label="Altura suelo"
                          value={el.alturaSueloCm}
                          min={0}
                          onChange={(val) => updateE({ alturaSueloCm: val })}
                        />
                        <DecimalField
                          label="X local"
                          value={el.x}
                          min={0}
                          onChange={(val) => updateE({ x: val })}
                        />
                        <DecimalField
                          label="Y local"
                          value={el.y}
                          min={0}
                          onChange={(val) => updateE({ y: val })}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </AccordionSection>
          </>
        )}
      </div>
    </aside>
  );
};
