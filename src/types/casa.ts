export type TipoHabitacion =
  | 'salon'
  | 'cocina'
  | 'dormitorio'
  | 'bano'
  | 'pasillo'
  | 'escalera'
  | 'terraza'
  | 'otro';

export type DireccionPared = 'norte' | 'sur' | 'este' | 'oeste';

export type IdPared = DireccionPared | 'recorte_h' | 'recorte_v';

export type ParedInstalacion = IdPared | 'techo';

export type FormaHabitacion = 'rectangular' | 'L';

export type EsquinaRecorte = 'NO' | 'NE' | 'SO' | 'SE';

export interface RecorteHabitacionL {
  esquina: EsquinaRecorte;
  anchoCm: number;
  largoCm: number;
}

export type TipoPared = 'tabique' | 'abierta' | 'parcial';

export type TipoApertura = 'interior' | 'exterior' | 'corredera';

export type TipoAperturaPuerta = 'hoja' | 'doble_hoja' | 'corredera';
export type TipoAperturaVentana = 'hoja' | 'doble_hoja' | 'corredera' | 'fija';
export type SentidoApertura = 'interior' | 'exterior';
export type LadoBisagra = 'izquierda' | 'derecha';
export type DeslizamientoCorredera = 'izquierda' | 'derecha' | 'doble';

export type TipoInstalacion =
  | 'enchufe'
  | 'interruptor'
  | 'punto_luz'
  | 'toma_tv'
  | 'toma_red'
  | 'termostato'
  | 'otro';

export type TipoElementoArquitectonico =
  | 'pilar'
  | 'mocheta'
  | 'armario_empotrado'
  | 'radiador'
  | 'aire_acondicionado'
  | 'viga'
  | 'escalera'
  | 'otro';

export type AnclajeElemento = 'suelo' | 'pared' | 'techo';

export interface Pared {
  tipo: TipoPared;
  tramoAbiertoCm?: number;
  colorHex: string;
  notas: string;
}

export interface ParedesHabitacion {
  norte: Pared;
  sur: Pared;
  este: Pared;
  oeste: Pared;
  recorte_h?: Pared;
  recorte_v?: Pared;
}

export function obtenerParedSegura(hab: Habitacion, idPared: IdPared): Pared {
  return (
    hab.paredes[idPared] ?? {
      tipo: 'tabique',
      colorHex: '#F5F5F0',
      notas: '',
    }
  );
}

export interface ZonaTecho {
  id: string;
  nombre: string;
  x: number;
  y: number;
  anchoCm: number;
  largoCm: number;
  alturaCm: number;
  colorHex: string;
  medidaConfirmada: boolean;
}

export interface Puerta {
  id: string;
  pared: IdPared;
  posicionCm: number;
  anchoCm: number;
  altoCm: number;
  apertura: TipoApertura;
  tipoApertura?: TipoAperturaPuerta;
  sentidoApertura?: SentidoApertura;
  ladoBisagra?: LadoBisagra;
  deslizamientoCorredera?: DeslizamientoCorredera;
  medidaConfirmada: boolean;
}

export interface Ventana {
  id: string;
  pared: IdPared;
  posicionCm: number;
  anchoCm: number;
  altoCm: number;
  alturaSueloCm: number;
  tipoApertura?: TipoAperturaVentana;
  sentidoApertura?: SentidoApertura;
  ladoBisagra?: LadoBisagra;
  deslizamientoCorredera?: DeslizamientoCorredera;
  medidaConfirmada: boolean;
}

export interface AperturaPuertaResuelta {
  tipoApertura: TipoAperturaPuerta;
  sentidoApertura: SentidoApertura;
  ladoBisagra: LadoBisagra;
  deslizamientoCorredera: DeslizamientoCorredera;
}

export interface AperturaVentanaResuelta {
  tipoApertura: TipoAperturaVentana;
  sentidoApertura: SentidoApertura;
  ladoBisagra: LadoBisagra;
  deslizamientoCorredera: DeslizamientoCorredera;
}

/**
 * Resuelve de forma retrocompatible la apertura de una puerta aunque solo tenga el campo
 * histórico `apertura: "interior" | "exterior" | "corredera"`.
 */
export function resolverAperturaPuerta(p: Puerta): AperturaPuertaResuelta {
  const tipoApertura: TipoAperturaPuerta =
    p.tipoApertura === 'hoja' || p.tipoApertura === 'doble_hoja' || p.tipoApertura === 'corredera'
      ? p.tipoApertura
      : p.apertura === 'corredera'
        ? 'corredera'
        : 'hoja';

  const sentidoApertura: SentidoApertura =
    p.sentidoApertura === 'interior' || p.sentidoApertura === 'exterior'
      ? p.sentidoApertura
      : p.apertura === 'exterior'
        ? 'exterior'
        : 'interior';

  const ladoBisagra: LadoBisagra =
    p.ladoBisagra === 'izquierda' || p.ladoBisagra === 'derecha' ? p.ladoBisagra : 'izquierda';

  const deslizamientoCorredera: DeslizamientoCorredera =
    p.deslizamientoCorredera === 'izquierda' ||
    p.deslizamientoCorredera === 'derecha' ||
    p.deslizamientoCorredera === 'doble'
      ? p.deslizamientoCorredera
      : 'doble';

  return { tipoApertura, sentidoApertura, ladoBisagra, deslizamientoCorredera };
}

/**
 * Resuelve de forma retrocompatible la apertura de una ventana aunque no tenga los nuevos campos.
 */
export function resolverAperturaVentana(v: Ventana): AperturaVentanaResuelta {
  const tipoApertura: TipoAperturaVentana =
    v.tipoApertura === 'hoja' ||
    v.tipoApertura === 'doble_hoja' ||
    v.tipoApertura === 'corredera' ||
    v.tipoApertura === 'fija'
      ? v.tipoApertura
      : 'fija';

  const sentidoApertura: SentidoApertura =
    v.sentidoApertura === 'interior' || v.sentidoApertura === 'exterior'
      ? v.sentidoApertura
      : 'interior';

  const ladoBisagra: LadoBisagra =
    v.ladoBisagra === 'izquierda' || v.ladoBisagra === 'derecha' ? v.ladoBisagra : 'izquierda';

  const deslizamientoCorredera: DeslizamientoCorredera =
    v.deslizamientoCorredera === 'izquierda' ||
    v.deslizamientoCorredera === 'derecha' ||
    v.deslizamientoCorredera === 'doble'
      ? v.deslizamientoCorredera
      : 'doble';

  return { tipoApertura, sentidoApertura, ladoBisagra, deslizamientoCorredera };
}

export interface InstalacionElectrica {
  id: string;
  tipo: TipoInstalacion;
  pared: ParedInstalacion;
  posicionCm: number;
  alturaSueloCm: number;
  unidades: number;
  anchoCm?: number;
  altoCm?: number;
  notas: string;
}

export type TipoElementoSeleccionado = 'puerta' | 'ventana' | 'instalacion' | 'elemento';

export interface ElementoSeleccionado {
  habitacionId: string;
  tipo: TipoElementoSeleccionado;
  id: string;
}

export type CampoMedidaHabitacion =
  | 'anchoCm'
  | 'largoCm'
  | 'recorteAnchoCm'
  | 'recorteLargoCm'
  | 'tramoRestanteH'
  | 'tramoRestanteV';

export interface SolicitudFocoCampo {
  habitacionId: string;
  campo: CampoMedidaHabitacion;
  ts: number;
}

export const ETIQUETAS_CAMPO_MEDIDA: Record<CampoMedidaHabitacion, string> = {
  anchoCm: 'Ancho (E–O)',
  largoCm: 'Largo (N–S)',
  recorteAnchoCm: 'Ancho recorte',
  recorteLargoCm: 'Largo recorte',
  tramoRestanteH: 'Tramo H restante',
  tramoRestanteV: 'Tramo V restante',
};

/**
 * Devuelve el tamaño en cm de una instalación eléctrica de forma retrocompatible
 * cuando el JSON no especifica anchoCm o altoCm.
 */
export function resolverTamanoInstalacion(inst: InstalacionElectrica): {
  anchoCm: number;
  altoCm: number;
} {
  const esCuadrado10 = inst.tipo === 'termostato' || inst.tipo === 'punto_luz';
  const defAncho = esCuadrado10 ? 10 : Math.max(1, inst.unidades || 1) * 8;
  const defAlto = esCuadrado10 ? 10 : 8;
  const anchoCm =
    typeof inst.anchoCm === 'number' && Number.isFinite(inst.anchoCm) && inst.anchoCm > 0
      ? inst.anchoCm
      : defAncho;
  const altoCm =
    typeof inst.altoCm === 'number' && Number.isFinite(inst.altoCm) && inst.altoCm > 0
      ? inst.altoCm
      : defAlto;
  return { anchoCm, altoCm };
}

export interface ElementoArquitectonico {
  id: string;
  nombre: string;
  tipo: TipoElementoArquitectonico;
  anclaje: AnclajeElemento;
  pared: IdPared | null;
  x: number;
  y: number;
  posicionParedCm: number;
  anchoCm: number;
  fondoCm: number;
  altoCm: number;
  alturaSueloCm: number;
  medidaConfirmada: boolean;
}

export interface Mueble {
  id: string;
  nombre: string;
  x: number;
  y: number;
  anchoCm: number;
  fondoCm: number;
  altoCm: number;
  rotacionGrados?: number;
  alturaSueloCm?: number;
  colorHex?: string;
}

export interface Habitacion {
  id: string;
  nombre: string;
  tipo: TipoHabitacion;
  forma?: FormaHabitacion;
  recorte?: RecorteHabitacionL;
  esExterior: boolean;
  grupoHabitacion?: string;
  x: number;
  y: number;
  anchoCm: number;
  largoCm: number;
  medidaConfirmada: boolean;
  alturaTechoCm: number;
  alturaTechoConfirmada: boolean;
  zonasTecho: ZonaTecho[];
  notas: string;
  paredes: ParedesHabitacion;
  sueloColorHex: string;
  techoColorHex: string;
  puertas: Puerta[];
  ventanas: Ventana[];
  instalaciones: InstalacionElectrica[];
  elementosArquitectonicos: ElementoArquitectonico[];
  muebles: Mueble[];
}

export interface Planta {
  id: string;
  nombre: string;
  orden: number;
  alturaTechoDefectoCm: number;
  habitaciones: Habitacion[];
}

export interface ProyectoCasa {
  version: number;
  nombreProyecto: string;
  orientacionNorteGrados?: number;
  plantas: Planta[];
}

export type VistaActiva = 'planta2d' | 'alzado' | 'superficies' | 'vista3d';

export const DIRECCIONES_PARED: DireccionPared[] = ['norte', 'sur', 'este', 'oeste'];

export const ETIQUETAS_PARED: Record<DireccionPared, string> = {
  norte: 'Norte',
  sur: 'Sur',
  este: 'Este',
  oeste: 'Oeste',
};

export const ETIQUETAS_TIPO_HABITACION: Record<TipoHabitacion, string> = {
  salon: 'Salón',
  cocina: 'Cocina',
  dormitorio: 'Dormitorio',
  bano: 'Baño',
  pasillo: 'Pasillo / Vestíbulo',
  escalera: 'Escalera',
  terraza: 'Terraza / Patio',
  otro: 'Otro',
};

export const ETIQUETAS_INSTALACION: Record<TipoInstalacion, string> = {
  enchufe: 'Enchufe',
  interruptor: 'Interruptor',
  punto_luz: 'Punto de luz',
  toma_tv: 'Toma TV',
  toma_red: 'Toma red',
  termostato: 'Termostato',
  otro: 'Otro',
};

export const ETIQUETAS_ELEMENTO: Record<TipoElementoArquitectonico, string> = {
  pilar: 'Pilar',
  mocheta: 'Mocheta',
  armario_empotrado: 'Armario empotrado',
  radiador: 'Radiador',
  aire_acondicionado: 'Aire acondicionado',
  viga: 'Viga',
  escalera: 'Escalera',
  otro: 'Otro',
};

function asNum(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizarPared(raw: unknown): Pared {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const tipoRaw = obj.tipo;
  const tipo: TipoPared =
    tipoRaw === 'abierta' || tipoRaw === 'parcial' || tipoRaw === 'tabique' ? tipoRaw : 'tabique';
  const pared: Pared = {
    tipo,
    colorHex: typeof obj.colorHex === 'string' && obj.colorHex ? obj.colorHex : '#F5F5F0',
    notas: typeof obj.notas === 'string' ? obj.notas : '',
  };
  if (tipo === 'parcial') {
    pared.tramoAbiertoCm = Math.max(0, asNum(obj.tramoAbiertoCm, 0));
  }
  return pared;
}

export function normalizarProyectoCasa(raw: unknown): ProyectoCasa {
  if (!raw || typeof raw !== 'object') {
    throw new Error('El archivo JSON no contiene un objeto de proyecto válido.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.plantas) || obj.plantas.length === 0) {
    throw new Error('El archivo JSON debe contener un array "plantas" con al menos una planta.');
  }

  const plantas: Planta[] = obj.plantas.map((pRaw, idx) => {
    const p = (pRaw && typeof pRaw === 'object' ? pRaw : {}) as Record<string, unknown>;
    const alturaDef = asNum(p.alturaTechoDefectoCm, 260);
    const habsRaw = Array.isArray(p.habitaciones) ? p.habitaciones : [];
    const habitaciones: Habitacion[] = habsRaw.map((hRaw, hIdx) => {
      const h = (hRaw && typeof hRaw === 'object' ? hRaw : {}) as Record<string, unknown>;
      const paredesRaw = (h.paredes && typeof h.paredes === 'object' ? h.paredes : {}) as Record<
        string,
        unknown
      >;
      const tipoHab = (typeof h.tipo === 'string' ? h.tipo : 'otro') as TipoHabitacion;
      const anchoCm = Math.max(10, asNum(h.anchoCm, 300));
      const largoCm = Math.max(10, asNum(h.largoCm, 300));
      const formaRaw = h.forma;
      const esL = formaRaw === 'L' && h.recorte && typeof h.recorte === 'object';
      let recorte: RecorteHabitacionL | undefined;
      if (esL) {
        const rec = h.recorte as Record<string, unknown>;
        const esq = rec.esquina;
        const esquina: EsquinaRecorte =
          esq === 'NO' || esq === 'NE' || esq === 'SO' || esq === 'SE' ? esq : 'NE';
        recorte = {
          esquina,
          anchoCm: Math.max(10, Math.min(anchoCm - 10, asNum(rec.anchoCm, Math.round(anchoCm / 3)))),
          largoCm: Math.max(10, Math.min(largoCm - 10, asNum(rec.largoCm, Math.round(largoCm / 3)))),
        };
      }

      const paredes: ParedesHabitacion = {
        norte: normalizarPared(paredesRaw.norte),
        sur: normalizarPared(paredesRaw.sur),
        este: normalizarPared(paredesRaw.este),
        oeste: normalizarPared(paredesRaw.oeste),
      };
      if (paredesRaw.recorte_h || esL) {
        paredes.recorte_h = normalizarPared(paredesRaw.recorte_h);
      }
      if (paredesRaw.recorte_v || esL) {
        paredes.recorte_v = normalizarPared(paredesRaw.recorte_v);
      }

      const hab: Habitacion = {
        id: typeof h.id === 'string' && h.id ? h.id : `hab-${idx}-${hIdx}`,
        nombre: typeof h.nombre === 'string' && h.nombre ? h.nombre : `Habitación ${hIdx + 1}`,
        tipo: tipoHab,
        ...(esL ? { forma: 'L' as const, recorte } : {}),
        esExterior: typeof h.esExterior === 'boolean' ? h.esExterior : tipoHab === 'terraza',
        x: asNum(h.x, 0),
        y: asNum(h.y, 0),
        anchoCm,
        largoCm,
        medidaConfirmada: Boolean(h.medidaConfirmada),
        alturaTechoCm: Math.max(50, asNum(h.alturaTechoCm, alturaDef)),
        alturaTechoConfirmada: Boolean(h.alturaTechoConfirmada),
        zonasTecho: Array.isArray(h.zonasTecho) ? (h.zonasTecho as ZonaTecho[]) : [],
        notas: typeof h.notas === 'string' ? h.notas : '',
        paredes,
        sueloColorHex:
          typeof h.sueloColorHex === 'string' && h.sueloColorHex ? h.sueloColorHex : '#D8C8B8',
        techoColorHex:
          typeof h.techoColorHex === 'string' && h.techoColorHex ? h.techoColorHex : '#FFFFFF',
        puertas: Array.isArray(h.puertas) ? (h.puertas as Puerta[]) : [],
        ventanas: Array.isArray(h.ventanas) ? (h.ventanas as Ventana[]) : [],
        instalaciones: Array.isArray(h.instalaciones)
          ? (h.instalaciones as InstalacionElectrica[])
          : [],
        elementosArquitectonicos: Array.isArray(h.elementosArquitectonicos)
          ? (h.elementosArquitectonicos as ElementoArquitectonico[])
          : [],
        muebles: Array.isArray(h.muebles) ? (h.muebles as Mueble[]) : [],
      };
      if (typeof h.grupoHabitacion === 'string' && h.grupoHabitacion.trim() !== '') {
        hab.grupoHabitacion = h.grupoHabitacion.trim();
      }
      return hab;
    });

    return {
      id: typeof p.id === 'string' && p.id ? p.id : `planta-${idx}`,
      nombre: typeof p.nombre === 'string' && p.nombre ? p.nombre : `Planta ${idx}`,
      orden: asNum(p.orden, idx),
      alturaTechoDefectoCm: alturaDef,
      habitaciones,
    };
  });

  plantas.sort((a, b) => a.orden - b.orden);

  const proyecto: ProyectoCasa = {
    version: asNum(obj.version, 1),
    nombreProyecto:
      typeof obj.nombreProyecto === 'string' && obj.nombreProyecto ? obj.nombreProyecto : 'Mi Casa',
    plantas,
  };

  if (obj.orientacionNorteGrados !== undefined && obj.orientacionNorteGrados !== null) {
    const rawDeg = asNum(obj.orientacionNorteGrados, 0);
    proyecto.orientacionNorteGrados = ((Math.round(rawDeg) % 360) + 360) % 360;
  }

  return proyecto;
}
