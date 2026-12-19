import { normalizarGrados, rumboDesdeGrados } from './orientacion';

export type EpocaSolar = 'invierno' | 'equinoccio' | 'verano';

export interface EstadoSolar3D {
  /** Posición de la fuente de luz solar relativa al centro del edificio (en metros) */
  x: number;
  y: number;
  z: number;
  /** Elevación sobre el horizonte en grados (-90..90) */
  elevacionGrados: number;
  /** Azimut cardinal real en grados (0°=Norte, 90°=Este, 180°=Sur, 270°=Oeste) */
  azimutRealGrados: number;
  /** Rumbo textual desde el cual incide el sol (ej. "Sureste") */
  rumboDesde: string;
  /** Indica si el sol está por encima del horizonte */
  esDeDia: boolean;
  /** Intensidad recomendada para DirectionalLight */
  intensidadSol: number;
  /** Intensidad recomendada para luz ambiental/hemisférica */
  intensidadAmbiente: number;
  /** Color hexadecimal del haz solar */
  colorSolHex: string;
  /** Color hexadecimal del cielo de fondo */
  colorCieloHex: string;
}

export const ETIQUETAS_EPOCA_SOLAR: Record<EpocaSolar, string> = {
  invierno: 'Invierno',
  equinoccio: 'Prim. / Otoño',
  verano: 'Verano',
};

const DECLINACION_GRADOS: Record<EpocaSolar, number> = {
  invierno: -23.44,
  equinoccio: 0,
  verano: 23.44,
};

/** Latitud media de referencia (España ~40° N) */
const LATITUD_GRADOS = 40.4;

/** Mediodía solar aproximado en hora local civil */
const MEDIODIA_SOLAR_HORA: Record<EpocaSolar, number> = {
  invierno: 13.25,
  equinoccio: 13.75,
  verano: 14.25,
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Calcula la posición 3D y propiedades lumínicas del sol real para una hora (7..21),
 * época del año y orientación de la brújula del proyecto (`orientacionNorteGrados`).
 *
 * Convención de ejes 3D:
 * - X+: Este en pantalla (+90° pantalla)
 * - Y+: Arriba (elevación)
 * - Z+: Sur en pantalla (+180° pantalla); Z-: Norte en pantalla (0° pantalla)
 * Si el Norte real está girado `orientacionNorteGrados` en sentido horario desde -Z,
 * un astro en azimut real `az` se sitúa en el ángulo de pantalla `az + orientacionNorteGrados`.
 */
export function calcularPosicionSolar3D(
  horaDecimal: number,
  epoca: EpocaSolar,
  orientacionNorteGrados: number,
  radioM = 28,
): EstadoSolar3D {
  const lat = LATITUD_GRADOS * DEG2RAD;
  const dec = DECLINACION_GRADOS[epoca] * DEG2RAD;
  const horaSolar = horaDecimal - MEDIODIA_SOLAR_HORA[epoca];
  // Ángulo horario H: negativo por la mañana (Este), positivo por la tarde (Oeste)
  const H = horaSolar * 15 * DEG2RAD;

  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const sinAltClamped = Math.max(-1, Math.min(1, sinAlt));
  const altRad = Math.asin(sinAltClamped);
  const elevacionGrados = Math.round(altRad * RAD2DEG * 10) / 10;

  // Azimut real desde el Norte en sentido horario (0°=N, 90°=E, 180°=S, 270°=O)
  const cosAlt = Math.max(1e-4, Math.cos(altRad));
  const cosAz = (Math.sin(dec) - Math.sin(altRad) * Math.sin(lat)) / (cosAlt * Math.cos(lat));
  const cosAzClamped = Math.max(-1, Math.min(1, cosAz));
  let azDeg = Math.acos(cosAzClamped) * RAD2DEG;
  // Si es tarde (H > 0), el sol está hacia el Oeste (180..360)
  if (H > 0) {
    azDeg = 360 - azDeg;
  }
  const azimutRealGrados = normalizarGrados(azDeg);

  // Convertir azimut real a ángulo de pantalla 3D (0° = -Z, 90° = +X, 180° = +Z, 270° = -X)
  const angPantallaRad = normalizarGrados(azimutRealGrados + orientacionNorteGrados) * DEG2RAD;
  const altEfectivaRad = Math.max(4 * DEG2RAD, altRad);
  const horiz = radioM * Math.cos(altEfectivaRad);

  const x = Math.round(horiz * Math.sin(angPantallaRad) * 1000) / 1000;
  const y = Math.round(radioM * Math.sin(altEfectivaRad) * 1000) / 1000;
  const z = Math.round(-horiz * Math.cos(angPantallaRad) * 1000) / 1000;

  const esDeDia = elevacionGrados > 0.5;
  const factorAltura = Math.max(0, Math.min(1, elevacionGrados / 45));

  let intensidadSol = 0.08;
  let intensidadAmbiente = 0.42;
  let colorSolHex = '#64748b';
  let colorCieloHex = '#cbd5e1';

  if (esDeDia) {
    intensidadSol = 0.45 + 1.35 * Math.pow(factorAltura, 0.65);
    intensidadAmbiente = 0.52 + 0.28 * factorAltura;
    if (elevacionGrados < 12) {
      colorSolHex = '#ffad66';
      colorCieloHex = '#e6dfd5';
    } else if (elevacionGrados < 25) {
      colorSolHex = '#ffd7a3';
      colorCieloHex = '#e5eef7';
    } else {
      colorSolHex = '#fff7e8';
      colorCieloHex = '#e6f0f8';
    }
  } else {
    // Crepúsculo suave para poder seguir inspeccionando el 3D sin pantalla negra
    intensidadSol = 0.14;
    intensidadAmbiente = 0.48;
    colorSolHex = '#94a3b8';
    colorCieloHex = '#cbd5e1';
  }

  return {
    x,
    y,
    z,
    elevacionGrados,
    azimutRealGrados,
    rumboDesde: rumboDesdeGrados(azimutRealGrados),
    esDeDia,
    intensidadSol: Math.round(intensidadSol * 100) / 100,
    intensidadAmbiente: Math.round(intensidadAmbiente * 100) / 100,
    colorSolHex,
    colorCieloHex,
  };
}

export function formatearHoraDecimal(horaDecimal: number): string {
  const horas = Math.floor(horaDecimal);
  const mins = Math.round((horaDecimal - horas) * 60);
  const hStr = String(mins === 60 ? horas + 1 : horas).padStart(2, '0');
  const mStr = String(mins === 60 ? 0 : mins).padStart(2, '0');
  return `${hStr}:${mStr}`;
}
