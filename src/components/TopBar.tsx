import React from 'react';
import {
  Box,
  Calculator,
  Download,
  Home,
  LayoutGrid,
  PanelLeft,
  SlidersHorizontal,
  Undo2,
  Upload,
} from 'lucide-react';
import { Planta, VistaActiva } from '../types/casa';

interface TopBarProps {
  nombreProyecto: string;
  plantas: Planta[];
  plantaActivaId: string;
  onCambiarPlanta: (id: string) => void;
  vistaActiva: VistaActiva;
  onCambiarVista: (vista: VistaActiva) => void;
  onImportar: () => void;
  onExportar: () => void;
  puedeDeshacer: boolean;
  cantidadUndo: number;
  onDeshacer: () => void;
  onToggleEditorMovil: () => void;
  mostrarBotonEditor: boolean;
}

const PESTAÑAS: { id: VistaActiva; etiqueta: string; icono: React.ReactNode }[] = [
  { id: 'planta2d', etiqueta: 'Planta 2D', icono: <LayoutGrid className="h-4 w-4" /> },
  { id: 'alzado', etiqueta: 'Alzado de Pared', icono: <PanelLeft className="h-4 w-4" /> },
  { id: 'superficies', etiqueta: 'Superficies', icono: <Calculator className="h-4 w-4" /> },
  { id: 'vista3d', etiqueta: '3D (Próximamente)', icono: <Box className="h-4 w-4" /> },
];

export const TopBar: React.FC<TopBarProps> = ({
  nombreProyecto,
  plantas,
  plantaActivaId,
  onCambiarPlanta,
  vistaActiva,
  onCambiarVista,
  onImportar,
  onExportar,
  puedeDeshacer,
  cantidadUndo,
  onDeshacer,
  onToggleEditorMovil,
  mostrarBotonEditor,
}) => {
  return (
    <header className="z-20 shrink-0 border-b border-slate-200 bg-slate-900 text-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        {/* Marca + Selector de planta */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
              <Home className="h-5 w-5" />
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-bold tracking-tight">{nombreProyecto}</div>
              <div className="text-[11px] text-slate-400">mi-casa-3d</div>
            </div>
          </div>

          {/* Selector de planta */}
          <nav
            aria-label="Selector de planta"
            className="flex items-center gap-1 rounded-xl bg-slate-800 p-1"
          >
            {plantas.map((p) => {
              const activa = p.id === plantaActivaId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onCambiarPlanta(p.id)}
                  className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                    activa
                      ? 'bg-sky-500 text-white shadow'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {p.nombre}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Pestañas en ordenador / iPad horizontal */}
        <nav
          aria-label="Vistas"
          className="hidden lg:flex items-center gap-1 rounded-xl bg-slate-800 p-1"
        >
          {PESTAÑAS.map((tab) => {
            const activa = tab.id === vistaActiva;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCambiarVista(tab.id)}
                className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  activa
                    ? 'bg-white text-slate-900 shadow'
                    : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {tab.icono}
                <span>{tab.etiqueta}</span>
              </button>
            );
          })}
        </nav>

        {/* Acciones siempre visibles: Importar / Exportar JSON + botón Editor móvil */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {mostrarBotonEditor && (
            <button
              type="button"
              onClick={onToggleEditorMovil}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-sky-500 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Editar</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDeshacer}
            disabled={!puedeDeshacer}
            title={
              puedeDeshacer
                ? `Deshacer último cambio (Ctrl+Z) · ${cantidadUndo} disponibles`
                : 'No hay cambios para deshacer (Ctrl+Z)'
            }
            aria-label="Deshacer último cambio"
            className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              puedeDeshacer
                ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-500'
            }`}
          >
            <Undo2 className="h-4 w-4 text-amber-400" />
            <span className="hidden md:inline">Deshacer</span>
          </button>
          <button
            type="button"
            onClick={onImportar}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 sm:text-sm"
            title="Importar JSON"
          >
            <Upload className="h-4 w-4 text-sky-400" />
            <span className="hidden sm:inline">Importar JSON</span>
            <span className="sm:hidden">Importar</span>
          </button>
          <button
            type="button"
            onClick={onExportar}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 sm:text-sm"
            title="Exportar JSON"
          >
            <Download className="h-4 w-4 text-emerald-400" />
            <span className="hidden sm:inline">Exportar JSON</span>
            <span className="sm:hidden">Exportar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
