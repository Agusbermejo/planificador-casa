import { Habitacion, crearInstantaneaGeometriaDibujo } from '../types/casa';
import {
  SegmentoPared,
  getGeometriaHabitacion,
  getGeometriaVisualHabitacion,
  redondearCm,
} from './geometria';

export type ModoRedimensionado = 'pegadas' | 'libre';
export type AnclaHorizontal = 'derecho' | 'izquierdo';
export type AnclaVertical = 'inferior' | 'superior';

export interface GuiaSnap {
  /** En guía vertical: coordenada X fija; en guía horizontal: coordenada Y fija */
  coord: number;
  inicio: number;
  fin: number;
}

export interface ResultadoSnapHabitacion {
  x: number;
  y: number;
  snappedX: boolean;
  snappedY: boolean;
  guiaX: GuiaSnap | null;
  guiaY: GuiaSnap | null;
}

interface Rect2D {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const TOLERANCIA_CONTACTO_CM = 2;
const SOLAPE_PERPENDICULAR_MIN_CM = 5;

function esVertical(seg: SegmentoPared): boolean {
  return Math.abs(seg.uy) > 0.5;
}

function esHorizontal(seg: SegmentoPared): boolean {
  return Math.abs(seg.ux) > 0.5;
}

/** Normal exterior en el eje correspondiente (+1 derecha/abajo, -1 izquierda/arriba) */
function dirExteriorSegmento(seg: SegmentoPared, eje: 'x' | 'y'): 1 | -1 {
  if (eje === 'x') {
    return seg.nx < 0 ? 1 : -1;
  }
  return seg.ny < 0 ? 1 : -1;
}

function coordSegmento(seg: SegmentoPared, eje: 'x' | 'y'): number {
  return eje === 'x' ? seg.x1 : seg.y1;
}

function rangoPerpendicular(seg: SegmentoPared, eje: 'x' | 'y'): [number, number] {
  if (eje === 'x') {
    return [Math.min(seg.y1, seg.y2), Math.max(seg.y1, seg.y2)];
  }
  return [Math.min(seg.x1, seg.x2), Math.max(seg.x1, seg.x2)];
}

function solapeRangos(a: [number, number], b: [number, number]): number {
  return Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
}

function distanciaRangos(a: [number, number], b: [number, number]): number {
  if (a[1] < b[0]) return b[0] - a[1];
  if (b[1] < a[0]) return a[0] - b[1];
  return 0;
}

/**
 * Descompone cualquier habitación (rectangular o en L) en 1 o 2 rectángulos disjuntos exactos
 * para comprobar solapamientos reales entre polígonos sin falsos positivos en el hueco del recorte.
 */
export function obtenerRectangulosHabitacion(hab: Habitacion): Rect2D[] {
  const x0 = hab.x;
  const y0 = hab.y;
  const W = Math.max(10, hab.anchoCm);
  const H = Math.max(10, hab.largoCm);
  const x1 = x0 + W;
  const y1 = y0 + H;

  if (hab.forma !== 'L' || !hab.recorte) {
    return [{ x0, y0, x1, y1 }];
  }

  const rw = Math.max(10, Math.min(W - 10, hab.recorte.anchoCm));
  const rl = Math.max(10, Math.min(H - 10, hab.recorte.largoCm));

  switch (hab.recorte.esquina) {
    case 'NO':
      return [
        { x0: x0 + rw, y0, x1, y1: y0 + rl },
        { x0, y0: y0 + rl, x1, y1 },
      ];
    case 'NE':
      return [
        { x0, y0, x1: x1 - rw, y1: y0 + rl },
        { x0, y0: y0 + rl, x1, y1 },
      ];
    case 'SE':
      return [
        { x0, y0, x1, y1: y1 - rl },
        { x0, y0: y1 - rl, x1: x1 - rw, y1 },
      ];
    case 'SO':
      return [
        { x0, y0, x1, y1: y1 - rl },
        { x0: x0 + rw, y0: y1 - rl, x1, y1 },
      ];
  }
}

/**
 * Comprueba si dos habitaciones (rectangulares o en L) se solapan interiormente
 * con más de 1 cm de intrusión en ambos ejes.
 */
export function poligonosHabitacionSeSolapan(habA: Habitacion, habB: Habitacion): boolean {
  const rectsA = obtenerRectangulosHabitacion(habA);
  const rectsB = obtenerRectangulosHabitacion(habB);
  for (const a of rectsA) {
    for (const b of rectsB) {
      const sx = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const sy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (sx > 1 && sy > 1) return true;
    }
  }
  return false;
}

function trasladarHabitacion(hab: Habitacion, eje: 'x' | 'y', desp: number): Habitacion {
  if (eje === 'x') {
    return { ...hab, x: redondearCm(hab.x + desp) };
  }
  return { ...hab, y: redondearCm(hab.y + desp) };
}

/**
 * Comprueba si un segmento de A (con normal exterior `dirA`) está pegado pared con pared
 * a algún segmento opuesto de B (tolerancia <= 2 cm y solapamiento perpendicular > 5 cm).
 */
function segmentoTocaHabitacionEnDireccion(
  segA: SegmentoPared,
  segsB: SegmentoPared[],
  eje: 'x' | 'y',
  dirA: 1 | -1,
): boolean {
  const posA = coordSegmento(segA, eje);
  const rangoA = rangoPerpendicular(segA, eje);

  for (const segB of segsB) {
    const orientOk = eje === 'x' ? esVertical(segB) : esHorizontal(segB);
    if (!orientOk) continue;
    if (dirExteriorSegmento(segB, eje) !== -dirA) continue;
    const posB = coordSegmento(segB, eje);
    if (Math.abs(posB - posA) > TOLERANCIA_CONTACTO_CM) continue;
    if (solapeRangos(rangoA, rangoPerpendicular(segB, eje)) > SOLAPE_PERPENDICULAR_MIN_CM) {
      return true;
    }
  }
  return false;
}

/**
 * Comprueba si el barrido de un segmento de A de `posOld` a `posNew` en dirección `dirProp`
 * alcanza o invade un segmento opuesto de B (con solapamiento perpendicular > 5 cm).
 */
function barridoSegmentoAlcanzaHabitacion(
  posOld: number,
  posNew: number,
  rangoA: [number, number],
  segsB: SegmentoPared[],
  eje: 'x' | 'y',
  dirProp: 1 | -1,
): boolean {
  for (const segB of segsB) {
    const orientOk = eje === 'x' ? esVertical(segB) : esHorizontal(segB);
    if (!orientOk) continue;
    if (dirExteriorSegmento(segB, eje) !== -dirProp) continue;
    const posB = coordSegmento(segB, eje);
    const dentroBarrido =
      dirProp === 1
        ? posB >= posOld - TOLERANCIA_CONTACTO_CM && posB <= posNew + TOLERANCIA_CONTACTO_CM
        : posB <= posOld + TOLERANCIA_CONTACTO_CM && posB >= posNew - TOLERANCIA_CONTACTO_CM;
    if (!dentroBarrido) continue;
    if (solapeRangos(rangoA, rangoPerpendicular(segB, eje)) > SOLAPE_PERPENDICULAR_MIN_CM) {
      return true;
    }
  }
  return false;
}

/**
 * Comprueba si alguna pared de `habU` orientada en `dirProp` toca a `habV`,
 * o (en modo empuje) si el barrido de `habU` -> `habUDesplazada` invade a `habV`.
 */
function habitacionArrastraAVecina(
  habU: Habitacion,
  segsU: SegmentoPared[],
  habV: Habitacion,
  segsV: SegmentoPared[],
  eje: 'x' | 'y',
  dirBusqueda: 1 | -1,
  desp: number,
  esEmpuje: boolean,
): boolean {
  for (const segU of segsU) {
    const orientOk = eje === 'x' ? esVertical(segU) : esHorizontal(segU);
    if (!orientOk) continue;
    if (dirExteriorSegmento(segU, eje) !== dirBusqueda) continue;

    if (segmentoTocaHabitacionEnDireccion(segU, segsV, eje, dirBusqueda)) {
      return true;
    }

    if (esEmpuje) {
      const posOld = coordSegmento(segU, eje);
      const posNew = posOld + desp;
      if (
        barridoSegmentoAlcanzaHabitacion(
          posOld,
          posNew,
          rangoPerpendicular(segU, eje),
          segsV,
          eje,
          dirBusqueda,
        )
      ) {
        return true;
      }
    }
  }

  // Tanto al empujar como al tirar (especialmente en habitaciones en L), si al trasladar `habU`
  // su nueva posición invadiría a `habV`, propaga el mismo desplazamiento rígido para evitar solapes.
  const habUDesplazada = trasladarHabitacion(habU, eje, desp);
  if (poligonosHabitacionSeSolapan(habUDesplazada, habV)) {
    return true;
  }

  return false;
}

interface SegmentoMovido {
  eje: 'x' | 'y';
  segOld: SegmentoPared;
  desp: number;
  dirOut: 1 | -1;
}

/**
 * Aplica el redimensionado de una habitación sobre la planta completa respetando:
 * - Invariante estricto: NUNCA modifica anchoCm, largoCm ni recorte de ninguna habitación vecina.
 * - Modo 'libre': solo sustituye la habitación editada.
 * - Modo 'pegadas': propaga desplazamientos rígidos (x o y) mediante BFS sin desplazamientos dobles,
 *   soportando habitaciones rectangulares y en L (incluidos sus recortes).
 */
export function aplicarRedimensionadoRigidoEnPlanta(
  habitaciones: Habitacion[],
  habAnterior: Habitacion,
  habActualizada: Habitacion,
  modo: ModoRedimensionado,
): Habitacion[] {
  if (modo === 'libre') {
    return habitaciones.map((h) => (h.id === habActualizada.id ? habActualizada : h));
  }

  const segsOld = getGeometriaHabitacion(habAnterior).segmentosPared;
  const segsNew = getGeometriaHabitacion(habActualizada).segmentosPared;
  const mapaNew = new Map(segsNew.map((s) => [s.id, s]));

  const movidos: SegmentoMovido[] = [];
  for (const sOld of segsOld) {
    const sNew = mapaNew.get(sOld.id);
    if (!sNew) continue;
    if (esVertical(sOld) && esVertical(sNew)) {
      const desp = redondearCm(sNew.x1 - sOld.x1);
      if (Math.abs(desp) > 0.01) {
        movidos.push({
          eje: 'x',
          segOld: sOld,
          desp,
          dirOut: dirExteriorSegmento(sOld, 'x'),
        });
      }
    } else if (esHorizontal(sOld) && esHorizontal(sNew)) {
      const desp = redondearCm(sNew.y1 - sOld.y1);
      if (Math.abs(desp) > 0.01) {
        movidos.push({
          eje: 'y',
          segOld: sOld,
          desp,
          dirOut: dirExteriorSegmento(sOld, 'y'),
        });
      }
    }
  }

  if (movidos.length === 0) {
    return habitaciones.map((h) => (h.id === habActualizada.id ? habActualizada : h));
  }

  // Mapa de desplazamientos acumulados por eje (cada habitación se visita como máximo 1 vez por eje)
  const deltaPorHab = new Map<string, { dx: number; dy: number }>();
  const segsPorHab = new Map<string, SegmentoPared[]>();
  const habPorId = new Map<string, Habitacion>();
  for (const h of habitaciones) {
    habPorId.set(h.id, h);
    segsPorHab.set(h.id, getGeometriaHabitacion(h).segmentosPared);
  }

  // Agrupar segmentos movidos por (eje, signo de desp, dirOut) para ejecutar una única ola BFS limpia
  const grupos = new Map<string, SegmentoMovido[]>();
  for (const m of movidos) {
    const clave = `${m.eje}:${m.desp > 0 ? '+' : '-'}:${m.dirOut}`;
    const lista = grupos.get(clave) ?? [];
    lista.push(m);
    grupos.set(clave, lista);
  }

  const visitadosPorEje: Record<'x' | 'y', Set<string>> = {
    x: new Set([habAnterior.id]),
    y: new Set([habAnterior.id]),
  };

  for (const lista of grupos.values()) {
    const eje = lista[0].eje;
    const desp = lista[0].desp;
    const dirOut = lista[0].dirOut;
    const esEmpuje = desp * dirOut > 0;
    const dirBusqueda: 1 | -1 = esEmpuje ? (desp > 0 ? 1 : -1) : dirOut;
    const visitados = visitadosPorEje[eje];
    const cola: string[] = [];

    // 1. Semillas iniciales: vecinas pegadas a los segmentos movidos (o invadidas al empujar)
    for (const vecina of habitaciones) {
      if (visitados.has(vecina.id)) continue;
      const segsV = segsPorHab.get(vecina.id) ?? [];
      let afectada = false;

      for (const m of lista) {
        if (segmentoTocaHabitacionEnDireccion(m.segOld, segsV, eje, m.dirOut)) {
          afectada = true;
          break;
        }
        if (esEmpuje) {
          const posOld = coordSegmento(m.segOld, eje);
          const posNew = posOld + m.desp;
          if (
            barridoSegmentoAlcanzaHabitacion(
              posOld,
              posNew,
              rangoPerpendicular(m.segOld, eje),
              segsV,
              eje,
              dirBusqueda,
            )
          ) {
            afectada = true;
            break;
          }
        }
      }

      if (!afectada && esEmpuje && poligonosHabitacionSeSolapan(habActualizada, vecina)) {
        afectada = true;
      }

      if (afectada) {
        visitados.add(vecina.id);
        cola.push(vecina.id);
      }
    }

    // 2. Propagación BFS en cadena sin desplazamientos dobles
    let idx = 0;
    while (idx < cola.length) {
      const actualId = cola[idx++];
      const habU = habPorId.get(actualId)!;
      const segsU = segsPorHab.get(actualId) ?? [];

      const acc = deltaPorHab.get(actualId) ?? { dx: 0, dy: 0 };
      if (eje === 'x') acc.dx = redondearCm(acc.dx + desp);
      else acc.dy = redondearCm(acc.dy + desp);
      deltaPorHab.set(actualId, acc);

      for (const vecina of habitaciones) {
        if (visitados.has(vecina.id)) continue;
        const segsV = segsPorHab.get(vecina.id) ?? [];
        if (
          habitacionArrastraAVecina(
            habU,
            segsU,
            vecina,
            segsV,
            eje,
            dirBusqueda,
            desp,
            esEmpuje,
          )
        ) {
          visitados.add(vecina.id);
          cola.push(vecina.id);
        }
      }
    }
  }

  return habitaciones.map((h) => {
    if (h.id === habActualizada.id) {
      return habActualizada;
    }
    const delta = deltaPorHab.get(h.id);
    if (!delta || (delta.dx === 0 && delta.dy === 0)) {
      return h;
    }
    return {
      ...h,
      x: redondearCm(h.x + delta.dx),
      y: redondearCm(h.y + delta.dy),
    };
  });
}

/**
 * Calcula el acople magnético (snap <= toleranciaCm, por defecto 12 cm) de una habitación
 * arrastrada manualmente contra los muros y esquinas de las demás habitaciones de la planta.
 * Devuelve la nueva posición (x, y) redondeada a 1 cm entero y las líneas guía discontinuas.
 */
export function calcularSnapMagneticoHabitacion(
  habArrastrada: Habitacion,
  rawX: number,
  rawY: number,
  otrasHabitaciones: Habitacion[],
  toleranciaCm = 12,
  bloquearDibujoPlano = false,
): ResultadoSnapHabitacion {
  const baseX = Math.round(rawX);
  const baseY = Math.round(rawY);
  const habTentativa: Habitacion = bloquearDibujoPlano
    ? {
        ...habArrastrada,
        geometriaDibujo: {
          ...(habArrastrada.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(habArrastrada)),
          x: baseX,
          y: baseY,
        },
      }
    : { ...habArrastrada, x: baseX, y: baseY };
  const segsA = getGeometriaVisualHabitacion(habTentativa, bloquearDibujoPlano).segmentosPared;

  const vertsA = segsA.filter(esVertical);
  const horizA = segsA.filter(esHorizontal);

  let bestDx: number | null = null;
  let bestDistX = Infinity;
  let bestPerpX = Infinity;
  let guiaX: GuiaSnap | null = null;

  let bestDy: number | null = null;
  let bestDistY = Infinity;
  let bestPerpY = Infinity;
  let guiaY: GuiaSnap | null = null;

  for (const otra of otrasHabitaciones) {
    if (otra.id === habArrastrada.id) continue;
    const segsB = getGeometriaVisualHabitacion(otra, bloquearDibujoPlano).segmentosPared;

    for (const sB of segsB) {
      if (esVertical(sB)) {
        const rangoB = rangoPerpendicular(sB, 'x');
        for (const sA of vertsA) {
          const diff = sB.x1 - sA.x1;
          const absDiff = Math.abs(diff);
          if (absDiff > toleranciaCm) continue;
          const rangoA = rangoPerpendicular(sA, 'x');
          const dPerp = distanciaRangos(rangoA, rangoB);
          if (absDiff < bestDistX - 0.01 || (Math.abs(absDiff - bestDistX) <= 0.01 && dPerp < bestPerpX)) {
            bestDistX = absDiff;
            bestPerpX = dPerp;
            bestDx = diff;
            guiaX = {
              coord: Math.round(sB.x1),
              inicio: Math.min(rangoA[0], rangoB[0]) - 22,
              fin: Math.max(rangoA[1], rangoB[1]) + 22,
            };
          }
        }
      } else if (esHorizontal(sB)) {
        const rangoB = rangoPerpendicular(sB, 'y');
        for (const sA of horizA) {
          const diff = sB.y1 - sA.y1;
          const absDiff = Math.abs(diff);
          if (absDiff > toleranciaCm) continue;
          const rangoA = rangoPerpendicular(sA, 'y');
          const dPerp = distanciaRangos(rangoA, rangoB);
          if (absDiff < bestDistY - 0.01 || (Math.abs(absDiff - bestDistY) <= 0.01 && dPerp < bestPerpY)) {
            bestDistY = absDiff;
            bestPerpY = dPerp;
            bestDy = diff;
            guiaY = {
              coord: Math.round(sB.y1),
              inicio: Math.min(rangoA[0], rangoB[0]) - 22,
              fin: Math.max(rangoA[1], rangoB[1]) + 22,
            };
          }
        }
      }
    }
  }

  const finalX = bestDx !== null ? Math.round(baseX + bestDx) : baseX;
  const finalY = bestDy !== null ? Math.round(baseY + bestDy) : baseY;

  // Ajustar rango de guías si el otro eje también hizo snap
  if (guiaX && bestDy !== null) {
    const dyFinal = finalY - baseY;
    const minA = Math.min(...vertsA.map((s) => Math.min(s.y1, s.y2))) + dyFinal;
    const maxA = Math.max(...vertsA.map((s) => Math.max(s.y1, s.y2))) + dyFinal;
    guiaX = {
      coord: guiaX.coord,
      inicio: Math.min(guiaX.inicio, minA - 22),
      fin: Math.max(guiaX.fin, maxA + 22),
    };
  }
  if (guiaY && bestDx !== null) {
    const dxFinal = finalX - baseX;
    const minA = Math.min(...horizA.map((s) => Math.min(s.x1, s.x2))) + dxFinal;
    const maxA = Math.max(...horizA.map((s) => Math.max(s.x1, s.x2))) + dxFinal;
    guiaY = {
      coord: guiaY.coord,
      inicio: Math.min(guiaY.inicio, minA - 22),
      fin: Math.max(guiaY.fin, maxA + 22),
    };
  }

  return {
    x: finalX,
    y: finalY,
    snappedX: bestDx !== null,
    snappedY: bestDy !== null,
    guiaX,
    guiaY,
  };
}
