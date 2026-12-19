import {
  Habitacion,
  Planta,
  ProyectoCasa,
  crearPaletaPinturasInicial,
  normalizarProyectoCasa,
} from '../types/casa';

const STORAGE_KEY = 'mi-casa-3d:proyecto:v1';

export function cargarProyectoLocal(): ProyectoCasa | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizarProyectoCasa(parsed);
  } catch {
    return null;
  }
}

export function guardarProyectoLocal(proyecto: ProyectoCasa): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(proyecto));
  } catch {
    // Evitar ruptura si el navegador restringe el almacenamiento
  }
}

export function limpiarProyectoLocal(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // noop
  }
}

export function exportarProyectoJson(proyecto: ProyectoCasa): void {
  const contenido = JSON.stringify(proyecto, null, 2);
  const blob = new Blob([contenido], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'casa.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generarId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function crearHabitacionNueva(planta: Planta, indice?: number): Habitacion {
  const n = indice ?? planta.habitaciones.length + 1;
  // Ubicar a la derecha de las habitaciones existentes sin solapar
  const maxX = planta.habitaciones.reduce((acc, h) => Math.max(acc, h.x + h.anchoCm), 0);
  return {
    id: generarId(`${planta.id}-hab`),
    nombre: `Habitación ${n}`,
    tipo: 'otro',
    esExterior: false,
    x: maxX,
    y: 0,
    anchoCm: 300,
    largoCm: 300,
    medidaConfirmada: false,
    alturaTechoCm: planta.alturaTechoDefectoCm || 260,
    alturaTechoConfirmada: false,
    zonasTecho: [],
    notas: '',
    paredes: {
      norte: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      sur: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      este: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      oeste: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
    },
    sueloColorHex: '#D8C8B8',
    techoColorHex: '#F8F8F6',
    colorTechoHex: '#F8F8F6',
    puertas: [],
    ventanas: [],
    instalaciones: [],
    elementosArquitectonicos: [],
    muebles: [],
  };
}

export function crearProyectoDesdeCero(): ProyectoCasa {
  const plantaBaja: Planta = {
    id: 'planta-baja',
    nombre: 'Planta Baja',
    orden: 0,
    alturaTechoDefectoCm: 260,
    habitaciones: [],
  };
  const habInicial = crearHabitacionNueva(plantaBaja, 1);
  habInicial.nombre = 'Salón';
  habInicial.tipo = 'salon';
  habInicial.anchoCm = 400;
  habInicial.largoCm = 350;
  plantaBaja.habitaciones.push(habInicial);

  return {
    version: 1,
    nombreProyecto: 'Mi Casa',
    paletaPinturas: crearPaletaPinturasInicial(),
    plantas: [
      plantaBaja,
      {
        id: 'planta-1',
        nombre: 'Planta 1',
        orden: 1,
        alturaTechoDefectoCm: 260,
        habitaciones: [],
      },
      {
        id: 'planta-2',
        nombre: 'Planta 2',
        orden: 2,
        alturaTechoDefectoCm: 260,
        habitaciones: [],
      },
    ],
  };
}
