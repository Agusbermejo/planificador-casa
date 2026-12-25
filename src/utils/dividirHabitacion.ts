import {
  DireccionPared,
  GeometriaDibujoHabitacion,
  Habitacion,
  IdPared,
  Pared,
  ParedesHabitacion,
  obtenerParedSegura,
  resolverTamanoInstalacion,
} from '../types/casa';
import {
  SegmentoPared,
  calcularCoordsElementoEnSegmento,
  getGeometriaRealHabitacion,
  puntoEnSegmento,
  redondearCm,
} from './geometria';
import { generarId } from './storage';

export const MIN_LADO_DIVISION_CM = 30;

export type DireccionCorte = 'vertical' | 'horizontal';

export interface CajaRectCm {
  x: number;
  y: number;
  anchoCm: number;
  largoCm: number;
}

export interface OpcionesDivisionHabitacion {
  direccion: DireccionCorte;
  puntoCorteCm: number;
  nombrePrimera: string;
  nombreSegunda: string;
  unionAbierta: boolean;
}

export interface AnalisisCorteHabitacion {
  permitido: boolean;
  esCorteNaturalL: boolean;
  minCorteCm: number;
  maxCorteCm: number;
  valorInicialCm: number;
  aviso?: string;
  cajaPrimera: CajaRectCm;
  cajaSegunda: CajaRectCm;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function calcularCajasL(
  x0: number,
  y0: number,
  anchoCm: number,
  largoCm: number,
  esquina: 'NO' | 'NE' | 'SO' | 'SE',
  recAnchoCm: number,
  recLargoCm: number,
  direccion: DireccionCorte,
): [CajaRectCm, CajaRectCm] {
  const W = Math.max(10, anchoCm);
  const H = Math.max(10, largoCm);
  const rw = clamp(recAnchoCm, 10, Math.max(10, W - 10));
  const rl = clamp(recLargoCm, 10, Math.max(10, H - 10));

  if (direccion === 'vertical') {
    switch (esquina) {
      case 'NO':
        return [
          { x: redondearCm(x0), y: redondearCm(y0 + rl), anchoCm: redondearCm(rw), largoCm: redondearCm(H - rl) },
          { x: redondearCm(x0 + rw), y: redondearCm(y0), anchoCm: redondearCm(W - rw), largoCm: redondearCm(H) },
        ];
      case 'SO':
        return [
          { x: redondearCm(x0), y: redondearCm(y0), anchoCm: redondearCm(rw), largoCm: redondearCm(H - rl) },
          { x: redondearCm(x0 + rw), y: redondearCm(y0), anchoCm: redondearCm(W - rw), largoCm: redondearCm(H) },
        ];
      case 'NE':
        return [
          { x: redondearCm(x0), y: redondearCm(y0), anchoCm: redondearCm(W - rw), largoCm: redondearCm(H) },
          { x: redondearCm(x0 + W - rw), y: redondearCm(y0 + rl), anchoCm: redondearCm(rw), largoCm: redondearCm(H - rl) },
        ];
      case 'SE':
        return [
          { x: redondearCm(x0), y: redondearCm(y0), anchoCm: redondearCm(W - rw), largoCm: redondearCm(H) },
          { x: redondearCm(x0 + W - rw), y: redondearCm(y0), anchoCm: redondearCm(rw), largoCm: redondearCm(H - rl) },
        ];
    }
  }

  // horizontal
  switch (esquina) {
    case 'NO':
      return [
        { x: redondearCm(x0 + rw), y: redondearCm(y0), anchoCm: redondearCm(W - rw), largoCm: redondearCm(rl) },
        { x: redondearCm(x0), y: redondearCm(y0 + rl), anchoCm: redondearCm(W), largoCm: redondearCm(H - rl) },
      ];
    case 'NE':
      return [
        { x: redondearCm(x0), y: redondearCm(y0), anchoCm: redondearCm(W - rw), largoCm: redondearCm(rl) },
        { x: redondearCm(x0), y: redondearCm(y0 + rl), anchoCm: redondearCm(W), largoCm: redondearCm(H - rl) },
      ];
    case 'SO':
      return [
        { x: redondearCm(x0), y: redondearCm(y0), anchoCm: redondearCm(W), largoCm: redondearCm(H - rl) },
        { x: redondearCm(x0 + rw), y: redondearCm(y0 + H - rl), anchoCm: redondearCm(W - rw), largoCm: redondearCm(rl) },
      ];
    case 'SE':
      return [
        { x: redondearCm(x0), y: redondearCm(y0), anchoCm: redondearCm(W), largoCm: redondearCm(H - rl) },
        { x: redondearCm(x0), y: redondearCm(y0 + H - rl), anchoCm: redondearCm(W - rw), largoCm: redondearCm(rl) },
      ];
  }
}

/**
 * Calcula las dos cajas rectangulares resultantes de dividir una habitación
 * (rectangular en `puntoCorteCm`, o en L por su línea de corte natural del recorte).
 */
export function calcularCajasCorte(
  hab: Habitacion,
  direccion: DireccionCorte,
  puntoCorteCm: number,
): [CajaRectCm, CajaRectCm] {
  if (hab.forma === 'L' && hab.recorte) {
    return calcularCajasL(
      hab.x,
      hab.y,
      hab.anchoCm,
      hab.largoCm,
      hab.recorte.esquina,
      hab.recorte.anchoCm,
      hab.recorte.largoCm,
      direccion,
    );
  }

  if (direccion === 'vertical') {
    const corte = clamp(puntoCorteCm, 10, Math.max(10, hab.anchoCm - 10));
    return [
      {
        x: redondearCm(hab.x),
        y: redondearCm(hab.y),
        anchoCm: redondearCm(corte),
        largoCm: redondearCm(hab.largoCm),
      },
      {
        x: redondearCm(hab.x + corte),
        y: redondearCm(hab.y),
        anchoCm: redondearCm(hab.anchoCm - corte),
        largoCm: redondearCm(hab.largoCm),
      },
    ];
  }

  const corte = clamp(puntoCorteCm, 10, Math.max(10, hab.largoCm - 10));
  return [
    {
      x: redondearCm(hab.x),
      y: redondearCm(hab.y),
      anchoCm: redondearCm(hab.anchoCm),
      largoCm: redondearCm(corte),
    },
    {
      x: redondearCm(hab.x),
      y: redondearCm(hab.y + corte),
      anchoCm: redondearCm(hab.anchoCm),
      largoCm: redondearCm(hab.largoCm - corte),
    },
  ];
}

function esCajaValidaMinimo(c: CajaRectCm): boolean {
  return c.anchoCm >= MIN_LADO_DIVISION_CM && c.largoCm >= MIN_LADO_DIVISION_CM;
}

/**
 * Analiza si la división es válida en la dirección solicitada y devuelve el rango
 * permitido de corte, el valor inicial y avisos claros para habitaciones pequeñas o en L.
 */
export function analizarCorteHabitacion(
  hab: Habitacion,
  direccion: DireccionCorte,
): AnalisisCorteHabitacion {
  if (hab.forma === 'L' && hab.recorte) {
    const W = Math.max(10, hab.anchoCm);
    const H = Math.max(10, hab.largoCm);
    const rw = clamp(hab.recorte.anchoCm, 10, Math.max(10, W - 10));
    const rl = clamp(hab.recorte.largoCm, 10, Math.max(10, H - 10));
    const esq = hab.recorte.esquina;
    const corteNatural = redondearCm(
      direccion === 'vertical'
        ? esq === 'NO' || esq === 'SO'
          ? rw
          : W - rw
        : esq === 'NO' || esq === 'NE'
          ? rl
          : H - rl,
    );
    const [cajaPrimera, cajaSegunda] = calcularCajasCorte(hab, direccion, corteNatural);
    const valido = esCajaValidaMinimo(cajaPrimera) && esCajaValidaMinimo(cajaSegunda);

    if (valido) {
      return {
        permitido: true,
        esCorteNaturalL: true,
        minCorteCm: corteNatural,
        maxCorteCm: corteNatural,
        valorInicialCm: corteNatural,
        aviso: `Habitación en L: el corte se alinea automáticamente con la esquina del recorte (${corteNatural} cm) para generar dos habitaciones rectangulares limpias sin romper el polígono.`,
        cajaPrimera,
        cajaSegunda,
      };
    }

    const otraDir: DireccionCorte = direccion === 'vertical' ? 'horizontal' : 'vertical';
    const [otra1, otra2] = calcularCajasCorte(hab, otraDir, 0);
    const otraValida = esCajaValidaMinimo(otra1) && esCajaValidaMinimo(otra2);
    const sugerencia = otraValida
      ? ` Prueba con corte ${otraDir === 'horizontal' ? 'horizontal' : 'vertical'}.`
      : ' Ajusta primero las medidas de la habitación o del recorte.';

    return {
      permitido: false,
      esCorteNaturalL: true,
      minCorteCm: corteNatural,
      maxCorteCm: corteNatural,
      valorInicialCm: corteNatural,
      aviso: `Este corte natural en L dejaría una parte con menos de ${MIN_LADO_DIVISION_CM} cm (${cajaPrimera.anchoCm}×${cajaPrimera.largoCm} cm y ${cajaSegunda.anchoCm}×${cajaSegunda.largoCm} cm).${sugerencia}`,
      cajaPrimera,
      cajaSegunda,
    };
  }

  const total = direccion === 'vertical' ? hab.anchoCm : hab.largoCm;
  if (total < MIN_LADO_DIVISION_CM * 2) {
    const mitad = redondearCm(total / 2);
    const [cajaPrimera, cajaSegunda] = calcularCajasCorte(hab, direccion, mitad);
    return {
      permitido: false,
      esCorteNaturalL: false,
      minCorteCm: mitad,
      maxCorteCm: mitad,
      valorInicialCm: mitad,
      aviso: `La habitación necesita al menos ${MIN_LADO_DIVISION_CM * 2} cm de ${
        direccion === 'vertical' ? 'ancho' : 'largo'
      } para poder dividirse en dos partes de mínimo ${MIN_LADO_DIVISION_CM} cm (actual: ${redondearCm(total)} cm).`,
      cajaPrimera,
      cajaSegunda,
    };
  }

  const minCorteCm = MIN_LADO_DIVISION_CM;
  const maxCorteCm = redondearCm(total - MIN_LADO_DIVISION_CM);
  const valorInicialCm = clamp(Math.round(total / 2), minCorteCm, maxCorteCm);
  const [cajaPrimera, cajaSegunda] = calcularCajasCorte(hab, direccion, valorInicialCm);

  return {
    permitido: true,
    esCorteNaturalL: false,
    minCorteCm,
    maxCorteCm,
    valorInicialCm,
    cajaPrimera,
    cajaSegunda,
  };
}

function dividirGeometriaDibujo(
  hab: Habitacion,
  direccion: DireccionCorte,
  puntoCorteCm: number,
): [GeometriaDibujoHabitacion, GeometriaDibujoHabitacion] | undefined {
  const gd = hab.geometriaDibujo;
  if (!gd) return undefined;

  if (
    hab.forma === 'L' &&
    hab.recorte &&
    gd.recorte &&
    hab.recorte.esquina === gd.recorte.esquina
  ) {
    const [gd1, gd2] = calcularCajasL(
      gd.x,
      gd.y,
      gd.anchoCm,
      gd.largoCm,
      gd.recorte.esquina,
      gd.recorte.anchoCm,
      gd.recorte.largoCm,
      direccion,
    );
    return [gd1, gd2];
  }

  const ratio =
    direccion === 'vertical'
      ? clamp(puntoCorteCm / Math.max(10, hab.anchoCm), 0.05, 0.95)
      : clamp(puntoCorteCm / Math.max(10, hab.largoCm), 0.05, 0.95);

  if (direccion === 'vertical') {
    const corteVis = clamp(redondearCm(gd.anchoCm * ratio), 10, Math.max(10, gd.anchoCm - 10));
    return [
      {
        x: redondearCm(gd.x),
        y: redondearCm(gd.y),
        anchoCm: redondearCm(corteVis),
        largoCm: redondearCm(gd.largoCm),
      },
      {
        x: redondearCm(gd.x + corteVis),
        y: redondearCm(gd.y),
        anchoCm: redondearCm(gd.anchoCm - corteVis),
        largoCm: redondearCm(gd.largoCm),
      },
    ];
  }

  const corteVis = clamp(redondearCm(gd.largoCm * ratio), 10, Math.max(10, gd.largoCm - 10));
  return [
    {
      x: redondearCm(gd.x),
      y: redondearCm(gd.y),
      anchoCm: redondearCm(gd.anchoCm),
      largoCm: redondearCm(corteVis),
    },
    {
      x: redondearCm(gd.x),
      y: redondearCm(gd.y + corteVis),
      anchoCm: redondearCm(gd.anchoCm),
      largoCm: redondearCm(gd.largoCm - corteVis),
    },
  ];
}

function calcularSolapeColineal(
  segA: SegmentoPared,
  segB: SegmentoPared,
): number {
  const dotU = segA.ux * segB.ux + segA.uy * segB.uy;
  if (dotU < 0.9) return 0;
  const distPerp = Math.abs((segB.x1 - segA.x1) * segA.nx + (segB.y1 - segA.y1) * segA.ny);
  if (distPerp > 2) return 0;

  const tA = (segB.x1 - segA.x1) * segA.ux + (segB.y1 - segA.y1) * segA.uy;
  const tB = (segB.x2 - segA.x1) * segA.ux + (segB.y2 - segA.y1) * segA.uy;
  const ini = Math.max(0, Math.min(tA, tB));
  const fin = Math.min(segA.longitudCm, Math.max(tA, tB));
  return Math.max(0, fin - ini);
}

function clonarParedConLongitud(pared: Pared, maxLen: number): Pared {
  const copia: Pared = {
    tipo: pared.tipo,
    colorHex: pared.colorHex,
    notas: pared.notas,
  };
  if (pared.tipo === 'parcial') {
    copia.tramoAbiertoCm = Math.min(maxLen, Math.max(0, redondearCm(pared.tramoAbiertoCm ?? 0)));
  }
  return copia;
}

function construirParedesParaSubhabitacion(
  habOrig: Habitacion,
  segsOrig: SegmentoPared[],
  segsNuevos: SegmentoPared[],
  unionAbierta: boolean,
): ParedesHabitacion {
  const colorBase = obtenerParedSegura(habOrig, 'norte').colorHex;
  const crearCorte = (): Pared => ({
    tipo: unionAbierta ? 'abierta' : 'tabique',
    colorHex: colorBase,
    notas: '',
  });

  const mapa: Record<DireccionPared, Pared> = {
    norte: crearCorte(),
    sur: crearCorte(),
    este: crearCorte(),
    oeste: crearCorte(),
  };

  for (const segN of segsNuevos) {
    if (
      segN.id !== 'norte' &&
      segN.id !== 'sur' &&
      segN.id !== 'este' &&
      segN.id !== 'oeste'
    ) {
      continue;
    }
    const lenN = segN.longitudCm;
    let mejorOrig: SegmentoPared | null = null;
    let mejorSolape = 0;

    for (const segO of segsOrig) {
      const s = calcularSolapeColineal(segN, segO);
      if (s > mejorSolape) {
        mejorSolape = s;
        mejorOrig = segO;
      }
    }

    if (!mejorOrig || mejorSolape < 2) {
      // Pared pura de corte interior
      mapa[segN.id] = crearCorte();
    } else if (mejorSolape >= lenN - 2) {
      // Pared exterior completa (o porción de una pared exterior dividida)
      mapa[segN.id] = clonarParedConLongitud(obtenerParedSegura(habOrig, mejorOrig.id), lenN);
    } else {
      // Brazo largo de una habitación en L: combina pared del recorte exterior + unión con el otro rectángulo
      const paredOrig = obtenerParedSegura(habOrig, mejorOrig.id);
      const lenCorte = Math.max(0, redondearCm(lenN - mejorSolape));
      if (unionAbierta) {
        if (paredOrig.tipo === 'abierta') {
          mapa[segN.id] = { tipo: 'abierta', colorHex: paredOrig.colorHex, notas: paredOrig.notas };
        } else {
          const abiertoExtra = paredOrig.tipo === 'parcial' ? (paredOrig.tramoAbiertoCm ?? 0) : 0;
          mapa[segN.id] = {
            tipo: 'parcial',
            tramoAbiertoCm: Math.min(lenN, redondearCm(lenCorte + abiertoExtra)),
            colorHex: paredOrig.colorHex,
            notas: paredOrig.notas,
          };
        }
      } else {
        mapa[segN.id] = clonarParedConLongitud(paredOrig, lenN);
      }
    }
  }

  return mapa;
}

function proyectarElementoEnNuevasParedes(
  segOrig: SegmentoPared,
  pos: number,
  ancho: number,
  segs1: SegmentoPared[],
  segs2: SegmentoPared[],
): { habIdx: 0 | 1; pared: IdPared; posicionCm: number; anchoCm: number } {
  const centro = puntoEnSegmento(segOrig, pos + ancho / 2);
  const inicio = puntoEnSegmento(segOrig, pos);

  const candidatos: { habIdx: 0 | 1; seg: SegmentoPared; dist: number }[] = [];
  const evaluar = (habIdx: 0 | 1, segs: SegmentoPared[]) => {
    for (const segN of segs) {
      const dotU = segOrig.ux * segN.ux + segOrig.uy * segN.uy;
      if (dotU < 0.9) continue;
      const distPerp = Math.abs((centro.x - segN.x1) * segN.nx + (centro.y - segN.y1) * segN.ny);
      if (distPerp > 2) continue;
      const tC = (centro.x - segN.x1) * segN.ux + (centro.y - segN.y1) * segN.uy;
      const distExtremo = tC < 0 ? -tC : tC > segN.longitudCm ? tC - segN.longitudCm : 0;
      candidatos.push({ habIdx, seg: segN, dist: distExtremo + distPerp * 0.01 });
    }
  };

  evaluar(0, segs1);
  evaluar(1, segs2);

  if (candidatos.length === 0) {
    // Fallback seguro si no hay segmento colineal exacto
    const segFallback = segs1[0];
    const anchoFinal = Math.min(ancho, Math.max(10, Math.floor(segFallback.longitudCm)));
    return {
      habIdx: 0,
      pared: segFallback.id,
      posicionCm: redondearCm(clamp(pos, 0, Math.max(0, segFallback.longitudCm - anchoFinal))),
      anchoCm: anchoFinal,
    };
  }

  candidatos.sort((a, b) => a.dist - b.dist);
  const elegido = candidatos[0];
  const segN = elegido.seg;
  const tInicio = (inicio.x - segN.x1) * segN.ux + (inicio.y - segN.y1) * segN.uy;
  const anchoFinal =
    ancho > segN.longitudCm ? Math.max(1, Math.floor(segN.longitudCm)) : ancho;
  const maxPos = Math.max(0, segN.longitudCm - anchoFinal);
  const posFinal = redondearCm(clamp(tInicio, 0, maxPos));

  return {
    habIdx: elegido.habIdx,
    pared: segN.id,
    posicionCm: posFinal,
    anchoCm: anchoFinal,
  };
}

function distanciaPuntoACaja(px: number, py: number, c: CajaRectCm): number {
  const dx = px < c.x ? c.x - px : px > c.x + c.anchoCm ? px - (c.x + c.anchoCm) : 0;
  const dy = py < c.y ? c.y - py : py > c.y + c.largoCm ? py - (c.y + c.largoCm) : 0;
  return Math.hypot(dx, dy);
}

function elegirCajaPorCentro(px: number, py: number, c1: CajaRectCm, c2: CajaRectCm): 0 | 1 {
  const d1 = distanciaPuntoACaja(px, py, c1);
  const d2 = distanciaPuntoACaja(px, py, c2);
  return d1 <= d2 ? 0 : 1;
}

/**
 * Divide una habitación existente (rectangular o en L) en dos habitaciones rectangulares
 * independientes contiguas, heredando propiedades, colores, puertas, ventanas, instalaciones,
 * elementos arquitectónicos, muebles y zonas de techo, y dividiendo proporcionalmente
 * `geometriaDibujo` cuando está presente.
 */
export function dividirHabitacion(
  hab: Habitacion,
  opciones: OpcionesDivisionHabitacion,
  prefijoId = 'hab',
): [Habitacion, Habitacion] {
  const analisis = analizarCorteHabitacion(hab, opciones.direccion);
  const corteValido = clamp(
    opciones.puntoCorteCm,
    analisis.minCorteCm,
    analisis.maxCorteCm,
  );
  const [caja1, caja2] = calcularCajasCorte(hab, opciones.direccion, corteValido);
  const gdPair = dividirGeometriaDibujo(hab, opciones.direccion, corteValido);

  const nombre1 = opciones.nombrePrimera.trim() || `${hab.nombre} 1`;
  const nombre2 = opciones.nombreSegunda.trim() || `${hab.nombre} 2`;

  const crearBase = (id: string, nombre: string, caja: CajaRectCm, gd?: GeometriaDibujoHabitacion): Habitacion => ({
    id,
    nombre,
    tipo: hab.tipo,
    esExterior: hab.esExterior,
    ...(hab.grupoHabitacion ? { grupoHabitacion: hab.grupoHabitacion } : {}),
    x: caja.x,
    y: caja.y,
    anchoCm: caja.anchoCm,
    largoCm: caja.largoCm,
    ...(gd ? { geometriaDibujo: gd } : {}),
    medidaConfirmada: hab.medidaConfirmada,
    alturaTechoCm: hab.alturaTechoCm,
    alturaTechoConfirmada: hab.alturaTechoConfirmada,
    zonasTecho: [],
    notas: hab.notas,
    paredes: {
      norte: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      sur: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      este: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
      oeste: { tipo: 'tabique', colorHex: '#F5F5F0', notas: '' },
    },
    sueloColorHex: hab.sueloColorHex,
    techoColorHex: hab.techoColorHex,
    ...(hab.colorTechoHex ? { colorTechoHex: hab.colorTechoHex } : {}),
    puertas: [],
    ventanas: [],
    instalaciones: [],
    elementosArquitectonicos: [],
    muebles: [],
  });

  const hab1 = crearBase(hab.id, nombre1, caja1, gdPair?.[0]);
  const hab2 = crearBase(generarId(`${prefijoId}-hab`), nombre2, caja2, gdPair?.[1]);
  const destinos: [Habitacion, Habitacion] = [hab1, hab2];

  const segsOrig = getGeometriaRealHabitacion(hab).segmentosPared;
  const mapaSegsOrig = new Map(segsOrig.map((s) => [s.id, s]));
  const segs1 = getGeometriaRealHabitacion(hab1).segmentosPared;
  const segs2 = getGeometriaRealHabitacion(hab2).segmentosPared;

  // 1. Paredes exteriores heredadas + paredes de corte (abierta / tabique / parcial en L)
  hab1.paredes = construirParedesParaSubhabitacion(hab, segsOrig, segs1, opciones.unionAbierta);
  hab2.paredes = construirParedesParaSubhabitacion(hab, segsOrig, segs2, opciones.unionAbierta);

  // 2. Puertas
  for (const p of hab.puertas) {
    const segO = mapaSegsOrig.get(p.pared);
    if (!segO) {
      hab1.puertas.push({ ...p });
      continue;
    }
    const proj = proyectarElementoEnNuevasParedes(segO, p.posicionCm, p.anchoCm, segs1, segs2);
    destinos[proj.habIdx].puertas.push({
      ...p,
      pared: proj.pared,
      posicionCm: proj.posicionCm,
      anchoCm: proj.anchoCm,
    });
  }

  // 3. Ventanas
  for (const v of hab.ventanas) {
    const segO = mapaSegsOrig.get(v.pared);
    if (!segO) {
      hab1.ventanas.push({ ...v });
      continue;
    }
    const proj = proyectarElementoEnNuevasParedes(segO, v.posicionCm, v.anchoCm, segs1, segs2);
    destinos[proj.habIdx].ventanas.push({
      ...v,
      pared: proj.pared,
      posicionCm: proj.posicionCm,
      anchoCm: proj.anchoCm,
    });
  }

  // 4. Instalaciones eléctricas
  for (const inst of hab.instalaciones) {
    if (inst.pared === 'techo') {
      if (opciones.direccion === 'vertical' && inst.posicionCm > corteValido) {
        hab2.instalaciones.push({
          ...inst,
          posicionCm: redondearCm(Math.max(0, inst.posicionCm - corteValido)),
        });
      } else {
        hab1.instalaciones.push({ ...inst });
      }
      continue;
    }

    const segO = mapaSegsOrig.get(inst.pared);
    if (!segO) {
      hab1.instalaciones.push({ ...inst });
      continue;
    }
    const tam = resolverTamanoInstalacion(inst);
    const proj = proyectarElementoEnNuevasParedes(segO, inst.posicionCm, tam.anchoCm, segs1, segs2);
    destinos[proj.habIdx].instalaciones.push({
      ...inst,
      pared: proj.pared,
      posicionCm: proj.posicionCm,
      ...(inst.anchoCm !== undefined ? { anchoCm: proj.anchoCm } : {}),
    });
  }

  // 5. Elementos arquitectónicos (anclados a pared y libres)
  for (const el of hab.elementosArquitectonicos) {
    if (el.anclaje === 'pared' && el.pared) {
      const segO = mapaSegsOrig.get(el.pared);
      if (segO) {
        const proj = proyectarElementoEnNuevasParedes(
          segO,
          el.posicionParedCm,
          el.anchoCm,
          segs1,
          segs2,
        );
        const habDest = destinos[proj.habIdx];
        const coords = calcularCoordsElementoEnSegmento(
          habDest,
          proj.pared,
          proj.posicionCm,
          proj.anchoCm,
          el.fondoCm,
        );
        habDest.elementosArquitectonicos.push({
          ...el,
          pared: proj.pared,
          posicionParedCm: proj.posicionCm,
          anchoCm: proj.anchoCm,
          x: coords.x,
          y: coords.y,
        });
        continue;
      }
    }

    const cx = hab.x + el.x + el.anchoCm / 2;
    const cy = hab.y + el.y + el.fondoCm / 2;
    const habIdx = elegirCajaPorCentro(cx, cy, caja1, caja2);
    const habDest = destinos[habIdx];
    habDest.elementosArquitectonicos.push({
      ...el,
      x: redondearCm(hab.x + el.x - habDest.x),
      y: redondearCm(hab.y + el.y - habDest.y),
    });
  }

  // 6. Muebles (reasignados por centro con coordenadas relativas al nuevo origen)
  for (const m of hab.muebles) {
    const cx = hab.x + m.xCm + m.anchoCm / 2;
    const cy = hab.y + m.yCm + m.fondoCm / 2;
    const habIdx = elegirCajaPorCentro(cx, cy, caja1, caja2);
    const habDest = destinos[habIdx];
    habDest.muebles.push({
      ...m,
      xCm: redondearCm(hab.x + m.xCm - habDest.x),
      yCm: redondearCm(hab.y + m.yCm - habDest.y),
    });
  }

  // 7. Zonas de techo (reasignadas por centro, trasladadas y recortadas al perímetro destino)
  for (const z of hab.zonasTecho) {
    const cx = hab.x + z.x + z.anchoCm / 2;
    const cy = hab.y + z.y + z.largoCm / 2;
    const habIdx = elegirCajaPorCentro(cx, cy, caja1, caja2);
    const habDest = destinos[habIdx];
    const nx0 = hab.x + z.x - habDest.x;
    const ny0 = hab.y + z.y - habDest.y;
    const cx0 = Math.max(0, nx0);
    const cy0 = Math.max(0, ny0);
    const cx1 = Math.min(habDest.anchoCm, nx0 + z.anchoCm);
    const cy1 = Math.min(habDest.largoCm, ny0 + z.largoCm);
    if (cx1 - cx0 >= 5 && cy1 - cy0 >= 5) {
      habDest.zonasTecho.push({
        ...z,
        x: redondearCm(cx0),
        y: redondearCm(cy0),
        anchoCm: redondearCm(cx1 - cx0),
        largoCm: redondearCm(cy1 - cy0),
      });
    }
  }

  // 8. Escaleras paramétricas (reasignadas por centro trasladando su origen)
  if (hab.escaleras && hab.escaleras.length > 0) {
    hab1.escaleras = [];
    hab2.escaleras = [];
    for (const esc of hab.escaleras) {
      const cx = hab.x + esc.xCm + esc.anchoCm / 2;
      const cy = hab.y + esc.yCm + esc.largoCm / 2;
      const habIdx = elegirCajaPorCentro(cx, cy, caja1, caja2);
      const habDest = destinos[habIdx];
      habDest.escaleras!.push({
        ...esc,
        xCm: redondearCm(hab.x + esc.xCm - habDest.x),
        yCm: redondearCm(hab.y + esc.yCm - habDest.y),
      });
    }
    if (hab1.escaleras.length === 0) delete hab1.escaleras;
    if (hab2.escaleras.length === 0) delete hab2.escaleras;
  }

  return [hab1, hab2];
}
