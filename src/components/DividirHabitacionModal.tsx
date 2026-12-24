import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
  Lock,
  Scissors,
  SplitSquareHorizontal,
  SplitSquareVertical,
  X,
} from 'lucide-react';
import { Habitacion } from '../types/casa';
import {
  DireccionCorte,
  OpcionesDivisionHabitacion,
  analizarCorteHabitacion,
  calcularCajasCorte,
} from '../utils/dividirHabitacion';
import { redondearCm } from '../utils/geometria';

interface DividirHabitacionModalProps {
  habitacion: Habitacion;
  bloquearDibujoPlano: boolean;
  onCancelar: () => void;
  onConfirmar: (opciones: OpcionesDivisionHabitacion) => void;
}

export const DividirHabitacionModal: React.FC<DividirHabitacionModalProps> = ({
  habitacion,
  bloquearDibujoPlano,
  onCancelar,
  onConfirmar,
}) => {
  const [direccion, setDireccion] = useState<DireccionCorte>(() => {
    const preferida: DireccionCorte =
      habitacion.largoCm >= habitacion.anchoCm ? 'horizontal' : 'vertical';
    const otra: DireccionCorte = preferida === 'horizontal' ? 'vertical' : 'horizontal';
    if (analizarCorteHabitacion(habitacion, preferida).permitido) return preferida;
    if (analizarCorteHabitacion(habitacion, otra).permitido) return otra;
    return preferida;
  });

  const analisis = useMemo(
    () => analizarCorteHabitacion(habitacion, direccion),
    [habitacion, direccion],
  );

  const [puntoCorteCm, setPuntoCorteCm] = useState<number>(() => analisis.valorInicialCm);
  const [corteTexto, setCorteTexto] = useState<string>(() => String(analisis.valorInicialCm));
  const [nombrePrimera, setNombrePrimera] = useState<string>(`${habitacion.nombre} 1`);
  const [nombreSegunda, setNombreSegunda] = useState<string>(`${habitacion.nombre} 2`);
  const [unionAbierta, setUnionAbierta] = useState<boolean>(true);

  useEffect(() => {
    setPuntoCorteCm(analisis.valorInicialCm);
    setCorteTexto(String(analisis.valorInicialCm));
  }, [analisis.valorInicialCm, direccion, habitacion.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancelar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancelar]);

  const corteSeguro = Math.max(
    analisis.minCorteCm,
    Math.min(analisis.maxCorteCm, puntoCorteCm),
  );

  const [caja1, caja2] = useMemo(
    () => calcularCajasCorte(habitacion, direccion, corteSeguro),
    [habitacion, direccion, corteSeguro],
  );

  const totalDim = direccion === 'vertical' ? habitacion.anchoCm : habitacion.largoCm;
  const restanteCm = redondearCm(Math.max(0, totalDim - corteSeguro));
  const porcentaje1 = totalDim > 0 ? Math.round((corteSeguro / totalDim) * 100) : 50;
  const porcentaje2 = Math.max(0, 100 - porcentaje1);

  const etiqueta1 = direccion === 'horizontal' ? 'Arriba (superior)' : 'Izquierda';
  const etiqueta2 = direccion === 'horizontal' ? 'Abajo (inferior)' : 'Derecha';

  const handleCorteSlider = (val: number) => {
    const clamped = Math.max(analisis.minCorteCm, Math.min(analisis.maxCorteCm, Math.round(val)));
    setPuntoCorteCm(clamped);
    setCorteTexto(String(clamped));
  };

  const handleCorteInput = (raw: string) => {
    setCorteTexto(raw);
    const norm = raw.replace(',', '.').trim();
    if (norm === '' || norm === '.' || norm.endsWith('.')) return;
    const n = Number(norm);
    if (Number.isFinite(n)) {
      const clamped = Math.max(analisis.minCorteCm, Math.min(analisis.maxCorteCm, redondearCm(n)));
      setPuntoCorteCm(clamped);
    }
  };

  const handleCorteBlur = () => {
    setCorteTexto(String(corteSeguro));
  };

  // Cálculo del viewBox para la vista previa SVG
  const pad = Math.max(24, Math.max(habitacion.anchoCm, habitacion.largoCm) * 0.14);
  const vbX = habitacion.x - pad;
  const vbY = habitacion.y - pad;
  const vbW = Math.max(120, habitacion.anchoCm + pad * 2);
  const vbH = Math.max(120, habitacion.largoCm + pad * 2);
  const strokeUnit = Math.max(1.8, Math.max(habitacion.anchoCm, habitacion.largoCm) * 0.008);
  const fontBase = Math.max(11, Math.min(20, Math.min(habitacion.anchoCm, habitacion.largoCm) * 0.065));

  // Coordenadas exactas de la línea común de contacto entre caja1 y caja2
  const lineaCorte = useMemo(() => {
    if (direccion === 'vertical') {
      const xC = caja1.x + caja1.anchoCm;
      const y0 = Math.max(caja1.y, caja2.y);
      const y1 = Math.min(caja1.y + caja1.largoCm, caja2.y + caja2.largoCm);
      return { x1: xC, y1: y0, x2: xC, y2: y1 };
    }
    const yC = caja1.y + caja1.largoCm;
    const x0 = Math.max(caja1.x, caja2.x);
    const x1 = Math.min(caja1.x + caja1.anchoCm, caja2.x + caja2.anchoCm);
    return { x1: x0, y1: yC, x2: x1, y2: yC };
  }, [caja1, caja2, direccion]);

  const puedeConfirmar =
    analisis.permitido &&
    nombrePrimera.trim().length > 0 &&
    nombreSegunda.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeConfirmar) return;
    onConfirmar({
      direccion,
      puntoCorteCm: corteSeguro,
      nombrePrimera: nombrePrimera.trim(),
      nombreSegunda: nombreSegunda.trim(),
      unionAbierta,
    });
  };

  const truncar = (txt: string, max = 14) =>
    txt.trim().length > max ? `${txt.trim().slice(0, max - 1)}…` : txt.trim() || '—';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-5"
      onClick={onCancelar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-dividir-hab"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <Scissors className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3
                id="titulo-dividir-hab"
                className="truncate text-sm font-extrabold text-slate-900 sm:text-base"
              >
                Dividir «{habitacion.nombre}»
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                {habitacion.anchoCm} × {habitacion.largoCm} cm
                {habitacion.forma === 'L' ? ' · Forma en L' : ' · Rectangular'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelar}
            aria-label="Cerrar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* 1. Dirección del corte */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Dirección del corte
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setDireccion('horizontal')}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  direccion === 'horizontal'
                    ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <SplitSquareVertical className="h-4 w-4 shrink-0" />
                <span>Corte horizontal (Arriba / Abajo)</span>
              </button>
              <button
                type="button"
                onClick={() => setDireccion('vertical')}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  direccion === 'vertical'
                    ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <SplitSquareHorizontal className="h-4 w-4 shrink-0" />
                <span>Corte vertical (Izquierda / Derecha)</span>
              </button>
            </div>
          </div>

          {/* 2. Vista previa SVG en vivo */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
            <svg
              viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
              className="mx-auto block h-44 w-full max-w-md sm:h-48"
              role="img"
              aria-label="Vista previa de la división de la habitación"
            >
              {/* Parte 1 */}
              <rect
                x={caja1.x}
                y={caja1.y}
                width={caja1.anchoCm}
                height={caja1.largoCm}
                fill="#e0f2fe"
                stroke="#0284c7"
                strokeWidth={strokeUnit}
              />
              {/* Parte 2 */}
              <rect
                x={caja2.x}
                y={caja2.y}
                width={caja2.anchoCm}
                height={caja2.largoCm}
                fill="#d1fae5"
                stroke="#059669"
                strokeWidth={strokeUnit}
              />
              {/* Línea de corte */}
              <line
                x1={lineaCorte.x1}
                y1={lineaCorte.y1}
                x2={lineaCorte.x2}
                y2={lineaCorte.y2}
                stroke={unionAbierta ? '#d97706' : '#0f172a'}
                strokeWidth={strokeUnit * 1.9}
                strokeDasharray={unionAbierta ? `${strokeUnit * 4} ${strokeUnit * 3}` : undefined}
              />
              {/* Etiquetas Parte 1 */}
              <g pointerEvents="none">
                <text
                  x={caja1.x + caja1.anchoCm / 2}
                  y={caja1.y + caja1.largoCm / 2 - fontBase * 0.95}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontBase * 0.72}
                  fontWeight={800}
                  fill="#0369a1"
                >
                  {direccion === 'horizontal' ? 'ARRIBA' : 'IZQUIERDA'}
                </text>
                <text
                  x={caja1.x + caja1.anchoCm / 2}
                  y={caja1.y + caja1.largoCm / 2 + fontBase * 0.05}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontBase * 0.95}
                  fontWeight={800}
                  fill="#0f172a"
                >
                  {truncar(nombrePrimera)}
                </text>
                <text
                  x={caja1.x + caja1.anchoCm / 2}
                  y={caja1.y + caja1.largoCm / 2 + fontBase * 1.05}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontBase * 0.74}
                  fontWeight={700}
                  fill="#0369a1"
                >
                  {caja1.anchoCm}×{caja1.largoCm} cm
                </text>
              </g>
              {/* Etiquetas Parte 2 */}
              <g pointerEvents="none">
                <text
                  x={caja2.x + caja2.anchoCm / 2}
                  y={caja2.y + caja2.largoCm / 2 - fontBase * 0.95}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontBase * 0.72}
                  fontWeight={800}
                  fill="#047857"
                >
                  {direccion === 'horizontal' ? 'ABAJO' : 'DERECHA'}
                </text>
                <text
                  x={caja2.x + caja2.anchoCm / 2}
                  y={caja2.y + caja2.largoCm / 2 + fontBase * 0.05}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontBase * 0.95}
                  fontWeight={800}
                  fill="#0f172a"
                >
                  {truncar(nombreSegunda)}
                </text>
                <text
                  x={caja2.x + caja2.anchoCm / 2}
                  y={caja2.y + caja2.largoCm / 2 + fontBase * 1.05}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontBase * 0.74}
                  fontWeight={700}
                  fill="#047857"
                >
                  {caja2.anchoCm}×{caja2.largoCm} cm
                </text>
              </g>
            </svg>
            <div className="mt-1 flex items-center justify-center gap-3 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm border border-sky-600 bg-sky-100" />
                {etiqueta1}: {porcentaje1}%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm border border-emerald-600 bg-emerald-100" />
                {etiqueta2}: {porcentaje2}%
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className={`inline-block h-0.5 w-4 ${
                    unionAbierta ? 'border-t-2 border-dashed border-amber-500' : 'bg-slate-900'
                  }`}
                />
                {unionAbierta ? 'Paso abierto' : 'Tabique'}
              </span>
            </div>
          </div>

          {/* 3. Punto de corte (deslizador + cm) */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>
                Medida de {etiqueta1.toLowerCase()} (cm)
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-500">
                Restante: {restanteCm} cm
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={analisis.minCorteCm}
                max={analisis.maxCorteCm}
                step={1}
                disabled={!analisis.permitido || analisis.esCorteNaturalL}
                value={corteSeguro}
                onChange={(e) => handleCorteSlider(Number(e.target.value))}
                aria-label="Punto de corte en centímetros"
                className="h-2.5 flex-1 cursor-pointer accent-sky-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
              <div className="relative w-24 shrink-0">
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={!analisis.permitido || analisis.esCorteNaturalL}
                  value={corteTexto}
                  onChange={(e) => handleCorteInput(e.target.value)}
                  onBlur={handleCorteBlur}
                  aria-label="Corte en cm"
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-2.5 pr-8 text-right font-mono text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
                  cm
                </span>
              </div>
            </div>
            {analisis.permitido && !analisis.esCorteNaturalL && (
              <p className="text-[11px] text-slate-500">
                Rango permitido: de {analisis.minCorteCm} cm a {analisis.maxCorteCm} cm (mínimo 30 cm por parte).
              </p>
            )}
          </div>

          {/* Aviso de habitación en L o bloqueo de corte */}
          {analisis.aviso && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs leading-snug ${
                analisis.permitido
                  ? 'border-sky-200 bg-sky-50 text-sky-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {analisis.permitido ? (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{analisis.aviso}</span>
            </div>
          )}

          {/* 4. Nombres de las dos nuevas habitaciones */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wide text-sky-700">
                Habitación {etiqueta1.toLowerCase()}
              </span>
              <input
                type="text"
                value={nombrePrimera}
                onChange={(e) => setNombrePrimera(e.target.value)}
                placeholder="Ej. Escaleras"
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                Habitación {etiqueta2.toLowerCase()}
              </span>
              <input
                type="text"
                value={nombreSegunda}
                onChange={(e) => setNombreSegunda(e.target.value)}
                placeholder="Ej. Descansillo"
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </label>
          </div>

          {/* 5. Casilla Unión abierta sin tabique */}
          <label className="flex min-h-[46px] cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 select-none">
            <input
              type="checkbox"
              checked={unionAbierta}
              onChange={(e) => setUnionAbierta(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span>
              <strong className="font-bold text-slate-900">Unión abierta sin tabique</strong>
              <span className="block text-[11px] leading-snug text-slate-500">
                Las dos paredes enfrentadas del corte quedan abiertas para mantener el paso diáfano en 3D y no sumar m² inexistentes en Superficies ni Pintura.
              </span>
            </span>
          </label>

          {/* Aviso de compatibilidad con Bloquear dibujo */}
          {bloquearDibujoPlano && (
            <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 p-3 text-xs text-indigo-900">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                <strong>Dibujo bloqueado activo:</strong> se dividirá también la instantánea visual en la misma proporción para encajar exactamente en el hueco actual sin mover habitaciones vecinas.
              </span>
            </div>
          )}
        </div>

        {/* Pie de acciones */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onCancelar}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!puedeConfirmar}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Scissors className="h-4 w-4" />
            <span>Dividir habitación</span>
          </button>
        </div>
      </form>
    </div>
  );
};
