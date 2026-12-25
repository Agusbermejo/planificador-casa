import * as THREE from 'three';
import {
  ElementoArquitectonico,
  Escalera,
  Habitacion,
  InstalacionElectrica,
  Mueble,
  Planta,
  ProyectoCasa,
  Puerta,
  TipoElementoArquitectonico,
  TipoInstalacion,
  Ventana,
  obtenerColorTechoHabitacion,
  obtenerColorZonaTecho,
  obtenerParedSegura,
  resolverAperturaPuerta,
  resolverAperturaVentana,
  resolverConfigSofaL,
  resolverTamanoInstalacion,
} from '../types/casa';
import { getPoligonoMuebleLocal } from './muebles';
import {
  Punto2D,
  SegmentoPared,
  elementoEsVerticalEnPlanta,
  getGeometriaVisualHabitacion,
  obtenerFactorEscalaSegmento,
  obtenerSegmentosParedInterior,
  puntoLocalRealAPlantaVisual,
} from './geometria';
import {
  ParedCompartida,
  detectarParedesCompartidas,
  esHuecoNativoDuplicadoSecundario,
  huecoEnTramoCompartido,
  obtenerHuecosEfectivosHabitacion,
  obtenerParedesCompartidasDePared,
  restarIntervalos,
} from './paredesCompartidas';
import {
  PiezaEscalera,
  PuntoBarandilla3D,
  calcularGeometriaEscalera,
  escalerasSeSolapanEnPlanta,
  obtenerPoligonoHuecoEscaleraRecortado,
} from './escaleras';

export type Alcance3D = 'planta' | 'casa';
export type ModoTechos3D = 'ocultos' | 'semitransparentes' | 'visibles';

export interface OpcionesEscena3D {
  alcance: Alcance3D;
  plantaActivaId: string;
  habitacionSeleccionadaId: string | null;
  muebleSeleccionadoId?: string | null;
  escaleraSeleccionadaId?: string | null;
  modoTechos: ModoTechos3D;
  puertasAbiertas: boolean;
  mostrarInstalaciones: boolean;
  mostrarMuebles: boolean;
  separacionPlantasM: number;
}

export interface ElevacionPlanta3D {
  plantaId: string;
  yBaseM: number;
  alturaLibreM: number;
}

export interface ResultadoEscena3D {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  bounds: THREE.Box3;
  center: THREE.Vector3;
  elevacionesPorPlanta: Map<string, ElevacionPlanta3D>;
}

const CM_TO_M = 0.01;
/** Cada habitación extruye 6 cm hacia su propio interior => 12 cm de tabique limpio entre vecinas sin z-fighting */
const GROSOR_PARED_M = 0.06;
const GROSOR_SUELO_M = 0.04;
const GROSOR_FORJADO_TOTAL_M = 0.25;
const GROSOR_TECHO_M = 0.03;
const ALTURA_PETO_EXTERIOR_CM = 115;

const COLORES_ELEMENTO_3D: Record<TipoElementoArquitectonico, string> = {
  pilar: '#e2e8f0',
  mocheta: '#e5e7eb',
  viga: '#cbd5e1',
  armario_empotrado: '#d8c3a5',
  radiador: '#f8fafc',
  aire_acondicionado: '#f1f5f9',
  escalera: '#cbd5e1',
  otro: '#cbd5e1',
};

const COLORES_INSTALACION_3D: Record<TipoInstalacion, string> = {
  enchufe: '#2563eb',
  interruptor: '#d97706',
  punto_luz: '#eab308',
  toma_tv: '#7c3aed',
  toma_red: '#0891b2',
  termostato: '#059669',
  otro: '#475569',
};

function colorSeguro(hex: string | undefined, fallback: string): THREE.Color {
  try {
    if (hex && /^#[0-9a-fA-F]{3,8}$/.test(hex.trim())) {
      return new THREE.Color(hex.trim());
    }
  } catch {
    // usar fallback
  }
  return new THREE.Color(fallback);
}

/**
 * Crea un THREE.Shape en el plano XY local tal que al rotarlo -PI/2 sobre X,
 * cada vértice (vx, vy) en cm del plano 2D cae exactamente en (vx/100, 0, +vy/100) en 3D
 * y la extrusión +Z apunta hacia +Y (arriba).
 */
function crearShapeDesdePoligono2D(hab: Habitacion, bloquearDibujoPlano = false): THREE.Shape {
  const { vertices } = getGeometriaVisualHabitacion(hab, bloquearDibujoPlano);
  const shape = new THREE.Shape();
  vertices.forEach((v, i) => {
    const sx = v.x * CM_TO_M;
    const sy = -v.y * CM_TO_M;
    if (i === 0) shape.moveTo(sx, sy);
    else shape.lineTo(sx, sy);
  });
  shape.closePath();
  return shape;
}

/**
 * Calcula las cotas verticales de cada planta (en metros) apilando las plantas por `orden`
 * con sus alturas reales + 25 cm de forjado + separación explotada opcional.
 */
export function calcularElevacionesPlantas3D(
  proyecto: ProyectoCasa,
  separacionPlantasM: number,
): Map<string, ElevacionPlanta3D> {
  const ordenadas = [...proyecto.plantas].sort((a, b) => a.orden - b.orden);
  const mapa = new Map<string, ElevacionPlanta3D>();
  let yActual = 0;

  for (const planta of ordenadas) {
    const interiores = planta.habitaciones.filter((h) => !h.esExterior);
    const maxTechoCm =
      interiores.length > 0
        ? Math.max(...interiores.map((h) => h.alturaTechoCm))
        : planta.alturaTechoDefectoCm || 260;
    const alturaLibreM = Math.max(2.0, maxTechoCm * CM_TO_M);
    mapa.set(planta.id, {
      plantaId: planta.id,
      yBaseM: Math.round(yActual * 1000) / 1000,
      alturaLibreM,
    });
    yActual += alturaLibreM + GROSOR_FORJADO_TOTAL_M + Math.max(0, separacionPlantasM);
  }

  return mapa;
}

interface IntervaloPuerta {
  x0: number;
  x1: number;
  h: number;
}

function fusionarIntervalosPuerta(puertas: IntervaloPuerta[]): IntervaloPuerta[] {
  if (puertas.length <= 1) return puertas;
  const ordenadas = [...puertas].sort((a, b) => a.x0 - b.x0);
  const res: IntervaloPuerta[] = [ordenadas[0]];
  for (let i = 1; i < ordenadas.length; i++) {
    const prev = res[res.length - 1];
    const cur = ordenadas[i];
    if (cur.x0 <= prev.x1 + 0.015) {
      prev.x1 = Math.max(prev.x1, cur.x1);
      prev.h = Math.max(prev.h, cur.h);
    } else {
      res.push({ ...cur });
    }
  }
  return res;
}

interface PerfilMuroHueco3D {
  grosorTotalM: number;
  zCentroM: number;
}

function construirMallaParedTramo(
  t0: number,
  t1: number,
  alturaM: number,
  puertasTramo: Puerta[],
  ventanasTramo: Ventana[],
  colorHex: string,
  plantaId: string,
  habId: string,
  zStartM = 0,
  depthM = GROSOR_PARED_M,
): THREE.Mesh | null {
  const largoTramo = t1 - t0;
  if (largoTramo < 0.04 || alturaM < 0.1 || depthM < 0.01) return null;

  const margen = 0.015;
  const puertasRecortadas: IntervaloPuerta[] = [];
  for (const p of puertasTramo) {
    const px0 = Math.max(t0 + margen, p.posicionCm * CM_TO_M);
    const px1 = Math.min(t1 - margen, (p.posicionCm + p.anchoCm) * CM_TO_M);
    const ph = Math.min(alturaM - 0.02, p.altoCm * CM_TO_M);
    if (px1 - px0 > 0.05 && ph > 0.2) {
      puertasRecortadas.push({ x0: px0, x1: px1, h: ph });
    }
  }
  const puertasLimpias = fusionarIntervalosPuerta(puertasRecortadas);

  // Trazar contorno exterior del tramo subiendo alrededor de cada puerta (evita tiras en y=0 y errores Earcut)
  const shape = new THREE.Shape();
  shape.moveTo(t0, 0);
  for (const p of puertasLimpias) {
    shape.lineTo(p.x0, 0);
    shape.lineTo(p.x0, p.h);
    shape.lineTo(p.x1, p.h);
    shape.lineTo(p.x1, 0);
  }
  shape.lineTo(t1, 0);
  shape.lineTo(t1, alturaM);
  shape.lineTo(t0, alturaM);
  shape.closePath();

  // Perforar ventanas como holes reales (THREE.Path)
  for (const v of ventanasTramo) {
    const vx0 = Math.max(t0 + margen, v.posicionCm * CM_TO_M);
    const vx1 = Math.min(t1 - margen, (v.posicionCm + v.anchoCm) * CM_TO_M);
    const vy0 = Math.max(0.02, v.alturaSueloCm * CM_TO_M);
    const vy1 = Math.min(alturaM - 0.02, (v.alturaSueloCm + v.altoCm) * CM_TO_M);
    if (vx1 - vx0 < 0.05 || vy1 - vy0 < 0.05) continue;

    // Evitar colisión de hole con puertas del mismo tramo
    const chocaPuerta = puertasLimpias.some(
      (p) => vx0 < p.x1 + 0.01 && vx1 > p.x0 - 0.01 && vy0 < p.h + 0.01,
    );
    if (chocaPuerta) continue;

    const hole = new THREE.Path();
    hole.moveTo(vx0, vy0);
    hole.lineTo(vx0, vy1);
    hole.lineTo(vx1, vy1);
    hole.lineTo(vx1, vy0);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthM,
    bevelEnabled: false,
  });

  // Acabado mate arquitectónico realista para apreciar los matices con la luz solar
  const mat = new THREE.MeshStandardMaterial({
    color: colorSeguro(colorHex, '#F5F5F0'),
    roughness: 0.94,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = zStartM;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { habitacionId: habId, plantaId };
  return mesh;
}

function construirVentana3D(
  v: Ventana,
  alturaParedM: number,
  perfilMuro?: PerfilMuroHueco3D,
): THREE.Group {
  const grp = new THREE.Group();
  const w = Math.max(0.2, v.anchoCm * CM_TO_M);
  const y0 = Math.max(0.01, v.alturaSueloCm * CM_TO_M);
  const h = Math.max(0.2, Math.min(alturaParedM - y0 - 0.01, v.altoCm * CM_TO_M));
  const x0 = v.posicionCm * CM_TO_M;
  const marco = Math.min(0.045, w * 0.12, h * 0.12);
  const grosorMuro = perfilMuro?.grosorTotalM ?? GROSOR_PARED_M;
  const fondo = grosorMuro + 0.012;
  const zCentro = perfilMuro?.zCentroM ?? GROSOR_PARED_M / 2;

  const matMarco = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.45,
    metalness: 0.15,
  });

  // 4 listones del marco
  const addBar = (bw: number, bh: number, bd: number, cx: number, cy: number, cz = zCentro) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), matMarco);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    grp.add(m);
  };

  addBar(w, marco, fondo, x0 + w / 2, y0 + marco / 2);
  addBar(w, marco, fondo, x0 + w / 2, y0 + h - marco / 2);
  addBar(marco, Math.max(0.05, h - marco * 2), fondo, x0 + marco / 2, y0 + h / 2);
  addBar(marco, Math.max(0.05, h - marco * 2), fondo, x0 + w - marco / 2, y0 + h / 2);

  const ap = resolverAperturaVentana(v);
  const innerW = Math.max(0.08, w - marco * 2);
  const innerH = Math.max(0.08, h - marco * 2);

  if (ap.tipoApertura === 'doble_hoja' || ap.tipoApertura === 'corredera') {
    addBar(marco * 0.7, innerH, fondo * 0.7, x0 + w / 2, y0 + h / 2);
  }

  // Cristal semitransparente que deja pasar la luz solar (castShadow = false)
  const matCristal = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.12,
    depthWrite: false,
  });

  if (ap.tipoApertura === 'corredera') {
    const pW = innerW * 0.52;
    const g1 = new THREE.Mesh(new THREE.BoxGeometry(pW, innerH, 0.01), matCristal);
    g1.position.set(x0 + marco + pW / 2, y0 + h / 2, zCentro - 0.01);
    const g2 = new THREE.Mesh(new THREE.BoxGeometry(pW, innerH, 0.01), matCristal);
    g2.position.set(x0 + w - marco - pW / 2, y0 + h / 2, zCentro + 0.01);
    grp.add(g1, g2);
  } else {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(innerW, innerH, 0.012), matCristal);
    glass.position.set(x0 + w / 2, y0 + h / 2, zCentro);
    grp.add(glass);
  }

  return grp;
}

function construirPuerta3D(
  p: Puerta,
  alturaParedM: number,
  puertasAbiertas: boolean,
  perfilMuro?: PerfilMuroHueco3D,
): THREE.Group {
  const grp = new THREE.Group();
  const w = Math.max(0.35, p.anchoCm * CM_TO_M);
  const h = Math.max(0.5, Math.min(alturaParedM - 0.01, p.altoCm * CM_TO_M));
  const x0 = p.posicionCm * CM_TO_M;
  const marco = Math.min(0.045, w * 0.1);
  const grosorMuro = perfilMuro?.grosorTotalM ?? GROSOR_PARED_M;
  const fondo = grosorMuro + 0.014;
  const zCentro = perfilMuro?.zCentroM ?? GROSOR_PARED_M / 2;

  const ap = resolverAperturaPuerta(p);
  const esCristalera = ap.tipoApertura === 'corredera' && w >= 1.35;

  const matMarco = new THREE.MeshStandardMaterial({
    color: esCristalera ? '#94a3b8' : '#e7dfd3',
    roughness: 0.55,
    metalness: esCristalera ? 0.2 : 0.04,
  });

  // Marco de 3 piezas (jambas + dintel)
  const jambaH = Math.max(0.2, h - marco);
  const jIzq = new THREE.Mesh(new THREE.BoxGeometry(marco, jambaH, fondo), matMarco);
  jIzq.position.set(x0 + marco / 2, jambaH / 2, zCentro);
  jIzq.castShadow = true;
  jIzq.receiveShadow = true;

  const jDer = new THREE.Mesh(new THREE.BoxGeometry(marco, jambaH, fondo), matMarco);
  jDer.position.set(x0 + w - marco / 2, jambaH / 2, zCentro);
  jDer.castShadow = true;
  jDer.receiveShadow = true;

  const dintel = new THREE.Mesh(new THREE.BoxGeometry(w, marco, fondo), matMarco);
  dintel.position.set(x0 + w / 2, h - marco / 2, zCentro);
  dintel.castShadow = true;
  dintel.receiveShadow = true;

  grp.add(jIzq, jDer, dintel);

  // Umbral a ras de suelo en tabiques compartidos anchos para evitar rendijas entre suelos vecinos
  if (grosorMuro > 0.09) {
    const umbral = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, grosorMuro), matMarco);
    umbral.position.set(x0 + w / 2, -0.01, zCentro);
    umbral.receiveShadow = true;
    grp.add(umbral);
  }

  const innerW = Math.max(0.2, w - marco * 2);
  const innerH = Math.max(0.4, h - marco - 0.008);
  const grosorHoja = 0.036;

  const matHoja = new THREE.MeshStandardMaterial({
    color: esCristalera ? '#cbd5e1' : '#d6c1a3',
    roughness: 0.62,
    metalness: 0.05,
  });
  const matManilla = new THREE.MeshStandardMaterial({
    color: '#64748b',
    roughness: 0.3,
    metalness: 0.75,
  });

  const crearPanelHoja = (panelW: number, manillaEnDerecha: boolean): THREE.Group => {
    const panel = new THREE.Group();
    if (esCristalera) {
      // Hoja acristalada con bastidor fino (ideal para balconeras/correderas de terraza)
      const b = 0.05;
      const top = new THREE.Mesh(new THREE.BoxGeometry(panelW, b, grosorHoja), matHoja);
      top.position.set(0, innerH / 2 - b / 2, 0);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(panelW, b * 1.4, grosorHoja), matHoja);
      bot.position.set(0, -innerH / 2 + b * 0.7, 0);
      const left = new THREE.Mesh(new THREE.BoxGeometry(b, innerH, grosorHoja), matHoja);
      left.position.set(-panelW / 2 + b / 2, 0, 0);
      const right = new THREE.Mesh(new THREE.BoxGeometry(b, innerH, grosorHoja), matHoja);
      right.position.set(panelW / 2 - b / 2, 0, 0);
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.26,
        roughness: 0.08,
        depthWrite: false,
      });
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.05, panelW - b * 2), Math.max(0.1, innerH - b * 2.4), 0.01),
        glassMat,
      );
      panel.add(top, bot, left, right, glass);
    } else {
      const hoja = new THREE.Mesh(new THREE.BoxGeometry(panelW, innerH, grosorHoja), matHoja);
      hoja.castShadow = true;
      hoja.receiveShadow = true;
      panel.add(hoja);
    }

    // Manilla discreta a 100 cm del suelo
    const manillaX = manillaEnDerecha ? panelW / 2 - 0.07 : -panelW / 2 + 0.07;
    const manillaY = Math.min(innerH / 2 - 0.15, 1.0 - innerH / 2);
    const manilla = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, grosorHoja + 0.045), matManilla);
    manilla.position.set(manillaX, manillaY, 0);
    panel.add(manilla);

    return panel;
  };

  const anguloRad = puertasAbiertas ? Math.PI / 4 : 0; // 45° entreabierta

  if (ap.tipoApertura === 'corredera') {
    const hojaW = innerW * 0.52;
    const desl = puertasAbiertas ? innerW * 0.36 : 0;
    const dirIzq = ap.deslizamientoCorredera === 'derecha' ? 0 : desl;
    const dirDer = ap.deslizamientoCorredera === 'izquierda' ? 0 : desl;

    const p1 = crearPanelHoja(hojaW, true);
    p1.position.set(
      x0 + marco + hojaW / 2 + (ap.deslizamientoCorredera === 'izquierda' ? dirIzq : 0),
      innerH / 2 + 0.004,
      zCentro - 0.012,
    );

    const p2 = crearPanelHoja(hojaW, false);
    p2.position.set(
      x0 + w - marco - hojaW / 2 - (ap.deslizamientoCorredera === 'derecha' ? dirDer : 0),
      innerH / 2 + 0.004,
      zCentro + 0.012,
    );

    if (ap.deslizamientoCorredera === 'doble' && puertasAbiertas) {
      p1.position.x = x0 + marco + hojaW / 2 - desl * 0.45;
      p2.position.x = x0 + w - marco - hojaW / 2 + desl * 0.45;
    }

    grp.add(p1, p2);
  } else if (ap.tipoApertura === 'doble_hoja') {
    const halfW = innerW / 2 - 0.004;
    const rotIzq = ap.sentidoApertura === 'interior' ? -anguloRad : anguloRad;
    const rotDer = ap.sentidoApertura === 'interior' ? anguloRad : -anguloRad;

    const pivIzq = new THREE.Group();
    pivIzq.position.set(x0 + marco, innerH / 2 + 0.004, zCentro);
    const panelIzq = crearPanelHoja(halfW, true);
    panelIzq.position.set(halfW / 2, 0, 0);
    pivIzq.add(panelIzq);
    pivIzq.rotation.y = rotIzq;

    const pivDer = new THREE.Group();
    pivDer.position.set(x0 + w - marco, innerH / 2 + 0.004, zCentro);
    const panelDer = crearPanelHoja(halfW, false);
    panelDer.position.set(-halfW / 2, 0, 0);
    pivDer.add(panelDer);
    pivDer.rotation.y = rotDer;

    grp.add(pivIzq, pivDer);
  } else {
    // 1 hoja abatible respetando ladoBisagra y sentidoApertura
    const piv = new THREE.Group();
    if (ap.ladoBisagra === 'izquierda') {
      piv.position.set(x0 + marco, innerH / 2 + 0.004, zCentro);
      const panel = crearPanelHoja(innerW, true);
      panel.position.set(innerW / 2, 0, 0);
      piv.add(panel);
      // En local +Z interior: rotY negativo gira +X hacia +Z; positivo gira +X hacia -Z
      piv.rotation.y = ap.sentidoApertura === 'interior' ? -anguloRad : anguloRad;
    } else {
      piv.position.set(x0 + w - marco, innerH / 2 + 0.004, zCentro);
      const panel = crearPanelHoja(innerW, false);
      panel.position.set(-innerW / 2, 0, 0);
      piv.add(panel);
      // En local +Z interior: rotY positivo gira -X hacia +Z; negativo gira -X hacia -Z
      piv.rotation.y = ap.sentidoApertura === 'interior' ? anguloRad : -anguloRad;
    }
    grp.add(piv);
  }

  return grp;
}

function construirElemento3D(
  hab: Habitacion,
  el: ElementoArquitectonico,
  yBaseM: number,
  plantaId: string,
  bloquearDibujoPlano = false,
): THREE.Group {
  const grp = new THREE.Group();
  const isV = elementoEsVerticalEnPlanta(hab, el);
  const wReal = isV ? el.fondoCm : el.anchoCm;
  const hReal = isV ? el.anchoCm : el.fondoCm;
  const p0 = puntoLocalRealAPlantaVisual(hab, el.x, el.y, bloquearDibujoPlano);
  const p1 = puntoLocalRealAPlantaVisual(hab, el.x + wReal, el.y + hReal, bloquearDibujoPlano);
  const x0M = Math.min(p0.x, p1.x) * CM_TO_M;
  const z0M = Math.min(p0.y, p1.y) * CM_TO_M;
  const dimX = Math.max(0.05, Math.abs(p1.x - p0.x) * CM_TO_M);
  const dimZ = Math.max(0.05, Math.abs(p1.y - p0.y) * CM_TO_M);
  const dimY = Math.max(0.05, el.altoCm * CM_TO_M);

  const cx = x0M + dimX / 2;
  const cy = yBaseM + el.alturaSueloCm * CM_TO_M + dimY / 2;
  const cz = z0M + dimZ / 2;

  const baseColor = COLORES_ELEMENTO_3D[el.tipo] ?? '#cbd5e1';
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: el.tipo === 'armario_empotrado' ? 0.68 : 0.78,
    metalness: el.tipo === 'radiador' || el.tipo === 'aire_acondicionado' ? 0.2 : 0.03,
  });

  if (el.tipo === 'escalera') {
    // Peldaños escalonados discretos a lo largo del eje más largo
    const numPeldanos = 10;
    const largoEnX = dimX >= dimZ;
    for (let i = 0; i < numPeldanos; i++) {
      const frac = (i + 1) / numPeldanos;
      const pH = dimY * frac;
      const pasoX = largoEnX ? dimX / numPeldanos : dimX;
      const pasoZ = largoEnX ? dimZ : dimZ / numPeldanos;
      const m = new THREE.Mesh(new THREE.BoxGeometry(pasoX, pH, pasoZ), mat);
      const px = largoEnX ? x0M + pasoX * (i + 0.5) : cx;
      const pz = largoEnX ? cz : z0M + pasoZ * (i + 0.5);
      m.position.set(px, yBaseM + el.alturaSueloCm * CM_TO_M + pH / 2, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { habitacionId: hab.id, plantaId };
      grp.add(m);
    }
    return grp;
  }

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(dimX, dimY, dimZ), mat);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { habitacionId: hab.id, plantaId };
  grp.add(mesh);

  // Detalle sutil de junta vertical en armarios empotrados
  if (el.tipo === 'armario_empotrado') {
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(dimX, dimY, dimZ));
    const lineMat = new THREE.LineBasicMaterial({ color: '#9a8468', transparent: true, opacity: 0.5 });
    const wire = new THREE.LineSegments(edges, lineMat);
    wire.position.set(cx, cy, cz);
    grp.add(wire);
  }

  return grp;
}

function construirInstalacionPared3D(
  inst: InstalacionElectrica,
  zCaraInteriorM = GROSOR_PARED_M,
): THREE.Group {
  const grp = new THREE.Group();
  const { anchoCm, altoCm } = resolverTamanoInstalacion(inst);
  const w = Math.max(0.05, anchoCm * CM_TO_M);
  const h = Math.max(0.05, altoCm * CM_TO_M);
  const x = inst.posicionCm * CM_TO_M;
  const y = inst.alturaSueloCm * CM_TO_M;

  const placa = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.014),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }),
  );
  placa.position.set(x, y, zCaraInteriorM + 0.007);

  const centro = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.55, h * 0.55, 0.006),
    new THREE.MeshStandardMaterial({
      color: COLORES_INSTALACION_3D[inst.tipo] ?? '#334155',
      roughness: 0.35,
    }),
  );
  centro.position.set(x, y, zCaraInteriorM + 0.015);

  grp.add(placa, centro);
  return grp;
}

function construirMueble3D(
  hab: Habitacion,
  m: Mueble,
  yBaseM: number,
  plantaId: string,
  seleccionado: boolean,
  bloquearDibujoPlano = false,
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `mueble-${m.id}`;

  const w = Math.max(0.1, m.anchoCm * CM_TO_M);
  const d = Math.max(0.1, m.fondoCm * CM_TO_M);
  const h = Math.max(0.05, m.altoCm * CM_TO_M);
  const cx = (hab.x + m.xCm + m.anchoCm / 2) * CM_TO_M;
  const cz = (hab.y + m.yCm + m.fondoCm / 2) * CM_TO_M;
  const cyBase = yBaseM + m.elevacionSueloCm * CM_TO_M;

  grp.position.set(cx, cyBase, cz);
  // Sentido horario en planta 2D (+X derecha, +Z abajo) corresponde a -rotacionGrados sobre +Y
  grp.rotation.y = -((m.rotacionGrados || 0) * Math.PI) / 180;

  const baseColor = colorSeguro(m.colorHex, '#C8A98A');
  const matPrincipal = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: m.categoria === 'electrodomestico' ? 0.35 : 0.78,
    metalness: m.categoria === 'electrodomestico' ? 0.25 : 0.03,
    emissive: seleccionado ? new THREE.Color('#0284c7') : new THREE.Color('#000000'),
    emissiveIntensity: seleccionado ? 0.14 : 0,
  });
  const matOscuro = new THREE.MeshStandardMaterial({
    color: baseColor.clone().multiplyScalar(0.75),
    roughness: 0.82,
    metalness: 0.04,
  });
  const matBlanco = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.9,
    metalness: 0,
  });
  const matMetal = new THREE.MeshStandardMaterial({
    color: '#64748b',
    roughness: 0.35,
    metalness: 0.7,
  });

  const userData = { habitacionId: hab.id, plantaId, muebleId: m.id };
  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.015, bw), Math.max(0.015, bh), Math.max(0.015, bd)),
      mat,
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = userData;
    grp.add(mesh);
    return mesh;
  };

  switch (m.categoria) {
    case 'cama': {
      const pataH = Math.min(0.14, h * 0.24);
      const baseH = Math.min(0.16, h * 0.28);
      const colchonH = Math.max(0.16, h - pataH - baseH);
      const cabeceroH = Math.max(h + 0.45, 0.98);
      const cabD = Math.min(0.08, d * 0.06);
      // Somier / estructura
      addBox(w, baseH, d - cabD, 0, pataH + baseH / 2, cabD / 2, matOscuro);
      // 4 patas cortas
      const pw = 0.06;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(pw, pataH, pw, sx * (w / 2 - pw), pataH / 2, sz * (d / 2 - pw), matOscuro);
        }
      }
      // Cabecero en -Z
      addBox(w, cabeceroH, cabD, 0, cabeceroH / 2, -d / 2 + cabD / 2, matOscuro);
      // Colchón blanco
      addBox(
        w - 0.04,
        colchonH,
        d - cabD - 0.04,
        0,
        pataH + baseH + colchonH / 2,
        cabD / 2,
        matBlanco,
      );
      // Manta / edredón a los pies en colorHex
      const mantaD = (d - cabD) * 0.56;
      addBox(
        w - 0.02,
        colchonH * 0.3,
        mantaD,
        0,
        pataH + baseH + colchonH + colchonH * 0.1,
        d / 2 - mantaD / 2 - 0.01,
        matPrincipal,
      );
      // Almohada(s)
      const almY = pataH + baseH + colchonH + 0.065;
      const almZ = -d / 2 + cabD + Math.min(0.24, d * 0.15);
      if (w >= 1.15) {
        addBox(w * 0.4, 0.12, Math.min(0.36, d * 0.18), -w * 0.23, almY, almZ, matBlanco);
        addBox(w * 0.4, 0.12, Math.min(0.36, d * 0.18), w * 0.23, almY, almZ, matBlanco);
      } else {
        addBox(w * 0.72, 0.12, Math.min(0.34, d * 0.18), 0, almY, almZ, matBlanco);
      }
      break;
    }

    case 'sofa': {
      const cfgSofa = resolverConfigSofaL(m);
      if (cfgSofa.esL) {
        const fp = cfgSofa.fondoBrazoPrincipalCm * CM_TO_M;
        const as = cfgSofa.anchoBrazoSecundarioCm * CM_TO_M;
        const saliente = Math.max(0.18, d - fp);
        const esIzq = cfgSofa.ladoBrazoL === 'izquierda';

        const pataH = Math.min(0.09, h * 0.12);
        const baseH = h * 0.32;
        const cojinH = Math.min(0.12, h * 0.16);
        const backD = Math.min(0.22, fp * 0.24, as * 0.24);
        const armW = Math.min(0.17, fp * 0.2, as * 0.2);
        const armH = Math.max(pataH + baseH + 0.12, h * 0.72);
        const backH = Math.max(0.3, h - pataH);

        // 1. Patas discretas en las 6 esquinas reales del polígono en L
        const inset = 0.06;
        const xLatExt = esIzq ? -w / 2 + inset : w / 2 - inset;
        const xLatInt = esIzq ? -w / 2 + as - inset : w / 2 - as + inset;
        const xPpalExt = esIzq ? w / 2 - inset : -w / 2 + inset;
        const patasCoords: [number, number][] = [
          [xLatExt, -d / 2 + inset],
          [xPpalExt, -d / 2 + inset],
          [xPpalExt, -d / 2 + fp - inset],
          [xLatInt, -d / 2 + fp - inset],
          [xLatInt, d / 2 - inset],
          [xLatExt, d / 2 - inset],
        ];
        for (const [px, pz] of patasCoords) {
          addBox(0.045, pataH, 0.045, px, pataH / 2, pz, matOscuro);
        }

        // 2. Dos módulos de base disjuntos (sin solapamiento)
        const baseY = pataH + baseH / 2;
        const zPpal = -d / 2 + fp / 2;
        const xLatCentro = esIzq ? -w / 2 + as / 2 : w / 2 - as / 2;
        const zSaliente = -d / 2 + fp + saliente / 2;
        addBox(w, baseH, fp, 0, baseY, zPpal, matOscuro);
        addBox(as, baseH, saliente, xLatCentro, baseY, zSaliente, matOscuro);

        // 3. Respaldo trasero principal continuo
        const backY = pataH + backH / 2;
        addBox(w, backH, backD, 0, backY, -d / 2 + backD / 2, matOscuro);

        // 4. Respaldo lateral y reposabrazos según Rinconera vs Chaise longue
        const armY = pataH + (armH - pataH) / 2;
        const xArmPpal = esIzq ? w / 2 - armW / 2 : -w / 2 + armW / 2;
        // Reposabrazos en el extremo libre del brazo principal
        addBox(
          armW,
          armH - pataH,
          Math.max(0.12, fp - backD),
          xArmPpal,
          armY,
          -d / 2 + backD + (fp - backD) / 2,
          matOscuro,
        );

        if (cfgSofa.respaldoEnBrazoL) {
          // Rinconera: respaldo continuo en el brazo lateral (empalmado sin solapar tras backD)
          const xBackLat = esIzq ? -w / 2 + backD / 2 : w / 2 - backD / 2;
          addBox(
            backD,
            backH,
            Math.max(0.15, d - backD),
            xBackLat,
            backY,
            -d / 2 + backD + (d - backD) / 2,
            matOscuro,
          );
          // Reposabrazos en la punta frontal del brazo lateral
          const xArmPunta = esIzq ? -w / 2 + backD + (as - backD) / 2 : w / 2 - backD - (as - backD) / 2;
          addBox(
            Math.max(0.12, as - backD),
            armH - pataH,
            armW,
            xArmPunta,
            armY,
            d / 2 - armW / 2,
            matOscuro,
          );
        } else {
          // Chaise longue: brazo lateral abierto con reposabrazos corto junto al respaldo
          const xArmChaise = esIzq ? -w / 2 + armW / 2 : w / 2 - armW / 2;
          addBox(
            armW,
            armH - pataH,
            Math.max(0.12, fp - backD),
            xArmChaise,
            armY,
            -d / 2 + backD + (fp - backD) / 2,
            matOscuro,
          );
        }

        // 5. Cojines de asiento con separación sutil
        const cojinY = pataH + baseH + cojinH / 2;
        const gap = 0.02;
        const seatDepthPpal = Math.max(0.15, fp - backD - gap);
        const zSeatPpal = -d / 2 + backD + gap / 2 + seatDepthPpal / 2;

        // Cojín de esquina / cabecera de chaise longue
        const lateralOcupado = cfgSofa.respaldoEnBrazoL ? backD : armW;
        const esquinaW = Math.max(0.15, as - lateralOcupado - gap);
        const xEsquina = esIzq
          ? -w / 2 + lateralOcupado + gap / 2 + esquinaW / 2
          : w / 2 - lateralOcupado - gap / 2 - esquinaW / 2;
        addBox(esquinaW, cojinH, seatDepthPpal, xEsquina, cojinY, zSeatPpal, matPrincipal);

        // Cojines del tramo libre del brazo principal
        const anchoLibrePpal = Math.max(0.15, w - as - armW - gap);
        const numCojPpal = anchoLibrePpal >= 1.7 ? 3 : anchoLibrePpal >= 1.05 ? 2 : 1;
        const cojPpalW = (anchoLibrePpal - gap * (numCojPpal - 1)) / numCojPpal;
        const xStartPpal = esIzq ? -w / 2 + as + gap / 2 : -w / 2 + armW + gap / 2;
        for (let i = 0; i < numCojPpal; i++) {
          const cxC = xStartPpal + i * (cojPpalW + gap) + cojPpalW / 2;
          addBox(cojPpalW, cojinH, seatDepthPpal, cxC, cojinY, zSeatPpal, matPrincipal);
        }

        // Cojines del tramo saliente del brazo lateral
        const xCojLat = cfgSofa.respaldoEnBrazoL
          ? esIzq
            ? -w / 2 + backD + gap / 2 + (as - backD - gap) / 2
            : w / 2 - backD - gap / 2 - (as - backD - gap) / 2
          : xLatCentro;
        const wCojLat = cfgSofa.respaldoEnBrazoL
          ? Math.max(0.15, as - backD - gap)
          : Math.max(0.15, as - 0.02);
        const lenSalienteLibre = cfgSofa.respaldoEnBrazoL
          ? Math.max(0.15, saliente - armW - gap)
          : Math.max(0.15, saliente - gap);

        if (cfgSofa.respaldoEnBrazoL) {
          const numCojLat = lenSalienteLibre >= 1.1 ? 2 : 1;
          const cojLatD = (lenSalienteLibre - gap * (numCojLat - 1)) / numCojLat;
          const zStartLat = -d / 2 + fp + gap / 2;
          for (let i = 0; i < numCojLat; i++) {
            const czC = zStartLat + i * (cojLatD + gap) + cojLatD / 2;
            addBox(wCojLat, cojinH, cojLatD, xCojLat, cojinY, czC, matPrincipal);
          }
        } else {
          // Tumbona larga continua para chaise longue
          addBox(
            wCojLat,
            cojinH,
            lenSalienteLibre,
            xCojLat,
            cojinY,
            -d / 2 + fp + gap / 2 + lenSalienteLibre / 2,
            matPrincipal,
          );
        }
        break;
      }

      const seatH = h * 0.44;
      const armW = Math.min(0.18, w * 0.12);
      const backD = Math.min(0.22, d * 0.26);
      // Base asiento
      addBox(w - armW * 2, seatH, d - backD, 0, seatH / 2, backD / 2, matPrincipal);
      // Respaldo en -Z
      addBox(w, h, backD, 0, h / 2, -d / 2 + backD / 2, matOscuro);
      // Brazos laterales
      const armH = h * 0.72;
      addBox(armW, armH, d, -w / 2 + armW / 2, armH / 2, 0, matOscuro);
      addBox(armW, armH, d, w / 2 - armW / 2, armH / 2, 0, matOscuro);
      // Cojines de asiento
      const numCoj = w >= 1.8 ? 3 : w >= 1.2 ? 2 : 1;
      const cojW = (w - armW * 2 - 0.03 * (numCoj + 1)) / numCoj;
      for (let i = 0; i < numCoj; i++) {
        const cxC = -((w - armW * 2) / 2) + 0.03 * (i + 1) + cojW * (i + 0.5);
        addBox(cojW, 0.1, d - backD - 0.04, cxC, seatH + 0.045, backD / 2 + 0.01, matPrincipal);
      }
      break;
    }

    case 'comoda':
    case 'mesilla': {
      const zocalo = 0.05;
      addBox(w, h - 0.03, d - 0.02, 0, (h - 0.03) / 2, -0.01, matPrincipal);
      // Tapa superior
      addBox(w + 0.01, 0.03, d, 0, h - 0.015, 0, matOscuro);
      // Frentes de cajones en +Z
      const numCaj = m.categoria === 'mesilla' ? 2 : h >= 0.9 ? 4 : 3;
      const usableH = Math.max(0.2, h - zocalo - 0.04);
      const cajH = usableH / numCaj - 0.012;
      for (let i = 0; i < numCaj; i++) {
        const cyC = zocalo + (usableH / numCaj) * (i + 0.5);
        addBox(w - 0.04, cajH, 0.02, 0, cyC, d / 2 - 0.01, matPrincipal);
        addBox(Math.min(0.14, w * 0.25), 0.016, 0.022, 0, cyC, d / 2 + 0.008, matMetal);
      }
      break;
    }

    case 'armario': {
      addBox(w, h, d - 0.022, 0, h / 2, -0.011, matPrincipal);
      const numPuertas = Math.max(2, Math.min(4, Math.round(w / 0.55)));
      const pW = (w - 0.01 * (numPuertas + 1)) / numPuertas;
      for (let i = 0; i < numPuertas; i++) {
        const px = -w / 2 + 0.01 * (i + 1) + pW * (i + 0.5);
        addBox(pW, h - 0.06, 0.02, px, h / 2, d / 2 - 0.01, matPrincipal);
        const tirX = i % 2 === 0 ? px + pW / 2 - 0.05 : px - pW / 2 + 0.05;
        addBox(0.016, 0.22, 0.025, tirX, Math.min(h * 0.5, 1.1), d / 2 + 0.008, matMetal);
      }
      break;
    }

    case 'mesa':
    case 'escritorio': {
      const tabH = Math.min(0.045, h * 0.12);
      const pataW = 0.05;
      const pataH = Math.max(0.1, h - tabH);
      // Tablero superior
      addBox(w, tabH, d, 0, h - tabH / 2, 0, matPrincipal);
      // 4 patas
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(
            pataW,
            pataH,
            pataW,
            sx * (w / 2 - pataW),
            pataH / 2,
            sz * (d / 2 - pataW),
            matOscuro,
          );
        }
      }
      // Cajonera lateral en escritorio si es suficientemente ancho
      if (m.categoria === 'escritorio' && w >= 1.1) {
        const cajW = Math.min(0.4, w * 0.3);
        addBox(cajW, pataH * 0.85, d - 0.06, w / 2 - cajW / 2 - 0.03, pataH * 0.5, 0, matOscuro);
      }
      break;
    }

    case 'silla': {
      const seatY = h * 0.52;
      const pataW = 0.035;
      addBox(w, 0.04, d, 0, seatY, 0, matPrincipal);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(pataW, seatY, pataW, sx * (w / 2 - pataW), seatY / 2, sz * (d / 2 - pataW), matOscuro);
        }
      }
      addBox(w, h - seatY, 0.04, 0, seatY + (h - seatY) / 2, -d / 2 + 0.02, matOscuro);
      break;
    }

    case 'estanteria': {
      const esp = 0.028;
      // Laterales + trasera
      addBox(esp, h, d, -w / 2 + esp / 2, h / 2, 0, matOscuro);
      addBox(esp, h, d, w / 2 - esp / 2, h / 2, 0, matOscuro);
      addBox(w, h, 0.015, 0, h / 2, -d / 2 + 0.008, matOscuro);
      // Baldas horizontales cada ~35 cm
      const numBaldas = Math.max(2, Math.round(h / 0.35) + 1);
      for (let i = 0; i < numBaldas; i++) {
        const by = (h - esp) * (i / Math.max(1, numBaldas - 1)) + esp / 2;
        addBox(w - esp * 2, esp, d - 0.02, 0, by, 0.005, matPrincipal);
      }
      break;
    }

    case 'mueble_tv': {
      const pataH = Math.min(0.12, h * 0.25);
      const bodyH = Math.max(0.15, h - pataH);
      addBox(w, bodyH, d, 0, pataH + bodyH / 2, 0, matPrincipal);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(0.04, pataH, 0.04, sx * (w / 2 - 0.06), pataH / 2, sz * (d / 2 - 0.06), matMetal);
        }
      }
      // Nicho oscuro central en +Z
      addBox(w * 0.38, bodyH * 0.6, 0.02, 0, pataH + bodyH / 2, d / 2 - 0.005, matOscuro);
      break;
    }

    case 'electrodomestico': {
      addBox(w, h, d, 0, h / 2, 0, matPrincipal);
      // Línea horizontal de puerta superior/inferior + tiradores
      const divY = h * 0.38;
      addBox(w + 0.006, 0.014, 0.012, 0, divY, d / 2, matMetal);
      addBox(0.018, 0.24, 0.025, w / 2 - 0.06, divY + 0.22, d / 2 + 0.012, matMetal);
      addBox(0.018, 0.16, 0.025, w / 2 - 0.06, divY - 0.16, d / 2 + 0.012, matMetal);
      break;
    }

    default: {
      addBox(w, h, d, 0, h / 2, 0, matPrincipal);
      break;
    }
  }

  // Contorno celeste visible cuando el mueble está seleccionado (respetando 6 vértices en sofá L)
  if (seleccionado) {
    const cfgSel = resolverConfigSofaL(m);
    if (cfgSel.esL) {
      const poly2D = getPoligonoMuebleLocal(m);
      const lineMat = new THREE.LineBasicMaterial({ color: '#0284c7' });
      const ptsBot = poly2D.map((p) => new THREE.Vector3(p.x * CM_TO_M, 0.015, p.y * CM_TO_M));
      const ptsTop = poly2D.map((p) => new THREE.Vector3(p.x * CM_TO_M, h + 0.015, p.y * CM_TO_M));
      grp.add(
        new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ptsBot), lineMat),
        new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ptsTop), lineMat),
      );
    } else {
      const selBox = new THREE.BoxGeometry(w + 0.03, h + 0.03, d + 0.03);
      const edges = new THREE.EdgesGeometry(selBox);
      selBox.dispose();
      const lineMat = new THREE.LineBasicMaterial({ color: '#0284c7' });
      const wire = new THREE.LineSegments(edges, lineMat);
      wire.position.set(0, h / 2, 0);
      grp.add(wire);
    }
  }

  if (!bloquearDibujoPlano || !hab.geometriaDibujo) {
    return grp;
  }

  // Con el dibujo bloqueado: envolver en outerGrp con escala horizontal (sx, 1, sy)
  // manteniendo la altura vertical Y estrictamente 1:1 real.
  const rad = ((m.rotacionGrados || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cxLocal = m.xCm + m.anchoCm / 2;
  const cyLocal = m.yCm + m.fondoCm / 2;
  const hw = m.anchoCm / 2;
  const hh = m.fondoCm / 2;
  const cornersLocal = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  let rMinX = Infinity;
  let rMaxX = -Infinity;
  let rMinY = Infinity;
  let rMaxY = -Infinity;
  for (const c of cornersLocal) {
    const rx = cxLocal + c.x * cos - c.y * sin;
    const ry = cyLocal + c.x * sin + c.y * cos;
    if (rx < rMinX) rMinX = rx;
    if (rx > rMaxX) rMaxX = rx;
    if (ry < rMinY) rMinY = ry;
    if (ry > rMaxY) rMaxY = ry;
  }
  const vMin = puntoLocalRealAPlantaVisual(hab, rMinX, rMinY, true);
  const vMax = puntoLocalRealAPlantaVisual(hab, rMaxX, rMaxY, true);
  const cxVis = ((vMin.x + vMax.x) / 2) * CM_TO_M;
  const czVis = ((vMin.y + vMax.y) / 2) * CM_TO_M;
  const sx = Math.max(0.05, Math.abs(vMax.x - vMin.x) / Math.max(1, rMaxX - rMinX));
  const sy = Math.max(0.05, Math.abs(vMax.y - vMin.y) / Math.max(1, rMaxY - rMinY));

  grp.position.set(0, 0, 0);
  const outerGrp = new THREE.Group();
  outerGrp.name = `mueble-${m.id}`;
  outerGrp.position.set(cxVis, cyBase, czVis);
  outerGrp.scale.set(sx, 1, sy);
  outerGrp.add(grp);
  return outerGrp;
}

function agregarHuecoEscaleraAShape(
  shape: THREE.Shape,
  hab: Habitacion,
  poligonoLocalReal: Punto2D[],
  bloquearDibujoPlano: boolean,
  insetCm = 6,
): void {
  const rec = obtenerPoligonoHuecoEscaleraRecortado(hab, poligonoLocalReal, insetCm);
  if (!rec || rec.length < 3) return;

  const ptsVis = rec.map((p) => {
    const pv = puntoLocalRealAPlantaVisual(hab, p.x, p.y, bloquearDibujoPlano);
    return new THREE.Vector2(pv.x * CM_TO_M, -pv.y * CM_TO_M);
  });

  // Garantizar winding opuesto al contorno exterior para Earcut
  const outerPts = shape.getPoints();
  const outerCW = THREE.ShapeUtils.isClockWise(outerPts);
  const holeCW = THREE.ShapeUtils.isClockWise(ptsVis);
  const ordered = outerCW === holeCW ? [...ptsVis].reverse() : ptsVis;

  const hole = new THREE.Path();
  ordered.forEach((pt, idx) => {
    if (idx === 0) hole.moveTo(pt.x, pt.y);
    else hole.lineTo(pt.x, pt.y);
  });
  hole.closePath();
  shape.holes.push(hole);
}

function construirBarandillas3D(
  hab: Habitacion,
  puntos: PuntoBarandilla3D[],
  alturaDesnivelM: number,
  yBaseM: number,
  modoAltura: 'sube' | 'baja_directa' | 'baja_mixta',
  matBarandilla: THREE.Material,
  bloquearDibujoPlano: boolean,
  userData: Record<string, string>,
): THREE.Group {
  const grp = new THREE.Group();
  if (puntos.length < 2) return grp;

  const alturaPasamanos = 0.9;
  const puntos3D: THREE.Vector3[] = puntos.map((p) => {
    const pv = puntoLocalRealAPlantaVisual(hab, p.x, p.y, bloquearDibujoPlano);
    const yRel =
      modoAltura === 'sube'
        ? p.fraccionElevacion * alturaDesnivelM
        : modoAltura === 'baja_directa'
          ? -p.fraccionElevacion * alturaDesnivelM
          : -(1 - p.fraccionElevacion) * alturaDesnivelM;
    return new THREE.Vector3(pv.x * CM_TO_M, yBaseM + yRel, pv.y * CM_TO_M);
  });

  const upVec = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < puntos3D.length - 1; i++) {
    const a = puntos3D[i];
    const b = puntos3D[i + 1];
    const dist = a.distanceTo(b);
    if (dist < 0.05) continue;

    // Balaustres intermedios cada ~0.55 m
    const numPostes = Math.max(1, Math.round(dist / 0.55));
    for (let k = 0; k <= numPostes; k++) {
      if (i > 0 && k === 0) continue;
      const t = k / numPostes;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      const pz = a.z + (b.z - a.z) * t;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, alturaPasamanos, 0.032),
        matBarandilla,
      );
      post.position.set(px, py + alturaPasamanos / 2, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      post.userData = userData;
      grp.add(post);
    }

    // Pasamanos continuo inclinado orientado entre extremos
    const topA = new THREE.Vector3(a.x, a.y + alturaPasamanos, a.z);
    const topB = new THREE.Vector3(b.x, b.y + alturaPasamanos, b.z);
    const dir = new THREE.Vector3().subVectors(topB, topA);
    const railLen = dir.length();
    if (railLen > 0.04) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.046, railLen + 0.02, 0.046),
        matBarandilla,
      );
      rail.position.addVectors(topA, topB).multiplyScalar(0.5);
      rail.quaternion.setFromUnitVectors(upVec, dir.clone().normalize());
      rail.castShadow = true;
      rail.receiveShadow = true;
      rail.userData = userData;
      grp.add(rail);
    }
  }

  return grp;
}

function construirTramoEscalera3D(
  hab: Habitacion,
  piezas: PiezaEscalera[],
  alturaDesnivelM: number,
  yBaseM: number,
  modoAltura: 'sube' | 'baja_directa' | 'baja_mixta',
  matPeldano: THREE.Material,
  bloquearDibujoPlano: boolean,
  userData: Record<string, string>,
): THREE.Group {
  const grp = new THREE.Group();
  const n = Math.max(1, piezas.length);
  const chM = alturaDesnivelM / n;

  for (let i = 0; i < piezas.length; i++) {
    const pz = piezas[i];
    const p0 = puntoLocalRealAPlantaVisual(
      hab,
      pz.rectLocalHab.x0,
      pz.rectLocalHab.y0,
      bloquearDibujoPlano,
    );
    const p1 = puntoLocalRealAPlantaVisual(
      hab,
      pz.rectLocalHab.x1,
      pz.rectLocalHab.y1,
      bloquearDibujoPlano,
    );
    const dimX = Math.max(0.04, Math.abs(p1.x - p0.x) * CM_TO_M);
    const dimZ = Math.max(0.04, Math.abs(p1.y - p0.y) * CM_TO_M);
    const cx = ((p0.x + p1.x) / 2) * CM_TO_M;
    const cz = ((p0.y + p1.y) / 2) * CM_TO_M;

    const yTopM =
      modoAltura === 'sube'
        ? yBaseM + ((i + 1) / n) * alturaDesnivelM
        : modoAltura === 'baja_directa'
          ? yBaseM - ((i + 1) / n) * alturaDesnivelM
          : yBaseM - ((n - i) / n) * alturaDesnivelM;

    const espesorM = pz.esDescansillo
      ? Math.max(0.12, Math.min(0.2, chM + 0.08))
      : Math.max(0.07, Math.min(alturaDesnivelM, chM + 0.09));

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(dimX, espesorM, dimZ),
      matPeldano,
    );
    mesh.position.set(cx, yTopM - espesorM / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = userData;
    grp.add(mesh);
  }

  return grp;
}

function construirEscalera3D(
  hab: Habitacion,
  esc: Escalera,
  yBaseM: number,
  plantaId: string,
  seleccionada: boolean,
  bloquearDibujoPlano: boolean,
  omitirBajadaPorPlantaInferior: boolean,
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `escalera-${esc.id}`;
  const geom = calcularGeometriaEscalera(esc, hab.alturaTechoCm);
  const alturaDesnivelM = Math.max(0.6, geom.alturaDesnivelCm * CM_TO_M);
  const userData = { habitacionId: hab.id, plantaId, escaleraId: esc.id };

  const matPeldano = new THREE.MeshStandardMaterial({
    color: colorSeguro(esc.colorPeldanosHex, '#C8A98A'),
    roughness: 0.72,
    metalness: 0.04,
    emissive: seleccionada ? new THREE.Color('#0284c7') : new THREE.Color('#000000'),
    emissiveIntensity: seleccionada ? 0.16 : 0,
  });

  const matBarandilla = new THREE.MeshStandardMaterial({
    color: colorSeguro(esc.colorBarandillaHex, '#334155'),
    roughness: 0.42,
    metalness: 0.35,
    emissive: seleccionada ? new THREE.Color('#0284c7') : new THREE.Color('#000000'),
    emissiveIntensity: seleccionada ? 0.12 : 0,
  });

  const incluirBarIzq = esc.barandilla === 'izquierda' || esc.barandilla === 'ambas';
  const incluirBarDer = esc.barandilla === 'derecha' || esc.barandilla === 'ambas';

  const agregarVuelo = (modoAltura: 'sube' | 'baja_directa' | 'baja_mixta') => {
    grp.add(
      construirTramoEscalera3D(
        hab,
        geom.piezas,
        alturaDesnivelM,
        yBaseM,
        modoAltura,
        matPeldano,
        bloquearDibujoPlano,
        userData,
      ),
    );
    if (incluirBarIzq) {
      grp.add(
        construirBarandillas3D(
          hab,
          geom.barandillaIzq,
          alturaDesnivelM,
          yBaseM,
          modoAltura,
          matBarandilla,
          bloquearDibujoPlano,
          userData,
        ),
      );
    }
    if (incluirBarDer) {
      grp.add(
        construirBarandillas3D(
          hab,
          geom.barandillaDer,
          alturaDesnivelM,
          yBaseM,
          modoAltura,
          matBarandilla,
          bloquearDibujoPlano,
          userData,
        ),
      );
    }
  };

  if (esc.modoSentido === 'sube') {
    agregarVuelo('sube');
  } else if (esc.modoSentido === 'baja') {
    if (!omitirBajadaPorPlantaInferior) {
      agregarVuelo('baja_directa');
    }
  } else {
    // sube_y_baja: vuelo superior subiendo (0 -> +H) + vuelo inferior bajando (0 -> -H) sin solapamiento
    agregarVuelo('sube');
    if (!omitirBajadaPorPlantaInferior) {
      agregarVuelo('baja_mixta');
    }
  }

  return grp;
}

function construirTechoYZonas3D(
  hab: Habitacion,
  yBaseM: number,
  modoTechos: ModoTechos3D,
  bloquearDibujoPlano = false,
): THREE.Group | null {
  if (hab.esExterior || modoTechos === 'ocultos') return null;

  const grp = new THREE.Group();
  const semi = modoTechos === 'semitransparentes';
  const colorTechoHab = obtenerColorTechoHabitacion(hab);
  const matTecho = new THREE.MeshStandardMaterial({
    color: colorSeguro(colorTechoHab, '#FFFFFF'),
    roughness: 0.95,
    metalness: 0.0,
    transparent: semi,
    opacity: semi ? 0.32 : 1,
    depthWrite: !semi,
    side: THREE.DoubleSide,
  });

  const shape = crearShapeDesdePoligono2D(hab, bloquearDibujoPlano);
  // Perforar hueco de escalera en el techo para tramos que suben
  for (const esc of hab.escaleras ?? []) {
    if (esc.modoSentido === 'sube' || esc.modoSentido === 'sube_y_baja') {
      const geomEsc = calcularGeometriaEscalera(esc, hab.alturaTechoCm);
      agregarHuecoEscaleraAShape(
        shape,
        hab,
        geomEsc.poligonoHuellaCompleta,
        bloquearDibujoPlano,
        6,
      );
    }
  }
  const geoTecho = new THREE.ExtrudeGeometry(shape, {
    depth: GROSOR_TECHO_M,
    bevelEnabled: false,
  });
  const meshTecho = new THREE.Mesh(geoTecho, matTecho);
  meshTecho.rotation.x = -Math.PI / 2;
  meshTecho.position.y = yBaseM + hab.alturaTechoCm * CM_TO_M;
  meshTecho.receiveShadow = !semi;
  meshTecho.castShadow = !semi;
  grp.add(meshTecho);

  // Falsos techos / desniveles (zonasTecho) como volúmenes reales descolgados
  for (const z of hab.zonasTecho) {
    const diffCm = hab.alturaTechoCm - z.alturaCm;
    if (Math.abs(diffCm) < 1) continue;
    const zp0 = puntoLocalRealAPlantaVisual(hab, z.x, z.y, bloquearDibujoPlano);
    const zp1 = puntoLocalRealAPlantaVisual(
      hab,
      z.x + z.anchoCm,
      z.y + z.largoCm,
      bloquearDibujoPlano,
    );
    const zW = Math.max(0.05, Math.abs(zp1.x - zp0.x) * CM_TO_M);
    const zL = Math.max(0.05, Math.abs(zp1.y - zp0.y) * CM_TO_M);
    const zH = Math.abs(diffCm) * CM_TO_M;

    const matZona = new THREE.MeshStandardMaterial({
      color: colorSeguro(obtenerColorZonaTecho(z, colorTechoHab), colorTechoHab),
      roughness: 0.95,
      metalness: 0.0,
      transparent: semi,
      opacity: semi ? 0.42 : 1,
      depthWrite: !semi,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(zW, zH, zL), matZona);
    const cx = ((zp0.x + zp1.x) / 2) * CM_TO_M;
    const cz = ((zp0.y + zp1.y) / 2) * CM_TO_M;
    const cy =
      diffCm > 0
        ? yBaseM + z.alturaCm * CM_TO_M + zH / 2
        : yBaseM + hab.alturaTechoCm * CM_TO_M + zH / 2;
    box.position.set(cx, cy, cz);
    box.castShadow = !semi;
    box.receiveShadow = !semi;
    grp.add(box);
  }

  return grp;
}

function calcularPerfilCompartido3D(separacionExteriorCm: number): {
  zStartM: number;
  zEndM: number;
  depthM: number;
  perfilHueco: PerfilMuroHueco3D;
} {
  const halfSepM = (separacionExteriorCm * CM_TO_M) / 2;
  const zStartM = -halfSepM;
  const zEndM = Math.max(GROSOR_PARED_M, zStartM + 0.035);
  const depthM = zEndM - zStartM;
  return {
    zStartM,
    zEndM,
    depthM,
    perfilHueco: { grosorTotalM: depthM * 2, zCentroM: zStartM },
  };
}

function construirHabitacion3D(
  hab: Habitacion,
  planta: Planta,
  yBaseM: number,
  opciones: OpcionesEscena3D,
  interactables: THREE.Object3D[],
  bloquearDibujoPlano = false,
  paredesCompartidas: ParedCompartida[] = [],
  plantaInferior: Planta | null = null,
): THREE.Group {
  const habGroup = new THREE.Group();
  habGroup.name = `hab-${hab.id}`;
  const seleccionada = hab.id === opciones.habitacionSeleccionadaId;
  const geom = getGeometriaVisualHabitacion(hab, bloquearDibujoPlano);
  const huecosEfectivos = obtenerHuecosEfectivosHabitacion(
    hab,
    planta.habitaciones,
    paredesCompartidas,
    bloquearDibujoPlano,
  );

  // 1. Suelo (THREE.Shape desde vértices visuales — 4 en rectangular, 6 en L sin líneas internas)
  const floorShape = crearShapeDesdePoligono2D(hab, bloquearDibujoPlano);
  // Perforar hueco de escalera en suelo y forjado para tramos que bajan
  for (const esc of hab.escaleras ?? []) {
    if (esc.modoSentido === 'baja' || esc.modoSentido === 'sube_y_baja') {
      const geomEsc = calcularGeometriaEscalera(esc, hab.alturaTechoCm);
      const poly =
        esc.modoSentido === 'baja'
          ? geomEsc.poligonoHuellaCompleta
          : geomEsc.poligonoHuellaBajadaMixta;
      agregarHuecoEscaleraAShape(floorShape, hab, poly, bloquearDibujoPlano, 6);
    }
  }
  const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
    depth: GROSOR_SUELO_M,
    bevelEnabled: false,
  });

  const floorColor = hab.esExterior
    ? colorSeguro(hab.sueloColorHex, '#d6c6b2')
    : colorSeguro(hab.sueloColorHex, '#D8C8B8');

  const floorMat = new THREE.MeshStandardMaterial({
    color: floorColor,
    roughness: hab.esExterior ? 0.94 : 0.78,
    metalness: 0.02,
    emissive: seleccionada ? new THREE.Color('#0284c7') : new THREE.Color('#000000'),
    emissiveIntensity: seleccionada ? 0.09 : 0,
  });

  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = yBaseM - GROSOR_SUELO_M;
  floorMesh.receiveShadow = true;
  floorMesh.castShadow = true;
  floorMesh.userData = { habitacionId: hab.id, plantaId: planta.id };
  habGroup.add(floorMesh);
  interactables.push(floorMesh);

  // Forjado estructural inferior (21 cm + 4 cm suelo = 25 cm total)
  const slabH = GROSOR_FORJADO_TOTAL_M - GROSOR_SUELO_M;
  const slabGeo = new THREE.ExtrudeGeometry(floorShape, {
    depth: slabH,
    bevelEnabled: false,
  });
  const slabMat = new THREE.MeshStandardMaterial({
    color: hab.esExterior ? '#cbd5e1' : '#d8dee6',
    roughness: 0.92,
  });
  const slabMesh = new THREE.Mesh(slabGeo, slabMat);
  slabMesh.rotation.x = -Math.PI / 2;
  slabMesh.position.y = yBaseM - GROSOR_FORJADO_TOTAL_M;
  slabMesh.receiveShadow = true;
  slabMesh.castShadow = true;
  habGroup.add(slabMesh);

  // Borde sutil celeste si es la habitación seleccionada
  if (seleccionada) {
    const pts = geom.vertices.map(
      (v) => new THREE.Vector3(v.x * CM_TO_M, yBaseM + 0.012, v.y * CM_TO_M),
    );
    const outlineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const outlineMat = new THREE.LineBasicMaterial({ color: '#0284c7' });
    const outline = new THREE.LineLoop(outlineGeo, outlineMat);
    habGroup.add(outline);
  }

  // 2. Paredes perimetrales (4 en rectangular, 6 en L) con huecos perforados
  for (const seg of geom.segmentosPared) {
    const paredData = obtenerParedSegura(hab, seg.id);
    const segsInterior = obtenerSegmentosParedInterior(
      hab,
      seg.id,
      planta.habitaciones,
      bloquearDibujoPlano,
    );
    if (segsInterior.solidos.length === 0) continue;

    const factorSeg = obtenerFactorEscalaSegmento(hab, seg.id, bloquearDibujoPlano);
    const puertasEfSeg = huecosEfectivos.puertas.filter((p) => p.pared === seg.id);
    const ventanasEfSeg = huecosEfectivos.ventanas.filter((v) => v.pared === seg.id);
    const puertasParedReal = hab.puertas.filter((p) => p.pared === seg.id);
    const ventanasParedReal = hab.ventanas.filter((v) => v.pared === seg.id);

    const puertasParedPerforar: Puerta[] = puertasEfSeg.map((p) => ({
      ...p,
      posicionCm: p.esCompartida ? p.posicionVisualCm : p.posicionCm * factorSeg,
      anchoCm: p.esCompartida ? p.anchoVisualCm : p.anchoCm * factorSeg,
    }));
    const ventanasParedPerforar: Ventana[] = ventanasEfSeg.map((v) => ({
      ...v,
      posicionCm: v.esCompartida ? v.posicionVisualCm : v.posicionCm * factorSeg,
      anchoCm: v.esCompartida ? v.anchoVisualCm : v.anchoCm * factorSeg,
    }));

    // En exteriores sin huecos altos, usamos altura de murete/peto (115 cm) para dejar pasar la luz solar
    let alturaCm = hab.alturaTechoCm;
    if (hab.esExterior) {
      const maxTopPuerta = puertasEfSeg.reduce((m, p) => Math.max(m, p.altoCm), 0);
      const maxTopVentana = ventanasEfSeg.reduce(
        (m, v) => Math.max(m, v.alturaSueloCm + v.altoCm),
        0,
      );
      const maxHueco = Math.max(maxTopPuerta, maxTopVentana);
      alturaCm =
        maxHueco > 0
          ? Math.min(hab.alturaTechoCm, Math.max(ALTURA_PETO_EXTERIOR_CM, maxHueco + 20))
          : ALTURA_PETO_EXTERIOR_CM;
    }
    const alturaM = Math.max(0.2, alturaCm * CM_TO_M);

    const compartidasSeg = obtenerParedesCompartidasDePared(hab.id, seg.id, paredesCompartidas);
    const subtramosCompartidos: {
      inicioCm: number;
      finCm: number;
      zStartM: number;
      zEndM: number;
      depthM: number;
    }[] = [];

    for (const ori of compartidasSeg) {
      if (Math.abs(ori.separacionExteriorCm) < 0.25) continue;
      const perf = calcularPerfilCompartido3D(ori.separacionExteriorCm);
      for (const tr of ori.tramosSolidosPropios) {
        if (tr.finPropioVisCm - tr.inicioPropioVisCm > 0.5) {
          subtramosCompartidos.push({
            inicioCm: tr.inicioPropioVisCm,
            finCm: tr.finPropioVisCm,
            zStartM: perf.zStartM,
            zEndM: perf.zEndM,
            depthM: perf.depthM,
          });
        }
      }
    }
    subtramosCompartidos.sort((a, b) => a.inicioCm - b.inicioCm);

    const wallGroup = construirGrupoLocalSegmento(seg, yBaseM);
    const subtramosRender: {
      inicioCm: number;
      finCm: number;
      zStartM: number;
      zEndM: number;
      depthM: number;
    }[] = [];

    for (const tramo of segsInterior.solidos) {
      const compEnTramo: typeof subtramosCompartidos = [];
      let cursor = tramo.inicioCm;
      for (const sc of subtramosCompartidos) {
        const s0 = Math.max(cursor, sc.inicioCm);
        const s1 = Math.min(tramo.finCm, sc.finCm);
        if (s1 - s0 > 0.5) {
          compEnTramo.push({
            ...sc,
            inicioCm: s0,
            finCm: s1,
          });
          cursor = s1;
        }
      }

      const noComp = restarIntervalos(
        [tramo],
        compEnTramo.map((c) => ({ inicioCm: c.inicioCm, finCm: c.finCm })),
      );
      for (const nc of noComp) {
        subtramosRender.push({
          inicioCm: nc.inicioCm,
          finCm: nc.finCm,
          zStartM: 0,
          zEndM: GROSOR_PARED_M,
          depthM: GROSOR_PARED_M,
        });
      }
      for (const sc of compEnTramo) {
        subtramosRender.push(sc);
      }
    }

    for (const sub of subtramosRender) {
      const t0 = sub.inicioCm * CM_TO_M;
      const t1 = sub.finCm * CM_TO_M;
      const puertasEnTramo = puertasParedPerforar.filter(
        (p) => (p.posicionCm + p.anchoCm) * CM_TO_M > t0 + 0.02 && p.posicionCm * CM_TO_M < t1 - 0.02,
      );
      const ventanasEnTramo = ventanasParedPerforar.filter(
        (v) => (v.posicionCm + v.anchoCm) * CM_TO_M > t0 + 0.02 && v.posicionCm * CM_TO_M < t1 - 0.02,
      );

      const wallMesh = construirMallaParedTramo(
        t0,
        t1,
        alturaM,
        puertasEnTramo,
        ventanasEnTramo,
        paredData.colorHex,
        planta.id,
        hab.id,
        sub.zStartM,
        sub.depthM,
      );
      if (wallMesh) {
        wallGroup.add(wallMesh);
        interactables.push(wallMesh);
      }
    }

    // Marcos, hojas y cristales: se instancian UNA sola vez por hueco compartido (nativos no duplicados)
    for (const v of ventanasParedReal) {
      if (
        esHuecoNativoDuplicadoSecundario(
          hab,
          'ventana',
          v,
          planta.habitaciones,
          paredesCompartidas,
          bloquearDibujoPlano,
        )
      ) {
        continue;
      }
      const match = huecoEnTramoCompartido(
        hab,
        seg.id,
        v.posicionCm,
        v.anchoCm,
        paredesCompartidas,
        bloquearDibujoPlano,
      );
      const perfilMuro = (() => {
        if (!match) return undefined;
        const perf = calcularPerfilCompartido3D(match.separacionExteriorCm);
        if (v.compartirConContigua === false) {
          return {
            grosorTotalM: perf.depthM,
            zCentroM: perf.zStartM + perf.depthM / 2,
          };
        }
        return perf.perfilHueco;
      })();
      wallGroup.add(
        construirVentana3D(
          {
            ...v,
            posicionCm: v.posicionCm * factorSeg,
            anchoCm: v.anchoCm * factorSeg,
          },
          alturaM,
          perfilMuro,
        ),
      );
    }
    for (const p of puertasParedReal) {
      if (
        esHuecoNativoDuplicadoSecundario(
          hab,
          'puerta',
          p,
          planta.habitaciones,
          paredesCompartidas,
          bloquearDibujoPlano,
        )
      ) {
        continue;
      }
      const match = huecoEnTramoCompartido(
        hab,
        seg.id,
        p.posicionCm,
        p.anchoCm,
        paredesCompartidas,
        bloquearDibujoPlano,
      );
      const perfilMuro = (() => {
        if (!match) return undefined;
        const perf = calcularPerfilCompartido3D(match.separacionExteriorCm);
        if (p.compartirConContigua === false) {
          return {
            grosorTotalM: perf.depthM,
            zCentroM: perf.zStartM + perf.depthM / 2,
          };
        }
        return perf.perfilHueco;
      })();
      wallGroup.add(
        construirPuerta3D(
          {
            ...p,
            posicionCm: p.posicionCm * factorSeg,
            anchoCm: p.anchoCm * factorSeg,
          },
          alturaM,
          opciones.puertasAbiertas,
          perfilMuro,
        ),
      );
    }

    // Instalaciones eléctricas en pared (opcional, posición/ancho horizontal escalados, altura Y real 1:1)
    if (opciones.mostrarInstalaciones) {
      const instsPared = hab.instalaciones.filter((i) => i.pared === seg.id);
      for (const inst of instsPared) {
        const { anchoCm } = resolverTamanoInstalacion(inst);
        const posVisCm = inst.posicionCm * factorSeg;
        const subMatch = subtramosRender.find(
          (sr) => posVisCm >= sr.inicioCm - 0.5 && posVisCm <= sr.finCm + 0.5,
        );
        wallGroup.add(
          construirInstalacionPared3D(
            {
              ...inst,
              posicionCm: posVisCm,
              anchoCm: anchoCm * factorSeg,
            },
            subMatch ? subMatch.zEndM : GROSOR_PARED_M,
          ),
        );
      }
    }

    habGroup.add(wallGroup);
  }

  // 3. Puntos de luz en techo (si instalaciones activas y habitación interior)
  if (opciones.mostrarInstalaciones && !hab.esExterior) {
    const puntosTecho = hab.instalaciones.filter((i) => i.pared === 'techo');
    for (const pt of puntosTecho) {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16),
        new THREE.MeshStandardMaterial({
          color: '#fde047',
          emissive: '#facc15',
          emissiveIntensity: 0.45,
          roughness: 0.3,
        }),
      );
      disc.position.set(
        geom.centroEtiqueta.x * CM_TO_M + (pt.posicionCm ? (pt.posicionCm - hab.anchoCm / 2) * 0.002 : 0),
        yBaseM + hab.alturaTechoCm * CM_TO_M - 0.015,
        geom.centroEtiqueta.y * CM_TO_M,
      );
      habGroup.add(disc);
    }
  }

  // 4. Elementos arquitectónicos 3D (planta visual proporcional, altura Y real 1:1)
  for (const el of hab.elementosArquitectonicos) {
    const elGrp = construirElemento3D(hab, el, yBaseM, planta.id, bloquearDibujoPlano);
    habGroup.add(elGrp);
    elGrp.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.habitacionId) {
        interactables.push(child);
      }
    });
  }

  // 4B. Muebles paramétricos 3D (planta visual proporcional, altura Y real 1:1)
  if (opciones.mostrarMuebles) {
    for (const m of hab.muebles) {
      const selM = opciones.muebleSeleccionadoId === m.id;
      const mGrp = construirMueble3D(hab, m, yBaseM, planta.id, selM, bloquearDibujoPlano);
      habGroup.add(mGrp);
      mGrp.traverse((child) => {
        if (child instanceof THREE.Mesh && child.userData.muebleId) {
          interactables.push(child);
        }
      });
    }
  }

  // 4C. Escaleras paramétricas 3D (planta visual proporcional, altura Y real 1:1)
  for (const esc of hab.escaleras ?? []) {
    const selE = opciones.escaleraSeleccionadaId === esc.id;
    let omitirBajadaPorPlantaInferior = false;
    if (
      plantaInferior &&
      opciones.alcance === 'casa' &&
      opciones.separacionPlantasM <= 0.01 &&
      (esc.modoSentido === 'baja' || esc.modoSentido === 'sube_y_baja')
    ) {
      omitirBajadaPorPlantaInferior = plantaInferior.habitaciones.some((habInf) =>
        (habInf.escaleras ?? []).some(
          (escInf) =>
            (escInf.modoSentido === 'sube' || escInf.modoSentido === 'sube_y_baja') &&
            escalerasSeSolapanEnPlanta(hab, esc, habInf, escInf),
        ),
      );
    }
    const eGrp = construirEscalera3D(
      hab,
      esc,
      yBaseM,
      planta.id,
      selE,
      bloquearDibujoPlano,
      omitirBajadaPorPlantaInferior,
    );
    habGroup.add(eGrp);
    eGrp.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.escaleraId) {
        interactables.push(child);
      }
    });
  }

  // 5. Techos y dobles alturas (zonasTecho)
  const techoGrp = construirTechoYZonas3D(hab, yBaseM, opciones.modoTechos, bloquearDibujoPlano);
  if (techoGrp) {
    habGroup.add(techoGrp);
  }

  return habGroup;
}

function construirGrupoLocalSegmento(seg: SegmentoPared, yBaseM: number): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(seg.x1 * CM_TO_M, yBaseM, seg.y1 * CM_TO_M);
  // Base ortonormal de mano derecha: +X=(ux,0,uy), +Y=(0,1,0), +Z=(nx,0,ny) hacia el interior
  grp.rotation.y = Math.atan2(-seg.uy, seg.ux);
  return grp;
}

/**
 * Construye el grupo raíz 3D de la planta activa o de la casa completa (3 plantas)
 * directamente desde el modelo JSON actual.
 */
export function construirEscenaCasa3D(
  proyecto: ProyectoCasa,
  opciones: OpcionesEscena3D,
): ResultadoEscena3D {
  const root = new THREE.Group();
  root.name = 'casa-3d-root';
  const interactables: THREE.Object3D[] = [];
  const bloquearDibujoPlano = Boolean(proyecto.bloquearDibujoPlano);
  const elevacionesPorPlanta = calcularElevacionesPlantas3D(
    proyecto,
    opciones.alcance === 'casa' ? opciones.separacionPlantasM : 0,
  );

  const plantasOrdenadas = [...proyecto.plantas].sort((a, b) => a.orden - b.orden);
  const plantasVisibles =
    opciones.alcance === 'casa'
      ? plantasOrdenadas
      : proyecto.plantas.filter((p) => p.id === opciones.plantaActivaId);

  for (let idxPlanta = 0; idxPlanta < plantasVisibles.length; idxPlanta++) {
    const planta = plantasVisibles[idxPlanta];
    const plantaInferior =
      opciones.alcance === 'casa' && idxPlanta > 0 ? plantasVisibles[idxPlanta - 1] : null;
    const elev = elevacionesPorPlanta.get(planta.id);
    const yBaseM = opciones.alcance === 'casa' ? (elev?.yBaseM ?? 0) : 0;
    const plantaGroup = new THREE.Group();
    plantaGroup.name = `planta-${planta.id}`;
    const paredesCompartidas = detectarParedesCompartidas(planta.habitaciones, bloquearDibujoPlano);

    for (const hab of planta.habitaciones) {
      const habGrp = construirHabitacion3D(
        hab,
        planta,
        yBaseM,
        opciones,
        interactables,
        bloquearDibujoPlano,
        paredesCompartidas,
        plantaInferior,
      );
      plantaGroup.add(habGrp);
    }

    root.add(plantaGroup);
  }

  const bounds = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3(4, 1.3, 3);
  if (!bounds.isEmpty()) {
    bounds.getCenter(center);
  }

  return {
    root,
    interactables,
    bounds,
    center,
    elevacionesPorPlanta,
  };
}

/**
 * Libera recursivamente todas las geometrías y materiales de un Object3D para evitar
 * fugas de memoria WebGL (crítico en Safari iOS / iPad).
 */
export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}
