import React, { useEffect, useRef, useState } from 'react';
import {
  AlignHorizontalJustifyCenter,
  AlertTriangle,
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
  DeslizamientoCorredera,
  DireccionPared,
  ETIQUETAS_ELEMENTO,
  ETIQUETAS_INSTALACION,
  ETIQUETAS_TIPO_HABITACION,
  ElementoArquitectonico,
  ElementoSeleccionado,
  Habitacion,
  InstalacionElectrica,
  LadoBisagra,
  ParedInstalacion,
  Planta,
  Puerta,
  SentidoApertura,
  TipoAperturaPuerta,
  TipoAperturaVentana,
  TipoElementoArquitectonico,
  TipoElementoSeleccionado,
  TipoHabitacion,
  TipoInstalacion,
  TipoPared,
  Ventana,
  VistaActiva,
  ZonaTecho,
  resolverAperturaPuerta,
  resolverAperturaVentana,
  resolverTamanoInstalacion,
} from '../types/casa';
import {
  longitudParedCm,
  obtenerSegmentosParedInterior,
  redondearCm,
} from '../utils/geometria';
import { etiquetaParedCompleta, etiquetaParedConPosicion } from '../utils/orientacion';
import { generarId } from '../utils/storage';

interface RoomEditorPanelProps {
  planta: Planta;
  habitacion: Habitacion | null;
  paredActiva: DireccionPared;
  onCambiarPared: (dir: DireccionPared) => void;
  vistaActiva: VistaActiva;
  orientacionNorteGrados: number;
  elementoSeleccionado?: ElementoSeleccionado | null;
  onSeleccionarElemento?: (sel: ElementoSeleccionado | null) => void;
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
  max?: number;
  suffix?: string;
}

const DecimalField: React.FC<DecimalFieldProps> = ({
  label,
  value,
  onChange,
  min,
  max,
  suffix = 'cm',
}) => {
  const [text, setText] = useState(String(redondearCm(value)));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setText(String(redondearCm(value)));
    }
  }, [value]);

  const handleChange = (raw: string) => {
    // Permitir edición libre (vacío, signo negativo si procede, coma o punto decimal) sin saltar el cursor
    setText(raw);
    const normalized = raw.replace(',', '.').trim();
    if (normalized === '' || normalized === '-' || normalized === '.' || normalized.endsWith('.')) {
      return;
    }
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      let next = parsed;
      if (min !== undefined) next = Math.max(min, next);
      if (max !== undefined) next = Math.min(max, next);
      onChange(redondearCm(next));
    }
  };

  const handleFocus = () => {
    isFocusedRef.current = true;
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    const normalized = text.replace(',', '.').trim();
    const parsed = Number(normalized);
    if (normalized !== '' && Number.isFinite(parsed)) {
      let next = parsed;
      if (min !== undefined) next = Math.max(min, next);
      if (max !== undefined) next = Math.min(max, next);
      const limpio = redondearCm(next);
      onChange(limpio);
      setText(String(limpio));
    } else {
      setText(String(redondearCm(value)));
    }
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
          onFocus={handleFocus}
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

interface AperturaControlsProps {
  esVentana: boolean;
  tipoApertura: TipoAperturaVentana;
  sentidoApertura: SentidoApertura;
  ladoBisagra: LadoBisagra;
  deslizamientoCorredera: DeslizamientoCorredera;
  onChange: (next: {
    tipoApertura: TipoAperturaVentana;
    sentidoApertura: SentidoApertura;
    ladoBisagra: LadoBisagra;
    deslizamientoCorredera: DeslizamientoCorredera;
  }) => void;
}

const AperturaControls: React.FC<AperturaControlsProps> = ({
  esVentana,
  tipoApertura,
  sentidoApertura,
  ladoBisagra,
  deslizamientoCorredera,
  onChange,
}) => {
  const tipos: { id: TipoAperturaVentana; label: string }[] = esVentana
    ? [
        { id: 'hoja', label: '1 hoja' },
        { id: 'doble_hoja', label: 'Doble hoja' },
        { id: 'corredera', label: 'Corredera' },
        { id: 'fija', label: 'Fija' },
      ]
    : [
        { id: 'hoja', label: '1 hoja' },
        { id: 'doble_hoja', label: 'Doble hoja' },
        { id: 'corredera', label: 'Corredera' },
      ];

  const emit = (
    parcial: Partial<{
      tipoApertura: TipoAperturaVentana;
      sentidoApertura: SentidoApertura;
      ladoBisagra: LadoBisagra;
      deslizamientoCorredera: DeslizamientoCorredera;
    }>,
  ) =>
    onChange({
      tipoApertura,
      sentidoApertura,
      ladoBisagra,
      deslizamientoCorredera,
      ...parcial,
    });

  return (
    <div className="col-span-2 space-y-2 rounded-xl border border-slate-200 bg-white/90 p-2.5">
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Tipo de apertura
        </span>
        <div
          className={`mt-1 grid gap-1.5 ${esVentana ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}
        >
          {tipos.map((t) => {
            const active = tipoApertura === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => emit({ tipoApertura: t.id })}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {(tipoApertura === 'hoja' || tipoApertura === 'doble_hoja') && (
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Abre hacia
          </span>
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'interior', label: 'Interior' },
                { id: 'exterior', label: 'Exterior' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => emit({ sentidoApertura: opt.id })}
                className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  sentidoApertura === opt.id
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {tipoApertura === 'hoja' && (
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Bisagra (mirando desde dentro)
          </span>
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'izquierda', label: 'Izquierda' },
                { id: 'derecha', label: 'Derecha' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => emit({ ladoBisagra: opt.id })}
                className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  ladoBisagra === opt.id
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {tipoApertura === 'corredera' && (
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Desliza
          </span>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'izquierda', label: 'Izquierda' },
                { id: 'derecha', label: 'Derecha' },
                { id: 'doble', label: '2 hojas' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => emit({ deslizamientoCorredera: opt.id })}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                  deslizamientoCorredera === opt.id
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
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

function resolverParedPorDefecto(
  hab: Habitacion,
  paredActiva: DireccionPared,
  vistaActiva: VistaActiva,
): DireccionPared {
  if (vistaActiva === 'alzado') {
    return paredActiva;
  }
  if (hab.paredes[paredActiva].tipo !== 'abierta') {
    return paredActiva;
  }
  const tabique = DIRECCIONES_PARED.find((d) => hab.paredes[d].tipo === 'tabique');
  if (tabique) return tabique;
  const parcial = DIRECCIONES_PARED.find((d) => hab.paredes[d].tipo === 'parcial');
  return parcial ?? paredActiva;
}

function calcularPosicionCentradaEnPared(
  hab: Habitacion,
  pared: DireccionPared,
  anchoElementoCm: number,
  habitacionesPlanta: Habitacion[],
): { posicionCm: number; anchoAjustadoCm: number } {
  const geom = obtenerSegmentosParedInterior(hab, pared, habitacionesPlanta);
  // Usar el tramo sólido más largo si existe; si toda la pared es abierta, usar la longitud total
  let inicio = 0;
  let len = longitudParedCm(hab, pared);
  if (geom.solidos.length > 0) {
    const mejor = geom.solidos.reduce((a, b) =>
      b.finCm - b.inicioCm > a.finCm - a.inicioCm ? b : a,
    );
    inicio = mejor.inicioCm;
    len = mejor.finCm - mejor.inicioCm;
  }
  const anchoAjustadoCm =
    anchoElementoCm > 0 ? Math.max(10, Math.min(anchoElementoCm, Math.floor(len))) : 0;
  const posicionCm = Math.max(0, redondearCm(inicio + (len - anchoAjustadoCm) / 2));
  return { posicionCm, anchoAjustadoCm };
}

function acotarPosicionHueco(
  posicionCm: number,
  anchoElementoCm: number,
  longitudPared: number,
): number {
  const maxIzq = Math.max(0, longitudPared - anchoElementoCm);
  return redondearCm(Math.max(0, Math.min(maxIzq, posicionCm)));
}

function calcularCoordsElementoEnPared(
  hab: Habitacion,
  pared: DireccionPared,
  posicionParedCm: number,
  anchoElCm: number,
  fondoCm: number,
): { x: number; y: number } {
  switch (pared) {
    case 'norte':
      return { x: posicionParedCm, y: 0 };
    case 'sur':
      return {
        x: Math.max(0, redondearCm(hab.anchoCm - posicionParedCm - anchoElCm)),
        y: Math.max(0, hab.largoCm - fondoCm),
      };
    case 'oeste':
      return {
        x: 0,
        y: Math.max(0, redondearCm(hab.largoCm - posicionParedCm - anchoElCm)),
      };
    case 'este':
      return { x: Math.max(0, hab.anchoCm - fondoCm), y: posicionParedCm };
  }
}

export const RoomEditorPanel: React.FC<RoomEditorPanelProps> = ({
  planta,
  habitacion,
  paredActiva,
  onCambiarPared,
  vistaActiva,
  orientacionNorteGrados,
  elementoSeleccionado,
  onSeleccionarElemento,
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
  const [fichasAbiertas, setFichasAbiertas] = useState<Record<string, boolean>>({});
  const [ultimoCreadoId, setUltimoCreadoId] = useState<string | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!elementoSeleccionado || !habitacion) return;
    if (elementoSeleccionado.habitacionId !== habitacion.id) return;
    const mapSeccion: Record<TipoElementoSeleccionado, string> = {
      puerta: 'puertas',
      ventana: 'ventanas',
      instalacion: 'instalaciones',
      elemento: 'elementos',
    };
    const sec = mapSeccion[elementoSeleccionado.tipo];
    setSecciones((s) => ({ ...s, [sec]: true }));
    setFichasAbiertas((prev) => ({ ...prev, [elementoSeleccionado.id]: true }));
    setUltimoCreadoId(elementoSeleccionado.id);
  }, [elementoSeleccionado, habitacion]);

  useEffect(() => {
    if (!ultimoCreadoId) return;
    const timer = window.setTimeout(() => {
      itemRefs.current[ultimoCreadoId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [ultimoCreadoId, secciones, fichasAbiertas]);

  const toggle = (k: string) => setSecciones((prev) => ({ ...prev, [k]: !prev[k] }));
  const toggleFicha = (id: string, tipo?: TipoElementoSeleccionado) => {
    const abrir = !(fichasAbiertas[id] ?? false);
    setFichasAbiertas((prev) => ({ ...prev, [id]: abrir }));
    if (abrir && tipo && habitacion) {
      onSeleccionarElemento?.({ habitacionId: habitacion.id, tipo, id });
    }
  };

  const abrirFichaNueva = (
    seccion: string,
    id: string,
    tipoSel?: TipoElementoSeleccionado,
  ) => {
    setSecciones((s) => ({ ...s, [seccion]: true }));
    setFichasAbiertas((prev) => ({ ...prev, [id]: true }));
    setUltimoCreadoId(id);
    if (tipoSel && habitacion) {
      onSeleccionarElemento?.({ habitacionId: habitacion.id, tipo: tipoSel, id });
    }
  };

  const patchHab = (parcial: Partial<Habitacion>) => {
    if (!habitacion) return;
    const next: Habitacion = { ...habitacion, ...parcial };
    // Si cambió el ancho o largo de la habitación, reajustar posicionCm de puertas y ventanas para que no sobresalgan
    if (parcial.anchoCm !== undefined || parcial.largoCm !== undefined) {
      next.puertas = next.puertas.map((p) => {
        const len = longitudParedCm(next, p.pared);
        return { ...p, posicionCm: acotarPosicionHueco(p.posicionCm, p.anchoCm, len) };
      });
      next.ventanas = next.ventanas.map((v) => {
        const len = longitudParedCm(next, v.pared);
        return { ...v, posicionCm: acotarPosicionHueco(v.posicionCm, v.anchoCm, len) };
      });
    }
    onActualizarHabitacion(next);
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
    patchHab({ zonasTecho: [...habitacion.zonasTecho, nueva] });
    abrirFichaNueva('zonasTecho', nueva.id);
  };

  const addPuerta = () => {
    if (!habitacion) return;
    const pared = resolverParedPorDefecto(habitacion, paredActiva, vistaActiva);
    const { posicionCm, anchoAjustadoCm } = calcularPosicionCentradaEnPared(
      habitacion,
      pared,
      72,
      planta.habitaciones,
    );
    const nueva: Puerta = {
      id: generarId('puerta'),
      pared,
      posicionCm,
      anchoCm: anchoAjustadoCm,
      altoCm: Math.min(205, habitacion.alturaTechoCm),
      apertura: 'interior',
      tipoApertura: 'hoja',
      sentidoApertura: 'interior',
      ladoBisagra: 'izquierda',
      medidaConfirmada: false,
    };
    patchHab({ puertas: [...habitacion.puertas, nueva] });
    abrirFichaNueva('puertas', nueva.id, 'puerta');
  };

  const addVentana = () => {
    if (!habitacion) return;
    const pared = resolverParedPorDefecto(habitacion, paredActiva, vistaActiva);
    const { posicionCm, anchoAjustadoCm } = calcularPosicionCentradaEnPared(
      habitacion,
      pared,
      100,
      planta.habitaciones,
    );
    const nueva: Ventana = {
      id: generarId('ventana'),
      pared,
      posicionCm,
      anchoCm: anchoAjustadoCm,
      altoCm: 120,
      alturaSueloCm: 100,
      tipoApertura: 'doble_hoja',
      sentidoApertura: 'interior',
      medidaConfirmada: false,
    };
    patchHab({ ventanas: [...habitacion.ventanas, nueva] });
    abrirFichaNueva('ventanas', nueva.id, 'ventana');
  };

  const addInstalacion = () => {
    if (!habitacion) return;
    const pared = resolverParedPorDefecto(habitacion, paredActiva, vistaActiva);
    const { posicionCm } = calcularPosicionCentradaEnPared(
      habitacion,
      pared,
      0,
      planta.habitaciones,
    );
    const nueva: InstalacionElectrica = {
      id: generarId('inst'),
      tipo: 'enchufe',
      pared,
      posicionCm,
      alturaSueloCm: 30,
      unidades: 1,
      anchoCm: 8,
      altoCm: 8,
      notas: '',
    };
    patchHab({ instalaciones: [...habitacion.instalaciones, nueva] });
    abrirFichaNueva('instalaciones', nueva.id, 'instalacion');
  };

  const addElemento = () => {
    if (!habitacion) return;
    const pared = resolverParedPorDefecto(habitacion, paredActiva, vistaActiva);
    const fondoCm = 55;
    const { posicionCm, anchoAjustadoCm } = calcularPosicionCentradaEnPared(
      habitacion,
      pared,
      100,
      planta.habitaciones,
    );
    const coords = calcularCoordsElementoEnPared(
      habitacion,
      pared,
      posicionCm,
      anchoAjustadoCm,
      fondoCm,
    );
    const nuevo: ElementoArquitectonico = {
      id: generarId('elem'),
      nombre: 'Elemento nuevo',
      tipo: 'armario_empotrado',
      anclaje: 'pared',
      pared,
      x: coords.x,
      y: coords.y,
      posicionParedCm: posicionCm,
      anchoCm: anchoAjustadoCm,
      fondoCm,
      altoCm: Math.min(240, habitacion.alturaTechoCm),
      alturaSueloCm: 0,
      medidaConfirmada: false,
    };
    patchHab({ elementosArquitectonicos: [...habitacion.elementosArquitectonicos, nuevo] });
    abrirFichaNueva('elementos', nuevo.id, 'elemento');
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
              title="Paredes (rumbo real)"
              icon={<Square className="h-4 w-4" />}
              open={secciones.paredes}
              onToggle={() => toggle('paredes')}
            >
              {DIRECCIONES_PARED.map((dir) => {
                const p = habitacion.paredes[dir];
                const esActiva = dir === paredActiva;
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
                    className={`space-y-2 rounded-xl border p-2.5 transition ${
                      esActiva
                        ? 'border-sky-400 bg-sky-50/50'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onCambiarPared(dir)}
                        className="flex items-center gap-1.5 text-left text-xs font-bold text-slate-800 hover:text-sky-700"
                      >
                        <span>{etiquetaParedCompleta(dir, orientacionNorteGrados)}</span>
                        {esActiva && (
                          <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Activa
                          </span>
                        )}
                      </button>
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
                  const abierta = fichasAbiertas[z.id] ?? true;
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
                      ref={(el) => {
                        itemRefs.current[z.id] = el;
                      }}
                      className={`space-y-2 rounded-xl border p-2.5 ${
                        ultimoCreadoId === z.id
                          ? 'border-sky-400 bg-indigo-50/70 ring-2 ring-sky-400/30'
                          : 'border-indigo-200 bg-indigo-50/40'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFicha(z.id)}
                          className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                        >
                          {abierta ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          <span>
                            {z.nombre} · h {z.alturaCm} cm
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={removeZ}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {abierta && (
                        <>
                          <input
                            type="text"
                            value={z.nombre}
                            onChange={(e) => updateZ({ nombre: e.target.value })}
                            className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                          />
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
                        </>
                      )}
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
                  const abierta = fichasAbiertas[p.id] ?? false;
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
                      ref={(el) => {
                        itemRefs.current[p.id] = el;
                      }}
                      className={`space-y-2 rounded-xl border p-2.5 ${
                        ultimoCreadoId === p.id
                          ? 'border-sky-400 bg-sky-50/50 ring-2 ring-sky-400/30'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFicha(p.id, 'puerta')}
                          className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                        >
                          {abierta ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          <span>
                            Puerta #{idx + 1} · {etiquetaParedConPosicion(p.pared, orientacionNorteGrados)}{' '}
                            ({p.anchoCm}×{p.altoCm})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={removeP}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {abierta && (() => {
                        const wallLen = longitudParedCm(habitacion, p.pared);
                        const excede = p.anchoCm > wallLen;
                        const distDerecha = redondearCm(
                          Math.max(0, wallLen - p.posicionCm - p.anchoCm),
                        );
                        const ap = resolverAperturaPuerta(p);
                        return (
                          <div className="space-y-2">
                            {excede && (
                              <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>
                                  El ancho de la puerta ({p.anchoCm} cm) supera la longitud de la
                                  pared ({wallLen} cm).
                                </span>
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                              <label className="col-span-2 flex flex-col gap-1">
                                <span className="text-[11px] font-semibold uppercase text-slate-500">
                                  Pared
                                </span>
                                <select
                                  value={p.pared}
                                  onChange={(e) => {
                                    const nuevaPared = e.target.value as DireccionPared;
                                    const nuevaLen = longitudParedCm(habitacion, nuevaPared);
                                    updateP({
                                      pared: nuevaPared,
                                      posicionCm: acotarPosicionHueco(
                                        p.posicionCm,
                                        p.anchoCm,
                                        nuevaLen,
                                      ),
                                    });
                                  }}
                                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold"
                                >
                                  {DIRECCIONES_PARED.map((d) => (
                                    <option key={d} value={d}>
                                      {etiquetaParedCompleta(d, orientacionNorteGrados)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <AperturaControls
                                esVentana={false}
                                tipoApertura={ap.tipoApertura}
                                sentidoApertura={ap.sentidoApertura}
                                ladoBisagra={ap.ladoBisagra}
                                deslizamientoCorredera={ap.deslizamientoCorredera}
                                onChange={(next) => {
                                  const tipoP = next.tipoApertura as TipoAperturaPuerta;
                                  updateP({
                                    tipoApertura: tipoP,
                                    sentidoApertura: next.sentidoApertura,
                                    ladoBisagra: next.ladoBisagra,
                                    deslizamientoCorredera: next.deslizamientoCorredera,
                                    // Mantener sincronizado el campo histórico `apertura`
                                    apertura:
                                      tipoP === 'corredera' ? 'corredera' : next.sentidoApertura,
                                  });
                                }}
                              />
                              <DecimalField
                                label="Desde izquierda"
                                value={p.posicionCm}
                                min={0}
                                max={Math.max(0, wallLen - p.anchoCm)}
                                onChange={(valIzq) =>
                                  updateP({
                                    posicionCm: acotarPosicionHueco(valIzq, p.anchoCm, wallLen),
                                  })
                                }
                              />
                              <DecimalField
                                label="Desde derecha"
                                value={distDerecha}
                                min={0}
                                max={Math.max(0, wallLen - p.anchoCm)}
                                onChange={(valDer) => {
                                  const nuevaIzq = wallLen - p.anchoCm - valDer;
                                  updateP({
                                    posicionCm: acotarPosicionHueco(nuevaIzq, p.anchoCm, wallLen),
                                  });
                                }}
                              />
                              <div className="col-span-2 flex items-center justify-between gap-2">
                                <span className="text-[11px] text-slate-500">
                                  Pared: <strong>{wallLen} cm</strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateP({
                                      posicionCm: acotarPosicionHueco(
                                        (wallLen - p.anchoCm) / 2,
                                        p.anchoCm,
                                        wallLen,
                                      ),
                                    })
                                  }
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700 transition hover:bg-sky-100"
                                >
                                  <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
                                  Centrar
                                </button>
                              </div>
                              <DecimalField
                                label="Ancho"
                                value={p.anchoCm}
                                min={30}
                                onChange={(nuevoAncho) =>
                                  updateP({
                                    anchoCm: nuevoAncho,
                                    posicionCm: acotarPosicionHueco(
                                      p.posicionCm,
                                      nuevoAncho,
                                      wallLen,
                                    ),
                                  })
                                }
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
                      })()}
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
                  const abierta = fichasAbiertas[v.id] ?? false;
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
                      ref={(el) => {
                        itemRefs.current[v.id] = el;
                      }}
                      className={`space-y-2 rounded-xl border p-2.5 ${
                        ultimoCreadoId === v.id
                          ? 'border-sky-500 bg-sky-50/80 ring-2 ring-sky-400/30'
                          : 'border-sky-200 bg-sky-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFicha(v.id, 'ventana')}
                          className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                        >
                          {abierta ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          <span>
                            Ventana #{idx + 1} · {etiquetaParedConPosicion(v.pared, orientacionNorteGrados)}{' '}
                            ({v.anchoCm}×{v.altoCm})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={removeV}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {abierta && (() => {
                        const wallLen = longitudParedCm(habitacion, v.pared);
                        const excede = v.anchoCm > wallLen;
                        const distDerecha = redondearCm(
                          Math.max(0, wallLen - v.posicionCm - v.anchoCm),
                        );
                        const ap = resolverAperturaVentana(v);
                        return (
                          <div className="space-y-2">
                            {excede && (
                              <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>
                                  El ancho de la ventana ({v.anchoCm} cm) supera la longitud de la
                                  pared ({wallLen} cm).
                                </span>
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                              <label className="flex flex-col gap-1 col-span-2">
                                <span className="text-[11px] font-semibold uppercase text-slate-500">
                                  Pared
                                </span>
                                <select
                                  value={v.pared}
                                  onChange={(e) => {
                                    const nuevaPared = e.target.value as DireccionPared;
                                    const nuevaLen = longitudParedCm(habitacion, nuevaPared);
                                    updateV({
                                      pared: nuevaPared,
                                      posicionCm: acotarPosicionHueco(
                                        v.posicionCm,
                                        v.anchoCm,
                                        nuevaLen,
                                      ),
                                    });
                                  }}
                                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-medium"
                                >
                                  {DIRECCIONES_PARED.map((d) => (
                                    <option key={d} value={d}>
                                      {etiquetaParedCompleta(d, orientacionNorteGrados)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <AperturaControls
                                esVentana={true}
                                tipoApertura={ap.tipoApertura}
                                sentidoApertura={ap.sentidoApertura}
                                ladoBisagra={ap.ladoBisagra}
                                deslizamientoCorredera={ap.deslizamientoCorredera}
                                onChange={(next) =>
                                  updateV({
                                    tipoApertura: next.tipoApertura,
                                    sentidoApertura: next.sentidoApertura,
                                    ladoBisagra: next.ladoBisagra,
                                    deslizamientoCorredera: next.deslizamientoCorredera,
                                  })
                                }
                              />
                              <DecimalField
                                label="Desde izquierda"
                                value={v.posicionCm}
                                min={0}
                                max={Math.max(0, wallLen - v.anchoCm)}
                                onChange={(valIzq) =>
                                  updateV({
                                    posicionCm: acotarPosicionHueco(valIzq, v.anchoCm, wallLen),
                                  })
                                }
                              />
                              <DecimalField
                                label="Desde derecha"
                                value={distDerecha}
                                min={0}
                                max={Math.max(0, wallLen - v.anchoCm)}
                                onChange={(valDer) => {
                                  const nuevaIzq = wallLen - v.anchoCm - valDer;
                                  updateV({
                                    posicionCm: acotarPosicionHueco(nuevaIzq, v.anchoCm, wallLen),
                                  });
                                }}
                              />
                              <div className="col-span-2 flex items-center justify-between gap-2">
                                <span className="text-[11px] text-slate-500">
                                  Pared: <strong>{wallLen} cm</strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateV({
                                      posicionCm: acotarPosicionHueco(
                                        (wallLen - v.anchoCm) / 2,
                                        v.anchoCm,
                                        wallLen,
                                      ),
                                    })
                                  }
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700 transition hover:bg-sky-100"
                                >
                                  <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
                                  Centrar
                                </button>
                              </div>
                              <DecimalField
                                label="Ancho"
                                value={v.anchoCm}
                                min={20}
                                onChange={(nuevoAncho) =>
                                  updateV({
                                    anchoCm: nuevoAncho,
                                    posicionCm: acotarPosicionHueco(
                                      v.posicionCm,
                                      nuevoAncho,
                                      wallLen,
                                    ),
                                  })
                                }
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
                      })()}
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
                  const abierta = fichasAbiertas[inst.id] ?? false;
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
                  const ubicacionTxt =
                    inst.pared === 'techo'
                      ? 'Techo'
                      : etiquetaParedConPosicion(inst.pared, orientacionNorteGrados);
                  return (
                    <div
                      key={inst.id}
                      ref={(el) => {
                        itemRefs.current[inst.id] = el;
                      }}
                      className={`space-y-2 rounded-xl border p-2.5 ${
                        ultimoCreadoId === inst.id
                          ? 'border-sky-400 bg-amber-50/80 ring-2 ring-sky-400/30'
                          : 'border-amber-200 bg-amber-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFicha(inst.id, 'instalacion')}
                          className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                        >
                          {abierta ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          <span>
                            {ETIQUETAS_INSTALACION[inst.tipo]} #{idx + 1} · {ubicacionTxt}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={removeI}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {abierta && (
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
                              {(Object.keys(ETIQUETAS_INSTALACION) as TipoInstalacion[]).map(
                                (t) => (
                                  <option key={t} value={t}>
                                    {ETIQUETAS_INSTALACION[t]}
                                  </option>
                                ),
                              )}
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
                              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-xs font-semibold"
                            >
                              {DIRECCIONES_PARED.map((d) => (
                                <option key={d} value={d}>
                                  {etiquetaParedCompleta(d, orientacionNorteGrados)}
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
                            label="Ancho"
                            value={resolverTamanoInstalacion(inst).anchoCm}
                            min={5}
                            onChange={(val) => updateI({ anchoCm: val })}
                          />
                          <DecimalField
                            label="Alto"
                            value={resolverTamanoInstalacion(inst).altoCm}
                            min={5}
                            onChange={(val) => updateI({ altoCm: val })}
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
                      )}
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
                  const abierta = fichasAbiertas[el.id] ?? false;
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
                  const paredTxt =
                    el.anclaje === 'pared' && el.pared
                      ? ` · ${etiquetaParedConPosicion(el.pared, orientacionNorteGrados)}`
                      : ` · ${el.anclaje}`;
                  return (
                    <div
                      key={el.id}
                      ref={(node) => {
                        itemRefs.current[el.id] = node;
                      }}
                      className={`space-y-2 rounded-xl border p-2.5 ${
                        ultimoCreadoId === el.id
                          ? 'border-sky-400 bg-sky-50/50 ring-2 ring-sky-400/30'
                          : 'border-slate-200 bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFicha(el.id, 'elemento')}
                          className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                        >
                          {abierta ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          <span>
                            {el.nombre}
                            {paredTxt}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={removeE}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {abierta && (
                        <>
                          <input
                            type="text"
                            value={el.nombre}
                            onChange={(e) => updateE({ nombre: e.target.value })}
                            className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
                          />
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
                                {(
                                  Object.keys(ETIQUETAS_ELEMENTO) as TipoElementoArquitectonico[]
                                ).map((t) => (
                                  <option key={t} value={t}>
                                    {ETIQUETAS_ELEMENTO[t]}
                                  </option>
                                ))}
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
                                  const paredNueva =
                                    anclaje === 'pared'
                                      ? (el.pared ??
                                        resolverParedPorDefecto(
                                          habitacion,
                                          paredActiva,
                                          vistaActiva,
                                        ))
                                      : null;
                                  const coords =
                                    anclaje === 'pared' && paredNueva
                                      ? calcularCoordsElementoEnPared(
                                          habitacion,
                                          paredNueva,
                                          el.posicionParedCm,
                                          el.anchoCm,
                                          el.fondoCm,
                                        )
                                      : { x: el.x, y: el.y };
                                  updateE({
                                    anclaje,
                                    pared: paredNueva,
                                    ...coords,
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
                                    onChange={(e) => {
                                      const nuevaPared = e.target.value as DireccionPared;
                                      const coords = calcularCoordsElementoEnPared(
                                        habitacion,
                                        nuevaPared,
                                        el.posicionParedCm,
                                        el.anchoCm,
                                        el.fondoCm,
                                      );
                                      updateE({ pared: nuevaPared, ...coords });
                                    }}
                                    className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-xs font-semibold"
                                  >
                                    {DIRECCIONES_PARED.map((d) => (
                                      <option key={d} value={d}>
                                        {etiquetaParedCompleta(d, orientacionNorteGrados)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <DecimalField
                                  label="Pos. pared"
                                  value={el.posicionParedCm}
                                  min={0}
                                  onChange={(val) => {
                                    const coords = el.pared
                                      ? calcularCoordsElementoEnPared(
                                          habitacion,
                                          el.pared,
                                          val,
                                          el.anchoCm,
                                          el.fondoCm,
                                        )
                                      : { x: el.x, y: el.y };
                                    updateE({ posicionParedCm: val, ...coords });
                                  }}
                                />
                              </>
                            )}
                            <DecimalField
                              label="Ancho"
                              value={el.anchoCm}
                              min={5}
                              onChange={(val) => {
                                const coords =
                                  el.anclaje === 'pared' && el.pared
                                    ? calcularCoordsElementoEnPared(
                                        habitacion,
                                        el.pared,
                                        el.posicionParedCm,
                                        val,
                                        el.fondoCm,
                                      )
                                    : { x: el.x, y: el.y };
                                updateE({ anchoCm: val, ...coords });
                              }}
                            />
                            <DecimalField
                              label="Fondo"
                              value={el.fondoCm}
                              min={5}
                              onChange={(val) => {
                                const coords =
                                  el.anclaje === 'pared' && el.pared
                                    ? calcularCoordsElementoEnPared(
                                        habitacion,
                                        el.pared,
                                        el.posicionParedCm,
                                        el.anchoCm,
                                        val,
                                      )
                                    : { x: el.x, y: el.y };
                                updateE({ fondoCm: val, ...coords });
                              }}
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
                        </>
                      )}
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
