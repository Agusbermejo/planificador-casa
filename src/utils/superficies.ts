import {
  Habitacion,
  MuestraPintura,
  Planta,
  ProyectoCasa,
  normalizarHexColor,
  obtenerColorTechoHabitacion,
  obtenerColorZonaTecho,
  obtenerParedSegura,
} from '../types/casa';
import { calcularAreaBrutaParedCm2, getGeometriaRealHabitacion } from './geometria';
import {
  ParedCompartida,
  detectarParedesCompartidas,
  obtenerHuecosEfectivosHabitacion,
} from './paredesCompartidas';

export interface SuperficieHabitacion {
  habitacionId: string;
  nombre: string;
  esExterior: boolean;
  grupoHabitacion?: string;
  sueloM2: number;
  techoHorizontalM2: number;
  techoFrentesM2: number;
  paredesBrutasM2: number;
  huecosM2: number;
  armariosEmpotradosM2: number;
  paredesNetasM2: number;
  paredesNetasSinArmariosM2: number;
}

export interface SuperficieGrupo {
  clave: string;
  nombre: string;
  esGrupoL: boolean;
  esExterior: boolean;
  subzonas: SuperficieHabitacion[];
  sueloM2: number;
  techoHorizontalM2: number;
  techoFrentesM2: number;
  paredesBrutasM2: number;
  huecosM2: number;
  armariosEmpotradosM2: number;
  paredesNetasM2: number;
  paredesNetasSinArmariosM2: number;
}

export interface ResumenBloqueSuperficies {
  sueloInteriorM2: number;
  sueloExteriorM2: number;
  sueloTotalM2: number;
  techoHorizontalM2: number;
  techoFrentesM2: number;
  paredesBrutasInteriorM2: number;
  paredesNetasInteriorM2: number;
  paredesNetasInteriorSinArmariosM2: number;
  paredesBrutasExteriorM2: number;
  paredesNetasExteriorM2: number;
}

export interface SuperficiePlanta extends ResumenBloqueSuperficies {
  plantaId: string;
  nombre: string;
  habitaciones: SuperficieHabitacion[];
  grupos: SuperficieGrupo[];
}

export interface SuperficiesProyecto extends ResumenBloqueSuperficies {
  plantas: SuperficiePlanta[];
}

/**
 * Calcula la superficie vertical de los frentes/escalones interiores de zonasTecho
 * (bordes de cada zona que no coinciden con las paredes perimetrales de la habitación).
 */
export function calcularFrentesTechoCm2(hab: Habitacion): number {
  if (hab.esExterior || hab.zonasTecho.length === 0) return 0;

  let totalCm2 = 0;
  const tol = 1;

  for (const z of hab.zonasTecho) {
    const salto = Math.abs(hab.alturaTechoCm - z.alturaCm);
    if (salto <= 0) continue;

    const x0 = Math.max(0, z.x);
    const x1 = Math.min(hab.anchoCm, z.x + z.anchoCm);
    const y0 = Math.max(0, z.y);
    const y1 = Math.min(hab.largoCm, z.y + z.largoCm);
    const w = Math.max(0, x1 - x0);
    const l = Math.max(0, y1 - y0);

    // Borde norte interior
    if (y0 > tol) totalCm2 += w * salto;
    // Borde sur interior
    if (y1 < hab.largoCm - tol) totalCm2 += w * salto;
    // Borde oeste interior
    if (x0 > tol) totalCm2 += l * salto;
    // Borde este interior
    if (x1 < hab.anchoCm - tol) totalCm2 += l * salto;
  }

  return totalCm2;
}

export interface OpcionesSuperficieHabitacion {
  bloquearDibujoPlano?: boolean;
  paredesCompartidas?: ParedCompartida[];
}

export function calcularSuperficieHabitacion(
  hab: Habitacion,
  habitacionesPlanta: Habitacion[],
  opciones?: OpcionesSuperficieHabitacion,
): SuperficieHabitacion {
  const bloquearDibujoPlano = opciones?.bloquearDibujoPlano ?? false;
  const paredesCompartidas =
    opciones?.paredesCompartidas ??
    detectarParedesCompartidas(habitacionesPlanta, bloquearDibujoPlano);
  const geom = getGeometriaRealHabitacion(hab);
  const sueloCm2 = geom.areaSueloCm2;
  const techoHorizontalCm2 = hab.esExterior ? 0 : sueloCm2;
  const techoFrentesCm2 = calcularFrentesTechoCm2(hab);

  let paredesBrutasCm2 = 0;
  for (const seg of geom.segmentosPared) {
    paredesBrutasCm2 += calcularAreaBrutaParedCm2(hab, seg.id, habitacionesPlanta);
  }

  const huecosEfectivos = obtenerHuecosEfectivosHabitacion(
    hab,
    habitacionesPlanta,
    paredesCompartidas,
    bloquearDibujoPlano,
  );
  let huecosCm2 = 0;
  for (const p of huecosEfectivos.puertas) {
    const altoEfectivo = p.esCompartida ? Math.min(p.altoCm, hab.alturaTechoCm) : p.altoCm;
    huecosCm2 += Math.max(0, p.anchoCm * altoEfectivo);
  }
  for (const v of huecosEfectivos.ventanas) {
    const altoEfectivo = v.esCompartida
      ? Math.max(0, Math.min(v.alturaSueloCm + v.altoCm, hab.alturaTechoCm) - v.alturaSueloCm)
      : v.altoCm;
    huecosCm2 += Math.max(0, v.anchoCm * altoEfectivo);
  }

  let armariosCm2 = 0;
  for (const el of hab.elementosArquitectonicos) {
    if (el.tipo === 'armario_empotrado') {
      armariosCm2 += Math.max(0, el.anchoCm * el.altoCm);
    }
  }

  const paredesNetasCm2 = Math.max(0, paredesBrutasCm2 - huecosCm2);
  const paredesNetasSinArmariosCm2 = Math.max(0, paredesNetasCm2 - armariosCm2);

  return {
    habitacionId: hab.id,
    nombre: hab.nombre,
    esExterior: hab.esExterior,
    grupoHabitacion: hab.grupoHabitacion,
    sueloM2: sueloCm2 / 10000,
    techoHorizontalM2: techoHorizontalCm2 / 10000,
    techoFrentesM2: techoFrentesCm2 / 10000,
    paredesBrutasM2: paredesBrutasCm2 / 10000,
    huecosM2: huecosCm2 / 10000,
    armariosEmpotradosM2: armariosCm2 / 10000,
    paredesNetasM2: paredesNetasCm2 / 10000,
    paredesNetasSinArmariosM2: paredesNetasSinArmariosCm2 / 10000,
  };
}

function nombrePrincipalGrupo(subzonas: SuperficieHabitacion[]): string {
  // Preferir el nombre sin paréntesis (p. ej. "Salón comedor" frente a "Salón comedor (zona acceso)")
  const sinParentesis = subzonas.find((s) => !s.nombre.includes('('));
  if (sinParentesis) return sinParentesis.nombre;
  return subzonas[0]?.nombre ?? 'Grupo';
}

export function calcularSuperficiePlanta(
  planta: Planta,
  bloquearDibujoPlano = false,
): SuperficiePlanta {
  const paredesCompartidas = detectarParedesCompartidas(planta.habitaciones, bloquearDibujoPlano);
  const habitaciones = planta.habitaciones.map((h) =>
    calcularSuperficieHabitacion(h, planta.habitaciones, {
      bloquearDibujoPlano,
      paredesCompartidas,
    }),
  );

  // Agrupar habitaciones en L que compartan grupoHabitacion respetando el orden de aparición
  const gruposMap = new Map<string, SuperficieHabitacion[]>();
  const clavesOrden: string[] = [];

  for (const sh of habitaciones) {
    const clave = sh.grupoHabitacion ? `grp:${sh.grupoHabitacion}` : `hab:${sh.habitacionId}`;
    if (!gruposMap.has(clave)) {
      gruposMap.set(clave, []);
      clavesOrden.push(clave);
    }
    gruposMap.get(clave)!.push(sh);
  }

  const grupos: SuperficieGrupo[] = clavesOrden.map((clave) => {
    const subzonas = gruposMap.get(clave)!;
    const esGrupoL = subzonas.length > 1;
    const esExterior = subzonas.every((s) => s.esExterior);
    return {
      clave,
      nombre: esGrupoL ? nombrePrincipalGrupo(subzonas) : subzonas[0].nombre,
      esGrupoL,
      esExterior,
      subzonas,
      sueloM2: subzonas.reduce((a, s) => a + s.sueloM2, 0),
      techoHorizontalM2: subzonas.reduce((a, s) => a + s.techoHorizontalM2, 0),
      techoFrentesM2: subzonas.reduce((a, s) => a + s.techoFrentesM2, 0),
      paredesBrutasM2: subzonas.reduce((a, s) => a + s.paredesBrutasM2, 0),
      huecosM2: subzonas.reduce((a, s) => a + s.huecosM2, 0),
      armariosEmpotradosM2: subzonas.reduce((a, s) => a + s.armariosEmpotradosM2, 0),
      paredesNetasM2: subzonas.reduce((a, s) => a + s.paredesNetasM2, 0),
      paredesNetasSinArmariosM2: subzonas.reduce((a, s) => a + s.paredesNetasSinArmariosM2, 0),
    };
  });

  const interiores = habitaciones.filter((h) => !h.esExterior);
  const exteriores = habitaciones.filter((h) => h.esExterior);

  const sueloInteriorM2 = interiores.reduce((a, h) => a + h.sueloM2, 0);
  const sueloExteriorM2 = exteriores.reduce((a, h) => a + h.sueloM2, 0);

  return {
    plantaId: planta.id,
    nombre: planta.nombre,
    habitaciones,
    grupos,
    sueloInteriorM2,
    sueloExteriorM2,
    sueloTotalM2: sueloInteriorM2 + sueloExteriorM2,
    techoHorizontalM2: interiores.reduce((a, h) => a + h.techoHorizontalM2, 0),
    techoFrentesM2: interiores.reduce((a, h) => a + h.techoFrentesM2, 0),
    paredesBrutasInteriorM2: interiores.reduce((a, h) => a + h.paredesBrutasM2, 0),
    paredesNetasInteriorM2: interiores.reduce((a, h) => a + h.paredesNetasM2, 0),
    paredesNetasInteriorSinArmariosM2: interiores.reduce(
      (a, h) => a + h.paredesNetasSinArmariosM2,
      0,
    ),
    paredesBrutasExteriorM2: exteriores.reduce((a, h) => a + h.paredesBrutasM2, 0),
    paredesNetasExteriorM2: exteriores.reduce((a, h) => a + h.paredesNetasM2, 0),
  };
}

export function calcularSuperficiesProyecto(proyecto: ProyectoCasa): SuperficiesProyecto {
  const bloquearDibujoPlano = Boolean(proyecto.bloquearDibujoPlano);
  const plantas = proyecto.plantas.map((pl) => calcularSuperficiePlanta(pl, bloquearDibujoPlano));
  const sueloInteriorM2 = plantas.reduce((a, p) => a + p.sueloInteriorM2, 0);
  const sueloExteriorM2 = plantas.reduce((a, p) => a + p.sueloExteriorM2, 0);

  return {
    plantas,
    sueloInteriorM2,
    sueloExteriorM2,
    sueloTotalM2: sueloInteriorM2 + sueloExteriorM2,
    techoHorizontalM2: plantas.reduce((a, p) => a + p.techoHorizontalM2, 0),
    techoFrentesM2: plantas.reduce((a, p) => a + p.techoFrentesM2, 0),
    paredesBrutasInteriorM2: plantas.reduce((a, p) => a + p.paredesBrutasInteriorM2, 0),
    paredesNetasInteriorM2: plantas.reduce((a, p) => a + p.paredesNetasInteriorM2, 0),
    paredesNetasInteriorSinArmariosM2: plantas.reduce(
      (a, p) => a + p.paredesNetasInteriorSinArmariosM2,
      0,
    ),
    paredesBrutasExteriorM2: plantas.reduce((a, p) => a + p.paredesBrutasExteriorM2, 0),
    paredesNetasExteriorM2: plantas.reduce((a, p) => a + p.paredesNetasExteriorM2, 0),
  };
}

export function formatearM2(valor: number): string {
  return valor.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatearLitros(valor: number): string {
  return valor.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export interface DesglosePinturaPlanta {
  plantaId: string;
  plantaNombre: string;
  paredesM2: number;
  techosM2: number;
  totalM2: number;
  litros: number;
}

export interface ResumenPinturaColor {
  colorHex: string;
  muestraId: string | null;
  nombre: string;
  codigo?: string;
  rendimientoM2PorLitro: number;
  manos: number;
  paredesM2: number;
  techosM2: number;
  totalM2: number;
  litros: number;
  porPlanta: DesglosePinturaPlanta[];
}

export interface ResumenPinturaProyecto {
  margenDesperdicioPct: number;
  colores: ResumenPinturaColor[];
  totalParedesM2: number;
  totalTechosM2: number;
  totalM2: number;
  totalLitros: number;
}

export interface OverridePinturaColor {
  rendimientoM2PorLitro?: number;
  manos?: number;
}

export function calcularLitrosPintura(
  m2: number,
  manos: number,
  rendimientoM2PorLitro: number,
  margenDesperdicioPct: number,
): number {
  if (m2 <= 0) return 0;
  const m = Math.max(1, manos);
  const rend = Math.max(0.5, rendimientoM2PorLitro);
  const factorMargen = 1 + Math.max(0, margenDesperdicioPct) / 100;
  return ((m2 * m) / rend) * factorMargen;
}

function calcularFrentesZonaIndividualCm2(hab: Habitacion, z: Habitacion['zonasTecho'][number]): number {
  const salto = Math.abs(hab.alturaTechoCm - z.alturaCm);
  if (salto <= 0) return 0;
  const tol = 1;
  const x0 = Math.max(0, z.x);
  const x1 = Math.min(hab.anchoCm, z.x + z.anchoCm);
  const y0 = Math.max(0, z.y);
  const y1 = Math.min(hab.largoCm, z.y + z.largoCm);
  const w = Math.max(0, x1 - x0);
  const l = Math.max(0, y1 - y0);
  let total = 0;
  if (y0 > tol) total += w * salto;
  if (y1 < hab.largoCm - tol) total += w * salto;
  if (x0 > tol) total += l * salto;
  if (x1 < hab.anchoCm - tol) total += l * salto;
  return total;
}

/**
 * Agrupa los m² netos de paredes (excluyendo tramos abiertos y opcionalmente armarios empotrados)
 * y techos por cada color/muestra asignada, desglosado por planta y total vivienda,
 * calculando los litros estimados con `(m2 * manos / rendimientoM2PorLitro) * (1 + margenDesperdicio)`.
 */
export function calcularResumenPinturaProyecto(
  proyecto: ProyectoCasa,
  opciones: {
    descontarArmarios: boolean;
    margenDesperdicioPct: number;
    incluirExteriores?: boolean;
    overridesPorHex?: Record<string, OverridePinturaColor>;
  },
): ResumenPinturaProyecto {
  const {
    descontarArmarios,
    margenDesperdicioPct,
    incluirExteriores = false,
    overridesPorHex = {},
  } = opciones;

  const paleta: MuestraPintura[] = proyecto.paletaPinturas ?? [];
  const muestraPorHex = new Map<string, MuestraPintura>();
  for (const m of paleta) {
    const hex = normalizarHexColor(m.colorHex, '#F8F8F6');
    if (!muestraPorHex.has(hex)) {
      muestraPorHex.set(hex, m);
    }
  }

  // Acumulador: colorHex -> plantaId -> { paredesM2, techosM2 }
  const acc = new Map<string, Map<string, { paredesM2: number; techosM2: number }>>();

  const sumar = (colorHex: string, plantaId: string, tipo: 'paredes' | 'techos', m2: number) => {
    if (m2 <= 1e-6) return;
    let porPlanta = acc.get(colorHex);
    if (!porPlanta) {
      porPlanta = new Map();
      acc.set(colorHex, porPlanta);
    }
    const cur = porPlanta.get(plantaId) ?? { paredesM2: 0, techosM2: 0 };
    if (tipo === 'paredes') cur.paredesM2 += m2;
    else cur.techosM2 += m2;
    porPlanta.set(plantaId, cur);
  };

  const bloquearDibujoPlano = Boolean(proyecto.bloquearDibujoPlano);
  for (const planta of proyecto.plantas) {
    const paredesCompartidas = detectarParedesCompartidas(planta.habitaciones, bloquearDibujoPlano);
    for (const hab of planta.habitaciones) {
      if (hab.esExterior && !incluirExteriores) continue;

      const geom = getGeometriaRealHabitacion(hab);
      const huecosEfectivos = obtenerHuecosEfectivosHabitacion(
        hab,
        planta.habitaciones,
        paredesCompartidas,
        bloquearDibujoPlano,
      );

      // 1. Paredes netas por segmento individual y su colorHex
      for (const seg of geom.segmentosPared) {
        const brutaCm2 = calcularAreaBrutaParedCm2(hab, seg.id, planta.habitaciones);
        if (brutaCm2 <= 0) continue;

        const huecosCm2 =
          huecosEfectivos.puertas
            .filter((p) => p.pared === seg.id)
            .reduce((s, p) => {
              const altoEf = p.esCompartida ? Math.min(p.altoCm, hab.alturaTechoCm) : p.altoCm;
              return s + Math.max(0, p.anchoCm * altoEf);
            }, 0) +
          huecosEfectivos.ventanas
            .filter((v) => v.pared === seg.id)
            .reduce((s, v) => {
              const altoEf = v.esCompartida
                ? Math.max(0, Math.min(v.alturaSueloCm + v.altoCm, hab.alturaTechoCm) - v.alturaSueloCm)
                : v.altoCm;
              return s + Math.max(0, v.anchoCm * altoEf);
            }, 0);

        const armariosCm2 = descontarArmarios
          ? hab.elementosArquitectonicos
              .filter(
                (el) =>
                  el.tipo === 'armario_empotrado' &&
                  el.anclaje === 'pared' &&
                  el.pared === seg.id,
              )
              .reduce((s, el) => s + Math.max(0, el.anchoCm * el.altoCm), 0)
          : 0;

        const netaM2 = Math.max(0, brutaCm2 - huecosCm2 - armariosCm2) / 10000;
        const paredHex = normalizarHexColor(obtenerParedSegura(hab, seg.id).colorHex, '#F5F5F0');
        sumar(paredHex, planta.id, 'paredes', netaM2);
      }

      // 2. Techos (solo habitaciones interiores) y desniveles de zonasTecho
      if (!hab.esExterior) {
        const techoHex = obtenerColorTechoHabitacion(hab);
        const areaTotalTechoCm2 = geom.areaSueloCm2;
        let sumaZonasCm2 = 0;

        for (const z of hab.zonasTecho) {
          const x0 = Math.max(0, z.x);
          const x1 = Math.min(hab.anchoCm, z.x + z.anchoCm);
          const y0 = Math.max(0, z.y);
          const y1 = Math.min(hab.largoCm, z.y + z.largoCm);
          const areaZCm2 = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
          const frentesZCm2 = calcularFrentesZonaIndividualCm2(hab, z);
          sumaZonasCm2 += areaZCm2;

          const zonaHex = obtenerColorZonaTecho(z, techoHex);
          sumar(zonaHex, planta.id, 'techos', (areaZCm2 + frentesZCm2) / 10000);
        }

        const restoTechoCm2 = Math.max(0, areaTotalTechoCm2 - sumaZonasCm2);
        sumar(techoHex, planta.id, 'techos', restoTechoCm2 / 10000);
      }
    }
  }

  const colores: ResumenPinturaColor[] = Array.from(acc.entries())
    .map(([colorHex, mapaPlantas]) => {
      const muestra = muestraPorHex.get(colorHex);
      const ov = overridesPorHex[colorHex];
      const rendimientoM2PorLitro = Math.max(
        0.5,
        ov?.rendimientoM2PorLitro ?? muestra?.rendimientoM2PorLitro ?? 10,
      );
      const manos = Math.max(1, ov?.manos ?? muestra?.manos ?? 2);

      const porPlanta: DesglosePinturaPlanta[] = proyecto.plantas.map((pl) => {
        const datos = mapaPlantas.get(pl.id) ?? { paredesM2: 0, techosM2: 0 };
        const totalM2 = datos.paredesM2 + datos.techosM2;
        return {
          plantaId: pl.id,
          plantaNombre: pl.nombre,
          paredesM2: datos.paredesM2,
          techosM2: datos.techosM2,
          totalM2,
          litros: calcularLitrosPintura(totalM2, manos, rendimientoM2PorLitro, margenDesperdicioPct),
        };
      });

      const paredesM2 = porPlanta.reduce((s, p) => s + p.paredesM2, 0);
      const techosM2 = porPlanta.reduce((s, p) => s + p.techosM2, 0);
      const totalM2 = paredesM2 + techosM2;
      const litros = calcularLitrosPintura(
        totalM2,
        manos,
        rendimientoM2PorLitro,
        margenDesperdicioPct,
      );

      return {
        colorHex,
        muestraId: muestra?.id ?? null,
        nombre: muestra?.nombre ?? 'Color personalizado',
        codigo: muestra?.codigo,
        rendimientoM2PorLitro,
        manos,
        paredesM2,
        techosM2,
        totalM2,
        litros,
        porPlanta,
      };
    })
    .sort((a, b) => b.totalM2 - a.totalM2);

  return {
    margenDesperdicioPct,
    colores,
    totalParedesM2: colores.reduce((s, c) => s + c.paredesM2, 0),
    totalTechosM2: colores.reduce((s, c) => s + c.techosM2, 0),
    totalM2: colores.reduce((s, c) => s + c.totalM2, 0),
    totalLitros: colores.reduce((s, c) => s + c.litros, 0),
  };
}
