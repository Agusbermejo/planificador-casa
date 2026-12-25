import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignHorizontalJustifyCenter,
  AlertTriangle,
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Copy,
  DoorOpen,
  FlipHorizontal2,
  Layers,
  Lock,
  Maximize2,
  Paintbrush,
  Palette,
  Plus,
  RefreshCw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Square,
  Trash2,
  Unlock,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  AnclajeElemento,
  BarandillaEscalera,
  CampoMedidaHabitacion,
  CategoriaMueble,
  DeslizamientoCorredera,
  ETIQUETAS_BARANDILLA_ESCALERA,
  ETIQUETAS_CATEGORIA_MUEBLE,
  ETIQUETAS_ELEMENTO,
  ETIQUETAS_FORMA_ESCALERA,
  ETIQUETAS_INSTALACION,
  ETIQUETAS_MODO_ESCALERA,
  ETIQUETAS_TIPO_HABITACION,
  ETIQUETAS_USO_PINTURA,
  ElementoArquitectonico,
  ElementoSeleccionado,
  Escalera,
  EsquinaRecorte,
  FormaEscalera,
  GeometriaDibujoHabitacion,
  Habitacion,
  IdPared,
  InstalacionElectrica,
  LadoBisagra,
  ModoSentidoEscalera,
  Mueble,
  MuestraPintura,
  OrientacionEscaleraGrados,
  ParedInstalacion,
  Planta,
  Puerta,
  SentidoApertura,
  SolicitudFocoCampo,
  TipoAperturaPuerta,
  TipoAperturaVentana,
  TipoElementoArquitectonico,
  TipoElementoSeleccionado,
  TipoHabitacion,
  TipoInstalacion,
  TipoPared,
  UsoPintura,
  Ventana,
  VistaActiva,
  ZonaTecho,
  crearInstantaneaGeometriaDibujo,
  normalizarHexColor,
  obtenerColorTechoHabitacion,
  obtenerColorZonaTecho,
  obtenerParedSegura,
  resolverAperturaPuerta,
  resolverAperturaVentana,
  resolverConfigSofaL,
  resolverTamanoInstalacion,
} from '../types/casa';
import {
  calcularCoordsElementoEnSegmento,
  getGeometriaHabitacion,
  longitudParedCm,
  obtenerSegmentoParedPorId,
  obtenerSegmentosParedInterior,
  redondearCm,
} from '../utils/geometria';
import { etiquetaSegmentoCompleta, etiquetaSegmentoConPosicion } from '../utils/orientacion';
import {
  AnclaHorizontal,
  AnclaVertical,
  ModoRedimensionado,
  aplicarRedimensionadoRigidoEnPlanta,
} from '../utils/desplazamientoRigido';
import {
  MIN_ALA_L_VISUAL_CM,
  MIN_DIM_VISUAL_CM,
  MIN_RECORTE_VISUAL_CM,
  sanearGeometriaDibujoVisual,
} from '../utils/ajusteVisualPlano';
import {
  PLANTILLAS_MUEBLES,
  PlantillaMueble,
  crearMuebleDesdePlantilla,
  detectarConflictosMueble,
} from '../utils/muebles';
import { OpcionesDivisionHabitacion } from '../utils/dividirHabitacion';
import {
  PuertaReflejada,
  VentanaReflejada,
  convertirPosicionVecinaAOrigen,
  detectarParedesCompartidas,
  espejarConfigAperturaPuerta,
  espejarConfigAperturaVentana,
  huecoEnTramoCompartido,
  obtenerHuecosEfectivosHabitacion,
  obtenerParedesCompartidasDePared,
} from '../utils/paredesCompartidas';
import {
  GROSOR_FORJADO_ESCALERA_CM,
  ajustarEscaleraAHabitacion,
  calcularGeometriaEscalera,
  crearEscaleraDesdeElementoAntiguo,
  crearEscaleraNueva,
} from '../utils/escaleras';
import { generarId } from '../utils/storage';
import { DividirHabitacionModal } from './DividirHabitacionModal';

interface RoomEditorPanelProps {
  planta: Planta;
  habitacion: Habitacion | null;
  paredActiva: IdPared;
  onCambiarPared: (dir: IdPared) => void;
  vistaActiva: VistaActiva;
  orientacionNorteGrados: number;
  bloquearDibujoPlano: boolean;
  onToggleBloquearDibujoPlano: () => void;
  onReajustarDibujoAMedidasReales: () => void;
  onRestaurarDibujoHabitacion: (habId: string) => void;
  onDividirHabitacion: (habId: string, opciones: OpcionesDivisionHabitacion) => void;
  elementoSeleccionado?: ElementoSeleccionado | null;
  onSeleccionarElemento?: (sel: ElementoSeleccionado | null) => void;
  focoCampo?: SolicitudFocoCampo | null;
  paletaPinturas: MuestraPintura[];
  onActualizarPaletaPinturas: (paleta: MuestraPintura[]) => void;
  onPintarTodasParedesPlanta: (colorHex: string) => void;
  onSeleccionarHabitacion: (id: string) => void;
  onActualizarHabitacion: (hab: Habitacion) => void;
  onActualizarHabitacionesPlanta: (habitaciones: Habitacion[]) => void;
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
  inputRef?: React.Ref<HTMLInputElement>;
  highlighted?: boolean;
  resetKey?: string;
}

const DecimalField: React.FC<DecimalFieldProps> = ({
  label,
  value,
  onChange,
  min,
  max,
  suffix = 'cm',
  inputRef,
  highlighted = false,
  resetKey,
}) => {
  const [text, setText] = useState(String(redondearCm(value)));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setText(String(redondearCm(value)));
    }
  }, [value]);

  useEffect(() => {
    if (resetKey !== undefined) {
      setText(String(redondearCm(value)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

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
      <span
        className={`text-[11px] font-semibold uppercase tracking-wide transition-colors duration-300 ${
          highlighted ? 'text-sky-700' : 'text-slate-500'
        }`}
      >
        {label}
      </span>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          value={text}
          onFocus={handleFocus}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
          className={`min-h-[42px] w-full rounded-xl border px-3 py-2 pr-10 text-sm font-semibold text-slate-900 transition-all duration-300 focus:border-sky-500 focus:outline-none ${
            highlighted
              ? 'border-sky-500 bg-sky-50 ring-4 ring-sky-400/50 shadow-sm'
              : 'border-slate-300 bg-white focus:ring-2 focus:ring-sky-500/20'
          }`}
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
  paredActiva: IdPared,
  vistaActiva: VistaActiva,
): IdPared {
  const { segmentosPared } = getGeometriaHabitacion(hab);
  const existeActiva = segmentosPared.some((s) => s.id === paredActiva);
  const activaValida: IdPared = existeActiva ? paredActiva : segmentosPared[0].id;

  if (vistaActiva === 'alzado') {
    return activaValida;
  }
  if (obtenerParedSegura(hab, activaValida).tipo !== 'abierta') {
    return activaValida;
  }
  const tabique = segmentosPared.find((s) => obtenerParedSegura(hab, s.id).tipo === 'tabique');
  if (tabique) return tabique.id;
  const parcial = segmentosPared.find((s) => obtenerParedSegura(hab, s.id).tipo === 'parcial');
  return parcial?.id ?? activaValida;
}

function calcularPosicionCentradaEnPared(
  hab: Habitacion,
  pared: IdPared,
  anchoElementoCm: number,
  habitacionesPlanta: Habitacion[],
): { posicionCm: number; anchoAjustadoCm: number } {
  const geom = obtenerSegmentosParedInterior(hab, pared, habitacionesPlanta);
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

export const RoomEditorPanel: React.FC<RoomEditorPanelProps> = ({
  planta,
  habitacion,
  paredActiva,
  onCambiarPared,
  vistaActiva,
  orientacionNorteGrados,
  bloquearDibujoPlano,
  onToggleBloquearDibujoPlano,
  onReajustarDibujoAMedidasReales,
  onRestaurarDibujoHabitacion,
  onDividirHabitacion,
  elementoSeleccionado,
  onSeleccionarElemento,
  focoCampo,
  paletaPinturas,
  onActualizarPaletaPinturas,
  onPintarTodasParedesPlanta,
  onSeleccionarHabitacion,
  onActualizarHabitacion,
  onActualizarHabitacionesPlanta,
  onAnadirHabitacion,
  onEliminarHabitacion,
  onCerrarMovil,
}) => {
  const [dimensionesAbiertas, setDimensionesAbiertas] = useState(true);
  const [ajusteVisualAbierto, setAjusteVisualAbierto] = useState(false);
  const [modalDividirAbierto, setModalDividirAbierto] = useState(false);
  const [modoRedimensionado, setModoRedimensionado] = useState<ModoRedimensionado>('pegadas');

  useEffect(() => {
    setModalDividirAbierto(false);
  }, [habitacion?.id, planta.id]);
  const [anclaHorizontal, setAnclaHorizontal] = useState<AnclaHorizontal>('derecho');
  const [anclaVertical, setAnclaVertical] = useState<AnclaVertical>('inferior');
  const [campoResaltado, setCampoResaltado] = useState<CampoMedidaHabitacion | null>(null);
  const fieldRefs = useRef<Partial<Record<CampoMedidaHabitacion, HTMLInputElement | null>>>({});
  const ultimoFocoTsRef = useRef<number>(0);
  const highlightTimerRef = useRef<number | null>(null);

  const [secciones, setSecciones] = useState<Record<string, boolean>>({
    paleta: false,
    paredes: false,
    zonasTecho: false,
    puertas: false,
    ventanas: false,
    instalaciones: false,
    escaleras: false,
    elementos: false,
    muebles: false,
  });
  const [catalogoMueblesAbierto, setCatalogoMueblesAbierto] = useState(false);
  const [fichasAbiertas, setFichasAbiertas] = useState<Record<string, boolean>>({});
  const [ultimoCreadoId, setUltimoCreadoId] = useState<string | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!focoCampo || !habitacion) return;
    if (focoCampo.habitacionId !== habitacion.id) return;
    if (ultimoFocoTsRef.current === focoCampo.ts) return;

    ultimoFocoTsRef.current = focoCampo.ts;
    setDimensionesAbiertas(true);
    setCampoResaltado(focoCampo.campo);

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setCampoResaltado(null);
      highlightTimerRef.current = null;
    }, 1550);

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        const input = fieldRefs.current[focoCampo.campo];
        if (!input || input.offsetParent === null) return;
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        try {
          input.focus({ preventScroll: true });
        } catch {
          input.focus();
        }
        input.select();
        try {
          input.setSelectionRange(0, input.value.length);
        } catch {
          // Algunos navegadores restringen setSelectionRange en ciertos modos
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [focoCampo, habitacion]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!elementoSeleccionado || !habitacion) return;
    if (elementoSeleccionado.habitacionId !== habitacion.id) return;
    const mapSeccion: Record<TipoElementoSeleccionado, string> = {
      puerta: 'puertas',
      ventana: 'ventanas',
      instalacion: 'instalaciones',
      elemento: 'elementos',
      mueble: 'muebles',
      escalera: 'escaleras',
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

  const construirHabitacionEditada = (base: Habitacion, parcial: Partial<Habitacion>): Habitacion => {
    const next: Habitacion = { ...base, ...parcial };

    // Mantener recorte dentro de [10, dim - 10] si es forma L
    if (next.forma === 'L' && next.recorte) {
      next.recorte = {
        ...next.recorte,
        anchoCm: Math.max(10, Math.min(next.anchoCm - 10, next.recorte.anchoCm)),
        largoCm: Math.max(10, Math.min(next.largoCm - 10, next.recorte.largoCm)),
      };
      next.paredes = {
        ...next.paredes,
        recorte_h: next.paredes.recorte_h ?? { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
        recorte_v: next.paredes.recorte_v ?? { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      };
    }

    // Si cambió el tamaño, forma o recorte, asegurar que puertas/ventanas siguen en paredes válidas y sin sobresalir
    if (
      parcial.anchoCm !== undefined ||
      parcial.largoCm !== undefined ||
      parcial.forma !== undefined ||
      parcial.recorte !== undefined
    ) {
      const idsValidos = new Set(getGeometriaHabitacion(next).segmentosPared.map((s) => s.id));
      next.puertas = next.puertas.map((p) => {
        const paredOk: IdPared = idsValidos.has(p.pared) ? p.pared : 'norte';
        const len = longitudParedCm(next, paredOk);
        return {
          ...p,
          pared: paredOk,
          posicionCm: acotarPosicionHueco(p.posicionCm, p.anchoCm, len),
        };
      });
      next.ventanas = next.ventanas.map((v) => {
        const paredOk: IdPared = idsValidos.has(v.pared) ? v.pared : 'norte';
        const len = longitudParedCm(next, paredOk);
        return {
          ...v,
          pared: paredOk,
          posicionCm: acotarPosicionHueco(v.posicionCm, v.anchoCm, len),
        };
      });
    }
    return next;
  };

  const patchHab = (parcial: Partial<Habitacion>) => {
    if (!habitacion) return;
    onActualizarHabitacion(construirHabitacionEditada(habitacion, parcial));
  };

  const paredesCompartidas = useMemo(
    () => detectarParedesCompartidas(planta.habitaciones, bloquearDibujoPlano),
    [planta.habitaciones, bloquearDibujoPlano],
  );

  const huecosEfectivos = useMemo(() => {
    if (!habitacion) return { puertas: [], ventanas: [] };
    return obtenerHuecosEfectivosHabitacion(
      habitacion,
      planta.habitaciones,
      paredesCompartidas,
      bloquearDibujoPlano,
    );
  }, [habitacion, planta.habitaciones, paredesCompartidas, bloquearDibujoPlano]);

  const puertasReflejadas = useMemo(
    () => huecosEfectivos.puertas.filter((p): p is PuertaReflejada => p.esCompartida === true),
    [huecosEfectivos.puertas],
  );

  const ventanasReflejadas = useMemo(
    () => huecosEfectivos.ventanas.filter((v): v is VentanaReflejada => v.esCompartida === true),
    [huecosEfectivos.ventanas],
  );

  const actualizarPuertaReflejada = (
    ref: PuertaReflejada,
    parcialVecina: Partial<Puerta>,
  ) => {
    if (!habitacion) return;
    const habOrigen = planta.habitaciones.find((h) => h.id === ref.habitacionOrigenId);
    if (!habOrigen) return;
    const actualOrigen = habOrigen.puertas.find((p) => p.id === ref.huecoOrigenId);
    if (!actualOrigen) return;

    const nextOrigen: Partial<Puerta> = {};
    if (parcialVecina.compartirConContigua !== undefined) {
      nextOrigen.compartirConContigua = parcialVecina.compartirConContigua;
    }
    if (parcialVecina.altoCm !== undefined) {
      nextOrigen.altoCm = parcialVecina.altoCm;
    }
    const anchoFinal = parcialVecina.anchoCm ?? ref.anchoCm;
    if (parcialVecina.anchoCm !== undefined) {
      nextOrigen.anchoCm = parcialVecina.anchoCm;
    }
    if (parcialVecina.posicionCm !== undefined || parcialVecina.anchoCm !== undefined) {
      const match = obtenerParedesCompartidasDePared(
        habOrigen.id,
        ref.paredOrigen,
        paredesCompartidas,
      ).find((m) => m.vecinaId === habitacion.id && m.paredVecina === ref.pared);
      if (match) {
        const posVecina = parcialVecina.posicionCm ?? ref.posicionCm;
        nextOrigen.posicionCm = convertirPosicionVecinaAOrigen(
          habOrigen,
          ref.paredOrigen,
          habitacion,
          ref.pared,
          posVecina,
          anchoFinal,
          match,
          bloquearDibujoPlano,
        );
      }
    }
    if (
      parcialVecina.tipoApertura !== undefined ||
      parcialVecina.sentidoApertura !== undefined ||
      parcialVecina.ladoBisagra !== undefined ||
      parcialVecina.deslizamientoCorredera !== undefined
    ) {
      const combinadaVecina: Puerta = { ...ref, ...parcialVecina };
      Object.assign(nextOrigen, espejarConfigAperturaPuerta(combinadaVecina));
    }

    onActualizarHabitacion({
      ...habOrigen,
      puertas: habOrigen.puertas.map((item) =>
        item.id === ref.huecoOrigenId ? { ...item, ...nextOrigen } : item,
      ),
    });
  };

  const eliminarPuertaReflejada = (ref: PuertaReflejada) => {
    const habOrigen = planta.habitaciones.find((h) => h.id === ref.habitacionOrigenId);
    if (!habOrigen) return;
    onActualizarHabitacion({
      ...habOrigen,
      puertas: habOrigen.puertas.filter((item) => item.id !== ref.huecoOrigenId),
    });
    if (elementoSeleccionado?.id === ref.id) {
      onSeleccionarElemento?.(null);
    }
  };

  const actualizarVentanaReflejada = (
    ref: VentanaReflejada,
    parcialVecina: Partial<Ventana>,
  ) => {
    if (!habitacion) return;
    const habOrigen = planta.habitaciones.find((h) => h.id === ref.habitacionOrigenId);
    if (!habOrigen) return;
    const actualOrigen = habOrigen.ventanas.find((v) => v.id === ref.huecoOrigenId);
    if (!actualOrigen) return;

    const nextOrigen: Partial<Ventana> = {};
    if (parcialVecina.compartirConContigua !== undefined) {
      nextOrigen.compartirConContigua = parcialVecina.compartirConContigua;
    }
    if (parcialVecina.altoCm !== undefined) {
      nextOrigen.altoCm = parcialVecina.altoCm;
    }
    if (parcialVecina.alturaSueloCm !== undefined) {
      nextOrigen.alturaSueloCm = parcialVecina.alturaSueloCm;
    }
    const anchoFinal = parcialVecina.anchoCm ?? ref.anchoCm;
    if (parcialVecina.anchoCm !== undefined) {
      nextOrigen.anchoCm = parcialVecina.anchoCm;
    }
    if (parcialVecina.posicionCm !== undefined || parcialVecina.anchoCm !== undefined) {
      const match = obtenerParedesCompartidasDePared(
        habOrigen.id,
        ref.paredOrigen,
        paredesCompartidas,
      ).find((m) => m.vecinaId === habitacion.id && m.paredVecina === ref.pared);
      if (match) {
        const posVecina = parcialVecina.posicionCm ?? ref.posicionCm;
        nextOrigen.posicionCm = convertirPosicionVecinaAOrigen(
          habOrigen,
          ref.paredOrigen,
          habitacion,
          ref.pared,
          posVecina,
          anchoFinal,
          match,
          bloquearDibujoPlano,
        );
      }
    }
    if (
      parcialVecina.tipoApertura !== undefined ||
      parcialVecina.sentidoApertura !== undefined ||
      parcialVecina.ladoBisagra !== undefined ||
      parcialVecina.deslizamientoCorredera !== undefined
    ) {
      const combinadaVecina: Ventana = { ...ref, ...parcialVecina };
      Object.assign(nextOrigen, espejarConfigAperturaVentana(combinadaVecina));
    }

    onActualizarHabitacion({
      ...habOrigen,
      ventanas: habOrigen.ventanas.map((item) =>
        item.id === ref.huecoOrigenId ? { ...item, ...nextOrigen } : item,
      ),
    });
  };

  const eliminarVentanaReflejada = (ref: VentanaReflejada) => {
    const habOrigen = planta.habitaciones.find((h) => h.id === ref.habitacionOrigenId);
    if (!habOrigen) return;
    onActualizarHabitacion({
      ...habOrigen,
      ventanas: habOrigen.ventanas.filter((item) => item.id !== ref.huecoOrigenId),
    });
    if (elementoSeleccionado?.id === ref.id) {
      onSeleccionarElemento?.(null);
    }
  };

  const patchGeometriaDibujo = (parcialGd: Partial<GeometriaDibujoHabitacion>) => {
    if (!habitacion) return;
    const baseGd = habitacion.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(habitacion);
    const combinada: GeometriaDibujoHabitacion = {
      ...baseGd,
      ...parcialGd,
    };
    const saneada = sanearGeometriaDibujoVisual(combinada, baseGd);
    onActualizarHabitacion({
      ...habitacion,
      geometriaDibujo: saneada,
    });
  };

  const patchMedidaRigida = (parcial: Partial<Habitacion>) => {
    if (!habitacion) return;
    if (bloquearDibujoPlano) {
      // Con el dibujo bloqueado, solo cambian las medidas reales (nunca geometriaDibujo ni vecinas)
      onActualizarHabitacion(construirHabitacionEditada(habitacion, parcial));
      return;
    }
    const ajustado: Partial<Habitacion> = { ...parcial };

    if (parcial.anchoCm !== undefined && anclaHorizontal === 'izquierdo') {
      const delta = parcial.anchoCm - habitacion.anchoCm;
      ajustado.x = redondearCm(habitacion.x - delta);
    }
    if (parcial.largoCm !== undefined && anclaVertical === 'superior') {
      const delta = parcial.largoCm - habitacion.largoCm;
      ajustado.y = redondearCm(habitacion.y - delta);
    }

    const next = construirHabitacionEditada(habitacion, ajustado);
    if (modoRedimensionado === 'pegadas') {
      const actualizadas = aplicarRedimensionadoRigidoEnPlanta(
        planta.habitaciones,
        habitacion,
        next,
        'pegadas',
      );
      onActualizarHabitacionesPlanta(actualizadas);
    } else {
      onActualizarHabitacion(next);
    }
  };

  // --- Helpers CRUD ---
  const addMuestraPintura = () => {
    const nueva: MuestraPintura = {
      id: generarId('pintura'),
      nombre: `Color ${paletaPinturas.length + 1}`,
      codigo: '',
      colorHex: '#E5E0D8',
      uso: 'pared',
      rendimientoM2PorLitro: 10,
      manos: 2,
    };
    onActualizarPaletaPinturas([...paletaPinturas, nueva]);
    setSecciones((s) => ({ ...s, paleta: true }));
    setFichasAbiertas((prev) => ({ ...prev, [nueva.id]: true }));
    setUltimoCreadoId(nueva.id);
  };

  const pintarTodasParedesHabitacion = (colorHex: string) => {
    if (!habitacion) return;
    const hex = normalizarHexColor(colorHex, '#F5F5F0');
    const segs = getGeometriaHabitacion(habitacion).segmentosPared;
    const nuevasParedes = { ...habitacion.paredes };
    for (const s of segs) {
      nuevasParedes[s.id] = {
        ...obtenerParedSegura(habitacion, s.id),
        colorHex: hex,
      };
    }
    patchHab({ paredes: nuevasParedes });
  };

  const pintarTechoHabitacion = (colorHex: string) => {
    if (!habitacion) return;
    const hex = normalizarHexColor(colorHex, '#F8F8F6');
    patchHab({ techoColorHex: hex, colorTechoHex: hex });
  };

  const solicitarPintarPlanta = (colorHex: string) => {
    const hex = normalizarHexColor(colorHex, '#F5F5F0');
    if (
      window.confirm(
        `¿Aplicar el color ${hex} a todas las paredes de ${planta.nombre}? (Podrás revertirlo con Deshacer)`,
      )
    ) {
      onPintarTodasParedesPlanta(hex);
    }
  };

  const addZonaTecho = () => {
    if (!habitacion) return;
    const techoHex = obtenerColorTechoHabitacion(habitacion);
    const nueva: ZonaTecho = {
      id: generarId('ztecho'),
      nombre: `Falso techo ${habitacion.zonasTecho.length + 1}`,
      x: 0,
      y: 0,
      anchoCm: Math.min(120, habitacion.anchoCm),
      largoCm: Math.min(120, habitacion.largoCm),
      alturaCm: Math.max(200, habitacion.alturaTechoCm - 25),
      colorHex: techoHex,
      colorTechoHex: techoHex,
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
    const coords = calcularCoordsElementoEnSegmento(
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

  const addMuebleDesdePlantilla = (plantilla: PlantillaMueble) => {
    if (!habitacion) return;
    const nuevo = crearMuebleDesdePlantilla(habitacion, plantilla);
    patchHab({ muebles: [...habitacion.muebles, nuevo] });
    setCatalogoMueblesAbierto(false);
    abrirFichaNueva('muebles', nuevo.id, 'mueble');
  };

  const duplicarMueble = (m: Mueble) => {
    if (!habitacion) return;
    const copia: Mueble = {
      ...m,
      id: generarId('mueble'),
      nombre: `${m.nombre} (copia)`,
      xCm: Math.round(m.xCm + 20),
      yCm: Math.round(m.yCm + 20),
    };
    patchHab({ muebles: [...habitacion.muebles, copia] });
    abrirFichaNueva('muebles', copia.id, 'mueble');
  };

  const addEscalera = () => {
    if (!habitacion) return;
    const nueva = crearEscaleraNueva(habitacion, planta.orden);
    patchHab({ escaleras: [...(habitacion.escaleras ?? []), nueva] });
    abrirFichaNueva('escaleras', nueva.id, 'escalera');
  };

  const migrarElementoEscalera = (el: ElementoArquitectonico) => {
    if (!habitacion) return;
    const convertida = crearEscaleraDesdeElementoAntiguo(el, habitacion, planta.orden);
    patchHab({
      elementosArquitectonicos: habitacion.elementosArquitectonicos.filter(
        (item) => item.id !== el.id,
      ),
      escaleras: [...(habitacion.escaleras ?? []), convertida],
    });
    abrirFichaNueva('escaleras', convertida.id, 'escalera');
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

              {/* Sección plegable de forma y dimensiones */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => setDimensionesAbiertas((v) => !v)}
                  className="flex min-h-[38px] w-full items-center justify-between px-3 py-1.5 text-left text-xs font-bold uppercase tracking-wide text-slate-700 hover:bg-slate-100/80"
                >
                  <span className="flex items-center gap-1.5">
                    {dimensionesAbiertas ? (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    )}
                    Dimensiones y forma
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-sky-700">
                    {habitacion.anchoCm} × {habitacion.largoCm} cm
                  </span>
                </button>

                {dimensionesAbiertas && (
                  <div className="space-y-3 border-t border-slate-200 bg-white p-2.5">
                    {/* Modo Bloquear dibujo del plano */}
                    <div
                      className={`space-y-2 rounded-xl border p-2.5 transition ${
                        bloquearDibujoPlano
                          ? 'border-indigo-300 bg-indigo-50/70'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={onToggleBloquearDibujoPlano}
                        aria-pressed={bloquearDibujoPlano}
                        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition ${
                          bloquearDibujoPlano
                            ? 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                            : 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {bloquearDibujoPlano ? (
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          )}
                          <span>Bloquear dibujo del plano</span>
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            bloquearDibujoPlano
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {bloquearDibujoPlano ? 'ON' : 'OFF'}
                        </span>
                      </button>
                      <p className="text-[10.5px] leading-snug text-slate-600">
                        {bloquearDibujoPlano
                          ? 'Las medidas reales (ancho, largo y recorte) se editan sin mover ni solapar el dibujo. Alzado 2D, m², conflictos y alturas 3D son siempre reales 1:1.'
                          : 'Congela el esquema actual para poder afinar medidas reales de cualquier estancia sin alterar habitaciones vecinas.'}
                      </p>
                      {(bloquearDibujoPlano ||
                        planta.habitaciones.some((h) => Boolean(h.geometriaDibujo))) && (
                        <button
                          type="button"
                          onClick={onReajustarDibujoAMedidasReales}
                          className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-50"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Reajustar dibujo a medidas reales</span>
                        </button>
                      )}
                    </div>

                    {/* Modo de ajuste frente a habitaciones contiguas */}
                    <div
                      className={`space-y-1.5 rounded-xl border border-sky-200/80 bg-sky-50/50 p-2 ${
                        bloquearDibujoPlano ? 'opacity-55' : ''
                      }`}
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        Al cambiar medidas
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={bloquearDibujoPlano}
                          onClick={() => setModoRedimensionado('pegadas')}
                          className={`min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-bold leading-tight transition disabled:cursor-not-allowed ${
                            modoRedimensionado === 'pegadas'
                              ? 'bg-sky-600 text-white shadow-xs'
                              : 'bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Pegadas (empujar / tirar)
                        </button>
                        <button
                          type="button"
                          disabled={bloquearDibujoPlano}
                          onClick={() => setModoRedimensionado('libre')}
                          className={`min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-bold leading-tight transition disabled:cursor-not-allowed ${
                            modoRedimensionado === 'libre'
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Libre (solo esta)
                        </button>
                      </div>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        {bloquearDibujoPlano
                          ? 'Desactivado mientras «Bloquear dibujo» está activo: nunca desplaza vecinas ni altera geometriaDibujo.'
                          : modoRedimensionado === 'pegadas'
                            ? 'Desplaza en cadena las habitaciones vecinas sin cambiar jamás sus medidas.'
                            : 'Redimensiona solo esta estancia de forma aislada.'}
                      </p>
                    </div>

                    {/* Forma de habitación: Rectangular o En L */}
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Forma de la habitación
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => patchHab({ forma: undefined, recorte: undefined })}
                          className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            habitacion.forma !== 'L'
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Rectangular (4 paredes)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (habitacion.forma === 'L') return;
                            patchHab({
                              forma: 'L',
                              recorte: habitacion.recorte ?? {
                                esquina: 'NE',
                                anchoCm: Math.max(20, Math.round(habitacion.anchoCm * 0.35)),
                                largoCm: Math.max(20, Math.round(habitacion.largoCm * 0.35)),
                              },
                            });
                          }}
                          className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            habitacion.forma === 'L'
                              ? 'bg-sky-600 text-white shadow-xs'
                              : 'bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          En L (6 paredes)
                        </button>
                      </div>

                      {habitacion.forma === 'L' && habitacion.recorte && (() => {
                        const rec = habitacion.recorte;
                        const tramoRestanteH = Math.max(10, redondearCm(habitacion.anchoCm - rec.anchoCm));
                        const tramoRestanteV = Math.max(10, redondearCm(habitacion.largoCm - rec.largoCm));
                        const updateEsquinaRecorte = (esquina: EsquinaRecorte) =>
                          patchHab({ recorte: { ...rec, esquina } });
                        const updateMedidasRecorte = (parcialRec: Partial<typeof rec>) =>
                          patchMedidaRigida({ recorte: { ...rec, ...parcialRec } });
                        return (
                          <div className="space-y-2 pt-1">
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                Esquina del recorte
                              </span>
                              <div className="mt-1 grid grid-cols-4 gap-1.5">
                                {(['NO', 'NE', 'SO', 'SE'] as EsquinaRecorte[]).map((esq) => (
                                  <button
                                    key={esq}
                                    type="button"
                                    onClick={() => updateEsquinaRecorte(esq)}
                                    className={`min-h-[36px] rounded-lg text-xs font-bold transition ${
                                      rec.esquina === esq
                                        ? 'bg-sky-600 text-white shadow-xs'
                                        : 'bg-white text-slate-700 hover:bg-slate-100'
                                    }`}
                                  >
                                    {esq}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <DecimalField
                                label="Ancho recorte"
                                value={rec.anchoCm}
                                min={10}
                                max={Math.max(10, habitacion.anchoCm - 10)}
                                onChange={(val) => updateMedidasRecorte({ anchoCm: val })}
                                resetKey={habitacion.id}
                                highlighted={campoResaltado === 'recorteAnchoCm'}
                                inputRef={(el) => {
                                  fieldRefs.current.recorteAnchoCm = el;
                                }}
                              />
                              <DecimalField
                                label="Tramo H restante"
                                value={tramoRestanteH}
                                min={10}
                                max={Math.max(10, habitacion.anchoCm - 10)}
                                onChange={(val) =>
                                  updateMedidasRecorte({
                                    anchoCm: Math.max(10, redondearCm(habitacion.anchoCm - val)),
                                  })
                                }
                                resetKey={habitacion.id}
                                highlighted={campoResaltado === 'tramoRestanteH'}
                                inputRef={(el) => {
                                  fieldRefs.current.tramoRestanteH = el;
                                }}
                              />
                              <DecimalField
                                label="Largo recorte"
                                value={rec.largoCm}
                                min={10}
                                max={Math.max(10, habitacion.largoCm - 10)}
                                onChange={(val) => updateMedidasRecorte({ largoCm: val })}
                                resetKey={habitacion.id}
                                highlighted={campoResaltado === 'recorteLargoCm'}
                                inputRef={(el) => {
                                  fieldRefs.current.recorteLargoCm = el;
                                }}
                              />
                              <DecimalField
                                label="Tramo V restante"
                                value={tramoRestanteV}
                                min={10}
                                max={Math.max(10, habitacion.largoCm - 10)}
                                onChange={(val) =>
                                  updateMedidasRecorte({
                                    largoCm: Math.max(10, redondearCm(habitacion.largoCm - val)),
                                  })
                                }
                                resetKey={habitacion.id}
                                highlighted={campoResaltado === 'tramoRestanteV'}
                                inputRef={(el) => {
                                  fieldRefs.current.tramoRestanteV = el;
                                }}
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Medidas principales con ancla de borde móvil */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1.5">
                        <DecimalField
                          label="Ancho (E–O)"
                          value={habitacion.anchoCm}
                          min={20}
                          onChange={(v) => patchMedidaRigida({ anchoCm: v })}
                          resetKey={habitacion.id}
                          highlighted={campoResaltado === 'anchoCm'}
                          inputRef={(el) => {
                            fieldRefs.current.anchoCm = el;
                          }}
                        />
                        <div className={`flex flex-col gap-0.5 ${bloquearDibujoPlano ? 'opacity-50' : ''}`}>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Mover borde
                          </span>
                          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5">
                            {(
                              [
                                { id: 'derecho', label: 'Derecho' },
                                { id: 'izquierdo', label: 'Izquierdo' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={bloquearDibujoPlano}
                                onClick={() => setAnclaHorizontal(opt.id)}
                                className={`min-h-[28px] rounded-md px-1.5 py-0.5 text-[11px] font-bold transition disabled:cursor-not-allowed ${
                                  anclaHorizontal === opt.id
                                    ? 'bg-white text-sky-700 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <DecimalField
                          label="Largo (N–S)"
                          value={habitacion.largoCm}
                          min={20}
                          onChange={(v) => patchMedidaRigida({ largoCm: v })}
                          resetKey={habitacion.id}
                          highlighted={campoResaltado === 'largoCm'}
                          inputRef={(el) => {
                            fieldRefs.current.largoCm = el;
                          }}
                        />
                        <div className={`flex flex-col gap-0.5 ${bloquearDibujoPlano ? 'opacity-50' : ''}`}>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Mover borde
                          </span>
                          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5">
                            {(
                              [
                                { id: 'inferior', label: 'Inferior' },
                                { id: 'superior', label: 'Superior' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={bloquearDibujoPlano}
                                onClick={() => setAnclaVertical(opt.id)}
                                className={`min-h-[28px] rounded-md px-1.5 py-0.5 text-[11px] font-bold transition disabled:cursor-not-allowed ${
                                  anclaVertical === opt.id
                                    ? 'bg-white text-sky-700 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      {!bloquearDibujoPlano && (
                        <>
                          <DecimalField
                            label="Posición X"
                            value={habitacion.x}
                            onChange={(v) => patchHab({ x: v })}
                            resetKey={habitacion.id}
                          />
                          <DecimalField
                            label="Posición Y"
                            value={habitacion.y}
                            onChange={(v) => patchHab({ y: v })}
                            resetKey={habitacion.id}
                          />
                        </>
                      )}
                      <DecimalField
                        label="Altura techo"
                        value={habitacion.alturaTechoCm}
                        min={100}
                        onChange={(v) => patchHab({ alturaTechoCm: v })}
                        resetKey={habitacion.id}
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

                    {bloquearDibujoPlano && (() => {
                      const gd =
                        habitacion.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(habitacion);
                      const minRecW = gd.recorte
                        ? Math.max(10, Math.min(MIN_RECORTE_VISUAL_CM, gd.recorte.anchoCm))
                        : MIN_RECORTE_VISUAL_CM;
                      const minRecL = gd.recorte
                        ? Math.max(10, Math.min(MIN_RECORTE_VISUAL_CM, gd.recorte.largoCm))
                        : MIN_RECORTE_VISUAL_CM;
                      const minAlaW = gd.recorte
                        ? Math.max(
                            10,
                            Math.min(MIN_ALA_L_VISUAL_CM, gd.anchoCm - gd.recorte.anchoCm),
                          )
                        : MIN_ALA_L_VISUAL_CM;
                      const minAlaL = gd.recorte
                        ? Math.max(
                            10,
                            Math.min(MIN_ALA_L_VISUAL_CM, gd.largoCm - gd.recorte.largoCm),
                          )
                        : MIN_ALA_L_VISUAL_CM;
                      const minAnchoVis = gd.recorte
                        ? Math.max(MIN_DIM_VISUAL_CM, minRecW + minAlaW)
                        : MIN_DIM_VISUAL_CM;
                      const minLargoVis = gd.recorte
                        ? Math.max(MIN_DIM_VISUAL_CM, minRecL + minAlaL)
                        : MIN_DIM_VISUAL_CM;

                      return (
                        <div className="overflow-hidden rounded-xl border border-orange-200 bg-orange-50/60">
                          <button
                            type="button"
                            onClick={() => setAjusteVisualAbierto((v) => !v)}
                            className="flex min-h-[38px] w-full items-center justify-between px-3 py-1.5 text-left text-[11px] font-bold uppercase tracking-wide text-orange-900 hover:bg-orange-100/70"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {ajusteVisualAbierto ? (
                                <ChevronDown className="h-3.5 w-3.5 text-orange-600" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-orange-600" />
                              )}
                              <SlidersHorizontal className="h-3.5 w-3.5 text-orange-600" />
                              <span>Ajuste visual del plano</span>
                            </span>
                            <span className="font-mono text-[10.5px] font-semibold text-orange-700">
                              {gd.anchoCm} × {gd.largoCm}
                            </span>
                          </button>

                          {ajusteVisualAbierto && (
                            <div className="space-y-2.5 border-t border-orange-200 bg-white p-2.5">
                              <p className="text-[10.5px] leading-snug text-orange-800">
                                Modifica solo cómo se dibuja esta estancia en Planta 2D y 3D. No
                                altera las medidas reales ni el Alzado 2D.
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <DecimalField
                                  label="X visual"
                                  value={gd.x}
                                  onChange={(v) => patchGeometriaDibujo({ x: v })}
                                  resetKey={habitacion.id}
                                />
                                <DecimalField
                                  label="Y visual"
                                  value={gd.y}
                                  onChange={(v) => patchGeometriaDibujo({ y: v })}
                                  resetKey={habitacion.id}
                                />
                                <DecimalField
                                  label="Ancho visual"
                                  value={gd.anchoCm}
                                  min={minAnchoVis}
                                  onChange={(v) => patchGeometriaDibujo({ anchoCm: v })}
                                  resetKey={habitacion.id}
                                />
                                <DecimalField
                                  label="Largo visual"
                                  value={gd.largoCm}
                                  min={minLargoVis}
                                  onChange={(v) => patchGeometriaDibujo({ largoCm: v })}
                                  resetKey={habitacion.id}
                                />
                                {gd.recorte && (
                                  <>
                                    <DecimalField
                                      label="Ancho recorte visual"
                                      value={gd.recorte.anchoCm}
                                      min={minRecW}
                                      max={Math.max(minRecW, gd.anchoCm - minAlaW)}
                                      onChange={(v) =>
                                        patchGeometriaDibujo({
                                          recorte: { ...gd.recorte!, anchoCm: v },
                                        })
                                      }
                                      resetKey={habitacion.id}
                                    />
                                    <DecimalField
                                      label="Largo recorte visual"
                                      value={gd.recorte.largoCm}
                                      min={minRecL}
                                      max={Math.max(minRecL, gd.largoCm - minAlaL)}
                                      onChange={(v) =>
                                        patchGeometriaDibujo({
                                          recorte: { ...gd.recorte!, largoCm: v },
                                        })
                                      }
                                      resetKey={habitacion.id}
                                    />
                                  </>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => onRestaurarDibujoHabitacion(habitacion.id)}
                                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-[11px] font-bold text-orange-800 transition hover:bg-orange-100"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>Restaurar dibujo de esta habitación a sus medidas reales</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => setModalDividirAbierto(true)}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50/80 px-3 py-2 text-xs font-bold text-sky-800 transition hover:bg-sky-100"
                    >
                      <Scissors className="h-4 w-4 text-sky-600" />
                      <span>Dividir habitación</span>
                    </button>
                  </div>
                )}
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

              <div className="space-y-2">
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
                      value={obtenerColorTechoHabitacion(habitacion)}
                      onChange={(e) => pintarTechoHabitacion(e.target.value)}
                      className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>
                </div>

                {/* Muestras rápidas para techo de esta habitación */}
                {!habitacion.esExterior && paletaPinturas.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 px-2.5 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Techo rápido:
                    </span>
                    {paletaPinturas.map((m) => {
                      const hex = normalizarHexColor(m.colorHex);
                      const activo = obtenerColorTechoHabitacion(habitacion) === hex;
                      return (
                        <button
                          key={`techo-sw-${m.id}`}
                          type="button"
                          onClick={() => pintarTechoHabitacion(hex)}
                          title={`Pintar techo: ${m.nombre} (${hex})`}
                          className={`h-6 w-6 rounded-full border shadow-xs transition hover:scale-110 ${
                            activo
                              ? 'border-sky-600 ring-2 ring-sky-400/70'
                              : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 0. Paleta de pinturas del proyecto */}
            <AccordionSection
              title="Paleta de pinturas"
              count={paletaPinturas.length}
              icon={<Palette className="h-4 w-4" />}
              open={secciones.paleta}
              onToggle={() => toggle('paleta')}
              onAdd={addMuestraPintura}
              addLabel="Muestra"
            >
              {paletaPinturas.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Sin muestras guardadas. Pulsa «+ Muestra» para añadir un color de pintura con su
                  rendimiento y manos.
                </p>
              ) : (
                paletaPinturas.map((m, idx) => {
                  const abierta = fichasAbiertas[m.id] ?? false;
                  const updateM = (parcial: Partial<MuestraPintura>) =>
                    onActualizarPaletaPinturas(
                      paletaPinturas.map((item, i) => (i === idx ? { ...item, ...parcial } : item)),
                    );
                  const removeM = () =>
                    onActualizarPaletaPinturas(paletaPinturas.filter((_, i) => i !== idx));

                  return (
                    <div
                      key={m.id}
                      ref={(el) => {
                        itemRefs.current[m.id] = el;
                      }}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-6 w-6 shrink-0 rounded-lg border border-slate-300 shadow-xs"
                          style={{ backgroundColor: m.colorHex }}
                        />
                        <button
                          type="button"
                          onClick={() => toggleFicha(m.id)}
                          className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                        >
                          {abierta ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          <span className="truncate">{m.nombre}</span>
                          {m.codigo && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                              {m.codigo}
                            </span>
                          )}
                          <span className="ml-auto font-mono text-[10px] text-slate-500">
                            {m.manos}m · {m.rendimientoM2PorLitro}m²/L
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={removeM}
                          aria-label={`Eliminar pintura ${m.nombre}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {abierta && (
                        <div className="space-y-2 border-t border-slate-200 pt-2">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex flex-col gap-1">
                              <span className="text-[10px] font-semibold uppercase text-slate-500">
                                Nombre
                              </span>
                              <input
                                type="text"
                                value={m.nombre}
                                onChange={(e) => updateM({ nombre: e.target.value })}
                                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-[10px] font-semibold uppercase text-slate-500">
                                Código / Ref.
                              </span>
                              <input
                                type="text"
                                placeholder="ej. RAL 9010"
                                value={m.codigo ?? ''}
                                onChange={(e) =>
                                  updateM({
                                    codigo: e.target.value.trim() === '' ? undefined : e.target.value,
                                  })
                                }
                                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex flex-col gap-1">
                              <span className="text-[10px] font-semibold uppercase text-slate-500">
                                Color HEX
                              </span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={normalizarHexColor(m.colorHex, '#F8F8F6')}
                                  onChange={(e) =>
                                    updateM({ colorHex: normalizarHexColor(e.target.value) })
                                  }
                                  className="h-9 w-10 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                                />
                                <input
                                  type="text"
                                  value={m.colorHex}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (/^#[0-9a-fA-F]{0,6}$/.test(raw)) {
                                      updateM({ colorHex: raw.toUpperCase() });
                                    }
                                  }}
                                  onBlur={() =>
                                    updateM({ colorHex: normalizarHexColor(m.colorHex, '#F8F8F6') })
                                  }
                                  className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-800"
                                />
                              </div>
                            </label>

                            <label className="flex flex-col gap-1">
                              <span className="text-[10px] font-semibold uppercase text-slate-500">
                                Uso
                              </span>
                              <select
                                value={m.uso}
                                onChange={(e) => updateM({ uso: e.target.value as UsoPintura })}
                                className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                              >
                                {(Object.keys(ETIQUETAS_USO_PINTURA) as UsoPintura[]).map((u) => (
                                  <option key={u} value={u}>
                                    {ETIQUETAS_USO_PINTURA[u]}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <DecimalField
                              label="Rendimiento"
                              value={m.rendimientoM2PorLitro}
                              min={1}
                              max={30}
                              suffix="m²/L"
                              onChange={(v) => updateM({ rendimientoM2PorLitro: Math.max(1, v) })}
                            />
                            <DecimalField
                              label="Manos"
                              value={m.manos}
                              min={1}
                              max={6}
                              suffix="capas"
                              onChange={(v) => updateM({ manos: Math.max(1, Math.round(v)) })}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </AccordionSection>

            {/* 1. Paredes (4 en rectangular, 6 en L) */}
            {(() => {
              const segsHab = getGeometriaHabitacion(habitacion).segmentosPared;
              const labelSegId = (id: IdPared) => {
                const s = obtenerSegmentoParedPorId(habitacion, id);
                return etiquetaSegmentoConPosicion(s, orientacionNorteGrados);
              };
              const opcionesPared = segsHab.map((s) => ({
                id: s.id,
                label: `${etiquetaSegmentoCompleta(s, orientacionNorteGrados)} (${s.longitudCm} cm)`,
              }));

              return (
                <>
                  <AccordionSection
                    title={`Paredes (${segsHab.length} lados)`}
                    icon={<Square className="h-4 w-4" />}
                    open={secciones.paredes}
                    onToggle={() => toggle('paredes')}
                  >
                    {segsHab.map((seg) => {
                      const p = obtenerParedSegura(habitacion, seg.id);
                      const esActiva = seg.id === paredActiva;
                      const updatePared = (next: typeof p) =>
                        patchHab({
                          paredes: {
                            ...habitacion.paredes,
                            [seg.id]: next,
                          },
                        });
                      return (
                        <div
                          key={seg.id}
                          className={`space-y-2 rounded-xl border p-2.5 transition ${
                            esActiva
                              ? 'border-sky-400 bg-sky-50/50'
                              : 'border-slate-200 bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onCambiarPared(seg.id)}
                              className="flex flex-wrap items-center gap-1.5 text-left text-xs font-bold text-slate-800 hover:text-sky-700"
                            >
                              <span>
                                {etiquetaSegmentoCompleta(seg, orientacionNorteGrados)} (
                                {seg.longitudCm} cm)
                              </span>
                              {esActiva && (
                                <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Activa
                                </span>
                              )}
                            </button>
                            <input
                              type="color"
                              value={normalizarHexColor(p.colorHex, '#F5F5F0')}
                              onChange={(e) =>
                                updatePared({
                                  ...p,
                                  colorHex: normalizarHexColor(e.target.value, '#F5F5F0'),
                                })
                              }
                              title="Selector de color libre"
                              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                            />
                          </div>

                          {/* Muestras rápidas de paletaPinturas */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {paletaPinturas.map((m) => {
                              const hex = normalizarHexColor(m.colorHex);
                              const match = normalizarHexColor(p.colorHex) === hex;
                              return (
                                <button
                                  key={`p-sw-${seg.id}-${m.id}`}
                                  type="button"
                                  onClick={() => updatePared({ ...p, colorHex: hex })}
                                  title={`${m.nombre}${m.codigo ? ` (${m.codigo})` : ''} · ${hex}`}
                                  className={`h-7 w-7 rounded-full border shadow-xs transition hover:scale-110 ${
                                    match
                                      ? 'border-sky-600 ring-2 ring-sky-400/70'
                                      : 'border-slate-300'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              );
                            })}
                            <span className="ml-auto font-mono text-[10px] font-semibold text-slate-500">
                              {normalizarHexColor(p.colorHex)}
                            </span>
                          </div>

                          {esActiva && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => pintarTodasParedesHabitacion(p.colorHex)}
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-sky-200 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-50"
                              >
                                <Paintbrush className="h-3 w-3" />
                                Todas paredes hab.
                              </button>
                              {!habitacion.esExterior && (
                                <button
                                  type="button"
                                  onClick={() => pintarTechoHabitacion(p.colorHex)}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Pintar techo hab.
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => solicitarPintarPlanta(p.colorHex)}
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                              >
                                Todas paredes planta
                              </button>
                            </div>
                          )}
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
                        Sin desniveles. Añade una zona si parte del techo tiene distinta altura
                        (falso techo, cajón de A/A, viga rebajada...).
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
                                    <span>Color techo</span>
                                    <input
                                      type="color"
                                      value={obtenerColorZonaTecho(
                                        z,
                                        obtenerColorTechoHabitacion(habitacion),
                                      )}
                                      onChange={(e) => {
                                        const hex = normalizarHexColor(e.target.value);
                                        updateZ({ colorHex: hex, colorTechoHex: hex });
                                      }}
                                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                                    />
                                  </label>
                                </div>
                                {paletaPinturas.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    {paletaPinturas.map((m) => {
                                      const hex = normalizarHexColor(m.colorHex);
                                      const cur = obtenerColorZonaTecho(
                                        z,
                                        obtenerColorTechoHabitacion(habitacion),
                                      );
                                      return (
                                        <button
                                          key={`zt-sw-${z.id}-${m.id}`}
                                          type="button"
                                          onClick={() =>
                                            updateZ({ colorHex: hex, colorTechoHex: hex })
                                          }
                                          title={`${m.nombre} (${hex})`}
                                          className={`h-6 w-6 rounded-full border shadow-xs transition hover:scale-110 ${
                                            cur === hex
                                              ? 'border-indigo-600 ring-2 ring-indigo-400/70'
                                              : 'border-slate-300'
                                          }`}
                                          style={{ backgroundColor: hex }}
                                        />
                                      );
                                    })}
                                  </div>
                                )}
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
                    count={huecosEfectivos.puertas.length}
                    icon={<DoorOpen className="h-4 w-4" />}
                    open={secciones.puertas}
                    onToggle={() => toggle('puertas')}
                    onAdd={addPuerta}
                  >
                    {habitacion.puertas.length === 0 && puertasReflejadas.length === 0 ? (
                      <p className="text-xs text-slate-500">No hay puertas en esta habitación.</p>
                    ) : (
                      <>
                        {habitacion.puertas.map((p, idx) => {
                          const abierta = fichasAbiertas[p.id] ?? false;
                          const matchCompartida = huecoEnTramoCompartido(
                            habitacion,
                            p.pared,
                            p.posicionCm,
                            p.anchoCm,
                            paredesCompartidas,
                            bloquearDibujoPlano,
                          );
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
                                  className="flex min-h-[34px] flex-1 flex-wrap items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                                >
                                  {abierta ? (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  )}
                                  <span>
                                    Puerta #{idx + 1} · {labelSegId(p.pared)} ({p.anchoCm}×{p.altoCm})
                                  </span>
                                  {matchCompartida && p.compartirConContigua !== false && (
                                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                      Compartida · {matchCompartida.vecinaNombre}
                                    </span>
                                  )}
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
                                          El ancho de la puerta ({p.anchoCm} cm) supera la longitud de
                                          la pared ({wallLen} cm).
                                        </span>
                                      </div>
                                    )}
                                    {matchCompartida && (
                                      <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-900 select-none">
                                        <input
                                          type="checkbox"
                                          checked={p.compartirConContigua !== false}
                                          onChange={(e) =>
                                            updateP({ compartirConContigua: e.target.checked })
                                          }
                                          className="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <span>
                                          Compartir con habitación contigua ({matchCompartida.vecinaNombre})
                                        </span>
                                      </label>
                                    )}
                                    <div className="grid grid-cols-2 gap-2">
                                      <label className="col-span-2 flex flex-col gap-1">
                                        <span className="text-[11px] font-semibold uppercase text-slate-500">
                                          Pared
                                        </span>
                                        <select
                                          value={p.pared}
                                          onChange={(e) => {
                                            const nuevaPared = e.target.value as IdPared;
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
                                          className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold"
                                        >
                                          {opcionesPared.map((op) => (
                                            <option key={op.id} value={op.id}>
                                              {op.label}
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
                                            apertura:
                                              tipoP === 'corredera'
                                                ? 'corredera'
                                                : next.sentidoApertura,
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
                                            posicionCm: acotarPosicionHueco(
                                              valIzq,
                                              p.anchoCm,
                                              wallLen,
                                            ),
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
                                            posicionCm: acotarPosicionHueco(
                                              nuevaIzq,
                                              p.anchoCm,
                                              wallLen,
                                            ),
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
                        })}

                        {puertasReflejadas.map((p) => {
                          const abierta = fichasAbiertas[p.id] ?? false;
                          const wallLen = longitudParedCm(habitacion, p.pared);
                          const excede = p.anchoCm > wallLen;
                          const distDerecha = redondearCm(
                            Math.max(0, wallLen - p.posicionCm - p.anchoCm),
                          );
                          const ap = resolverAperturaPuerta(p);
                          return (
                            <div
                              key={p.id}
                              ref={(el) => {
                                itemRefs.current[p.id] = el;
                              }}
                              className={`space-y-2 rounded-xl border p-2.5 ${
                                ultimoCreadoId === p.id
                                  ? 'border-indigo-500 bg-indigo-50/90 ring-2 ring-indigo-400/35'
                                  : 'border-indigo-200 bg-indigo-50/45'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleFicha(p.id, 'puerta')}
                                  className="flex min-h-[34px] flex-1 flex-wrap items-center gap-1.5 text-left text-xs font-bold text-indigo-950"
                                >
                                  {abierta ? (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                  )}
                                  <span>
                                    Puerta · {labelSegId(p.pared)} ({p.anchoCm}×{p.altoCm})
                                  </span>
                                  <span className="rounded-full border border-indigo-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                    Compartida con {p.habitacionOrigenNombre}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => eliminarPuertaReflejada(p)}
                                  title="Eliminar puerta en ambas habitaciones"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                              {abierta && (
                                <div className="space-y-2">
                                  {excede && (
                                    <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
                                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                      <span>
                                        El ancho de la puerta ({p.anchoCm} cm) supera la longitud de
                                        la pared ({wallLen} cm).
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white/80 px-2.5 py-1.5">
                                    <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-indigo-900 select-none">
                                      <input
                                        type="checkbox"
                                        checked={p.compartirConContigua !== false}
                                        onChange={(e) =>
                                          actualizarPuertaReflejada(p, {
                                            compartirConContigua: e.target.checked,
                                          })
                                        }
                                        className="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                      />
                                      <span>Compartir con habitación contigua</span>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => onSeleccionarHabitacion(p.habitacionOrigenId)}
                                      className="rounded-md bg-indigo-100 px-2 py-1 text-[10px] font-bold text-indigo-800 hover:bg-indigo-200"
                                    >
                                      Ir a {p.habitacionOrigenNombre}
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <AperturaControls
                                      esVentana={false}
                                      tipoApertura={ap.tipoApertura}
                                      sentidoApertura={ap.sentidoApertura}
                                      ladoBisagra={ap.ladoBisagra}
                                      deslizamientoCorredera={ap.deslizamientoCorredera}
                                      onChange={(next) => {
                                        const tipoP = next.tipoApertura as TipoAperturaPuerta;
                                        actualizarPuertaReflejada(p, {
                                          tipoApertura: tipoP,
                                          sentidoApertura: next.sentidoApertura,
                                          ladoBisagra: next.ladoBisagra,
                                          deslizamientoCorredera: next.deslizamientoCorredera,
                                          apertura:
                                            tipoP === 'corredera'
                                              ? 'corredera'
                                              : next.sentidoApertura,
                                        });
                                      }}
                                    />
                                    <DecimalField
                                      label="Desde izquierda"
                                      value={p.posicionCm}
                                      min={0}
                                      max={Math.max(0, wallLen - p.anchoCm)}
                                      onChange={(valIzq) =>
                                        actualizarPuertaReflejada(p, {
                                          posicionCm: acotarPosicionHueco(
                                            valIzq,
                                            p.anchoCm,
                                            wallLen,
                                          ),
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
                                        actualizarPuertaReflejada(p, {
                                          posicionCm: acotarPosicionHueco(
                                            nuevaIzq,
                                            p.anchoCm,
                                            wallLen,
                                          ),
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
                                          actualizarPuertaReflejada(p, {
                                            posicionCm: acotarPosicionHueco(
                                              (wallLen - p.anchoCm) / 2,
                                              p.anchoCm,
                                              wallLen,
                                            ),
                                          })
                                        }
                                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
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
                                        actualizarPuertaReflejada(p, {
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
                                      onChange={(val) => actualizarPuertaReflejada(p, { altoCm: val })}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </>
                    )}
                  </AccordionSection>

                  {/* 4. Ventanas */}
                  <AccordionSection
                    title="Ventanas"
                    count={huecosEfectivos.ventanas.length}
                    icon={<Square className="h-4 w-4" />}
                    open={secciones.ventanas}
                    onToggle={() => toggle('ventanas')}
                    onAdd={addVentana}
                  >
                    {habitacion.ventanas.length === 0 && ventanasReflejadas.length === 0 ? (
                      <p className="text-xs text-slate-500">No hay ventanas en esta habitación.</p>
                    ) : (
                      <>
                        {habitacion.ventanas.map((v, idx) => {
                          const abierta = fichasAbiertas[v.id] ?? false;
                          const matchCompartida = huecoEnTramoCompartido(
                            habitacion,
                            v.pared,
                            v.posicionCm,
                            v.anchoCm,
                            paredesCompartidas,
                            bloquearDibujoPlano,
                          );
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
                                  className="flex min-h-[34px] flex-1 flex-wrap items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                                >
                                  {abierta ? (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  )}
                                  <span>
                                    Ventana #{idx + 1} · {labelSegId(v.pared)} ({v.anchoCm}×{v.altoCm})
                                  </span>
                                  {matchCompartida && v.compartirConContigua !== false && (
                                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                      Compartida · {matchCompartida.vecinaNombre}
                                    </span>
                                  )}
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
                                          El ancho de la ventana ({v.anchoCm} cm) supera la longitud
                                          de la pared ({wallLen} cm).
                                        </span>
                                      </div>
                                    )}
                                    {matchCompartida && (
                                      <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-900 select-none">
                                        <input
                                          type="checkbox"
                                          checked={v.compartirConContigua !== false}
                                          onChange={(e) =>
                                            updateV({ compartirConContigua: e.target.checked })
                                          }
                                          className="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <span>
                                          Compartir con habitación contigua ({matchCompartida.vecinaNombre})
                                        </span>
                                      </label>
                                    )}
                                    <div className="grid grid-cols-2 gap-2">
                                      <label className="col-span-2 flex flex-col gap-1">
                                        <span className="text-[11px] font-semibold uppercase text-slate-500">
                                          Pared
                                        </span>
                                        <select
                                          value={v.pared}
                                          onChange={(e) => {
                                            const nuevaPared = e.target.value as IdPared;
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
                                          className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold"
                                        >
                                          {opcionesPared.map((op) => (
                                            <option key={op.id} value={op.id}>
                                              {op.label}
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
                                            posicionCm: acotarPosicionHueco(
                                              valIzq,
                                              v.anchoCm,
                                              wallLen,
                                            ),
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
                                            posicionCm: acotarPosicionHueco(
                                              nuevaIzq,
                                              v.anchoCm,
                                              wallLen,
                                            ),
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
                        })}

                        {ventanasReflejadas.map((v) => {
                          const abierta = fichasAbiertas[v.id] ?? false;
                          const wallLen = longitudParedCm(habitacion, v.pared);
                          const excede = v.anchoCm > wallLen;
                          const distDerecha = redondearCm(
                            Math.max(0, wallLen - v.posicionCm - v.anchoCm),
                          );
                          const ap = resolverAperturaVentana(v);
                          return (
                            <div
                              key={v.id}
                              ref={(el) => {
                                itemRefs.current[v.id] = el;
                              }}
                              className={`space-y-2 rounded-xl border p-2.5 ${
                                ultimoCreadoId === v.id
                                  ? 'border-indigo-500 bg-indigo-50/90 ring-2 ring-indigo-400/35'
                                  : 'border-indigo-200 bg-indigo-50/45'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleFicha(v.id, 'ventana')}
                                  className="flex min-h-[34px] flex-1 flex-wrap items-center gap-1.5 text-left text-xs font-bold text-indigo-950"
                                >
                                  {abierta ? (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                  )}
                                  <span>
                                    Ventana · {labelSegId(v.pared)} ({v.anchoCm}×{v.altoCm})
                                  </span>
                                  <span className="rounded-full border border-indigo-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                    Compartida con {v.habitacionOrigenNombre}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => eliminarVentanaReflejada(v)}
                                  title="Eliminar ventana en ambas habitaciones"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                              {abierta && (
                                <div className="space-y-2">
                                  {excede && (
                                    <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
                                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                      <span>
                                        El ancho de la ventana ({v.anchoCm} cm) supera la longitud
                                        de la pared ({wallLen} cm).
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white/80 px-2.5 py-1.5">
                                    <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-indigo-900 select-none">
                                      <input
                                        type="checkbox"
                                        checked={v.compartirConContigua !== false}
                                        onChange={(e) =>
                                          actualizarVentanaReflejada(v, {
                                            compartirConContigua: e.target.checked,
                                          })
                                        }
                                        className="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                      />
                                      <span>Compartir con habitación contigua</span>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => onSeleccionarHabitacion(v.habitacionOrigenId)}
                                      className="rounded-md bg-indigo-100 px-2 py-1 text-[10px] font-bold text-indigo-800 hover:bg-indigo-200"
                                    >
                                      Ir a {v.habitacionOrigenNombre}
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <AperturaControls
                                      esVentana={true}
                                      tipoApertura={ap.tipoApertura}
                                      sentidoApertura={ap.sentidoApertura}
                                      ladoBisagra={ap.ladoBisagra}
                                      deslizamientoCorredera={ap.deslizamientoCorredera}
                                      onChange={(next) =>
                                        actualizarVentanaReflejada(v, {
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
                                        actualizarVentanaReflejada(v, {
                                          posicionCm: acotarPosicionHueco(
                                            valIzq,
                                            v.anchoCm,
                                            wallLen,
                                          ),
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
                                        actualizarVentanaReflejada(v, {
                                          posicionCm: acotarPosicionHueco(
                                            nuevaIzq,
                                            v.anchoCm,
                                            wallLen,
                                          ),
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
                                          actualizarVentanaReflejada(v, {
                                            posicionCm: acotarPosicionHueco(
                                              (wallLen - v.anchoCm) / 2,
                                              v.anchoCm,
                                              wallLen,
                                            ),
                                          })
                                        }
                                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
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
                                        actualizarVentanaReflejada(v, {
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
                                      onChange={(val) => actualizarVentanaReflejada(v, { altoCm: val })}
                                    />
                                    <DecimalField
                                      label="Altura suelo"
                                      value={v.alturaSueloCm}
                                      min={0}
                                      onChange={(val) =>
                                        actualizarVentanaReflejada(v, { alturaSueloCm: val })
                                      }
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </>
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
                        Sin enchufes ni interruptores aún. Añádelos aquí y aparecerán con cotas en
                        el Alzado de Pared.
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
                          inst.pared === 'techo' ? 'Techo' : labelSegId(inst.pared);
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
                                    {opcionesPared.map((op) => (
                                      <option key={op.id} value={op.id}>
                                        {op.label}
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
                                  onChange={(val) =>
                                    updateI({ unidades: Math.max(1, Math.round(val)) })
                                  }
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

                  {/* 5B. Escaleras paramétricas (sincronizadas en 2D y 3D) */}
                  <AccordionSection
                    title="Escaleras"
                    count={(habitacion.escaleras ?? []).length}
                    icon={<ArrowUpDown className="h-4 w-4" />}
                    open={secciones.escaleras}
                    onToggle={() => toggle('escaleras')}
                    onAdd={addEscalera}
                    addLabel="Añadir escalera"
                  >
                    {habitacion.elementosArquitectonicos.filter((e) => e.tipo === 'escalera')
                      .length > 0 && (
                      <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-xs text-amber-900">
                        <p className="font-semibold">
                          Escaleras antiguas detectadas en «Elementos arquitectónicos»:
                        </p>
                        {habitacion.elementosArquitectonicos
                          .filter((e) => e.tipo === 'escalera')
                          .map((legacyEl) => (
                            <div
                              key={legacyEl.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5"
                            >
                              <span className="font-medium text-slate-800">
                                {legacyEl.nombre} ({legacyEl.anchoCm}×{legacyEl.fondoCm} cm)
                              </span>
                              <button
                                type="button"
                                onClick={() => migrarElementoEscalera(legacyEl)}
                                className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-700"
                              >
                                Convertir a escalera paramétrica
                              </button>
                            </div>
                          ))}
                      </div>
                    )}

                    {(habitacion.escaleras ?? []).length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Sin escaleras paramétricas en esta habitación. Pulsa «Añadir escalera» para
                        configurar una escalera recta, en L o en U.
                      </p>
                    ) : (
                      (habitacion.escaleras ?? []).map((esc, idx) => {
                        const lista = habitacion.escaleras ?? [];
                        const abierta = fichasAbiertas[esc.id] ?? false;
                        const geomEsc = calcularGeometriaEscalera(esc, habitacion.alturaTechoCm);
                        const desnivelAuto = habitacion.alturaTechoCm + GROSOR_FORJADO_ESCALERA_CM;
                        const contrahuellaOptima =
                          geomEsc.contrahuellaCm >= 15 && geomEsc.contrahuellaCm <= 20;
                        const huellaOptima = geomEsc.huellaCm >= 24;
                        const esSel =
                          elementoSeleccionado?.habitacionId === habitacion.id &&
                          elementoSeleccionado.tipo === 'escalera' &&
                          elementoSeleccionado.id === esc.id;

                        const updateEsc = (next: Partial<Escalera>) =>
                          patchHab({
                            escaleras: lista.map((item, i) =>
                              i === idx ? { ...item, ...next } : item,
                            ),
                          });

                        const removeEsc = () => {
                          const restantes = lista.filter((_, i) => i !== idx);
                          patchHab({ escaleras: restantes.length > 0 ? restantes : undefined });
                          if (esSel) onSeleccionarElemento?.(null);
                        };

                        const rotar90 = () =>
                          updateEsc({
                            orientacionGrados: ((esc.orientacionGrados + 90) %
                              360) as OrientacionEscaleraGrados,
                          });

                        return (
                          <div
                            key={esc.id}
                            ref={(node) => {
                              itemRefs.current[esc.id] = node;
                            }}
                            className={`space-y-2.5 rounded-xl border p-2.5 transition ${
                              esSel
                                ? 'border-sky-400 bg-sky-50/40 ring-1 ring-sky-200'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            {/* Cabecera colapsable */}
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => toggleFicha(esc.id, 'escalera')}
                                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                              >
                                {abierta ? (
                                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                                )}
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-slate-800">
                                    {esc.nombre}
                                  </div>
                                  <div className="truncate text-[11px] text-slate-500">
                                    {ETIQUETAS_FORMA_ESCALERA[esc.forma]} ·{' '}
                                    {ETIQUETAS_MODO_ESCALERA[esc.modoSentido]} · {esc.numPeldanos}{' '}
                                    peldaños
                                  </div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={removeEsc}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                title="Eliminar escalera"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {abierta && (
                              <div className="space-y-3 border-t border-slate-100 pt-2.5">
                                {/* Ajuste rápido al perímetro de la habitación */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEsc(ajustarEscaleraAHabitacion(esc, habitacion))
                                  }
                                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700 active:scale-[0.99]"
                                >
                                  <Maximize2 className="h-3.5 w-3.5" />
                                  Ajustar a toda la habitación
                                </button>

                                {/* Nombre */}
                                <label className="block">
                                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Nombre
                                  </span>
                                  <input
                                    type="text"
                                    value={esc.nombre}
                                    onChange={(e) => updateEsc({ nombre: e.target.value })}
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-sky-400 focus:bg-white"
                                  />
                                </label>

                                {/* Forma */}
                                <div>
                                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Forma
                                  </span>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {(['recta', 'L', 'U'] as FormaEscalera[]).map((forma) => (
                                      <button
                                        key={forma}
                                        type="button"
                                        onClick={() => updateEsc({ forma })}
                                        className={`rounded-lg border px-2 py-2 text-[11px] font-bold transition ${
                                          esc.forma === forma
                                            ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                        }`}
                                      >
                                        {ETIQUETAS_FORMA_ESCALERA[forma]}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* Modo de planta (Sube / Baja / Sube y baja) */}
                                <div>
                                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Sentido en esta planta
                                  </span>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {(
                                      ['sube', 'baja', 'sube_y_baja'] as ModoSentidoEscalera[]
                                    ).map((modo) => (
                                      <button
                                        key={modo}
                                        type="button"
                                        onClick={() => updateEsc({ modoSentido: modo })}
                                        className={`rounded-lg border px-1.5 py-2 text-[11px] font-bold transition ${
                                          esc.modoSentido === modo
                                            ? modo === 'baja'
                                              ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                                              : 'border-slate-800 bg-slate-900 text-white shadow-sm'
                                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                        }`}
                                      >
                                        {ETIQUETAS_MODO_ESCALERA[modo]}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* Botones de un toque */}
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={rotar90}
                                    className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99]"
                                  >
                                    <RotateCw className="h-3.5 w-3.5" />
                                    Rotar 90°
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateEsc({ invertirSentido: !esc.invertirSentido })
                                    }
                                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-bold transition active:scale-[0.99] ${
                                      esc.invertirSentido
                                        ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                    }`}
                                  >
                                    <ArrowUpDown className="h-3.5 w-3.5" />
                                    Invertir (Sub↔Baj)
                                  </button>
                                  {esc.forma !== 'recta' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateEsc({
                                          giro:
                                            esc.giro === 'izquierda' ? 'derecha' : 'izquierda',
                                        })
                                      }
                                      className="col-span-2 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99]"
                                    >
                                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                                      Cambiar giro:{' '}
                                      {esc.giro === 'izquierda' ? 'Izquierda' : 'Derecha'}
                                    </button>
                                  )}
                                </div>

                                {/* Dirección cardinal directa */}
                                <div>
                                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Dirección principal en el plano
                                  </span>
                                  <div className="grid grid-cols-4 gap-1">
                                    {(
                                      [
                                        { g: 0, label: 'Arriba', Icon: ArrowUp },
                                        { g: 90, label: 'Derecha', Icon: ArrowRight },
                                        { g: 180, label: 'Abajo', Icon: ArrowDown },
                                        { g: 270, label: 'Izquierda', Icon: ArrowLeft },
                                      ] as Array<{
                                        g: OrientacionEscaleraGrados;
                                        label: string;
                                        Icon: React.FC<{ className?: string }>;
                                      }>
                                    ).map(({ g, label, Icon }) => (
                                      <button
                                        key={g}
                                        type="button"
                                        onClick={() => updateEsc({ orientacionGrados: g })}
                                        className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 text-[10px] font-bold transition ${
                                          esc.orientacionGrados === g
                                            ? 'border-sky-500 bg-sky-600 text-white'
                                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        <Icon className="h-3.5 w-3.5" />
                                        {label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* Dimensiones y posición (inputMode="decimal") */}
                                <div className="grid grid-cols-2 gap-2">
                                  <DecimalField
                                    label="Posición X"
                                    value={esc.xCm}
                                    min={0}
                                    onChange={(val) => updateEsc({ xCm: val })}
                                  />
                                  <DecimalField
                                    label="Posición Y"
                                    value={esc.yCm}
                                    min={0}
                                    onChange={(val) => updateEsc({ yCm: val })}
                                  />
                                  <DecimalField
                                    label="Ancho total"
                                    value={esc.anchoCm}
                                    min={40}
                                    onChange={(val) => updateEsc({ anchoCm: val })}
                                  />
                                  <DecimalField
                                    label="Largo total"
                                    value={esc.largoCm}
                                    min={40}
                                    onChange={(val) => updateEsc({ largoCm: val })}
                                  />
                                  <DecimalField
                                    label="Ancho tramo"
                                    value={esc.anchoTramoCm}
                                    min={35}
                                    onChange={(val) => updateEsc({ anchoTramoCm: val })}
                                  />
                                  <DecimalField
                                    label="Nº peldaños"
                                    value={esc.numPeldanos}
                                    min={3}
                                    max={40}
                                    suffix="peld."
                                    onChange={(val) =>
                                      updateEsc({
                                        numPeldanos: Math.max(3, Math.min(40, Math.round(val))),
                                      })
                                    }
                                  />
                                </div>

                                {/* Altura desnivel opcional */}
                                <div className="space-y-1">
                                  <div className="flex items-end gap-2">
                                    <div className="flex-1">
                                      <DecimalField
                                        label="Altura desnivel (opcional)"
                                        value={esc.alturaDesnivelCm ?? desnivelAuto}
                                        min={50}
                                        max={600}
                                        onChange={(val) => updateEsc({ alturaDesnivelCm: val })}
                                      />
                                    </div>
                                    {esc.alturaDesnivelCm !== undefined && (
                                      <button
                                        type="button"
                                        onClick={() => updateEsc({ alturaDesnivelCm: undefined })}
                                        className="mb-0.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                                      >
                                        Auto
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-slate-500">
                                    {esc.alturaDesnivelCm === undefined
                                      ? `Automático: techo (${habitacion.alturaTechoCm} cm) + ${GROSOR_FORJADO_ESCALERA_CM} cm forjado = ${desnivelAuto} cm.`
                                      : `Valor manual (automático sería ${desnivelAuto} cm).`}
                                  </p>
                                </div>

                                {/* Lectura ergonómica calculada en vivo */}
                                <div
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                                    contrahuellaOptima && huellaOptima
                                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                                      : 'border-amber-200 bg-amber-50/70 text-amber-900'
                                  }`}
                                >
                                  <span>
                                    Contrahuella:{' '}
                                    <strong>{geomEsc.contrahuellaCm.toFixed(1)} cm</strong>
                                  </span>
                                  <span>
                                    Huella: <strong>{geomEsc.huellaCm.toFixed(1)} cm</strong>
                                  </span>
                                  {(!contrahuellaOptima || !huellaOptima) && (
                                    <span className="w-full text-[10px] opacity-85">
                                      Referencia cómoda: contrahuella 15–20 cm · huella ≥ 24 cm.
                                    </span>
                                  )}
                                </div>

                                {/* Barandilla y colores */}
                                <div>
                                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Barandilla
                                  </span>
                                  <div className="grid grid-cols-4 gap-1">
                                    {(
                                      [
                                        'ninguna',
                                        'izquierda',
                                        'derecha',
                                        'ambas',
                                      ] as BarandillaEscalera[]
                                    ).map((b) => (
                                      <button
                                        key={b}
                                        type="button"
                                        onClick={() => updateEsc({ barandilla: b })}
                                        className={`rounded-lg border px-1 py-1.5 text-[10px] font-bold transition ${
                                          esc.barandilla === b
                                            ? 'border-slate-800 bg-slate-900 text-white'
                                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        {ETIQUETAS_BARANDILLA_ESCALERA[b]}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
                                    <span>Peldaños</span>
                                    <input
                                      type="color"
                                      value={esc.colorPeldanosHex || '#C8A98A'}
                                      onChange={(e) =>
                                        updateEsc({ colorPeldanosHex: e.target.value })
                                      }
                                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                                    />
                                  </label>
                                  <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
                                    <span>Barandilla</span>
                                    <input
                                      type="color"
                                      value={esc.colorBarandillaHex || '#334155'}
                                      onChange={(e) =>
                                        updateEsc({ colorBarandillaHex: e.target.value })
                                      }
                                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                                    />
                                  </label>
                                </div>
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
                            ? ` · ${labelSegId(el.pared)}`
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
                                        updateE({
                                          tipo: e.target.value as TipoElementoArquitectonico,
                                        })
                                      }
                                      className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium"
                                    >
                                      {(
                                        Object.keys(
                                          ETIQUETAS_ELEMENTO,
                                        ) as TipoElementoArquitectonico[]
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
                                            ? calcularCoordsElementoEnSegmento(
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
                                            const nuevaPared = e.target.value as IdPared;
                                            const coords = calcularCoordsElementoEnSegmento(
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
                                          {opcionesPared.map((op) => (
                                            <option key={op.id} value={op.id}>
                                              {op.label}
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
                                            ? calcularCoordsElementoEnSegmento(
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
                                          ? calcularCoordsElementoEnSegmento(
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
                                          ? calcularCoordsElementoEnSegmento(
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

                  {/* 7. Muebles a medida (sincronizados en 2D, Alzado y 3D) */}
                  <AccordionSection
                    title="Muebles"
                    count={habitacion.muebles.length}
                    icon={<Armchair className="h-4 w-4" />}
                    open={secciones.muebles}
                    onToggle={() => toggle('muebles')}
                    onAdd={() => {
                      setSecciones((s) => ({ ...s, muebles: true }));
                      setCatalogoMueblesAbierto((v) => !v);
                    }}
                    addLabel="Añadir mueble"
                  >
                    {catalogoMueblesAbierto && (
                      <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-sky-900">
                            Elige una plantilla (100 % editable)
                          </span>
                          <button
                            type="button"
                            onClick={() => setCatalogoMueblesAbierto(false)}
                            className="rounded-lg p-1 text-slate-500 hover:bg-white"
                            aria-label="Cerrar catálogo"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {PLANTILLAS_MUEBLES.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => addMuebleDesdePlantilla(pl)}
                              className="flex flex-col items-start gap-0.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-left transition hover:border-sky-400 hover:bg-sky-50"
                            >
                              <div className="flex w-full items-center gap-1.5">
                                <span
                                  className="h-3 w-3 shrink-0 rounded-sm border border-slate-300"
                                  style={{ backgroundColor: pl.colorHex }}
                                />
                                <span className="truncate text-xs font-bold text-slate-900">
                                  {pl.nombre}
                                </span>
                              </div>
                              <span className="font-mono text-[10px] text-slate-500">
                                {pl.anchoCm}×{pl.fondoCm}×{pl.altoCm} cm
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {habitacion.muebles.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Sin muebles en esta estancia. Pulsa «+ Añadir mueble» para insertar una
                        plantilla editable al centímetro.
                      </p>
                    ) : (
                      habitacion.muebles.map((m, idx) => {
                        const abierta = fichasAbiertas[m.id] ?? false;
                        const seleccionado =
                          elementoSeleccionado?.habitacionId === habitacion.id &&
                          elementoSeleccionado.tipo === 'mueble' &&
                          elementoSeleccionado.id === m.id;
                        const conflictos = detectarConflictosMueble(habitacion, m, {
                          puertas: puertasReflejadas,
                          ventanas: ventanasReflejadas,
                        });
                        const hayConflicto =
                          conflictos.fueraDeHabitacion || conflictos.invadeBarrido;

                        const cfgSofa = resolverConfigSofaL(m);
                        const updateM = (parcial: Partial<Mueble>) => {
                          const combinado: Mueble = { ...m, ...parcial };
                          // Validación automática para sofá en L: garantizar al menos 20 cm de hueco interior
                          if (combinado.categoria === 'sofa' && combinado.formaSofa === 'L') {
                            combinado.anchoCm = Math.max(60, combinado.anchoCm);
                            combinado.fondoCm = Math.max(60, combinado.fondoCm);
                            const fpRaw = combinado.fondoBrazoPrincipalCm ?? 95;
                            const asRaw = combinado.anchoBrazoSecundarioCm ?? 95;
                            combinado.fondoBrazoPrincipalCm = Math.max(
                              20,
                              Math.min(combinado.fondoCm - 20, fpRaw),
                            );
                            combinado.anchoBrazoSecundarioCm = Math.max(
                              20,
                              Math.min(combinado.anchoCm - 20, asRaw),
                            );
                            combinado.ladoBrazoL = combinado.ladoBrazoL ?? 'izquierda';
                            combinado.respaldoEnBrazoL = combinado.respaldoEnBrazoL ?? true;
                          }
                          patchHab({
                            muebles: habitacion.muebles.map((item, i) =>
                              i === idx ? combinado : item,
                            ),
                          });
                        };
                        const removeM = () => {
                          if (seleccionado) onSeleccionarElemento?.(null);
                          patchHab({
                            muebles: habitacion.muebles.filter((_, i) => i !== idx),
                          });
                        };

                        return (
                          <div
                            key={m.id}
                            ref={(el) => {
                              itemRefs.current[m.id] = el;
                            }}
                            className={`space-y-2 rounded-xl border p-2.5 transition ${
                              hayConflicto
                                ? 'border-rose-300 bg-rose-50/60'
                                : seleccionado || ultimoCreadoId === m.id
                                  ? 'border-sky-400 bg-sky-50/70 ring-2 ring-sky-400/30'
                                  : 'border-slate-200 bg-slate-50/70'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-5 w-5 shrink-0 rounded-md border border-slate-300"
                                style={{ backgroundColor: m.colorHex }}
                              />
                              <button
                                type="button"
                                onClick={() => toggleFicha(m.id, 'mueble')}
                                className="flex min-h-[34px] flex-1 items-center gap-1.5 text-left text-xs font-bold text-slate-800"
                              >
                                {abierta ? (
                                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                                )}
                                <span className="truncate">{m.nombre}</span>
                                <span className="ml-auto font-mono text-[10px] text-slate-500">
                                  {m.anchoCm}×{m.fondoCm}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateM({ rotacionGrados: (m.rotacionGrados + 90) % 360 })
                                }
                                title="Rotar 90°"
                                aria-label={`Rotar ${m.nombre} 90 grados`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                              >
                                <RotateCw className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={removeM}
                                title="Eliminar mueble"
                                aria-label={`Eliminar ${m.nombre}`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>

                            {hayConflicto && (
                              <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-[11px] font-semibold text-rose-800">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                                <span>{conflictos.mensajes.join(' · ')}</span>
                              </div>
                            )}

                            {abierta && (
                              <div className="space-y-2 border-t border-slate-200/80 pt-2">
                                <div className="grid grid-cols-2 gap-2">
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase text-slate-500">
                                      Nombre
                                    </span>
                                    <input
                                      type="text"
                                      value={m.nombre}
                                      onChange={(e) => updateM({ nombre: e.target.value })}
                                      className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase text-slate-500">
                                      Categoría
                                    </span>
                                    <select
                                      value={m.categoria}
                                      onChange={(e) =>
                                        updateM({ categoria: e.target.value as CategoriaMueble })
                                      }
                                      className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                                    >
                                      {(
                                        Object.keys(ETIQUETAS_CATEGORIA_MUEBLE) as CategoriaMueble[]
                                      ).map((cat) => (
                                        <option key={cat} value={cat}>
                                          {ETIQUETAS_CATEGORIA_MUEBLE[cat]}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                </div>

                                <div className="grid grid-cols-3 gap-2">
                                  <DecimalField
                                    label={cfgSofa.esL ? 'Brazo ppal.' : 'Ancho'}
                                    value={m.anchoCm}
                                    min={cfgSofa.esL ? 60 : 10}
                                    onChange={(v) =>
                                      updateM({ anchoCm: Math.max(cfgSofa.esL ? 60 : 10, v) })
                                    }
                                  />
                                  <DecimalField
                                    label={cfgSofa.esL ? 'Brazo lat.' : 'Fondo'}
                                    value={m.fondoCm}
                                    min={cfgSofa.esL ? 60 : 10}
                                    onChange={(v) =>
                                      updateM({ fondoCm: Math.max(cfgSofa.esL ? 60 : 10, v) })
                                    }
                                  />
                                  <DecimalField
                                    label="Alto"
                                    value={m.altoCm}
                                    min={5}
                                    onChange={(v) => updateM({ altoCm: Math.max(5, v) })}
                                  />
                                </div>

                                {/* Configuración específica para sofás: Recto vs En L (rinconera / chaise longue) */}
                                {m.categoria === 'sofa' && (
                                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                                    <div>
                                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                        Forma del sofá
                                      </span>
                                      <div className="mt-1 grid grid-cols-2 gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => updateM({ formaSofa: 'recto' })}
                                          className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-bold transition ${
                                            !cfgSofa.esL
                                              ? 'bg-slate-900 text-white shadow-xs'
                                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                          }`}
                                        >
                                          Recto
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (cfgSofa.esL) return;
                                            const nuevoAncho = Math.max(m.anchoCm, 220);
                                            const nuevoFondo = Math.max(m.fondoCm, 180);
                                            updateM({
                                              formaSofa: 'L',
                                              anchoCm: nuevoAncho,
                                              fondoCm: nuevoFondo,
                                              fondoBrazoPrincipalCm: Math.min(95, nuevoFondo - 20),
                                              anchoBrazoSecundarioCm: Math.min(95, nuevoAncho - 20),
                                              ladoBrazoL: m.ladoBrazoL ?? 'izquierda',
                                              respaldoEnBrazoL: m.respaldoEnBrazoL ?? true,
                                            });
                                          }}
                                          className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-bold transition ${
                                            cfgSofa.esL
                                              ? 'bg-sky-600 text-white shadow-xs'
                                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                          }`}
                                        >
                                          En L (rinconera)
                                        </button>
                                      </div>
                                    </div>

                                    {cfgSofa.esL && (
                                      <div className="space-y-2 border-t border-slate-100 pt-2">
                                        <div className="grid grid-cols-2 gap-2">
                                          <DecimalField
                                            label="Prof. brazo ppal."
                                            value={cfgSofa.fondoBrazoPrincipalCm}
                                            min={20}
                                            max={Math.max(20, m.fondoCm - 20)}
                                            onChange={(v) =>
                                              updateM({ fondoBrazoPrincipalCm: v })
                                            }
                                          />
                                          <DecimalField
                                            label="Prof. brazo lat."
                                            value={cfgSofa.anchoBrazoSecundarioCm}
                                            min={20}
                                            max={Math.max(20, m.anchoCm - 20)}
                                            onChange={(v) =>
                                              updateM({ anchoBrazoSecundarioCm: v })
                                            }
                                          />
                                        </div>

                                        <div>
                                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                            Brazo L a la (mirando de frente)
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
                                                onClick={() => updateM({ ladoBrazoL: opt.id })}
                                                className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-bold transition ${
                                                  cfgSofa.ladoBrazoL === opt.id
                                                    ? 'bg-sky-600 text-white shadow-xs'
                                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                }`}
                                              >
                                                {opt.label}
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        <div>
                                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                            Tipo de respaldo lateral
                                          </span>
                                          <div className="mt-1 grid grid-cols-2 gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => updateM({ respaldoEnBrazoL: true })}
                                              className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-bold leading-tight transition ${
                                                cfgSofa.respaldoEnBrazoL
                                                  ? 'bg-slate-900 text-white shadow-xs'
                                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                              }`}
                                            >
                                              Rinconera (ambos lados)
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => updateM({ respaldoEnBrazoL: false })}
                                              className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-bold leading-tight transition ${
                                                !cfgSofa.respaldoEnBrazoL
                                                  ? 'bg-sky-600 text-white shadow-xs'
                                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                              }`}
                                            >
                                              Chaise longue (abierto)
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="grid grid-cols-2 gap-2">
                                  <DecimalField
                                    label="X local"
                                    value={m.xCm}
                                    onChange={(v) => updateM({ xCm: v })}
                                  />
                                  <DecimalField
                                    label="Y local"
                                    value={m.yCm}
                                    onChange={(v) => updateM({ yCm: v })}
                                  />
                                  <DecimalField
                                    label="Elevación suelo"
                                    value={m.elevacionSueloCm}
                                    min={0}
                                    onChange={(v) => updateM({ elevacionSueloCm: Math.max(0, v) })}
                                  />
                                  <DecimalField
                                    label="Rotación"
                                    value={m.rotacionGrados}
                                    min={0}
                                    max={359}
                                    suffix="°"
                                    onChange={(v) =>
                                      updateM({
                                        rotacionGrados: ((Math.round(v) % 360) + 360) % 360,
                                      })
                                    }
                                  />
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateM({ rotacionGrados: (m.rotacionGrados + 90) % 360 })
                                    }
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100"
                                  >
                                    <RotateCw className="h-3.5 w-3.5" />
                                    Rotar 90°
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => duplicarMueble(m)}
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                    Duplicar
                                  </button>
                                  <label className="ml-auto flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700">
                                    <span>Color</span>
                                    <input
                                      type="color"
                                      value={normalizarHexColor(m.colorHex, '#C8A98A')}
                                      onChange={(e) =>
                                        updateM({ colorHex: normalizarHexColor(e.target.value) })
                                      }
                                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent"
                                    />
                                  </label>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </AccordionSection>
                </>
              );
            })()}
          </>
        )}
      </div>

      {modalDividirAbierto && habitacion && (
        <DividirHabitacionModal
          habitacion={habitacion}
          bloquearDibujoPlano={bloquearDibujoPlano}
          onCancelar={() => setModalDividirAbierto(false)}
          onConfirmar={(opciones) => {
            onDividirHabitacion(habitacion.id, opciones);
            setModalDividirAbierto(false);
          }}
        />
      )}
    </aside>
  );
};
