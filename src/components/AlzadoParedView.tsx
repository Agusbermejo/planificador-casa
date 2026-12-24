import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Armchair, Paintbrush } from 'lucide-react';
import {
  DeslizamientoCorredera,
  ETIQUETAS_INSTALACION,
  ElementoArquitectonico,
  ElementoSeleccionado,
  Habitacion,
  IdPared,
  InstalacionElectrica,
  LadoBisagra,
  MuestraPintura,
  Planta,
  SentidoApertura,
  TipoAperturaVentana,
  TipoElementoSeleccionado,
  normalizarHexColor,
  obtenerColorTechoHabitacion,
  obtenerColorZonaTecho,
  obtenerParedSegura,
  resolverAperturaPuerta,
  resolverAperturaVentana,
  resolverTamanoInstalacion,
} from '../types/casa';
import {
  EsquinaResize,
  RectAlzado,
  calcularCoordsElementoEnSegmento,
  getGeometriaRealHabitacion,
  obtenerPerfilTechoParedInterior,
  obtenerSegmentoParedPorId,
  obtenerSegmentosParedInterior,
  pantallaASvgCm,
  redimensionarRectEnAlzado,
  redondearCm,
  svgCmAPantallaContenedor,
} from '../utils/geometria';
import { etiquetaSegmentoCompleta, etiquetaSegmentoConPosicion } from '../utils/orientacion';
import { proyectarMueblesEnParedAlzado } from '../utils/muebles';
import {
  convertirPosicionVecinaAOrigen,
  detectarParedesCompartidas,
  obtenerHuecosEfectivosHabitacion,
  obtenerParedesCompartidasDePared,
} from '../utils/paredesCompartidas';

interface AlzadoParedViewProps {
  planta: Planta;
  habitacion: Habitacion | null;
  paredActiva: IdPared;
  onCambiarPared: (dir: IdPared) => void;
  onSeleccionarHabitacion: (id: string) => void;
  onActualizarHabitacion: (hab: Habitacion) => void;
  orientacionNorteGrados: number;
  bloquearDibujoPlano: boolean;
  paletaPinturas: MuestraPintura[];
  onPintarTodasParedesPlanta: (colorHex: string) => void;
  mostrarMuebles: boolean;
  elementoSeleccionado: ElementoSeleccionado | null;
  onSeleccionarElemento: (sel: ElementoSeleccionado | null) => void;
  onInicioInteraccion?: () => void;
  onFinInteraccion?: () => void;
}

interface MetaCompartidaAlzado {
  esCompartida: true;
  habitacionOrigenId: string;
  huecoOrigenId: string;
  paredOrigen: IdPared;
}

interface DragAlzadoState {
  tipo: TipoElementoSeleccionado;
  id: string;
  pointerId: number;
  grabOffsetX: number;
  grabOffsetY: number;
  anchoCm: number;
  altoCm: number;
  metaCompartida?: MetaCompartidaAlzado;
}

interface ResizeAlzadoState {
  tipo: TipoElementoSeleccionado;
  id: string;
  esquina: EsquinaResize;
  pointerId: number;
  rectInicial: RectAlzado;
  minW: number;
  minH: number;
  fijarSuelo: boolean;
  metaCompartida?: MetaCompartidaAlzado;
}

interface TooltipAlzado {
  left: number;
  top: number;
  modo: 'mover' | 'redimensionar';
  anchoCm: number;
  altoCm: number;
  izqCm: number;
  derCm: number;
  alturaSueloCm?: number;
}

function resumenAperturaTexto(cfg: {
  tipoApertura: TipoAperturaVentana;
  sentidoApertura: SentidoApertura;
  ladoBisagra: LadoBisagra;
  deslizamientoCorredera: DeslizamientoCorredera;
}): string {
  if (cfg.tipoApertura === 'fija') return 'Fija';
  if (cfg.tipoApertura === 'corredera') {
    const dir =
      cfg.deslizamientoCorredera === 'doble'
        ? '2 hojas'
        : cfg.deslizamientoCorredera === 'izquierda'
          ? '← izq.'
          : 'der. →';
    return `Corredera (${dir})`;
  }
  const sent = cfg.sentidoApertura === 'interior' ? 'int.' : 'ext.';
  if (cfg.tipoApertura === 'doble_hoja') return `Doble hoja (${sent})`;
  return `1 hoja (${sent}, bis. ${cfg.ladoBisagra === 'izquierda' ? 'izq.' : 'der.'})`;
}

function renderSimboloAperturaAlzado(
  x: number,
  yTop: number,
  w: number,
  h: number,
  cfg: {
    tipoApertura: TipoAperturaVentana;
    sentidoApertura: SentidoApertura;
    ladoBisagra: LadoBisagra;
    deslizamientoCorredera: DeslizamientoCorredera;
  },
  esVentana: boolean,
) {
  const stroke = esVentana ? '#0284c7' : '#64748b';
  const yMid = yTop + h / 2;
  const yBot = yTop + h;
  const dash = cfg.sentidoApertura === 'exterior' ? '2 3' : '5 4';

  if (cfg.tipoApertura === 'fija') {
    return (
      <g pointerEvents="none" opacity={0.45}>
        <line x1={x + 10} y1={yTop + 24} x2={x + 24} y2={yTop + 10} stroke={stroke} strokeWidth={1.5} />
        <line x1={x + 12} y1={yTop + 34} x2={x + 34} y2={yTop + 12} stroke={stroke} strokeWidth={1.2} />
      </g>
    );
  }

  if (cfg.tipoApertura === 'hoja') {
    const bx = cfg.ladoBisagra === 'izquierda' ? x : x + w;
    const ox = cfg.ladoBisagra === 'izquierda' ? x + w : x;
    const manillaX = cfg.ladoBisagra === 'izquierda' ? x + w - 10 : x + 10;
    return (
      <g pointerEvents="none">
        <polyline
          points={`${ox},${yTop} ${bx},${yMid} ${ox},${yBot}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.4}
          strokeDasharray={dash}
          opacity={0.65}
        />
        <circle cx={manillaX} cy={esVentana ? yMid : yBot - 100} r={3.2} fill={stroke} />
      </g>
    );
  }

  if (cfg.tipoApertura === 'doble_hoja') {
    const mx = x + w / 2;
    return (
      <g pointerEvents="none">
        <line x1={mx} y1={yTop} x2={mx} y2={yBot} stroke={stroke} strokeWidth={1.6} />
        <polyline
          points={`${mx},${yTop} ${x},${yMid} ${mx},${yBot}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.3}
          strokeDasharray={dash}
          opacity={0.6}
        />
        <polyline
          points={`${mx},${yTop} ${x + w},${yMid} ${mx},${yBot}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.3}
          strokeDasharray={dash}
          opacity={0.6}
        />
        <circle cx={mx - 8} cy={esVentana ? yMid : yBot - 100} r={2.8} fill={stroke} />
        <circle cx={mx + 8} cy={esVentana ? yMid : yBot - 100} r={2.8} fill={stroke} />
      </g>
    );
  }

  const mx = x + w / 2;
  const arrowY = yTop + Math.min(26, h * 0.24);
  const arrowLen = Math.min(26, w * 0.2);
  return (
    <g pointerEvents="none">
      <line x1={mx} y1={yTop} x2={mx} y2={yBot} stroke={stroke} strokeWidth={1.8} opacity={0.75} />
      {(cfg.deslizamientoCorredera === 'izquierda' || cfg.deslizamientoCorredera === 'doble') && (
        <g stroke={stroke} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1={mx + arrowLen} y1={arrowY} x2={mx + 6} y2={arrowY} />
          <polyline
            points={`${mx + 12},${arrowY - 4.5} ${mx + 6},${arrowY} ${mx + 12},${arrowY + 4.5}`}
          />
        </g>
      )}
      {(cfg.deslizamientoCorredera === 'derecha' || cfg.deslizamientoCorredera === 'doble') && (
        <g stroke={stroke} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1={mx - arrowLen} y1={arrowY} x2={mx - 6} y2={arrowY} />
          <polyline
            points={`${mx - 12},${arrowY - 4.5} ${mx - 6},${arrowY} ${mx - 12},${arrowY + 4.5}`}
          />
        </g>
      )}
    </g>
  );
}

function colorInstalacion(tipo: InstalacionElectrica['tipo']): string {
  switch (tipo) {
    case 'enchufe':
      return '#ea580c';
    case 'interruptor':
      return '#0284c7';
    case 'punto_luz':
      return '#ca8a04';
    case 'toma_tv':
      return '#7c3aed';
    case 'toma_red':
      return '#059669';
    case 'termostato':
      return '#dc2626';
    default:
      return '#475569';
  }
}

function renderIconoInstalacion(
  inst: InstalacionElectrica,
  cx: number,
  cy: number,
  color: string,
) {
  switch (inst.tipo) {
    case 'enchufe':
      return (
        <g pointerEvents="none">
          <circle cx={cx} cy={cy} r={6.5} fill="#ffffff" stroke={color} strokeWidth={2} />
          <circle cx={cx - 2.4} cy={cy} r={1.4} fill={color} />
          <circle cx={cx + 2.4} cy={cy} r={1.4} fill={color} />
        </g>
      );
    case 'interruptor':
      return (
        <g pointerEvents="none">
          <rect
            x={cx - 6.5}
            y={cy - 6.5}
            width={13}
            height={13}
            rx={2.5}
            fill="#ffffff"
            stroke={color}
            strokeWidth={2}
          />
          <line x1={cx - 2.5} y1={cy + 2.5} x2={cx + 2.5} y2={cy - 2.5} stroke={color} strokeWidth={2} />
        </g>
      );
    case 'punto_luz':
      return (
        <g pointerEvents="none">
          <circle cx={cx} cy={cy} r={6.5} fill="#fef9c3" stroke={color} strokeWidth={2} />
          <line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} stroke={color} strokeWidth={1.8} />
          <line x1={cx + 4} y1={cy - 4} x2={cx - 4} y2={cy + 4} stroke={color} strokeWidth={1.8} />
        </g>
      );
    case 'toma_tv':
      return (
        <g pointerEvents="none">
          <rect
            x={cx - 8}
            y={cy - 6}
            width={16}
            height={12}
            rx={2}
            fill="#ffffff"
            stroke={color}
            strokeWidth={1.8}
          />
          <text
            x={cx}
            y={cy + 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={7}
            fontWeight={800}
            fill={color}
          >
            TV
          </text>
        </g>
      );
    case 'toma_red':
      return (
        <g pointerEvents="none">
          <rect
            x={cx - 8.5}
            y={cy - 6}
            width={17}
            height={12}
            rx={2}
            fill="#ffffff"
            stroke={color}
            strokeWidth={1.8}
          />
          <text
            x={cx}
            y={cy + 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={6.5}
            fontWeight={800}
            fill={color}
          >
            LAN
          </text>
        </g>
      );
    case 'termostato':
      return (
        <g pointerEvents="none">
          <circle cx={cx} cy={cy} r={7.5} fill="#ffffff" stroke={color} strokeWidth={2} />
          <text
            x={cx}
            y={cy + 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={7}
            fontWeight={800}
            fill={color}
          >
            °C
          </text>
        </g>
      );
    default:
      return (
        <polygon
          points={`${cx},${cy - 7} ${cx + 7},${cy} ${cx},${cy + 7} ${cx - 7},${cy}`}
          fill="#ffffff"
          stroke={color}
          strokeWidth={2}
          pointerEvents="none"
        />
      );
  }
}

function renderElementoVisualAlzado(
  el: ElementoArquitectonico,
  maxH: number,
  seleccionado: boolean,
  arrastrando: boolean,
) {
  const x = el.posicionParedCm;
  const yTop = maxH - (el.alturaSueloCm + el.altoCm);
  const w = el.anchoCm;
  const h = el.altoCm;
  const strokeColor = arrastrando ? '#0284c7' : seleccionado ? '#0284c7' : '#57534e';

  if (el.tipo === 'armario_empotrado') {
    const puertas = Math.max(2, Math.round(w / 55));
    const pw = w / puertas;
    const divisiones = [];
    for (let i = 1; i < puertas; i++) {
      divisiones.push(
        <line
          key={`d-${i}`}
          x1={x + i * pw}
          y1={yTop}
          x2={x + i * pw}
          y2={yTop + h}
          stroke="#78716c"
          strokeWidth={1.6}
          pointerEvents="none"
        />,
      );
    }
    return (
      <>
        <rect
          x={x}
          y={yTop}
          width={w}
          height={h}
          fill={seleccionado ? '#f5f5f4' : '#e7e5e4'}
          stroke={strokeColor}
          strokeWidth={seleccionado ? 3 : 2.2}
        />
        {divisiones}
        <text
          x={x + w / 2}
          y={yTop + h / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={12}
          fontWeight={700}
          fill="#44403c"
          pointerEvents="none"
        >
          {el.nombre}
        </text>
        <text
          x={x + w / 2}
          y={yTop + h / 2 + 16}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={10.5}
          fill="#57534e"
          pointerEvents="none"
        >
          {el.anchoCm} × {el.altoCm} cm
        </text>
      </>
    );
  }

  if (el.tipo === 'radiador') {
    const aletas = Math.max(4, Math.round(w / 10));
    const step = w / aletas;
    const ribs = [];
    for (let i = 1; i < aletas; i++) {
      ribs.push(
        <line
          key={`r-${i}`}
          x1={x + i * step}
          y1={yTop + 3}
          x2={x + i * step}
          y2={yTop + h - 3}
          stroke="#94a3b8"
          strokeWidth={1.4}
          pointerEvents="none"
        />,
      );
    }
    return (
      <>
        <rect
          x={x}
          y={yTop}
          width={w}
          height={h}
          rx={4}
          fill="#f8fafc"
          stroke={seleccionado ? '#0284c7' : '#475569'}
          strokeWidth={seleccionado ? 3 : 2}
        />
        {ribs}
        <text
          x={x + w / 2}
          y={yTop - 7}
          textAnchor="middle"
          fontSize={10}
          fontWeight={600}
          fill="#334155"
          pointerEvents="none"
        >
          {el.nombre} ({w}×{h})
        </text>
      </>
    );
  }

  return (
    <>
      <rect
        x={x}
        y={yTop}
        width={w}
        height={h}
        rx={3}
        fill="#e0f2fe"
        stroke={seleccionado ? '#0284c7' : '#0369a1'}
        strokeWidth={seleccionado ? 3 : 2}
      />
      <text
        x={x + w / 2}
        y={yTop + h / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={11}
        fontWeight={700}
        fill="#0c4a6e"
        pointerEvents="none"
      >
        {el.nombre}
      </text>
    </>
  );
}

export const AlzadoParedView: React.FC<AlzadoParedViewProps> = ({
  planta,
  habitacion,
  paredActiva,
  onCambiarPared,
  onSeleccionarHabitacion,
  onActualizarHabitacion,
  orientacionNorteGrados,
  bloquearDibujoPlano,
  paletaPinturas,
  onPintarTodasParedesPlanta,
  mostrarMuebles,
  elementoSeleccionado,
  onSeleccionarElemento,
  onInicioInteraccion,
  onFinInteraccion,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragAlzadoState | null>(null);
  const resizeRef = useRef<ResizeAlzadoState | null>(null);
  const [activoId, setActivoId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipAlzado | null>(null);
  const [mostrarSiluetasMuebles, setMostrarSiluetasMuebles] = useState(true);

  const actualizarTooltipAlzado = useCallback(
    (
      svgX: number,
      svgY: number,
      datosTip: Omit<TooltipAlzado, 'left' | 'top'>,
    ) => {
      if (!svgRef.current || !containerRef.current) return;
      const screen = svgCmAPantallaContenedor(svgRef.current, containerRef.current, svgX, svgY);
      if (!screen) return;
      const cw = containerRef.current.clientWidth;
      const left = Math.max(120, Math.min(cw - 120, screen.left));
      const top = Math.max(46, screen.top - 56);
      setTooltip({ left, top, ...datosTip });
    },
    [],
  );

  const datos = useMemo(() => {
    if (!habitacion) return null;
    const geomHab = getGeometriaRealHabitacion(habitacion);
    const segActivo = obtenerSegmentoParedPorId(habitacion, paredActiva);
    const wallLen = segActivo.longitudCm;
    const geom = obtenerSegmentosParedInterior(habitacion, segActivo.id, planta.habitaciones);
    const perfil = obtenerPerfilTechoParedInterior(habitacion, segActivo.id);
    const maxH = Math.max(habitacion.alturaTechoCm, ...perfil.map((t) => t.alturaCm), 260);
    const paredesCompartidas = detectarParedesCompartidas(planta.habitaciones, bloquearDibujoPlano);
    const compartidasSeg = obtenerParedesCompartidasDePared(
      habitacion.id,
      segActivo.id,
      paredesCompartidas,
    );
    const huecosEfectivos = obtenerHuecosEfectivosHabitacion(
      habitacion,
      planta.habitaciones,
      paredesCompartidas,
      bloquearDibujoPlano,
    );
    const puertas = huecosEfectivos.puertas.filter((p) => p.pared === segActivo.id);
    const ventanas = huecosEfectivos.ventanas.filter((v) => v.pared === segActivo.id);
    const instalaciones = habitacion.instalaciones.filter((i) => i.pared === segActivo.id);
    const instalacionesTecho = habitacion.instalaciones.filter((i) => i.pared === 'techo');
    const elementos = habitacion.elementosArquitectonicos.filter(
      (e) => e.anclaje === 'pared' && e.pared === segActivo.id,
    );
    return {
      geomHab,
      segActivo,
      wallLen,
      geom,
      perfil,
      maxH,
      paredesCompartidas,
      compartidasSeg,
      puertas,
      ventanas,
      instalaciones,
      instalacionesTecho,
      elementos,
    };
  }, [habitacion, paredActiva, planta.habitaciones, bloquearDibujoPlano]);

  if (!habitacion || !datos) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center text-slate-500">
        <p className="text-base font-medium text-slate-700">Selecciona una habitación</p>
        <p className="mt-1 text-sm">
          Elige una estancia para ver el alzado frontal de sus paredes.
        </p>
      </div>
    );
  }

  const {
    geomHab,
    segActivo,
    wallLen,
    geom,
    perfil,
    maxH,
    paredesCompartidas,
    compartidasSeg,
    puertas,
    ventanas,
    instalaciones,
    instalacionesTecho,
    elementos,
  } = datos;
  const pared = obtenerParedSegura(habitacion, segActivo.id);

  const esSeleccionado = (tipo: TipoElementoSeleccionado, id: string) =>
    elementoSeleccionado?.habitacionId === habitacion.id &&
    elementoSeleccionado.tipo === tipo &&
    elementoSeleccionado.id === id;

  const actualizarHuecoOrigenAlzado = (
    tipo: 'puerta' | 'ventana',
    meta: MetaCompartidaAlzado,
    parcial: {
      posicionVecinaCm: number;
      anchoCm: number;
      altoCm: number;
      alturaSueloCm?: number;
    },
  ) => {
    const habOrigen = planta.habitaciones.find((h) => h.id === meta.habitacionOrigenId);
    if (!habOrigen) return;
    const match = obtenerParedesCompartidasDePared(
      habOrigen.id,
      meta.paredOrigen,
      paredesCompartidas,
    ).find((m) => m.vecinaId === habitacion.id && m.paredVecina === segActivo.id);
    if (!match) return;

    const nuevaPosOrigen = convertirPosicionVecinaAOrigen(
      habOrigen,
      meta.paredOrigen,
      habitacion,
      segActivo.id,
      parcial.posicionVecinaCm,
      parcial.anchoCm,
      match,
      bloquearDibujoPlano,
    );

    if (tipo === 'puerta') {
      const actual = habOrigen.puertas.find((p) => p.id === meta.huecoOrigenId);
      if (
        actual &&
        (actual.posicionCm !== nuevaPosOrigen ||
          actual.anchoCm !== parcial.anchoCm ||
          actual.altoCm !== parcial.altoCm)
      ) {
        onActualizarHabitacion({
          ...habOrigen,
          puertas: habOrigen.puertas.map((p) =>
            p.id === meta.huecoOrigenId
              ? {
                  ...p,
                  posicionCm: nuevaPosOrigen,
                  anchoCm: parcial.anchoCm,
                  altoCm: parcial.altoCm,
                }
              : p,
          ),
        });
      }
      return;
    }

    const actual = habOrigen.ventanas.find((v) => v.id === meta.huecoOrigenId);
    const nuevaAltSuelo = parcial.alturaSueloCm ?? actual?.alturaSueloCm ?? 100;
    if (
      actual &&
      (actual.posicionCm !== nuevaPosOrigen ||
        actual.anchoCm !== parcial.anchoCm ||
        actual.altoCm !== parcial.altoCm ||
        actual.alturaSueloCm !== nuevaAltSuelo)
    ) {
      onActualizarHabitacion({
        ...habOrigen,
        ventanas: habOrigen.ventanas.map((v) =>
          v.id === meta.huecoOrigenId
            ? {
                ...v,
                posicionCm: nuevaPosOrigen,
                anchoCm: parcial.anchoCm,
                altoCm: parcial.altoCm,
                alturaSueloCm: nuevaAltSuelo,
              }
            : v,
        ),
      });
    }
  };

  // --- MOVER CUERPO DEL ELEMENTO ---
  const iniciarMovimiento = (
    e: React.PointerEvent<SVGGElement>,
    tipo: TipoElementoSeleccionado,
    id: string,
    rect: RectAlzado,
    metaCompartida?: MetaCompartidaAlzado,
  ) => {
    if (!svgRef.current) return;
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    onSeleccionarElemento({ habitacionId: habitacion.id, tipo, id });
    onInicioInteraccion?.();

    const yTop = maxH - (rect.alturaSueloCm + rect.altoCm);
    dragRef.current = {
      tipo,
      id,
      pointerId: e.pointerId,
      grabOffsetX: pt.x - rect.posicionCm,
      grabOffsetY: pt.y - yTop,
      anchoCm: rect.anchoCm,
      altoCm: rect.altoCm,
      metaCompartida,
    };
    setActivoId(id);

    const der = Math.max(0, Math.round(wallLen - rect.posicionCm - rect.anchoCm));
    actualizarTooltipAlzado(rect.posicionCm + rect.anchoCm / 2, yTop, {
      modo: 'mover',
      anchoCm: Math.round(rect.anchoCm),
      altoCm: Math.round(rect.altoCm),
      izqCm: Math.round(rect.posicionCm),
      derCm: der,
      alturaSueloCm: tipo === 'puerta' ? undefined : Math.round(rect.alturaSueloCm),
    });
  };

  const handleMoverPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !svgRef.current) return;
    e.stopPropagation();
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const maxPos = Math.max(0, wallLen - drag.anchoCm);
    const nuevaPos = Math.max(0, Math.min(Math.round(maxPos), Math.round(pt.x - drag.grabOffsetX)));
    const nuevaDer = Math.max(0, Math.round(wallLen - nuevaPos - drag.anchoCm));

    if (drag.tipo === 'puerta') {
      if (drag.metaCompartida) {
        actualizarHuecoOrigenAlzado('puerta', drag.metaCompartida, {
          posicionVecinaCm: nuevaPos,
          anchoCm: drag.anchoCm,
          altoCm: drag.altoCm,
        });
      } else {
        const actual = habitacion.puertas.find((p) => p.id === drag.id);
        if (actual && actual.posicionCm !== nuevaPos) {
          onActualizarHabitacion({
            ...habitacion,
            puertas: habitacion.puertas.map((p) =>
              p.id === drag.id ? { ...p, posicionCm: nuevaPos } : p,
            ),
          });
        }
      }
      actualizarTooltipAlzado(nuevaPos + drag.anchoCm / 2, maxH - drag.altoCm, {
        modo: 'mover',
        anchoCm: Math.round(drag.anchoCm),
        altoCm: Math.round(drag.altoCm),
        izqCm: nuevaPos,
        derCm: nuevaDer,
      });
      return;
    }

    const nuevoYTop = pt.y - drag.grabOffsetY;
    const rawAlturaSuelo = maxH - nuevoYTop - drag.altoCm;
    const maxAlturaSuelo = Math.max(0, habitacion.alturaTechoCm - drag.altoCm);
    const nuevaAlturaSuelo = Math.max(
      0,
      Math.min(Math.round(maxAlturaSuelo), Math.round(rawAlturaSuelo)),
    );

    if (drag.tipo === 'ventana') {
      if (drag.metaCompartida) {
        actualizarHuecoOrigenAlzado('ventana', drag.metaCompartida, {
          posicionVecinaCm: nuevaPos,
          anchoCm: drag.anchoCm,
          altoCm: drag.altoCm,
          alturaSueloCm: nuevaAlturaSuelo,
        });
      } else {
        const actual = habitacion.ventanas.find((v) => v.id === drag.id);
        if (
          actual &&
          (actual.posicionCm !== nuevaPos || actual.alturaSueloCm !== nuevaAlturaSuelo)
        ) {
          onActualizarHabitacion({
            ...habitacion,
            ventanas: habitacion.ventanas.map((v) =>
              v.id === drag.id
                ? { ...v, posicionCm: nuevaPos, alturaSueloCm: nuevaAlturaSuelo }
                : v,
            ),
          });
        }
      }
    } else if (drag.tipo === 'instalacion') {
      const actual = habitacion.instalaciones.find((i) => i.id === drag.id);
      if (
        actual &&
        (actual.posicionCm !== nuevaPos || actual.alturaSueloCm !== nuevaAlturaSuelo)
      ) {
        onActualizarHabitacion({
          ...habitacion,
          instalaciones: habitacion.instalaciones.map((i) =>
            i.id === drag.id
              ? { ...i, posicionCm: nuevaPos, alturaSueloCm: nuevaAlturaSuelo }
              : i,
          ),
        });
      }
    } else if (drag.tipo === 'elemento') {
      const actual = habitacion.elementosArquitectonicos.find((el) => el.id === drag.id);
      if (
        actual &&
        (actual.posicionParedCm !== nuevaPos || actual.alturaSueloCm !== nuevaAlturaSuelo)
      ) {
        const coords = calcularCoordsElementoEnSegmento(
          habitacion,
          segActivo.id,
          nuevaPos,
          actual.anchoCm,
          actual.fondoCm,
        );
        onActualizarHabitacion({
          ...habitacion,
          elementosArquitectonicos: habitacion.elementosArquitectonicos.map((el) =>
            el.id === drag.id
              ? {
                  ...el,
                  posicionParedCm: nuevaPos,
                  alturaSueloCm: nuevaAlturaSuelo,
                  ...coords,
                }
              : el,
          ),
        });
      }
    }

    actualizarTooltipAlzado(
      nuevaPos + drag.anchoCm / 2,
      maxH - (nuevaAlturaSuelo + drag.altoCm),
      {
        modo: 'mover',
        anchoCm: Math.round(drag.anchoCm),
        altoCm: Math.round(drag.altoCm),
        izqCm: nuevaPos,
        derCm: nuevaDer,
        alturaSueloCm: nuevaAlturaSuelo,
      },
    );
  };

  const handleMoverPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setActivoId(null);
    setTooltip(null);
    onFinInteraccion?.();
  };

  // --- REDIMENSIONAR DESDE TIRADORES DE ESQUINA (PRIORIDAD MÁXIMA) ---
  const iniciarResize = (
    e: React.PointerEvent<SVGGElement>,
    tipo: TipoElementoSeleccionado,
    id: string,
    esquina: EsquinaResize,
    rectInicial: RectAlzado,
    minW: number,
    minH: number,
    fijarSuelo: boolean,
    metaCompartida?: MetaCompartidaAlzado,
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onInicioInteraccion?.();

    resizeRef.current = {
      tipo,
      id,
      esquina,
      pointerId: e.pointerId,
      rectInicial,
      minW,
      minH,
      fijarSuelo,
      metaCompartida,
    };
    setActivoId(id);

    const yTop = maxH - (rectInicial.alturaSueloCm + rectInicial.altoCm);
    actualizarTooltipAlzado(rectInicial.posicionCm + rectInicial.anchoCm / 2, yTop, {
      modo: 'redimensionar',
      anchoCm: Math.round(rectInicial.anchoCm),
      altoCm: Math.round(rectInicial.altoCm),
      izqCm: Math.round(rectInicial.posicionCm),
      derCm: Math.max(0, Math.round(wallLen - rectInicial.posicionCm - rectInicial.anchoCm)),
      alturaSueloCm: fijarSuelo ? undefined : Math.round(rectInicial.alturaSueloCm),
    });
  };

  const handleResizePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const rs = resizeRef.current;
    if (!rs || rs.pointerId !== e.pointerId || !svgRef.current) return;
    e.stopPropagation();
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const res = redimensionarRectEnAlzado(
      rs.rectInicial,
      rs.esquina,
      pt.x,
      pt.y,
      maxH,
      wallLen,
      habitacion.alturaTechoCm,
      rs.minW,
      rs.minH,
      rs.fijarSuelo,
    );

    if (rs.tipo === 'puerta') {
      if (rs.metaCompartida) {
        actualizarHuecoOrigenAlzado('puerta', rs.metaCompartida, {
          posicionVecinaCm: res.posicionCm,
          anchoCm: res.anchoCm,
          altoCm: res.altoCm,
        });
      } else {
        onActualizarHabitacion({
          ...habitacion,
          puertas: habitacion.puertas.map((p) =>
            p.id === rs.id
              ? { ...p, posicionCm: res.posicionCm, anchoCm: res.anchoCm, altoCm: res.altoCm }
              : p,
          ),
        });
      }
    } else if (rs.tipo === 'ventana') {
      if (rs.metaCompartida) {
        actualizarHuecoOrigenAlzado('ventana', rs.metaCompartida, {
          posicionVecinaCm: res.posicionCm,
          anchoCm: res.anchoCm,
          altoCm: res.altoCm,
          alturaSueloCm: res.alturaSueloCm,
        });
      } else {
        onActualizarHabitacion({
          ...habitacion,
          ventanas: habitacion.ventanas.map((v) =>
            v.id === rs.id
              ? {
                  ...v,
                  posicionCm: res.posicionCm,
                  alturaSueloCm: res.alturaSueloCm,
                  anchoCm: res.anchoCm,
                  altoCm: res.altoCm,
                }
              : v,
          ),
        });
      }
    } else if (rs.tipo === 'instalacion') {
      onActualizarHabitacion({
        ...habitacion,
        instalaciones: habitacion.instalaciones.map((i) =>
          i.id === rs.id
            ? {
                ...i,
                posicionCm: res.posicionCm,
                alturaSueloCm: res.alturaSueloCm,
                anchoCm: res.anchoCm,
                altoCm: res.altoCm,
              }
            : i,
        ),
      });
    } else if (rs.tipo === 'elemento') {
      const actual = habitacion.elementosArquitectonicos.find((el) => el.id === rs.id);
      if (actual) {
        const coords = calcularCoordsElementoEnSegmento(
          habitacion,
          segActivo.id,
          res.posicionCm,
          res.anchoCm,
          actual.fondoCm,
        );
        onActualizarHabitacion({
          ...habitacion,
          elementosArquitectonicos: habitacion.elementosArquitectonicos.map((el) =>
            el.id === rs.id
              ? {
                  ...el,
                  posicionParedCm: res.posicionCm,
                  alturaSueloCm: res.alturaSueloCm,
                  anchoCm: res.anchoCm,
                  altoCm: res.altoCm,
                  ...coords,
                }
              : el,
          ),
        });
      }
    }

    const yTop = maxH - (res.alturaSueloCm + res.altoCm);
    actualizarTooltipAlzado(res.posicionCm + res.anchoCm / 2, yTop, {
      modo: 'redimensionar',
      anchoCm: res.anchoCm,
      altoCm: res.altoCm,
      izqCm: res.posicionCm,
      derCm: Math.max(0, Math.round(wallLen - res.posicionCm - res.anchoCm)),
      alturaSueloCm: rs.fijarSuelo ? undefined : res.alturaSueloCm,
    });
  };

  const handleResizePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const rs = resizeRef.current;
    if (!rs || rs.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resizeRef.current = null;
    setActivoId(null);
    setTooltip(null);
    onFinInteraccion?.();
  };

  // Construcción del polígono de pared respetando el perfil escalonado del techo
  const polyPoints: string[] = [`0,${maxH}`];
  for (const tramo of perfil) {
    const yTecho = maxH - tramo.alturaCm;
    polyPoints.push(`${tramo.inicioCm},${yTecho}`);
    polyPoints.push(`${tramo.finCm},${yTecho}`);
  }
  polyPoints.push(`${wallLen},${maxH}`);

  const padLeft = 80;
  const padRight = 70;
  const padTop = 65;
  const padBottom = 75;
  const vbX = -padLeft;
  const vbY = -padTop;
  const vbW = Math.max(200, wallLen) + padLeft + padRight;
  const vbH = maxH + padTop + padBottom;

  // Tamaño de tirador adaptado al viewBox (área táctil >= 28px en iPad)
  const handleR = Math.max(4.5, Math.min(7, vbW * 0.011));
  const hitR = Math.max(15, vbW * 0.032);

  // Determinar tiradores del elemento actualmente seleccionado en esta pared
  const tiradoresActivos = (() => {
    if (!elementoSeleccionado || elementoSeleccionado.habitacionId !== habitacion.id) return null;
    if (elementoSeleccionado.tipo === 'puerta') {
      const p = puertas.find((item) => item.id === elementoSeleccionado.id);
      if (!p) return null;
      const metaCompartida: MetaCompartidaAlzado | undefined = p.esCompartida
        ? {
            esCompartida: true,
            habitacionOrigenId: p.habitacionOrigenId,
            huecoOrigenId: p.huecoOrigenId,
            paredOrigen: p.paredOrigen,
          }
        : undefined;
      return {
        tipo: 'puerta' as const,
        id: p.id,
        rect: { posicionCm: p.posicionCm, alturaSueloCm: 0, anchoCm: p.anchoCm, altoCm: p.altoCm },
        esquinas: ['NO', 'NE'] as EsquinaResize[],
        minW: 40,
        minH: 100,
        fijarSuelo: true,
        metaCompartida,
      };
    }
    if (elementoSeleccionado.tipo === 'ventana') {
      const v = ventanas.find((item) => item.id === elementoSeleccionado.id);
      if (!v) return null;
      const metaCompartida: MetaCompartidaAlzado | undefined = v.esCompartida
        ? {
            esCompartida: true,
            habitacionOrigenId: v.habitacionOrigenId,
            huecoOrigenId: v.huecoOrigenId,
            paredOrigen: v.paredOrigen,
          }
        : undefined;
      return {
        tipo: 'ventana' as const,
        id: v.id,
        rect: {
          posicionCm: v.posicionCm,
          alturaSueloCm: v.alturaSueloCm,
          anchoCm: v.anchoCm,
          altoCm: v.altoCm,
        },
        esquinas: ['NO', 'NE', 'SO', 'SE'] as EsquinaResize[],
        minW: 30,
        minH: 30,
        fijarSuelo: false,
        metaCompartida,
      };
    }
    if (elementoSeleccionado.tipo === 'elemento') {
      const el = elementos.find((item) => item.id === elementoSeleccionado.id);
      if (!el) return null;
      return {
        tipo: 'elemento' as const,
        id: el.id,
        rect: {
          posicionCm: el.posicionParedCm,
          alturaSueloCm: el.alturaSueloCm,
          anchoCm: el.anchoCm,
          altoCm: el.altoCm,
        },
        esquinas: ['NO', 'NE', 'SO', 'SE'] as EsquinaResize[],
        minW: 10,
        minH: 10,
        fijarSuelo: false,
        metaCompartida: undefined,
      };
    }
    if (elementoSeleccionado.tipo === 'instalacion') {
      const inst = instalaciones.find((item) => item.id === elementoSeleccionado.id);
      if (!inst) return null;
      const tam = resolverTamanoInstalacion(inst);
      return {
        tipo: 'instalacion' as const,
        id: inst.id,
        rect: {
          posicionCm: inst.posicionCm,
          alturaSueloCm: inst.alturaSueloCm,
          anchoCm: tam.anchoCm,
          altoCm: tam.altoCm,
        },
        esquinas: ['NO', 'NE', 'SO', 'SE'] as EsquinaResize[],
        minW: 5,
        minH: 5,
        fijarSuelo: false,
        metaCompartida: undefined,
      };
    }
    return null;
  })();

  return (
    <div className="flex h-full flex-col bg-slate-100">
      {/* Barra de selección de habitación y pared */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <label
            htmlFor="alzado-hab-select"
            className="text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Estancia
          </label>
          <select
            id="alzado-hab-select"
            value={habitacion.id}
            onChange={(e) => onSeleccionarHabitacion(e.target.value)}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
          >
            {planta.habitaciones.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {geomHab.segmentosPared.map((seg) => {
            const p = obtenerParedSegura(habitacion, seg.id);
            const active = seg.id === segActivo.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => onCambiarPared(seg.id)}
                className={`min-h-[40px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {etiquetaSegmentoConPosicion(seg, orientacionNorteGrados)}
                <span className={`ml-1 text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  ({seg.longitudCm})
                </span>
                {p.tipo !== 'tabique' && (
                  <span
                    className={`ml-1.5 rounded px-1 py-0.5 text-[10px] font-bold uppercase ${
                      active ? 'bg-sky-500/30 text-sky-100' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {p.tipo === 'abierta' ? 'Ab.' : 'Parc.'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resumen técnico de la pared */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 bg-slate-50 px-4 py-1.5 text-xs text-slate-600">
        <span className="font-bold text-slate-900">
          {etiquetaSegmentoCompleta(segActivo, orientacionNorteGrados)}
        </span>
        <span>
          Longitud: <strong className="text-slate-900">{wallLen} cm</strong>
        </span>
        <span>
          Techo principal: <strong className="text-slate-900">{habitacion.alturaTechoCm} cm</strong>
        </span>
        <span>
          Tipo:{' '}
          <strong className="text-slate-900">
            {pared.tipo === 'tabique'
              ? 'Tabique completo'
              : pared.tipo === 'abierta'
                ? 'Paso abierto (sin tabique)'
                : `Parcial (${pared.tramoAbiertoCm ?? 0} cm abiertos)`}
          </strong>
        </span>
        <span className="inline-flex items-center gap-1">
          Color:
          <span
            className="inline-block h-3.5 w-3.5 rounded border border-slate-300"
            style={{ backgroundColor: pared.colorHex }}
          />
          <span className="font-mono">{pared.colorHex}</span>
        </span>
        {compartidasSeg.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
            Compartida con {Array.from(new Set(compartidasSeg.map((c) => c.vecinaNombre))).join(', ')}
          </span>
        )}
        <span className="hidden md:inline text-slate-400">
          · Toca un elemento para mostrar tiradores de esquina
        </span>
        {mostrarMuebles && (
          <button
            type="button"
            onClick={() => setMostrarSiluetasMuebles((v) => !v)}
            className={`ml-auto inline-flex min-h-[28px] items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
              mostrarSiluetasMuebles
                ? 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
            }`}
            title="Mostrar u ocultar siluetas de muebles a ≤ 20 cm de esta pared"
          >
            <Armchair className="h-3.5 w-3.5" />
            <span>Siluetas muebles</span>
          </button>
        )}
      </div>

      {/* Barra de pintura rápida para la pared activa y el techo */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <Paintbrush className="h-3.5 w-3.5 text-sky-600" />
            Pintar pared:
          </span>
          {paletaPinturas.map((m) => {
            const hex = normalizarHexColor(m.colorHex);
            const activo = normalizarHexColor(pared.colorHex) === hex;
            return (
              <button
                key={`alz-sw-${m.id}`}
                type="button"
                onClick={() =>
                  onActualizarHabitacion({
                    ...habitacion,
                    paredes: {
                      ...habitacion.paredes,
                      [segActivo.id]: { ...pared, colorHex: hex },
                    },
                  })
                }
                title={`${m.nombre}${m.codigo ? ` (${m.codigo})` : ''} · ${hex}`}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold transition ${
                  activo
                    ? 'border-sky-500 bg-sky-50 text-sky-900 ring-2 ring-sky-400/50'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="h-4 w-4 rounded-full border border-slate-300"
                  style={{ backgroundColor: hex }}
                />
                <span className="hidden sm:inline">{m.nombre}</span>
              </button>
            );
          })}
          <label
            title="Selector de color libre"
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            <input
              type="color"
              value={normalizarHexColor(pared.colorHex, '#F5F5F0')}
              onChange={(e) => {
                const hex = normalizarHexColor(e.target.value);
                onActualizarHabitacion({
                  ...habitacion,
                  paredes: {
                    ...habitacion.paredes,
                    [segActivo.id]: { ...pared, colorHex: hex },
                  },
                });
              }}
              className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
            />
            <span>Libre</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const hex = normalizarHexColor(pared.colorHex, '#F5F5F0');
              const nuevasParedes = { ...habitacion.paredes };
              for (const s of geomHab.segmentosPared) {
                nuevasParedes[s.id] = { ...obtenerParedSegura(habitacion, s.id), colorHex: hex };
              }
              onActualizarHabitacion({ ...habitacion, paredes: nuevasParedes });
            }}
            className="min-h-[34px] rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
          >
            Aplicar a todas las paredes de esta habitación
          </button>
          {!habitacion.esExterior && (
            <button
              type="button"
              onClick={() => {
                const hex = normalizarHexColor(pared.colorHex, '#F8F8F6');
                onActualizarHabitacion({
                  ...habitacion,
                  techoColorHex: hex,
                  colorTechoHex: hex,
                });
              }}
              className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
            >
              Pintar techo de esta habitación
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const hex = normalizarHexColor(pared.colorHex, '#F5F5F0');
              if (
                window.confirm(
                  `¿Aplicar el color ${hex} a todas las paredes de ${planta.nombre}? (Podrás revertirlo con Deshacer)`,
                )
              ) {
                onPintarTodasParedesPlanta(hex);
              }
            }}
            className="min-h-[34px] rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
          >
            Aplicar a todas las paredes de esta planta
          </button>
        </div>
      </div>

      {/* Lienzo SVG frontal a escala */}
      <div className="flex-1 overflow-auto p-3 sm:p-5">
        <div
          ref={containerRef}
          className="relative mx-auto flex h-full min-h-[340px] max-w-5xl items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
        >
          {/* Etiqueta flotante en vivo desplazada hacia arriba para iPad */}
          {tooltip && (
            <div
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-slate-900/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg ring-1 ring-white/15"
              style={{ left: tooltip.left, top: tooltip.top }}
            >
              {tooltip.modo === 'redimensionar' ? (
                <>
                  <span className="text-sky-300">
                    {tooltip.anchoCm} × {tooltip.altoCm} cm
                  </span>
                  <span className="mx-1.5 text-slate-500">|</span>
                  <span className="font-medium text-emerald-300">Izq: {tooltip.izqCm}</span>
                  <span className="mx-1 text-slate-500">·</span>
                  <span className="font-medium text-amber-300">Der: {tooltip.derCm}</span>
                </>
              ) : (
                <>
                  <span>
                    Izq: <span className="text-emerald-300">{tooltip.izqCm} cm</span>
                  </span>
                  <span className="mx-1.5 text-slate-500">|</span>
                  <span>
                    Der: <span className="text-amber-300">{tooltip.derCm} cm</span>
                  </span>
                  {tooltip.alturaSueloCm !== undefined && (
                    <>
                      <span className="mx-1.5 text-slate-500">·</span>
                      <span>
                        Suelo: <span className="text-sky-300">{tooltip.alturaSueloCm} cm</span>
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          <svg
            ref={svgRef}
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            style={{ touchAction: 'none' }}
            className="h-full max-h-[640px] w-full select-none"
            onPointerDown={() => onSeleccionarElemento(null)}
          >
            <defs>
              <pattern id="alzadoGrid50" width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#f1f5f9" strokeWidth="1" />
              </pattern>
              <pattern
                id="pasoAbiertoHatch"
                width="14"
                height="14"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="14"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  opacity="0.35"
                />
              </pattern>
            </defs>

            {/* Fondo de pared respetando el perfil real del techo */}
            <polygon
              points={polyPoints.join(' ')}
              fill={pared.colorHex || '#F5F5F0'}
              stroke="#1e293b"
              strokeWidth={3}
            />
            <polygon points={polyPoints.join(' ')} fill="url(#alzadoGrid50)" pointerEvents="none" />

            {perfil.some((t) => t.alturaCm !== habitacion.alturaTechoCm) && (
              <line
                x1={0}
                y1={maxH - habitacion.alturaTechoCm}
                x2={wallLen}
                y2={maxH - habitacion.alturaTechoCm}
                stroke="#6366f1"
                strokeWidth={1.5}
                strokeDasharray="6 5"
                pointerEvents="none"
              />
            )}

            {perfil.map((tramo, idx) => {
              const yTecho = maxH - tramo.alturaCm;
              const cx = (tramo.inicioCm + tramo.finCm) / 2;
              const zonaMatch = habitacion.zonasTecho.find(
                (z) => z.alturaCm === tramo.alturaCm,
              );
              const colorTechoTramo = habitacion.esExterior
                ? '#e2e8f0'
                : zonaMatch && tramo.alturaCm !== habitacion.alturaTechoCm
                  ? obtenerColorZonaTecho(zonaMatch, obtenerColorTechoHabitacion(habitacion))
                  : obtenerColorTechoHabitacion(habitacion);
              return (
                <g key={`tramo-${idx}`} pointerEvents="none">
                  {/* Franja visual de color de techo sobre el perfil */}
                  {!habitacion.esExterior && (
                    <rect
                      x={tramo.inicioCm}
                      y={yTecho - 11}
                      width={Math.max(0, tramo.finCm - tramo.inicioCm)}
                      height={11}
                      fill={colorTechoTramo}
                      stroke="#94a3b8"
                      strokeWidth={1}
                    />
                  )}
                  <line
                    x1={tramo.inicioCm}
                    y1={yTecho}
                    x2={tramo.finCm}
                    y2={yTecho}
                    stroke={tramo.alturaCm !== habitacion.alturaTechoCm ? '#4f46e5' : '#0f172a'}
                    strokeWidth={3.5}
                  />
                  {perfil.length > 1 && (
                    <g>
                      <rect
                        x={cx - 46}
                        y={yTecho - 25}
                        width={92}
                        height={19}
                        rx={5}
                        fill={tramo.alturaCm !== habitacion.alturaTechoCm ? '#4f46e5' : '#334155'}
                      />
                      <text
                        x={cx}
                        y={yTecho - 15}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={10.5}
                        fontWeight={700}
                        fill="#ffffff"
                      >
                        h: {tramo.alturaCm} cm
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {geom.abiertos.map((seg, i) => (
              <g key={`open-${i}`} pointerEvents="none">
                <rect
                  x={seg.inicioCm}
                  y={maxH - habitacion.alturaTechoCm}
                  width={seg.finCm - seg.inicioCm}
                  height={habitacion.alturaTechoCm}
                  fill="url(#pasoAbiertoHatch)"
                  stroke="#0284c7"
                  strokeWidth={2}
                  strokeDasharray="8 6"
                />
                <text
                  x={(seg.inicioCm + seg.finCm) / 2}
                  y={maxH - habitacion.alturaTechoCm / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={13}
                  fontWeight={700}
                  fill="#0369a1"
                >
                  Paso abierto ({Math.round(seg.finCm - seg.inicioCm)} cm)
                </text>
              </g>
            ))}

            {/* Siluetas semitransparentes de muebles a ≤ 20 cm de la pared activa (sin interferir con edición) */}
            {mostrarMuebles &&
              mostrarSiluetasMuebles &&
              proyectarMueblesEnParedAlzado(habitacion, segActivo, 20).map((sil) => {
                const syTop = maxH - (sil.alturaSueloCm + sil.altoCm);
                return (
                  <g key={`sil-mueble-${sil.muebleId}`} pointerEvents="none">
                    <rect
                      x={sil.inicioCm}
                      y={syTop}
                      width={sil.anchoCm}
                      height={sil.altoCm}
                      rx={3}
                      fill={sil.colorHex || '#94a3b8'}
                      fillOpacity={0.22}
                      stroke="#475569"
                      strokeWidth={1.6}
                      strokeDasharray="6 4"
                    />
                    <text
                      x={sil.inicioCm + sil.anchoCm / 2}
                      y={syTop + Math.min(20, sil.altoCm / 2)}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={10.5}
                      fontWeight={700}
                      fill="#334155"
                    >
                      {sil.nombre} ({sil.altoCm} cm{sil.distanciaParedCm > 0 ? ` · a ${sil.distanciaParedCm} cm` : ''})
                    </text>
                  </g>
                );
              })}

            {/* Elementos arquitectónicos anclados a esta pared (seleccionables y arrastrables) */}
            {elementos.map((el) => {
              const sel = esSeleccionado('elemento', el.id);
              const dragging = activoId === el.id;
              return (
                <g
                  key={el.id}
                  style={{ cursor: dragging ? 'grabbing' : 'grab' }}
                  onPointerDown={(e) =>
                    iniciarMovimiento(e, 'elemento', el.id, {
                      posicionCm: el.posicionParedCm,
                      alturaSueloCm: el.alturaSueloCm,
                      anchoCm: el.anchoCm,
                      altoCm: el.altoCm,
                    })
                  }
                  onPointerMove={handleMoverPointerMove}
                  onPointerUp={handleMoverPointerUp}
                  onPointerCancel={handleMoverPointerUp}
                >
                  {renderElementoVisualAlzado(el, maxH, sel, dragging)}
                </g>
              );
            })}

            {/* Puertas en esta pared */}
            {puertas.map((p, idx) => {
              const yTop = maxH - p.altoCm;
              const izq = redondearCm(p.posicionCm);
              const der = redondearCm(Math.max(0, wallLen - p.posicionCm - p.anchoCm));
              const excede = p.anchoCm > wallLen;
              const sel = esSeleccionado('puerta', p.id);
              const dragging = activoId === p.id;
              const ap = resolverAperturaPuerta(p);
              const yCota = Math.min(maxH - 22, yTop + 26 + (idx % 3) * 26);
              const metaCompartida: MetaCompartidaAlzado | undefined = p.esCompartida
                ? {
                    esCompartida: true,
                    habitacionOrigenId: p.habitacionOrigenId,
                    huecoOrigenId: p.huecoOrigenId,
                    paredOrigen: p.paredOrigen,
                  }
                : undefined;
              const badgeTxt = p.esCompartida ? `Compartida con ${p.habitacionOrigenNombre}` : null;
              const badgeW = badgeTxt ? Math.max(96, badgeTxt.length * 5.6 + 14) : 0;
              return (
                <g key={p.id}>
                  <g
                    style={{ cursor: dragging ? 'grabbing' : 'grab' }}
                    onPointerDown={(e) =>
                      iniciarMovimiento(
                        e,
                        'puerta',
                        p.id,
                        {
                          posicionCm: p.posicionCm,
                          alturaSueloCm: 0,
                          anchoCm: p.anchoCm,
                          altoCm: p.altoCm,
                        },
                        metaCompartida,
                      )
                    }
                    onPointerMove={handleMoverPointerMove}
                    onPointerUp={handleMoverPointerUp}
                    onPointerCancel={handleMoverPointerUp}
                  >
                    <rect
                      x={p.posicionCm}
                      y={yTop}
                      width={p.anchoCm}
                      height={p.altoCm}
                      fill={dragging ? '#e0f2fe' : '#f8fafc'}
                      stroke={excede ? '#dc2626' : sel ? '#0284c7' : p.esCompartida ? '#4f46e5' : '#334155'}
                      strokeWidth={sel ? 3.5 : 2.5}
                      strokeDasharray={p.esCompartida ? '7 3' : undefined}
                    />
                    <rect
                      x={p.posicionCm + 5}
                      y={yTop + 5}
                      width={Math.max(0, p.anchoCm - 10)}
                      height={Math.max(0, p.altoCm - 5)}
                      fill={excede ? '#fef2f2' : dragging ? '#f0f9ff' : p.esCompartida ? '#eef2ff' : '#fefce8'}
                      stroke="#94a3b8"
                      strokeWidth={1.4}
                      pointerEvents="none"
                    />
                    {renderSimboloAperturaAlzado(
                      p.posicionCm + 5,
                      yTop + 5,
                      Math.max(0, p.anchoCm - 10),
                      Math.max(0, p.altoCm - 5),
                      ap,
                      false,
                    )}
                    <text
                      x={p.posicionCm + p.anchoCm / 2}
                      y={yTop + p.altoCm / 2 - 8}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={700}
                      fill="#1e293b"
                      pointerEvents="none"
                    >
                      Puerta · {p.anchoCm}×{p.altoCm}
                    </text>
                    <text
                      x={p.posicionCm + p.anchoCm / 2}
                      y={yTop + p.altoCm / 2 + 8}
                      textAnchor="middle"
                      fontSize={9.5}
                      fill="#475569"
                      pointerEvents="none"
                    >
                      {resumenAperturaTexto(ap)}
                    </text>
                    {badgeTxt && (
                      <g pointerEvents="none">
                        <rect
                          x={p.posicionCm + p.anchoCm / 2 - badgeW / 2}
                          y={Math.max(2, yTop - 21)}
                          width={badgeW}
                          height={16}
                          rx={5}
                          fill="#eef2ff"
                          stroke="#818cf8"
                          strokeWidth={1}
                        />
                        <text
                          x={p.posicionCm + p.anchoCm / 2}
                          y={Math.max(10, yTop - 12.5)}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={8.8}
                          fontWeight={700}
                          fill="#3730a3"
                        >
                          {badgeTxt}
                        </text>
                      </g>
                    )}
                  </g>

                  {izq > 0 && (
                    <g pointerEvents="none">
                      <line
                        x1={0}
                        y1={yCota}
                        x2={p.posicionCm}
                        y2={yCota}
                        stroke="#0f766e"
                        strokeWidth={1.4}
                        strokeDasharray="4 3"
                      />
                      <line x1={0} y1={yCota - 5} x2={0} y2={yCota + 5} stroke="#0f766e" strokeWidth={1.6} />
                      <line
                        x1={p.posicionCm}
                        y1={yCota - 5}
                        x2={p.posicionCm}
                        y2={yCota + 5}
                        stroke="#0f766e"
                        strokeWidth={1.6}
                      />
                      <rect
                        x={Math.max(2, p.posicionCm / 2 - 28)}
                        y={yCota - 15}
                        width={56}
                        height={15}
                        rx={4}
                        fill="rgba(255,255,255,0.92)"
                        stroke="#0f766e"
                        strokeWidth={0.9}
                      />
                      <text
                        x={Math.max(30, p.posicionCm / 2)}
                        y={yCota - 7}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={9}
                        fontWeight={700}
                        fill="#0f766e"
                      >
                        ← {izq} cm
                      </text>
                    </g>
                  )}

                  {der > 0 && (
                    <g pointerEvents="none">
                      <line
                        x1={p.posicionCm + p.anchoCm}
                        y1={yCota}
                        x2={wallLen}
                        y2={yCota}
                        stroke="#b45309"
                        strokeWidth={1.4}
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={p.posicionCm + p.anchoCm}
                        y1={yCota - 5}
                        x2={p.posicionCm + p.anchoCm}
                        y2={yCota + 5}
                        stroke="#b45309"
                        strokeWidth={1.6}
                      />
                      <line
                        x1={wallLen}
                        y1={yCota - 5}
                        x2={wallLen}
                        y2={yCota + 5}
                        stroke="#b45309"
                        strokeWidth={1.6}
                      />
                      <rect
                        x={Math.min(wallLen - 58, p.posicionCm + p.anchoCm + der / 2 - 28)}
                        y={yCota - 15}
                        width={56}
                        height={15}
                        rx={4}
                        fill="rgba(255,255,255,0.92)"
                        stroke="#b45309"
                        strokeWidth={0.9}
                      />
                      <text
                        x={Math.min(wallLen - 30, p.posicionCm + p.anchoCm + der / 2)}
                        y={yCota - 7}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={9}
                        fontWeight={700}
                        fill="#b45309"
                      >
                        {der} cm →
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Ventanas en esta pared */}
            {ventanas.map((v, idx) => {
              const yTop = maxH - (v.alturaSueloCm + v.altoCm);
              const izq = redondearCm(v.posicionCm);
              const der = redondearCm(Math.max(0, wallLen - v.posicionCm - v.anchoCm));
              const excede = v.anchoCm > wallLen;
              const sel = esSeleccionado('ventana', v.id);
              const dragging = activoId === v.id;
              const ap = resolverAperturaVentana(v);
              const yCota = yTop + v.altoCm / 2 + (idx % 2 === 0 ? -14 : 16);
              const metaCompartida: MetaCompartidaAlzado | undefined = v.esCompartida
                ? {
                    esCompartida: true,
                    habitacionOrigenId: v.habitacionOrigenId,
                    huecoOrigenId: v.huecoOrigenId,
                    paredOrigen: v.paredOrigen,
                  }
                : undefined;
              const badgeTxt = v.esCompartida ? `Compartida con ${v.habitacionOrigenNombre}` : null;
              const badgeW = badgeTxt ? Math.max(96, badgeTxt.length * 5.6 + 14) : 0;
              return (
                <g key={v.id}>
                  <g
                    style={{ cursor: dragging ? 'grabbing' : 'grab' }}
                    onPointerDown={(e) =>
                      iniciarMovimiento(
                        e,
                        'ventana',
                        v.id,
                        {
                          posicionCm: v.posicionCm,
                          alturaSueloCm: v.alturaSueloCm,
                          anchoCm: v.anchoCm,
                          altoCm: v.altoCm,
                        },
                        metaCompartida,
                      )
                    }
                    onPointerMove={handleMoverPointerMove}
                    onPointerUp={handleMoverPointerUp}
                    onPointerCancel={handleMoverPointerUp}
                  >
                    <rect
                      x={v.posicionCm}
                      y={yTop}
                      width={v.anchoCm}
                      height={v.altoCm}
                      fill={excede ? '#fef2f2' : dragging ? '#bae6fd' : v.esCompartida ? '#eef2ff' : '#e0f2fe'}
                      stroke={excede ? '#dc2626' : sel ? '#0369a1' : v.esCompartida ? '#4f46e5' : '#0284c7'}
                      strokeWidth={sel ? 3.5 : 2.5}
                      strokeDasharray={v.esCompartida ? '7 3' : undefined}
                    />
                    {renderSimboloAperturaAlzado(
                      v.posicionCm + 3,
                      yTop + 3,
                      Math.max(0, v.anchoCm - 6),
                      Math.max(0, v.altoCm - 6),
                      ap,
                      true,
                    )}
                    <text
                      x={v.posicionCm + v.anchoCm / 2}
                      y={yTop + v.altoCm / 2 - 7}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={700}
                      fill="#0369a1"
                      pointerEvents="none"
                    >
                      Ventana {v.anchoCm}×{v.altoCm}
                    </text>
                    <text
                      x={v.posicionCm + v.anchoCm / 2}
                      y={yTop + v.altoCm / 2 + 7}
                      textAnchor="middle"
                      fontSize={9}
                      fill="#0369a1"
                      pointerEvents="none"
                    >
                      {resumenAperturaTexto(ap)} · suelo={v.alturaSueloCm}
                    </text>
                    {badgeTxt && (
                      <g pointerEvents="none">
                        <rect
                          x={v.posicionCm + v.anchoCm / 2 - badgeW / 2}
                          y={Math.max(2, yTop - 21)}
                          width={badgeW}
                          height={16}
                          rx={5}
                          fill="#eef2ff"
                          stroke="#818cf8"
                          strokeWidth={1}
                        />
                        <text
                          x={v.posicionCm + v.anchoCm / 2}
                          y={Math.max(10, yTop - 12.5)}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={8.8}
                          fontWeight={700}
                          fill="#3730a3"
                        >
                          {badgeTxt}
                        </text>
                      </g>
                    )}
                  </g>

                  <line
                    x1={v.posicionCm + v.anchoCm / 2}
                    y1={yTop + v.altoCm}
                    x2={v.posicionCm + v.anchoCm / 2}
                    y2={maxH}
                    stroke="#0284c7"
                    strokeWidth={1.2}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />

                  {izq > 0 && (
                    <g pointerEvents="none">
                      <line
                        x1={0}
                        y1={yCota}
                        x2={v.posicionCm}
                        y2={yCota}
                        stroke="#0f766e"
                        strokeWidth={1.4}
                        strokeDasharray="4 3"
                      />
                      <line x1={0} y1={yCota - 5} x2={0} y2={yCota + 5} stroke="#0f766e" strokeWidth={1.6} />
                      <line
                        x1={v.posicionCm}
                        y1={yCota - 5}
                        x2={v.posicionCm}
                        y2={yCota + 5}
                        stroke="#0f766e"
                        strokeWidth={1.6}
                      />
                      <rect
                        x={Math.max(2, v.posicionCm / 2 - 28)}
                        y={yCota - 15}
                        width={56}
                        height={15}
                        rx={4}
                        fill="rgba(255,255,255,0.92)"
                        stroke="#0f766e"
                        strokeWidth={0.9}
                      />
                      <text
                        x={Math.max(30, v.posicionCm / 2)}
                        y={yCota - 7}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={9}
                        fontWeight={700}
                        fill="#0f766e"
                      >
                        ← {izq} cm
                      </text>
                    </g>
                  )}

                  {der > 0 && (
                    <g pointerEvents="none">
                      <line
                        x1={v.posicionCm + v.anchoCm}
                        y1={yCota}
                        x2={wallLen}
                        y2={yCota}
                        stroke="#b45309"
                        strokeWidth={1.4}
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={v.posicionCm + v.anchoCm}
                        y1={yCota - 5}
                        x2={v.posicionCm + v.anchoCm}
                        y2={yCota + 5}
                        stroke="#b45309"
                        strokeWidth={1.6}
                      />
                      <line
                        x1={wallLen}
                        y1={yCota - 5}
                        x2={wallLen}
                        y2={yCota + 5}
                        stroke="#b45309"
                        strokeWidth={1.6}
                      />
                      <rect
                        x={Math.min(wallLen - 58, v.posicionCm + v.anchoCm + der / 2 - 28)}
                        y={yCota - 15}
                        width={56}
                        height={15}
                        rx={4}
                        fill="rgba(255,255,255,0.92)"
                        stroke="#b45309"
                        strokeWidth={0.9}
                      />
                      <text
                        x={Math.min(wallLen - 30, v.posicionCm + v.anchoCm + der / 2)}
                        y={yCota - 7}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={9}
                        fontWeight={700}
                        fill="#b45309"
                      >
                        {der} cm →
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Instalaciones eléctricas (seleccionables, arrastrables y redimensionables) */}
            {instalaciones.map((inst) => {
              const tam = resolverTamanoInstalacion(inst);
              const x = inst.posicionCm;
              const yTop = maxH - (inst.alturaSueloCm + tam.altoCm);
              const cx = x + tam.anchoCm / 2;
              const cy = yTop + tam.altoCm / 2;
              const color = colorInstalacion(inst.tipo);
              const sel = esSeleccionado('instalacion', inst.id);
              const dragging = activoId === inst.id;

              return (
                <g key={inst.id}>
                  <line
                    x1={0}
                    y1={cy}
                    x2={x}
                    y2={cy}
                    stroke={color}
                    strokeWidth={1.1}
                    strokeDasharray="3 3"
                    opacity={0.65}
                    pointerEvents="none"
                  />
                  <line
                    x1={cx}
                    y1={yTop + tam.altoCm}
                    x2={cx}
                    y2={maxH}
                    stroke={color}
                    strokeWidth={1.1}
                    strokeDasharray="3 3"
                    opacity={0.65}
                    pointerEvents="none"
                  />

                  <g
                    style={{ cursor: dragging ? 'grabbing' : 'grab' }}
                    onPointerDown={(e) =>
                      iniciarMovimiento(e, 'instalacion', inst.id, {
                        posicionCm: inst.posicionCm,
                        alturaSueloCm: inst.alturaSueloCm,
                        anchoCm: tam.anchoCm,
                        altoCm: tam.altoCm,
                      })
                    }
                    onPointerMove={handleMoverPointerMove}
                    onPointerUp={handleMoverPointerUp}
                    onPointerCancel={handleMoverPointerUp}
                  >
                    {/* Área táctil mínima cómoda para elementos pequeños */}
                    <rect
                      x={x - 6}
                      y={yTop - 6}
                      width={tam.anchoCm + 12}
                      height={tam.altoCm + 12}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={yTop}
                      width={tam.anchoCm}
                      height={tam.altoCm}
                      rx={2.5}
                      fill={sel ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.75)'}
                      stroke={sel ? '#0284c7' : color}
                      strokeWidth={sel ? 2.4 : 1.3}
                    />
                    {renderIconoInstalacion(inst, cx, cy, color)}
                  </g>

                  {inst.unidades > 1 && (
                    <text
                      x={x + tam.anchoCm + 4}
                      y={yTop + 4}
                      fontSize={9}
                      fontWeight={800}
                      fill={color}
                      pointerEvents="none"
                    >
                      ×{inst.unidades}
                    </text>
                  )}

                  <g pointerEvents="none">
                    <rect
                      x={cx - 44}
                      y={yTop - 20}
                      width={88}
                      height={15}
                      rx={4}
                      fill="rgba(255,255,255,0.92)"
                      stroke={color}
                      strokeWidth={0.8}
                    />
                    <text
                      x={cx}
                      y={yTop - 12}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={8.2}
                      fontWeight={700}
                      fill={color}
                    >
                      ←{inst.posicionCm} · ↑{inst.alturaSueloCm} cm
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Línea de suelo (cota 0 cm) e indicadores de borde izquierdo/derecho mirando desde dentro */}
            <g pointerEvents="none">
              <line x1={-16} y1={maxH} x2={wallLen + 16} y2={maxH} stroke="#0f172a" strokeWidth={4} />
              <text
                x={-20}
                y={maxH + 4}
                textAnchor="end"
                fontSize={10}
                fontWeight={700}
                fill="#475569"
              >
                0 cm
              </text>
              <text
                x={0}
                y={maxH + 54}
                textAnchor="start"
                fontSize={9.5}
                fontWeight={700}
                fill="#0f766e"
              >
                ← Izq. interior (0 cm)
              </text>
              <text
                x={wallLen}
                y={maxH + 54}
                textAnchor="end"
                fontSize={9.5}
                fontWeight={700}
                fill="#b45309"
              >
                Der. interior ({wallLen} cm) →
              </text>

              {/* Cota horizontal inferior */}
              <line x1={0} y1={maxH + 26} x2={wallLen} y2={maxH + 26} stroke="#0284c7" strokeWidth={2} />
              <line x1={0} y1={maxH + 14} x2={0} y2={maxH + 34} stroke="#0284c7" strokeWidth={1.6} />
              <line
                x1={wallLen}
                y1={maxH + 14}
                x2={wallLen}
                y2={maxH + 34}
                stroke="#0284c7"
                strokeWidth={1.6}
              />
              <rect
                x={wallLen / 2 - 42}
                y={maxH + 15}
                width={84}
                height={22}
                rx={6}
                fill="#0284c7"
              />
              <text
                x={wallLen / 2}
                y={maxH + 26.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={12}
                fontWeight={700}
                fill="#ffffff"
              >
                {wallLen} cm
              </text>

              {/* Cota vertical izquierda */}
              <line
                x1={-34}
                y1={maxH - habitacion.alturaTechoCm}
                x2={-34}
                y2={maxH}
                stroke="#0284c7"
                strokeWidth={2}
              />
              <line
                x1={-44}
                y1={maxH - habitacion.alturaTechoCm}
                x2={-22}
                y2={maxH - habitacion.alturaTechoCm}
                stroke="#0284c7"
                strokeWidth={1.6}
              />
              <line x1={-44} y1={maxH} x2={-22} y2={maxH} stroke="#0284c7" strokeWidth={1.6} />
              <g transform={`translate(-34, ${maxH - habitacion.alturaTechoCm / 2}) rotate(-90)`}>
                <rect x={-36} y={-11} width={72} height={22} rx={6} fill="#0284c7" />
                <text
                  x={0}
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={11.5}
                  fontWeight={700}
                  fill="#ffffff"
                >
                  {habitacion.alturaTechoCm} cm
                </text>
              </g>
            </g>

            {/* CAPA SUPERIOR ABSOLUTA: Tiradores de esquina ÚNICAMENTE en el elemento seleccionado */}
            {tiradoresActivos && (() => {
              const { rect, esquinas, tipo, id, minW, minH, fijarSuelo, metaCompartida } =
                tiradoresActivos;
              const xL = rect.posicionCm;
              const xR = rect.posicionCm + rect.anchoCm;
              const yT = maxH - (rect.alturaSueloCm + rect.altoCm);
              const yB = maxH - rect.alturaSueloCm;

              const coordsEsquina: Record<EsquinaResize, { cx: number; cy: number; cursor: string }> = {
                NO: { cx: xL, cy: yT, cursor: 'nwse-resize' },
                NE: { cx: xR, cy: yT, cursor: 'nesw-resize' },
                SO: { cx: xL, cy: yB, cursor: 'nesw-resize' },
                SE: { cx: xR, cy: yB, cursor: 'nwse-resize' },
              };

              return (
                <g>
                  <rect
                    x={xL}
                    y={yT}
                    width={rect.anchoCm}
                    height={rect.altoCm}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    pointerEvents="none"
                  />
                  {esquinas.map((esq) => {
                    const { cx, cy, cursor } = coordsEsquina[esq];
                    return (
                      <g
                        key={`handle-${esq}`}
                        style={{ cursor }}
                        onPointerDown={(e) =>
                          iniciarResize(
                            e,
                            tipo,
                            id,
                            esq,
                            rect,
                            minW,
                            minH,
                            fijarSuelo,
                            metaCompartida,
                          )
                        }
                        onPointerMove={handleResizePointerMove}
                        onPointerUp={handleResizePointerUp}
                        onPointerCancel={handleResizePointerUp}
                      >
                        {/* Área táctil invisible amplia para dedo en iPad */}
                        <circle cx={cx} cy={cy} r={hitR} fill="transparent" />
                        {/* Tirador visual limpio */}
                        <rect
                          x={cx - handleR}
                          y={cy - handleR}
                          width={handleR * 2}
                          height={handleR * 2}
                          rx={2}
                          fill="#ffffff"
                          stroke="#0284c7"
                          strokeWidth={2.2}
                          pointerEvents="none"
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })()}
          </svg>
        </div>
      </div>

      {(instalaciones.length > 0 || instalacionesTecho.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
          {instalaciones.map((inst) => {
            const tam = resolverTamanoInstalacion(inst);
            return (
              <span
                key={inst.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: colorInstalacion(inst.tipo) }}
                />
                <strong className="text-slate-800">{ETIQUETAS_INSTALACION[inst.tipo]}</strong>
                {inst.unidades > 1 && <span>×{inst.unidades}</span>}
                <span>
                  ({tam.anchoCm}×{tam.altoCm} cm · izq. {inst.posicionCm} · suelo{' '}
                  {inst.alturaSueloCm})
                </span>
              </span>
            );
          })}
          {instalacionesTecho.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              + {instalacionesTecho.length} punto(s) en techo
            </span>
          )}
        </div>
      )}
    </div>
  );
};
