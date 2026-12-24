import {
  CategoriaMueble,
  FormaSofa,
  Habitacion,
  LadoBrazoSofaL,
  Mueble,
  Puerta,
  Ventana,
  resolverAperturaPuerta,
  resolverAperturaVentana,
  resolverConfigSofaL,
} from '../types/casa';
import {
  Punto2D,
  SegmentoPared,
  getGeometriaRealHabitacion,
  obtenerGeometriaHuecoEnSegmento,
  puntoEnPoligono,
  redondearCm,
} from './geometria';
import { GuiaSnap } from './desplazamientoRigido';
import { generarId } from './storage';

export interface PlantillaMueble {
  id: string;
  nombre: string;
  categoria: CategoriaMueble;
  anchoCm: number;
  fondoCm: number;
  altoCm: number;
  elevacionSueloCm: number;
  colorHex: string;
  formaSofa?: FormaSofa;
  ladoBrazoL?: LadoBrazoSofaL;
  fondoBrazoPrincipalCm?: number;
  anchoBrazoSecundarioCm?: number;
  respaldoEnBrazoL?: boolean;
}

export const PLANTILLAS_MUEBLES: PlantillaMueble[] = [
  {
    id: 'cama-matrimonio',
    nombre: 'Cama matrimonio',
    categoria: 'cama',
    anchoCm: 150,
    fondoCm: 200,
    altoCm: 55,
    elevacionSueloCm: 0,
    colorHex: '#E6DDD3',
  },
  {
    id: 'cama-individual',
    nombre: 'Cama individual',
    categoria: 'cama',
    anchoCm: 90,
    fondoCm: 190,
    altoCm: 55,
    elevacionSueloCm: 0,
    colorHex: '#E6DDD3',
  },
  {
    id: 'mesilla',
    nombre: 'Mesilla',
    categoria: 'mesilla',
    anchoCm: 50,
    fondoCm: 40,
    altoCm: 55,
    elevacionSueloCm: 0,
    colorHex: '#C9A982',
  },
  {
    id: 'comoda',
    nombre: 'Cómoda',
    categoria: 'comoda',
    anchoCm: 160,
    fondoCm: 48,
    altoCm: 78,
    elevacionSueloCm: 0,
    colorHex: '#D4BFA8',
  },
  {
    id: 'armario',
    nombre: 'Armario',
    categoria: 'armario',
    anchoCm: 200,
    fondoCm: 60,
    altoCm: 236,
    elevacionSueloCm: 0,
    colorHex: '#D8C7B2',
  },
  {
    id: 'sofa',
    nombre: 'Sofá',
    categoria: 'sofa',
    anchoCm: 220,
    fondoCm: 95,
    altoCm: 85,
    elevacionSueloCm: 0,
    colorHex: '#7E8F9F',
    formaSofa: 'recto',
  },
  {
    id: 'sofa-rinconera-l',
    nombre: 'Sofá rinconera en L',
    categoria: 'sofa',
    anchoCm: 260,
    fondoCm: 210,
    altoCm: 85,
    elevacionSueloCm: 0,
    colorHex: '#7E8F9F',
    formaSofa: 'L',
    ladoBrazoL: 'izquierda',
    fondoBrazoPrincipalCm: 95,
    anchoBrazoSecundarioCm: 95,
    respaldoEnBrazoL: true,
  },
  {
    id: 'mesa-comedor',
    nombre: 'Mesa comedor',
    categoria: 'mesa',
    anchoCm: 160,
    fondoCm: 90,
    altoCm: 75,
    elevacionSueloCm: 0,
    colorHex: '#B8926A',
  },
  {
    id: 'escritorio',
    nombre: 'Escritorio',
    categoria: 'escritorio',
    anchoCm: 140,
    fondoCm: 60,
    altoCm: 75,
    elevacionSueloCm: 0,
    colorHex: '#C5A27B',
  },
  {
    id: 'silla',
    nombre: 'Silla',
    categoria: 'silla',
    anchoCm: 46,
    fondoCm: 48,
    altoCm: 85,
    elevacionSueloCm: 0,
    colorHex: '#8E735B',
  },
  {
    id: 'estanteria',
    nombre: 'Estantería',
    categoria: 'estanteria',
    anchoCm: 80,
    fondoCm: 35,
    altoCm: 200,
    elevacionSueloCm: 0,
    colorHex: '#C7B299',
  },
  {
    id: 'mueble-tv',
    nombre: 'Mueble TV',
    categoria: 'mueble_tv',
    anchoCm: 160,
    fondoCm: 42,
    altoCm: 48,
    elevacionSueloCm: 0,
    colorHex: '#B99E80',
  },
  {
    id: 'frigorifico',
    nombre: 'Frigorífico',
    categoria: 'electrodomestico',
    anchoCm: 60,
    fondoCm: 60,
    altoCm: 185,
    elevacionSueloCm: 0,
    colorHex: '#DCE2E8',
  },
  {
    id: 'bloque-libre',
    nombre: 'Bloque libre',
    categoria: 'libre',
    anchoCm: 100,
    fondoCm: 50,
    altoCm: 80,
    elevacionSueloCm: 0,
    colorHex: '#B4BDC6',
  },
];

export interface GeometriaMuebleMundo {
  cx: number;
  cy: number;
  vertices: Punto2D[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface RectLocalMueble {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ResultadoSnapMueble {
  xCm: number;
  yCm: number;
  snappedX: boolean;
  snappedY: boolean;
  guiaX: GuiaSnap | null;
  guiaY: GuiaSnap | null;
}

export interface CotaPasoLibre {
  lado: 'izquierda' | 'derecha' | 'arriba' | 'abajo';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distanciaCm: number;
}

export interface ConflictosMueble {
  fueraDeHabitacion: boolean;
  invadeBarrido: boolean;
  mensajes: string[];
}

export interface SiluetaMuebleAlzado {
  muebleId: string;
  nombre: string;
  categoria: CategoriaMueble;
  inicioCm: number;
  anchoCm: number;
  alturaSueloCm: number;
  altoCm: number;
  distanciaParedCm: number;
  colorHex: string;
}

const DEG2RAD = Math.PI / 180;

export function crearMuebleDesdePlantilla(hab: Habitacion, plantilla: PlantillaMueble): Mueble {
  const geom = getGeometriaRealHabitacion(hab);
  const cxLocal = geom.centroEtiqueta.x - hab.x;
  const cyLocal = geom.centroEtiqueta.y - hab.y;
  const xCm = Math.round(cxLocal - plantilla.anchoCm / 2);
  const yCm = Math.round(cyLocal - plantilla.fondoCm / 2);
  return {
    id: generarId('mueble'),
    nombre: plantilla.nombre,
    categoria: plantilla.categoria,
    xCm,
    yCm,
    anchoCm: plantilla.anchoCm,
    fondoCm: plantilla.fondoCm,
    altoCm: plantilla.altoCm,
    rotacionGrados: 0,
    elevacionSueloCm: plantilla.elevacionSueloCm,
    colorHex: plantilla.colorHex,
    ...(plantilla.formaSofa ? { formaSofa: plantilla.formaSofa } : {}),
    ...(plantilla.ladoBrazoL ? { ladoBrazoL: plantilla.ladoBrazoL } : {}),
    ...(plantilla.fondoBrazoPrincipalCm !== undefined
      ? { fondoBrazoPrincipalCm: plantilla.fondoBrazoPrincipalCm }
      : {}),
    ...(plantilla.anchoBrazoSecundarioCm !== undefined
      ? { anchoBrazoSecundarioCm: plantilla.anchoBrazoSecundarioCm }
      : {}),
    ...(plantilla.respaldoEnBrazoL !== undefined
      ? { respaldoEnBrazoL: plantilla.respaldoEnBrazoL }
      : {}),
  };
}

/**
 * Devuelve los vértices del contorno del mueble en coordenadas locales centradas en (0, 0)
 * antes de rotar: 4 vértices para muebles rectangulares y 6 vértices reales para sofás en L.
 * Convención: trasera/respaldo principal en y = -fondo/2, frente en y = +fondo/2.
 * Mirando el sofá de frente (+y hacia -y), izquierda = -x y derecha = +x.
 */
export function getPoligonoMuebleLocal(m: Mueble): Punto2D[] {
  const hw = m.anchoCm / 2;
  const hh = m.fondoCm / 2;
  const cfg = resolverConfigSofaL(m);

  if (!cfg.esL) {
    return [
      { x: -hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw, y: hh },
      { x: -hw, y: hh },
    ];
  }

  const fp = cfg.fondoBrazoPrincipalCm;
  const as = cfg.anchoBrazoSecundarioCm;

  if (cfg.ladoBrazoL === 'izquierda') {
    return [
      { x: -hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw, y: -hh + fp },
      { x: -hw + as, y: -hh + fp },
      { x: -hw + as, y: hh },
      { x: -hw, y: hh },
    ];
  }

  // ladoBrazoL === 'derecha'
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: hw - as, y: hh },
    { x: hw - as, y: -hh + fp },
    { x: -hw, y: -hh + fp },
  ];
}

/**
 * Descompone el mueble en 1 rectángulo local (mueble rectangular) o 2 rectángulos locales
 * disjuntos (brazo principal + tramo saliente del brazo lateral en sofás en L).
 */
export function obtenerRectangulosLocalesMueble(m: Mueble): RectLocalMueble[] {
  const hw = m.anchoCm / 2;
  const hh = m.fondoCm / 2;
  const cfg = resolverConfigSofaL(m);

  if (!cfg.esL) {
    return [{ x0: -hw, y0: -hh, x1: hw, y1: hh }];
  }

  const fp = cfg.fondoBrazoPrincipalCm;
  const as = cfg.anchoBrazoSecundarioCm;
  const brazoPrincipal: RectLocalMueble = { x0: -hw, y0: -hh, x1: hw, y1: -hh + fp };
  const brazoSaliente: RectLocalMueble =
    cfg.ladoBrazoL === 'izquierda'
      ? { x0: -hw, y0: -hh + fp, x1: -hw + as, y1: hh }
      : { x0: hw - as, y0: -hh + fp, x1: hw, y1: hh };

  return [brazoPrincipal, brazoSaliente];
}

/**
 * Devuelve el polígono real rotado del mueble: 4 vértices para muebles rectangulares
 * y 6 vértices reales para sofás en L. Si se pasa `hab`, las coordenadas son de planta
 * (en cm absolutos); si se omite `hab`, son relativas al origen de la habitación.
 */
export function getPoligonoMueble(m: Mueble, hab?: Pick<Habitacion, 'x' | 'y'>): Punto2D[] {
  const ox = hab ? hab.x : 0;
  const oy = hab ? hab.y : 0;
  const cx = ox + m.xCm + m.anchoCm / 2;
  const cy = oy + m.yCm + m.fondoCm / 2;
  const rad = (m.rotacionGrados || 0) * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return getPoligonoMuebleLocal(m).map((pt) => ({
    x: cx + pt.x * cos - pt.y * sin,
    y: cy + pt.x * sin + pt.y * cos,
  }));
}

/**
 * Calcula centro, los vértices reales rotados en coordenadas de planta (4 o 6 en sofás en L)
 * y el rectángulo envolvente (AABB) del mueble.
 */
export function obtenerGeometriaMuebleMundo(hab: Habitacion, m: Mueble): GeometriaMuebleMundo {
  const cx = hab.x + m.xCm + m.anchoCm / 2;
  const cy = hab.y + m.yCm + m.fondoCm / 2;
  const vertices = getPoligonoMueble(m, hab);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const v of vertices) {
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }

  return { cx, cy, vertices, minX, maxX, minY, maxY };
}

function puntoDentroMueble(px: number, py: number, hab: Habitacion, m: Mueble, margen = 1): boolean {
  const cx = hab.x + m.xCm + m.anchoCm / 2;
  const cy = hab.y + m.yCm + m.fondoCm / 2;
  const dx = px - cx;
  const dy = py - cy;
  const rad = -(m.rotacionGrados || 0) * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const rects = obtenerRectangulosLocalesMueble(m);
  return rects.some(
    (r) =>
      lx > r.x0 + margen &&
      lx < r.x1 - margen &&
      ly > r.y0 + margen &&
      ly < r.y1 - margen,
  );
}

function distanciaPuntoASegmento(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function puntoDentroOBordePoligono(
  px: number,
  py: number,
  vertices: Punto2D[],
  toleranciaCm = 1.5,
): boolean {
  if (puntoEnPoligono(px, py, vertices)) return true;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    if (distanciaPuntoASegmento(px, py, a.x, a.y, b.x, b.y) <= toleranciaCm) {
      return true;
    }
  }
  return false;
}

function distanciaRangos(a0: number, a1: number, b0: number, b1: number): number {
  if (a1 < b0) return b0 - a1;
  if (b1 < a0) return a0 - b1;
  return 0;
}

/**
 * Aplica imán suave (snap <= toleranciaCm, por defecto 8 cm) al arrastrar un mueble
 * contra las paredes reales de la habitación (4 o 6 en L) y contra los demás muebles,
 * redondeando siempre a 1 cm entero.
 */
export function calcularSnapMueble2D(
  hab: Habitacion,
  mueble: Mueble,
  rawXCm: number,
  rawYCm: number,
  toleranciaCm = 8,
): ResultadoSnapMueble {
  const baseX = Math.round(rawXCm);
  const baseY = Math.round(rawYCm);
  const tentativo: Mueble = { ...mueble, xCm: baseX, yCm: baseY };
  const gA = obtenerGeometriaMuebleMundo(hab, tentativo);
  const segsHab = getGeometriaRealHabitacion(hab).segmentosPared;

  const targetXs: { coord: number; minY: number; maxY: number }[] = [];
  const targetYs: { coord: number; minX: number; maxX: number }[] = [];

  for (const s of segsHab) {
    if (Math.abs(s.uy) > 0.5) {
      targetXs.push({ coord: s.x1, minY: Math.min(s.y1, s.y2), maxY: Math.max(s.y1, s.y2) });
    } else {
      targetYs.push({ coord: s.y1, minX: Math.min(s.x1, s.x2), maxX: Math.max(s.x1, s.x2) });
    }
  }

  for (const otro of hab.muebles) {
    if (otro.id === mueble.id) continue;
    const gO = obtenerGeometriaMuebleMundo(hab, otro);
    targetXs.push({ coord: gO.minX, minY: gO.minY, maxY: gO.maxY });
    targetXs.push({ coord: gO.maxX, minY: gO.minY, maxY: gO.maxY });
    targetYs.push({ coord: gO.minY, minX: gO.minX, maxX: gO.maxX });
    targetYs.push({ coord: gO.maxY, minX: gO.minX, maxX: gO.maxX });
  }

  let bestDx: number | null = null;
  let bestDistX = Infinity;
  let bestPerpX = Infinity;
  let guiaX: GuiaSnap | null = null;

  for (const edgeX of [gA.minX, gA.maxX]) {
    for (const t of targetXs) {
      const diff = t.coord - edgeX;
      const absDiff = Math.abs(diff);
      if (absDiff > toleranciaCm) continue;
      const dPerp = distanciaRangos(gA.minY, gA.maxY, t.minY, t.maxY);
      if (absDiff < bestDistX - 0.01 || (Math.abs(absDiff - bestDistX) <= 0.01 && dPerp < bestPerpX)) {
        bestDistX = absDiff;
        bestPerpX = dPerp;
        bestDx = diff;
        guiaX = {
          coord: Math.round(t.coord),
          inicio: Math.min(gA.minY, t.minY) - 10,
          fin: Math.max(gA.maxY, t.maxY) + 10,
        };
      }
    }
  }

  let bestDy: number | null = null;
  let bestDistY = Infinity;
  let bestPerpY = Infinity;
  let guiaY: GuiaSnap | null = null;

  for (const edgeY of [gA.minY, gA.maxY]) {
    for (const t of targetYs) {
      const diff = t.coord - edgeY;
      const absDiff = Math.abs(diff);
      if (absDiff > toleranciaCm) continue;
      const dPerp = distanciaRangos(gA.minX, gA.maxX, t.minX, t.maxX);
      if (absDiff < bestDistY - 0.01 || (Math.abs(absDiff - bestDistY) <= 0.01 && dPerp < bestPerpY)) {
        bestDistY = absDiff;
        bestPerpY = dPerp;
        bestDy = diff;
        guiaY = {
          coord: Math.round(t.coord),
          inicio: Math.min(gA.minX, t.minX) - 10,
          fin: Math.max(gA.maxX, t.maxX) + 10,
        };
      }
    }
  }

  const finalX = bestDx !== null ? Math.round(baseX + bestDx) : baseX;
  const finalY = bestDy !== null ? Math.round(baseY + bestDy) : baseY;

  return {
    xCm: finalX,
    yCm: finalY,
    snappedX: bestDx !== null,
    snappedY: bestDy !== null,
    guiaX,
    guiaY,
  };
}

/**
 * Calcula las cotas temporales de paso libre (en cm) desde las 4 caras del mueble
 * hasta las paredes reales más cercanas de la habitación (respetando habitaciones en L).
 */
export function calcularCotasPasoLibreMueble(hab: Habitacion, mueble: Mueble): CotaPasoLibre[] {
  const g = obtenerGeometriaMuebleMundo(hab, mueble);
  const segs = getGeometriaRealHabitacion(hab).segmentosPared;
  const res: CotaPasoLibre[] = [];

  // Izquierda (rayo hacia -X en banda [minY, maxY])
  let wallLeft: { x: number; yMid: number } | null = null;
  for (const s of segs) {
    if (Math.abs(s.uy) < 0.5) continue;
    const y0 = Math.min(s.y1, s.y2);
    const y1 = Math.max(s.y1, s.y2);
    const overlap0 = Math.max(g.minY, y0);
    const overlap1 = Math.min(g.maxY, y1);
    if (overlap1 - overlap0 <= 1) continue;
    if (s.x1 <= g.minX + 1.5 && (wallLeft === null || s.x1 > wallLeft.x)) {
      wallLeft = { x: s.x1, yMid: (overlap0 + overlap1) / 2 };
    }
  }
  if (wallLeft) {
    const dist = Math.max(0, Math.round(g.minX - wallLeft.x));
    if (dist >= 1) {
      res.push({
        lado: 'izquierda',
        x1: wallLeft.x,
        y1: wallLeft.yMid,
        x2: g.minX,
        y2: wallLeft.yMid,
        distanciaCm: dist,
      });
    }
  }

  // Derecha (rayo hacia +X en banda [minY, maxY])
  let wallRight: { x: number; yMid: number } | null = null;
  for (const s of segs) {
    if (Math.abs(s.uy) < 0.5) continue;
    const y0 = Math.min(s.y1, s.y2);
    const y1 = Math.max(s.y1, s.y2);
    const overlap0 = Math.max(g.minY, y0);
    const overlap1 = Math.min(g.maxY, y1);
    if (overlap1 - overlap0 <= 1) continue;
    if (s.x1 >= g.maxX - 1.5 && (wallRight === null || s.x1 < wallRight.x)) {
      wallRight = { x: s.x1, yMid: (overlap0 + overlap1) / 2 };
    }
  }
  if (wallRight) {
    const dist = Math.max(0, Math.round(wallRight.x - g.maxX));
    if (dist >= 1) {
      res.push({
        lado: 'derecha',
        x1: g.maxX,
        y1: wallRight.yMid,
        x2: wallRight.x,
        y2: wallRight.yMid,
        distanciaCm: dist,
      });
    }
  }

  // Arriba (rayo hacia -Y en banda [minX, maxX])
  let wallTop: { y: number; xMid: number } | null = null;
  for (const s of segs) {
    if (Math.abs(s.ux) < 0.5) continue;
    const x0 = Math.min(s.x1, s.x2);
    const x1 = Math.max(s.x1, s.x2);
    const overlap0 = Math.max(g.minX, x0);
    const overlap1 = Math.min(g.maxX, x1);
    if (overlap1 - overlap0 <= 1) continue;
    if (s.y1 <= g.minY + 1.5 && (wallTop === null || s.y1 > wallTop.y)) {
      wallTop = { y: s.y1, xMid: (overlap0 + overlap1) / 2 };
    }
  }
  if (wallTop) {
    const dist = Math.max(0, Math.round(g.minY - wallTop.y));
    if (dist >= 1) {
      res.push({
        lado: 'arriba',
        x1: wallTop.xMid,
        y1: wallTop.y,
        x2: wallTop.xMid,
        y2: g.minY,
        distanciaCm: dist,
      });
    }
  }

  // Abajo (rayo hacia +Y en banda [minX, maxX])
  let wallBottom: { y: number; xMid: number } | null = null;
  for (const s of segs) {
    if (Math.abs(s.ux) < 0.5) continue;
    const x0 = Math.min(s.x1, s.x2);
    const x1 = Math.max(s.x1, s.x2);
    const overlap0 = Math.max(g.minX, x0);
    const overlap1 = Math.min(g.maxX, x1);
    if (overlap1 - overlap0 <= 1) continue;
    if (s.y1 >= g.maxY - 1.5 && (wallBottom === null || s.y1 < wallBottom.y)) {
      wallBottom = { y: s.y1, xMid: (overlap0 + overlap1) / 2 };
    }
  }
  if (wallBottom) {
    const dist = Math.max(0, Math.round(wallBottom.y - g.maxY));
    if (dist >= 1) {
      res.push({
        lado: 'abajo',
        x1: wallBottom.xMid,
        y1: g.maxY,
        x2: wallBottom.xMid,
        y2: wallBottom.y,
        distanciaCm: dist,
      });
    }
  }

  return res;
}

function muebleIntersectaSectorBarrido(
  hab: Habitacion,
  mueble: Mueble,
  hx: number,
  hy: number,
  e1x: number,
  e1y: number,
  e2x: number,
  e2y: number,
  radioCm: number,
): boolean {
  if (radioCm <= 5) return false;
  const g = obtenerGeometriaMuebleMundo(hab, mueble);

  // Comprobar si algún vértice o punto medio del polígono real (4 o 6 vértices) cae dentro del sector de 90°
  const ptsMueble: Punto2D[] = [...g.vertices];
  for (let i = 0; i < g.vertices.length; i++) {
    const a = g.vertices[i];
    const b = g.vertices[(i + 1) % g.vertices.length];
    ptsMueble.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  // Centros de los módulos reales (evita usar g.cx cuando cae en el hueco interior de un sofá en L)
  const rad = (mueble.rotacionGrados || 0) * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (const r of obtenerRectangulosLocalesMueble(mueble)) {
    const rcx = (r.x0 + r.x1) / 2;
    const rcy = (r.y0 + r.y1) / 2;
    ptsMueble.push({
      x: g.cx + rcx * cos - rcy * sin,
      y: g.cy + rcx * sin + rcy * cos,
    });
  }

  for (const pt of ptsMueble) {
    const dx = pt.x - hx;
    const dy = pt.y - hy;
    const u1 = dx * e1x + dy * e1y;
    const u2 = dx * e2x + dy * e2y;
    if (u1 > 1.5 && u2 > 1.5 && u1 * u1 + u2 * u2 < (radioCm - 1.5) * (radioCm - 1.5)) {
      return true;
    }
  }

  // Muestrear puntos dentro del cuadrante del barrido para detectar si el mueble lo atraviesa
  for (const rFrac of [0.22, 0.45, 0.7, 0.92]) {
    const r = radioCm * rFrac;
    for (const deg of [10, 28, 45, 62, 80]) {
      const a = deg * DEG2RAD;
      const sx = hx + r * (Math.cos(a) * e1x + Math.sin(a) * e2x);
      const sy = hy + r * (Math.cos(a) * e1y + Math.sin(a) * e2y);
      if (puntoDentroMueble(sx, sy, hab, mueble, 1.5)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Detecta conflictos de ubicación de un mueble:
 * 1) Sobresale del polígono real de la habitación (respetando habitaciones en L).
 * 2) Invade el arco de barrido de una puerta o ventana abatible hacia el interior.
 */
export function detectarConflictosMueble(
  hab: Habitacion,
  mueble: Mueble,
  huecosExtra?: { puertas?: Puerta[]; ventanas?: Ventana[] },
): ConflictosMueble {
  const geomHab = getGeometriaRealHabitacion(hab);
  const g = obtenerGeometriaMuebleMundo(hab, mueble);

  // 1. Verificar vértices, puntos medios de aristas y centros de módulos reales frente al polígono de la habitación
  const puntosComprobar: Punto2D[] = [...g.vertices];
  for (let i = 0; i < g.vertices.length; i++) {
    const a = g.vertices[i];
    const b = g.vertices[(i + 1) % g.vertices.length];
    puntosComprobar.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }

  const rad = (mueble.rotacionGrados || 0) * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (const r of obtenerRectangulosLocalesMueble(mueble)) {
    const rcx = (r.x0 + r.x1) / 2;
    const rcy = (r.y0 + r.y1) / 2;
    const wcx = g.cx + rcx * cos - rcy * sin;
    const wcy = g.cy + rcx * sin + rcy * cos;
    puntosComprobar.push({ x: wcx, y: wcy });
    if (geomHab.forma === 'L') {
      // Muestrear puntos interiores del módulo para detectar cruce del recorte cóncavo
      for (const [fx, fy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.75, 0.75],
        [0.25, 0.75],
      ]) {
        const lx = r.x0 + (r.x1 - r.x0) * fx;
        const ly = r.y0 + (r.y1 - r.y0) * fy;
        puntosComprobar.push({
          x: g.cx + lx * cos - ly * sin,
          y: g.cy + lx * sin + ly * cos,
        });
      }
    }
  }

  const fueraDeHabitacion = puntosComprobar.some(
    (pt) => !puntoDentroOBordePoligono(pt.x, pt.y, geomHab.vertices, 1.5),
  );

  // 2. Comprobar invasión de arcos de puertas y ventanas abatibles interiores
  let invadeBarrido = false;
  const checkHueco = (
    pared: Habitacion['puertas'][number]['pared'],
    posCm: number,
    anchoCm: number,
    tipoApertura: string,
    sentidoApertura: string,
    ladoBisagra: string,
  ): boolean => {
    if (sentidoApertura !== 'interior') return false;
    if (tipoApertura !== 'hoja' && tipoApertura !== 'doble_hoja') return false;

    const { seg, x1, y1, x2, y2, nx, ny } = obtenerGeometriaHuecoEnSegmento(
      hab,
      pared,
      posCm,
      anchoCm,
    );

    if (tipoApertura === 'hoja') {
      if (ladoBisagra === 'izquierda') {
        return muebleIntersectaSectorBarrido(hab, mueble, x1, y1, seg.ux, seg.uy, nx, ny, anchoCm);
      }
      return muebleIntersectaSectorBarrido(hab, mueble, x2, y2, -seg.ux, -seg.uy, nx, ny, anchoCm);
    }

    const half = anchoCm / 2;
    return (
      muebleIntersectaSectorBarrido(hab, mueble, x1, y1, seg.ux, seg.uy, nx, ny, half) ||
      muebleIntersectaSectorBarrido(hab, mueble, x2, y2, -seg.ux, -seg.uy, nx, ny, half)
    );
  };

  const puertasCheck = huecosExtra?.puertas ? [...hab.puertas, ...huecosExtra.puertas] : hab.puertas;
  for (const p of puertasCheck) {
    const ap = resolverAperturaPuerta(p);
    if (mueble.elevacionSueloCm < p.altoCm - 1) {
      if (
        checkHueco(p.pared, p.posicionCm, p.anchoCm, ap.tipoApertura, ap.sentidoApertura, ap.ladoBisagra)
      ) {
        invadeBarrido = true;
        break;
      }
    }
  }

  if (!invadeBarrido) {
    const ventanasCheck = huecosExtra?.ventanas
      ? [...hab.ventanas, ...huecosExtra.ventanas]
      : hab.ventanas;
    for (const v of ventanasCheck) {
      const ap = resolverAperturaVentana(v);
      const solapeVertical =
        mueble.elevacionSueloCm + mueble.altoCm > v.alturaSueloCm + 1 &&
        mueble.elevacionSueloCm < v.alturaSueloCm + v.altoCm - 1;
      if (solapeVertical) {
        if (
          checkHueco(
            v.pared,
            v.posicionCm,
            v.anchoCm,
            ap.tipoApertura,
            ap.sentidoApertura,
            ap.ladoBisagra,
          )
        ) {
          invadeBarrido = true;
          break;
        }
      }
    }
  }

  const mensajes: string[] = [];
  if (fueraDeHabitacion) mensajes.push('Sobresale del perímetro de la habitación');
  if (invadeBarrido) mensajes.push('Invade el arco de apertura de una puerta o ventana');

  return { fueraDeHabitacion, invadeBarrido, mensajes };
}

/**
 * Proyecta en el Alzado de Pared 2D los muebles (o los tramos reales de sofás en L)
 * que estén pegados o a <= distanciaMaxCm (20 cm) de la cara interior del segmento activo.
 */
export function proyectarMueblesEnParedAlzado(
  hab: Habitacion,
  seg: SegmentoPared,
  distanciaMaxCm = 20,
): SiluetaMuebleAlzado[] {
  const resultado: SiluetaMuebleAlzado[] = [];

  for (const m of hab.muebles) {
    const cx = hab.x + m.xCm + m.anchoCm / 2;
    const cy = hab.y + m.yCm + m.fondoCm / 2;
    const rad = (m.rotacionGrados || 0) * DEG2RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const rects = obtenerRectangulosLocalesMueble(m);
    const tramos: { inicio: number; fin: number; dist: number }[] = [];

    for (const r of rects) {
      const esquinasLocal = [
        { x: r.x0, y: r.y0 },
        { x: r.x1, y: r.y0 },
        { x: r.x1, y: r.y1 },
        { x: r.x0, y: r.y1 },
      ];
      let minU = Infinity;
      let maxU = -Infinity;
      let minD = Infinity;
      let maxD = -Infinity;

      for (const el of esquinasLocal) {
        const vx = cx + el.x * cos - el.y * sin;
        const vy = cy + el.x * sin + el.y * cos;
        const dx = vx - seg.x1;
        const dy = vy - seg.y1;
        const u = dx * seg.ux + dy * seg.uy;
        const d = dx * seg.nx + dy * seg.ny;
        if (u < minU) minU = u;
        if (u > maxU) maxU = u;
        if (d < minD) minD = d;
        if (d > maxD) maxD = d;
      }

      if (minD > distanciaMaxCm + 0.5 || maxD < -5) continue;
      const inicio = Math.max(0, minU);
      const fin = Math.min(seg.longitudCm, maxU);
      if (fin - inicio < 4) continue;
      tramos.push({ inicio, fin, dist: Math.max(0, Math.round(minD)) });
    }

    if (tramos.length === 0) continue;

    // Fusionar tramos contiguos del mismo sofá en L si ambos tocan esa pared
    tramos.sort((a, b) => a.inicio - b.inicio);
    const fusionados: typeof tramos = [tramos[0]];
    for (let i = 1; i < tramos.length; i++) {
      const prev = fusionados[fusionados.length - 1];
      const cur = tramos[i];
      if (cur.inicio <= prev.fin + 1) {
        prev.fin = Math.max(prev.fin, cur.fin);
        prev.dist = Math.min(prev.dist, cur.dist);
      } else {
        fusionados.push({ ...cur });
      }
    }

    fusionados.forEach((tr, idx) => {
      resultado.push({
        muebleId: fusionados.length > 1 ? `${m.id}-${idx}` : m.id,
        nombre: m.nombre,
        categoria: m.categoria,
        inicioCm: redondearCm(tr.inicio),
        anchoCm: redondearCm(tr.fin - tr.inicio),
        alturaSueloCm: m.elevacionSueloCm,
        altoCm: m.altoCm,
        distanciaParedCm: tr.dist,
        colorHex: m.colorHex,
      });
    });
  }

  return resultado;
}
