import React from 'react';
import { Box, Calculator, LayoutGrid, PanelLeft } from 'lucide-react';
import { VistaActiva } from '../types/casa';

interface BottomNavProps {
  vistaActiva: VistaActiva;
  onCambiarVista: (vista: VistaActiva) => void;
}

const ITEMS: { id: VistaActiva; label: string; icon: React.ReactNode }[] = [
  { id: 'planta2d', label: 'Planta 2D', icon: <LayoutGrid className="h-5 w-5" /> },
  { id: 'alzado', label: 'Alzado', icon: <PanelLeft className="h-5 w-5" /> },
  { id: 'superficies', label: 'Superficies', icon: <Calculator className="h-5 w-5" /> },
  { id: 'vista3d', label: '3D', icon: <Box className="h-5 w-5" /> },
];

export const BottomNav: React.FC<BottomNavProps> = ({ vistaActiva, onCambiarVista }) => {
  return (
    <nav
      aria-label="Navegación inferior"
      className="safe-bottom safe-x z-20 shrink-0 border-t border-slate-200 bg-white lg:hidden"
    >
      <div className="grid grid-cols-4">
        {ITEMS.map((item) => {
          const activa = item.id === vistaActiva;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onCambiarVista(item.id)}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition ${
                activa ? 'text-sky-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span
                className={`rounded-xl px-3 py-1 transition ${
                  activa ? 'bg-sky-50 text-sky-600' : ''
                }`}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
