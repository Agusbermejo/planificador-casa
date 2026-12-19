import { DireccionPared, ElementoArquitectonico, Habitacion } from '../types/casa';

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

export function longitudParedCm(hab: Habitacion, dir: DireccionPared): number {
  return dir === 'norte' || dir === 'sur' ? hab.anchoCm : hab.largoCm;
}

export function direccionOpuesta(dir: DireccionPared): DireccionPared {
  switch (dir) {
    case 'norte':
      return 'sur';
    case 'sur':
      return 'norte';
    case 'este':
      return 'oeste';
    case 'oeste':
      return 'este';
  }
}

/**
 * Resuelve qué tramos de una pared tienen tabique real y cuáles corresponden a un paso abierto.
 * En paredes "parcial", detecta automáticamente en qué extremo se ubica el tramo abierto
 * buscando habitaciones contiguas cuya pared opuesta sea "abierta" (o compartan grupoHabitacion).
 */
export function obtenerSegmentosPared(
  hab: Habitacion,
  dir: DireccionPared,
  habitacionesPlanta: Habitacion[],
): GeometriaPared {
  const L = Math.max(0, longitudParedCm(hab, dir));
  const pared = hab.paredes[dir];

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

  // pared.tipo === 'parcial'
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

  const opuesta = direccionOpuesta(dir);
  let abiertoInicio = L - openLen; // respaldo: extremo derecho/inferior
  let abiertoFin = L;

  // Buscar vecino contiguo en esa arista con pared opuesta abierta o mismo grupoHabitacion
  let mejorSolape: { inicio: number; fin: number; prioridad: number } | null = null;

  for (const otra of habitacionesPlanta) {
    if (otra.id === hab.id) continue;
    let toca = false;
    let solapeInicio = 0;
    let solapeFin = 0;

    if (dir === 'norte' && Math.abs(otra.y + otra.largoCm - hab.y) <= TOLERANCIA_CM) {
      toca = true;
      solapeInicio = Math.max(hab.x, otra.x) - hab.x;
      solapeFin = Math.min(hab.x + hab.anchoCm, otra.x + otra.anchoCm) - hab.x;
    } else if (dir === 'sur' && Math.abs(otra.y - (hab.y + hab.largoCm)) <= TOLERANCIA_CM) {
      toca = true;
      solapeInicio = Math.max(hab.x, otra.x) - hab.x;
      solapeFin = Math.min(hab.x + hab.anchoCm, otra.x + otra.anchoCm) - hab.x;
    } else if (dir === 'este' && Math.abs(otra.x - (hab.x + hab.anchoCm)) <= TOLERANCIA_CM) {
      toca = true;
      solapeInicio = Math.max(hab.y, otra.y) - hab.y;
      solapeFin = Math.min(hab.y + hab.largoCm, otra.y + otra.largoCm) - hab.y;
    } else if (dir === 'oeste' && Math.abs(otra.x + otra.anchoCm - hab.x) <= TOLERANCIA_CM) {
      toca = true;
      solapeInicio = Math.max(hab.y, otra.y) - hab.y;
      solapeFin = Math.min(hab.y + hab.largoCm, otra.y + otra.largoCm) - hab.y;
    }

    if (toca && solapeFin - solapeInicio > 1) {
      const esAbierta = otra.paredes[opuesta].tipo === 'abierta';
      const mismoGrupo =
        Boolean(hab.grupoHabitacion) && hab.grupoHabitacion === otra.grupoHabitacion;
      const prioridad = (esAbierta ? 2 : 0) + (mismoGrupo ? 1 : 0);
      if (prioridad > 0 && (!mejorSolape || prioridad > mejorSolape.prioridad)) {
        mejorSolape = { inicio: solapeInicio, fin: solapeFin, prioridad };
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
    solidos.push({ inicioCm: 0, finCm: abiertoInicio });
  }
  if (L - abiertoFin > 0.5) {
    solidos.push({ inicioCm: abiertoFin, finCm: L });
  }

  return {
    longitudTotalCm: L,
    solidos,
    abiertos: [{ inicioCm: abiertoInicio, finCm: abiertoFin }],
    longitudSolidaCm: L - openLen,
  };
}

/**
 * Calcula el perfil superior real de una pared teniendo en cuenta zonasTecho que la toquen.
 */
export function obtenerPerfilTechoPared(hab: Habitacion, dir: DireccionPared): TramoTechoPared[] {
  const L = Math.max(0, longitudParedCm(hab, dir));
  if (L === 0) return [];

  interface ProyeccionZona {
    inicio: number;
    fin: number;
    alturaCm: number;
    nombre: string;
  }

  const zonasEnPared: ProyeccionZona[] = [];
  const tol = 2;

  for (const z of hab.zonasTecho) {
    let toca = false;
    let inicio = 0;
    let fin = 0;

    if (dir === 'norte' && z.y <= tol && z.y + z.largoCm > 0) {
      toca = true;
      inicio = Math.max(0, z.x);
      fin = Math.min(L, z.x + z.anchoCm);
    } else if (dir === 'sur' && z.y + z.largoCm >= hab.largoCm - tol && z.y < hab.largoCm) {
      toca = true;
      inicio = Math.max(0, z.x);
      fin = Math.min(L, z.x + z.anchoCm);
    } else if (dir === 'oeste' && z.x <= tol && z.x + z.anchoCm > 0) {
      toca = true;
      inicio = Math.max(0, z.y);
      fin = Math.min(L, z.y + z.largoCm);
    } else if (dir === 'este' && z.x + z.anchoCm >= hab.anchoCm - tol && z.x < hab.anchoCm) {
      toca = true;
      inicio = Math.max(0, z.y);
      fin = Math.min(L, z.y + z.largoCm);
    }

    if (toca && fin - inicio > 0.5) {
      zonasEnPared.push({ inicio, fin, alturaCm: z.alturaCm, nombre: z.nombre });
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
        // Si hay varias zonas superpuestas, prevalece la más baja o la zona definida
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

export function redondearCm(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  const r = Math.round(valor * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

/**
 * Indica si una pared invierte su sentido al mirarla de frente desde el interior de la habitación
 * respecto al eje del plano (O→E para norte/sur, N→S para este/oeste):
 * - norte (mirando arriba): izq=Oeste, der=Este -> no invierte
 * - este (mirando derecha): izq=Norte, der=Sur -> no invierte
 * - sur (mirando abajo): izq=Este, der=Oeste -> SÍ invierte
 * - oeste (mirando izquierda): izq=Sur, der=Norte -> SÍ invierte
 */
export function paredInvierteEjeEnInterior(dir: DireccionPared): boolean {
  return dir === 'sur' || dir === 'oeste';
}

/**
 * Devuelve los segmentos sólidos/abiertos de la pared expresados desde el borde izquierdo
 * mirando la pared de frente desde el interior de la habitación (0 = izquierda interior).
 */
export function obtenerSegmentosParedInterior(
  hab: Habitacion,
  dir: DireccionPared,
  habitacionesPlanta: Habitacion[],
): GeometriaPared {
  const geom = obtenerSegmentosPared(hab, dir, habitacionesPlanta);
  if (!paredInvierteEjeEnInterior(dir)) return geom;
  const L = geom.longitudTotalCm;
  const espejar = (segs: SegmentoLineal[]): SegmentoLineal[] =>
    segs
      .map((s) => ({
        inicioCm: redondearCm(L - s.finCm),
        finCm: redondearCm(L - s.inicioCm),
      }))
      .sort((a, b) => a.inicioCm - b.inicioCm);
  return {
    ...geom,
    solidos: espejar(geom.solidos),
    abiertos: espejar(geom.abiertos),
  };
}

/**
 * Devuelve el perfil superior del techo expresado desde el borde izquierdo
 * mirando la pared de frente desde el interior de la habitación (0 = izquierda interior).
 */
export function obtenerPerfilTechoParedInterior(
  hab: Habitacion,
  dir: DireccionPared,
): TramoTechoPared[] {
  const perfil = obtenerPerfilTechoPared(hab, dir);
  if (!paredInvierteEjeEnInterior(dir)) return perfil;
  const L = Math.max(0, longitudParedCm(hab, dir));
  return perfil
    .map((t) => ({
      ...t,
      inicioCm: redondearCm(L - t.finCm),
      finCm: redondearCm(L - t.inicioCm),
    }))
    .sort((a, b) => a.inicioCm - b.inicioCm);
}

/**
 * Área bruta de una pared en cm², excluyendo pasos abiertos/parciales y respetando alturas
 * de zonasTecho que toquen la pared.
 */
export function calcularAreaBrutaParedCm2(
  hab: Habitacion,
  dir: DireccionPared,
  habitacionesPlanta: Habitacion[],
): number {
  const geom = obtenerSegmentosPared(hab, dir, habitacionesPlanta);
  if (geom.solidos.length === 0) return 0;

  const perfil = obtenerPerfilTechoPared(hab, dir);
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
): { x: number; y: number } | null {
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
  pared: DireccionPared,
  posicionCm: number,
  anchoElementoCm: number,
): { x: number; y: number } {
  const medio = posicionCm + anchoElementoCm / 2;
  if (pared === 'norte') return { x: hab.x + medio, y: hab.y };
  if (pared === 'sur') return { x: hab.x + hab.anchoCm - medio, y: hab.y + hab.largoCm };
  if (pared === 'este') return { x: hab.x + hab.anchoCm, y: hab.y + medio };
  return { x: hab.x, y: hab.y + hab.largoCm - medio };
}

export type ResultadoProyeccionPared =
  | {
      bloqueadaPorAbierta: true;
      paredIntentada: DireccionPared;
    }
  | {
      bloqueadaPorAbierta: false;
      pared: DireccionPared;
      posicionCm: number;
      distanciaDerechaCm: number;
      centroSvg: { x: number; y: number };
    };

/**
 * Proyecta un punto SVG (en cm) con imán sobre las 4 paredes de una habitación.
 * Respeta la convención interior desde la izquierda, acota entre 0 y (longitudPared - anchoElemento),
 * redondea a 1 cm entero y bloquea paredes de tipo "abierta".
 */
export function proyectarHuecoEnParedes(
  hab: Habitacion,
  svgX: number,
  svgY: number,
  anchoElementoCm: number,
  paredActual: DireccionPared,
): ResultadoProyeccionPared {
  const lx = svgX - hab.x;
  const ly = svgY - hab.y;
  const W = hab.anchoCm;
  const H = hab.largoCm;

  const dxH = lx < 0 ? -lx : lx > W ? lx - W : 0;
  const dyV = ly < 0 ? -ly : ly > H ? ly - H : 0;

  const distancias: Record<DireccionPared, number> = {
    norte: Math.hypot(dxH, Math.abs(ly)),
    sur: Math.hypot(dxH, Math.abs(ly - H)),
    oeste: Math.hypot(Math.abs(lx), dyV),
    este: Math.hypot(Math.abs(lx - W), dyV),
  };

  let mejorPared: DireccionPared = paredActual;
  let menorDist = distancias[paredActual];

  const orden: DireccionPared[] = ['norte', 'este', 'sur', 'oeste'];
  for (const dir of orden) {
    if (distancias[dir] < menorDist) {
      menorDist = distancias[dir];
      mejorPared = dir;
    }
  }

  // Histéresis suave en esquinas (8 cm) para evitar saltos bruscos si la pared actual sigue muy cerca
  if (mejorPared !== paredActual && distancias[paredActual] - menorDist <= 8) {
    mejorPared = paredActual;
  }

  if (hab.paredes[mejorPared].tipo === 'abierta') {
    return {
      bloqueadaPorAbierta: true,
      paredIntentada: mejorPared,
    };
  }

  let centroDesdeIzq = 0;
  if (mejorPared === 'norte') centroDesdeIzq = lx;
  else if (mejorPared === 'este') centroDesdeIzq = ly;
  else if (mejorPared === 'sur') centroDesdeIzq = W - lx;
  else centroDesdeIzq = H - ly;

  const wallLen = longitudParedCm(hab, mejorPared);
  const maxPos = Math.max(0, wallLen - anchoElementoCm);
  const posicionCm = Math.max(
    0,
    Math.min(Math.round(maxPos), Math.round(centroDesdeIzq - anchoElementoCm / 2)),
  );
  const distanciaDerechaCm = Math.max(0, Math.round(wallLen - posicionCm - anchoElementoCm));

  return {
    bloqueadaPorAbierta: false,
    pared: mejorPared,
    posicionCm,
    distanciaDerechaCm,
    centroSvg: centroHuecoEnPlantaSvg(hab, mejorPared, posicionCm, anchoElementoCm),
  };
}

export type EsquinaResize = 'NO' | 'NE' | 'SO' | 'SE';

export interface RectAlzado {
  posicionCm: number;
  alturaSueloCm: number;
  anchoCm: number;
  altoCm: number;
}

/**
 * Redimensiona un rectángulo en Alzado de Pared 2D manteniendo fija la esquina opuesta.
 * Redondea a 1 cm entero, aplica mínimos sin permitir inversión y acota dentro de
 * [0..wallLen] x [0..alturaTechoCm]. Si `fijarSuelo` es true (puertas), mantiene alturaSueloCm = 0.
 */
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

  // Eje horizontal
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

  // Eje vertical (cursorY crece hacia abajo; suelo está en y = maxH)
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
 * Redimensiona el ancho de una puerta o ventana desde uno de sus dos extremos en Planta 2D,
 * manteniendo fijo el extremo opuesto y respetando la convención interior desde la izquierda.
 */
export function redimensionarHuecoEnPlanta2D(
  hab: Habitacion,
  pared: DireccionPared,
  posicionCm: number,
  anchoCm: number,
  extremo: 'izquierda' | 'derecha',
  svgX: number,
  svgY: number,
  minW: number,
): { posicionCm: number; anchoCm: number; distanciaDerechaCm: number } {
  const wallLen = Math.max(minW, Math.round(longitudParedCm(hab, pared)));
  let t = 0;
  if (pared === 'norte') t = svgX - hab.x;
  else if (pared === 'este') t = svgY - hab.y;
  else if (pared === 'sur') t = hab.anchoCm - (svgX - hab.x);
  else t = hab.largoCm - (svgY - hab.y);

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
  const esVerticalPared = el.anclaje === 'pared' && (el.pared === 'este' || el.pared === 'oeste');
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
    if (el.pared === 'norte') posicionParedCm = x0;
    else if (el.pared === 'sur') posicionParedCm = Math.max(0, Math.round(hab.anchoCm - x1));
    else if (el.pared === 'este') posicionParedCm = y0;
    else posicionParedCm = Math.max(0, Math.round(hab.largoCm - y1));
  }

  return { x: x0, y: y0, anchoCm, fondoCm, posicionParedCm };
}
