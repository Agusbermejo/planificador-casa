import {
  DeslizamientoCorredera,
  Habitacion,
  IdPared,
  LadoBisagra,
  Puerta,
  SentidoApertura,
  TipoAperturaPuerta,
  TipoAperturaVentana,
  Ventana,
  obtenerParedSegura,
  resolverAperturaPuerta,
  resolverAperturaVentana,
} from '../types/casa';
import {
  SegmentoLineal,
  getGeometriaVisualHabitacion,
  longitudParedCm,
  obtenerFactorEscalaSegmento,
  obtenerSegmentoParedPorId,
  obtenerSegmentosParedInterior,
  redondearCm,
} from './geometria';

/** Tolerancia máxima perpendicular (en cm visuales) para considerar dos paredes enfrentadas como una única pared compartida. */
export const TOLERANCIA_CONTACTO_PARED_CM = 15;

/** Longitud mínima de solapamiento real (en cm visuales) a lo largo de la pared para detectar un tramo compartido. */
export const MIN_SOLAPAMIENTO_PARED_CM = 20;

export interface LineaMedia2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TramoCompartidoSolido {
  inicioAVisCm: number;
  finAVisCm: number;
  inicioBVisCm: number;
  finBVisCm: number;
  lineaMedia: LineaMedia2D;
}

export interface ParedCompartida {
  id: string;
  habAId: string;
  habANombre: string;
  paredA: IdPared;
  habBId: string;
  habBNombre: string;
  paredB: IdPared;
  /** Distancia perpendicular absoluta entre ambos segmentos en cm visuales (0..15). */
  distanciaPerpCm: number;
  /**
   * Separación exterior con signo respecto a la normal interior de A (también simétrica para B):
   * 0 = pegadas a ras, > 0 = separación exterior entre caras (hueco/grosor de tabique), < 0 = ligero solape visual.
   */
  separacionExteriorCm: number;
  inicioAVisCm: number;
  finAVisCm: number;
  inicioBVisCm: number;
  finBVisCm: number;
  longitudSolapamientoVisCm: number;
  lineaMedia: LineaMedia2D;
  tramosSolidos: TramoCompartidoSolido[];
}

export interface TramoSolidoPropio {
  inicioPropioVisCm: number;
  finPropioVisCm: number;
  inicioVecinaVisCm: number;
  finVecinaVisCm: number;
  lineaMedia: LineaMedia2D;
}

export interface ParedCompartidaOrientada {
  compartida: ParedCompartida;
  habPropiaId: string;
  paredPropia: IdPared;
  vecinaId: string;
  vecinaNombre: string;
  paredVecina: IdPared;
  inicioPropioVisCm: number;
  finPropioVisCm: number;
  inicioVecinaVisCm: number;
  finVecinaVisCm: number;
  distanciaPerpCm: number;
  separacionExteriorCm: number;
  tramosSolidosPropios: TramoSolidoPropio[];
  esLadoA: boolean;
}

export interface PuertaReflejada extends Puerta {
  esCompartida: true;
  habitacionOrigenId: string;
  habitacionOrigenNombre: string;
  paredOrigen: IdPared;
  huecoOrigenId: string;
  paredCompartidaId: string;
  posicionVisualCm: number;
  anchoVisualCm: number;
}

export interface VentanaReflejada extends Ventana {
  esCompartida: true;
  habitacionOrigenId: string;
  habitacionOrigenNombre: string;
  paredOrigen: IdPared;
  huecoOrigenId: string;
  paredCompartidaId: string;
  posicionVisualCm: number;
  anchoVisualCm: number;
}

export type PuertaEfectiva = (Puerta & { esCompartida?: false }) | PuertaReflejada;
export type VentanaEfectiva = (Ventana & { esCompartida?: false }) | VentanaReflejada;

function clamp(v: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, v));
}

function orientarParedCompartida(
  pc: ParedCompartida,
  habId: string,
  paredId: IdPared,
): ParedCompartidaOrientada | null {
  if (pc.habAId === habId && pc.paredA === paredId) {
    return {
      compartida: pc,
      habPropiaId: pc.habAId,
      paredPropia: pc.paredA,
      vecinaId: pc.habBId,
      vecinaNombre: pc.habBNombre,
      paredVecina: pc.paredB,
      inicioPropioVisCm: pc.inicioAVisCm,
      finPropioVisCm: pc.finAVisCm,
      inicioVecinaVisCm: pc.inicioBVisCm,
      finVecinaVisCm: pc.finBVisCm,
      distanciaPerpCm: pc.distanciaPerpCm,
      separacionExteriorCm: pc.separacionExteriorCm,
      tramosSolidosPropios: pc.tramosSolidos.map((t) => ({
        inicioPropioVisCm: t.inicioAVisCm,
        finPropioVisCm: t.finAVisCm,
        inicioVecinaVisCm: t.inicioBVisCm,
        finVecinaVisCm: t.finBVisCm,
        lineaMedia: t.lineaMedia,
      })),
      esLadoA: true,
    };
  }
  if (pc.habBId === habId && pc.paredB === paredId) {
    return {
      compartida: pc,
      habPropiaId: pc.habBId,
      paredPropia: pc.paredB,
      vecinaId: pc.habAId,
      vecinaNombre: pc.habANombre,
      paredVecina: pc.paredA,
      inicioPropioVisCm: pc.inicioBVisCm,
      finPropioVisCm: pc.finBVisCm,
      inicioVecinaVisCm: pc.inicioAVisCm,
      finVecinaVisCm: pc.finAVisCm,
      distanciaPerpCm: pc.distanciaPerpCm,
      separacionExteriorCm: pc.separacionExteriorCm,
      tramosSolidosPropios: pc.tramosSolidos.map((t) => ({
        inicioPropioVisCm: t.inicioBVisCm,
        finPropioVisCm: t.finBVisCm,
        inicioVecinaVisCm: t.inicioAVisCm,
        finVecinaVisCm: t.finAVisCm,
        lineaMedia: t.lineaMedia,
      })),
      esLadoA: false,
    };
  }
  return null;
}

/**
 * Resta una lista de intervalos `aRestar` de los intervalos `solidos`, devolviendo
 * los subtramos sobrantes con longitud > 0.5 cm ordenados de menor a mayor.
 */
export function restarIntervalos(
  solidos: SegmentoLineal[],
  aRestar: SegmentoLineal[],
): SegmentoLineal[] {
  if (solidos.length === 0) return [];
  if (aRestar.length === 0) return solidos.map((s) => ({ ...s }));

  const restasOrd = [...aRestar]
    .filter((r) => r.finCm > r.inicioCm + 0.05)
    .sort((a, b) => a.inicioCm - b.inicioCm);
  if (restasOrd.length === 0) return solidos.map((s) => ({ ...s }));

  const res: SegmentoLineal[] = [];
  for (const sol of solidos) {
    let cur = sol.inicioCm;
    const fin = sol.finCm;
    for (const r of restasOrd) {
      if (r.finCm <= cur + 0.05) continue;
      if (r.inicioCm >= fin - 0.05) break;
      if (r.inicioCm > cur + 0.5) {
        res.push({ inicioCm: redondearCm(cur), finCm: redondearCm(r.inicioCm) });
      }
      cur = Math.max(cur, r.finCm);
      if (cur >= fin - 0.05) break;
    }
    if (fin - cur > 0.5) {
      res.push({ inicioCm: redondearCm(cur), finCm: redondearCm(fin) });
    }
  }
  return res;
}

/**
 * Analiza las habitaciones de la planta activa usando `getGeometriaVisualHabitacion`
 * y detecta pares de segmentos de pared enfrentados que forman una única pared compartida:
 * - Paralelos y enfrentados (`dot(nA, nB) < -0.95`)
 * - Distancia perpendicular <= 15 cm
 * - Solapamiento real >= 20 cm
 * - Excluye paredes de tipo `abierta` y calcula la intersección de tramos sólidos en `parcial`
 */
export function detectarParedesCompartidas(
  habitaciones: Habitacion[],
  bloquearDibujoPlano = false,
): ParedCompartida[] {
  const resultado: ParedCompartida[] = [];
  if (habitaciones.length < 2) return resultado;

  const geometrias = habitaciones.map((h) =>
    getGeometriaVisualHabitacion(h, bloquearDibujoPlano),
  );
  const solidosCache = new Map<string, SegmentoLineal[]>();
  const getSolidos = (hab: Habitacion, paredId: IdPared): SegmentoLineal[] => {
    const key = `${hab.id}:${paredId}`;
    let cached = solidosCache.get(key);
    if (!cached) {
      cached = obtenerSegmentosParedInterior(hab, paredId, habitaciones, bloquearDibujoPlano).solidos;
      solidosCache.set(key, cached);
    }
    return cached;
  };

  for (let i = 0; i < habitaciones.length; i++) {
    const habA = habitaciones[i];
    const geomA = geometrias[i];
    for (let j = i + 1; j < habitaciones.length; j++) {
      const habB = habitaciones[j];
      const geomB = geometrias[j];

      for (const segA of geomA.segmentosPared) {
        if (obtenerParedSegura(habA, segA.id).tipo === 'abierta') continue;

        for (const segB of geomB.segmentosPared) {
          if (obtenerParedSegura(habB, segB.id).tipo === 'abierta') continue;

          // Paralelos y enfrentados (normales interiores opuestas)
          const dotNormal = segA.nx * segB.nx + segA.ny * segB.ny;
          if (dotNormal >= -0.95) continue;

          const distInteriorA = (segB.x1 - segA.x1) * segA.nx + (segB.y1 - segA.y1) * segA.ny;
          const distanciaPerpCm = Math.abs(distInteriorA);
          if (distanciaPerpCm > TOLERANCIA_CONTACTO_PARED_CM) continue;

          const separacionExteriorCm = -distInteriorA;

          const t1 = (segB.x1 - segA.x1) * segA.ux + (segB.y1 - segA.y1) * segA.uy;
          const t2 = (segB.x2 - segA.x1) * segA.ux + (segB.y2 - segA.y1) * segA.uy;
          const inicioAVisCm = Math.max(0, Math.min(t1, t2));
          const finAVisCm = Math.min(segA.longitudCm, Math.max(t1, t2));
          const longitudSolapamientoVisCm = finAVisCm - inicioAVisCm;
          if (longitudSolapamientoVisCm < MIN_SOLAPAMIENTO_PARED_CM) continue;

          const pStartAx = segA.x1 + segA.ux * inicioAVisCm;
          const pStartAy = segA.y1 + segA.uy * inicioAVisCm;
          const pEndAx = segA.x1 + segA.ux * finAVisCm;
          const pEndAy = segA.y1 + segA.uy * finAVisCm;

          // Como uB = -uA, el final de A coincide con el inicio de B en el tramo compartido
          const bStartRaw = (pEndAx - segB.x1) * segB.ux + (pEndAy - segB.y1) * segB.uy;
          const bEndRaw = (pStartAx - segB.x1) * segB.ux + (pStartAy - segB.y1) * segB.uy;
          const inicioBVisCm = clamp(Math.min(bStartRaw, bEndRaw), 0, segB.longitudCm);
          const finBVisCm = clamp(Math.max(bStartRaw, bEndRaw), 0, segB.longitudCm);
          if (finBVisCm - inicioBVisCm < MIN_SOLAPAMIENTO_PARED_CM - 0.5) continue;

          const offMx = segA.nx * (distInteriorA / 2);
          const offMy = segA.ny * (distInteriorA / 2);
          const lineaMedia: LineaMedia2D = {
            x1: pStartAx + offMx,
            y1: pStartAy + offMy,
            x2: pEndAx + offMx,
            y2: pEndAy + offMy,
          };

          // Intersectar los tramos sólidos de A y B dentro del rango compartido
          const solidosA = getSolidos(habA, segA.id);
          const solidosB = getSolidos(habB, segB.id);
          const tramosSolidos: TramoCompartidoSolido[] = [];

          for (const sA of solidosA) {
            const a0 = Math.max(inicioAVisCm, sA.inicioCm);
            const a1 = Math.min(finAVisCm, sA.finCm);
            if (a1 - a0 < 1) continue;

            for (const sB of solidosB) {
              const bMapeado0 = inicioAVisCm + (finBVisCm - sB.finCm);
              const bMapeado1 = inicioAVisCm + (finBVisCm - sB.inicioCm);
              const t0 = Math.max(a0, bMapeado0);
              const t1Int = Math.min(a1, bMapeado1);
              if (t1Int - t0 < 1) continue;

              const b0 = clamp(inicioBVisCm + (finAVisCm - t1Int), 0, segB.longitudCm);
              const b1 = clamp(inicioBVisCm + (finAVisCm - t0), 0, segB.longitudCm);
              if (b1 - b0 < 1) continue;

              tramosSolidos.push({
                inicioAVisCm: redondearCm(t0),
                finAVisCm: redondearCm(t1Int),
                inicioBVisCm: redondearCm(b0),
                finBVisCm: redondearCm(b1),
                lineaMedia: {
                  x1: segA.x1 + segA.ux * t0 + offMx,
                  y1: segA.y1 + segA.uy * t0 + offMy,
                  x2: segA.x1 + segA.ux * t1Int + offMx,
                  y2: segA.y1 + segA.uy * t1Int + offMy,
                },
              });
            }
          }

          if (tramosSolidos.length === 0) continue;

          resultado.push({
            id: `${habA.id}:${segA.id}|${habB.id}:${segB.id}`,
            habAId: habA.id,
            habANombre: habA.nombre,
            paredA: segA.id,
            habBId: habB.id,
            habBNombre: habB.nombre,
            paredB: segB.id,
            distanciaPerpCm: redondearCm(distanciaPerpCm),
            separacionExteriorCm: redondearCm(separacionExteriorCm),
            inicioAVisCm: redondearCm(inicioAVisCm),
            finAVisCm: redondearCm(finAVisCm),
            inicioBVisCm: redondearCm(inicioBVisCm),
            finBVisCm: redondearCm(finBVisCm),
            longitudSolapamientoVisCm: redondearCm(longitudSolapamientoVisCm),
            lineaMedia,
            tramosSolidos,
          });
        }
      }
    }
  }

  return resultado;
}

/**
 * Devuelve todas las relaciones de pared compartida que involucran a `(habId, paredId)`,
 * orientadas desde la perspectiva de esa habitación.
 */
export function obtenerParedesCompartidasDePared(
  habId: string,
  paredId: IdPared,
  paredesCompartidas: ParedCompartida[],
): ParedCompartidaOrientada[] {
  const res: ParedCompartidaOrientada[] = [];
  for (const pc of paredesCompartidas) {
    const ori = orientarParedCompartida(pc, habId, paredId);
    if (ori) res.push(ori);
  }
  return res;
}

/**
 * Indica si un hueco `[posicionCm, posicionCm + anchoCm]` (en cm reales de `hab`)
 * cae dentro de un tramo sólido compartido con otra habitación, devolviendo la relación
 * con mayor solapamiento.
 */
export function huecoEnTramoCompartido(
  hab: Habitacion,
  paredId: IdPared,
  posicionCm: number,
  anchoCm: number,
  paredesCompartidas: ParedCompartida[],
  bloquearDibujoPlano = false,
): ParedCompartidaOrientada | null {
  const compartidas = obtenerParedesCompartidasDePared(hab.id, paredId, paredesCompartidas);
  if (compartidas.length === 0) return null;

  const factor = obtenerFactorEscalaSegmento(hab, paredId, bloquearDibujoPlano);
  const h0 = posicionCm * factor;
  const h1 = (posicionCm + anchoCm) * factor;
  const anchoVis = Math.max(0, h1 - h0);
  if (anchoVis <= 0) return null;

  const umbralSolape = Math.max(5, Math.min(anchoVis * 0.5, 20));
  let mejor: { ori: ParedCompartidaOrientada; solape: number } | null = null;

  for (const ori of compartidas) {
    let solapeTotal = 0;
    for (const tr of ori.tramosSolidosPropios) {
      const s0 = Math.max(h0, tr.inicioPropioVisCm);
      const s1 = Math.min(h1, tr.finPropioVisCm);
      if (s1 > s0) solapeTotal += s1 - s0;
    }
    if (solapeTotal >= umbralSolape && (!mejor || solapeTotal > mejor.solape)) {
      mejor = { ori, solape: solapeTotal };
    }
  }

  return mejor ? mejor.ori : null;
}

function espejarLado(lado: LadoBisagra): LadoBisagra {
  return lado === 'izquierda' ? 'derecha' : 'izquierda';
}

function espejarSentido(sentido: SentidoApertura): SentidoApertura {
  return sentido === 'interior' ? 'exterior' : 'interior';
}

function espejarDeslizamiento(desl: DeslizamientoCorredera): DeslizamientoCorredera {
  if (desl === 'izquierda') return 'derecha';
  if (desl === 'derecha') return 'izquierda';
  return 'doble';
}

export function espejarConfigAperturaPuerta(p: Puerta): {
  apertura: Puerta['apertura'];
  tipoApertura: TipoAperturaPuerta;
  sentidoApertura: SentidoApertura;
  ladoBisagra: LadoBisagra;
  deslizamientoCorredera: DeslizamientoCorredera;
} {
  const ap = resolverAperturaPuerta(p);
  const sentidoApertura = espejarSentido(ap.sentidoApertura);
  return {
    apertura: ap.tipoApertura === 'corredera' ? 'corredera' : sentidoApertura,
    tipoApertura: ap.tipoApertura,
    sentidoApertura,
    ladoBisagra: espejarLado(ap.ladoBisagra),
    deslizamientoCorredera: espejarDeslizamiento(ap.deslizamientoCorredera),
  };
}

export function espejarConfigAperturaVentana(v: Ventana): {
  tipoApertura: TipoAperturaVentana;
  sentidoApertura: SentidoApertura;
  ladoBisagra: LadoBisagra;
  deslizamientoCorredera: DeslizamientoCorredera;
} {
  const ap = resolverAperturaVentana(v);
  return {
    tipoApertura: ap.tipoApertura,
    sentidoApertura: espejarSentido(ap.sentidoApertura),
    ladoBisagra: espejarLado(ap.ladoBisagra),
    deslizamientoCorredera: espejarDeslizamiento(ap.deslizamientoCorredera),
  };
}

/**
 * Proyecta de forma espejada un hueco colocado en la pared origen (`match.habPropiaId`)
 * hacia la pared contigua vecina (`match.vecinaId`).
 */
export function proyectarHuecoAParedVecina(
  habOrigen: Habitacion,
  paredOrigen: IdPared,
  posReal: number,
  anchoReal: number,
  habVecina: Habitacion,
  paredVecina: IdPared,
  match: ParedCompartidaOrientada,
  bloquearDibujoPlano = false,
): { posicionCm: number; anchoCm: number; posicionVisualCm: number; anchoVisualCm: number } {
  const factorOrigen = obtenerFactorEscalaSegmento(habOrigen, paredOrigen, bloquearDibujoPlano);
  const factorVecina = obtenerFactorEscalaSegmento(habVecina, paredVecina, bloquearDibujoPlano);
  const segBVis = obtenerSegmentoParedPorId(habVecina, paredVecina, bloquearDibujoPlano);

  const a0Vis = posReal * factorOrigen;
  const a1Vis = (posReal + anchoReal) * factorOrigen;

  const b0Raw = match.inicioVecinaVisCm + (match.finPropioVisCm - a1Vis);
  const b1Raw = match.inicioVecinaVisCm + (match.finPropioVisCm - a0Vis);
  const b0Vis = clamp(Math.min(b0Raw, b1Raw), 0, segBVis.longitudCm);
  const b1Vis = clamp(Math.max(b0Raw, b1Raw), 0, segBVis.longitudCm);

  const wallLenBReal = longitudParedCm(habVecina, paredVecina);
  const anchoBReal = redondearCm(Math.min(anchoReal, wallLenBReal));
  const midBVis = (b0Vis + b1Vis) / 2;
  const midBReal = factorVecina > 0 ? midBVis / factorVecina : midBVis;
  const posBReal = redondearCm(
    clamp(midBReal - anchoBReal / 2, 0, Math.max(0, wallLenBReal - anchoBReal)),
  );

  return {
    posicionCm: posBReal,
    anchoCm: anchoBReal,
    posicionVisualCm: redondearCm(b0Vis),
    anchoVisualCm: redondearCm(Math.max(0, b1Vis - b0Vis)),
  };
}

/**
 * Función inversa exacta: convierte la posición en cm reales de la habitación vecina B
 * de vuelta a `posicionCm` en cm reales de la habitación origen A.
 */
export function convertirPosicionVecinaAOrigen(
  habOrigen: Habitacion,
  paredOrigen: IdPared,
  habVecina: Habitacion,
  paredVecina: IdPared,
  posVecinaReal: number,
  anchoReal: number,
  matchOrigenAVecina: ParedCompartidaOrientada,
  bloquearDibujoPlano = false,
): number {
  const factorOrigen = obtenerFactorEscalaSegmento(habOrigen, paredOrigen, bloquearDibujoPlano);
  const factorVecina = obtenerFactorEscalaSegmento(habVecina, paredVecina, bloquearDibujoPlano);
  const wallLenOrigenReal = longitudParedCm(habOrigen, paredOrigen);

  const midBVis = (posVecinaReal + anchoReal / 2) * factorVecina;
  const midAVis =
    matchOrigenAVecina.inicioPropioVisCm + (matchOrigenAVecina.finVecinaVisCm - midBVis);
  const midAReal = factorOrigen > 0 ? midAVis / factorOrigen : midAVis;

  return Math.round(
    clamp(midAReal - anchoReal / 2, 0, Math.max(0, wallLenOrigenReal - anchoReal)),
  );
}

/**
 * Detecta si la pared `paredVecina` de `habVecina` ya tiene creado manualmente un hueco
 * del mismo tipo en el mismo punto que el rango visual `[b0Vis, b1Vis]`.
 */
export function existeHuecoDuplicadoEnPared(
  habVecina: Habitacion,
  paredVecina: IdPared,
  tipo: 'puerta' | 'ventana',
  b0Vis: number,
  b1Vis: number,
  alturaSueloCm: number,
  altoCm: number,
  bloquearDibujoPlano = false,
): boolean {
  const factorVecina = obtenerFactorEscalaSegmento(habVecina, paredVecina, bloquearDibujoPlano);
  const anchoRef = Math.max(0, b1Vis - b0Vis);
  const centroRef = (b0Vis + b1Vis) / 2;

  if (tipo === 'puerta') {
    for (const p of habVecina.puertas) {
      if (p.pared !== paredVecina) continue;
      const n0 = p.posicionCm * factorVecina;
      const n1 = (p.posicionCm + p.anchoCm) * factorVecina;
      const solape = Math.min(b1Vis, n1) - Math.max(b0Vis, n0);
      const minAncho = Math.min(anchoRef, Math.max(0, n1 - n0));
      const centroN = (n0 + n1) / 2;
      if (minAncho > 0 && solape >= 0.5 * minAncho && Math.abs(centroRef - centroN) <= 20) {
        return true;
      }
    }
    return false;
  }

  for (const v of habVecina.ventanas) {
    if (v.pared !== paredVecina) continue;
    const n0 = v.posicionCm * factorVecina;
    const n1 = (v.posicionCm + v.anchoCm) * factorVecina;
    const solapeH = Math.min(b1Vis, n1) - Math.max(b0Vis, n0);
    const minAncho = Math.min(anchoRef, Math.max(0, n1 - n0));
    const centroN = (n0 + n1) / 2;
    const solapeV =
      Math.min(alturaSueloCm + altoCm, v.alturaSueloCm + v.altoCm) -
      Math.max(alturaSueloCm, v.alturaSueloCm);
    const minAlto = Math.min(altoCm, v.altoCm);
    if (
      minAncho > 0 &&
      solapeH >= 0.5 * minAncho &&
      Math.abs(centroRef - centroN) <= 20 &&
      minAlto > 0 &&
      solapeV >= 0.5 * minAlto
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Devuelve todos los huecos efectivos de una habitación:
 * - Sus puertas y ventanas nativas (`esCompartida: false`).
 * - Las puertas y ventanas reflejadas desde habitaciones vecinas cuyo
 *   `compartirConContigua !== false`, que caen dentro de un tramo sólido compartido
 *   y no tienen ya un hueco duplicado nativo en esta habitación.
 */
export function obtenerHuecosEfectivosHabitacion(
  hab: Habitacion,
  habitacionesPlanta: Habitacion[],
  paredesCompartidas: ParedCompartida[],
  bloquearDibujoPlano = false,
): { puertas: PuertaEfectiva[]; ventanas: VentanaEfectiva[] } {
  const puertas: PuertaEfectiva[] = hab.puertas.map((p) => ({ ...p, esCompartida: false }));
  const ventanas: VentanaEfectiva[] = hab.ventanas.map((v) => ({ ...v, esCompartida: false }));

  if (paredesCompartidas.length === 0) {
    return { puertas, ventanas };
  }

  const habPorId = new Map<string, Habitacion>();
  for (const h of habitacionesPlanta) habPorId.set(h.id, h);

  const yaAnadidos = new Set<string>();

  for (const pc of paredesCompartidas) {
    let habOrigen: Habitacion | undefined;
    let paredOrigen: IdPared;
    let paredDestino: IdPared;

    if (pc.habBId === hab.id) {
      habOrigen = habPorId.get(pc.habAId);
      paredOrigen = pc.paredA;
      paredDestino = pc.paredB;
    } else if (pc.habAId === hab.id) {
      habOrigen = habPorId.get(pc.habBId);
      paredOrigen = pc.paredB;
      paredDestino = pc.paredA;
    } else {
      continue;
    }

    if (!habOrigen) continue;
    const matchOrigenADestino = orientarParedCompartida(pc, habOrigen.id, paredOrigen);
    if (!matchOrigenADestino) continue;

    for (const p of habOrigen.puertas) {
      if (p.pared !== paredOrigen) continue;
      if (p.compartirConContigua === false) continue;

      const matchHueco = huecoEnTramoCompartido(
        habOrigen,
        paredOrigen,
        p.posicionCm,
        p.anchoCm,
        [pc],
        bloquearDibujoPlano,
      );
      if (!matchHueco) continue;

      const proy = proyectarHuecoAParedVecina(
        habOrigen,
        paredOrigen,
        p.posicionCm,
        p.anchoCm,
        hab,
        paredDestino,
        matchOrigenADestino,
        bloquearDibujoPlano,
      );
      if (proy.anchoVisualCm < 5) continue;

      if (
        existeHuecoDuplicadoEnPared(
          hab,
          paredDestino,
          'puerta',
          proy.posicionVisualCm,
          proy.posicionVisualCm + proy.anchoVisualCm,
          0,
          p.altoCm,
          bloquearDibujoPlano,
        )
      ) {
        continue;
      }

      const idReflejado = `compartido:${habOrigen.id}:${p.id}`;
      if (yaAnadidos.has(idReflejado)) continue;
      yaAnadidos.add(idReflejado);

      const apEsp = espejarConfigAperturaPuerta(p);
      puertas.push({
        ...p,
        ...apEsp,
        id: idReflejado,
        pared: paredDestino,
        posicionCm: proy.posicionCm,
        anchoCm: proy.anchoCm,
        esCompartida: true,
        habitacionOrigenId: habOrigen.id,
        habitacionOrigenNombre: habOrigen.nombre,
        paredOrigen,
        huecoOrigenId: p.id,
        paredCompartidaId: pc.id,
        posicionVisualCm: proy.posicionVisualCm,
        anchoVisualCm: proy.anchoVisualCm,
      });
    }

    for (const v of habOrigen.ventanas) {
      if (v.pared !== paredOrigen) continue;
      if (v.compartirConContigua === false) continue;

      const matchHueco = huecoEnTramoCompartido(
        habOrigen,
        paredOrigen,
        v.posicionCm,
        v.anchoCm,
        [pc],
        bloquearDibujoPlano,
      );
      if (!matchHueco) continue;

      const proy = proyectarHuecoAParedVecina(
        habOrigen,
        paredOrigen,
        v.posicionCm,
        v.anchoCm,
        hab,
        paredDestino,
        matchOrigenADestino,
        bloquearDibujoPlano,
      );
      if (proy.anchoVisualCm < 5) continue;

      if (
        existeHuecoDuplicadoEnPared(
          hab,
          paredDestino,
          'ventana',
          proy.posicionVisualCm,
          proy.posicionVisualCm + proy.anchoVisualCm,
          v.alturaSueloCm,
          v.altoCm,
          bloquearDibujoPlano,
        )
      ) {
        continue;
      }

      const idReflejado = `compartido:${habOrigen.id}:${v.id}`;
      if (yaAnadidos.has(idReflejado)) continue;
      yaAnadidos.add(idReflejado);

      const apEsp = espejarConfigAperturaVentana(v);
      ventanas.push({
        ...v,
        ...apEsp,
        id: idReflejado,
        pared: paredDestino,
        posicionCm: proy.posicionCm,
        anchoCm: proy.anchoCm,
        esCompartida: true,
        habitacionOrigenId: habOrigen.id,
        habitacionOrigenNombre: habOrigen.nombre,
        paredOrigen,
        huecoOrigenId: v.id,
        paredCompartidaId: pc.id,
        posicionVisualCm: proy.posicionVisualCm,
        anchoVisualCm: proy.anchoVisualCm,
      });
    }
  }

  return { puertas, ventanas };
}

/**
 * Si un `casa.json` legado ya tenía creadas manualmente dos puertas/ventanas
 * en el mismo punto de una pared compartida, determina cuál es la instancia
 * secundaria para evitar dibujar símbolos o marcos duplicados en 2D y 3D.
 */
export function esHuecoNativoDuplicadoSecundario(
  hab: Habitacion,
  tipo: 'puerta' | 'ventana',
  hueco: Puerta | Ventana,
  habitacionesPlanta: Habitacion[],
  paredesCompartidas: ParedCompartida[],
  bloquearDibujoPlano = false,
  habitacionPreferidaId?: string | null,
): boolean {
  const match = huecoEnTramoCompartido(
    hab,
    hueco.pared,
    hueco.posicionCm,
    hueco.anchoCm,
    paredesCompartidas,
    bloquearDibujoPlano,
  );
  if (!match) return false;

  const habVecina = habitacionesPlanta.find((h) => h.id === match.vecinaId);
  if (!habVecina) return false;

  const proy = proyectarHuecoAParedVecina(
    hab,
    hueco.pared,
    hueco.posicionCm,
    hueco.anchoCm,
    habVecina,
    match.paredVecina,
    match,
    bloquearDibujoPlano,
  );
  const altSuelo = tipo === 'ventana' ? (hueco as Ventana).alturaSueloCm : 0;

  const hayDuplicado = existeHuecoDuplicadoEnPared(
    habVecina,
    match.paredVecina,
    tipo,
    proy.posicionVisualCm,
    proy.posicionVisualCm + proy.anchoVisualCm,
    altSuelo,
    hueco.altoCm,
    bloquearDibujoPlano,
  );
  if (!hayDuplicado) return false;

  if (habitacionPreferidaId) {
    if (hab.id === habitacionPreferidaId) return false;
    if (habVecina.id === habitacionPreferidaId) return true;
  }

  return hab.id > habVecina.id;
}
