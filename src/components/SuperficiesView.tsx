import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers, Palette, Plus, SquareStack } from 'lucide-react';
import { MuestraPintura, ProyectoCasa } from '../types/casa';
import {
  OverridePinturaColor,
  calcularResumenPinturaProyecto,
  calcularSuperficiesProyecto,
  formatearLitros,
  formatearM2,
} from '../utils/superficies';
import { generarId } from '../utils/storage';

interface SuperficiesViewProps {
  proyecto: ProyectoCasa;
  onIrAHabitacion?: (plantaId: string, habitacionId: string) => void;
  onActualizarPaletaPinturas?: (paleta: MuestraPintura[]) => void;
}

export const SuperficiesView: React.FC<SuperficiesViewProps> = ({
  proyecto,
  onIrAHabitacion,
  onActualizarPaletaPinturas,
}) => {
  const [descontarArmarios, setDescontarArmarios] = useState(false);
  const [incluirExterioresPintura, setIncluirExterioresPintura] = useState(false);
  const [margenDesperdicioPct, setMargenDesperdicioPct] = useState<number>(10);
  const [margenTexto, setMargenTexto] = useState<string>('10');
  const [overridesPintura, setOverridesPintura] = useState<Record<string, OverridePinturaColor>>(
    {},
  );
  const [gruposExpandidos, setGruposExpandidos] = useState<Record<string, boolean>>({});

  const resumen = useMemo(() => calcularSuperficiesProyecto(proyecto), [proyecto]);
  const resumenPintura = useMemo(
    () =>
      calcularResumenPinturaProyecto(proyecto, {
        descontarArmarios,
        margenDesperdicioPct,
        incluirExteriores: incluirExterioresPintura,
        overridesPorHex: overridesPintura,
      }),
    [proyecto, descontarArmarios, margenDesperdicioPct, incluirExterioresPintura, overridesPintura],
  );

  const actualizarParamPintura = (
    colorHex: string,
    muestraId: string | null,
    parcial: OverridePinturaColor,
  ) => {
    if (muestraId && onActualizarPaletaPinturas && proyecto.paletaPinturas) {
      onActualizarPaletaPinturas(
        proyecto.paletaPinturas.map((m) =>
          m.id === muestraId
            ? {
                ...m,
                ...(parcial.rendimientoM2PorLitro !== undefined
                  ? { rendimientoM2PorLitro: Math.max(0.5, parcial.rendimientoM2PorLitro) }
                  : {}),
                ...(parcial.manos !== undefined
                  ? { manos: Math.max(1, Math.round(parcial.manos)) }
                  : {}),
              }
            : m,
        ),
      );
      return;
    }
    setOverridesPintura((prev) => ({
      ...prev,
      [colorHex]: { ...prev[colorHex], ...parcial },
    }));
  };

  const guardarColorPersonalizadoEnPaleta = (
    colorHex: string,
    rendimientoM2PorLitro: number,
    manos: number,
  ) => {
    if (!onActualizarPaletaPinturas) return;
    const actuales = proyecto.paletaPinturas ?? [];
    const nueva: MuestraPintura = {
      id: generarId('pintura'),
      nombre: `Color ${colorHex}`,
      colorHex,
      uso: 'ambos',
      rendimientoM2PorLitro,
      manos,
    };
    onActualizarPaletaPinturas([...actuales, nueva]);
  };

  const toggleGrupo = (clave: string) => {
    setGruposExpandidos((prev) => ({ ...prev, [clave]: !prev[clave] }));
  };

  const paredesNetasIntTotal = descontarArmarios
    ? resumen.paredesNetasInteriorSinArmariosM2
    : resumen.paredesNetasInteriorM2;

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Cabecera y conmutador de armarios empotrados */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Cálculo automático de superficies (en tiempo real)
            </h2>
            <p className="text-xs text-slate-500">
              Derivado al instante desde las medidas en cm · Nunca guardado en casa.json
            </p>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800 select-none">
            <input
              type="checkbox"
              checked={descontarArmarios}
              onChange={(e) => setDescontarArmarios(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span>Descontar área frontal de armarios empotrados</span>
          </label>
        </div>

        {/* Tarjetas Total Vivienda */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Suelo Total Vivienda
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatearM2(resumen.sueloTotalM2)} m²
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
              <span className="rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-sky-800">
                Interior: {formatearM2(resumen.sueloInteriorM2)} m²
              </span>
              <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                Exterior: {formatearM2(resumen.sueloExteriorM2)} m²
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Techo Total (Interior)
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatearM2(resumen.techoHorizontalM2)} m²
            </div>
            <div className="mt-2 text-xs text-slate-600">
              Frentes verticales de desnivel:{' '}
              <strong className="text-indigo-700">
                {formatearM2(resumen.techoFrentesM2)} m²
              </strong>
              <span className="ml-1 text-slate-400">(Exterior: 0,00 m²)</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Paredes Brutas (Interior)
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatearM2(resumen.paredesBrutasInteriorM2)} m²
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Excluye pasos abiertos/parciales · Perímetro ext.:{' '}
              <strong>{formatearM2(resumen.paredesBrutasExteriorM2)} m²</strong>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-sky-800">
              Paredes Netas (Interior)
            </div>
            <div className="mt-1 text-2xl font-extrabold text-sky-950">
              {formatearM2(paredesNetasIntTotal)} m²
            </div>
            <div className="mt-2 text-xs text-sky-900/80">
              {descontarArmarios
                ? 'Sin puertas, ventanas ni armarios'
                : 'Sin puertas ni ventanas'}{' '}
              · Ext. neto: <strong>{formatearM2(resumen.paredesNetasExteriorM2)} m²</strong>
            </div>
          </div>
        </div>

        {/* Resumen de pintura y calculadora automática de litros */}
        <section className="overflow-hidden rounded-2xl border border-indigo-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-indigo-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Resumen de pintura y cálculo de litros
                </h3>
                <p className="text-[11px] text-slate-500">
                  Fórmula: (m² × manos / rendimiento) × (1 + margen) · Respeta el filtro de armarios
                  y excluye pasos abiertos
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={incluirExterioresPintura}
                  onChange={(e) => setIncluirExterioresPintura(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Incluir exteriores</span>
              </label>

              <div className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-2.5 py-1">
                <span className="text-[11px] font-bold text-slate-600">Margen:</span>
                {[5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setMargenDesperdicioPct(pct);
                      setMargenTexto(String(pct));
                    }}
                    className={`min-h-[28px] rounded-lg px-2 py-0.5 text-xs font-bold transition ${
                      margenDesperdicioPct === pct
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
                <div className="relative w-14">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={margenTexto}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setMargenTexto(raw);
                      const n = Number(raw.replace(',', '.').trim());
                      if (raw.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100) {
                        setMargenDesperdicioPct(n);
                      }
                    }}
                    onBlur={() => setMargenTexto(String(margenDesperdicioPct))}
                    aria-label="Margen de desperdicio en porcentaje"
                    className="min-h-[30px] w-full rounded-lg border border-slate-300 px-1.5 pr-4 text-right font-mono text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          {resumenPintura.colores.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">
              No hay superficies pintables calculadas todavía.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Color / Muestra</th>
                    {proyecto.plantas.map((pl) => (
                      <th key={`th-pl-${pl.id}`} className="px-2.5 py-3 text-right">
                        {pl.nombre} (m²)
                      </th>
                    ))}
                    <th className="px-2.5 py-3 text-right">Paredes</th>
                    <th className="px-2.5 py-3 text-right">Techos</th>
                    <th className="px-2.5 py-3 text-right">Total m²</th>
                    <th className="px-2.5 py-3 text-center">Manos</th>
                    <th className="px-2.5 py-3 text-center">Rend. (m²/L)</th>
                    <th className="px-4 py-3 text-right">Litros est.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resumenPintura.colores.map((c) => (
                    <tr key={c.colorHex} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-7 shrink-0 rounded-lg border border-slate-300 shadow-xs"
                            style={{ backgroundColor: c.colorHex }}
                          />
                          <div className="min-w-0 leading-tight">
                            <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                              <span>{c.nombre}</span>
                              {c.codigo && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                                  {c.codigo}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                              <span className="font-mono">{c.colorHex}</span>
                              {!c.muestraId && onActualizarPaletaPinturas && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    guardarColorPersonalizadoEnPaleta(
                                      c.colorHex,
                                      c.rendimientoM2PorLitro,
                                      c.manos,
                                    )
                                  }
                                  className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                  Guardar en paleta
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {c.porPlanta.map((pl) => (
                        <td
                          key={`${c.colorHex}-${pl.plantaId}`}
                          className="px-2.5 py-3 text-right font-mono text-xs text-slate-600"
                          title={`Paredes: ${formatearM2(pl.paredesM2)} m² · Techos: ${formatearM2(pl.techosM2)} m² · ${formatearLitros(pl.litros)} L`}
                        >
                          {pl.totalM2 > 0 ? formatearM2(pl.totalM2) : '—'}
                        </td>
                      ))}

                      <td className="px-2.5 py-3 text-right font-mono text-xs text-slate-700">
                        {formatearM2(c.paredesM2)}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono text-xs text-slate-700">
                        {formatearM2(c.techosM2)}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono font-bold text-slate-900">
                        {formatearM2(c.totalM2)}
                      </td>

                      <td className="px-2.5 py-3 text-center">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={c.manos}
                          onChange={(e) => {
                            const n = Number(e.target.value.replace(',', '.').trim());
                            if (Number.isFinite(n) && n >= 1 && n <= 6) {
                              actualizarParamPintura(c.colorHex, c.muestraId, {
                                manos: Math.round(n),
                              });
                            }
                          }}
                          aria-label={`Manos para ${c.nombre}`}
                          className="min-h-[34px] w-12 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-2.5 py-3 text-center">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={c.rendimientoM2PorLitro}
                          onChange={(e) => {
                            const n = Number(e.target.value.replace(',', '.').trim());
                            if (Number.isFinite(n) && n >= 1 && n <= 30) {
                              actualizarParamPintura(c.colorHex, c.muestraId, {
                                rendimientoM2PorLitro: n,
                              });
                            }
                          }}
                          aria-label={`Rendimiento en m2 por litro para ${c.nombre}`}
                          className="min-h-[34px] w-14 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-4 py-3 text-right">
                        <span className="inline-block rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-sm font-extrabold text-indigo-900">
                          {formatearLitros(c.litros)} L
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-indigo-100 bg-indigo-50/40 font-bold text-slate-900">
                  <tr>
                    <td className="px-4 py-3">Total pintura vivienda</td>
                    {proyecto.plantas.map((pl) => {
                      const sumaPlanta = resumenPintura.colores.reduce((acc, c) => {
                        const found = c.porPlanta.find((p) => p.plantaId === pl.id);
                        return acc + (found?.totalM2 ?? 0);
                      }, 0);
                      return (
                        <td
                          key={`tf-pl-${pl.id}`}
                          className="px-2.5 py-3 text-right font-mono text-xs text-slate-700"
                        >
                          {formatearM2(sumaPlanta)}
                        </td>
                      );
                    })}
                    <td className="px-2.5 py-3 text-right font-mono text-xs">
                      {formatearM2(resumenPintura.totalParedesM2)}
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono text-xs">
                      {formatearM2(resumenPintura.totalTechosM2)}
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono">
                      {formatearM2(resumenPintura.totalM2)}
                    </td>
                    <td colSpan={2} className="px-2.5 py-3 text-center text-xs text-slate-500">
                      +{margenDesperdicioPct}% margen
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-base font-extrabold text-indigo-950">
                      {formatearLitros(resumenPintura.totalLitros)} L
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        {/* Resumen por Planta */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <Layers className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-800">Resumen por planta</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/60 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Planta</th>
                  <th className="px-3 py-3 text-right">Suelo Int.</th>
                  <th className="px-3 py-3 text-right">Suelo Ext.</th>
                  <th className="px-3 py-3 text-right">Techo Horiz.</th>
                  <th className="px-3 py-3 text-right">Frentes Techo</th>
                  <th className="px-3 py-3 text-right">Paredes Brutas (Int.)</th>
                  <th className="px-3 py-3 text-right">Paredes Netas (Int.)</th>
                  <th className="px-4 py-3 text-right">Paredes Netas (Ext.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resumen.plantas.map((pl) => {
                  const pNetInt = descontarArmarios
                    ? pl.paredesNetasInteriorSinArmariosM2
                    : pl.paredesNetasInteriorM2;
                  return (
                    <tr key={pl.plantaId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{pl.nombre}</td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatearM2(pl.sueloInteriorM2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-amber-700">
                        {formatearM2(pl.sueloExteriorM2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatearM2(pl.techoHorizontalM2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-indigo-700">
                        {formatearM2(pl.techoFrentesM2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-600">
                        {formatearM2(pl.paredesBrutasInteriorM2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold text-sky-900">
                        {formatearM2(pNetInt)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500">
                        {formatearM2(pl.paredesNetasExteriorM2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                <tr>
                  <td className="px-4 py-3">Total Vivienda</td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatearM2(resumen.sueloInteriorM2)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-amber-800">
                    {formatearM2(resumen.sueloExteriorM2)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatearM2(resumen.techoHorizontalM2)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-indigo-800">
                    {formatearM2(resumen.techoFrentesM2)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatearM2(resumen.paredesBrutasInteriorM2)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-sky-900">
                    {formatearM2(paredesNetasIntTotal)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">
                    {formatearM2(resumen.paredesNetasExteriorM2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Desglose por Habitación (agrupando habitaciones en L por grupoHabitacion) */}
        {resumen.plantas.map((pl) => (
          <section
            key={`det-${pl.plantaId}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2">
                <SquareStack className="h-4 w-4 text-slate-600" />
                <h3 className="text-sm font-bold text-slate-800">
                  {pl.nombre} — Desglose por habitación
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                {pl.grupos.length} estancia(s) agrupadas ({pl.habitaciones.length} bloques)
              </span>
            </div>

            {pl.grupos.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">Sin habitaciones en esta planta.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Habitación / Grupo</th>
                      <th className="px-3 py-2.5">Ámbito</th>
                      <th className="px-3 py-2.5 text-right">Suelo (m²)</th>
                      <th className="px-3 py-2.5 text-right">Techo (m²)</th>
                      <th className="px-3 py-2.5 text-right">Frentes (m²)</th>
                      <th className="px-3 py-2.5 text-right">Paredes Brutas</th>
                      <th className="px-4 py-2.5 text-right">Paredes Netas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pl.grupos.map((grp) => {
                      const expandido = Boolean(gruposExpandidos[grp.clave]);
                      const pNet = descontarArmarios
                        ? grp.paredesNetasSinArmariosM2
                        : grp.paredesNetasM2;

                      return (
                        <React.Fragment key={grp.clave}>
                          <tr className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-semibold text-slate-900">
                              <div className="flex items-center gap-1.5">
                                {grp.esGrupoL ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleGrupo(grp.clave)}
                                    className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-indigo-700 hover:bg-indigo-100"
                                    title="Ver subzonas en L"
                                  >
                                    {expandido ? (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    )}
                                    <span className="text-[10px] font-bold uppercase">En L</span>
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onIrAHabitacion?.(pl.plantaId, grp.subzonas[0].habitacionId)
                                  }
                                  className="text-left hover:text-sky-700 hover:underline"
                                >
                                  {grp.nombre}
                                </button>
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              {grp.esExterior ? (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                  Exterior
                                </span>
                              ) : (
                                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                                  Interior
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {formatearM2(grp.sueloM2)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {formatearM2(grp.techoHorizontalM2)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-indigo-700">
                              {formatearM2(grp.techoFrentesM2)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                              {formatearM2(grp.paredesBrutasM2)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                              {formatearM2(pNet)}
                            </td>
                          </tr>

                          {grp.esGrupoL &&
                            expandido &&
                            grp.subzonas.map((sub) => {
                              const subNet = descontarArmarios
                                ? sub.paredesNetasSinArmariosM2
                                : sub.paredesNetasM2;
                              return (
                                <tr
                                  key={sub.habitacionId}
                                  className="bg-slate-50/70 text-xs text-slate-600"
                                >
                                  <td className="py-2 pl-10 pr-4">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onIrAHabitacion?.(pl.plantaId, sub.habitacionId)
                                      }
                                      className="hover:text-sky-700 hover:underline"
                                    >
                                      ↳ {sub.nombre}
                                    </button>
                                  </td>
                                  <td className="px-3 py-2 text-slate-400">Subzona</td>
                                  <td className="px-3 py-2 text-right font-mono">
                                    {formatearM2(sub.sueloM2)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono">
                                    {formatearM2(sub.techoHorizontalM2)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono">
                                    {formatearM2(sub.techoFrentesM2)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono">
                                    {formatearM2(sub.paredesBrutasM2)}
                                  </td>
                                  <td className="px-4 py-2 text-right font-mono">
                                    {formatearM2(subNet)}
                                  </td>
                                </tr>
                              );
                            })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
