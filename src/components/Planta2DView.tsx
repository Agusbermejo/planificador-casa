import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Armchair,
  Compass,
  Lock,
  Magnet,
  Maximize2,
  Minus,
  Move,
  Plus,
  Ruler,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import {
  CampoMedidaHabitacion,
  DeslizamientoCorredera,
  ETIQUETAS_CAMPO_MEDIDA,
  ElementoArquitectonico,
  ElementoSeleccionado,
  Escalera,
  Habitacion,
  IdPared,
  LadoBisagra,
  Mueble,
  Planta,
  Puerta,
  SentidoApertura,
  TipoAperturaVentana,
  Ventana,
  crearInstantaneaGeometriaDibujo,
  resolverAperturaPuerta,
  resolverAperturaVentana,
  resolverConfigSofaL,
} from '../types/casa';
import {
  EsquinaResize,
  centroHuecoEnPlantaSvg,
  elementoEsVerticalEnPlanta,
  getGeometriaRealHabitacion,
  getGeometriaVisualHabitacion,
  longitudParedCm,
  obtenerCajaVisualHabitacion,
  obtenerCampoMedidaParaSegmento,
  obtenerGeometriaHuecoEnSegmento,
  obtenerSegmentoParedPorId,
  obtenerSegmentosParedInterior,
  pantallaASvgCm,
  proyectarHuecoEnParedes,
  puntoEnPoligono,
  puntoEnSegmento,
  puntoLocalRealAPlantaVisual,
  puntoPlantaVisualALocalReal,
  redimensionarElementoEnPlanta2D,
  redimensionarHuecoEnPlanta2D,
  svgCmAPantallaContenedor,
} from '../utils/geometria';
import { etiquetaSegmentoConPosicion, normalizarGrados } from '../utils/orientacion';
import { GuiaSnap, calcularSnapMagneticoHabitacion } from '../utils/desplazamientoRigido';
import {
  ParedHorizontalVisual,
  ParedVerticalVisual,
  SNAP_AJUSTE_VISUAL_CM,
  aplicarAjusteBordeOEsquinaVisual,
  obtenerTiradoresVisualesHabitacion,
} from '../utils/ajusteVisualPlano';
import {
  calcularCotasPasoLibreMueble,
  calcularSnapMueble2D,
  detectarConflictosMueble,
  getPoligonoMueble,
  getPoligonoMuebleLocal,
} from '../utils/muebles';
import { formatearM2 } from '../utils/superficies';
import {
  PuertaEfectiva,
  VentanaEfectiva,
  convertirPosicionVecinaAOrigen,
  detectarParedesCompartidas,
  esHuecoNativoDuplicadoSecundario,
  huecoEnTramoCompartido,
  obtenerHuecosEfectivosHabitacion,
  obtenerParedesCompartidasDePared,
  restarIntervalos,
} from '../utils/paredesCompartidas';
import {
  calcularGeometriaEscalera,
  calcularSnapEscalera2D,
} from '../utils/escaleras';

interface Planta2DViewProps {
  planta: Planta;
  habitacionSeleccionadaId: string | null;
  onSeleccionarHabitacion: (id: string) => void;
  onActualizarHabitacion: (hab: Habitacion) => void;
  orientacionNorteGrados: number;
  onCambiarOrientacion: (grados: number) => void;
  bloquearDibujoPlano: boolean;
  onToggleBloquearDibujoPlano: () => void;
  onAsegurarBloqueoDibujoPlano: () => void;
  elementoSeleccionado: ElementoSeleccionado | null;
  onSeleccionarElemento: (sel: ElementoSeleccionado | null) => void;
  mostrarMuebles: boolean;
  onToggleMostrarMuebles: () => void;
  onEnfocarMedida?: (habitacionId: string, campo: CampoMedidaHabitacion) => void;
  onInicioInteraccion?: () => void;
  onFinInteraccion?: () => void;
}

interface ViewBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DragHuecoState {
  tipo: 'puerta' | 'ventana';
  id: string;
  pointerId: number;
  paredActual: IdPared;
  anchoCm: number;
  altoCm: number;
  esCompartida?: boolean;
  habitacionOrigenId?: string;
  huecoOrigenId?: string;
  paredOrigen?: IdPared;
}

interface ResizeHueco2DState {
  tipo: 'puerta' | 'ventana';
  id: string;
  pared: IdPared;
  extremo: 'izquierda' | 'derecha';
  posInicial: number;
  anchoInicial: number;
  altoCm: number;
  minW: number;
  pointerId: number;
  esCompartida?: boolean;
  habitacionOrigenId?: string;
  huecoOrigenId?: string;
  paredOrigen?: IdPared;
}

interface ResizeElem2DState {
  id: string;
  elInicial: ElementoArquitectonico;
  esquina: EsquinaResize;
  pointerId: number;
}

interface TooltipArrastre {
  left: number;
  top: number;
  modo:
    | 'mover'
    | 'redimensionar_hueco'
    | 'redimensionar_elem'
    | 'mover_habitacion'
    | 'mover_mueble'
    | 'mover_escalera'
    | 'ajuste_visual';
  anchoCm?: number;
  altoOFondoCm?: number;
  anchoRealCm?: number;
  altoRealCm?: number;
  izqCm?: number;
  derCm?: number;
  pared?: IdPared;
  avisoAbierta?: IdPared;
  avisoConflicto?: string;
  xCm?: number;
  yCm?: number;
  snapped?: boolean;
  nombreHab?: string;
}

interface DragMuebleState {
  habId: string;
  muebleId: string;
  pointerId: number;
  grabOffsetX: number;
  grabOffsetY: number;
}

interface DragEscaleraState {
  habId: string;
  escaleraId: string;
  pointerId: number;
  grabOffsetX: number;
  grabOffsetY: number;
}

interface DragHabitacionState {
  habId: string;
  pointerId: number;
  habInicial: Habitacion;
  offsetX: number;
  offsetY: number;
}

interface DragAjusteVisualState {
  habId: string;
  pointerId: number;
  habInicial: Habitacion;
  paredVertical?: ParedVerticalVisual;
  paredHorizontal?: ParedHorizontalVisual;
  grabOffsetX: number;
  grabOffsetY: number;
}

function calcularBoundsPlanta(habitaciones: Habitacion[], bloquearDibujoPlano: boolean) {
  if (habitaciones.length === 0) {
    return { minX: 0, minY: 0, maxX: 600, maxY: 500 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const h of habitaciones) {
    const caja = obtenerCajaVisualHabitacion(h, bloquearDibujoPlano);
    minX = Math.min(minX, caja.x);
    minY = Math.min(minY, caja.y);
    maxX = Math.max(maxX, caja.x + caja.anchoCm);
    maxY = Math.max(maxY, caja.y + caja.largoCm);
  }
  return { minX, minY, maxX, maxY };
}

function renderHojaConArco2D(
  hx: number,
  hy: number,
  lx: number,
  ly: number,
  nx: number,
  ny: number,
  radio: number,
  dirSign: number,
  esVentana: boolean,
  arrastrando: boolean,
  destacada: boolean,
  keySuffix: string,
) {
  const dx = nx * dirSign * radio;
  const dy = ny * dirSign * radio;
  const leafX = hx + dx;
  const leafY = hy + dy;
  const cross = dx * (ly - hy) - dy * (lx - hx);
  const sweep = cross > 0 ? 1 : 0;

  const strokeHoja = esVentana
    ? arrastrando
      ? '#0369a1'
      : '#0284c7'
    : arrastrando
      ? '#0284c7'
      : destacada
        ? '#0f172a'
        : '#334155';
  const strokeArco = esVentana
    ? arrastrando
      ? '#0284c7'
      : '#38bdf8'
    : arrastrando
      ? '#0284c7'
      : destacada
        ? '#0f172a'
        : '#475569';

  return (
    <g key={keySuffix} pointerEvents="none">
      <path
        d={`M ${hx} ${hy} L ${leafX} ${leafY} A ${radio} ${radio} 0 0 ${sweep} ${lx} ${ly}`}
        fill={
          esVentana
            ? arrastrando
              ? 'rgba(14, 165, 233, 0.16)'
              : 'rgba(56, 189, 248, 0.07)'
            : arrastrando
              ? 'rgba(2, 132, 199, 0.22)'
              : 'rgba(56, 189, 248, 0.12)'
        }
        stroke={strokeArco}
        strokeWidth={esVentana ? 1.5 : 2.2}
        strokeDasharray={esVentana ? '3 3' : '4 3'}
      />
      <line
        x1={hx}
        y1={hy}
        x2={leafX}
        y2={leafY}
        stroke={strokeHoja}
        strokeWidth={esVentana ? 2.4 : 3.6}
        strokeLinecap="round"
      />
    </g>
  );
}

interface AjusteCompartido2D {
  offsetNormalCm: number;
  grosorCorteCm: number;
  posVisCm?: number;
  anchoVisCm?: number;
}

function calcularCoordsHueco2D(
  hab: Habitacion,
  pared: IdPared,
  posicionCm: number,
  anchoCm: number,
  bloquearDibujoPlano: boolean,
  ajusteCompartido?: AjusteCompartido2D,
) {
  const base = obtenerGeometriaHuecoEnSegmento(hab, pared, posicionCm, anchoCm, bloquearDibujoPlano);
  const { seg, nx, ny } = base;
  const off = ajusteCompartido?.offsetNormalCm ?? 0;
  if (ajusteCompartido?.posVisCm !== undefined && ajusteCompartido?.anchoVisCm !== undefined) {
    const p0 = ajusteCompartido.posVisCm;
    const wVis = ajusteCompartido.anchoVisCm;
    return {
      seg,
      nx,
      ny,
      anchoVisualCm: wVis,
      x1: seg.x1 + seg.ux * p0 + nx * off,
      y1: seg.y1 + seg.uy * p0 + ny * off,
      x2: seg.x1 + seg.ux * (p0 + wVis) + nx * off,
      y2: seg.y1 + seg.uy * (p0 + wVis) + ny * off,
    };
  }
  return {
    seg,
    nx,
    ny,
    anchoVisualCm: base.anchoVisualCm,
    x1: base.x1 + nx * off,
    y1: base.y1 + ny * off,
    x2: base.x2 + nx * off,
    y2: base.y2 + ny * off,
  };
}

function renderApertura2D(
  hab: Habitacion,
  pared: IdPared,
  posicionCm: number,
  anchoCm: number,
  config: {
    tipoApertura: TipoAperturaVentana;
    sentidoApertura: SentidoApertura;
    ladoBisagra: LadoBisagra;
    deslizamientoCorredera: DeslizamientoCorredera;
  },
  esVentana: boolean,
  destacada: boolean,
  arrastrando: boolean,
  bloquearDibujoPlano: boolean,
  ajusteCompartido?: AjusteCompartido2D,
) {
  const { x1, y1, x2, y2, nx, ny, anchoVisualCm } = calcularCoordsHueco2D(
    hab,
    pared,
    posicionCm,
    anchoCm,
    bloquearDibujoPlano,
    ajusteCompartido,
  );
  const w = anchoVisualCm;
  const dirSign = config.sentidoApertura === 'exterior' ? -1 : 1;

  const pt = (t: number) => ({
    x: x1 + (x2 - x1) * t,
    y: y1 + (y2 - y1) * t,
  });

  const frameColor = arrastrando ? '#0369a1' : '#0284c7';
  const grosorCorte = Math.max(11, ajusteCompartido?.grosorCorteCm ?? 11);

  return (
    <g pointerEvents="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={grosorCorte} />
      {destacada && (
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={arrastrando ? '#0284c7' : '#38bdf8'}
          strokeWidth={arrastrando ? Math.max(15, grosorCorte + 4) : Math.max(11, grosorCorte)}
          opacity={arrastrando ? 0.36 : 0.22}
        />
      )}

      {esVentana && config.tipoApertura !== 'fija' && config.tipoApertura !== 'corredera' && (
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#bae6fd" strokeWidth={3.2} />
      )}

      {config.tipoApertura === 'fija' && (
        <>
          <line
            x1={x1 + nx * 3}
            y1={y1 + ny * 3}
            x2={x2 + nx * 3}
            y2={y2 + ny * 3}
            stroke={frameColor}
            strokeWidth={2.5}
          />
          <line
            x1={x1 - nx * 3}
            y1={y1 - ny * 3}
            x2={x2 - nx * 3}
            y2={y2 - ny * 3}
            stroke={frameColor}
            strokeWidth={2.5}
          />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#bae6fd" strokeWidth={3} />
        </>
      )}

      {config.tipoApertura === 'corredera' && (() => {
        const ox = nx * 3.2;
        const oy = ny * 3.2;
        const colorMovil = arrastrando ? '#0369a1' : '#0284c7';
        const colorFijo = esVentana ? '#7dd3fc' : '#64748b';
        const aStart = pt(0);
        const aEnd = pt(config.deslizamientoCorredera === 'derecha' ? 0.58 : 0.54);
        const bStart = pt(config.deslizamientoCorredera === 'izquierda' ? 0.42 : 0.46);
        const bEnd = pt(1);
        const izqMovil = config.deslizamientoCorredera !== 'izquierda';
        const derMovil = config.deslizamientoCorredera !== 'derecha';
        return (
          <>
            <line
              x1={aStart.x + ox}
              y1={aStart.y + oy}
              x2={aEnd.x + ox}
              y2={aEnd.y + oy}
              stroke={izqMovil ? colorMovil : colorFijo}
              strokeWidth={esVentana ? 3 : 3.6}
              strokeLinecap="round"
            />
            <line
              x1={bStart.x - ox}
              y1={bStart.y - oy}
              x2={bEnd.x - ox}
              y2={bEnd.y - oy}
              stroke={derMovil ? colorMovil : colorFijo}
              strokeWidth={esVentana ? 3 : 3.6}
              strokeLinecap="round"
            />
          </>
        );
      })()}

      {config.tipoApertura === 'hoja' &&
        renderHojaConArco2D(
          config.ladoBisagra === 'derecha' ? x2 : x1,
          config.ladoBisagra === 'derecha' ? y2 : y1,
          config.ladoBisagra === 'derecha' ? x1 : x2,
          config.ladoBisagra === 'derecha' ? y1 : y2,
          nx,
          ny,
          w,
          dirSign,
          esVentana,
          arrastrando,
          destacada,
          'hoja-1',
        )}

      {config.tipoApertura === 'doble_hoja' && (() => {
        const mid = pt(0.5);
        const hw = w / 2;
        return (
          <>
            {renderHojaConArco2D(
              x1,
              y1,
              mid.x,
              mid.y,
              nx,
              ny,
              hw,
              dirSign,
              esVentana,
              arrastrando,
              destacada,
              'doble-izq',
            )}
            {renderHojaConArco2D(
              x2,
              y2,
              mid.x,
              mid.y,
              nx,
              ny,
              hw,
              dirSign,
              esVentana,
              arrastrando,
              destacada,
              'doble-der',
            )}
          </>
        );
      })()}
    </g>
  );
}

function renderPuertaVisual(
  hab: Habitacion,
  p: Puerta,
  destacada: boolean,
  arrastrando: boolean,
  bloquearDibujoPlano: boolean,
  ajusteCompartido?: AjusteCompartido2D,
) {
  const ap = resolverAperturaPuerta(p);
  return renderApertura2D(
    hab,
    p.pared,
    p.posicionCm,
    p.anchoCm,
    ap,
    false,
    destacada,
    arrastrando,
    bloquearDibujoPlano,
    ajusteCompartido,
  );
}

function renderVentanaVisual(
  hab: Habitacion,
  v: Ventana,
  destacada: boolean,
  arrastrando: boolean,
  bloquearDibujoPlano: boolean,
  ajusteCompartido?: AjusteCompartido2D,
) {
  const ap = resolverAperturaVentana(v);
  return renderApertura2D(
    hab,
    v.pared,
    v.posicionCm,
    v.anchoCm,
    ap,
    true,
    destacada,
    arrastrando,
    bloquearDibujoPlano,
    ajusteCompartido,
  );
}

function renderElemento2D(
  hab: Habitacion,
  el: ElementoArquitectonico,
  bloquearDibujoPlano: boolean,
) {
  const isVerticalWall = elementoEsVerticalEnPlanta(hab, el);
  const wReal = isVerticalWall ? el.fondoCm : el.anchoCm;
  const hReal = isVerticalWall ? el.anchoCm : el.fondoCm;
  const p0 = puntoLocalRealAPlantaVisual(hab, el.x, el.y, bloquearDibujoPlano);
  const p1 = puntoLocalRealAPlantaVisual(hab, el.x + wReal, el.y + hReal, bloquearDibujoPlano);
  const gx = Math.min(p0.x, p1.x);
  const gy = Math.min(p0.y, p1.y);
  const w = Math.max(2, Math.abs(p1.x - p0.x));
  const h = Math.max(2, Math.abs(p1.y - p0.y));

  if (el.tipo === 'escalera') {
    const numSteps = Math.max(6, Math.round(w / 22));
    const stepW = w / numSteps;
    const midY = gy + h / 2;
    const lines = [];
    for (let i = 1; i < numSteps; i++) {
      const sx = gx + i * stepW;
      lines.push(
        <line
          key={`t-${i}`}
          x1={sx}
          y1={gy + 4}
          x2={sx}
          y2={midY - 5}
          stroke="#64748b"
          strokeWidth={1.8}
        />,
        <line
          key={`b-${i}`}
          x1={sx}
          y1={midY + 5}
          x2={sx}
          y2={gy + h - 4}
          stroke="#64748b"
          strokeWidth={1.8}
        />,
      );
    }
    return (
      <g key={el.id} pointerEvents="none">
        <rect
          x={gx}
          y={gy}
          width={w}
          height={h}
          fill="#f8fafc"
          stroke="#475569"
          strokeWidth={2.5}
        />
        {lines}
        <line x1={gx} y1={midY} x2={gx + w} y2={midY} stroke="#334155" strokeWidth={4} />
      </g>
    );
  }

  if (el.tipo === 'armario_empotrado') {
    return (
      <g key={el.id} pointerEvents="none">
        <rect
          x={gx}
          y={gy}
          width={w}
          height={h}
          fill="#e7e5e4"
          stroke="#78716c"
          strokeWidth={2}
        />
        <line x1={gx} y1={gy} x2={gx + w} y2={gy + h} stroke="#a8a29e" strokeWidth={1.5} />
        <line x1={gx + w} y1={gy} x2={gx} y2={gy + h} stroke="#a8a29e" strokeWidth={1.5} />
      </g>
    );
  }

  if (el.tipo === 'pilar' || el.tipo === 'mocheta') {
    return (
      <rect
        key={el.id}
        x={gx}
        y={gy}
        width={w}
        height={h}
        fill="#334155"
        stroke="#0f172a"
        strokeWidth={2}
        pointerEvents="none"
      />
    );
  }

  if (el.tipo === 'viga') {
    return (
      <rect
        key={el.id}
        x={gx}
        y={gy}
        width={w}
        height={h}
        fill="rgba(100,116,139,0.12)"
        stroke="#64748b"
        strokeWidth={2}
        strokeDasharray="6 4"
        pointerEvents="none"
      />
    );
  }

  return (
    <g key={el.id} pointerEvents="none">
      <rect
        x={gx}
        y={gy}
        width={w}
        height={h}
        fill="#e0f2fe"
        stroke="#0369a1"
        strokeWidth={2}
        rx={3}
      />
      <text
        x={gx + w / 2}
        y={gy + h / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={Math.max(10, Math.min(14, Math.min(w, h) * 0.35))}
        fill="#0c4a6e"
        fontWeight={600}
      >
        {el.nombre.slice(0, 12)}
      </text>
    </g>
  );
}

function renderMuebleVisual2D(
  hab: Habitacion,
  m: Mueble,
  seleccionado: boolean,
  hayConflicto: boolean,
  bloquearDibujoPlano: boolean,
) {
  const cx = hab.x + m.xCm + m.anchoCm / 2;
  const cy = hab.y + m.yCm + m.fondoCm / 2;
  const hw = m.anchoCm / 2;
  const hh = m.fondoCm / 2;
  const stroke = hayConflicto ? '#e11d48' : seleccionado ? '#0284c7' : '#475569';
  const strokeW = hayConflicto || seleccionado ? 2.4 : 1.4;
  const rot = m.rotacionGrados || 0;
  const cfgSofa = resolverConfigSofaL(m);
  const minSide = cfgSofa.esL
    ? Math.min(cfgSofa.fondoBrazoPrincipalCm, cfgSofa.anchoBrazoSecundarioCm)
    : Math.min(m.anchoCm, m.fondoCm);
  const fontSize = Math.max(8, Math.min(11.5, minSide * 0.19));
  const label = m.nombre.length > 14 ? `${m.nombre.slice(0, 13)}…` : m.nombre;

  // Cuando el dibujo está bloqueado, transformar los vértices reales de getPoligonoMueble(m)
  // con realAVisualEnHabitacion (lineal o por tramos en L) manteniendo etiquetas sin deformar.
  if (bloquearDibujoPlano && hab.geometriaDibujo) {
    const rad = rot * (Math.PI / 180);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const cxLocal = m.xCm + m.anchoCm / 2;
    const cyLocal = m.yCm + m.fondoCm / 2;

    const mapLocalMueble = (lx: number, ly: number) =>
      puntoLocalRealAPlantaVisual(
        hab,
        cxLocal + lx * cos - ly * sin,
        cyLocal + lx * sin + ly * cos,
        true,
      );

    const rectPts = (x: number, y: number, w: number, h: number) =>
      [
        mapLocalMueble(x, y),
        mapLocalMueble(x + w, y),
        mapLocalMueble(x + w, y + h),
        mapLocalMueble(x, y + h),
      ]
        .map((p) => `${p.x},${p.y}`)
        .join(' ');

    const vertsVis = getPoligonoMueble(m).map((v) =>
      puntoLocalRealAPlantaVisual(hab, v.x, v.y, true),
    );
    const polyPtsVis = vertsVis.map((p) => `${p.x},${p.y}`).join(' ');

    let minVX = Infinity;
    let maxVX = -Infinity;
    let minVY = Infinity;
    let maxVY = -Infinity;
    for (const p of vertsVis) {
      if (p.x < minVX) minVX = p.x;
      if (p.x > maxVX) maxVX = p.x;
      if (p.y < minVY) minVY = p.y;
      if (p.y > maxVY) maxVY = p.y;
    }
    const visMinSide = Math.max(12, Math.min(maxVX - minVX, maxVY - minVY));
    const visFontSize = Math.max(7.5, Math.min(11.5, visMinSide * 0.19));

    const drawLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      lineStroke: string,
      lineW: number,
      dash?: string,
      opacity?: number,
    ) => {
      const a = mapLocalMueble(x1, y1);
      const b = mapLocalMueble(x2, y2);
      return (
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={lineStroke}
          strokeWidth={lineW}
          strokeDasharray={dash}
          opacity={opacity}
        />
      );
    };

    let lxLabel = 0;
    let lyLabel = m.categoria === 'cama' ? hh * 0.28 : 0.5;
    if (cfgSofa.esL) {
      const esIzq = cfgSofa.ladoBrazoL === 'izquierda';
      const fp = cfgSofa.fondoBrazoPrincipalCm;
      const as = cfgSofa.anchoBrazoSecundarioCm;
      const backD = Math.min(22, fp * 0.24, as * 0.24);
      lxLabel = esIzq ? (as - hw + hw) / 2 - hw * 0.08 : (hw - as - hw) / 2 + hw * 0.08;
      lyLabel = -hh + backD + (fp - backD) / 2;
    }
    const pLabel = mapLocalMueble(lxLabel, lyLabel);

    return (
      <g>
        <polygon
          points={polyPtsVis}
          fill={m.colorHex || (cfgSofa.esL ? '#7E8F9F' : '#C8A98A')}
          fillOpacity={0.9}
          stroke={stroke}
          strokeWidth={strokeW}
          strokeLinejoin="round"
        />

        {hayConflicto && (
          <polygon
            points={polyPtsVis}
            fill="#fb7185"
            fillOpacity={0.22}
            stroke="#e11d48"
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}

        {cfgSofa.esL &&
          (() => {
            const fp = cfgSofa.fondoBrazoPrincipalCm;
            const as = cfgSofa.anchoBrazoSecundarioCm;
            const backD = Math.min(22, fp * 0.24, as * 0.24);
            const armW = Math.min(18, fp * 0.2, as * 0.2);
            const esIzq = cfgSofa.ladoBrazoL === 'izquierda';
            const tramoLibrePpal = Math.max(0, m.anchoCm - as - armW);
            const numCojPpal = tramoLibrePpal >= 120 ? 2 : 1;
            const xInicioLibre = esIzq ? -hw + as : -hw + armW;
            const saliente = Math.max(0, m.fondoCm - fp);

            return (
              <g pointerEvents="none">
                <polygon
                  points={rectPts(-hw + 2, -hh + 2, Math.max(4, m.anchoCm - 4), backD)}
                  fill="#0f172a"
                  fillOpacity={0.2}
                  stroke="#475569"
                  strokeWidth={1}
                />
                {cfgSofa.respaldoEnBrazoL ? (
                  <>
                    <polygon
                      points={rectPts(
                        esIzq ? -hw + 2 : hw - backD - 2,
                        -hh + backD + 1,
                        backD,
                        Math.max(4, m.fondoCm - backD - 3),
                      )}
                      fill="#0f172a"
                      fillOpacity={0.2}
                      stroke="#475569"
                      strokeWidth={1}
                    />
                    <polygon
                      points={rectPts(
                        esIzq ? hw - armW - 2 : -hw + 2,
                        -hh + backD + 2,
                        armW,
                        Math.max(4, fp - backD - 4),
                      )}
                      fill="#0f172a"
                      fillOpacity={0.14}
                    />
                    <polygon
                      points={rectPts(
                        esIzq ? -hw + backD + 2 : hw - as + 2,
                        hh - armW - 2,
                        Math.max(4, as - backD - 4),
                        armW,
                      )}
                      fill="#0f172a"
                      fillOpacity={0.14}
                    />
                  </>
                ) : (
                  <>
                    <polygon
                      points={rectPts(
                        esIzq ? hw - armW - 2 : -hw + 2,
                        -hh + backD + 2,
                        armW,
                        Math.max(4, fp - backD - 4),
                      )}
                      fill="#0f172a"
                      fillOpacity={0.14}
                    />
                    <polygon
                      points={rectPts(
                        esIzq ? -hw + 2 : hw - armW - 2,
                        -hh + backD + 2,
                        armW,
                        Math.max(4, fp - backD - 4),
                      )}
                      fill="#0f172a"
                      fillOpacity={0.14}
                    />
                  </>
                )}
                {drawLine(
                  esIzq ? -hw + as : hw - as,
                  -hh + backD + 2,
                  esIzq ? -hw + as : hw - as,
                  -hh + fp - 2,
                  '#334155',
                  1,
                  undefined,
                  0.45,
                )}
                {numCojPpal > 1 &&
                  drawLine(
                    xInicioLibre + tramoLibrePpal / 2,
                    -hh + backD + 2,
                    xInicioLibre + tramoLibrePpal / 2,
                    -hh + fp - 2,
                    '#334155',
                    1,
                    undefined,
                    0.4,
                  )}
                {drawLine(
                  esIzq ? -hw + (cfgSofa.respaldoEnBrazoL ? backD + 2 : 3) : hw - as + 2,
                  -hh + fp,
                  esIzq ? -hw + as - 2 : hw - (cfgSofa.respaldoEnBrazoL ? backD + 2 : 3),
                  -hh + fp,
                  '#334155',
                  1,
                  cfgSofa.respaldoEnBrazoL ? undefined : '4 3',
                  0.45,
                )}
                {cfgSofa.respaldoEnBrazoL &&
                  saliente >= 110 &&
                  drawLine(
                    esIzq ? -hw + backD + 2 : hw - as + 2,
                    -hh + fp + (saliente - armW) / 2,
                    esIzq ? -hw + as - 2 : hw - backD - 2,
                    -hh + fp + (saliente - armW) / 2,
                    '#334155',
                    1,
                    undefined,
                    0.4,
                  )}
              </g>
            );
          })()}

        {!cfgSofa.esL && m.categoria === 'cama' && (
          <g pointerEvents="none">
            <polygon
              points={rectPts(-hw, -hh, m.anchoCm, Math.min(14, m.fondoCm * 0.08))}
              fill="#64748b"
              fillOpacity={0.55}
            />
            {m.anchoCm >= 115 ? (
              <>
                <polygon
                  points={rectPts(
                    -hw + m.anchoCm * 0.08,
                    -hh + Math.min(18, m.fondoCm * 0.11),
                    m.anchoCm * 0.38,
                    Math.min(34, m.fondoCm * 0.18),
                  )}
                  fill="#ffffff"
                  fillOpacity={0.92}
                  stroke="#94a3b8"
                  strokeWidth={1}
                />
                <polygon
                  points={rectPts(
                    m.anchoCm * 0.04,
                    -hh + Math.min(18, m.fondoCm * 0.11),
                    m.anchoCm * 0.38,
                    Math.min(34, m.fondoCm * 0.18),
                  )}
                  fill="#ffffff"
                  fillOpacity={0.92}
                  stroke="#94a3b8"
                  strokeWidth={1}
                />
              </>
            ) : (
              <polygon
                points={rectPts(
                  -hw + m.anchoCm * 0.14,
                  -hh + Math.min(18, m.fondoCm * 0.11),
                  m.anchoCm * 0.72,
                  Math.min(32, m.fondoCm * 0.18),
                )}
                fill="#ffffff"
                fillOpacity={0.92}
                stroke="#94a3b8"
                strokeWidth={1}
              />
            )}
            {drawLine(
              -hw + 4,
              -hh + m.fondoCm * 0.38,
              hw - 4,
              -hh + m.fondoCm * 0.38,
              '#64748b',
              1.2,
              '4 3',
              0.7,
            )}
          </g>
        )}

        {!cfgSofa.esL && m.categoria === 'sofa' && (
          <g pointerEvents="none">
            <polygon
              points={rectPts(-hw + 2, -hh + 2, m.anchoCm - 4, Math.min(22, m.fondoCm * 0.25))}
              fill="#0f172a"
              fillOpacity={0.18}
              stroke="#475569"
              strokeWidth={1}
            />
            <polygon
              points={rectPts(-hw + 2, -hh + 2, Math.min(18, m.anchoCm * 0.1), m.fondoCm - 4)}
              fill="#0f172a"
              fillOpacity={0.14}
            />
            <polygon
              points={rectPts(
                hw - Math.min(18, m.anchoCm * 0.1) - 2,
                -hh + 2,
                Math.min(18, m.anchoCm * 0.1),
                m.fondoCm - 4,
              )}
              fill="#0f172a"
              fillOpacity={0.14}
            />
            {m.anchoCm >= 140 &&
              drawLine(0, -hh + Math.min(24, m.fondoCm * 0.26), 0, hh - 2, '#334155', 1, undefined, 0.45)}
          </g>
        )}

        {(m.categoria === 'comoda' ||
          m.categoria === 'armario' ||
          m.categoria === 'mesilla' ||
          m.categoria === 'mueble_tv' ||
          m.categoria === 'electrodomestico') && (
          <g pointerEvents="none">
            {drawLine(-hw + 4, hh - 5, hw - 4, hh - 5, '#1e293b', 1.6, undefined, 0.65)}
            <polyline
              points={[mapLocalMueble(-5, hh - 1), mapLocalMueble(0, hh + 4), mapLocalMueble(5, hh - 1)]
                .map((p) => `${p.x},${p.y}`)
                .join(' ')}
              fill="none"
              stroke="#334155"
              strokeWidth={1.4}
              opacity={0.75}
            />
          </g>
        )}

        {m.categoria === 'estanteria' && (
          <g pointerEvents="none">
            {drawLine(-hw + 4, hh - 4, hw - 4, hh - 4, '#334155', 1.5, undefined, 0.7)}
            {drawLine(-hw + 5, 0, hw - 5, 0, '#334155', 1, '4 4', 0.45)}
          </g>
        )}

        {m.categoria === 'silla' && (
          <g pointerEvents="none">
            <polygon
              points={rectPts(-hw + 3, -hh + 2, m.anchoCm - 6, Math.max(6, m.fondoCm * 0.2))}
              fill="#1e293b"
              fillOpacity={0.28}
            />
          </g>
        )}

        {(m.categoria === 'mesa' || m.categoria === 'escritorio') && (
          <g pointerEvents="none">
            <polygon
              points={rectPts(
                -hw + 5,
                -hh + 5,
                Math.max(4, m.anchoCm - 10),
                Math.max(4, m.fondoCm - 10),
              )}
              fill="none"
              stroke="#334155"
              strokeWidth={0.9}
              opacity={0.35}
            />
            {m.categoria === 'escritorio' &&
              drawLine(-hw * 0.4, hh - 4, hw * 0.4, hh - 4, '#0f172a', 1.8, undefined, 0.5)}
          </g>
        )}

        <text
          x={pLabel.x}
          y={pLabel.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={visFontSize}
          fontWeight={700}
          fill={hayConflicto ? '#9f1239' : '#0f172a'}
          pointerEvents="none"
        >
          {label}
        </text>
      </g>
    );
  }

  // Renderizado dedicado como polígono continuo de 6 vértices para Sofá en L
  // (el hueco interior queda 100 % libre para colocar y seleccionar una mesa de centro)
  if (cfgSofa.esL) {
    const polyPts = getPoligonoMuebleLocal(m)
      .map((p) => `${p.x},${p.y}`)
      .join(' ');
    const fp = cfgSofa.fondoBrazoPrincipalCm;
    const as = cfgSofa.anchoBrazoSecundarioCm;
    const backD = Math.min(22, fp * 0.24, as * 0.24);
    const armW = Math.min(18, fp * 0.2, as * 0.2);
    const esIzq = cfgSofa.ladoBrazoL === 'izquierda';
    const lxLabel = esIzq ? (as - hw + hw) / 2 - hw * 0.08 : (hw - as - hw) / 2 + hw * 0.08;
    const lyLabel = -hh + backD + (fp - backD) / 2;

    // Divisiones sutiles de cojines en el tramo libre del brazo principal
    const tramoLibrePpal = Math.max(0, m.anchoCm - as - armW);
    const numCojPpal = tramoLibrePpal >= 120 ? 2 : 1;
    const xInicioLibre = esIzq ? -hw + as : -hw + armW;

    // División de cojín en el tramo saliente del brazo lateral (solo en rinconera)
    const saliente = Math.max(0, m.fondoCm - fp);

    return (
      <g transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
        <polygon
          points={polyPts}
          fill={m.colorHex || '#7E8F9F'}
          fillOpacity={0.9}
          stroke={stroke}
          strokeWidth={strokeW}
          strokeLinejoin="round"
        />

        {hayConflicto && (
          <polygon
            points={polyPts}
            fill="#fb7185"
            fillOpacity={0.22}
            stroke="#e11d48"
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}

        <g pointerEvents="none">
          {/* Respaldo principal trasero (-hh) */}
          <rect
            x={-hw + 2}
            y={-hh + 2}
            width={Math.max(4, m.anchoCm - 4)}
            height={backD}
            rx={3}
            fill="#0f172a"
            fillOpacity={0.2}
            stroke="#475569"
            strokeWidth={1}
          />

          {cfgSofa.respaldoEnBrazoL ? (
            <>
              {/* Respaldo continuo en el brazo lateral (estilo rinconera) */}
              <rect
                x={esIzq ? -hw + 2 : hw - backD - 2}
                y={-hh + backD + 1}
                width={backD}
                height={Math.max(4, m.fondoCm - backD - 3)}
                rx={3}
                fill="#0f172a"
                fillOpacity={0.2}
                stroke="#475569"
                strokeWidth={1}
              />
              {/* Reposabrazos en extremo del brazo principal */}
              <rect
                x={esIzq ? hw - armW - 2 : -hw + 2}
                y={-hh + backD + 2}
                width={armW}
                height={Math.max(4, fp - backD - 4)}
                rx={2.5}
                fill="#0f172a"
                fillOpacity={0.14}
              />
              {/* Reposabrazos en punta frontal del brazo lateral */}
              <rect
                x={esIzq ? -hw + backD + 2 : hw - as + 2}
                y={hh - armW - 2}
                width={Math.max(4, as - backD - 4)}
                height={armW}
                rx={2.5}
                fill="#0f172a"
                fillOpacity={0.14}
              />
            </>
          ) : (
            <>
              {/* Chaise longue: brazo saliente abierto sin respaldo lateral, con reposabrazos cortos */}
              <rect
                x={esIzq ? hw - armW - 2 : -hw + 2}
                y={-hh + backD + 2}
                width={armW}
                height={Math.max(4, fp - backD - 4)}
                rx={2.5}
                fill="#0f172a"
                fillOpacity={0.14}
              />
              <rect
                x={esIzq ? -hw + 2 : hw - armW - 2}
                y={-hh + backD + 2}
                width={armW}
                height={Math.max(4, fp - backD - 4)}
                rx={2.5}
                fill="#0f172a"
                fillOpacity={0.14}
              />
            </>
          )}

          {/* Líneas sutiles de cojines */}
          <line
            x1={esIzq ? -hw + as : hw - as}
            y1={-hh + backD + 2}
            x2={esIzq ? -hw + as : hw - as}
            y2={-hh + fp - 2}
            stroke="#334155"
            strokeWidth={1}
            opacity={0.45}
          />
          {numCojPpal > 1 && (
            <line
              x1={xInicioLibre + tramoLibrePpal / 2}
              y1={-hh + backD + 2}
              x2={xInicioLibre + tramoLibrePpal / 2}
              y2={-hh + fp - 2}
              stroke="#334155"
              strokeWidth={1}
              opacity={0.4}
            />
          )}
          <line
            x1={esIzq ? -hw + (cfgSofa.respaldoEnBrazoL ? backD + 2 : 3) : hw - as + 2}
            y1={-hh + fp}
            x2={esIzq ? -hw + as - 2 : hw - (cfgSofa.respaldoEnBrazoL ? backD + 2 : 3)}
            y2={-hh + fp}
            stroke="#334155"
            strokeWidth={1}
            strokeDasharray={cfgSofa.respaldoEnBrazoL ? undefined : '4 3'}
            opacity={0.45}
          />
          {cfgSofa.respaldoEnBrazoL && saliente >= 110 && (
            <line
              x1={esIzq ? -hw + backD + 2 : hw - as + 2}
              y1={-hh + fp + (saliente - armW) / 2}
              x2={esIzq ? -hw + as - 2 : hw - backD - 2}
              y2={-hh + fp + (saliente - armW) / 2}
              stroke="#334155"
              strokeWidth={1}
              opacity={0.4}
            />
          )}

          {/* Etiqueta corta centrada sobre el brazo principal */}
          <text
            x={lxLabel}
            y={lyLabel}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={fontSize}
            fontWeight={700}
            fill={hayConflicto ? '#9f1239' : '#0f172a'}
            transform={`rotate(${-rot} ${lxLabel} ${lyLabel})`}
          >
            {label}
          </text>
        </g>
      </g>
    );
  }

  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
      {/* Cuerpo principal */}
      <rect
        x={-hw}
        y={-hh}
        width={m.anchoCm}
        height={m.fondoCm}
        rx={m.categoria === 'sofa' || m.categoria === 'cama' ? 6 : 3}
        fill={m.colorHex || '#C8A98A'}
        fillOpacity={0.9}
        stroke={stroke}
        strokeWidth={strokeW}
      />

      {hayConflicto && (
        <rect
          x={-hw}
          y={-hh}
          width={m.anchoCm}
          height={m.fondoCm}
          rx={4}
          fill="#fb7185"
          fillOpacity={0.22}
          stroke="#e11d48"
          strokeWidth={2}
          strokeDasharray="6 4"
          pointerEvents="none"
        />
      )}

      {/* Icono arquitectónico según categoría (respaldo en -hh, frente en +hh) */}
      {m.categoria === 'cama' && (
        <g pointerEvents="none">
          {/* Cabecero */}
          <rect
            x={-hw}
            y={-hh}
            width={m.anchoCm}
            height={Math.min(14, m.fondoCm * 0.08)}
            rx={2}
            fill="#64748b"
            fillOpacity={0.55}
          />
          {/* Almohada(s) */}
          {m.anchoCm >= 115 ? (
            <>
              <rect
                x={-hw + m.anchoCm * 0.08}
                y={-hh + Math.min(18, m.fondoCm * 0.11)}
                width={m.anchoCm * 0.38}
                height={Math.min(34, m.fondoCm * 0.18)}
                rx={6}
                fill="#ffffff"
                fillOpacity={0.92}
                stroke="#94a3b8"
                strokeWidth={1}
              />
              <rect
                x={m.anchoCm * 0.04}
                y={-hh + Math.min(18, m.fondoCm * 0.11)}
                width={m.anchoCm * 0.38}
                height={Math.min(34, m.fondoCm * 0.18)}
                rx={6}
                fill="#ffffff"
                fillOpacity={0.92}
                stroke="#94a3b8"
                strokeWidth={1}
              />
            </>
          ) : (
            <rect
              x={-hw + m.anchoCm * 0.14}
              y={-hh + Math.min(18, m.fondoCm * 0.11)}
              width={m.anchoCm * 0.72}
              height={Math.min(32, m.fondoCm * 0.18)}
              rx={6}
              fill="#ffffff"
              fillOpacity={0.92}
              stroke="#94a3b8"
              strokeWidth={1}
            />
          )}
          {/* Línea de sábana/edredón */}
          <line
            x1={-hw + 4}
            y1={-hh + m.fondoCm * 0.38}
            x2={hw - 4}
            y2={-hh + m.fondoCm * 0.38}
            stroke="#64748b"
            strokeWidth={1.2}
            strokeDasharray="4 3"
            opacity={0.7}
          />
        </g>
      )}

      {m.categoria === 'sofa' && (
        <g pointerEvents="none">
          {/* Respaldo */}
          <rect
            x={-hw + 2}
            y={-hh + 2}
            width={m.anchoCm - 4}
            height={Math.min(22, m.fondoCm * 0.25)}
            rx={4}
            fill="#0f172a"
            fillOpacity={0.18}
            stroke="#475569"
            strokeWidth={1}
          />
          {/* Brazos */}
          <rect
            x={-hw + 2}
            y={-hh + 2}
            width={Math.min(18, m.anchoCm * 0.1)}
            height={m.fondoCm - 4}
            rx={3}
            fill="#0f172a"
            fillOpacity={0.14}
          />
          <rect
            x={hw - Math.min(18, m.anchoCm * 0.1) - 2}
            y={-hh + 2}
            width={Math.min(18, m.anchoCm * 0.1)}
            height={m.fondoCm - 4}
            rx={3}
            fill="#0f172a"
            fillOpacity={0.14}
          />
          {/* División de cojines */}
          {m.anchoCm >= 140 && (
            <line
              x1={0}
              y1={-hh + Math.min(24, m.fondoCm * 0.26)}
              x2={0}
              y2={hh - 2}
              stroke="#334155"
              strokeWidth={1}
              opacity={0.45}
            />
          )}
        </g>
      )}

      {(m.categoria === 'comoda' ||
        m.categoria === 'armario' ||
        m.categoria === 'mesilla' ||
        m.categoria === 'mueble_tv' ||
        m.categoria === 'electrodomestico') && (
        <g pointerEvents="none">
          {/* Doble línea frontal (+hh) indicando hacia dónde abren cajones o puertas */}
          <line
            x1={-hw + 4}
            y1={hh - 5}
            x2={hw - 4}
            y2={hh - 5}
            stroke="#1e293b"
            strokeWidth={1.6}
            opacity={0.65}
          />
          <polyline
            points={`-5,${hh - 1} 0,${hh + 4} 5,${hh - 1}`}
            fill="none"
            stroke="#334155"
            strokeWidth={1.4}
            opacity={0.75}
          />
        </g>
      )}

      {m.categoria === 'estanteria' && (
        <g pointerEvents="none">
          <line
            x1={-hw + 4}
            y1={hh - 4}
            x2={hw - 4}
            y2={hh - 4}
            stroke="#334155"
            strokeWidth={1.5}
            opacity={0.7}
          />
          <line
            x1={-hw + 5}
            y1={0}
            x2={hw - 5}
            y2={0}
            stroke="#334155"
            strokeWidth={1}
            strokeDasharray="4 4"
            opacity={0.45}
          />
        </g>
      )}

      {m.categoria === 'silla' && (
        <g pointerEvents="none">
          <rect
            x={-hw + 3}
            y={-hh + 2}
            width={m.anchoCm - 6}
            height={Math.max(6, m.fondoCm * 0.2)}
            rx={2}
            fill="#1e293b"
            fillOpacity={0.28}
          />
        </g>
      )}

      {(m.categoria === 'mesa' || m.categoria === 'escritorio') && (
        <g pointerEvents="none">
          <rect
            x={-hw + 5}
            y={-hh + 5}
            width={Math.max(4, m.anchoCm - 10)}
            height={Math.max(4, m.fondoCm - 10)}
            fill="none"
            stroke="#334155"
            strokeWidth={0.9}
            opacity={0.35}
          />
          {m.categoria === 'escritorio' && (
            <line
              x1={-hw * 0.4}
              y1={hh - 4}
              x2={hw * 0.4}
              y2={hh - 4}
              stroke="#0f172a"
              strokeWidth={1.8}
              opacity={0.5}
            />
          )}
        </g>
      )}

      {/* Etiqueta corta legible */}
      <text
        x={0}
        y={m.categoria === 'cama' ? hh * 0.28 : 0.5}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={fontSize}
        fontWeight={700}
        fill={hayConflicto ? '#9f1239' : '#0f172a'}
        transform={`rotate(${-rot} 0 ${m.categoria === 'cama' ? hh * 0.28 : 0.5})`}
        pointerEvents="none"
      >
        {label}
      </text>
    </g>
  );
}

function renderFlechaPuntaSvg(
  pts: Array<{ x: number; y: number }>,
  color: string,
  size = 11,
  key?: string,
) {
  if (pts.length < 2) return null;
  const pEnd = pts[pts.length - 1];
  let pPrev = pts[pts.length - 2];
  for (let i = pts.length - 2; i >= 0; i--) {
    if (Math.hypot(pEnd.x - pts[i].x, pEnd.y - pts[i].y) > 0.5) {
      pPrev = pts[i];
      break;
    }
  }
  const dx = pEnd.x - pPrev.x;
  const dy = pEnd.y - pPrev.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.1) return null;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const bx = pEnd.x - ux * size;
  const by = pEnd.y - uy * size;
  const w = size * 0.55;
  const d = `${pEnd.x},${pEnd.y} ${bx + px * w},${by + py * w} ${bx - px * w},${by - py * w}`;
  return <polygon key={key} points={d} fill={color} pointerEvents="none" />;
}

function renderPillEtiquetaEscalera(
  cx: number,
  cy: number,
  texto: string,
  fill: string,
  stroke: string,
  key: string,
) {
  const fontSize = 9.5;
  const padX = 5;
  const width = Math.max(36, texto.length * 6.2 + padX * 2);
  const height = 16;
  return (
    <g key={key} pointerEvents="none">
      <rect
        x={cx - width / 2}
        y={cy - height / 2}
        width={width}
        height={height}
        rx={4}
        fill={fill}
        fillOpacity={0.94}
        stroke={stroke}
        strokeWidth={1.1}
      />
      <text
        x={cx}
        y={cy + 0.5}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={fontSize}
        fontWeight={800}
        fill="#ffffff"
        letterSpacing="0.03em"
      >
        {texto}
      </text>
    </g>
  );
}

function renderEscaleraVisual2D(
  hab: Habitacion,
  esc: Escalera,
  seleccionada: boolean,
  bloquearDibujoPlano: boolean,
) {
  const geom = calcularGeometriaEscalera(esc, hab.alturaTechoCm);
  const pt = (p: { x: number; y: number }) =>
    puntoLocalRealAPlantaVisual(hab, p.x, p.y, bloquearDibujoPlano);
  const toPointsStr = (arr: Array<{ x: number; y: number }>) =>
    arr.map((q) => `${q.x},${q.y}`).join(' ');

  const huellaVis = geom.poligonoHuellaCompleta.map(pt);
  const colorPeldano = esc.colorPeldanosHex || '#C8A98A';
  const colorBarandilla = esc.colorBarandillaHex || '#334155';
  const esMixta = esc.modoSentido === 'sube_y_baja';
  const esSoloBaja = esc.modoSentido === 'baja';

  const barIzqVis = geom.barandillaIzq.map((p) => pt({ x: p.x, y: p.y }));
  const barDerVis = geom.barandillaDer.map((p) => pt({ x: p.x, y: p.y }));
  const mostrarBarIzq = esc.barandilla === 'izquierda' || esc.barandilla === 'ambas';
  const mostrarBarDer = esc.barandilla === 'derecha' || esc.barandilla === 'ambas';

  const lineaCompletaVis = geom.lineaMarchaCompleta.map(pt);
  const pEtiquetaUnicaVis = pt(geom.puntoEtiquetaUnica);
  const marchaSubeVis = geom.marchaSube.puntos.map(pt);
  const marchaBajaVis = geom.marchaBaja.puntos.map(pt);
  const pEtiSubeVis = pt(geom.marchaSube.etiquetaPos);
  const pEtiBajaVis = pt(geom.marchaBaja.etiquetaPos);

  return (
    <g>
      {/* Fondo del contorno exterior de la escalera */}
      <polygon
        points={toPointsStr(huellaVis)}
        fill="#f8fafc"
        fillOpacity={0.85}
        stroke={seleccionada ? '#0284c7' : '#334155'}
        strokeWidth={seleccionada ? 2.6 : 1.3}
      />

      {/* Peldaños y descansillos a escala */}
      {geom.piezas.map((pz, idx) => {
        const corners = [
          pt({ x: pz.rectLocalHab.x0, y: pz.rectLocalHab.y0 }),
          pt({ x: pz.rectLocalHab.x1, y: pz.rectLocalHab.y0 }),
          pt({ x: pz.rectLocalHab.x1, y: pz.rectLocalHab.y1 }),
          pt({ x: pz.rectLocalHab.x0, y: pz.rectLocalHab.y1 }),
        ];
        const esTramoBajada = esSoloBaja || (esMixta && !pz.esMitadSubida);
        const f1 = pt(pz.bordeFrontal[0]);
        const f2 = pt(pz.bordeFrontal[1]);
        const fillOpacity = pz.esDescansillo
          ? esTramoBajada
            ? 0.42
            : 0.72
          : esTramoBajada
            ? esMixta
              ? 0.45
              : 0.72
            : 0.88;

        return (
          <g key={`esc-pz-${esc.id}-${idx}`}>
            <polygon
              points={toPointsStr(corners)}
              fill={colorPeldano}
              fillOpacity={fillOpacity}
              stroke={esTramoBajada && esMixta ? '#6366f1' : '#475569'}
              strokeWidth={pz.esDescansillo ? 1 : 0.7}
              strokeDasharray={esTramoBajada && esMixta ? '4 3' : undefined}
              pointerEvents="all"
            />
            {!pz.esDescansillo && (
              <line
                x1={f1.x}
                y1={f1.y}
                x2={f2.x}
                y2={f2.y}
                stroke={esTramoBajada ? '#4338ca' : '#1e293b'}
                strokeWidth={esTramoBajada ? 1.1 : 1.3}
                strokeOpacity={esTramoBajada && esMixta ? 0.65 : 0.9}
                strokeDasharray={esTramoBajada ? '4 3' : undefined}
                pointerEvents="none"
              />
            )}
          </g>
        );
      })}

      {/* Barandillas laterales */}
      {mostrarBarIzq && barIzqVis.length >= 2 && (
        <polyline
          points={toPointsStr(barIzqVis)}
          fill="none"
          stroke={colorBarandilla}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}
      {mostrarBarDer && barDerVis.length >= 2 && (
        <polyline
          points={toPointsStr(barDerVis)}
          fill="none"
          stroke={colorBarandilla}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}

      {/* Borde exterior nítido y resaltado si está seleccionada */}
      <polygon
        points={toPointsStr(huellaVis)}
        fill="none"
        stroke={seleccionada ? '#0284c7' : '#334155'}
        strokeWidth={seleccionada ? 3 : 1.4}
        strokeDasharray={esSoloBaja ? '6 3' : undefined}
        pointerEvents="none"
      />

      {/* Líneas de marcha, flechas, línea de corte y etiquetas siempre horizontales */}
      {esMixta ? (
        <g pointerEvents="none">
          {/* Línea doble diagonal de corte arquitectónica */}
          {geom.lineasCorteDiagonal.map((seg, i) => {
            const c1 = pt(seg[0]);
            const c2 = pt(seg[1]);
            return (
              <g key={`corte-${esc.id}-${i}`}>
                <line
                  x1={c1.x}
                  y1={c1.y}
                  x2={c2.x}
                  y2={c2.y}
                  stroke="#ffffff"
                  strokeWidth={3.6}
                  strokeLinecap="round"
                />
                <line
                  x1={c1.x}
                  y1={c1.y}
                  x2={c2.x}
                  y2={c2.y}
                  stroke="#0f172a"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Tramo que sube (trazo continuo) */}
          {marchaSubeVis.length >= 2 && (
            <>
              <polyline
                points={toPointsStr(marchaSubeVis)}
                fill="none"
                stroke="#0f172a"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={marchaSubeVis[0].x}
                cy={marchaSubeVis[0].y}
                r={3.6}
                fill="#0f172a"
                stroke="#ffffff"
                strokeWidth={1}
              />
              {renderFlechaPuntaSvg(marchaSubeVis, '#0f172a', 10, `arrow-up-${esc.id}`)}
            </>
          )}

          {/* Tramo que baja (trazo discontinuo en índigo) */}
          {marchaBajaVis.length >= 2 && (
            <>
              <polyline
                points={toPointsStr(marchaBajaVis)}
                fill="none"
                stroke="#4338ca"
                strokeWidth={1.9}
                strokeDasharray="6 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={marchaBajaVis[0].x}
                cy={marchaBajaVis[0].y}
                r={3.4}
                fill="#4338ca"
                stroke="#ffffff"
                strokeWidth={1}
              />
              {renderFlechaPuntaSvg(marchaBajaVis, '#4338ca', 10, `arrow-dn-${esc.id}`)}
            </>
          )}

          {renderPillEtiquetaEscalera(
            pEtiSubeVis.x,
            pEtiSubeVis.y,
            geom.marchaSube.texto,
            '#0f172a',
            '#ffffff',
            `pill-up-${esc.id}`,
          )}
          {renderPillEtiquetaEscalera(
            pEtiBajaVis.x,
            pEtiBajaVis.y,
            geom.marchaBaja.texto,
            '#4338ca',
            '#e0e7ff',
            `pill-dn-${esc.id}`,
          )}
        </g>
      ) : (
        <g pointerEvents="none">
          {lineaCompletaVis.length >= 2 && (
            <>
              <polyline
                points={toPointsStr(lineaCompletaVis)}
                fill="none"
                stroke={esSoloBaja ? '#4338ca' : '#0f172a'}
                strokeWidth={2.2}
                strokeDasharray={esSoloBaja ? '7 4' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={lineaCompletaVis[0].x}
                cy={lineaCompletaVis[0].y}
                r={4}
                fill={esSoloBaja ? '#4338ca' : '#0f172a'}
                stroke="#ffffff"
                strokeWidth={1.2}
              />
              {renderFlechaPuntaSvg(
                lineaCompletaVis,
                esSoloBaja ? '#4338ca' : '#0f172a',
                11,
                `arrow-${esc.id}`,
              )}
            </>
          )}
          {renderPillEtiquetaEscalera(
            pEtiquetaUnicaVis.x,
            pEtiquetaUnicaVis.y,
            esSoloBaja ? 'BAJA' : 'SUBE',
            esSoloBaja ? '#4338ca' : '#0f172a',
            esSoloBaja ? '#e0e7ff' : '#ffffff',
            `pill-${esc.id}`,
          )}
        </g>
      )}
    </g>
  );
}

export const Planta2DView: React.FC<Planta2DViewProps> = ({
  planta,
  habitacionSeleccionadaId,
  onSeleccionarHabitacion,
  onActualizarHabitacion,
  orientacionNorteGrados,
  onCambiarOrientacion,
  bloquearDibujoPlano,
  onToggleBloquearDibujoPlano,
  onAsegurarBloqueoDibujoPlano,
  elementoSeleccionado,
  onSeleccionarElemento,
  mostrarMuebles,
  onToggleMostrarMuebles,
  onEnfocarMedida,
  onInicioInteraccion,
  onFinInteraccion,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [svgSizePx, setSvgSizePx] = useState({ w: 800, h: 600 });
  const [mostrarCotas, setMostrarCotas] = useState(true);
  const [controlNorteAbierto, setControlNorteAbierto] = useState(false);
  const [gradosInput, setGradosInput] = useState(String(orientacionNorteGrados));
  const [arrastrandoHuecoId, setArrastrandoHuecoId] = useState<string | null>(null);
  const [tooltipArrastre, setTooltipArrastre] = useState<TooltipArrastre | null>(null);
  const [paneando, setPaneando] = useState(false);
  const [cotaHover, setCotaHover] = useState<string | null>(null);
  const [modoMoverHabitaciones, setModoMoverHabitaciones] = useState(false);
  const [modoAjusteVisual, setModoAjusteVisual] = useState(false);
  const [arrastrandoAjusteVisual, setArrastrandoAjusteVisual] = useState(false);
  const [arrastrandoHabId, setArrastrandoHabId] = useState<string | null>(null);
  const [guiasSnap, setGuiasSnap] = useState<{ x: GuiaSnap | null; y: GuiaSnap | null }>({
    x: null,
    y: null,
  });
  const dragHabRef = useRef<DragHabitacionState | null>(null);
  const dragMuebleRef = useRef<DragMuebleState | null>(null);
  const dragEscaleraRef = useRef<DragEscaleraState | null>(null);
  const dragAjusteVisualRef = useRef<DragAjusteVisualState | null>(null);
  const prevBloquearRef = useRef<boolean>(bloquearDibujoPlano);
  const [arrastrandoMuebleId, setArrastrandoMuebleId] = useState<string | null>(null);
  const [arrastrandoEscaleraId, setArrastrandoEscaleraId] = useState<string | null>(null);

  useEffect(() => {
    setGradosInput(String(orientacionNorteGrados));
  }, [orientacionNorteGrados]);

  // Si el usuario desactiva manualmente «Bloquear dibujo», salir también de «Ajustar dibujo (visual)»
  useEffect(() => {
    if (prevBloquearRef.current && !bloquearDibujoPlano && modoAjusteVisual) {
      setModoAjusteVisual(false);
      setArrastrandoAjusteVisual(false);
      dragAjusteVisualRef.current = null;
      setGuiasSnap({ x: null, y: null });
    }
    prevBloquearRef.current = bloquearDibujoPlano;
  }, [bloquearDibujoPlano, modoAjusteVisual]);

  useEffect(() => {
    const el = svgRef.current ?? containerRef.current;
    if (!el) return;
    const actualizarTamano = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSvgSizePx({ w: rect.width, h: rect.height });
      }
    };
    actualizarTamano();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(actualizarTamano);
    ro.observe(el);
    return () => ro.disconnect();
  }, [planta.habitaciones.length]);

  const bounds = useMemo(
    () => calcularBoundsPlanta(planta.habitaciones, bloquearDibujoPlano),
    [planta.habitaciones, bloquearDibujoPlano],
  );

  const calcularViewBoxInicial = useCallback((): ViewBoxState => {
    const pad = 110;
    const w = Math.max(300, bounds.maxX - bounds.minX) + pad * 2;
    const h = Math.max(300, bounds.maxY - bounds.minY) + pad * 2;
    return {
      x: bounds.minX - pad,
      y: bounds.minY - pad,
      w,
      h,
    };
  }, [bounds]);

  const calcularViewBoxInicialRef = useRef(calcularViewBoxInicial);
  calcularViewBoxInicialRef.current = calcularViewBoxInicial;

  const [viewBox, setViewBox] = useState<ViewBoxState>(calcularViewBoxInicial);

  // Resetear cámara y arrastres únicamente al cambiar de planta (evita saltos al estirar/mover vecinas)
  useEffect(() => {
    setViewBox(calcularViewBoxInicialRef.current());
    setGuiasSnap({ x: null, y: null });
    setArrastrandoHabId(null);
    setArrastrandoAjusteVisual(false);
    dragHabRef.current = null;
    dragAjusteVisualRef.current = null;
  }, [planta.id]);

  const bloquearInteraccionElementos = modoMoverHabitaciones || modoAjusteVisual;

  const habitacionSeleccionada = useMemo(
    () => planta.habitaciones.find((h) => h.id === habitacionSeleccionadaId) ?? null,
    [planta.habitaciones, habitacionSeleccionadaId],
  );

  const paredesCompartidas = useMemo(
    () => detectarParedesCompartidas(planta.habitaciones, bloquearDibujoPlano),
    [planta.habitaciones, bloquearDibujoPlano],
  );

  const huecosEfectivosPorHab = useMemo(() => {
    const mapa = new Map<
      string,
      { puertas: PuertaEfectiva[]; ventanas: VentanaEfectiva[] }
    >();
    for (const h of planta.habitaciones) {
      mapa.set(
        h.id,
        obtenerHuecosEfectivosHabitacion(
          h,
          planta.habitaciones,
          paredesCompartidas,
          bloquearDibujoPlano,
        ),
      );
    }
    return mapa;
  }, [planta.habitaciones, paredesCompartidas, bloquearDibujoPlano]);

  const idsOrigenEnSeleccionada = useMemo(() => {
    const set = new Set<string>();
    if (!habitacionSeleccionada) return set;
    const ef = huecosEfectivosPorHab.get(habitacionSeleccionada.id);
    if (!ef) return set;
    for (const p of ef.puertas) {
      if (p.esCompartida) set.add(`${p.habitacionOrigenId}:${p.huecoOrigenId}`);
    }
    for (const v of ef.ventanas) {
      if (v.esCompartida) set.add(`${v.habitacionOrigenId}:${v.huecoOrigenId}`);
    }
    return set;
  }, [habitacionSeleccionada, huecosEfectivosPorHab]);

  const actualizarHuecoOrigenDesdeVecina = useCallback(
    (
      tipo: 'puerta' | 'ventana',
      habOrigenId: string,
      huecoOrigenId: string,
      paredOrigen: IdPared,
      paredVecina: IdPared,
      posVecinaReal: number,
      anchoReal: number,
    ) => {
      if (!habitacionSeleccionada) return;
      const habOrigen = planta.habitaciones.find((h) => h.id === habOrigenId);
      if (!habOrigen) return;
      const match = obtenerParedesCompartidasDePared(
        habOrigen.id,
        paredOrigen,
        paredesCompartidas,
      ).find(
        (m) => m.vecinaId === habitacionSeleccionada.id && m.paredVecina === paredVecina,
      );
      if (!match) return;

      const nuevaPosOrigen = convertirPosicionVecinaAOrigen(
        habOrigen,
        paredOrigen,
        habitacionSeleccionada,
        paredVecina,
        posVecinaReal,
        anchoReal,
        match,
        bloquearDibujoPlano,
      );

      if (tipo === 'puerta') {
        const actual = habOrigen.puertas.find((p) => p.id === huecoOrigenId);
        if (actual && (actual.posicionCm !== nuevaPosOrigen || actual.anchoCm !== anchoReal)) {
          onActualizarHabitacion({
            ...habOrigen,
            puertas: habOrigen.puertas.map((p) =>
              p.id === huecoOrigenId
                ? { ...p, posicionCm: nuevaPosOrigen, anchoCm: anchoReal }
                : p,
            ),
          });
        }
      } else {
        const actual = habOrigen.ventanas.find((v) => v.id === huecoOrigenId);
        if (actual && (actual.posicionCm !== nuevaPosOrigen || actual.anchoCm !== anchoReal)) {
          onActualizarHabitacion({
            ...habOrigen,
            ventanas: habOrigen.ventanas.map((v) =>
              v.id === huecoOrigenId
                ? { ...v, posicionCm: nuevaPosOrigen, anchoCm: anchoReal }
                : v,
            ),
          });
        }
      }
    },
    [
      habitacionSeleccionada,
      planta.habitaciones,
      paredesCompartidas,
      bloquearDibujoPlano,
      onActualizarHabitacion,
    ],
  );

  // --- PRIORIDADES 0 y 1: Redimensionado y arrastre de elementos de la habitación seleccionada ---
  const dragHuecoRef = useRef<DragHuecoState | null>(null);
  const resizeHuecoRef = useRef<ResizeHueco2DState | null>(null);
  const resizeElemRef = useRef<ResizeElem2DState | null>(null);

  const actualizarTooltipDesdeSvg = useCallback(
    (svgX: number, svgY: number, datosTip: Omit<TooltipArrastre, 'left' | 'top'>) => {
      if (!svgRef.current || !containerRef.current) return;
      const screen = svgCmAPantallaContenedor(svgRef.current, containerRef.current, svgX, svgY);
      if (!screen) return;
      const cw = containerRef.current.clientWidth;
      const left = Math.max(115, Math.min(cw - 115, screen.left));
      const top = Math.max(54, screen.top - 56);
      setTooltipArrastre({ left, top, ...datosTip });
    },
    [],
  );

  const handleHuecoPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    tipo: 'puerta' | 'ventana',
    id: string,
    pared: IdPared,
    posicionCm: number,
    anchoCm: number,
    altoCm: number,
    metaCompartida?: {
      esCompartida: true;
      habitacionOrigenId: string;
      huecoOrigenId: string;
      paredOrigen: IdPared;
    },
  ) => {
    if (!habitacionSeleccionada) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    onSeleccionarElemento({ habitacionId: habitacionSeleccionada.id, tipo, id });
    onInicioInteraccion?.();

    dragHuecoRef.current = {
      tipo,
      id,
      pointerId: e.pointerId,
      paredActual: pared,
      anchoCm,
      altoCm,
      ...(metaCompartida ?? {}),
    };
    setArrastrandoHuecoId(id);

    const wallLen = longitudParedCm(habitacionSeleccionada, pared);
    const der = Math.max(0, Math.round(wallLen - posicionCm - anchoCm));
    const centro = centroHuecoEnPlantaSvg(
      habitacionSeleccionada,
      pared,
      posicionCm,
      anchoCm,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(centro.x, centro.y, {
      modo: 'mover',
      izqCm: Math.round(posicionCm),
      derCm: der,
      pared,
    });
  };

  const handleHuecoPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragHuecoRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !habitacionSeleccionada || !svgRef.current) {
      return;
    }
    e.stopPropagation();

    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    if (drag.esCompartida && drag.habitacionOrigenId && drag.huecoOrigenId && drag.paredOrigen) {
      // Mantener el arrastre de huecos compartidos sobre la propia pared compartida
      const segVecina = obtenerSegmentoParedPorId(
        habitacionSeleccionada,
        drag.paredActual,
        bloquearDibujoPlano,
      );
      const factor = segVecina.longitudCm / Math.max(1, longitudParedCm(habitacionSeleccionada, drag.paredActual));
      const centroVis = (pt.x - segVecina.x1) * segVecina.ux + (pt.y - segVecina.y1) * segVecina.uy;
      const centroReal = factor > 0 ? centroVis / factor : centroVis;
      const wallLen = longitudParedCm(habitacionSeleccionada, drag.paredActual);
      const maxPos = Math.max(0, wallLen - drag.anchoCm);
      const posVecina = Math.max(
        0,
        Math.min(Math.round(maxPos), Math.round(centroReal - drag.anchoCm / 2)),
      );
      const der = Math.max(0, Math.round(wallLen - posVecina - drag.anchoCm));

      actualizarHuecoOrigenDesdeVecina(
        drag.tipo,
        drag.habitacionOrigenId,
        drag.huecoOrigenId,
        drag.paredOrigen,
        drag.paredActual,
        posVecina,
        drag.anchoCm,
      );

      const centro = puntoEnSegmento(segVecina, (posVecina + drag.anchoCm / 2) * factor);
      actualizarTooltipDesdeSvg(centro.x, centro.y, {
        modo: 'mover',
        izqCm: posVecina,
        derCm: der,
        pared: drag.paredActual,
      });
      return;
    }

    const proy = proyectarHuecoEnParedes(
      habitacionSeleccionada,
      pt.x,
      pt.y,
      drag.anchoCm,
      drag.paredActual,
      bloquearDibujoPlano,
    );

    if (proy.bloqueadaPorAbierta) {
      const actual =
        drag.tipo === 'puerta'
          ? habitacionSeleccionada.puertas.find((p) => p.id === drag.id)
          : habitacionSeleccionada.ventanas.find((v) => v.id === drag.id);
      if (actual) {
        const wallLen = longitudParedCm(habitacionSeleccionada, actual.pared);
        const der = Math.max(0, Math.round(wallLen - actual.posicionCm - actual.anchoCm));
        const centro = centroHuecoEnPlantaSvg(
          habitacionSeleccionada,
          actual.pared,
          actual.posicionCm,
          actual.anchoCm,
          bloquearDibujoPlano,
        );
        actualizarTooltipDesdeSvg(centro.x, centro.y, {
          modo: 'mover',
          izqCm: Math.round(actual.posicionCm),
          derCm: der,
          pared: actual.pared,
          avisoAbierta: proy.paredIntentada,
        });
      }
      return;
    }

    drag.paredActual = proy.pared;

    if (drag.tipo === 'puerta') {
      const actual = habitacionSeleccionada.puertas.find((p) => p.id === drag.id);
      if (actual && (actual.pared !== proy.pared || actual.posicionCm !== proy.posicionCm)) {
        onActualizarHabitacion({
          ...habitacionSeleccionada,
          puertas: habitacionSeleccionada.puertas.map((p) =>
            p.id === drag.id ? { ...p, pared: proy.pared, posicionCm: proy.posicionCm } : p,
          ),
        });
      }
    } else {
      const actual = habitacionSeleccionada.ventanas.find((v) => v.id === drag.id);
      if (actual && (actual.pared !== proy.pared || actual.posicionCm !== proy.posicionCm)) {
        onActualizarHabitacion({
          ...habitacionSeleccionada,
          ventanas: habitacionSeleccionada.ventanas.map((v) =>
            v.id === drag.id ? { ...v, pared: proy.pared, posicionCm: proy.posicionCm } : v,
          ),
        });
      }
    }

    actualizarTooltipDesdeSvg(proy.centroSvg.x, proy.centroSvg.y, {
      modo: 'mover',
      izqCm: proy.posicionCm,
      derCm: proy.distanciaDerechaCm,
      pared: proy.pared,
    });
  };

  const handleHuecoPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragHuecoRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragHuecoRef.current = null;
    setArrastrandoHuecoId(null);
    setTooltipArrastre(null);
    onFinInteraccion?.();
  };

  // --- PRIORIDAD 0A: Tiradores de extremos de puerta/ventana seleccionada en Planta 2D ---
  const handleResizeHuecoDown = (
    e: React.PointerEvent<SVGGElement>,
    tipo: 'puerta' | 'ventana',
    id: string,
    pared: IdPared,
    extremo: 'izquierda' | 'derecha',
    posInicial: number,
    anchoInicial: number,
    altoCm: number,
    metaCompartida?: {
      esCompartida: true;
      habitacionOrigenId: string;
      huecoOrigenId: string;
      paredOrigen: IdPared;
    },
  ) => {
    if (!habitacionSeleccionada) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onInicioInteraccion?.();

    resizeHuecoRef.current = {
      tipo,
      id,
      pared,
      extremo,
      posInicial,
      anchoInicial,
      altoCm,
      minW: tipo === 'puerta' ? 40 : 30,
      pointerId: e.pointerId,
      ...(metaCompartida ?? {}),
    };
    setArrastrandoHuecoId(id);

    const wallLen = longitudParedCm(habitacionSeleccionada, pared);
    const centro = centroHuecoEnPlantaSvg(
      habitacionSeleccionada,
      pared,
      posInicial,
      anchoInicial,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(centro.x, centro.y, {
      modo: 'redimensionar_hueco',
      anchoCm: Math.round(anchoInicial),
      altoOFondoCm: Math.round(altoCm),
      izqCm: Math.round(posInicial),
      derCm: Math.max(0, Math.round(wallLen - posInicial - anchoInicial)),
      pared,
    });
  };

  const handleResizeHuecoMove = (e: React.PointerEvent<SVGGElement>) => {
    const rs = resizeHuecoRef.current;
    if (!rs || rs.pointerId !== e.pointerId || !habitacionSeleccionada || !svgRef.current) return;
    e.stopPropagation();
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const res = redimensionarHuecoEnPlanta2D(
      habitacionSeleccionada,
      rs.pared,
      rs.posInicial,
      rs.anchoInicial,
      rs.extremo,
      pt.x,
      pt.y,
      rs.minW,
      bloquearDibujoPlano,
    );

    if (rs.esCompartida && rs.habitacionOrigenId && rs.huecoOrigenId && rs.paredOrigen) {
      actualizarHuecoOrigenDesdeVecina(
        rs.tipo,
        rs.habitacionOrigenId,
        rs.huecoOrigenId,
        rs.paredOrigen,
        rs.pared,
        res.posicionCm,
        res.anchoCm,
      );
    } else if (rs.tipo === 'puerta') {
      onActualizarHabitacion({
        ...habitacionSeleccionada,
        puertas: habitacionSeleccionada.puertas.map((p) =>
          p.id === rs.id ? { ...p, posicionCm: res.posicionCm, anchoCm: res.anchoCm } : p,
        ),
      });
    } else {
      onActualizarHabitacion({
        ...habitacionSeleccionada,
        ventanas: habitacionSeleccionada.ventanas.map((v) =>
          v.id === rs.id ? { ...v, posicionCm: res.posicionCm, anchoCm: res.anchoCm } : v,
        ),
      });
    }

    const centro = centroHuecoEnPlantaSvg(
      habitacionSeleccionada,
      rs.pared,
      res.posicionCm,
      res.anchoCm,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(centro.x, centro.y, {
      modo: 'redimensionar_hueco',
      anchoCm: res.anchoCm,
      altoOFondoCm: Math.round(rs.altoCm),
      izqCm: res.posicionCm,
      derCm: res.distanciaDerechaCm,
      pared: rs.pared,
    });
  };

  const handleResizeHuecoUp = (e: React.PointerEvent<SVGGElement>) => {
    const rs = resizeHuecoRef.current;
    if (!rs || rs.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resizeHuecoRef.current = null;
    setArrastrandoHuecoId(null);
    setTooltipArrastre(null);
    onFinInteraccion?.();
  };

  // --- PRIORIDAD 0B: Tiradores de 4 esquinas de elemento arquitectónico en Planta 2D ---
  const handleResizeElemDown = (
    e: React.PointerEvent<SVGGElement>,
    el: ElementoArquitectonico,
    esquina: EsquinaResize,
  ) => {
    if (!habitacionSeleccionada) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onInicioInteraccion?.();

    resizeElemRef.current = {
      id: el.id,
      elInicial: el,
      esquina,
      pointerId: e.pointerId,
    };
    setArrastrandoHuecoId(el.id);

    const isV = elementoEsVerticalEnPlanta(habitacionSeleccionada, el);
    const w = isV ? el.fondoCm : el.anchoCm;
    const tipVis = puntoLocalRealAPlantaVisual(
      habitacionSeleccionada,
      el.x + w / 2,
      el.y,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(tipVis.x, tipVis.y, {
      modo: 'redimensionar_elem',
      anchoCm: Math.round(el.anchoCm),
      altoOFondoCm: Math.round(el.fondoCm),
    });
  };

  const handleResizeElemMove = (e: React.PointerEvent<SVGGElement>) => {
    const rs = resizeElemRef.current;
    if (!rs || rs.pointerId !== e.pointerId || !habitacionSeleccionada || !svgRef.current) return;
    e.stopPropagation();
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const res = redimensionarElementoEnPlanta2D(
      habitacionSeleccionada,
      rs.elInicial,
      rs.esquina,
      pt.x,
      pt.y,
      10,
      bloquearDibujoPlano,
    );

    onActualizarHabitacion({
      ...habitacionSeleccionada,
      elementosArquitectonicos: habitacionSeleccionada.elementosArquitectonicos.map((el) =>
        el.id === rs.id ? { ...el, ...res } : el,
      ),
    });

    const isV = elementoEsVerticalEnPlanta(habitacionSeleccionada, rs.elInicial);
    const w = isV ? res.fondoCm : res.anchoCm;
    const tipVis = puntoLocalRealAPlantaVisual(
      habitacionSeleccionada,
      res.x + w / 2,
      res.y,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(tipVis.x, tipVis.y, {
      modo: 'redimensionar_elem',
      anchoCm: res.anchoCm,
      altoOFondoCm: res.fondoCm,
    });
  };

  const handleResizeElemUp = (e: React.PointerEvent<SVGGElement>) => {
    const rs = resizeElemRef.current;
    if (!rs || rs.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resizeElemRef.current = null;
    setArrastrandoHuecoId(null);
    setTooltipArrastre(null);
    onFinInteraccion?.();
  };

  // --- PRIORIDAD 1B: Arrastre táctil/ratón de muebles con snap 8 cm ---
  const handleMueblePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    hab: Habitacion,
    m: Mueble,
  ) => {
    if (bloquearInteraccionElementos || !svgRef.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    if (hab.id !== habitacionSeleccionadaId) {
      onSeleccionarHabitacion(hab.id);
    }
    onSeleccionarElemento({ habitacionId: hab.id, tipo: 'mueble', id: m.id });
    onInicioInteraccion?.();

    const ptReal = puntoPlantaVisualALocalReal(hab, pt.x, pt.y, bloquearDibujoPlano);
    dragMuebleRef.current = {
      habId: hab.id,
      muebleId: m.id,
      pointerId: e.pointerId,
      grabOffsetX: ptReal.x - m.xCm,
      grabOffsetY: ptReal.y - m.yCm,
    };
    setArrastrandoMuebleId(m.id);
    setGuiasSnap({ x: null, y: null });

    const efDown = huecosEfectivosPorHab.get(hab.id);
    const conf = detectarConflictosMueble(
      hab,
      m,
      efDown
        ? {
            puertas: efDown.puertas.filter((p) => p.esCompartida),
            ventanas: efDown.ventanas.filter((v) => v.esCompartida),
          }
        : undefined,
    );
    const tipVis = puntoLocalRealAPlantaVisual(
      hab,
      m.xCm + m.anchoCm / 2,
      m.yCm,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(tipVis.x, tipVis.y, {
      modo: 'mover_mueble',
      nombreHab: m.nombre,
      anchoCm: m.anchoCm,
      altoOFondoCm: m.fondoCm,
      xCm: Math.round(m.xCm),
      yCm: Math.round(m.yCm),
      snapped: false,
      avisoConflicto: conf.mensajes[0],
    });
  };

  const handleMueblePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragMuebleRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !svgRef.current) return;
    e.stopPropagation();
    const hab = planta.habitaciones.find((h) => h.id === drag.habId);
    if (!hab) return;
    const mueble = hab.muebles.find((item) => item.id === drag.muebleId);
    if (!mueble) return;

    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const ptReal = puntoPlantaVisualALocalReal(hab, pt.x, pt.y, bloquearDibujoPlano);
    const rawXCm = ptReal.x - drag.grabOffsetX;
    const rawYCm = ptReal.y - drag.grabOffsetY;
    const snap = calcularSnapMueble2D(hab, mueble, rawXCm, rawYCm, 8);

    const guiaXVis: GuiaSnap | null = snap.guiaX
      ? {
          coord: puntoLocalRealAPlantaVisual(hab, snap.guiaX.coord - hab.x, 0, bloquearDibujoPlano).x,
          inicio: puntoLocalRealAPlantaVisual(hab, 0, snap.guiaX.inicio - hab.y, bloquearDibujoPlano).y,
          fin: puntoLocalRealAPlantaVisual(hab, 0, snap.guiaX.fin - hab.y, bloquearDibujoPlano).y,
        }
      : null;
    const guiaYVis: GuiaSnap | null = snap.guiaY
      ? {
          coord: puntoLocalRealAPlantaVisual(hab, 0, snap.guiaY.coord - hab.y, bloquearDibujoPlano).y,
          inicio: puntoLocalRealAPlantaVisual(hab, snap.guiaY.inicio - hab.x, 0, bloquearDibujoPlano).x,
          fin: puntoLocalRealAPlantaVisual(hab, snap.guiaY.fin - hab.x, 0, bloquearDibujoPlano).x,
        }
      : null;
    setGuiasSnap({ x: guiaXVis, y: guiaYVis });

    const actualizado: Mueble = { ...mueble, xCm: snap.xCm, yCm: snap.yCm };
    const habActualizada: Habitacion = {
      ...hab,
      muebles: hab.muebles.map((item) => (item.id === drag.muebleId ? actualizado : item)),
    };
    onActualizarHabitacion(habActualizada);

    const efMove = huecosEfectivosPorHab.get(hab.id);
    const conf = detectarConflictosMueble(
      habActualizada,
      actualizado,
      efMove
        ? {
            puertas: efMove.puertas.filter((p) => p.esCompartida),
            ventanas: efMove.ventanas.filter((v) => v.esCompartida),
          }
        : undefined,
    );
    const tipVis = puntoLocalRealAPlantaVisual(
      hab,
      actualizado.xCm + actualizado.anchoCm / 2,
      actualizado.yCm,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(tipVis.x, tipVis.y, {
      modo: 'mover_mueble',
      nombreHab: actualizado.nombre,
      anchoCm: actualizado.anchoCm,
      altoOFondoCm: actualizado.fondoCm,
      xCm: actualizado.xCm,
      yCm: actualizado.yCm,
      snapped: snap.snappedX || snap.snappedY,
      avisoConflicto: conf.mensajes[0],
    });
  };

  const handleMueblePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragMuebleRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragMuebleRef.current = null;
    setArrastrandoMuebleId(null);
    setGuiasSnap({ x: null, y: null });
    setTooltipArrastre(null);
    onFinInteraccion?.();
  };

  // --- PRIORIDAD 1C: Arrastre táctil/ratón de escaleras paramétricas con snap 8 cm ---
  const handleEscaleraPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    hab: Habitacion,
    esc: Escalera,
  ) => {
    if (bloquearInteraccionElementos || !svgRef.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    if (hab.id !== habitacionSeleccionadaId) {
      onSeleccionarHabitacion(hab.id);
    }
    onSeleccionarElemento({ habitacionId: hab.id, tipo: 'escalera', id: esc.id });
    onInicioInteraccion?.();

    const ptReal = puntoPlantaVisualALocalReal(hab, pt.x, pt.y, bloquearDibujoPlano);
    dragEscaleraRef.current = {
      habId: hab.id,
      escaleraId: esc.id,
      pointerId: e.pointerId,
      grabOffsetX: ptReal.x - esc.xCm,
      grabOffsetY: ptReal.y - esc.yCm,
    };
    setArrastrandoEscaleraId(esc.id);
    setGuiasSnap({ x: null, y: null });

    const tipVis = puntoLocalRealAPlantaVisual(
      hab,
      esc.xCm + esc.anchoCm / 2,
      esc.yCm,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(tipVis.x, tipVis.y, {
      modo: 'mover_escalera',
      nombreHab: esc.nombre,
      anchoCm: esc.anchoCm,
      altoOFondoCm: esc.largoCm,
      xCm: Math.round(esc.xCm),
      yCm: Math.round(esc.yCm),
      snapped: false,
    });
  };

  const handleEscaleraPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragEscaleraRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !svgRef.current) return;
    e.stopPropagation();
    const hab = planta.habitaciones.find((h) => h.id === drag.habId);
    if (!hab) return;
    const escaleras = hab.escaleras ?? [];
    const esc = escaleras.find((item) => item.id === drag.escaleraId);
    if (!esc) return;

    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const ptReal = puntoPlantaVisualALocalReal(hab, pt.x, pt.y, bloquearDibujoPlano);
    const rawXCm = ptReal.x - drag.grabOffsetX;
    const rawYCm = ptReal.y - drag.grabOffsetY;
    const snap = calcularSnapEscalera2D(hab, esc, rawXCm, rawYCm, 8);

    const guiaXVis: GuiaSnap | null = snap.guiaX
      ? {
          coord: puntoLocalRealAPlantaVisual(hab, snap.guiaX.coord - hab.x, 0, bloquearDibujoPlano).x,
          inicio: puntoLocalRealAPlantaVisual(hab, 0, snap.guiaX.inicio - hab.y, bloquearDibujoPlano).y,
          fin: puntoLocalRealAPlantaVisual(hab, 0, snap.guiaX.fin - hab.y, bloquearDibujoPlano).y,
        }
      : null;
    const guiaYVis: GuiaSnap | null = snap.guiaY
      ? {
          coord: puntoLocalRealAPlantaVisual(hab, 0, snap.guiaY.coord - hab.y, bloquearDibujoPlano).y,
          inicio: puntoLocalRealAPlantaVisual(hab, snap.guiaY.inicio - hab.x, 0, bloquearDibujoPlano).x,
          fin: puntoLocalRealAPlantaVisual(hab, snap.guiaY.fin - hab.x, 0, bloquearDibujoPlano).x,
        }
      : null;
    setGuiasSnap({ x: guiaXVis, y: guiaYVis });

    const actualizada: Escalera = { ...esc, xCm: snap.xCm, yCm: snap.yCm };
    const habActualizada: Habitacion = {
      ...hab,
      escaleras: escaleras.map((item) => (item.id === drag.escaleraId ? actualizada : item)),
    };
    onActualizarHabitacion(habActualizada);

    const tipVis = puntoLocalRealAPlantaVisual(
      hab,
      actualizada.xCm + actualizada.anchoCm / 2,
      actualizada.yCm,
      bloquearDibujoPlano,
    );
    actualizarTooltipDesdeSvg(tipVis.x, tipVis.y, {
      modo: 'mover_escalera',
      nombreHab: actualizada.nombre,
      anchoCm: actualizada.anchoCm,
      altoOFondoCm: actualizada.largoCm,
      xCm: actualizada.xCm,
      yCm: actualizada.yCm,
      snapped: snap.snappedX || snap.snappedY,
    });
  };

  const handleEscaleraPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragEscaleraRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragEscaleraRef.current = null;
    setArrastrandoEscaleraId(null);
    setGuiasSnap({ x: null, y: null });
    setTooltipArrastre(null);
    onFinInteraccion?.();
  };

  // --- MODO «AJUSTAR DIBUJO (SOLO VISUAL)»: arrastre de bordes y esquinas sobre geometriaDibujo ---
  const handleAjusteVisualDown = (
    e: React.PointerEvent<SVGGElement>,
    paredVertical: ParedVerticalVisual | undefined,
    paredHorizontal: ParedHorizontalVisual | undefined,
    anchorX: number,
    anchorY: number,
  ) => {
    if (!modoAjusteVisual || !habitacionSeleccionada || !svgRef.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    onSeleccionarElemento(null);
    onInicioInteraccion?.();

    const habConSnapshot: Habitacion = habitacionSeleccionada.geometriaDibujo
      ? habitacionSeleccionada
      : {
          ...habitacionSeleccionada,
          geometriaDibujo: crearInstantaneaGeometriaDibujo(habitacionSeleccionada),
        };

    dragAjusteVisualRef.current = {
      habId: habConSnapshot.id,
      pointerId: e.pointerId,
      habInicial: habConSnapshot,
      paredVertical,
      paredHorizontal,
      grabOffsetX: paredVertical ? pt.x - anchorX : 0,
      grabOffsetY: paredHorizontal ? pt.y - anchorY : 0,
    };
    setArrastrandoAjusteVisual(true);
    setGuiasSnap({ x: null, y: null });

    const cajaVis = obtenerCajaVisualHabitacion(habConSnapshot, true);
    const geomVis = getGeometriaVisualHabitacion(habConSnapshot, true);
    actualizarTooltipDesdeSvg(geomVis.centroEtiqueta.x, cajaVis.y, {
      modo: 'ajuste_visual',
      nombreHab: habConSnapshot.nombre,
      anchoCm: Math.round(cajaVis.anchoCm),
      altoOFondoCm: Math.round(cajaVis.largoCm),
      anchoRealCm: Math.round(habConSnapshot.anchoCm),
      altoRealCm: Math.round(habConSnapshot.largoCm),
      snapped: false,
    });
  };

  const handleAjusteVisualMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragAjusteVisualRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !svgRef.current) return;
    e.stopPropagation();
    const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
    if (!pt) return;

    const res = aplicarAjusteBordeOEsquinaVisual(drag.habInicial, {
      paredVertical: drag.paredVertical,
      paredHorizontal: drag.paredHorizontal,
      targetX: drag.paredVertical ? pt.x - drag.grabOffsetX : undefined,
      targetY: drag.paredHorizontal ? pt.y - drag.grabOffsetY : undefined,
      otrasHabitaciones: planta.habitaciones,
      toleranciaSnapCm: SNAP_AJUSTE_VISUAL_CM,
    });

    setGuiasSnap({ x: res.guiaX, y: res.guiaY });

    const habActual = planta.habitaciones.find((h) => h.id === drag.habId) ?? drag.habInicial;
    const habActualizada: Habitacion = {
      ...habActual,
      geometriaDibujo: res.geometriaDibujo,
    };
    onActualizarHabitacion(habActualizada);

    const geomVis = getGeometriaVisualHabitacion(habActualizada, true);
    actualizarTooltipDesdeSvg(geomVis.centroEtiqueta.x, res.geometriaDibujo.y, {
      modo: 'ajuste_visual',
      nombreHab: habActualizada.nombre,
      anchoCm: Math.round(res.geometriaDibujo.anchoCm),
      altoOFondoCm: Math.round(res.geometriaDibujo.largoCm),
      anchoRealCm: Math.round(habActualizada.anchoCm),
      altoRealCm: Math.round(habActualizada.largoCm),
      snapped: res.snappedX || res.snappedY,
    });
  };

  const handleAjusteVisualUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragAjusteVisualRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragAjusteVisualRef.current = null;
    setArrastrandoAjusteVisual(false);
    setGuiasSnap({ x: null, y: null });
    setTooltipArrastre(null);
    onFinInteraccion?.();
  };

  // --- PRIORIDADES 2 y 3: Selección exacta punto-en-polígono (< 6 px) y Paneo / Zoom (>= 6 px) ---
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startViewBox: ViewBoxState;
    startCenter: { x: number; y: number };
    startDist: number;
    moved: boolean;
    pressedHabId: string | null;
    hadMultiTouch: boolean;
  } | null>(null);

  const detectarHabitacionEnPunto = useCallback(
    (clientX: number, clientY: number): string | null => {
      if (!svgRef.current) return null;
      const pt = pantallaASvgCm(svgRef.current, clientX, clientY);
      if (!pt) return null;
      for (let i = planta.habitaciones.length - 1; i >= 0; i--) {
        const h = planta.habitaciones[i];
        const geom = getGeometriaVisualHabitacion(h, bloquearDibujoPlano);
        if (puntoEnPoligono(pt.x, pt.y, geom.vertices)) {
          return h.id;
        }
      }
      return null;
    },
    [planta.habitaciones, bloquearDibujoPlano],
  );

  const zoomFactor = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const svg = svgRef.current;
    setViewBox((prev) => {
      const nextW = Math.max(150, Math.min(4000, prev.w * factor));
      const nextH = Math.max(150, Math.min(4000, prev.h * factor));
      let rx = 0.5;
      let ry = 0.5;
      if (svg && clientX !== undefined && clientY !== undefined) {
        const rect = svg.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          rx = (clientX - rect.left) / rect.width;
          ry = (clientY - rect.top) / rect.height;
        }
      }
      return {
        x: prev.x + (prev.w - nextW) * rx,
        y: prev.y + (prev.h - nextH) * ry,
        w: nextW,
        h: nextH,
      };
    });
  }, []);

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    zoomFactor(factor, e.clientX, e.clientY);
  };

  const iniciarGesto = (pressedHabId: string | null, hadMultiTouch = false) => {
    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureRef.current = {
        startViewBox: viewBox,
        startCenter: pts[0],
        startDist: 0,
        moved: hadMultiTouch,
        pressedHabId: hadMultiTouch ? null : pressedHabId,
        hadMultiTouch,
      };
    } else if (pts.length >= 2) {
      const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current = {
        startViewBox: viewBox,
        startCenter: center,
        startDist: Math.max(10, dist),
        moved: true,
        pressedHabId: null,
        hadMultiTouch: true,
      };
    }
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (
      dragHuecoRef.current ||
      resizeHuecoRef.current ||
      resizeElemRef.current ||
      dragMuebleRef.current ||
      dragEscaleraRef.current ||
      dragAjusteVisualRef.current
    ) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Si entra un segundo dedo durante un arrastre de habitación, pasar a pinch-to-zoom limpiamente
    if (pointersRef.current.size >= 2 && dragHabRef.current) {
      dragHabRef.current = null;
      setArrastrandoHabId(null);
      setGuiasSnap({ x: null, y: null });
      setTooltipArrastre(null);
      onFinInteraccion?.();
    }

    const pressedHabId =
      pointersRef.current.size === 1 ? detectarHabitacionEnPunto(e.clientX, e.clientY) : null;

    const puedeArrastrarHab =
      pointersRef.current.size === 1 &&
      pressedHabId !== null &&
      svgRef.current !== null &&
      (modoMoverHabitaciones || (modoAjusteVisual && pressedHabId === habitacionSeleccionadaId));

    if (puedeArrastrarHab && svgRef.current) {
      const hab = planta.habitaciones.find((h) => h.id === pressedHabId);
      const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
      if (hab && pt) {
        onSeleccionarHabitacion(hab.id);
        onSeleccionarElemento(null);
        onInicioInteraccion?.();
        const usarSoloVisual = bloquearDibujoPlano || modoAjusteVisual;
        const cajaVis = obtenerCajaVisualHabitacion(hab, usarSoloVisual);
        dragHabRef.current = {
          habId: hab.id,
          pointerId: e.pointerId,
          habInicial: hab,
          offsetX: pt.x - cajaVis.x,
          offsetY: pt.y - cajaVis.y,
        };
        setArrastrandoHabId(hab.id);
        setGuiasSnap({ x: null, y: null });
        const geom = getGeometriaVisualHabitacion(hab, usarSoloVisual);
        actualizarTooltipDesdeSvg(geom.centroEtiqueta.x, cajaVis.y, {
          modo: 'mover_habitacion',
          xCm: Math.round(cajaVis.x),
          yCm: Math.round(cajaVis.y),
          snapped: false,
          nombreHab: hab.nombre,
        });
        gestureRef.current = null;
        return;
      }
    }

    iniciarGesto(pressedHabId, pointersRef.current.size >= 2);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (
      dragHuecoRef.current ||
      resizeHuecoRef.current ||
      resizeElemRef.current ||
      dragMuebleRef.current ||
      dragEscaleraRef.current ||
      dragAjusteVisualRef.current
    ) {
      return;
    }

    if (dragHabRef.current && dragHabRef.current.pointerId === e.pointerId && svgRef.current) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pt = pantallaASvgCm(svgRef.current, e.clientX, e.clientY);
      if (!pt) return;
      const drag = dragHabRef.current;
      const habActual = planta.habitaciones.find((h) => h.id === drag.habId) ?? drag.habInicial;
      const rawX = pt.x - drag.offsetX;
      const rawY = pt.y - drag.offsetY;
      const usarSoloVisual = bloquearDibujoPlano || modoAjusteVisual;
      const toleranciaSnap = modoAjusteVisual ? SNAP_AJUSTE_VISUAL_CM : 12;
      const snap = calcularSnapMagneticoHabitacion(
        habActual,
        rawX,
        rawY,
        planta.habitaciones,
        toleranciaSnap,
        usarSoloVisual,
      );

      setGuiasSnap({ x: snap.guiaX, y: snap.guiaY });
      const movida: Habitacion = usarSoloVisual
        ? {
            ...habActual,
            geometriaDibujo: {
              ...(habActual.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(habActual)),
              x: snap.x,
              y: snap.y,
            },
          }
        : { ...habActual, x: snap.x, y: snap.y };
      onActualizarHabitacion(movida);

      const geom = getGeometriaVisualHabitacion(movida, usarSoloVisual);
      const cajaVis = obtenerCajaVisualHabitacion(movida, usarSoloVisual);
      actualizarTooltipDesdeSvg(geom.centroEtiqueta.x, cajaVis.y, {
        modo: 'mover_habitacion',
        xCm: snap.x,
        yCm: snap.y,
        snapped: snap.snappedX || snap.snappedY,
        nombreHab: movida.nombre,
      });
      return;
    }

    if (!pointersRef.current.has(e.pointerId) || !gestureRef.current || !svgRef.current) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pts = Array.from(pointersRef.current.values());
    const g = gestureRef.current;

    if (pts.length === 1) {
      const dxPx = pts[0].x - g.startCenter.x;
      const dyPx = pts[0].y - g.startCenter.y;
      if (!g.moved && Math.hypot(dxPx, dyPx) < 6) {
        return;
      }
      if (!g.moved) {
        g.moved = true;
        setPaneando(true);
      }
      const ctm = svg.getScreenCTM();
      const scale =
        ctm && ctm.a > 0
          ? 1 / ctm.a
          : Math.max(g.startViewBox.w / rect.width, g.startViewBox.h / rect.height);
      setViewBox({
        ...g.startViewBox,
        x: g.startViewBox.x - dxPx * scale,
        y: g.startViewBox.y - dyPx * scale,
      });
    } else if (pts.length >= 2 && g.startDist > 0) {
      setPaneando(true);
      const curCenter = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const curDist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const ratio = g.startDist / curDist;
      const nextW = Math.max(150, Math.min(4000, g.startViewBox.w * ratio));
      const nextH = Math.max(150, Math.min(4000, g.startViewBox.h * ratio));

      const rx = (g.startCenter.x - rect.left) / rect.width;
      const ry = (g.startCenter.y - rect.top) / rect.height;
      const dxPx = curCenter.x - g.startCenter.x;
      const dyPx = curCenter.y - g.startCenter.y;
      const scale = Math.max(nextW / rect.width, nextH / rect.height);

      setViewBox({
        x: g.startViewBox.x + (g.startViewBox.w - nextW) * rx - dxPx * scale,
        y: g.startViewBox.y + (g.startViewBox.h - nextH) * ry - dyPx * scale,
        w: nextW,
        h: nextH,
      });
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (
      dragHuecoRef.current ||
      resizeHuecoRef.current ||
      resizeElemRef.current ||
      dragMuebleRef.current ||
      dragEscaleraRef.current ||
      dragAjusteVisualRef.current
    ) {
      return;
    }
    pointersRef.current.delete(e.pointerId);

    if (dragHabRef.current && dragHabRef.current.pointerId === e.pointerId) {
      dragHabRef.current = null;
      setArrastrandoHabId(null);
      setGuiasSnap({ x: null, y: null });
      setTooltipArrastre(null);
      onFinInteraccion?.();
      return;
    }

    const g = gestureRef.current;

    if (pointersRef.current.size > 0) {
      iniciarGesto(null, true);
      return;
    }

    if (g && !g.moved && !g.hadMultiTouch) {
      if (g.pressedHabId) {
        if (g.pressedHabId === habitacionSeleccionadaId) {
          onSeleccionarElemento(null);
        } else {
          onSeleccionarHabitacion(g.pressedHabId);
        }
      } else {
        onSeleccionarElemento(null);
      }
    }

    gestureRef.current = null;
    setPaneando(false);
  };

  const cmPorPx = Math.max(
    viewBox.w / Math.max(1, svgSizePx.w),
    viewBox.h / Math.max(1, svgSizePx.h),
  );
  const handleVisualR = Math.max(4.5, Math.min(10, viewBox.w * 0.0085));
  const handleHitR = Math.max(16, viewBox.w * 0.028);
  const ajusteCornerHitR = Math.max(14, 18 * cmPorPx);
  const ajusteCornerVisR = Math.max(5.5, Math.min(13, 8.5 * cmPorPx));
  const ajusteEdgeHitW = Math.max(18, 30 * cmPorPx);
  const ajusteEdgeBarThick = Math.max(4.5, Math.min(10, 6.5 * cmPorPx));

  const etiquetaParedTooltip = (paredId: IdPared) => {
    if (!habitacionSeleccionada) return paredId;
    const seg = obtenerSegmentoParedPorId(habitacionSeleccionada, paredId);
    return etiquetaSegmentoConPosicion(seg, orientacionNorteGrados);
  };

  return (
    <div ref={containerRef} className="relative flex h-full w-full flex-col bg-slate-100">
      {/* Controles flotantes táctiles */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex flex-col gap-2">
        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-md backdrop-blur">
          <button
            type="button"
            onClick={() => zoomFactor(0.8)}
            aria-label="Acercar"
            className="flex h-11 w-11 items-center justify-center text-slate-700 hover:bg-slate-100 active:bg-slate-200"
          >
            <Plus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => zoomFactor(1.25)}
            aria-label="Alejar"
            className="flex h-11 w-11 items-center justify-center border-t border-slate-200 text-slate-700 hover:bg-slate-100 active:bg-slate-200"
          >
            <Minus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setViewBox(calcularViewBoxInicial())}
            aria-label="Ajustar vista"
            title="Centrar y ajustar"
            className="flex h-11 w-11 items-center justify-center border-t border-slate-200 text-slate-700 hover:bg-slate-100 active:bg-slate-200"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMostrarCotas((v) => !v)}
            aria-label="Mostrar u ocultar cotas"
            title={mostrarCotas ? 'Ocultar cotas' : 'Mostrar cotas'}
            className={`flex h-11 w-11 items-center justify-center border-t border-slate-200 transition ${
              mostrarCotas ? 'bg-sky-50 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            <Ruler className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Barra superior izquierda: botón Mover habitaciones + leyenda */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2 pr-14">
        <button
          type="button"
          onClick={() => {
            setModoMoverHabitaciones((prev) => {
              const next = !prev;
              if (next) {
                setModoAjusteVisual(false);
                onSeleccionarElemento(null);
              }
              return next;
            });
            setGuiasSnap({ x: null, y: null });
          }}
          aria-pressed={modoMoverHabitaciones}
          title={
            modoMoverHabitaciones
              ? 'Desactivar modo mover habitaciones'
              : 'Activar arrastre manual de habitaciones con imán magnético (≤ 12 cm)'
          }
          className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur transition ${
            modoMoverHabitaciones
              ? 'border-amber-400 bg-amber-500 text-white shadow-md hover:bg-amber-600'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Move className="h-4 w-4" />
          <span>Mover habitaciones</span>
          {modoMoverHabitaciones && (
            <span className="ml-0.5 inline-flex items-center gap-0.5 rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-extrabold">
              <Magnet className="h-3 w-3" />
              ON
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleMostrarMuebles}
          aria-pressed={mostrarMuebles}
          title={mostrarMuebles ? 'Ocultar muebles (ver casa vacía)' : 'Mostrar muebles'}
          className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur transition ${
            mostrarMuebles
              ? 'border-sky-300 bg-sky-50/95 text-sky-800 hover:bg-sky-100'
              : 'border-slate-200 bg-white/95 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Armchair className="h-4 w-4" />
          <span>Mostrar muebles</span>
        </button>

        <button
          type="button"
          onClick={onToggleBloquearDibujoPlano}
          aria-pressed={bloquearDibujoPlano}
          title={
            bloquearDibujoPlano
              ? 'Desbloquear dibujo del plano (las medidas volverán a redibujar la planta)'
              : 'Bloquear dibujo del plano para corregir medidas reales sin mover ni solapar habitaciones'
          }
          className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur transition ${
            bloquearDibujoPlano
              ? 'border-indigo-400 bg-indigo-600 text-white shadow-md hover:bg-indigo-700'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50'
          }`}
        >
          {bloquearDibujoPlano ? (
            <Lock className="h-4 w-4" />
          ) : (
            <Unlock className="h-4 w-4" />
          )}
          <span>Bloquear dibujo</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setModoAjusteVisual((prev) => {
              const next = !prev;
              if (next) {
                setModoMoverHabitaciones(false);
                onSeleccionarElemento(null);
                onAsegurarBloqueoDibujoPlano();
              }
              return next;
            });
            setGuiasSnap({ x: null, y: null });
          }}
          aria-pressed={modoAjusteVisual}
          title={
            modoAjusteVisual
              ? 'Salir de ajustar dibujo (visual)'
              : 'Estirar, encoger y mover solo el dibujo visual sin modificar las medidas reales'
          }
          className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur transition ${
            modoAjusteVisual
              ? 'border-orange-500 bg-orange-500 text-white shadow-md hover:bg-orange-600'
              : 'border-amber-300 bg-amber-50/95 text-amber-900 hover:bg-amber-100'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Ajustar dibujo (visual)</span>
          {modoAjusteVisual && (
            <span className="ml-0.5 inline-flex items-center gap-0.5 rounded-md bg-white/25 px-1.5 py-0.5 text-[10px] font-extrabold">
              <Magnet className="h-3 w-3" />
              ON
            </span>
          )}
        </button>

        {modoAjusteVisual ? (
          <div className="pointer-events-none inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50/95 px-3 py-2 text-xs font-bold text-orange-900 shadow-sm backdrop-blur">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-orange-600" />
            <span>Editando solo el dibujo · Las medidas reales no cambian</span>
          </div>
        ) : (
          bloquearDibujoPlano && (
            <div className="pointer-events-none inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/95 px-3 py-2 text-xs font-bold text-indigo-800 shadow-sm backdrop-blur">
              <Lock className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
              <span>Dibujo bloqueado · Medidas reales</span>
            </div>
          )
        )}

        <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-xs text-slate-600 shadow-sm backdrop-blur">
          <span className="font-semibold text-slate-800">{planta.nombre}</span>
          <span>·</span>
          <span>{planta.habitaciones.length} estancias</span>
          <span>·</span>
          {modoAjusteVisual ? (
            <span className="font-semibold text-orange-700">
              Arrastra bordes, esquinas o interior (imán ≤ 10 cm)
            </span>
          ) : modoMoverHabitaciones ? (
            <span className="font-semibold text-amber-700">
              {bloquearDibujoPlano
                ? 'Arrastra para ajustar solo la posición del dibujo (imán ≤ 12 cm)'
                : 'Arrastra cualquier habitación (imán automático ≤ 12 cm)'}
            </span>
          ) : (
            <span>Toca una habitación o cota · Arrastra puertas/ventanas</span>
          )}
        </div>
      </div>

      {/* Etiqueta flotante de cotas en vivo al arrastrar o redimensionar */}
      {tooltipArrastre && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full"
          style={{ left: tooltipArrastre.left, top: tooltipArrastre.top }}
        >
          <div className="flex flex-col items-center gap-1">
            {tooltipArrastre.avisoAbierta && (
              <div className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 shadow-md">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{etiquetaParedTooltip(tooltipArrastre.avisoAbierta)} es abierta</span>
              </div>
            )}
            {tooltipArrastre.avisoConflicto && (
              <div className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 shadow-md">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{tooltipArrastre.avisoConflicto}</span>
              </div>
            )}
            <div className="whitespace-nowrap rounded-xl bg-slate-900/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg ring-1 ring-white/15">
              {tooltipArrastre.modo === 'ajuste_visual' ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-orange-300">
                    Dibujo: {tooltipArrastre.anchoCm} × {tooltipArrastre.altoOFondoCm} cm
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-sky-300">
                    Real: {tooltipArrastre.anchoRealCm} × {tooltipArrastre.altoRealCm} cm
                  </span>
                  {tooltipArrastre.snapped && (
                    <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-orange-500/30 px-1.5 py-0.5 text-[10px] text-orange-200">
                      <Magnet className="h-3 w-3" />
                      Imán
                    </span>
                  )}
                </span>
              ) : tooltipArrastre.modo === 'mover_mueble' ||
                tooltipArrastre.modo === 'mover_escalera' ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-slate-200">{tooltipArrastre.nombreHab}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-sky-300">
                    X: {tooltipArrastre.xCm} | Y: {tooltipArrastre.yCm} cm
                  </span>
                  {tooltipArrastre.snapped && (
                    <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] text-amber-300">
                      <Magnet className="h-3 w-3" />
                      Imán
                    </span>
                  )}
                </span>
              ) : tooltipArrastre.modo === 'mover_habitacion' ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-slate-300">{tooltipArrastre.nombreHab}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-sky-300">X: {tooltipArrastre.xCm} cm</span>
                  <span className="text-slate-500">|</span>
                  <span className="text-emerald-300">Y: {tooltipArrastre.yCm} cm</span>
                  {tooltipArrastre.snapped && (
                    <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] text-amber-300">
                      <Magnet className="h-3 w-3" />
                      Imán
                    </span>
                  )}
                </span>
              ) : tooltipArrastre.modo === 'redimensionar_elem' ? (
                <span className="text-sky-300">
                  {tooltipArrastre.anchoCm} × {tooltipArrastre.altoOFondoCm} cm
                </span>
              ) : tooltipArrastre.modo === 'redimensionar_hueco' ? (
                <>
                  <span className="text-sky-300">
                    {tooltipArrastre.anchoCm} × {tooltipArrastre.altoOFondoCm} cm
                  </span>
                  <span className="mx-1.5 text-slate-500">|</span>
                  <span className="font-medium text-emerald-300">Izq: {tooltipArrastre.izqCm}</span>
                  <span className="mx-1 text-slate-500">·</span>
                  <span className="font-medium text-amber-300">Der: {tooltipArrastre.derCm}</span>
                </>
              ) : (
                <>
                  <span>
                    Izq: <span className="text-emerald-300">{tooltipArrastre.izqCm} cm</span>
                  </span>
                  <span className="mx-1.5 text-slate-500">|</span>
                  <span>
                    Der: <span className="text-amber-300">{tooltipArrastre.derCm} cm</span>
                  </span>
                  {tooltipArrastre.pared && (
                    <span className="ml-2 text-[11px] font-medium text-sky-300">
                      {etiquetaParedTooltip(tooltipArrastre.pared)}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Brújula visible con la "N" giratoria + control compacto de orientación */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-col items-start gap-2">
        {controlNorteAbierto && (
          <div className="pointer-events-auto w-[272px] rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Compass className="h-4 w-4 text-sky-600" />
                Orientación del Norte
              </span>
              <span className="font-mono text-xs font-bold text-sky-700">
                {orientacionNorteGrados}°
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {[
                { label: 'Arriba 0°', deg: 0 },
                { label: 'Derecha 90°', deg: 90 },
                { label: 'Abajo 180°', deg: 180 },
                { label: 'Izquierda 270°', deg: 270 },
              ].map((btn) => {
                const active = orientacionNorteGrados === btn.deg;
                return (
                  <button
                    key={btn.deg}
                    type="button"
                    onClick={() => onCambiarOrientacion(btn.deg)}
                    className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={359}
                step={1}
                value={orientacionNorteGrados}
                onChange={(e) => onCambiarOrientacion(normalizarGrados(Number(e.target.value)))}
                aria-label="Ángulo del Norte en grados"
                className="h-2 flex-1 cursor-pointer accent-sky-600"
              />
              <div className="relative w-18 shrink-0">
                <input
                  type="text"
                  inputMode="decimal"
                  value={gradosInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setGradosInput(raw);
                    const n = Number(raw.replace(',', '.').trim());
                    if (raw.trim() !== '' && Number.isFinite(n)) {
                      onCambiarOrientacion(normalizarGrados(n));
                    }
                  }}
                  onBlur={() => setGradosInput(String(orientacionNorteGrados))}
                  aria-label="Grados del Norte"
                  className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 pr-5 text-right font-mono text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  °
                </span>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setControlNorteAbierto((v) => !v)}
          title="Ajustar orientación del Norte"
          className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-3 py-2 shadow-md backdrop-blur transition ${
            controlNorteAbierto
              ? 'border-sky-400 bg-sky-50/95 text-sky-900'
              : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <svg
            viewBox="0 0 64 64"
            className="h-11 w-11 shrink-0"
            aria-label={`Brújula apuntando al Norte a ${orientacionNorteGrados} grados`}
          >
            <circle cx="32" cy="32" r="29" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle
              cx="32"
              cy="32"
              r="23"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <g transform={`rotate(${orientacionNorteGrados} 32 32)`}>
              <polygon points="32,12 26.5,32 37.5,32" fill="#dc2626" />
              <polygon points="32,52 26.5,32 37.5,32" fill="#94a3b8" />
              <circle cx="32" cy="32" r="3" fill="#0f172a" />
              <g transform={`translate(32, 8.5) rotate(${-orientacionNorteGrados})`}>
                <circle cx="0" cy="0" r="7.5" fill="#dc2626" />
                <text
                  x="0"
                  y="0.5"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="#ffffff"
                >
                  N
                </text>
              </g>
            </g>
          </svg>
          <div className="text-left leading-tight">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Norte
            </div>
            <div className="font-mono text-sm font-extrabold text-slate-900">
              {orientacionNorteGrados}°
            </div>
          </div>
        </button>
      </div>

      {planta.habitaciones.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500">
          <p className="text-base font-medium text-slate-700">
            No hay habitaciones en {planta.nombre}
          </p>
          <p className="mt-1 text-sm">
            Usa el panel de edición para añadir una habitación o importa tu archivo casa.json.
          </p>
        </div>
      ) : (
        <svg
          ref={svgRef}
          className={`h-full w-full flex-1 select-none ${
            arrastrandoHuecoId ||
            arrastrandoHabId ||
            arrastrandoMuebleId ||
            arrastrandoEscaleraId ||
            arrastrandoAjusteVisual
              ? 'cursor-grabbing'
              : paneando
                ? 'cursor-grabbing'
                : 'cursor-grab'
          }`}
          style={{ touchAction: 'none' }}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          onWheel={handleWheel}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
          <defs>
            <pattern id="grid50" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
            <pattern id="grid250" width="250" height="250" patternUnits="userSpaceOnUse">
              <rect width="250" height="250" fill="url(#grid50)" />
              <path d="M 250 0 L 0 0 0 250" fill="none" stroke="#cbd5e1" strokeWidth="1.8" />
            </pattern>
            <pattern id="exteriorTile" width="36" height="36" patternUnits="userSpaceOnUse">
              <path
                d="M 36 0 L 0 0 0 36"
                fill="none"
                stroke="rgba(120, 113, 108, 0.22)"
                strokeWidth="1.4"
              />
            </pattern>
          </defs>

          <rect
            x={-3000}
            y={-3000}
            width={8000}
            height={8000}
            fill="url(#grid250)"
            pointerEvents="none"
          />

          {/* 1. Polígonos continuos de habitaciones (4 vértices rectangular o 6 vértices en L) */}
          {planta.habitaciones.map((hab) => {
            const seleccionada = hab.id === habitacionSeleccionadaId;
            const geom = getGeometriaVisualHabitacion(hab, bloquearDibujoPlano);
            const geomReal = getGeometriaRealHabitacion(hab);
            const cajaVis = obtenerCajaVisualHabitacion(hab, bloquearDibujoPlano);
            const polyPoints = geom.vertices.map((v) => `${v.x},${v.y}`).join(' ');
            const areaM2 = geomReal.areaSueloCm2 / 10000;
            const minDim = Math.min(cajaVis.anchoCm, cajaVis.largoCm);
            const titleSize = Math.max(12, Math.min(18, minDim * 0.12));
            const subSize = Math.max(10.5, Math.min(14, minDim * 0.095));

            return (
              <g key={hab.id}>
                <polygon
                  data-hab-id={hab.id}
                  points={polyPoints}
                  fill={hab.esExterior ? '#e7d7c1' : hab.sueloColorHex || '#D8C8B8'}
                  fillOpacity={seleccionada ? 0.95 : 0.78}
                  className={
                    modoMoverHabitaciones || (modoAjusteVisual && seleccionada)
                      ? 'cursor-move'
                      : 'cursor-pointer'
                  }
                />
                {hab.esExterior && (
                  <polygon
                    points={polyPoints}
                    fill="url(#exteriorTile)"
                    pointerEvents="none"
                  />
                )}

                {seleccionada && (
                  <polygon
                    points={polyPoints}
                    fill={
                      modoAjusteVisual
                        ? 'rgba(249, 115, 22, 0.10)'
                        : 'rgba(14, 165, 233, 0.10)'
                    }
                    stroke={modoAjusteVisual ? '#ea580c' : '#0284c7'}
                    strokeWidth={modoAjusteVisual ? 3.5 : 3}
                    strokeDasharray={modoAjusteVisual ? '8 5' : '10 5'}
                    pointerEvents="none"
                  />
                )}

                {/* Zonas de techo */}
                {hab.zonasTecho.map((z) => {
                  const zp0 = puntoLocalRealAPlantaVisual(hab, z.x, z.y, bloquearDibujoPlano);
                  const zp1 = puntoLocalRealAPlantaVisual(
                    hab,
                    z.x + z.anchoCm,
                    z.y + z.largoCm,
                    bloquearDibujoPlano,
                  );
                  const zx = Math.min(zp0.x, zp1.x);
                  const zy = Math.min(zp0.y, zp1.y);
                  const zw = Math.max(1, Math.abs(zp1.x - zp0.x));
                  const zl = Math.max(1, Math.abs(zp1.y - zp0.y));
                  return (
                    <g key={z.id} pointerEvents="none">
                      <rect
                        x={zx}
                        y={zy}
                        width={zw}
                        height={zl}
                        fill={z.colorHex || '#e0f2fe'}
                        fillOpacity={0.35}
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        strokeDasharray="8 6"
                      />
                      <text
                        x={zx + zw / 2}
                        y={zy + zl / 2}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={12}
                        fontWeight={700}
                        fill="#4338ca"
                      >
                        {z.nombre ? `${z.nombre} · ` : ''}h: {z.alturaCm} cm
                      </text>
                    </g>
                  );
                })}

                {/* Elementos arquitectónicos */}
                {hab.elementosArquitectonicos.map((el) =>
                  renderElemento2D(hab, el, bloquearDibujoPlano),
                )}

                {/* Única etiqueta centrada en el brazo principal interior (m² siempre reales) */}
                <g pointerEvents="none">
                  <text
                    x={geom.centroEtiqueta.x}
                    y={geom.centroEtiqueta.y - subSize * 0.6}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={titleSize}
                    fontWeight={700}
                    fill={seleccionada ? '#0369a1' : '#0f172a'}
                  >
                    {hab.nombre}
                  </text>
                  <text
                    x={geom.centroEtiqueta.x}
                    y={geom.centroEtiqueta.y + subSize * 0.75}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={subSize}
                    fontWeight={600}
                    fill="#475569"
                  >
                    {formatearM2(areaM2)} m²
                    {hab.esExterior ? ' · Ext.' : ` · h ${hab.alturaTechoCm}`}
                  </text>
                </g>
              </g>
            );
          })}

          {/* 2. Muros perimetrales (tramos no compartidos por habitación + tabiques compartidos unidos) */}
          {planta.habitaciones.map((hab) => {
            const seleccionada = hab.id === habitacionSeleccionadaId;
            const geomHab = getGeometriaVisualHabitacion(hab, bloquearDibujoPlano);
            return (
              <g key={`walls-${hab.id}`} pointerEvents="none">
                {geomHab.segmentosPared.map((seg) => {
                  const segPared = obtenerSegmentosParedInterior(
                    hab,
                    seg.id,
                    planta.habitaciones,
                    bloquearDibujoPlano,
                  );
                  const compartidasSeg = obtenerParedesCompartidasDePared(
                    hab.id,
                    seg.id,
                    paredesCompartidas,
                  );
                  const intervalosCompartidos = compartidasSeg.flatMap((ori) =>
                    ori.tramosSolidosPropios.map((t) => ({
                      inicioCm: t.inicioPropioVisCm,
                      finCm: t.finPropioVisCm,
                    })),
                  );
                  const solidosNoCompartidos = restarIntervalos(
                    segPared.solidos,
                    intervalosCompartidos,
                  );
                  return (
                    <g key={seg.id}>
                      {solidosNoCompartidos.map((tramo, i) => {
                        const p1 = puntoEnSegmento(seg, tramo.inicioCm);
                        const p2 = puntoEnSegmento(seg, tramo.finCm);
                        return (
                          <line
                            key={`s-${i}`}
                            x1={p1.x}
                            y1={p1.y}
                            x2={p2.x}
                            y2={p2.y}
                            stroke={seleccionada ? '#0f172a' : '#334155'}
                            strokeWidth={seleccionada ? 7.5 : 6.5}
                            strokeLinecap="square"
                          />
                        );
                      })}
                      {seleccionada &&
                        segPared.abiertos.map((tramo, i) => {
                          const p1 = puntoEnSegmento(seg, tramo.inicioCm);
                          const p2 = puntoEnSegmento(seg, tramo.finCm);
                          return (
                            <line
                              key={`a-${i}`}
                              x1={p1.x}
                              y1={p1.y}
                              x2={p2.x}
                              y2={p2.y}
                              stroke="#38bdf8"
                              strokeWidth={2}
                              strokeDasharray="6 6"
                              opacity={0.7}
                            />
                          );
                        })}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* 2B. Pasada única de muros compartidos unidos (sin líneas dobles) */}
          {paredesCompartidas.length > 0 && (
            <g pointerEvents="none">
              {paredesCompartidas.map((pc) => {
                const algunaSel =
                  pc.habAId === habitacionSeleccionadaId ||
                  pc.habBId === habitacionSeleccionadaId;
                const grosorBase = algunaSel ? 7.5 : 6.5;
                const strokeWidth =
                  pc.distanciaPerpCm > 2
                    ? Math.max(grosorBase, Math.min(pc.distanciaPerpCm + 1.5, 15))
                    : grosorBase;
                return pc.tramosSolidos.map((tr, i) => (
                  <line
                    key={`shared-wall-${pc.id}-${i}`}
                    x1={tr.lineaMedia.x1}
                    y1={tr.lineaMedia.y1}
                    x2={tr.lineaMedia.x2}
                    y2={tr.lineaMedia.y2}
                    stroke={algunaSel ? '#0f172a' : '#334155'}
                    strokeWidth={strokeWidth}
                    strokeLinecap="square"
                  />
                ));
              })}
            </g>
          )}

          {/* 3. Puertas y ventanas de habitaciones NO seleccionadas (un único símbolo por hueco compartido) */}
          {planta.habitaciones
            .filter((hab) => hab.id !== habitacionSeleccionadaId)
            .map((hab) => (
              <g key={`openings-bg-${hab.id}`} pointerEvents="none">
                {hab.ventanas.map((v) => {
                  if (idsOrigenEnSeleccionada.has(`${hab.id}:${v.id}`)) return null;
                  if (
                    esHuecoNativoDuplicadoSecundario(
                      hab,
                      'ventana',
                      v,
                      planta.habitaciones,
                      paredesCompartidas,
                      bloquearDibujoPlano,
                      habitacionSeleccionadaId,
                    )
                  ) {
                    return null;
                  }
                  const match = huecoEnTramoCompartido(
                    hab,
                    v.pared,
                    v.posicionCm,
                    v.anchoCm,
                    paredesCompartidas,
                    bloquearDibujoPlano,
                  );
                  const ajuste: AjusteCompartido2D | undefined = match
                    ? {
                        offsetNormalCm: -match.separacionExteriorCm / 2,
                        grosorCorteCm: Math.max(11, match.distanciaPerpCm + 4),
                      }
                    : undefined;
                  return (
                    <g key={v.id}>
                      {renderVentanaVisual(hab, v, false, false, bloquearDibujoPlano, ajuste)}
                    </g>
                  );
                })}
                {hab.puertas.map((p) => {
                  if (idsOrigenEnSeleccionada.has(`${hab.id}:${p.id}`)) return null;
                  if (
                    esHuecoNativoDuplicadoSecundario(
                      hab,
                      'puerta',
                      p,
                      planta.habitaciones,
                      paredesCompartidas,
                      bloquearDibujoPlano,
                      habitacionSeleccionadaId,
                    )
                  ) {
                    return null;
                  }
                  const match = huecoEnTramoCompartido(
                    hab,
                    p.pared,
                    p.posicionCm,
                    p.anchoCm,
                    paredesCompartidas,
                    bloquearDibujoPlano,
                  );
                  const ajuste: AjusteCompartido2D | undefined = match
                    ? {
                        offsetNormalCm: -match.separacionExteriorCm / 2,
                        grosorCorteCm: Math.max(11, match.distanciaPerpCm + 4),
                      }
                    : undefined;
                  return (
                    <g key={p.id}>
                      {renderPuertaVisual(hab, p, false, false, bloquearDibujoPlano, ajuste)}
                    </g>
                  );
                })}
              </g>
            ))}

          {/* 4. Cotas automáticas en cm: las 4 o 6 paredes perimetrales (pastillas azules clicables con medidas REALES) */}
          {mostrarCotas &&
            planta.habitaciones.map((hab) => {
              const seleccionada = hab.id === habitacionSeleccionadaId;
              const geomHab = getGeometriaVisualHabitacion(hab, bloquearDibujoPlano);
              const geomReal = getGeometriaRealHabitacion(hab);
              const mapaReal = new Map(geomReal.segmentosPared.map((s) => [s.id, s]));
              const pref = hab.medidaConfirmada ? '' : '~';

              if (!seleccionada) {
                return (
                  <g key={`dim-mini-${hab.id}`} pointerEvents="none">
                    {geomHab.segmentosPared.map((seg) => {
                      if (seg.longitudCm < 55) return null;
                      // Mostrar cotas discretas interiores solo en paredes principales norte/oeste o en todos los lados de una L
                      if (geomHab.forma === 'rectangular' && seg.id !== 'norte' && seg.id !== 'oeste') {
                        return null;
                      }
                      const longitudReal = mapaReal.get(seg.id)?.longitudCm ?? seg.longitudCm;
                      const mid = puntoEnSegmento(seg, seg.longitudCm / 2);
                      const lx = mid.x + seg.nx * 15;
                      const ly = mid.y + seg.ny * 15;
                      const vertical = Math.abs(seg.uy) > 0.5;
                      const campo = obtenerCampoMedidaParaSegmento(hab, seg.id);
                      const hoverKey = `${hab.id}:${seg.id}`;
                      const hovered = cotaHover === hoverKey;
                      const label = `${pref}${longitudReal}`;
                      const miniW = Math.max(34, label.length * 6.5 + 10);
                      const hitW = Math.max(miniW + 10, 44);

                      return (
                        <g
                          key={`dm-${seg.id}`}
                          transform={`translate(${lx}, ${ly})${vertical ? ' rotate(-90)' : ''}${hovered ? ' scale(1.08)' : ''}`}
                          pointerEvents={bloquearInteraccionElementos ? 'none' : 'auto'}
                          role="button"
                          style={{ cursor: modoMoverHabitaciones ? 'move' : 'pointer' }}
                          onPointerEnter={() => setCotaHover(hoverKey)}
                          onPointerLeave={() =>
                            setCotaHover((prev) => (prev === hoverKey ? null : prev))
                          }
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          onPointerUp={(e) => {
                            e.stopPropagation();
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setCotaHover(null);
                            onEnfocarMedida?.(hab.id, campo);
                          }}
                        >
                          <title>
                            {`Editar ${ETIQUETAS_CAMPO_MEDIDA[campo]} de ${hab.nombre} (${longitudReal} cm)`}
                          </title>
                          {/* Área táctil cómoda para iPad */}
                          <rect
                            x={-hitW / 2}
                            y={-14}
                            width={hitW}
                            height={28}
                            rx={7}
                            fill="transparent"
                          />
                          <rect
                            x={-miniW / 2}
                            y={-8.5}
                            width={miniW}
                            height={17}
                            rx={4.5}
                            fill={hovered ? '#0284c7' : '#e0f2fe'}
                            fillOpacity={hovered ? 1 : 0.9}
                            stroke={hovered ? '#bae6fd' : '#38bdf8'}
                            strokeWidth={hovered ? 1.8 : 1}
                            pointerEvents="none"
                          />
                          <text
                            x={0}
                            y={0.5}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize={10}
                            fill={hovered ? '#ffffff' : '#0369a1'}
                            fontWeight={700}
                            pointerEvents="none"
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              }
              return null;
            })}

          {mostrarCotas && habitacionSeleccionada && (() => {
            const geomHab = getGeometriaVisualHabitacion(habitacionSeleccionada, bloquearDibujoPlano);
            const geomReal = getGeometriaRealHabitacion(habitacionSeleccionada);
            const mapaReal = new Map(geomReal.segmentosPared.map((s) => [s.id, s]));
            const pref = habitacionSeleccionada.medidaConfirmada ? '' : '~';
            return (
              <g pointerEvents="none">
                {geomHab.segmentosPared.map((seg) => {
                  const longitudReal = mapaReal.get(seg.id)?.longitudCm ?? seg.longitudCm;
                  const off = seg.longitudCm < 95 ? 18 : 26;
                  // Desplazar hacia fuera de la habitación (-nx, -ny)
                  const ox = -seg.nx * off;
                  const oy = -seg.ny * off;
                  const ex = -seg.nx * (off + 5);
                  const ey = -seg.ny * (off + 5);
                  const sx = -seg.nx * 6;
                  const sy = -seg.ny * 6;
                  const mid = puntoEnSegmento(seg, seg.longitudCm / 2);
                  const tx = mid.x + ox;
                  const ty = mid.y + oy;
                  const vertical = Math.abs(seg.uy) > 0.5;
                  const label = `${pref}${longitudReal} cm`;
                  const pillW = Math.max(54, label.length * 7 + 12);
                  const hitW = Math.max(pillW + 14, 62);
                  const campo = obtenerCampoMedidaParaSegmento(habitacionSeleccionada, seg.id);
                  const hoverKey = `${habitacionSeleccionada.id}:${seg.id}`;
                  const hovered = cotaHover === hoverKey;

                  return (
                    <g key={`dim-sel-${seg.id}`}>
                      <line
                        x1={seg.x1 + sx}
                        y1={seg.y1 + sy}
                        x2={seg.x1 + ex}
                        y2={seg.y1 + ey}
                        stroke="#0284c7"
                        strokeWidth={1.4}
                        pointerEvents="none"
                      />
                      <line
                        x1={seg.x2 + sx}
                        y1={seg.y2 + sy}
                        x2={seg.x2 + ex}
                        y2={seg.y2 + ey}
                        stroke="#0284c7"
                        strokeWidth={1.4}
                        pointerEvents="none"
                      />
                      <line
                        x1={seg.x1 + ox}
                        y1={seg.y1 + oy}
                        x2={seg.x2 + ox}
                        y2={seg.y2 + oy}
                        stroke="#0284c7"
                        strokeWidth={1.9}
                        pointerEvents="none"
                      />
                      <g
                        transform={`translate(${tx}, ${ty})${vertical ? ' rotate(-90)' : ''}${hovered ? ' scale(1.07)' : ''}`}
                        pointerEvents={bloquearInteraccionElementos ? 'none' : 'auto'}
                        role="button"
                        style={{ cursor: modoMoverHabitaciones ? 'move' : 'pointer' }}
                        onPointerEnter={() => setCotaHover(hoverKey)}
                        onPointerLeave={() =>
                          setCotaHover((prev) => (prev === hoverKey ? null : prev))
                        }
                        onPointerDown={(e) => {
                          e.stopPropagation();
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEnfocarMedida?.(habitacionSeleccionada.id, campo);
                        }}
                      >
                        <title>
                          {`Clic para editar ${ETIQUETAS_CAMPO_MEDIDA[campo]} (${longitudReal} cm)`}
                        </title>
                        {/* Área táctil invisible ampliada para iPad/iPhone */}
                        <rect
                          x={-hitW / 2}
                          y={-17}
                          width={hitW}
                          height={34}
                          rx={8}
                          fill="transparent"
                        />
                        <rect
                          x={-pillW / 2}
                          y={-10}
                          width={pillW}
                          height={20}
                          rx={5}
                          fill={hovered ? '#0369a1' : '#0284c7'}
                          stroke={hovered ? '#bae6fd' : '#ffffff'}
                          strokeWidth={hovered ? 2.4 : 1}
                          pointerEvents="none"
                        />
                        <text
                          x={0}
                          y={0.5}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={11}
                          fontWeight={700}
                          fill="#ffffff"
                          pointerEvents="none"
                        >
                          {label}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          })()}

          {/* 4A½. Escaleras paramétricas a escala (siempre visibles, independientes del toggle de muebles) */}
          <g pointerEvents={bloquearInteraccionElementos ? 'none' : undefined}>
            {planta.habitaciones.map((hab) =>
              (hab.escaleras ?? []).map((esc) => {
                const sel =
                  elementoSeleccionado?.habitacionId === hab.id &&
                  elementoSeleccionado.tipo === 'escalera' &&
                  elementoSeleccionado.id === esc.id;
                const dragging = arrastrandoEscaleraId === esc.id;
                const modoTxt =
                  esc.modoSentido === 'sube'
                    ? 'Solo sube'
                    : esc.modoSentido === 'baja'
                      ? 'Solo baja'
                      : 'Sube y baja';
                return (
                  <g
                    key={`escalera-2d-${esc.id}`}
                    style={{
                      cursor: modoMoverHabitaciones
                        ? 'move'
                        : dragging
                          ? 'grabbing'
                          : 'grab',
                    }}
                    onPointerDown={(e) => handleEscaleraPointerDown(e, hab, esc)}
                    onPointerMove={handleEscaleraPointerMove}
                    onPointerUp={handleEscaleraPointerUp}
                    onPointerCancel={handleEscaleraPointerUp}
                  >
                    <title>
                      {`${esc.nombre} · ${esc.forma.toUpperCase()} · ${modoTxt} (${esc.anchoCm}×${esc.largoCm} cm, ${esc.numPeldanos} peldaños)`}
                    </title>
                    {renderEscaleraVisual2D(hab, esc, sel, bloquearDibujoPlano)}
                  </g>
                );
              }),
            )}
          </g>

          {/* 4B. Muebles a escala (debajo de puertas/ventanas/tiradores para no bloquear nunca huecos) */}
          {mostrarMuebles && (
            <g pointerEvents={bloquearInteraccionElementos ? 'none' : undefined}>
              {planta.habitaciones.map((hab) =>
                hab.muebles.map((m) => {
                  const sel =
                    elementoSeleccionado?.habitacionId === hab.id &&
                    elementoSeleccionado.tipo === 'mueble' &&
                    elementoSeleccionado.id === m.id;
                  const efM = huecosEfectivosPorHab.get(hab.id);
                  const conf = detectarConflictosMueble(
                    hab,
                    m,
                    efM
                      ? {
                          puertas: efM.puertas.filter((p) => p.esCompartida),
                          ventanas: efM.ventanas.filter((v) => v.esCompartida),
                        }
                      : undefined,
                  );
                  const hayConflicto = conf.fueraDeHabitacion || conf.invadeBarrido;
                  const dragging = arrastrandoMuebleId === m.id;
                  return (
                    <g
                      key={`mueble-2d-${m.id}`}
                      style={{
                        cursor: modoMoverHabitaciones
                          ? 'move'
                          : dragging
                            ? 'grabbing'
                            : 'grab',
                      }}
                      onPointerDown={(e) => handleMueblePointerDown(e, hab, m)}
                      onPointerMove={handleMueblePointerMove}
                      onPointerUp={handleMueblePointerUp}
                      onPointerCancel={handleMueblePointerUp}
                    >
                      <title>
                        {`${m.nombre} (${m.anchoCm}×${m.fondoCm}×${m.altoCm} cm)${hayConflicto ? ` · ⚠ ${conf.mensajes.join(' / ')}` : ''}`}
                      </title>
                      {renderMuebleVisual2D(hab, m, sel, hayConflicto, bloquearDibujoPlano)}
                    </g>
                  );
                }),
              )}

              {/* Cotas temporales de paso libre alrededor del mueble seleccionado o arrastrado (valores REALES) */}
              {habitacionSeleccionada &&
                elementoSeleccionado?.habitacionId === habitacionSeleccionada.id &&
                elementoSeleccionado.tipo === 'mueble' &&
                (() => {
                  const muebleSel = habitacionSeleccionada.muebles.find(
                    (item) => item.id === elementoSeleccionado.id,
                  );
                  if (!muebleSel) return null;
                  const cotas = calcularCotasPasoLibreMueble(habitacionSeleccionada, muebleSel);
                  return (
                    <g pointerEvents="none">
                      {cotas.map((c) => {
                        const comodo = c.distanciaCm >= 60;
                        const color = comodo ? '#059669' : '#d97706';
                        const p1 = puntoLocalRealAPlantaVisual(
                          habitacionSeleccionada,
                          c.x1 - habitacionSeleccionada.x,
                          c.y1 - habitacionSeleccionada.y,
                          bloquearDibujoPlano,
                        );
                        const p2 = puntoLocalRealAPlantaVisual(
                          habitacionSeleccionada,
                          c.x2 - habitacionSeleccionada.x,
                          c.y2 - habitacionSeleccionada.y,
                          bloquearDibujoPlano,
                        );
                        const mx = (p1.x + p2.x) / 2;
                        const my = (p1.y + p2.y) / 2;
                        const txt = `${c.distanciaCm} cm`;
                        const pw = Math.max(38, txt.length * 6.2 + 8);
                        return (
                          <g key={`paso-${c.lado}`}>
                            <line
                              x1={p1.x}
                              y1={p1.y}
                              x2={p2.x}
                              y2={p2.y}
                              stroke={color}
                              strokeWidth={1.6}
                              strokeDasharray="4 3"
                            />
                            <circle cx={p1.x} cy={p1.y} r={2.5} fill={color} />
                            <circle cx={p2.x} cy={p2.y} r={2.5} fill={color} />
                            <rect
                              x={mx - pw / 2}
                              y={my - 8.5}
                              width={pw}
                              height={17}
                              rx={4}
                              fill={color}
                            />
                            <text
                              x={mx}
                              y={my + 0.5}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fontSize={9.5}
                              fontWeight={700}
                              fill="#ffffff"
                            >
                              {txt}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}
            </g>
          )}

          {/* 5. PRIORIDAD 1 y 0: Elementos arquitectónicos, puertas, ventanas y tiradores de la habitación seleccionada */}
          {habitacionSeleccionada && (
            <g pointerEvents={bloquearInteraccionElementos ? 'none' : undefined}>
              {habitacionSeleccionada.elementosArquitectonicos.map((el) => {
                const isV = elementoEsVerticalEnPlanta(habitacionSeleccionada, el);
                const wReal = isV ? el.fondoCm : el.anchoCm;
                const hReal = isV ? el.anchoCm : el.fondoCm;
                const p0 = puntoLocalRealAPlantaVisual(
                  habitacionSeleccionada,
                  el.x,
                  el.y,
                  bloquearDibujoPlano,
                );
                const p1 = puntoLocalRealAPlantaVisual(
                  habitacionSeleccionada,
                  el.x + wReal,
                  el.y + hReal,
                  bloquearDibujoPlano,
                );
                const gx = Math.min(p0.x, p1.x);
                const gy = Math.min(p0.y, p1.y);
                const w = Math.max(2, Math.abs(p1.x - p0.x));
                const h = Math.max(2, Math.abs(p1.y - p0.y));
                const sel =
                  elementoSeleccionado?.habitacionId === habitacionSeleccionada.id &&
                  elementoSeleccionado.tipo === 'elemento' &&
                  elementoSeleccionado.id === el.id;
                return (
                  <g key={`sel-el-${el.id}`}>
                    <rect
                      x={gx}
                      y={gy}
                      width={w}
                      height={h}
                      fill={sel ? 'rgba(14,165,233,0.12)' : 'transparent'}
                      stroke={sel ? '#0284c7' : 'none'}
                      strokeWidth={sel ? 2.5 : 0}
                      strokeDasharray={sel ? '5 3' : undefined}
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSeleccionarElemento({
                          habitacionId: habitacionSeleccionada.id,
                          tipo: 'elemento',
                          id: el.id,
                        });
                      }}
                    />
                    {sel &&
                      (['NO', 'NE', 'SO', 'SE'] as EsquinaResize[]).map((esq) => {
                        const cx = esq === 'NO' || esq === 'SO' ? gx : gx + w;
                        const cy = esq === 'NO' || esq === 'NE' ? gy : gy + h;
                        const cursor =
                          esq === 'NO' || esq === 'SE' ? 'nwse-resize' : 'nesw-resize';
                        return (
                          <g
                            key={`el-h-${esq}`}
                            style={{ cursor }}
                            onPointerDown={(e) => handleResizeElemDown(e, el, esq)}
                            onPointerMove={handleResizeElemMove}
                            onPointerUp={handleResizeElemUp}
                            onPointerCancel={handleResizeElemUp}
                          >
                            <circle cx={cx} cy={cy} r={handleHitR} fill="transparent" />
                            <rect
                              x={cx - handleVisualR}
                              y={cy - handleVisualR}
                              width={handleVisualR * 2}
                              height={handleVisualR * 2}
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
              })}

              {(huecosEfectivosPorHab.get(habitacionSeleccionada.id)?.ventanas ?? []).map((v) => {
                if (
                  !v.esCompartida &&
                  esHuecoNativoDuplicadoSecundario(
                    habitacionSeleccionada,
                    'ventana',
                    v,
                    planta.habitaciones,
                    paredesCompartidas,
                    bloquearDibujoPlano,
                    habitacionSeleccionadaId,
                  )
                ) {
                  return null;
                }
                const arrastrando = arrastrandoHuecoId === v.id;
                const sel =
                  elementoSeleccionado?.habitacionId === habitacionSeleccionada.id &&
                  elementoSeleccionado.tipo === 'ventana' &&
                  elementoSeleccionado.id === v.id;
                const match = v.esCompartida
                  ? obtenerParedesCompartidasDePared(
                      habitacionSeleccionada.id,
                      v.pared,
                      paredesCompartidas,
                    ).find((m) => m.compartida.id === v.paredCompartidaId) ?? null
                  : huecoEnTramoCompartido(
                      habitacionSeleccionada,
                      v.pared,
                      v.posicionCm,
                      v.anchoCm,
                      paredesCompartidas,
                      bloquearDibujoPlano,
                    );
                const ajuste: AjusteCompartido2D | undefined = match
                  ? {
                      offsetNormalCm: -match.separacionExteriorCm / 2,
                      grosorCorteCm: Math.max(11, match.distanciaPerpCm + 4),
                      ...(v.esCompartida
                        ? { posVisCm: v.posicionVisualCm, anchoVisCm: v.anchoVisualCm }
                        : {}),
                    }
                  : undefined;
                const { seg, x1, y1, x2, y2 } = calcularCoordsHueco2D(
                  habitacionSeleccionada,
                  v.pared,
                  v.posicionCm,
                  v.anchoCm,
                  bloquearDibujoPlano,
                  ajuste,
                );
                const metaComp = v.esCompartida
                  ? {
                      esCompartida: true as const,
                      habitacionOrigenId: v.habitacionOrigenId,
                      huecoOrigenId: v.huecoOrigenId,
                      paredOrigen: v.paredOrigen,
                    }
                  : undefined;
                const cursorResize = Math.abs(seg.ux) > 0.5 ? 'ew-resize' : 'ns-resize';
                return (
                  <g key={`drag-v-${v.id}`}>
                    <g
                      style={{ cursor: arrastrando ? 'grabbing' : 'grab' }}
                      onPointerDown={(e) =>
                        handleHuecoPointerDown(
                          e,
                          'ventana',
                          v.id,
                          v.pared,
                          v.posicionCm,
                          v.anchoCm,
                          v.altoCm,
                          metaComp,
                        )
                      }
                      onPointerMove={handleHuecoPointerMove}
                      onPointerUp={handleHuecoPointerUp}
                      onPointerCancel={handleHuecoPointerUp}
                    >
                      {renderVentanaVisual(
                        habitacionSeleccionada,
                        v,
                        true,
                        arrastrando || sel,
                        bloquearDibujoPlano,
                        ajuste,
                      )}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="transparent"
                        strokeWidth={28}
                        strokeLinecap="round"
                      />
                    </g>
                    {sel && (
                      <>
                        {(
                          [
                            { ext: 'izquierda' as const, cx: x1, cy: y1 },
                            { ext: 'derecha' as const, cx: x2, cy: y2 },
                          ]
                        ).map((hnd) => (
                          <g
                            key={`vh-${hnd.ext}`}
                            style={{ cursor: cursorResize }}
                            onPointerDown={(e) =>
                              handleResizeHuecoDown(
                                e,
                                'ventana',
                                v.id,
                                v.pared,
                                hnd.ext,
                                v.posicionCm,
                                v.anchoCm,
                                v.altoCm,
                                metaComp,
                              )
                            }
                            onPointerMove={handleResizeHuecoMove}
                            onPointerUp={handleResizeHuecoUp}
                            onPointerCancel={handleResizeHuecoUp}
                          >
                            <circle cx={hnd.cx} cy={hnd.cy} r={handleHitR} fill="transparent" />
                            <circle
                              cx={hnd.cx}
                              cy={hnd.cy}
                              r={handleVisualR}
                              fill="#ffffff"
                              stroke="#0284c7"
                              strokeWidth={2.4}
                              pointerEvents="none"
                            />
                          </g>
                        ))}
                      </>
                    )}
                  </g>
                );
              })}

              {(huecosEfectivosPorHab.get(habitacionSeleccionada.id)?.puertas ?? []).map((p) => {
                if (
                  !p.esCompartida &&
                  esHuecoNativoDuplicadoSecundario(
                    habitacionSeleccionada,
                    'puerta',
                    p,
                    planta.habitaciones,
                    paredesCompartidas,
                    bloquearDibujoPlano,
                    habitacionSeleccionadaId,
                  )
                ) {
                  return null;
                }
                const arrastrando = arrastrandoHuecoId === p.id;
                const sel =
                  elementoSeleccionado?.habitacionId === habitacionSeleccionada.id &&
                  elementoSeleccionado.tipo === 'puerta' &&
                  elementoSeleccionado.id === p.id;
                const match = p.esCompartida
                  ? obtenerParedesCompartidasDePared(
                      habitacionSeleccionada.id,
                      p.pared,
                      paredesCompartidas,
                    ).find((m) => m.compartida.id === p.paredCompartidaId) ?? null
                  : huecoEnTramoCompartido(
                      habitacionSeleccionada,
                      p.pared,
                      p.posicionCm,
                      p.anchoCm,
                      paredesCompartidas,
                      bloquearDibujoPlano,
                    );
                const ajuste: AjusteCompartido2D | undefined = match
                  ? {
                      offsetNormalCm: -match.separacionExteriorCm / 2,
                      grosorCorteCm: Math.max(11, match.distanciaPerpCm + 4),
                      ...(p.esCompartida
                        ? { posVisCm: p.posicionVisualCm, anchoVisCm: p.anchoVisualCm }
                        : {}),
                    }
                  : undefined;
                const { seg, x1, y1, x2, y2 } = calcularCoordsHueco2D(
                  habitacionSeleccionada,
                  p.pared,
                  p.posicionCm,
                  p.anchoCm,
                  bloquearDibujoPlano,
                  ajuste,
                );
                const metaComp = p.esCompartida
                  ? {
                      esCompartida: true as const,
                      habitacionOrigenId: p.habitacionOrigenId,
                      huecoOrigenId: p.huecoOrigenId,
                      paredOrigen: p.paredOrigen,
                    }
                  : undefined;
                const cursorResize = Math.abs(seg.ux) > 0.5 ? 'ew-resize' : 'ns-resize';
                return (
                  <g key={`drag-p-${p.id}`}>
                    <g
                      style={{ cursor: arrastrando ? 'grabbing' : 'grab' }}
                      onPointerDown={(e) =>
                        handleHuecoPointerDown(
                          e,
                          'puerta',
                          p.id,
                          p.pared,
                          p.posicionCm,
                          p.anchoCm,
                          p.altoCm,
                          metaComp,
                        )
                      }
                      onPointerMove={handleHuecoPointerMove}
                      onPointerUp={handleHuecoPointerUp}
                      onPointerCancel={handleHuecoPointerUp}
                    >
                      {renderPuertaVisual(
                        habitacionSeleccionada,
                        p,
                        true,
                        arrastrando || sel,
                        bloquearDibujoPlano,
                        ajuste,
                      )}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="transparent"
                        strokeWidth={28}
                        strokeLinecap="round"
                      />
                    </g>
                    {sel && (
                      <>
                        {(
                          [
                            { ext: 'izquierda' as const, cx: x1, cy: y1 },
                            { ext: 'derecha' as const, cx: x2, cy: y2 },
                          ]
                        ).map((hnd) => (
                          <g
                            key={`ph-${hnd.ext}`}
                            style={{ cursor: cursorResize }}
                            onPointerDown={(e) =>
                              handleResizeHuecoDown(
                                e,
                                'puerta',
                                p.id,
                                p.pared,
                                hnd.ext,
                                p.posicionCm,
                                p.anchoCm,
                                p.altoCm,
                                metaComp,
                              )
                            }
                            onPointerMove={handleResizeHuecoMove}
                            onPointerUp={handleResizeHuecoUp}
                            onPointerCancel={handleResizeHuecoUp}
                          >
                            <circle cx={hnd.cx} cy={hnd.cy} r={handleHitR} fill="transparent" />
                            <circle
                              cx={hnd.cx}
                              cy={hnd.cy}
                              r={handleVisualR}
                              fill="#ffffff"
                              stroke="#0284c7"
                              strokeWidth={2.4}
                              pointerEvents="none"
                            />
                          </g>
                        ))}
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* 5B. Modo «Ajustar dibujo (solo visual)»: tiradores táctiles de bordes (4/6) y esquinas (4/6) */}
          {modoAjusteVisual && habitacionSeleccionada && (() => {
            const { bordes, esquinas } = obtenerTiradoresVisualesHabitacion(habitacionSeleccionada);
            return (
              <g key={`ajuste-visual-${habitacionSeleccionada.id}`}>
                {/* Tiradores de borde (recortados ligeramente en los extremos para dar prioridad a las esquinas) */}
                {bordes.map((b) => {
                  const dx = b.x2 - b.x1;
                  const dy = b.y2 - b.y1;
                  const len = Math.max(1, Math.hypot(dx, dy));
                  const ux = dx / len;
                  const uy = dy / len;
                  const trim = Math.min(len * 0.28, ajusteCornerHitR * 0.85);
                  const hx1 = b.x1 + ux * trim;
                  const hy1 = b.y1 + uy * trim;
                  const hx2 = b.x2 - ux * trim;
                  const hy2 = b.y2 - uy * trim;
                  const barLen = Math.max(12, Math.min(len * 0.52, 38 * cmPorPx));
                  const halfBar = barLen / 2;
                  const bx = b.orientacion === 'horizontal' ? b.midX - halfBar : b.midX - ajusteEdgeBarThick / 2;
                  const by = b.orientacion === 'horizontal' ? b.midY - ajusteEdgeBarThick / 2 : b.midY - halfBar;
                  const bw = b.orientacion === 'horizontal' ? barLen : ajusteEdgeBarThick;
                  const bh = b.orientacion === 'horizontal' ? ajusteEdgeBarThick : barLen;
                  const cursor = b.orientacion === 'horizontal' ? 'ns-resize' : 'ew-resize';
                  const anchorX = b.orientacion === 'vertical' ? b.midX : 0;
                  const anchorY = b.orientacion === 'horizontal' ? b.midY : 0;

                  return (
                    <g
                      key={`av-edge-${b.id}`}
                      style={{ cursor }}
                      onPointerDown={(e) =>
                        handleAjusteVisualDown(
                          e,
                          b.paredVertical,
                          b.paredHorizontal,
                          anchorX,
                          anchorY,
                        )
                      }
                      onPointerMove={handleAjusteVisualMove}
                      onPointerUp={handleAjusteVisualUp}
                      onPointerCancel={handleAjusteVisualUp}
                    >
                      <title>{`Arrastra para ajustar solo el dibujo (${b.id})`}</title>
                      <line
                        x1={hx1}
                        y1={hy1}
                        x2={hx2}
                        y2={hy2}
                        stroke="transparent"
                        strokeWidth={ajusteEdgeHitW}
                        strokeLinecap="round"
                      />
                      <rect
                        x={bx}
                        y={by}
                        width={bw}
                        height={bh}
                        rx={ajusteEdgeBarThick / 2}
                        fill="#ea580c"
                        stroke="#ffffff"
                        strokeWidth={Math.max(1.2, 1.8 * cmPorPx)}
                        pointerEvents="none"
                      />
                    </g>
                  );
                })}

                {/* Tiradores de esquina (encima de los bordes, con rombo destacado en esquina interior de L) */}
                {esquinas.map((eq) => (
                  <g
                    key={`av-corner-${eq.clave}`}
                    style={{ cursor: eq.cursor }}
                    onPointerDown={(e) =>
                      handleAjusteVisualDown(
                        e,
                        eq.paredVertical,
                        eq.paredHorizontal,
                        eq.x,
                        eq.y,
                      )
                    }
                    onPointerMove={handleAjusteVisualMove}
                    onPointerUp={handleAjusteVisualUp}
                    onPointerCancel={handleAjusteVisualUp}
                  >
                    <title>
                      {eq.esEsquinaInteriorL
                        ? 'Esquina interior del recorte L (solo dibujo)'
                        : 'Arrastra la esquina para ajustar solo el dibujo'}
                    </title>
                    <circle cx={eq.x} cy={eq.y} r={ajusteCornerHitR} fill="transparent" />
                    {eq.esEsquinaInteriorL ? (
                      <rect
                        x={eq.x - ajusteCornerVisR}
                        y={eq.y - ajusteCornerVisR}
                        width={ajusteCornerVisR * 2}
                        height={ajusteCornerVisR * 2}
                        rx={2 * cmPorPx}
                        fill="#f97316"
                        stroke="#ffffff"
                        strokeWidth={Math.max(1.5, 2.2 * cmPorPx)}
                        transform={`rotate(45 ${eq.x} ${eq.y})`}
                        pointerEvents="none"
                      />
                    ) : (
                      <circle
                        cx={eq.x}
                        cy={eq.y}
                        r={ajusteCornerVisR}
                        fill="#ffffff"
                        stroke="#ea580c"
                        strokeWidth={Math.max(1.8, 2.6 * cmPorPx)}
                        pointerEvents="none"
                      />
                    )}
                  </g>
                ))}
              </g>
            );
          })()}

          {/* 6. Guías discontinuas finas al acoplarse magnéticamente */}
          {(guiasSnap.x || guiasSnap.y) && (
            <g pointerEvents="none">
              {guiasSnap.x && (
                <line
                  x1={guiasSnap.x.coord}
                  y1={guiasSnap.x.inicio}
                  x2={guiasSnap.x.coord}
                  y2={guiasSnap.x.fin}
                  stroke={modoAjusteVisual ? '#ea580c' : '#f59e0b'}
                  strokeWidth={modoAjusteVisual ? Math.max(1.4, 1.8 * cmPorPx) : 2}
                  strokeDasharray="6 4"
                />
              )}
              {guiasSnap.y && (
                <line
                  x1={guiasSnap.y.inicio}
                  y1={guiasSnap.y.coord}
                  x2={guiasSnap.y.fin}
                  y2={guiasSnap.y.coord}
                  stroke={modoAjusteVisual ? '#ea580c' : '#f59e0b'}
                  strokeWidth={modoAjusteVisual ? Math.max(1.4, 1.8 * cmPorPx) : 2}
                  strokeDasharray="6 4"
                />
              )}
            </g>
          )}
        </svg>
      )}
    </div>
  );
};
