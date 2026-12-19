import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, Ruler } from 'lucide-react';
import {
  DIRECCIONES_PARED,
  ElementoArquitectonico,
  Habitacion,
  Planta,
  Puerta,
  Ventana,
} from '../types/casa';
import { obtenerSegmentosPared } from '../utils/geometria';
import { formatearM2 } from '../utils/superficies';

interface Planta2DViewProps {
  planta: Planta;
  habitacionSeleccionadaId: string | null;
  onSeleccionarHabitacion: (id: string) => void;
}

interface ViewBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
}

function calcularBoundsPlanta(habitaciones: Habitacion[]) {
  if (habitaciones.length === 0) {
    return { minX: 0, minY: 0, maxX: 600, maxY: 500 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const h of habitaciones) {
    minX = Math.min(minX, h.x);
    minY = Math.min(minY, h.y);
    maxX = Math.max(maxX, h.x + h.anchoCm);
    maxY = Math.max(maxY, h.y + h.largoCm);
  }
  return { minX, minY, maxX, maxY };
}

function renderPuerta2D(hab: Habitacion, p: Puerta) {
  const { x, y, anchoCm: W, largoCm: H } = hab;
  const pos = p.posicionCm;
  const w = p.anchoCm;
  const strokeMuro = '#ffffff';
  const strokeArco = '#0f172a';

  let x1 = x;
  let y1 = y;
  let x2 = x;
  let y2 = y;
  // Vector normal hacia el INTERIOR de la habitación
  let nx = 0;
  let ny = 0;

  if (p.pared === 'norte') {
    x1 = x + pos;
    y1 = y;
    x2 = x + pos + w;
    y2 = y;
    ny = 1;
  } else if (p.pared === 'sur') {
    x1 = x + pos;
    y1 = y + H;
    x2 = x + pos + w;
    y2 = y + H;
    ny = -1;
  } else if (p.pared === 'oeste') {
    x1 = x;
    y1 = y + pos;
    x2 = x;
    y2 = y + pos + w;
    nx = 1;
  } else {
    x1 = x + W;
    y1 = y + pos;
    x2 = x + W;
    y2 = y + pos + w;
    nx = -1;
  }

  const dirSign = p.apertura === 'exterior' ? -1 : 1;
  const dx = nx * dirSign * w;
  const dy = ny * dirSign * w;

  if (p.apertura === 'corredera') {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const ox = nx * 4;
    const oy = ny * 4;
    return (
      <g key={p.id}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={strokeMuro} strokeWidth={10} />
        <line
          x1={x1 + ox}
          y1={y1 + oy}
          x2={mx + ox + (x2 - x1) * 0.08}
          y2={my + oy + (y2 - y1) * 0.08}
          stroke="#0284c7"
          strokeWidth={3.5}
        />
        <line
          x1={mx - ox - (x2 - x1) * 0.08}
          y1={my - oy - (y2 - y1) * 0.08}
          x2={x2 - ox}
          y2={y2 - oy}
          stroke="#0284c7"
          strokeWidth={3.5}
        />
      </g>
    );
  }

  // Puerta abatible (hoja desde x1,y1 + arco hasta x2,y2)
  const leafX = x1 + dx;
  const leafY = y1 + dy;
  // Determinar sweep-flag según producto cruzado (leaf - hinge) x (end - hinge)
  const cross = dx * (y2 - y1) - dy * (x2 - x1);
  const sweep = cross > 0 ? 1 : 0;

  return (
    <g key={p.id}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={strokeMuro} strokeWidth={10} />
      <path
        d={`M ${x1} ${y1} L ${leafX} ${leafY} A ${w} ${w} 0 0 ${sweep} ${x2} ${y2}`}
        fill="rgba(56, 189, 248, 0.12)"
        stroke={strokeArco}
        strokeWidth={2.5}
        strokeDasharray="4 3"
      />
      <line x1={x1} y1={y1} x2={leafX} y2={leafY} stroke={strokeArco} strokeWidth={3.5} />
    </g>
  );
}

function renderVentana2D(hab: Habitacion, v: Ventana) {
  const { x, y, anchoCm: W, largoCm: H } = hab;
  const pos = v.posicionCm;
  const w = v.anchoCm;

  let x1 = x;
  let y1 = y;
  let x2 = x;
  let y2 = y;
  let nx = 0;
  let ny = 0;

  if (v.pared === 'norte') {
    x1 = x + pos;
    y1 = y;
    x2 = x + pos + w;
    y2 = y;
    ny = 1;
  } else if (v.pared === 'sur') {
    x1 = x + pos;
    y1 = y + H;
    x2 = x + pos + w;
    y2 = y + H;
    ny = -1;
  } else if (v.pared === 'oeste') {
    x1 = x;
    y1 = y + pos;
    x2 = x;
    y2 = y + pos + w;
    nx = 1;
  } else {
    x1 = x + W;
    y1 = y + pos;
    x2 = x + W;
    y2 = y + pos + w;
    nx = -1;
  }

  return (
    <g key={v.id}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={11} />
      <line
        x1={x1 + nx * 3}
        y1={y1 + ny * 3}
        x2={x2 + nx * 3}
        y2={y2 + ny * 3}
        stroke="#0284c7"
        strokeWidth={2.5}
      />
      <line
        x1={x1 - nx * 3}
        y1={y1 - ny * 3}
        x2={x2 - nx * 3}
        y2={y2 - ny * 3}
        stroke="#0284c7"
        strokeWidth={2.5}
      />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#bae6fd" strokeWidth={3} />
    </g>
  );
}

function renderElemento2D(hab: Habitacion, el: ElementoArquitectonico) {
  const isVerticalWall = el.anclaje === 'pared' && (el.pared === 'este' || el.pared === 'oeste');
  const w = isVerticalWall ? el.fondoCm : el.anchoCm;
  const h = isVerticalWall ? el.anchoCm : el.fondoCm;
  const gx = hab.x + el.x;
  const gy = hab.y + el.y;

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
      <g key={el.id}>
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
      <g key={el.id}>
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
      />
    );
  }

  return (
    <g key={el.id}>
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

export const Planta2DView: React.FC<Planta2DViewProps> = ({
  planta,
  habitacionSeleccionadaId,
  onSeleccionarHabitacion,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [mostrarCotas, setMostrarCotas] = useState(true);

  const bounds = useMemo(() => calcularBoundsPlanta(planta.habitaciones), [planta.habitaciones]);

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

  const [viewBox, setViewBox] = useState<ViewBoxState>(calcularViewBoxInicial);

  useEffect(() => {
    setViewBox(calcularViewBoxInicial());
  }, [planta.id, calcularViewBoxInicial]);

  // Estado de gestos táctiles y ratón (paneo + pinch-to-zoom)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startViewBox: ViewBoxState;
    startCenter: { x: number; y: number };
    startDist: number;
    moved: boolean;
  } | null>(null);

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

  const iniciarGesto = () => {
    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureRef.current = {
        startViewBox: viewBox,
        startCenter: pts[0],
        startDist: 0,
        moved: false,
      };
    } else if (pts.length >= 2) {
      const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current = {
        startViewBox: viewBox,
        startCenter: center,
        startDist: Math.max(10, dist),
        moved: true,
      };
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    iniciarGesto();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !gestureRef.current || !svgRef.current) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pts = Array.from(pointersRef.current.values());
    const g = gestureRef.current;

    if (pts.length === 1) {
      const dxPx = pts[0].x - g.startCenter.x;
      const dyPx = pts[0].y - g.startCenter.y;
      if (Math.hypot(dxPx, dyPx) > 6) {
        g.moved = true;
      }
      const scaleX = g.startViewBox.w / rect.width;
      const scaleY = g.startViewBox.h / rect.height;
      const scale = Math.max(scaleX, scaleY);
      setViewBox({
        ...g.startViewBox,
        x: g.startViewBox.x - dxPx * scale,
        y: g.startViewBox.y - dyPx * scale,
      });
    } else if (pts.length >= 2 && g.startDist > 0) {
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

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size > 0) {
      iniciarGesto();
    } else {
      // Dejar un breve instante para que onClick en habitaciones consulte si hubo arrastre
      window.setTimeout(() => {
        gestureRef.current = null;
      }, 0);
    }
  };

  const habitacionSeleccionada = planta.habitaciones.find((h) => h.id === habitacionSeleccionadaId);

  return (
    <div className="relative flex h-full w-full flex-col bg-slate-100">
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

      {/* Leyenda superior izquierda */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 hidden sm:flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white/90 px-3 py-1.5 text-xs text-slate-600 shadow-sm backdrop-blur">
        <span className="font-semibold text-slate-800">{planta.nombre}</span>
        <span>·</span>
        <span>{planta.habitaciones.length} estancias</span>
        <span>·</span>
        <span>Toca una habitación para editar · Arrastra o pellizca para zoom</span>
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
          className="h-full w-full flex-1 select-none cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'none' }}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <pattern id="grid50" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
            <pattern id="grid250" width="250" height="250" patternUnits="userSpaceOnUse">
              <rect width="250" height="250" fill="url(#grid50)" />
              <path d="M 250 0 L 0 0 0 250" fill="none" stroke="#cbd5e1" strokeWidth="1.8" />
            </pattern>
            <pattern
              id="exteriorTile"
              width="36"
              height="36"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 36 0 L 0 0 0 36"
                fill="none"
                stroke="rgba(120, 113, 108, 0.22)"
                strokeWidth="1.4"
              />
            </pattern>
          </defs>

          {/* Cuadrícula infinita amplia */}
          <rect x={-3000} y={-3000} width={8000} height={8000} fill="url(#grid250)" />

          {/* 1. Rellenos de habitaciones, zonasTecho y elementos arquitectónicos */}
          {planta.habitaciones.map((hab) => {
            const seleccionada = hab.id === habitacionSeleccionadaId;
            const areaM2 = (hab.anchoCm * hab.largoCm) / 10000;
            const minDim = Math.min(hab.anchoCm, hab.largoCm);
            const titleSize = Math.max(11, Math.min(18, minDim * 0.14));
            const subSize = Math.max(10, Math.min(14, minDim * 0.11));

            return (
              <g
                key={hab.id}
                onClick={(e) => {
                  e.stopPropagation();
                  if (gestureRef.current?.moved) return;
                  onSeleccionarHabitacion(hab.id);
                }}
                className="cursor-pointer"
              >
                {/* Suelo */}
                <rect
                  x={hab.x}
                  y={hab.y}
                  width={hab.anchoCm}
                  height={hab.largoCm}
                  fill={hab.esExterior ? '#e7d7c1' : hab.sueloColorHex || '#D8C8B8'}
                  fillOpacity={seleccionada ? 0.95 : 0.78}
                />
                {hab.esExterior && (
                  <rect
                    x={hab.x}
                    y={hab.y}
                    width={hab.anchoCm}
                    height={hab.largoCm}
                    fill="url(#exteriorTile)"
                  />
                )}

                {/* Highlight de selección */}
                {seleccionada && (
                  <rect
                    x={hab.x + 3}
                    y={hab.y + 3}
                    width={Math.max(0, hab.anchoCm - 6)}
                    height={Math.max(0, hab.largoCm - 6)}
                    fill="rgba(14, 165, 233, 0.10)"
                    stroke="#0284c7"
                    strokeWidth={3}
                    strokeDasharray="10 5"
                  />
                )}

                {/* Zonas de techo (desniveles / falsos techos) con línea discontinua y etiqueta */}
                {hab.zonasTecho.map((z) => (
                  <g key={z.id}>
                    <rect
                      x={hab.x + z.x}
                      y={hab.y + z.y}
                      width={z.anchoCm}
                      height={z.largoCm}
                      fill={z.colorHex || '#e0f2fe'}
                      fillOpacity={0.35}
                      stroke="#6366f1"
                      strokeWidth={2.5}
                      strokeDasharray="8 6"
                    />
                    <text
                      x={hab.x + z.x + z.anchoCm / 2}
                      y={hab.y + z.y + z.largoCm / 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill="#4338ca"
                    >
                      {z.nombre ? `${z.nombre} · ` : ''}h: {z.alturaCm} cm
                    </text>
                  </g>
                ))}

                {/* Elementos arquitectónicos */}
                {hab.elementosArquitectonicos.map((el) => renderElemento2D(hab, el))}

                {/* Etiqueta de nombre, m² y altura */}
                <g className="pointer-events-none">
                  <text
                    x={hab.x + hab.anchoCm / 2}
                    y={hab.y + hab.largoCm / 2 - subSize * 0.6}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={titleSize}
                    fontWeight={700}
                    fill={seleccionada ? '#0369a1' : '#0f172a'}
                  >
                    {hab.nombre}
                  </text>
                  <text
                    x={hab.x + hab.anchoCm / 2}
                    y={hab.y + hab.largoCm / 2 + subSize * 0.75}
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

          {/* 2. Muros reales (tabique / parcial) y pasos abiertos */}
          {planta.habitaciones.map((hab) => {
            const seleccionada = hab.id === habitacionSeleccionadaId;
            return (
              <g key={`walls-${hab.id}`} className="pointer-events-none">
                {DIRECCIONES_PARED.map((dir) => {
                  const geom = obtenerSegmentosPared(hab, dir, planta.habitaciones);
                  const toCoords = (segInicio: number, segFin: number) => {
                    if (dir === 'norte') {
                      return {
                        x1: hab.x + segInicio,
                        y1: hab.y,
                        x2: hab.x + segFin,
                        y2: hab.y,
                      };
                    }
                    if (dir === 'sur') {
                      return {
                        x1: hab.x + segInicio,
                        y1: hab.y + hab.largoCm,
                        x2: hab.x + segFin,
                        y2: hab.y + hab.largoCm,
                      };
                    }
                    if (dir === 'oeste') {
                      return {
                        x1: hab.x,
                        y1: hab.y + segInicio,
                        x2: hab.x,
                        y2: hab.y + segFin,
                      };
                    }
                    return {
                      x1: hab.x + hab.anchoCm,
                      y1: hab.y + segInicio,
                      x2: hab.x + hab.anchoCm,
                      y2: hab.y + segFin,
                    };
                  };

                  return (
                    <g key={dir}>
                      {geom.solidos.map((seg, i) => {
                        const c = toCoords(seg.inicioCm, seg.finCm);
                        return (
                          <line
                            key={`s-${i}`}
                            x1={c.x1}
                            y1={c.y1}
                            x2={c.x2}
                            y2={c.y2}
                            stroke={seleccionada ? '#0f172a' : '#334155'}
                            strokeWidth={seleccionada ? 7.5 : 6.5}
                            strokeLinecap="square"
                          />
                        );
                      })}
                      {/* En pasos abiertos no se dibuja muro; solo guía muy tenue si está seleccionada */}
                      {seleccionada &&
                        geom.abiertos.map((seg, i) => {
                          const c = toCoords(seg.inicioCm, seg.finCm);
                          return (
                            <line
                              key={`a-${i}`}
                              x1={c.x1}
                              y1={c.y1}
                              x2={c.x2}
                              y2={c.y2}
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

          {/* 3. Puertas y ventanas encima de los muros */}
          {planta.habitaciones.map((hab) => (
            <g key={`openings-${hab.id}`} className="pointer-events-none">
              {hab.ventanas.map((v) => renderVentana2D(hab, v))}
              {hab.puertas.map((p) => renderPuerta2D(hab, p))}
            </g>
          ))}

          {/* 4. Cotas automáticas en cm */}
          {mostrarCotas &&
            planta.habitaciones.map((hab) => {
              const seleccionada = hab.id === habitacionSeleccionadaId;
              const pref = hab.medidaConfirmada ? '' : '~';
              if (!seleccionada) {
                // Cotas compactas interiores para habitaciones no seleccionadas
                return (
                  <g key={`dim-mini-${hab.id}`} className="pointer-events-none" opacity={0.75}>
                    <text
                      x={hab.x + hab.anchoCm / 2}
                      y={hab.y + 15}
                      textAnchor="middle"
                      fontSize={10.5}
                      fill="#475569"
                      fontWeight={600}
                    >
                      {pref}
                      {hab.anchoCm} cm
                    </text>
                    <text
                      x={hab.x + 14}
                      y={hab.y + hab.largoCm / 2}
                      textAnchor="middle"
                      fontSize={10.5}
                      fill="#475569"
                      fontWeight={600}
                      transform={`rotate(-90 ${hab.x + 14} ${hab.y + hab.largoCm / 2})`}
                    >
                      {pref}
                      {hab.largoCm} cm
                    </text>
                  </g>
                );
              }
              return null;
            })}

          {/* Cotas destacadas con líneas de extensión para la habitación seleccionada */}
          {mostrarCotas && habitacionSeleccionada && (
            <g className="pointer-events-none">
              {(() => {
                const h = habitacionSeleccionada;
                const pref = h.medidaConfirmada ? '' : '~';
                const off = 26;
                return (
                  <>
                    {/* Cota horizontal superior (anchoCm) */}
                    <line
                      x1={h.x}
                      y1={h.y - 6}
                      x2={h.x}
                      y2={h.y - off - 6}
                      stroke="#0284c7"
                      strokeWidth={1.6}
                    />
                    <line
                      x1={h.x + h.anchoCm}
                      y1={h.y - 6}
                      x2={h.x + h.anchoCm}
                      y2={h.y - off - 6}
                      stroke="#0284c7"
                      strokeWidth={1.6}
                    />
                    <line
                      x1={h.x}
                      y1={h.y - off}
                      x2={h.x + h.anchoCm}
                      y2={h.y - off}
                      stroke="#0284c7"
                      strokeWidth={2}
                    />
                    <rect
                      x={h.x + h.anchoCm / 2 - 36}
                      y={h.y - off - 12}
                      width={72}
                      height={22}
                      rx={6}
                      fill="#0284c7"
                    />
                    <text
                      x={h.x + h.anchoCm / 2}
                      y={h.y - off - 0.5}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill="#ffffff"
                    >
                      {pref}
                      {h.anchoCm} cm
                    </text>

                    {/* Cota vertical izquierda (largoCm) */}
                    <line
                      x1={h.x - 6}
                      y1={h.y}
                      x2={h.x - off - 6}
                      y2={h.y}
                      stroke="#0284c7"
                      strokeWidth={1.6}
                    />
                    <line
                      x1={h.x - 6}
                      y1={h.y + h.largoCm}
                      x2={h.x - off - 6}
                      y2={h.y + h.largoCm}
                      stroke="#0284c7"
                      strokeWidth={1.6}
                    />
                    <line
                      x1={h.x - off}
                      y1={h.y}
                      x2={h.x - off}
                      y2={h.y + h.largoCm}
                      stroke="#0284c7"
                      strokeWidth={2}
                    />
                    <g
                      transform={`translate(${h.x - off}, ${h.y + h.largoCm / 2}) rotate(-90)`}
                    >
                      <rect x={-36} y={-11} width={72} height={22} rx={6} fill="#0284c7" />
                      <text
                        x={0}
                        y={0.5}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={12}
                        fontWeight={700}
                        fill="#ffffff"
                      >
                        {pref}
                        {h.largoCm} cm
                      </text>
                    </g>
                  </>
                );
              })()}
            </g>
          )}
        </svg>
      )}
    </div>
  );
};
