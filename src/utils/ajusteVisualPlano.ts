import {
  GeometriaDibujoHabitacion,
  Habitacion,
  IdPared,
  RecorteHabitacionL,
  crearInstantaneaGeometriaDibujo,
} from '../types/casa';
import {
  SegmentoPared,
  getGeometriaVisualHabitacion,
  redondearCm,
} from './geometria';
import { GuiaSnap } from './desplazamientoRigido';

export const MIN_DIM_VISUAL_CM = 40;
export const MIN_RECORTE_VISUAL_CM = 20;
export const MIN_ALA_L_VISUAL_CM = 40;
export const SNAP_AJUSTE_VISUAL_CM = 10;

export type ParedVerticalVisual = 'oeste' | 'este' | 'recorte_v';
export type ParedHorizontalVisual = 'norte' | 'sur' | 'recorte_h';

export interface TiradorBordeVisual {
  id: IdPared;
  paredVertical?: ParedVerticalVisual;
  paredHorizontal?: ParedHorizontalVisual;
  orientacion: 'horizontal' | 'vertical';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  longitudCm: number;
  /** Normal unitaria hacia el interior de la habitación */
  nx: number;
  ny: number;
}

export interface TiradorEsquinaVisual {
  clave: string;
  x: number;
  y: number;
  paredVertical: ParedVerticalVisual;
  paredHorizontal: ParedHorizontalVisual;
  esEsquinaInteriorL: boolean;
  cursor: 'nwse-resize' | 'nesw-resize';
}

export interface OpcionesAjusteVisual {
  paredVertical?: ParedVerticalVisual;
  paredHorizontal?: ParedHorizontalVisual;
  targetX?: number;
  targetY?: number;
  otrasHabitaciones: Habitacion[];
  toleranciaSnapCm?: number;
}

export interface ResultadoAjusteVisual {
  geometriaDibujo: GeometriaDibujoHabitacion;
  snappedX: boolean;
  snappedY: boolean;
  guiaX: GuiaSnap | null;
  guiaY: GuiaSnap | null;
}

function esParedVertical(id: IdPared): id is ParedVerticalVisual {
  return id === 'oeste' || id === 'este' || id === 'recorte_v';
}

function esParedHorizontal(id: IdPared): id is ParedHorizontalVisual {
  return id === 'norte' || id === 'sur' || id === 'recorte_h';
}

function esSegVertical(seg: SegmentoPared): boolean {
  return Math.abs(seg.uy) > 0.5;
}

function esSegHorizontal(seg: SegmentoPared): boolean {
  return Math.abs(seg.ux) > 0.5;
}

function distanciaRangos(a: [number, number], b: [number, number]): number {
  if (a[1] < b[0]) return b[0] - a[1];
  if (b[1] < a[0]) return a[0] - b[1];
  return 0;
}

function rangoPerpendicular(seg: SegmentoPared, eje: 'x' | 'y'): [number, number] {
  if (eje === 'x') {
    return [Math.min(seg.y1, seg.y2), Math.max(seg.y1, seg.y2)];
  }
  return [Math.min(seg.x1, seg.x2), Math.max(seg.x1, seg.x2)];
}

function obtenerCortesMundoL(gd: GeometriaDibujoHabitacion): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cutX?: number;
  cutY?: number;
} {
  const x0 = gd.x;
  const y0 = gd.y;
  const x1 = gd.x + gd.anchoCm;
  const y1 = gd.y + gd.largoCm;
  if (!gd.recorte) {
    return { x0, x1, y0, y1 };
  }
  const rw = Math.max(10, Math.min(gd.anchoCm - 10, gd.recorte.anchoCm));
  const rl = Math.max(10, Math.min(gd.largoCm - 10, gd.recorte.largoCm));
  const cutX =
    gd.recorte.esquina === 'NO' || gd.recorte.esquina === 'SO' ? x0 + rw : x1 - rw;
  const cutY =
    gd.recorte.esquina === 'NO' || gd.recorte.esquina === 'NE' ? y0 + rl : y1 - rl;
  return { x0, x1, y0, y1, cutX, cutY };
}

/**
 * Sanea una `GeometriaDibujoHabitacion` para garantizar:
 * - Ancho y largo visuales >= MIN_DIM_VISUAL_CM (40 cm).
 * - Si tiene recorte en L, ni el recorte ni las alas colapsan.
 * - Si se pasa `gdReferencia`, respeta como límite mínimo las medidas de referencia
 *   cuando una L existente ya fuese más estrecha, evitando saltos al editarla.
 */
export function sanearGeometriaDibujoVisual(
  gd: GeometriaDibujoHabitacion,
  gdReferencia?: GeometriaDibujoHabitacion,
): GeometriaDibujoHabitacion {
  const x = Number.isFinite(gd.x) ? redondearCm(gd.x) : 0;
  const y = Number.isFinite(gd.y) ? redondearCm(gd.y) : 0;

  if (!gd.recorte) {
    return {
      x,
      y,
      anchoCm: Math.max(MIN_DIM_VISUAL_CM, redondearCm(gd.anchoCm)),
      largoCm: Math.max(MIN_DIM_VISUAL_CM, redondearCm(gd.largoCm)),
    };
  }

  const refRec = gdReferencia?.recorte;
  const minRecW = refRec
    ? Math.max(10, Math.min(MIN_RECORTE_VISUAL_CM, refRec.anchoCm))
    : MIN_RECORTE_VISUAL_CM;
  const minRecL = refRec
    ? Math.max(10, Math.min(MIN_RECORTE_VISUAL_CM, refRec.largoCm))
    : MIN_RECORTE_VISUAL_CM;
  const minAlaW =
    refRec && gdReferencia
      ? Math.max(10, Math.min(MIN_ALA_L_VISUAL_CM, gdReferencia.anchoCm - refRec.anchoCm))
      : MIN_ALA_L_VISUAL_CM;
  const minAlaL =
    refRec && gdReferencia
      ? Math.max(10, Math.min(MIN_ALA_L_VISUAL_CM, gdReferencia.largoCm - refRec.largoCm))
      : MIN_ALA_L_VISUAL_CM;

  const minTotalW = Math.max(MIN_DIM_VISUAL_CM, minRecW + minAlaW);
  const minTotalL = Math.max(MIN_DIM_VISUAL_CM, minRecL + minAlaL);

  const anchoCm = Math.max(minTotalW, redondearCm(gd.anchoCm));
  const largoCm = Math.max(minTotalL, redondearCm(gd.largoCm));

  const recorte: RecorteHabitacionL = {
    esquina: gd.recorte.esquina,
    anchoCm: Math.max(minRecW, Math.min(anchoCm - minAlaW, redondearCm(gd.recorte.anchoCm))),
    largoCm: Math.max(minRecL, Math.min(largoCm - minAlaL, redondearCm(gd.recorte.largoCm))),
  };

  return { x, y, anchoCm, largoCm, recorte };
}

/**
 * Calcula los tiradores visuales de bordes (4 en rectangular, 6 en L)
 * y esquinas (4 en rectangular, 6 en L incluyendo la esquina interior del recorte)
 * sobre `geometriaDibujo` de la habitación seleccionada.
 */
export function obtenerTiradoresVisualesHabitacion(hab: Habitacion): {
  bordes: TiradorBordeVisual[];
  esquinas: TiradorEsquinaVisual[];
} {
  const geom = getGeometriaVisualHabitacion(hab, true);
  const segs = geom.segmentosPared;

  const bordes: TiradorBordeVisual[] = segs.map((seg) => {
    const orientacion: 'horizontal' | 'vertical' = esSegHorizontal(seg)
      ? 'horizontal'
      : 'vertical';
    return {
      id: seg.id,
      paredVertical: esParedVertical(seg.id) ? seg.id : undefined,
      paredHorizontal: esParedHorizontal(seg.id) ? seg.id : undefined,
      orientacion,
      x1: seg.x1,
      y1: seg.y1,
      x2: seg.x2,
      y2: seg.y2,
      midX: (seg.x1 + seg.x2) / 2,
      midY: (seg.y1 + seg.y2) / 2,
      longitudCm: seg.longitudCm,
      nx: seg.nx,
      ny: seg.ny,
    };
  });

  const esquinas: TiradorEsquinaVisual[] = [];
  const n = segs.length;
  for (let i = 0; i < n; i++) {
    const segPrev = segs[(i - 1 + n) % n];
    const segNext = segs[i];
    const segV = esParedVertical(segPrev.id)
      ? segPrev
      : esParedVertical(segNext.id)
        ? segNext
        : null;
    const segH = esParedHorizontal(segPrev.id)
      ? segPrev
      : esParedHorizontal(segNext.id)
        ? segNext
        : null;
    if (!segV || !segH || !esParedVertical(segV.id) || !esParedHorizontal(segH.id)) {
      continue;
    }

    const esEsquinaInteriorL =
      (segPrev.id === 'recorte_h' && segNext.id === 'recorte_v') ||
      (segPrev.id === 'recorte_v' && segNext.id === 'recorte_h');

    // Dirección exterior de cada pared incidente para asignar el cursor diagonal exacto
    const dirOutX = segV.nx < 0 ? 1 : -1;
    const dirOutY = segH.ny < 0 ? 1 : -1;
    const cursor: 'nwse-resize' | 'nesw-resize' =
      dirOutX * dirOutY > 0 ? 'nwse-resize' : 'nesw-resize';

    esquinas.push({
      clave: `${segV.id}-${segH.id}`,
      x: segNext.x1,
      y: segNext.y1,
      paredVertical: segV.id,
      paredHorizontal: segH.id,
      esEsquinaInteriorL,
      cursor,
    });
  }

  return { bordes, esquinas };
}

function buscarSnapEje(
  coordActual: number,
  minBound: number,
  maxBound: number,
  rangoA: [number, number],
  eje: 'x' | 'y',
  otrasHabitaciones: Habitacion[],
  excluirHabId: string,
  toleranciaSnapCm: number,
): { coord: number; snapped: boolean; guia: GuiaSnap | null } {
  let bestCoord: number | null = null;
  let bestDist = Infinity;
  let bestPerp = Infinity;
  let bestGuia: GuiaSnap | null = null;

  for (const otra of otrasHabitaciones) {
    if (otra.id === excluirHabId) continue;
    const segsB = getGeometriaVisualHabitacion(otra, true).segmentosPared;
    for (const sB of segsB) {
      if (eje === 'x' && !esSegVertical(sB)) continue;
      if (eje === 'y' && !esSegHorizontal(sB)) continue;

      const target = Math.round(eje === 'x' ? sB.x1 : sB.y1);
      if (target < minBound - 0.01 || target > maxBound + 0.01) continue;

      const absDiff = Math.abs(target - coordActual);
      if (absDiff > toleranciaSnapCm) continue;

      const rangoB = rangoPerpendicular(sB, eje);
      const dPerp = distanciaRangos(rangoA, rangoB);

      if (
        absDiff < bestDist - 0.01 ||
        (Math.abs(absDiff - bestDist) <= 0.01 && dPerp < bestPerp)
      ) {
        bestDist = absDiff;
        bestPerp = dPerp;
        bestCoord = Math.max(minBound, Math.min(maxBound, target));
        bestGuia = {
          coord: Math.round(bestCoord),
          inicio: Math.min(rangoA[0], rangoB[0]) - 22,
          fin: Math.max(rangoA[1], rangoB[1]) + 22,
        };
      }
    }
  }

  if (bestCoord !== null && bestGuia) {
    return {
      coord: Math.round(bestCoord),
      snapped: true,
      guia: bestGuia,
    };
  }

  return {
    coord: Math.round(Math.max(minBound, Math.min(maxBound, coordActual))),
    snapped: false,
    guia: null,
  };
}

/**
 * Estira o encoge 1 pared (borde) o 2 paredes ortogonales (esquina) exclusivamente en
 * `geometriaDibujo`, respetando:
 * - Las demás paredes quedan fijas en coordenadas del plano.
 * - Tamaños visuales >= 40 cm y no colapso de recortes/alas en L.
 * - Imán magnético a <= `toleranciaSnapCm` (10 cm por defecto) contra paredes vecinas.
 */
export function aplicarAjusteBordeOEsquinaVisual(
  habInicial: Habitacion,
  opciones: OpcionesAjusteVisual,
): ResultadoAjusteVisual {
  const {
    paredVertical,
    paredHorizontal,
    targetX,
    targetY,
    otrasHabitaciones,
    toleranciaSnapCm = SNAP_AJUSTE_VISUAL_CM,
  } = opciones;

  const gdBase = habInicial.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(habInicial);
  const c = obtenerCortesMundoL(gdBase);
  const rec = gdBase.recorte;

  let { x0, x1, y0, y1, cutX, cutY } = c;

  let minX = -Infinity;
  let maxX = Infinity;
  let minY = -Infinity;
  let maxY = Infinity;

  let snappedX = false;
  let snappedY = false;
  let guiaX: GuiaSnap | null = null;
  let guiaY: GuiaSnap | null = null;

  const refRec = rec;
  const minRecW = refRec
    ? Math.max(10, Math.min(MIN_RECORTE_VISUAL_CM, refRec.anchoCm))
    : MIN_RECORTE_VISUAL_CM;
  const minRecL = refRec
    ? Math.max(10, Math.min(MIN_RECORTE_VISUAL_CM, refRec.largoCm))
    : MIN_RECORTE_VISUAL_CM;
  const minAlaW = refRec
    ? Math.max(10, Math.min(MIN_ALA_L_VISUAL_CM, gdBase.anchoCm - refRec.anchoCm))
    : MIN_ALA_L_VISUAL_CM;
  const minAlaL = refRec
    ? Math.max(10, Math.min(MIN_ALA_L_VISUAL_CM, gdBase.largoCm - refRec.largoCm))
    : MIN_ALA_L_VISUAL_CM;

  const cutWest = rec?.esquina === 'NO' || rec?.esquina === 'SO';
  const cutNorth = rec?.esquina === 'NO' || rec?.esquina === 'NE';

  // Obtener rango perpendicular preliminar para evaluar desempate de snap
  const segsInicial = getGeometriaVisualHabitacion(habInicial, true).segmentosPared;
  const segVInit = paredVertical ? segsInicial.find((s) => s.id === paredVertical) : undefined;
  const segHInit = paredHorizontal ? segsInicial.find((s) => s.id === paredHorizontal) : undefined;

  if (paredVertical && targetX !== undefined && Number.isFinite(targetX)) {
    let rawX = Math.round(targetX);
    if (!rec) {
      if (paredVertical === 'oeste') {
        minX = -100000;
        maxX = x1 - MIN_DIM_VISUAL_CM;
      } else if (paredVertical === 'este') {
        minX = x0 + MIN_DIM_VISUAL_CM;
        maxX = 100000;
      }
    } else if (cutX !== undefined) {
      if (cutWest) {
        if (paredVertical === 'oeste') {
          minX = -100000;
          maxX = Math.min(cutX - minRecW, x1 - MIN_DIM_VISUAL_CM);
        } else if (paredVertical === 'este') {
          minX = Math.max(cutX + minAlaW, x0 + MIN_DIM_VISUAL_CM);
          maxX = 100000;
        } else {
          // recorte_v
          minX = x0 + minRecW;
          maxX = x1 - minAlaW;
        }
      } else {
        if (paredVertical === 'oeste') {
          minX = -100000;
          maxX = Math.min(cutX - minAlaW, x1 - MIN_DIM_VISUAL_CM);
        } else if (paredVertical === 'este') {
          minX = Math.max(cutX + minRecW, x0 + MIN_DIM_VISUAL_CM);
          maxX = 100000;
        } else {
          // recorte_v
          minX = x0 + minAlaW;
          maxX = x1 - minRecW;
        }
      }
    }

    rawX = Math.max(minX, Math.min(maxX, rawX));
    const rangoA: [number, number] = segVInit
      ? rangoPerpendicular(segVInit, 'x')
      : [y0, y1];
    const snapRes = buscarSnapEje(
      rawX,
      minX,
      maxX,
      rangoA,
      'x',
      otrasHabitaciones,
      habInicial.id,
      toleranciaSnapCm,
    );
    snappedX = snapRes.snapped;
    guiaX = snapRes.guia;

    if (paredVertical === 'oeste') x0 = snapRes.coord;
    else if (paredVertical === 'este') x1 = snapRes.coord;
    else if (paredVertical === 'recorte_v') cutX = snapRes.coord;
  }

  if (paredHorizontal && targetY !== undefined && Number.isFinite(targetY)) {
    let rawY = Math.round(targetY);
    if (!rec) {
      if (paredHorizontal === 'norte') {
        minY = -100000;
        maxY = y1 - MIN_DIM_VISUAL_CM;
      } else if (paredHorizontal === 'sur') {
        minY = y0 + MIN_DIM_VISUAL_CM;
        maxY = 100000;
      }
    } else if (cutY !== undefined) {
      if (cutNorth) {
        if (paredHorizontal === 'norte') {
          minY = -100000;
          maxY = Math.min(cutY - minRecL, y1 - MIN_DIM_VISUAL_CM);
        } else if (paredHorizontal === 'sur') {
          minY = Math.max(cutY + minAlaL, y0 + MIN_DIM_VISUAL_CM);
          maxY = 100000;
        } else {
          // recorte_h
          minY = y0 + minRecL;
          maxY = y1 - minAlaL;
        }
      } else {
        if (paredHorizontal === 'norte') {
          minY = -100000;
          maxY = Math.min(cutY - minAlaL, y1 - MIN_DIM_VISUAL_CM);
        } else if (paredHorizontal === 'sur') {
          minY = Math.max(cutY + minRecL, y0 + MIN_DIM_VISUAL_CM);
          maxY = 100000;
        } else {
          // recorte_h
          minY = y0 + minAlaL;
          maxY = y1 - minRecL;
        }
      }
    }

    rawY = Math.max(minY, Math.min(maxY, rawY));
    const rangoA: [number, number] = segHInit
      ? rangoPerpendicular(segHInit, 'y')
      : [x0, x1];
    const snapRes = buscarSnapEje(
      rawY,
      minY,
      maxY,
      rangoA,
      'y',
      otrasHabitaciones,
      habInicial.id,
      toleranciaSnapCm,
    );
    snappedY = snapRes.snapped;
    guiaY = snapRes.guia;

    if (paredHorizontal === 'norte') y0 = snapRes.coord;
    else if (paredHorizontal === 'sur') y1 = snapRes.coord;
    else if (paredHorizontal === 'recorte_h') cutY = snapRes.coord;
  }

  const nuevoAncho = Math.max(MIN_DIM_VISUAL_CM, Math.round(x1 - x0));
  const nuevoLargo = Math.max(MIN_DIM_VISUAL_CM, Math.round(y1 - y0));

  const geometriaDibujo: GeometriaDibujoHabitacion = {
    x: Math.round(x0),
    y: Math.round(y0),
    anchoCm: nuevoAncho,
    largoCm: nuevoLargo,
  };

  if (rec && cutX !== undefined && cutY !== undefined) {
    const rw = cutWest ? cutX - x0 : x1 - cutX;
    const rl = cutNorth ? cutY - y0 : y1 - cutY;
    geometriaDibujo.recorte = {
      esquina: rec.esquina,
      anchoCm: Math.max(minRecW, Math.min(nuevoAncho - minAlaW, Math.round(rw))),
      largoCm: Math.max(minRecL, Math.min(nuevoLargo - minAlaL, Math.round(rl))),
    };
  }

  // Extender guías para cubrir la esquina/segmento final si ambos ejes cambiaron
  const habFinalTmp: Habitacion = { ...habInicial, geometriaDibujo };
  const segsFinal = getGeometriaVisualHabitacion(habFinalTmp, true).segmentosPared;
  if (guiaX && paredVertical) {
    const sV = segsFinal.find((s) => s.id === paredVertical);
    if (sV) {
      const rV = rangoPerpendicular(sV, 'x');
      guiaX = {
        coord: guiaX.coord,
        inicio: Math.min(guiaX.inicio, rV[0] - 22),
        fin: Math.max(guiaX.fin, rV[1] + 22),
      };
    }
  }
  if (guiaY && paredHorizontal) {
    const sH = segsFinal.find((s) => s.id === paredHorizontal);
    if (sH) {
      const rH = rangoPerpendicular(sH, 'y');
      guiaY = {
        coord: guiaY.coord,
        inicio: Math.min(guiaY.inicio, rH[0] - 22),
        fin: Math.max(guiaY.fin, rH[1] + 22),
      };
    }
  }

  return {
    geometriaDibujo,
    snappedX,
    snappedY,
    guiaX,
    guiaY,
  };
}
