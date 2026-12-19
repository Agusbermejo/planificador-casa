import { DireccionPared } from '../types/casa';
import type { SegmentoPared } from './geometria';

export const ANGULO_PARED_PANTALLA: Record<DireccionPared, number> = {
  norte: 0,
  este: 90,
  sur: 180,
  oeste: 270,
};

export const POSICION_PARED_PANTALLA: Record<DireccionPared, string> = {
  norte: 'arriba',
  este: 'derecha',
  sur: 'abajo',
  oeste: 'izquierda',
};

const RUMBOS_8 = [
  'Norte',
  'Noreste',
  'Este',
  'Sureste',
  'Sur',
  'Suroeste',
  'Oeste',
  'Noroeste',
] as const;

export type RumboCardinal8 = (typeof RUMBOS_8)[number];

export function normalizarGrados(grados: number): number {
  if (!Number.isFinite(grados)) return 0;
  return ((Math.round(grados) % 360) + 360) % 360;
}

export function rumboDesdeGrados(grados: number): RumboCardinal8 {
  const norm = normalizarGrados(grados);
  const indice = Math.round(norm / 45) % 8;
  return RUMBOS_8[indice];
}

/**
 * Traduce una clave interna de pared (norte/este/sur/oeste) a su rumbo real en 8 rumbos
 * según orientacionNorteGrados (0° = Norte arriba, 90° = derecha, 180° = abajo, 270° = izquierda).
 */
export function obtenerRumboRealPared(
  dir: DireccionPared,
  orientacionNorteGrados = 0,
): RumboCardinal8 {
  const anguloPantalla = ANGULO_PARED_PANTALLA[dir];
  const norte = normalizarGrados(orientacionNorteGrados);
  const rumboGrados = (anguloPantalla - norte + 360) % 360;
  const indice = Math.round(rumboGrados / 45) % 8;
  return RUMBOS_8[indice];
}

/**
 * Ejemplo con orientacionNorteGrados = 180 y dir = 'norte': "Sur (arriba)".
 */
export function etiquetaParedConPosicion(
  dir: DireccionPared,
  orientacionNorteGrados = 0,
): string {
  const rumbo = obtenerRumboRealPared(dir, orientacionNorteGrados);
  const pos = POSICION_PARED_PANTALLA[dir];
  return `${rumbo} (${pos})`;
}

/**
 * Ejemplo con orientacionNorteGrados = 180 y dir = 'norte': "Pared Sur (arriba)".
 */
export function etiquetaParedCompleta(
  dir: DireccionPared,
  orientacionNorteGrados = 0,
): string {
  return `Pared ${etiquetaParedConPosicion(dir, orientacionNorteGrados)}`;
}

/**
 * Traduce cualquier segmento (4 paredes rectangulares o 6 paredes en L) a su rumbo real
 * con posición o referencia de recorte.
 */
export function etiquetaSegmentoConPosicion(
  seg: Pick<SegmentoPared, 'id' | 'orientacionBase'>,
  orientacionNorteGrados = 0,
): string {
  const rumbo = obtenerRumboRealPared(seg.orientacionBase, orientacionNorteGrados);
  if (seg.id === 'recorte_h') return `${rumbo} (recorte H)`;
  if (seg.id === 'recorte_v') return `${rumbo} (recorte V)`;
  return `${rumbo} (${POSICION_PARED_PANTALLA[seg.id]})`;
}

export function etiquetaSegmentoCompleta(
  seg: Pick<SegmentoPared, 'id' | 'orientacionBase'>,
  orientacionNorteGrados = 0,
): string {
  return `Pared ${etiquetaSegmentoConPosicion(seg, orientacionNorteGrados)}`;
}
