import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers, SquareStack } from 'lucide-react';
import { ProyectoCasa } from '../types/casa';
import { calcularSuperficiesProyecto, formatearM2 } from '../utils/superficies';

interface SuperficiesViewProps {
  proyecto: ProyectoCasa;
  onIrAHabitacion?: (plantaId: string, habitacionId: string) => void;
}

export const SuperficiesView: React.FC<SuperficiesViewProps> = ({ proyecto, onIrAHabitacion }) => {
  const [descontarArmarios, setDescontarArmarios] = useState(false);
  const [gruposExpandidos, setGruposExpandidos] = useState<Record<string, boolean>>({});

  const resumen = useMemo(() => calcularSuperficiesProyecto(proyecto), [proyecto]);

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
