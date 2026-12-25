import {
  ElementoArquitectonico,
  Escalera,
  Habitacion,
  OrientacionEscaleraGrados,
} from '../types/casa';
import { GuiaSnap } from './desplazamientoRigido';
import { Punto2D, getGeometriaRealHabitacion, redondearCm } from './geometria';
import { generarId } from './storage';

export const GROSOR_FORJADO_ESCALERA_CM = 25;

export interface RectCm {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PiezaEscalera {
  rectLocalHab: RectCm;
  esDescansillo: boolean;
  /** Índice 0-based en el sentido ascendente (0 = primer peldaño en y=0, N-1 = llegada arriba) */
  indice: number;
  totalRisers: number;
  /** Fracción de la altura total (0..1] a la que llega la cara superior de esta pieza */
  fraccionElevacion: number;
  tramo: 1 | 2 | 'descansillo';
  /** Para modo sube_y_baja: true en el tramo visual de subida, false en el de bajada */
  esMitadSubida: boolean;
  /** Borde frontal (contrahuella) en cm locales reales de la habitación para dibujar líneas en 2D */
  bordeFrontal: [Punto2D, Punto2D];
  /** Eje de avance aproximado (u, v) transformado a coordenadas de habitación */
  centro: Punto2D;
}

export interface PuntoBarandilla3D {
  /** Coordenadas locales reales en cm de la habitación */
  x: number;
  y: number;
  /** Fracción de altura (0..1) respecto al desnivel total */
  fraccionElevacion: number;
}

export interface SegmentoFlecha2D {
  puntos: Punto2D[];
  etiquetaPos: Punto2D;
  texto: string;
}

export interface GeometriaEscalera {
  esc: Escalera;
  alturaDesnivelCm: number;
  numPeldanos: number;
  contrahuellaCm: number;
  huellaCm: number;
  anchoTramoRealCm: number;
  piezas: PiezaEscalera[];
  /** Línea de marcha completa (inicio -> fin en el sentido del recorrido) */
  lineaMarchaCompleta: Punto2D[];
  /** Punto sugerido para etiqueta única SUBE o BAJA */
  puntoEtiquetaUnica: Punto2D;
  /** Datos para modo sube_y_baja */
  marchaSube: SegmentoFlecha2D;
  marchaBaja: SegmentoFlecha2D;
  lineasCorteDiagonal: [[Punto2D, Punto2D], [Punto2D, Punto2D]];
  /** Polilíneas para barandillas en cm locales reales de la habitación */
  barandillaIzq: PuntoBarandilla3D[];
  barandillaDer: PuntoBarandilla3D[];
  /** Contorno exterior completo en cm locales reales (4 vértices recta/U, 6 en L) */
  poligonoHuellaCompleta: Punto2D[];
  /** Contorno de la zona de bajada en modo sube_y_baja (para perforar el suelo solo donde baja) */
  poligonoHuellaBajadaMixta: Punto2D[];
  /** Contorno de la zona de subida en modo sube_y_baja (para techo cuando aplica) */
  poligonoHuellaSubidaMixta: Punto2D[];
}

export interface ResultadoSnapEscalera {
  xCm: number;
  yCm: number;
  snappedX: boolean;
  snappedY: boolean;
  guiaX: GuiaSnap | null;
  guiaY: GuiaSnap | null;
}

function clamp(v: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, v));
}

function calcularAnchoTramoValido(
  forma: Escalera['forma'],
  anchoTramoSolicitado: number,
  W: number,
  L: number,
): number {
  const base = Math.max(35, anchoTramoSolicitado || 90);
  if (forma === 'recta') {
    return redondearCm(Math.min(W, base));
  }
  if (forma === 'L') {
    const maxL = Math.max(35, Math.min(W, L) - 20);
    return redondearCm(Math.min(base, maxL));
  }
  // U
  const maxU = Math.max(35, Math.floor(W / 2));
  return redondearCm(Math.min(base, maxU));
}

/**
 * Crea una escalera paramétrica nueva con sentido por defecto acorde al orden de la planta:
 * planta baja (0) => "sube", planta intermedia (1) => "sube_y_baja", planta alta (>=2) => "baja".
 */
export function crearEscaleraNueva(
  hab: Habitacion,
  ordenPlanta: number,
  idx?: number,
): Escalera {
  const n = (idx ?? (hab.escaleras?.length ?? 0)) + 1;
  const modoSentido: Escalera['modoSentido'] =
    ordenPlanta <= 0 ? 'sube' : ordenPlanta >= 2 ? 'baja' : 'sube_y_baja';

  const anchoCm = redondearCm(Math.max(60, Math.min(hab.anchoCm, 200)));
  const largoCm = redondearCm(Math.max(80, Math.min(hab.largoCm, 280)));
  const esHabEscalera = hab.tipo === 'escalera';
  const forma: Escalera['forma'] = esHabEscalera && anchoCm >= 170 ? 'U' : 'recta';
  const anchoTramoCm = calcularAnchoTramoValido(forma, 90, anchoCm, largoCm);

  return {
    id: generarId('esc'),
    nombre: n === 1 ? 'Escalera' : `Escalera ${n}`,
    forma,
    giro: 'derecha',
    modoSentido,
    orientacionGrados: 0,
    invertirSentido: false,
    xCm: redondearCm(Math.max(0, (hab.anchoCm - anchoCm) / 2)),
    yCm: redondearCm(Math.max(0, (hab.largoCm - largoCm) / 2)),
    anchoCm,
    largoCm,
    anchoTramoCm,
    numPeldanos: 16,
    barandilla: 'ambas',
    colorPeldanosHex: '#C8A98A',
    colorBarandillaHex: '#334155',
  };
}

/**
 * Calcula los cambios necesarios para encajar una escalera exactamente al perímetro
 * completo (0, 0, anchoCm, largoCm) de la habitación.
 */
export function ajustarEscaleraAHabitacion(
  esc: Escalera,
  hab: Habitacion,
): Partial<Escalera> {
  const anchoCm = redondearCm(Math.max(40, hab.anchoCm));
  const largoCm = redondearCm(Math.max(40, hab.largoCm));
  const horiz = esc.orientacionGrados === 90 || esc.orientacionGrados === 270;
  const W = horiz ? largoCm : anchoCm;
  const L = horiz ? anchoCm : largoCm;

  let anchoTramoCm = esc.anchoTramoCm;
  if (esc.forma === 'recta') {
    anchoTramoCm = W;
  } else if (esc.forma === 'U') {
    anchoTramoCm = Math.min(esc.anchoTramoCm, Math.max(40, Math.floor((W - 8) / 2)));
  } else {
    // L
    anchoTramoCm = Math.min(
      esc.anchoTramoCm,
      Math.max(40, Math.floor(Math.min(W, L) * 0.52)),
    );
  }

  return {
    xCm: 0,
    yCm: 0,
    anchoCm,
    largoCm,
    anchoTramoCm: redondearCm(Math.max(35, anchoTramoCm)),
  };
}

/**
 * Convierte un elemento arquitectónico antiguo de tipo `"escalera"` en una escalera paramétrica completa.
 */
export function crearEscaleraDesdeElementoAntiguo(
  el: ElementoArquitectonico,
  hab: Habitacion,
  ordenPlanta: number,
): Escalera {
  const modoSentido: Escalera['modoSentido'] =
    ordenPlanta <= 0 ? 'sube' : ordenPlanta >= 2 ? 'baja' : 'sube_y_baja';
  const anchoCm = redondearCm(Math.max(50, el.anchoCm));
  const largoCm = redondearCm(Math.max(50, el.fondoCm));
  const esHorizontal = anchoCm > largoCm;
  const orientacionGrados: OrientacionEscaleraGrados = esHorizontal ? 90 : 0;
  const W = esHorizontal ? largoCm : anchoCm;

  return {
    id: generarId('esc'),
    nombre: el.nombre || 'Escalera',
    forma: 'recta',
    giro: 'derecha',
    modoSentido,
    orientacionGrados,
    invertirSentido: false,
    xCm: redondearCm(Math.max(0, Math.min(hab.anchoCm - 20, el.x))),
    yCm: redondearCm(Math.max(0, Math.min(hab.largoCm - 20, el.y))),
    anchoCm,
    largoCm,
    anchoTramoCm: redondearCm(Math.max(35, Math.min(W, 110))),
    numPeldanos: 16,
    ...(el.altoCm > 100 ? { alturaDesnivelCm: redondearCm(el.altoCm) } : {}),
    barandilla: 'ambas',
    colorPeldanosHex: '#C8A98A',
    colorBarandillaHex: '#334155',
  };
}

/**
 * Transforma un punto canónico `(u, v)` de la escalera (u = izquierda->derecha mirando hacia adelante,
 * v = inicio->final en el sentido de marcha) a coordenadas locales reales `(lx, ly)` de la habitación.
 * Mantiene quiralidad exacta para las 4 orientaciones (0°, 90°, 180°, 270°).
 */
function canonicaAHab(esc: Escalera, u: number, v: number): Punto2D {
  const { xCm: x0, yCm: y0, anchoCm, largoCm, orientacionGrados } = esc;
  switch (orientacionGrados) {
    case 90:
      // Marcha hacia +X (derecha)
      return { x: x0 + v, y: y0 + u };
    case 180:
      // Marcha hacia +Y (abajo)
      return { x: x0 + anchoCm - u, y: y0 + v };
    case 270:
      // Marcha hacia -X (izquierda)
      return { x: x0 + anchoCm - v, y: y0 + largoCm - u };
    default:
      // 0°: Marcha hacia -Y (arriba)
      return { x: x0 + u, y: y0 + largoCm - v };
  }
}

function rectCanonicaAHab(
  esc: Escalera,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
): RectCm {
  const pA = canonicaAHab(esc, u0, v0);
  const pB = canonicaAHab(esc, u1, v1);
  return {
    x0: Math.min(pA.x, pB.x),
    y0: Math.min(pA.y, pB.y),
    x1: Math.max(pA.x, pB.x),
    y1: Math.max(pA.y, pB.y),
  };
}

function poligonoCanonicaAHab(esc: Escalera, pts: [number, number][]): Punto2D[] {
  return pts.map(([u, v]) => canonicaAHab(esc, u, v));
}

function puntoMedio(a: Punto2D, b: Punto2D): Punto2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function puntoEnPolilinea(pts: Punto2D[], tFrac: number): Punto2D {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return { ...pts[0] };
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    lens.push(d);
    total += d;
  }
  if (total < 1e-4) return { ...pts[0] };
  const target = clamp(tFrac, 0, 1) * total;
  let acc = 0;
  for (let i = 0; i < lens.length; i++) {
    if (acc + lens[i] >= target || i === lens.length - 1) {
      const local = lens[i] > 1e-4 ? (target - acc) / lens[i] : 0;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * local,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * local,
      };
    }
    acc += lens[i];
  }
  return { ...pts[pts.length - 1] };
}

function crearCorteDiagonal(
  a: Punto2D,
  b: Punto2D,
  separacionCm = 5,
): [[Punto2D, Punto2D], [Punto2D, Punto2D]] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  // Normal perpendicular al borde para desplazar ligeramente las dos líneas paralelas de corte
  const nx = -uy;
  const ny = ux;
  const pad = Math.min(8, len * 0.08);
  const p1 = { x: a.x - ux * pad, y: a.y - uy * pad };
  const p2 = { x: b.x + ux * pad, y: b.y + uy * pad };
  const half = separacionCm / 2;
  return [
    [
      { x: p1.x - nx * half, y: p1.y - ny * half },
      { x: p2.x - nx * half, y: p2.y - ny * half },
    ],
    [
      { x: p1.x + nx * half, y: p1.y + ny * half },
      { x: p2.x + nx * half, y: p2.y + ny * half },
    ],
  ];
}

/**
 * Calcula toda la geometría 2D/3D (peldaños, descansillos, líneas de marcha, corte diagonal,
 * barandillas, ergonomía y polígonos de hueco de suelo/techo) en cm reales locales de la habitación.
 */
export function calcularGeometriaEscalera(
  esc: Escalera,
  alturaTechoHabCm: number,
): GeometriaEscalera {
  const horiz = esc.orientacionGrados === 90 || esc.orientacionGrados === 270;
  const W = Math.max(40, horiz ? esc.largoCm : esc.anchoCm);
  const L = Math.max(40, horiz ? esc.anchoCm : esc.largoCm);
  const numPeldanos = clamp(Math.round(esc.numPeldanos || 16), 3, 40);
  const alturaDesnivelCm =
    typeof esc.alturaDesnivelCm === 'number' &&
    Number.isFinite(esc.alturaDesnivelCm) &&
    esc.alturaDesnivelCm > 0
      ? esc.alturaDesnivelCm
      : Math.max(100, (alturaTechoHabCm || 260) + GROSOR_FORJADO_ESCALERA_CM);
  const contrahuellaCm = redondearCm(alturaDesnivelCm / numPeldanos);

  interface PiezaRaw {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    esDescansillo: boolean;
    tramo: 1 | 2 | 'descansillo';
    bordeFrontalCanon: [[number, number], [number, number]];
  }

  const rawPiezas: PiezaRaw[] = [];
  let huellaCm = 28;
  let anchoTramoRealCm = calcularAnchoTramoValido(esc.forma, esc.anchoTramoCm, W, L);
  let lineaMarchaCanon: [number, number][] = [];
  let barIzqCanon: [number, number, number][] = [];
  let barDerCanon: [number, number, number][] = [];
  let huellaCompletaCanon: [number, number][] = [];
  let huellaBajadaCanon: [number, number][] = [];
  let huellaSubidaCanon: [number, number][] = [];
  let corteCanon: [[number, number], [number, number]] = [
    [0, L / 2 - 8],
    [W, L / 2 + 8],
  ];
  let marchaSubeCanon: [number, number][] = [];
  let marchaBajaCanon: [number, number][] = [];

  if (esc.forma === 'recta') {
    const tw = calcularAnchoTramoValido('recta', esc.anchoTramoCm, W, L);
    anchoTramoRealCm = tw;
    const uStart = (W - tw) / 2;
    const uEnd = uStart + tw;
    const step = L / numPeldanos;
    huellaCm = redondearCm(step);

    for (let i = 0; i < numPeldanos; i++) {
      const v0 = i * step;
      const v1 = v0 + step;
      rawPiezas.push({
        u0: uStart,
        v0,
        u1: uEnd,
        v1,
        esDescansillo: false,
        tramo: 1,
        bordeFrontalCanon: [
          [uStart, v1],
          [uEnd, v1],
        ],
      });
    }

    const uMid = (uStart + uEnd) / 2;
    lineaMarchaCanon = [
      [uMid, step * 0.45],
      [uMid, L - step * 0.35],
    ];
    barIzqCanon = [
      [uStart, 0, 0],
      [uStart, L, 1],
    ];
    barDerCanon = [
      [uEnd, 0, 0],
      [uEnd, L, 1],
    ];
    huellaCompletaCanon = [
      [uStart, 0],
      [uEnd, 0],
      [uEnd, L],
      [uStart, L],
    ];
    const vCorte = L * 0.5;
    const diag = Math.min(18, L * 0.14);
    corteCanon = [
      [uStart, Math.max(0, vCorte - diag)],
      [uEnd, Math.min(L, vCorte + diag)],
    ];
    huellaSubidaCanon = [
      [uStart, 0],
      [uEnd, 0],
      [uEnd, vCorte],
      [uStart, vCorte],
    ];
    huellaBajadaCanon = [
      [uStart, vCorte],
      [uEnd, vCorte],
      [uEnd, L],
      [uStart, L],
    ];
    marchaSubeCanon = [
      [uMid, Math.max(4, step * 0.4)],
      [uMid, Math.max(8, vCorte - 8)],
    ];
    marchaBajaCanon = [
      [uMid, Math.min(L - 4, L - step * 0.4)],
      [uMid, Math.min(L - 8, vCorte + 8)],
    ];
  } else if (esc.forma === 'L') {
    const tw = calcularAnchoTramoValido('L', esc.anchoTramoCm, W, L);
    anchoTramoRealCm = tw;
    const len1 = Math.max(20, L - tw);
    const len2 = Math.max(20, W - tw);
    const giroDer = esc.giro === 'derecha';

    // Total de contrahuellas: n1 + 1 (descansillo) + n2 = numPeldanos
    const pasosSinDesc = Math.max(2, numPeldanos - 1);
    const prop1 = len1 / (len1 + len2);
    const n1 = clamp(Math.round(pasosSinDesc * prop1), 1, pasosSinDesc - 1);
    const n2 = Math.max(1, pasosSinDesc - n1);
    const step1 = len1 / n1;
    const step2 = len2 / n2;
    huellaCm = redondearCm((len1 + len2) / (n1 + n2));

    // Si gira a la derecha: Tramo 1 en lado izquierdo (u: 0..tw), Tramo 2 va hacia +u (tw..W)
    // Si gira a la izquierda: Tramo 1 en lado derecho (u: W-tw..W), Tramo 2 va hacia -u (W-tw..0)
    const u1Start = giroDer ? 0 : W - tw;
    const u1End = giroDer ? tw : W;

    for (let i = 0; i < n1; i++) {
      const v0 = i * step1;
      const v1 = v0 + step1;
      rawPiezas.push({
        u0: u1Start,
        v0,
        u1: u1End,
        v1,
        esDescansillo: false,
        tramo: 1,
        bordeFrontalCanon: [
          [u1Start, v1],
          [u1End, v1],
        ],
      });
    }

    // Descansillo en la esquina superior del tramo 1
    rawPiezas.push({
      u0: u1Start,
      v0: len1,
      u1: u1End,
      v1: L,
      esDescansillo: true,
      tramo: 'descansillo',
      bordeFrontalCanon: giroDer
        ? [
            [u1End, len1],
            [u1End, L],
          ]
        : [
            [u1Start, len1],
            [u1Start, L],
          ],
    });

    for (let j = 0; j < n2; j++) {
      if (giroDer) {
        const u0 = tw + j * step2;
        const u1 = u0 + step2;
        rawPiezas.push({
          u0,
          v0: len1,
          u1,
          v1: L,
          esDescansillo: false,
          tramo: 2,
          bordeFrontalCanon: [
            [u1, len1],
            [u1, L],
          ],
        });
      } else {
        const u1 = W - tw - j * step2;
        const u0 = u1 - step2;
        rawPiezas.push({
          u0,
          v0: len1,
          u1,
          v1: L,
          esDescansillo: false,
          tramo: 2,
          bordeFrontalCanon: [
            [u0, len1],
            [u0, L],
          ],
        });
      }
    }

    const uMid1 = (u1Start + u1End) / 2;
    const vMid2 = len1 + tw / 2;
    const fracDesc = (n1 + 1) / (n1 + 1 + n2);
    const uFin2 = giroDer ? W - step2 * 0.35 : step2 * 0.35;

    lineaMarchaCanon = [
      [uMid1, step1 * 0.4],
      [uMid1, vMid2],
      [uFin2, vMid2],
    ];

    if (giroDer) {
      // Lado izquierdo = exterior continuo; lado derecho = interior quebrado
      barIzqCanon = [
        [0, 0, 0],
        [0, L, fracDesc],
        [W, L, 1],
      ];
      barDerCanon = [
        [tw, 0, 0],
        [tw, len1, fracDesc],
        [W, len1, 1],
      ];
      huellaCompletaCanon = [
        [0, 0],
        [tw, 0],
        [tw, len1],
        [W, len1],
        [W, L],
        [0, L],
      ];
      corteCanon = [
        [tw, len1],
        [0, L],
      ];
      huellaSubidaCanon = [
        [0, 0],
        [tw, 0],
        [tw, len1],
        [0, L],
      ];
      huellaBajadaCanon = [
        [0, L],
        [tw, len1],
        [W, len1],
        [W, L],
      ];
      marchaSubeCanon = [
        [uMid1, Math.max(4, step1 * 0.4)],
        [uMid1, Math.max(8, len1 - 4)],
      ];
      marchaBajaCanon = [
        [W - Math.max(4, step2 * 0.4), vMid2],
        [Math.min(W - 8, tw + 6), vMid2],
      ];
    } else {
      // Giro izquierda: lado derecho = exterior continuo; lado izquierdo = interior quebrado
      barDerCanon = [
        [W, 0, 0],
        [W, L, fracDesc],
        [0, L, 1],
      ];
      barIzqCanon = [
        [W - tw, 0, 0],
        [W - tw, len1, fracDesc],
        [0, len1, 1],
      ];
      huellaCompletaCanon = [
        [W - tw, 0],
        [W, 0],
        [W, L],
        [0, L],
        [0, len1],
        [W - tw, len1],
      ];
      corteCanon = [
        [W - tw, len1],
        [W, L],
      ];
      huellaSubidaCanon = [
        [W - tw, 0],
        [W, 0],
        [W, L],
        [W - tw, len1],
      ];
      huellaBajadaCanon = [
        [0, len1],
        [W - tw, len1],
        [W, L],
        [0, L],
      ];
      marchaSubeCanon = [
        [uMid1, Math.max(4, step1 * 0.4)],
        [uMid1, Math.max(8, len1 - 4)],
      ];
      marchaBajaCanon = [
        [Math.max(4, step2 * 0.4), vMid2],
        [Math.max(8, W - tw - 6), vMid2],
      ];
    }
  } else {
    // forma === 'U'
    const tw = calcularAnchoTramoValido('U', esc.anchoTramoCm, W, L);
    anchoTramoRealCm = tw;
    const dDesc = clamp(tw, 35, Math.max(35, L - 35));
    const lenFlight = Math.max(20, L - dDesc);
    const giroDer = esc.giro === 'derecha';

    const pasosSinDesc = Math.max(2, numPeldanos - 1);
    const n1 = Math.floor(pasosSinDesc / 2);
    const n2 = pasosSinDesc - n1;
    const step1 = lenFlight / n1;
    const step2 = lenFlight / n2;
    huellaCm = redondearCm((2 * lenFlight) / (n1 + n2));

    // Giro derecha: Tramo 1 en izquierda (0..tw), vuelve por derecha (W-tw..W)
    // Giro izquierda: Tramo 1 en derecha (W-tw..W), vuelve por izquierda (0..tw)
    const u1Start = giroDer ? 0 : W - tw;
    const u1End = giroDer ? tw : W;
    const u2Start = giroDer ? W - tw : 0;
    const u2End = giroDer ? W : tw;

    for (let i = 0; i < n1; i++) {
      const v0 = i * step1;
      const v1 = v0 + step1;
      rawPiezas.push({
        u0: u1Start,
        v0,
        u1: u1End,
        v1,
        esDescansillo: false,
        tramo: 1,
        bordeFrontalCanon: [
          [u1Start, v1],
          [u1End, v1],
        ],
      });
    }

    // Descansillo completo ocupando el ancho total W
    rawPiezas.push({
      u0: 0,
      v0: lenFlight,
      u1: W,
      v1: L,
      esDescansillo: true,
      tramo: 'descansillo',
      bordeFrontalCanon: [
        [u2Start, lenFlight],
        [u2End, lenFlight],
      ],
    });

    for (let j = 0; j < n2; j++) {
      const v1 = lenFlight - j * step2;
      const v0 = v1 - step2;
      rawPiezas.push({
        u0: u2Start,
        v0,
        u1: u2End,
        v1,
        esDescansillo: false,
        tramo: 2,
        bordeFrontalCanon: [
          [u2Start, v0],
          [u2End, v0],
        ],
      });
    }

    const uMid1 = (u1Start + u1End) / 2;
    const uMid2 = (u2Start + u2End) / 2;
    const vMidDesc = lenFlight + dDesc / 2;
    const fracDesc = (n1 + 1) / (n1 + 1 + n2);

    lineaMarchaCanon = [
      [uMid1, step1 * 0.4],
      [uMid1, vMidDesc],
      [uMid2, vMidDesc],
      [uMid2, step2 * 0.35],
    ];

    if (giroDer) {
      barIzqCanon = [
        [0, 0, 0],
        [0, L, fracDesc],
        [W, L, fracDesc],
        [W, 0, 1],
      ];
      barDerCanon = [
        [tw, 0, 0],
        [tw, lenFlight, fracDesc],
        [W - tw, lenFlight, fracDesc],
        [W - tw, 0, 1],
      ];
    } else {
      barDerCanon = [
        [W, 0, 0],
        [W, L, fracDesc],
        [0, L, fracDesc],
        [0, 0, 1],
      ];
      barIzqCanon = [
        [W - tw, 0, 0],
        [W - tw, lenFlight, fracDesc],
        [tw, lenFlight, fracDesc],
        [tw, 0, 1],
      ];
    }

    huellaCompletaCanon = [
      [0, 0],
      [W, 0],
      [W, L],
      [0, L],
    ];
    const uCorte = W / 2;
    const diag = Math.min(12, dDesc * 0.25);
    corteCanon = [
      [Math.max(0, uCorte - diag), lenFlight],
      [Math.min(W, uCorte + diag), L],
    ];
    if (giroDer) {
      huellaSubidaCanon = [
        [0, 0],
        [uCorte, 0],
        [uCorte, L],
        [0, L],
      ];
      huellaBajadaCanon = [
        [uCorte, 0],
        [W, 0],
        [W, L],
        [uCorte, L],
      ];
    } else {
      huellaSubidaCanon = [
        [uCorte, 0],
        [W, 0],
        [W, L],
        [uCorte, L],
      ];
      huellaBajadaCanon = [
        [0, 0],
        [uCorte, 0],
        [uCorte, L],
        [0, L],
      ];
    }
    marchaSubeCanon = [
      [uMid1, Math.max(4, step1 * 0.4)],
      [uMid1, lenFlight + dDesc * 0.42],
    ];
    marchaBajaCanon = [
      [uMid2, Math.max(4, step2 * 0.4)],
      [uMid2, lenFlight + dDesc * 0.42],
    ];
  }

  // Convertir piezas y aplicar inversión si corresponde
  const totalRisers = rawPiezas.length;
  const ordenadas = esc.invertirSentido ? [...rawPiezas].reverse() : rawPiezas;
  const mitadCorteIdx = Math.ceil(ordenadas.length / 2);

  const piezas: PiezaEscalera[] = ordenadas.map((r, i) => {
    const rectLocalHab = rectCanonicaAHab(esc, r.u0, r.v0, r.u1, r.v1);
    const pF1 = canonicaAHab(esc, r.bordeFrontalCanon[0][0], r.bordeFrontalCanon[0][1]);
    const pF2 = canonicaAHab(esc, r.bordeFrontalCanon[1][0], r.bordeFrontalCanon[1][1]);
    return {
      rectLocalHab,
      esDescansillo: r.esDescansillo,
      indice: i,
      totalRisers,
      fraccionElevacion: (i + 1) / totalRisers,
      tramo: r.tramo,
      esMitadSubida: i < mitadCorteIdx,
      bordeFrontal: [pF1, pF2],
      centro: {
        x: (rectLocalHab.x0 + rectLocalHab.x1) / 2,
        y: (rectLocalHab.y0 + rectLocalHab.y1) / 2,
      },
    };
  });

  // Invertir polilíneas y barandillas si invertirSentido está activo
  const lineaMarchaRaw = esc.invertirSentido
    ? [...lineaMarchaCanon].reverse()
    : lineaMarchaCanon;
  const lineaMarchaCompleta = poligonoCanonicaAHab(esc, lineaMarchaRaw);
  const puntoEtiquetaUnica = puntoEnPolilinea(lineaMarchaCompleta, 0.5);

  let barIzqFinal = barIzqCanon;
  let barDerFinal = barDerCanon;
  if (esc.invertirSentido) {
    // Al invertir el sentido de marcha, se intercambian izquierda <-> derecha y se invierten alturas
    barIzqFinal = [...barDerCanon]
      .reverse()
      .map(([u, v, f]) => [u, v, Math.max(0, Math.min(1, 1 - f))] as [number, number, number]);
    barDerFinal = [...barIzqCanon]
      .reverse()
      .map(([u, v, f]) => [u, v, Math.max(0, Math.min(1, 1 - f))] as [number, number, number]);
  }

  const barandillaIzq: PuntoBarandilla3D[] = barIzqFinal.map(([u, v, f]) => {
    const p = canonicaAHab(esc, u, v);
    return { x: p.x, y: p.y, fraccionElevacion: f };
  });
  const barandillaDer: PuntoBarandilla3D[] = barDerFinal.map(([u, v, f]) => {
    const p = canonicaAHab(esc, u, v);
    return { x: p.x, y: p.y, fraccionElevacion: f };
  });

  const mSubeRaw = esc.invertirSentido ? marchaBajaCanon : marchaSubeCanon;
  const mBajaRaw = esc.invertirSentido ? marchaSubeCanon : marchaBajaCanon;
  const hSubidaRaw = esc.invertirSentido ? huellaBajadaCanon : huellaSubidaCanon;
  const hBajadaRaw = esc.invertirSentido ? huellaSubidaCanon : huellaBajadaCanon;

  const ptsSube = poligonoCanonicaAHab(esc, mSubeRaw);
  const ptsBaja = poligonoCanonicaAHab(esc, mBajaRaw);

  const corteP1 = canonicaAHab(esc, corteCanon[0][0], corteCanon[0][1]);
  const corteP2 = canonicaAHab(esc, corteCanon[1][0], corteCanon[1][1]);

  return {
    esc,
    alturaDesnivelCm: redondearCm(alturaDesnivelCm),
    numPeldanos,
    contrahuellaCm,
    huellaCm,
    anchoTramoRealCm,
    piezas,
    lineaMarchaCompleta,
    puntoEtiquetaUnica,
    marchaSube: {
      puntos: ptsSube,
      etiquetaPos: puntoMedio(ptsSube[0], ptsSube[ptsSube.length - 1]),
      texto: 'SUBE ↑',
    },
    marchaBaja: {
      puntos: ptsBaja,
      etiquetaPos: puntoMedio(ptsBaja[0], ptsBaja[ptsBaja.length - 1]),
      texto: 'BAJA ↓',
    },
    lineasCorteDiagonal: crearCorteDiagonal(corteP1, corteP2, 6),
    barandillaIzq,
    barandillaDer,
    poligonoHuellaCompleta: poligonoCanonicaAHab(esc, huellaCompletaCanon),
    poligonoHuellaBajadaMixta: poligonoCanonicaAHab(esc, hBajadaRaw),
    poligonoHuellaSubidaMixta: poligonoCanonicaAHab(esc, hSubidaRaw),
  };
}

/**
 * Recorta un polígono (en cm locales reales de `hab`) al interior seguro de la caja
 * de la habitación con un margen interior (`insetCm`, por defecto 6 cm para coincidir con
 * el grosor de pared en 3D) evitando triángulos degenerados en Earcut.
 */
export function obtenerPoligonoHuecoEscaleraRecortado(
  hab: Habitacion,
  poligono: Punto2D[],
  insetCm = 6,
): Punto2D[] | null {
  const minX = insetCm;
  const maxX = hab.anchoCm - insetCm;
  const minY = insetCm;
  const maxY = hab.largoCm - insetCm;
  if (maxX - minX < 25 || maxY - minY < 25) return null;

  const recortado = poligono.map((p) => ({
    x: clamp(p.x, minX, maxX),
    y: clamp(p.y, minY, maxY),
  }));

  // Comprobar área mínima con fórmula del cordón (shoelace)
  let area2 = 0;
  for (let i = 0; i < recortado.length; i++) {
    const a = recortado[i];
    const b = recortado[(i + 1) % recortado.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  if (Math.abs(area2) / 2 < 400) return null;

  return recortado;
}

/**
 * Calcula si dos escaleras de plantas contiguas se solapan significativamente en planta XY
 * (> 30 % del área de la menor) para evitar duplicar el vuelo inferior en vista 3D de 3 plantas.
 */
export function escalerasSeSolapanEnPlanta(
  habA: Habitacion,
  escA: Escalera,
  habB: Habitacion,
  escB: Escalera,
): boolean {
  const ax0 = habA.x + escA.xCm;
  const ay0 = habA.y + escA.yCm;
  const ax1 = ax0 + escA.anchoCm;
  const ay1 = ay0 + escA.largoCm;

  const bx0 = habB.x + escB.xCm;
  const by0 = habB.y + escB.yCm;
  const bx1 = bx0 + escB.anchoCm;
  const by1 = by0 + escB.largoCm;

  const ix = Math.max(0, Math.min(ax1, bx1) - Math.max(ax0, bx0));
  const iy = Math.max(0, Math.min(ay1, by1) - Math.max(ay0, by0));
  const areaInt = ix * iy;
  const minArea = Math.min(escA.anchoCm * escA.largoCm, escB.anchoCm * escB.largoCm);
  return minArea > 0 && areaInt / minArea > 0.3;
}

/**
 * Aplica imán suave (<= toleranciaCm, por defecto 8 cm) al arrastrar una escalera en Planta 2D
 * contra las paredes perimetrales reales de la habitación (4 o 6 en L).
 */
export function calcularSnapEscalera2D(
  hab: Habitacion,
  esc: Escalera,
  rawXCm: number,
  rawYCm: number,
  toleranciaCm = 8,
): ResultadoSnapEscalera {
  const geom = getGeometriaRealHabitacion(hab);
  const w = Math.max(20, esc.anchoCm);
  const h = Math.max(20, esc.largoCm);

  const paredesX: number[] = [];
  const paredesY: number[] = [];
  for (const seg of geom.segmentosPared) {
    if (Math.abs(seg.ux) < 0.1) {
      paredesX.push(seg.x1 - hab.x);
    } else if (Math.abs(seg.uy) < 0.1) {
      paredesY.push(seg.y1 - hab.y);
    }
  }

  let bestX = rawXCm;
  let bestDistX = toleranciaCm + 0.001;
  let snappedX = false;
  let guiaX: GuiaSnap | null = null;

  for (const px of paredesX) {
    const dIzq = Math.abs(rawXCm - px);
    if (dIzq < bestDistX) {
      bestDistX = dIzq;
      bestX = px;
      snappedX = true;
      guiaX = { coord: hab.x + px, inicio: hab.y, fin: hab.y + hab.largoCm };
    }
    const dDer = Math.abs(rawXCm + w - px);
    if (dDer < bestDistX) {
      bestDistX = dDer;
      bestX = px - w;
      snappedX = true;
      guiaX = { coord: hab.x + px, inicio: hab.y, fin: hab.y + hab.largoCm };
    }
  }

  let bestY = rawYCm;
  let bestDistY = toleranciaCm + 0.001;
  let snappedY = false;
  let guiaY: GuiaSnap | null = null;

  for (const py of paredesY) {
    const dSup = Math.abs(rawYCm - py);
    if (dSup < bestDistY) {
      bestDistY = dSup;
      bestY = py;
      snappedY = true;
      guiaY = { coord: hab.y + py, inicio: hab.x, fin: hab.x + hab.anchoCm };
    }
    const dInf = Math.abs(rawYCm + h - py);
    if (dInf < bestDistY) {
      bestDistY = dInf;
      bestY = py - h;
      snappedY = true;
      guiaY = { coord: hab.y + py, inicio: hab.x, fin: hab.x + hab.anchoCm };
    }
  }

  const xCm = Math.round(clamp(bestX, 0, Math.max(0, hab.anchoCm - w)));
  const yCm = Math.round(clamp(bestY, 0, Math.max(0, hab.largoCm - h)));

  return { xCm, yCm, snappedX, snappedY, guiaX, guiaY };
}
