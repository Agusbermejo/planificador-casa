import {
  Habitacion,
  Planta,
  ProyectoCasa,
  crearPaletaPinturasInicial,
  normalizarProyectoCasa,
} from '../types/casa';

const STORAGE_KEY = 'mi-casa-3d:proyecto:v1';
const LAST_EXPORT_KEY = 'mi-casa-3d:ultima-exportacion:v1';
const LAST_CHANGE_KEY = 'mi-casa-3d:ultimo-cambio:v1';

export function solicitarAlmacenamientoPersistente(): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => undefined);
    }
  } catch {
    // Silencioso en navegadores que no soporten navigator.storage.persist
  }
}

export function cargarUltimaExportacion(): string | null {
  try {
    return window.localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function guardarUltimaExportacion(iso = new Date().toISOString()): string {
  try {
    window.localStorage.setItem(LAST_EXPORT_KEY, iso);
  } catch {
    // noop
  }
  return iso;
}

export function cargarUltimoCambio(): string | null {
  try {
    return window.localStorage.getItem(LAST_CHANGE_KEY);
  } catch {
    return null;
  }
}

export function guardarUltimoCambio(iso = new Date().toISOString()): string {
  try {
    window.localStorage.setItem(LAST_CHANGE_KEY, iso);
  } catch {
    // noop
  }
  return iso;
}

export function formatearFechaExportacion(iso: string | null): string | null {
  if (!iso) return null;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return null;
  const ahora = new Date();
  const esHoy =
    fecha.getFullYear() === ahora.getFullYear() &&
    fecha.getMonth() === ahora.getMonth() &&
    fecha.getDate() === ahora.getDate();
  const hora = fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  if (esHoy) return `Hoy ${hora}`;
  const dia = fecha.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  return `${dia} ${hora}`;
}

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

export function crearHabitacionNueva(
  planta: Planta,
  indice?: number,
  bloquearDibujoPlano = false,
): Habitacion {
  const n = indice ?? planta.habitaciones.length + 1;
  // Ubicar a la derecha de las habitaciones existentes sin solapar (usando geometría visual si el dibujo está bloqueado)
  const maxX = planta.habitaciones.reduce((acc, h) => {
    const xRight =
      bloquearDibujoPlano && h.geometriaDibujo
        ? h.geometriaDibujo.x + h.geometriaDibujo.anchoCm
        : h.x + h.anchoCm;
    return Math.max(acc, xRight);
  }, 0);
  const nueva: Habitacion = {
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
  if (bloquearDibujoPlano) {
    nueva.geometriaDibujo = { x: maxX, y: 0, anchoCm: 300, largoCm: 300 };
  }
  return nueva;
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
