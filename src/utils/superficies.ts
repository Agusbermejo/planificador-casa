import { Habitacion, Planta, ProyectoCasa } from '../types/casa';
import { calcularAreaBrutaParedCm2, getGeometriaHabitacion } from './geometria';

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

export function calcularSuperficieHabitacion(
  hab: Habitacion,
  habitacionesPlanta: Habitacion[],
): SuperficieHabitacion {
  const geom = getGeometriaHabitacion(hab);
  const sueloCm2 = geom.areaSueloCm2;
  const techoHorizontalCm2 = hab.esExterior ? 0 : sueloCm2;
  const techoFrentesCm2 = calcularFrentesTechoCm2(hab);

  let paredesBrutasCm2 = 0;
  for (const seg of geom.segmentosPared) {
    paredesBrutasCm2 += calcularAreaBrutaParedCm2(hab, seg.id, habitacionesPlanta);
  }

  let huecosCm2 = 0;
  for (const p of hab.puertas) {
    huecosCm2 += Math.max(0, p.anchoCm * p.altoCm);
  }
  for (const v of hab.ventanas) {
    huecosCm2 += Math.max(0, v.anchoCm * v.altoCm);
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

export function calcularSuperficiePlanta(planta: Planta): SuperficiePlanta {
  const habitaciones = planta.habitaciones.map((h) =>
    calcularSuperficieHabitacion(h, planta.habitaciones),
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
  const plantas = proyecto.plantas.map(calcularSuperficiePlanta);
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
