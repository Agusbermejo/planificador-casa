import React from 'react';
import { FilePlus2, Home, ShieldCheck, Upload } from 'lucide-react';

interface EmptyStateProps {
  onSolicitarImportacion: () => void;
  onCrearDesdeCero: () => void;
  errorImportacion: string | null;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onSolicitarImportacion,
  onCrearDesdeCero,
  errorImportacion,
}) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 p-6">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 shadow-lg sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-sky-400 shadow-md">
          <Home className="h-8 w-8" />
        </div>

        <h1 className="mt-5 text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          mi-casa-3d
        </h1>
        <p className="mt-2 text-center text-sm leading-relaxed text-slate-600">
          Diseña, mide y decora tu vivienda de 3 plantas con planos 2D, alzados de pared y cálculo
          de superficies en tiempo real.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={onSolicitarImportacion}
            className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-sky-600 px-6 py-4 text-base font-bold text-white shadow-md transition hover:bg-sky-700 active:scale-[0.99]"
          >
            <Upload className="h-5 w-5" />
            Importar archivo casa.json
          </button>

          <button
            type="button"
            onClick={onCrearDesdeCero}
            className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:bg-slate-100"
          >
            <FilePlus2 className="h-4 w-4 text-slate-500" />
            Crear proyecto desde cero
          </button>
        </div>

        {errorImportacion && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {errorImportacion}
          </div>
        )}

        <div className="mt-7 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p>
            <strong>Privacidad local (carcasa vacía):</strong> tus datos y planos nunca se incrustan
            en la aplicación. Todo se guarda únicamente en este dispositivo (<code>localStorage</code>
            ) y puedes exportarlo como JSON en cualquier momento.
          </p>
        </div>
      </div>
    </div>
  );
};
