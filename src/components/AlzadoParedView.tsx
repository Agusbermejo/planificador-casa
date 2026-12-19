import React, { useMemo } from 'react';
import {
  DIRECCIONES_PARED,
  DireccionPared,
  ETIQUETAS_INSTALACION,
  ETIQUETAS_PARED,
  ElementoArquitectonico,
  Habitacion,
  InstalacionElectrica,
  Planta,
} from '../types/casa';
import {
  longitudParedCm,
  obtenerPerfilTechoPared,
  obtenerSegmentosPared,
} from '../utils/geometria';

interface AlzadoParedViewProps {
  planta: Planta;
  habitacion: Habitacion | null;
  paredActiva: DireccionPared;
  onCambiarPared: (dir: DireccionPared) => void;
  onSeleccionarHabitacion: (id: string) => void;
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
        <g>
          <circle cx={cx} cy={cy} r={8} fill="#ffffff" stroke={color} strokeWidth={2.2} />
          <circle cx={cx - 3} cy={cy} r={1.6} fill={color} />
          <circle cx={cx + 3} cy={cy} r={1.6} fill={color} />
        </g>
      );
    case 'interruptor':
      return (
        <g>
          <rect
            x={cx - 7.5}
            y={cy - 7.5}
            width={15}
            height={15}
            rx={3}
            fill="#ffffff"
            stroke={color}
            strokeWidth={2.2}
          />
          <line x1={cx - 3} y1={cy + 3} x2={cx + 3} y2={cy - 3} stroke={color} strokeWidth={2.2} />
        </g>
      );
    case 'punto_luz':
      return (
        <g>
          <circle cx={cx} cy={cy} r={8} fill="#fef9c3" stroke={color} strokeWidth={2.2} />
          <line x1={cx - 5} y1={cy - 5} x2={cx + 5} y2={cy + 5} stroke={color} strokeWidth={2} />
          <line x1={cx + 5} y1={cy - 5} x2={cx - 5} y2={cy + 5} stroke={color} strokeWidth={2} />
        </g>
      );
    case 'toma_tv':
      return (
        <g>
          <rect
            x={cx - 9}
            y={cy - 7}
            width={18}
            height={14}
            rx={2.5}
            fill="#ffffff"
            stroke={color}
            strokeWidth={2}
          />
          <text
            x={cx}
            y={cy + 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={7.5}
            fontWeight={800}
            fill={color}
          >
            TV
          </text>
        </g>
      );
    case 'toma_red':
      return (
        <g>
          <rect
            x={cx - 9}
            y={cy - 7}
            width={18}
            height={14}
            rx={2.5}
            fill="#ffffff"
            stroke={color}
            strokeWidth={2}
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
            LAN
          </text>
        </g>
      );
    case 'termostato':
      return (
        <g>
          <circle cx={cx} cy={cy} r={8.5} fill="#ffffff" stroke={color} strokeWidth={2.2} />
          <text
            x={cx}
            y={cy + 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={7.5}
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
          points={`${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}`}
          fill="#ffffff"
          stroke={color}
          strokeWidth={2.2}
        />
      );
  }
}

function renderElementoAlzado(el: ElementoArquitectonico, maxH: number) {
  const x = el.posicionParedCm;
  const yTop = maxH - (el.alturaSueloCm + el.altoCm);
  const w = el.anchoCm;
  const h = el.altoCm;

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
        />,
      );
    }
    return (
      <g key={el.id}>
        <rect
          x={x}
          y={yTop}
          width={w}
          height={h}
          fill="#e7e5e4"
          stroke="#57534e"
          strokeWidth={2.2}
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
        >
          {el.anchoCm} × {el.altoCm} cm
        </text>
      </g>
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
        />,
      );
    }
    return (
      <g key={el.id}>
        <rect
          x={x}
          y={yTop}
          width={w}
          height={h}
          rx={4}
          fill="#f8fafc"
          stroke="#475569"
          strokeWidth={2}
        />
        {ribs}
        <text
          x={x + w / 2}
          y={yTop - 7}
          textAnchor="middle"
          fontSize={10}
          fontWeight={600}
          fill="#334155"
        >
          {el.nombre} ({w}×{h})
        </text>
      </g>
    );
  }

  return (
    <g key={el.id}>
      <rect
        x={x}
        y={yTop}
        width={w}
        height={h}
        rx={3}
        fill="#e0f2fe"
        stroke="#0369a1"
        strokeWidth={2}
      />
      <text
        x={x + w / 2}
        y={yTop + h / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={11}
        fontWeight={700}
        fill="#0c4a6e"
      >
        {el.nombre}
      </text>
    </g>
  );
}

export const AlzadoParedView: React.FC<AlzadoParedViewProps> = ({
  planta,
  habitacion,
  paredActiva,
  onCambiarPared,
  onSeleccionarHabitacion,
}) => {
  const datos = useMemo(() => {
    if (!habitacion) return null;
    const wallLen = longitudParedCm(habitacion, paredActiva);
    const geom = obtenerSegmentosPared(habitacion, paredActiva, planta.habitaciones);
    const perfil = obtenerPerfilTechoPared(habitacion, paredActiva);
    const maxH = Math.max(
      habitacion.alturaTechoCm,
      ...perfil.map((t) => t.alturaCm),
      260,
    );
    const puertas = habitacion.puertas.filter((p) => p.pared === paredActiva);
    const ventanas = habitacion.ventanas.filter((v) => v.pared === paredActiva);
    const instalaciones = habitacion.instalaciones.filter((i) => i.pared === paredActiva);
    const instalacionesTecho = habitacion.instalaciones.filter((i) => i.pared === 'techo');
    const elementos = habitacion.elementosArquitectonicos.filter(
      (e) => e.anclaje === 'pared' && e.pared === paredActiva,
    );
    return {
      wallLen,
      geom,
      perfil,
      maxH,
      puertas,
      ventanas,
      instalaciones,
      instalacionesTecho,
      elementos,
    };
  }, [habitacion, paredActiva, planta.habitaciones]);

  if (!habitacion || !datos) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center text-slate-500">
        <p className="text-base font-medium text-slate-700">Selecciona una habitación</p>
        <p className="mt-1 text-sm">
          Elige una estancia para ver el alzado frontal de sus paredes Norte, Sur, Este u Oeste.
        </p>
      </div>
    );
  }

  const { wallLen, geom, perfil, maxH, puertas, ventanas, instalaciones, instalacionesTecho, elementos } =
    datos;
  const pared = habitacion.paredes[paredActiva];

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

  return (
    <div className="flex h-full flex-col bg-slate-100">
      {/* Barra de selección de habitación y pared */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <label htmlFor="alzado-hab-select" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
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

        {/* Selector táctil de 4 paredes */}
        <div className="flex items-center gap-1.5">
          {DIRECCIONES_PARED.map((dir) => {
            const p = habitacion.paredes[dir];
            const active = dir === paredActiva;
            return (
              <button
                key={dir}
                type="button"
                onClick={() => onCambiarPared(dir)}
                className={`min-h-[40px] rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {ETIQUETAS_PARED[dir]}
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
        {perfil.length > 1 && (
          <span className="font-semibold text-indigo-700">
            · Perfil con {perfil.length} tramos de altura
          </span>
        )}
      </div>

      {/* Lienzo SVG frontal a escala */}
      <div className="flex-1 overflow-auto p-3 sm:p-5">
        <div className="mx-auto flex h-full min-h-[340px] max-w-5xl items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <svg
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            className="h-full max-h-[640px] w-full select-none"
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
                <line x1="0" y1="0" x2="0" y2="14" stroke="#38bdf8" strokeWidth="2.5" opacity="0.35" />
              </pattern>
            </defs>

            {/* Fondo de pared respetando el perfil real del techo */}
            <polygon
              points={polyPoints.join(' ')}
              fill={pared.colorHex || '#F5F5F0'}
              stroke="#1e293b"
              strokeWidth={3}
            />
            <polygon points={polyPoints.join(' ')} fill="url(#alzadoGrid50)" />

            {/* Línea de referencia si el techo tiene tramos rebajados */}
            {perfil.some((t) => t.alturaCm !== habitacion.alturaTechoCm) && (
              <line
                x1={0}
                y1={maxH - habitacion.alturaTechoCm}
                x2={wallLen}
                y2={maxH - habitacion.alturaTechoCm}
                stroke="#6366f1"
                strokeWidth={1.5}
                strokeDasharray="6 5"
              />
            )}

            {/* Etiquetas de altura de cada tramo del techo escalonado */}
            {perfil.map((tramo, idx) => {
              const yTecho = maxH - tramo.alturaCm;
              const cx = (tramo.inicioCm + tramo.finCm) / 2;
              return (
                <g key={`tramo-${idx}`}>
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

            {/* Indicación de pasos abiertos (pared abierta o parcial) */}
            {geom.abiertos.map((seg, i) => (
              <g key={`open-${i}`}>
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

            {/* Elementos arquitectónicos anclados a esta pared */}
            {elementos.map((el) => renderElementoAlzado(el, maxH))}

            {/* Puertas en esta pared */}
            {puertas.map((p) => {
              const yTop = maxH - p.altoCm;
              return (
                <g key={p.id}>
                  <rect
                    x={p.posicionCm}
                    y={yTop}
                    width={p.anchoCm}
                    height={p.altoCm}
                    fill="#f8fafc"
                    stroke="#334155"
                    strokeWidth={2.5}
                  />
                  <rect
                    x={p.posicionCm + 5}
                    y={yTop + 5}
                    width={Math.max(0, p.anchoCm - 10)}
                    height={Math.max(0, p.altoCm - 5)}
                    fill="#fefce8"
                    stroke="#94a3b8"
                    strokeWidth={1.4}
                  />
                  {p.apertura === 'corredera' ? (
                    <line
                      x1={p.posicionCm + p.anchoCm / 2}
                      y1={yTop + 5}
                      x2={p.posicionCm + p.anchoCm / 2}
                      y2={maxH}
                      stroke="#64748b"
                      strokeWidth={2}
                    />
                  ) : (
                    <circle
                      cx={p.posicionCm + p.anchoCm - 12}
                      cy={maxH - 100}
                      r={3.5}
                      fill="#475569"
                    />
                  )}
                  <text
                    x={p.posicionCm + p.anchoCm / 2}
                    y={yTop + p.altoCm / 2 - 6}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={700}
                    fill="#1e293b"
                  >
                    Puerta ({p.apertura})
                  </text>
                  <text
                    x={p.posicionCm + p.anchoCm / 2}
                    y={yTop + p.altoCm / 2 + 10}
                    textAnchor="middle"
                    fontSize={10.5}
                    fill="#475569"
                  >
                    {p.anchoCm} × {p.altoCm} cm · x={p.posicionCm}
                  </text>
                </g>
              );
            })}

            {/* Ventanas en esta pared */}
            {ventanas.map((v) => {
              const yTop = maxH - (v.alturaSueloCm + v.altoCm);
              return (
                <g key={v.id}>
                  <rect
                    x={v.posicionCm}
                    y={yTop}
                    width={v.anchoCm}
                    height={v.altoCm}
                    fill="#e0f2fe"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                  />
                  <line
                    x1={v.posicionCm + v.anchoCm / 2}
                    y1={yTop}
                    x2={v.posicionCm + v.anchoCm / 2}
                    y2={yTop + v.altoCm}
                    stroke="#0284c7"
                    strokeWidth={1.6}
                  />
                  <text
                    x={v.posicionCm + v.anchoCm / 2}
                    y={yTop + v.altoCm / 2 - 5}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={700}
                    fill="#0369a1"
                  >
                    Ventana {v.anchoCm}×{v.altoCm}
                  </text>
                  <text
                    x={v.posicionCm + v.anchoCm / 2}
                    y={yTop + v.altoCm / 2 + 10}
                    textAnchor="middle"
                    fontSize={10}
                    fill="#0369a1"
                  >
                    x={v.posicionCm} · suelo={v.alturaSueloCm} cm
                  </text>
                  {/* Cota de altura desde suelo */}
                  <line
                    x1={v.posicionCm + v.anchoCm / 2}
                    y1={yTop + v.altoCm}
                    x2={v.posicionCm + v.anchoCm / 2}
                    y2={maxH}
                    stroke="#0284c7"
                    strokeWidth={1.2}
                    strokeDasharray="4 3"
                  />
                </g>
              );
            })}

            {/* Instalaciones eléctricas con icono + cotas desde esquina izquierda y desde suelo */}
            {instalaciones.map((inst) => {
              const cx = inst.posicionCm;
              const cy = maxH - inst.alturaSueloCm;
              const color = colorInstalacion(inst.tipo);
              return (
                <g key={inst.id}>
                  {/* Guías de cota a izquierda y al suelo */}
                  <line
                    x1={0}
                    y1={cy}
                    x2={cx}
                    y2={cy}
                    stroke={color}
                    strokeWidth={1.1}
                    strokeDasharray="3 3"
                    opacity={0.7}
                  />
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx}
                    y2={maxH}
                    stroke={color}
                    strokeWidth={1.1}
                    strokeDasharray="3 3"
                    opacity={0.7}
                  />
                  {renderIconoInstalacion(inst, cx, cy, color)}
                  {inst.unidades > 1 && (
                    <text
                      x={cx + 12}
                      y={cy - 8}
                      fontSize={9.5}
                      fontWeight={800}
                      fill={color}
                    >
                      ×{inst.unidades}
                    </text>
                  )}
                  {/* Etiqueta con distancia izquierda y altura suelo */}
                  <rect
                    x={cx - 42}
                    y={cy - 26}
                    width={84}
                    height={15}
                    rx={4}
                    fill="rgba(255,255,255,0.92)"
                    stroke={color}
                    strokeWidth={0.8}
                  />
                  <text
                    x={cx}
                    y={cy - 18}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={8.5}
                    fontWeight={700}
                    fill={color}
                  >
                    ←{inst.posicionCm} · ↑{inst.alturaSueloCm} cm
                  </text>
                  <title>
                    {ETIQUETAS_INSTALACION[inst.tipo]} ({inst.unidades} ud.) — izq: {inst.posicionCm} cm,
                    suelo: {inst.alturaSueloCm} cm {inst.notas ? `· ${inst.notas}` : ''}
                  </title>
                </g>
              );
            })}

            {/* Línea de suelo (cota 0 cm) */}
            <line x1={-16} y1={maxH} x2={wallLen + 16} y2={maxH} stroke="#0f172a" strokeWidth={4} />
            <text x={-20} y={maxH + 4} textAnchor="end" fontSize={10} fontWeight={700} fill="#475569">
              0 cm
            </text>

            {/* Cota horizontal inferior (longitud de pared) */}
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

            {/* Cota vertical izquierda (altura principal) */}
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
          </svg>
        </div>
      </div>

      {/* Pie informativo con instalaciones en esta pared o en techo */}
      {(instalaciones.length > 0 || instalacionesTecho.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
          {instalaciones.map((inst) => (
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
                (izq. {inst.posicionCm} cm · suelo {inst.alturaSueloCm} cm)
              </span>
            </span>
          ))}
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
