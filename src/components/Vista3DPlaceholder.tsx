import React from 'react';
import { Box, Layers } from 'lucide-react';
import { ProyectoCasa } from '../types/casa';

interface Vista3DPlaceholderProps {
  proyecto: ProyectoCasa;
}

export const Vista3DPlaceholder: React.FC<Vista3DPlaceholderProps> = ({ proyecto }) => {
  const totalHabitaciones = proyecto.plantas.reduce((acc, p) => acc + p.habitaciones.length, 0);
  const totalZonasTecho = proyecto.plantas.reduce(
    (acc, p) => acc + p.habitaciones.reduce((a, h) => a + h.zonasTecho.length, 0),
    0,
  );

  return (
    <div className="flex h-full items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Box className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-slate-900">Vista 3D (Próximamente)</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          En la siguiente lección conectaremos <strong>Three.js</strong> sincronizado en tiempo real
          con tu modelo JSON, respetando la altura de techo individual de cada estancia, los
          desniveles de <code>zonasTecho</code>, pasos abiertos y <code>dpr</code> máximo 2 para
          iPad/iPhone.
        </p>
        <div className="mt-6 flex items-center justify-center gap-4 rounded-xl bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-sky-600" />
            {proyecto.plantas.length} plantas
          </span>
          <span>·</span>
          <span>{totalHabitaciones} estancias listas</span>
          <span>·</span>
          <span>{totalZonasTecho} zonas techo</span>
        </div>
      </div>
    </div>
  );
};
