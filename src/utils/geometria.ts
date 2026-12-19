import { DireccionPared, Habitacion } from '../types/casa';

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
