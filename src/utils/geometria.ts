import {
  CampoMedidaHabitacion,
  DireccionPared,
  ElementoArquitectonico,
  FormaHabitacion,
  Habitacion,
  IdPared,
  obtenerParedSegura,
} from '../types/casa';

export interface Punto2D {
  x: number;
  y: number;
}

export interface SegmentoPared {
  id: IdPared;
  etiqueta: string;
  orientacionBase: DireccionPared;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  longitudCm: number;
  /** Vector unitario desde el extremo izquierdo (posicionCm=0) al derecho mirando desde el interior */
  ux: number;
  uy: number;
  /** Vector normal unitario apuntando hacia el INTERIOR de la habitación */
  nx: number;
  ny: number;
}

export interface GeometriaHabitacion {
  forma: FormaHabitacion;
  vertices: Punto2D[];
  segmentosPared: SegmentoPared[];
  areaSueloCm2: number;
  centroEtiqueta: Punto2D;
}

export interface SegmentoLineal {
  inicioCm: number;
  finCm: number;
}

export interface GeometriaPared {
  longitudTotalCm: number;
  solidos: SegmentoLineal[];
  abiertos: SegmentoLineal[];
  longitudSolidaCm: number;
}

export interface TramoTechoPared {
  inicioCm: number;
  finCm: number;
  alturaCm: number;
  zonaNombre?: string;
}

const TOLERANCIA_CM = 5;

export function redondearCm(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  const r = Math.round(valor * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

function orientacionDesdeTangente(ux: number, uy: number): DireccionPared {
  if (ux > 0.5) return 'norte';
  if (uy > 0.5) return 'este';
  if (ux < -0.5) return 'sur';
  return 'oeste';
}

function crearSegmento(
  id: IdPared,
  etiqueta: string,
  p1: Punto2D,
  p2: Punto2D,
): SegmentoPared {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const longitudCm = Math.hypot(dx, dy);
  const ux = longitudCm > 0 ? dx / longitudCm : 1;
  const uy = longitudCm > 0 ? dy / longitudCm : 0;
  // En coordenadas SVG (+X derecha, +Y abajo), para un polígono en sentido horario la normal interior es (-uy, ux)
  const nx = -uy;
  const ny = ux;
  return {
    id,
    etiqueta,
    orientacionBase: orientacionDesdeTangente(ux, uy),
    x1: p1.x,
    y1: p1.y,
    x2: p2.x,
    y2: p2.y,
    longitudCm: redondearCm(longitudCm),
    ux,
    uy,
    nx,
    ny,
  };
}

/**
 * Función geométrica centralizada: devuelve el polígono cerrado (4 o 6 vértices en sentido horario),
 * las 4 o 6 paredes perimetrales ordenadas con su convención única (posicionCm=0 en extremo izquierdo
 * mirando desde el interior), el área real de suelo y el centro visual interior para etiquetas.
 */
export function getGeometriaHabitacion(hab: Habitacion): GeometriaHabitacion {
  const x0 = hab.x;
  const y0 = hab.y;
  const W = Math.max(10, hab.anchoCm);
  const H = Math.max(10, hab.largoCm);
  const x1 = x0 + W;
  const y1 = y0 + H;

  const esL = hab.forma === 'L' && Boolean(hab.recorte);

  if (!esL || !hab.recorte) {
    const v0 = { x: x0, y: y0 };
    const v1 = { x: x1, y: y0 };
    const v2 = { x: x1, y: y1 };
    const v3 = { x: x0, y: y1 };
    return {
      forma: 'rectangular',
      vertices: [v0, v1, v2, v3],
      segmentosPared: [
        crearSegmento('norte', 'Norte', v0, v1),
        crearSegmento('este', 'Este', v1, v2),
        crearSegmento('sur', 'Sur', v2, v3),
        crearSegmento('oeste', 'Oeste', v3, v0),
      ],
      areaSueloCm2: W * H,
      centroEtiqueta: { x: x0 + W / 2, y: y0 + H / 2 },
    };
  }

  const rw = Math.max(10, Math.min(W - 10, hab.recorte.anchoCm));
  const rl = Math.max(10, Math.min(H - 10, hab.recorte.largoCm));
  const esq = hab.recorte.esquina;
  const areaSueloCm2 = W * H - rw * rl;

  let vertices: Punto2D[];
  let segmentosPared: SegmentoPared[];
  let brazoH: { x: number; y: number; w: number; h: number };
  let brazoV: { x: number; y: number; w: number; h: number };

  if (esq === 'NO') {
    const v0 = { x: x0 + rw, y: y0 };
    const v1 = { x: x1, y: y0 };
    const v2 = { x: x1, y: y1 };
    const v3 = { x: x0, y: y1 };
    const v4 = { x: x0, y: y0 + rl };
    const v5 = { x: x0 + rw, y: y0 + rl };
    vertices = [v0, v1, v2, v3, v4, v5];
    segmentosPared = [
      crearSegmento('norte', 'Norte', v0, v1),
      crearSegmento('este', 'Este', v1, v2),
      crearSegmento('sur', 'Sur', v2, v3),
      crearSegmento('oeste', 'Oeste', v3, v4),
      crearSegmento('recorte_h', 'Recorte horizontal', v4, v5),
      crearSegmento('recorte_v', 'Recorte vertical', v5, v0),
    ];
    brazoH = { x: x0, y: y0 + rl, w: W, h: H - rl };
    brazoV = { x: x0 + rw, y: y0, w: W - rw, h: H };
  } else if (esq === 'NE') {
    const v0 = { x: x0, y: y0 };
    const v1 = { x: x1 - rw, y: y0 };
    const v2 = { x: x1 - rw, y: y0 + rl };
    const v3 = { x: x1, y: y0 + rl };
    const v4 = { x: x1, y: y1 };
    const v5 = { x: x0, y: y1 };
    vertices = [v0, v1, v2, v3, v4, v5];
    segmentosPared = [
      crearSegmento('norte', 'Norte', v0, v1),
      crearSegmento('recorte_v', 'Recorte vertical', v1, v2),
      crearSegmento('recorte_h', 'Recorte horizontal', v2, v3),
      crearSegmento('este', 'Este', v3, v4),
      crearSegmento('sur', 'Sur', v4, v5),
      crearSegmento('oeste', 'Oeste', v5, v0),
    ];
    brazoH = { x: x0, y: y0 + rl, w: W, h: H - rl };
    brazoV = { x: x0, y: y0, w: W - rw, h: H };
  } else if (esq === 'SE') {
    const v0 = { x: x0, y: y0 };
    const v1 = { x: x1, y: y0 };
    const v2 = { x: x1, y: y1 - rl };
    const v3 = { x: x1 - rw, y: y1 - rl };
    const v4 = { x: x1 - rw, y: y1 };
    const v5 = { x: x0, y: y1 };
    vertices = [v0, v1, v2, v3, v4, v5];
    segmentosPared = [
      crearSegmento('norte', 'Norte', v0, v1),
      crearSegmento('este', 'Este', v1, v2),
      crearSegmento('recorte_h', 'Recorte horizontal', v2, v3),
      crearSegmento('recorte_v', 'Recorte vertical', v3, v4),
      crearSegmento('sur', 'Sur', v4, v5),
      crearSegmento('oeste', 'Oeste', v5, v0),
    ];
    brazoH = { x: x0, y: y0, w: W, h: H - rl };
    brazoV = { x: x0, y: y0, w: W - rw, h: H };
  } else {
    // 'SO'
    const v0 = { x: x0, y: y0 };
    const v1 = { x: x1, y: y0 };
    const v2 = { x: x1, y: y1 };
    const v3 = { x: x0 + rw, y: y1 };
    const v4 = { x: x0 + rw, y: y1 - rl };
    const v5 = { x: x0, y: y1 - rl };
    vertices = [v0, v1, v2, v3, v4, v5];
    segmentosPared = [
      crearSegmento('norte', 'Norte', v0, v1),
      crearSegmento('este', 'Este', v1, v2),
      crearSegmento('sur', 'Sur', v2, v3),
      crearSegmento('recorte_v', 'Recorte vertical', v3, v4),
      crearSegmento('recorte_h', 'Recorte horizontal', v4, v5),
      crearSegmento('oeste', 'Oeste', v5, v0),
    ];
    brazoH = { x: x0, y: y0, w: W, h: H - rl };
    brazoV = { x: x0 + rw, y: y0, w: W - rw, h: H };
  }

  // Elegir el centro del brazo de mayor área para garantizar que la etiqueta siempre queda bien centrada dentro de la L
  const brazoPrincipal = brazoH.w * brazoH.h >= brazoV.w * brazoV.h ? brazoH : brazoV;
  const centroEtiqueta = {
    x: brazoPrincipal.x + brazoPrincipal.w / 2,
    y: brazoPrincipal.y + brazoPrincipal.h / 2,
  };

  return {
    forma: 'L',
    vertices,
    segmentosPared,
    areaSueloCm2,
    centroEtiqueta,
  };
}

/** Test punto-en-polígono (ray casting) para detectar clics exactos sobre habitaciones rectangulares o en L. */
export function puntoEnPoligono(px: number, py: number, vertices: Punto2D[]): boolean {
  let dentro = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;
    const intersecta =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersecta) dentro = !dentro;
  }
  return dentro;
}

export function obtenerSegmentoParedPorId(hab: Habitacion, idPared: IdPared): SegmentoPared {
  const geom = getGeometriaHabitacion(hab);
  return geom.segmentosPared.find((s) => s.id === idPared) ?? geom.segmentosPared[0];
}

export function longitudParedCm(hab: Habitacion, idPared: IdPared): number {
  return obtenerSegmentoParedPorId(hab, idPared).longitudCm;
}

/**
 * Mapea cada segmento perimetral de una habitación (4 en rectangular, 6 en forma de L)
 * al campo editable exacto del Panel Editor que controla su longitud.
 */
export function obtenerCampoMedidaParaSegmento(
  hab: Habitacion,
  idPared: IdPared,
): CampoMedidaHabitacion {
  if (hab.forma !== 'L' || !hab.recorte) {
    return idPared === 'norte' || idPared === 'sur' ? 'anchoCm' : 'largoCm';
  }

  if (idPared === 'recorte_h') return 'recorteAnchoCm';
  if (idPared === 'recorte_v') return 'recorteLargoCm';

  const esq = hab.recorte.esquina;
  if (idPared === 'norte') {
    return esq === 'NO' || esq === 'NE' ? 'tramoRestanteH' : 'anchoCm';
  }
  if (idPared === 'sur') {
    return esq === 'SO' || esq === 'SE' ? 'tramoRestanteH' : 'anchoCm';
  }
  if (idPared === 'este') {
    return esq === 'NE' || esq === 'SE' ? 'tramoRestanteV' : 'largoCm';
  }
  // 'oeste'
  return esq === 'NO' || esq === 'SO' ? 'tramoRestanteV' : 'largoCm';
}

export function puntoEnSegmento(seg: SegmentoPared, posCm: number): Punto2D {
  return {
    x: seg.x1 + seg.ux * posCm,
    y: seg.y1 + seg.uy * posCm,
  };
}

export function obtenerGeometriaHuecoEnSegmento(
  hab: Habitacion,
  idPared: IdPared,
  pos: number,
  w: number,
) {
  const seg = obtenerSegmentoParedPorId(hab, idPared);
  return {
    seg,
    x1: seg.x1 + seg.ux * pos,
    y1: seg.y1 + seg.uy * pos,
    x2: seg.x1 + seg.ux * (pos + w),
    y2: seg.y1 + seg.uy * (pos + w),
    nx: seg.nx,
    ny: seg.ny,
  };
}

/**
 * Devuelve los tramos sólidos y abiertos de un segmento de pared expresados en coordenadas
 * interiores [0..longitudCm] (0 = extremo izquierdo mirando desde dentro).
 */
export function obtenerSegmentosParedInterior(
  hab: Habitacion,
  idPared: IdPared,
  habitacionesPlanta: Habitacion[],
): GeometriaPared {
  const seg = obtenerSegmentoParedPorId(hab, idPared);
  const L = Math.max(0, seg.longitudCm);
  const pared = obtenerParedSegura(hab, seg.id);

  if (pared.tipo === 'abierta' || L === 0) {
    return {
      longitudTotalCm: L,
      solidos: [],
      abiertos: L > 0 ? [{ inicioCm: 0, finCm: L }] : [],
      longitudSolidaCm: 0,
    };
  }

  if (pared.tipo === 'tabique') {
    return {
      longitudTotalCm: L,
      solidos: [{ inicioCm: 0, finCm: L }],
      abiertos: [],
      longitudSolidaCm: L,
    };
  }

  const openLen = Math.min(L, Math.max(0, pared.tramoAbiertoCm ?? 0));
  if (openLen <= 0) {
    return {
      longitudTotalCm: L,
      solidos: [{ inicioCm: 0, finCm: L }],
      abiertos: [],
      longitudSolidaCm: L,
    };
  }
  if (openLen >= L) {
    return {
      longitudTotalCm: L,
      solidos: [],
      abiertos: [{ inicioCm: 0, finCm: L }],
      longitudSolidaCm: 0,
    };
  }

  let abiertoInicio = L - openLen;
  let abiertoFin = L;
  let mejorSolape: { inicio: number; fin: number; prioridad: number } | null = null;

  for (const otra of habitacionesPlanta) {
    if (otra.id === hab.id) continue;
    const otraGeom = getGeometriaHabitacion(otra);
    for (const segOtra of otraGeom.segmentosPared) {
      // Mismos ejes y normales opuestas
      const dotNormal = seg.nx * segOtra.nx + seg.ny * segOtra.ny;
      if (dotNormal > -0.9) continue;
      // Distancia perpendicular entre rectas
      const distPerp = Math.abs((segOtra.x1 - seg.x1) * seg.nx + (segOtra.y1 - seg.y1) * seg.ny);
      if (distPerp > TOLERANCIA_CM) continue;

      const tA = (segOtra.x1 - seg.x1) * seg.ux + (segOtra.y1 - seg.y1) * seg.uy;
      const tB = (segOtra.x2 - seg.x1) * seg.ux + (segOtra.y2 - seg.y1) * seg.uy;
      const sIni = Math.max(0, Math.min(tA, tB));
      const sFin = Math.min(L, Math.max(tA, tB));
      if (sFin - sIni <= 1) continue;

      const esAbierta = obtenerParedSegura(otra, segOtra.id).tipo === 'abierta';
      const mismoGrupo =
        Boolean(hab.grupoHabitacion) && hab.grupoHabitacion === otra.grupoHabitacion;
      const prioridad = (esAbierta ? 2 : 0) + (mismoGrupo ? 1 : 0);
      if (prioridad > 0 && (!mejorSolape || prioridad > mejorSolape.prioridad)) {
        mejorSolape = { inicio: sIni, fin: sFin, prioridad };
      }
    }
  }

  if (mejorSolape) {
    if (mejorSolape.inicio <= TOLERANCIA_CM) {
      abiertoInicio = 0;
      abiertoFin = openLen;
    } else if (Math.abs(L - mejorSolape.fin) <= TOLERANCIA_CM) {
      abiertoInicio = L - openLen;
      abiertoFin = L;
    } else {
      abiertoInicio = Math.max(0, Math.min(L - openLen, mejorSolape.inicio));
      abiertoFin = abiertoInicio + openLen;
    }
  }

  const solidos: SegmentoLineal[] = [];
  if (abiertoInicio > 0.5) {
    solidos.push({ inicioCm: 0, finCm: redondearCm(abiertoInicio) });
  }
  if (L - abiertoFin > 0.5) {
    solidos.push({ inicioCm: redondearCm(abiertoFin), finCm: L });
  }

  return {
    longitudTotalCm: L,
    solidos,
    abiertos: [{ inicioCm: redondearCm(abiertoInicio), finCm: redondearCm(abiertoFin) }],
    longitudSolidaCm: redondearCm(L - openLen),
  };
}

/**
 * Calcula el perfil superior real de cualquiera de las 4 o 6 paredes teniendo en cuenta
 * las zonasTecho que toquen ese segmento, expresado desde la izquierda interior [0..longitudCm].
 */
export function obtenerPerfilTechoParedInterior(
  hab: Habitacion,
  idPared: IdPared,
): TramoTechoPared[] {
  const seg = obtenerSegmentoParedPorId(hab, idPared);
  const L = Math.max(0, seg.longitudCm);
  if (L === 0) return [];

  interface ProyeccionZona {
    inicio: number;
    fin: number;
    alturaCm: number;
    nombre: string;
  }

  const zonasEnPared: ProyeccionZona[] = [];
  const tol = 2;
  const esHorizontal = Math.abs(seg.uy) < 0.01;

  for (const z of hab.zonasTecho) {
    const zx0 = hab.x + z.x;
    const zx1 = hab.x + z.x + z.anchoCm;
    const zy0 = hab.y + z.y;
    const zy1 = hab.y + z.y + z.largoCm;

    let toca = false;
    let tA = 0;
    let tB = 0;

    if (esHorizontal) {
      const segY = seg.y1;
      // Si la normal apunta hacia +Y (interior abajo), el borde norte de la zona (zy0) toca segY
      // Si la normal apunta hacia -Y (interior arriba), el borde sur de la zona (zy1) toca segY
      if (seg.ny > 0 && Math.abs(zy0 - segY) <= tol && zy1 > segY) {
        toca = true;
      } else if (seg.ny < 0 && Math.abs(zy1 - segY) <= tol && zy0 < segY) {
        toca = true;
      }
      if (toca) {
        tA = (zx0 - seg.x1) * seg.ux;
        tB = (zx1 - seg.x1) * seg.ux;
      }
    } else {
      const segX = seg.x1;
      if (seg.nx > 0 && Math.abs(zx0 - segX) <= tol && zx1 > segX) {
        toca = true;
      } else if (seg.nx < 0 && Math.abs(zx1 - segX) <= tol && zx0 < segX) {
        toca = true;
      }
      if (toca) {
        tA = (zy0 - seg.y1) * seg.uy;
        tB = (zy1 - seg.y1) * seg.uy;
      }
    }

    if (toca) {
      const inicio = Math.max(0, Math.min(tA, tB));
      const fin = Math.min(L, Math.max(tA, tB));
      if (fin - inicio > 0.5) {
        zonasEnPared.push({ inicio, fin, alturaCm: z.alturaCm, nombre: z.nombre });
      }
    }
  }

  if (zonasEnPared.length === 0) {
    return [{ inicioCm: 0, finCm: L, alturaCm: hab.alturaTechoCm }];
  }

  const puntosSet = new Set<number>([0, L]);
  for (const z of zonasEnPared) {
    puntosSet.add(z.inicio);
    puntosSet.add(z.fin);
  }
  const puntos = Array.from(puntosSet).sort((a, b) => a - b);

  const tramosRaw: TramoTechoPared[] = [];
  for (let i = 0; i < puntos.length - 1; i++) {
    const a = puntos[i];
    const b = puntos[i + 1];
    if (b - a <= 0.1) continue;
    const mid = (a + b) / 2;
    let altura = hab.alturaTechoCm;
    let zonaNombre: string | undefined;

    for (const z of zonasEnPared) {
      if (mid >= z.inicio && mid <= z.fin) {
        if (zonaNombre === undefined || z.alturaCm < altura) {
          altura = z.alturaCm;
          zonaNombre = z.nombre;
        }
      }
    }

    const prev = tramosRaw[tramosRaw.length - 1];
    if (prev && prev.alturaCm === altura && prev.zonaNombre === zonaNombre) {
      prev.finCm = b;
    } else {
      tramosRaw.push({ inicioCm: a, finCm: b, alturaCm: altura, zonaNombre });
    }
  }

  return tramosRaw;
}

/**
 * Área bruta de una pared en cm², excluyendo pasos abiertos/parciales y respetando alturas
 * de zonasTecho que toquen ese segmento.
 */
export function calcularAreaBrutaParedCm2(
  hab: Habitacion,
  idPared: IdPared,
  habitacionesPlanta: Habitacion[],
): number {
  const geom = obtenerSegmentosParedInterior(hab, idPared, habitacionesPlanta);
  if (geom.solidos.length === 0) return 0;

  const perfil = obtenerPerfilTechoParedInterior(hab, idPared);
  let areaCm2 = 0;

  for (const sol of geom.solidos) {
    for (const tramo of perfil) {
      const i = Math.max(sol.inicioCm, tramo.inicioCm);
      const f = Math.min(sol.finCm, tramo.finCm);
      if (f > i) {
        areaCm2 += (f - i) * tramo.alturaCm;
      }
    }
  }

  return areaCm2;
}

export function pantallaASvgCm(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): Punto2D | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const res = pt.matrixTransform(ctm.inverse());
  if (!Number.isFinite(res.x) || !Number.isFinite(res.y)) return null;
  return { x: res.x, y: res.y };
}

export function svgCmAPantallaContenedor(
  svg: SVGSVGElement,
  container: HTMLElement,
  svgX: number,
  svgY: number,
): { left: number; top: number } | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = svgX;
  pt.y = svgY;
  const screenPt = pt.matrixTransform(ctm);
  const rect = container.getBoundingClientRect();
  if (!Number.isFinite(screenPt.x) || !Number.isFinite(screenPt.y)) return null;
  return {
    left: screenPt.x - rect.left,
    top: screenPt.y - rect.top,
  };
}

export function centroHuecoEnPlantaSvg(
  hab: Habitacion,
  idPared: IdPared,
  posicionCm: number,
  anchoElementoCm: number,
): Punto2D {
  const seg = obtenerSegmentoParedPorId(hab, idPared);
  return puntoEnSegmento(seg, posicionCm + anchoElementoCm / 2);
}

export type ResultadoProyeccionPared =
  | {
      bloqueadaPorAbierta: true;
      paredIntentada: IdPared;
    }
  | {
      bloqueadaPorAbierta: false;
      pared: IdPared;
      posicionCm: number;
      distanciaDerechaCm: number;
      centroSvg: Punto2D;
    };

/**
 * Proyecta un punto SVG (en cm) con imán sobre las 4 o 6 paredes perimetrales de una habitación.
 * Respeta la convención interior desde la izquierda, acota entre 0 y (longitudPared - anchoElemento),
 * redondea a 1 cm entero y bloquea paredes de tipo "abierta".
 */
export function proyectarHuecoEnParedes(
  hab: Habitacion,
  svgX: number,
  svgY: number,
  anchoElementoCm: number,
  paredActual: IdPared,
): ResultadoProyeccionPared {
  const { segmentosPared } = getGeometriaHabitacion(hab);

  let mejorSeg = obtenerSegmentoParedPorId(hab, paredActual);
  let menorDist = Infinity;
  let distActual = Infinity;

  const distanciaASeg = (seg: SegmentoPared) => {
    const t = (svgX - seg.x1) * seg.ux + (svgY - seg.y1) * seg.uy;
    const tClamp = Math.max(0, Math.min(seg.longitudCm, t));
    const px = seg.x1 + seg.ux * tClamp;
    const py = seg.y1 + seg.uy * tClamp;
    return Math.hypot(svgX - px, svgY - py);
  };

  for (const seg of segmentosPared) {
    const d = distanciaASeg(seg);
    if (seg.id === paredActual) distActual = d;
    if (d < menorDist) {
      menorDist = d;
      mejorSeg = seg;
    }
  }

  // Histéresis suave en esquinas (8 cm) para evitar parpadeos al rozar vértices
  if (mejorSeg.id !== paredActual && distActual - menorDist <= 8) {
    mejorSeg = obtenerSegmentoParedPorId(hab, paredActual);
  }

  if (obtenerParedSegura(hab, mejorSeg.id).tipo === 'abierta') {
    return {
      bloqueadaPorAbierta: true,
      paredIntentada: mejorSeg.id,
    };
  }

  const centroDesdeIzq = (svgX - mejorSeg.x1) * mejorSeg.ux + (svgY - mejorSeg.y1) * mejorSeg.uy;
  const wallLen = mejorSeg.longitudCm;
  const maxPos = Math.max(0, wallLen - anchoElementoCm);
  const posicionCm = Math.max(
    0,
    Math.min(Math.round(maxPos), Math.round(centroDesdeIzq - anchoElementoCm / 2)),
  );
  const distanciaDerechaCm = Math.max(0, Math.round(wallLen - posicionCm - anchoElementoCm));

  return {
    bloqueadaPorAbierta: false,
    pared: mejorSeg.id,
    posicionCm,
    distanciaDerechaCm,
    centroSvg: puntoEnSegmento(mejorSeg, posicionCm + anchoElementoCm / 2),
  };
}

export type EsquinaResize = 'NO' | 'NE' | 'SO' | 'SE';

export interface RectAlzado {
  posicionCm: number;
  alturaSueloCm: number;
  anchoCm: number;
  altoCm: number;
}

export function redimensionarRectEnAlzado(
  rect: RectAlzado,
  esquina: EsquinaResize,
  cursorX: number,
  cursorY: number,
  maxH: number,
  wallLen: number,
  alturaTechoCm: number,
  minW: number,
  minH: number,
  fijarSuelo = false,
): RectAlzado {
  const maxWall = Math.max(minW, Math.round(wallLen));
  const maxTecho = Math.max(minH, Math.round(alturaTechoCm));

  let posicionCm = Math.round(rect.posicionCm);
  let anchoCm = Math.round(rect.anchoCm);

  if (esquina === 'NE' || esquina === 'SE') {
    const xIzq = Math.max(0, Math.min(maxWall - minW, Math.round(rect.posicionCm)));
    const xDer = Math.max(xIzq + minW, Math.min(maxWall, Math.round(cursorX)));
    posicionCm = xIzq;
    anchoCm = Math.max(minW, xDer - xIzq);
  } else {
    const xDer = Math.max(minW, Math.min(maxWall, Math.round(rect.posicionCm + rect.anchoCm)));
    const xIzq = Math.max(0, Math.min(xDer - minW, Math.round(cursorX)));
    posicionCm = xIzq;
    anchoCm = Math.max(minW, xDer - xIzq);
  }

  const cursorAlt = Math.round(maxH - cursorY);
  let alturaSueloCm = Math.round(rect.alturaSueloCm);
  let altoCm = Math.round(rect.altoCm);

  if (fijarSuelo) {
    alturaSueloCm = 0;
    altoCm = Math.max(minH, Math.min(maxTecho, cursorAlt));
  } else if (esquina === 'NO' || esquina === 'NE') {
    const yBase = Math.max(0, Math.min(maxTecho - minH, Math.round(rect.alturaSueloCm)));
    const ySup = Math.max(yBase + minH, Math.min(maxTecho, cursorAlt));
    alturaSueloCm = yBase;
    altoCm = Math.max(minH, ySup - yBase);
  } else {
    const ySup = Math.max(
      minH,
      Math.min(maxTecho, Math.round(rect.alturaSueloCm + rect.altoCm)),
    );
    const yBase = Math.max(0, Math.min(ySup - minH, cursorAlt));
    alturaSueloCm = yBase;
    altoCm = Math.max(minH, ySup - yBase);
  }

  return { posicionCm, alturaSueloCm, anchoCm, altoCm };
}

/**
 * Redimensiona el ancho de una puerta o ventana desde uno de sus dos extremos sobre cualquiera
 * de las 4 o 6 paredes en Planta 2D, manteniendo fijo el extremo opuesto.
 */
export function redimensionarHuecoEnPlanta2D(
  hab: Habitacion,
  idPared: IdPared,
  posicionCm: number,
  anchoCm: number,
  extremo: 'izquierda' | 'derecha',
  svgX: number,
  svgY: number,
  minW: number,
): { posicionCm: number; anchoCm: number; distanciaDerechaCm: number } {
  const seg = obtenerSegmentoParedPorId(hab, idPared);
  const wallLen = Math.max(minW, Math.round(seg.longitudCm));
  const t = (svgX - seg.x1) * seg.ux + (svgY - seg.y1) * seg.uy;

  let nuevaPos = Math.round(posicionCm);
  let nuevoAncho = Math.round(anchoCm);

  if (extremo === 'derecha') {
    const izqFijo = Math.max(0, Math.min(wallLen - minW, Math.round(posicionCm)));
    const derNuevo = Math.max(izqFijo + minW, Math.min(wallLen, Math.round(t)));
    nuevaPos = izqFijo;
    nuevoAncho = Math.max(minW, derNuevo - izqFijo);
  } else {
    const derFijo = Math.max(minW, Math.min(wallLen, Math.round(posicionCm + anchoCm)));
    const izqNuevo = Math.max(0, Math.min(derFijo - minW, Math.round(t)));
    nuevaPos = izqNuevo;
    nuevoAncho = Math.max(minW, derFijo - izqNuevo);
  }

  return {
    posicionCm: nuevaPos,
    anchoCm: nuevoAncho,
    distanciaDerechaCm: Math.max(0, wallLen - nuevaPos - nuevoAncho),
  };
}

/**
 * Calcula las coordenadas locales (x, y) en planta de un elemento arquitectónico anclado a cualquier
 * segmento de pared (incluyendo recorte_h y recorte_v en habitaciones en L).
 */
export function calcularCoordsElementoEnSegmento(
  hab: Habitacion,
  idPared: IdPared,
  posicionParedCm: number,
  anchoElCm: number,
  fondoCm: number,
): { x: number; y: number } {
  const seg = obtenerSegmentoParedPorId(hab, idPared);
  const p1 = puntoEnSegmento(seg, posicionParedCm);
  const p2 = puntoEnSegmento(seg, posicionParedCm + anchoElCm);
  const p3 = { x: p2.x + seg.nx * fondoCm, y: p2.y + seg.ny * fondoCm };
  const p4 = { x: p1.x + seg.nx * fondoCm, y: p1.y + seg.ny * fondoCm };

  const minX = Math.min(p1.x, p2.x, p3.x, p4.x);
  const minY = Math.min(p1.y, p2.y, p3.y, p4.y);

  return {
    x: Math.max(0, redondearCm(minX - hab.x)),
    y: Math.max(0, redondearCm(minY - hab.y)),
  };
}

export function elementoEsVerticalEnPlanta(hab: Habitacion, el: ElementoArquitectonico): boolean {
  if (el.anclaje !== 'pared' || !el.pared) return false;
  const seg = obtenerSegmentoParedPorId(hab, el.pared);
  return Math.abs(seg.uy) > 0.5;
}

/**
 * Redimensiona un elemento arquitectónico en Planta 2D desde una de sus 4 esquinas,
 * manteniendo fija la esquina opuesta dentro de [0..anchoCm] x [0..largoCm].
 */
export function redimensionarElementoEnPlanta2D(
  hab: Habitacion,
  el: ElementoArquitectonico,
  esquina: EsquinaResize,
  svgX: number,
  svgY: number,
  minSize = 10,
): Pick<ElementoArquitectonico, 'x' | 'y' | 'anchoCm' | 'fondoCm' | 'posicionParedCm'> {
  const esVerticalPared = elementoEsVerticalEnPlanta(hab, el);
  const wActual = esVerticalPared ? el.fondoCm : el.anchoCm;
  const hActual = esVerticalPared ? el.anchoCm : el.fondoCm;

  const lx = Math.round(svgX - hab.x);
  const ly = Math.round(svgY - hab.y);
  const maxW = Math.max(minSize, Math.round(hab.anchoCm));
  const maxH = Math.max(minSize, Math.round(hab.largoCm));

  let x0 = Math.round(el.x);
  let x1 = Math.round(el.x + wActual);
  let y0 = Math.round(el.y);
  let y1 = Math.round(el.y + hActual);

  if (esquina === 'NE' || esquina === 'SE') {
    x0 = Math.max(0, Math.min(maxW - minSize, x0));
    x1 = Math.max(x0 + minSize, Math.min(maxW, lx));
  } else {
    x1 = Math.max(minSize, Math.min(maxW, x1));
    x0 = Math.max(0, Math.min(x1 - minSize, lx));
  }

  if (esquina === 'SO' || esquina === 'SE') {
    y0 = Math.max(0, Math.min(maxH - minSize, y0));
    y1 = Math.max(y0 + minSize, Math.min(maxH, ly));
  } else {
    y1 = Math.max(minSize, Math.min(maxH, y1));
    y0 = Math.max(0, Math.min(y1 - minSize, ly));
  }

  const nuevoW = Math.max(minSize, x1 - x0);
  const nuevoH = Math.max(minSize, y1 - y0);

  const anchoCm = esVerticalPared ? nuevoH : nuevoW;
  const fondoCm = esVerticalPared ? nuevoW : nuevoH;

  let posicionParedCm = el.posicionParedCm;
  if (el.anclaje === 'pared' && el.pared) {
    const seg = obtenerSegmentoParedPorId(hab, el.pared);
    const gx0 = hab.x + x0;
    const gy0 = hab.y + y0;
    const gx1 = hab.x + x1;
    const gy1 = hab.y + y1;
    const tA = (gx0 - seg.x1) * seg.ux + (gy0 - seg.y1) * seg.uy;
    const tB = (gx1 - seg.x1) * seg.ux + (gy1 - seg.y1) * seg.uy;
    posicionParedCm = Math.max(0, Math.round(Math.min(tA, tB)));
  }

  return { x: x0, y: y0, anchoCm, fondoCm, posicionParedCm };
}
