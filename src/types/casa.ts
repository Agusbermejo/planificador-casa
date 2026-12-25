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
  colorTechoHex?: string;
  medidaConfirmada: boolean;
}

export type UsoPintura = 'pared' | 'techo' | 'ambos';

export interface MuestraPintura {
  id: string;
  nombre: string;
  codigo?: string;
  colorHex: string;
  uso: UsoPintura;
  rendimientoM2PorLitro: number;
  manos: number;
}

export const ETIQUETAS_USO_PINTURA: Record<UsoPintura, string> = {
  pared: 'Pared',
  techo: 'Techo',
  ambos: 'Pared y techo',
};

export const PALETA_PINTURAS_INICIAL: MuestraPintura[] = [
  {
    id: 'pintura-blanco-mate',
    nombre: 'Blanco mate',
    codigo: 'BM-01',
    colorHex: '#F8F8F6',
    uso: 'ambos',
    rendimientoM2PorLitro: 10,
    manos: 2,
  },
  {
    id: 'pintura-blanco-roto',
    nombre: 'Blanco roto',
    codigo: 'BR-02',
    colorHex: '#F2EFE9',
    uso: 'pared',
    rendimientoM2PorLitro: 10,
    manos: 2,
  },
  {
    id: 'pintura-greige',
    nombre: 'Greige',
    codigo: 'GR-03',
    colorHex: '#CFC8BE',
    uso: 'pared',
    rendimientoM2PorLitro: 10,
    manos: 2,
  },
  {
    id: 'pintura-azul-suave',
    nombre: 'Azul suave',
    codigo: 'AZ-04',
    colorHex: '#8FA8B8',
    uso: 'pared',
    rendimientoM2PorLitro: 10,
    manos: 2,
  },
  {
    id: 'pintura-arena',
    nombre: 'Arena',
    codigo: 'AR-05',
    colorHex: '#D9CBB8',
    uso: 'pared',
    rendimientoM2PorLitro: 10,
    manos: 2,
  },
];

export function crearPaletaPinturasInicial(): MuestraPintura[] {
  return PALETA_PINTURAS_INICIAL.map((m) => ({ ...m }));
}

export function normalizarHexColor(hex: string | undefined, fallback = '#F5F5F0'): string {
  if (!hex || typeof hex !== 'string') return fallback.toUpperCase();
  const limpio = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(limpio)) return limpio.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(limpio)) {
    const [, r, g, b] = limpio;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

export function obtenerColorTechoHabitacion(hab: Habitacion): string {
  return normalizarHexColor(hab.colorTechoHex ?? hab.techoColorHex, '#FFFFFF');
}

export function obtenerColorZonaTecho(zona: ZonaTecho, fallback = '#FFFFFF'): string {
  return normalizarHexColor(zona.colorTechoHex ?? zona.colorHex, fallback);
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
  compartirConContigua?: boolean;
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
  compartirConContigua?: boolean;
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

export type TipoElementoSeleccionado =
  | 'puerta'
  | 'ventana'
  | 'instalacion'
  | 'elemento'
  | 'mueble'
  | 'escalera';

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

export type CategoriaMueble =
  | 'cama'
  | 'mesilla'
  | 'comoda'
  | 'armario'
  | 'sofa'
  | 'mesa'
  | 'escritorio'
  | 'silla'
  | 'estanteria'
  | 'mueble_tv'
  | 'electrodomestico'
  | 'libre';

export const ETIQUETAS_CATEGORIA_MUEBLE: Record<CategoriaMueble, string> = {
  cama: 'Cama',
  mesilla: 'Mesilla',
  comoda: 'Cómoda',
  armario: 'Armario',
  sofa: 'Sofá',
  mesa: 'Mesa',
  escritorio: 'Escritorio',
  silla: 'Silla',
  estanteria: 'Estantería',
  mueble_tv: 'Mueble TV',
  electrodomestico: 'Electrodoméstico',
  libre: 'Bloque libre',
};

export type FormaSofa = 'recto' | 'L';
export type LadoBrazoSofaL = 'izquierda' | 'derecha';

export interface Mueble {
  id: string;
  nombre: string;
  categoria: CategoriaMueble;
  xCm: number;
  yCm: number;
  anchoCm: number;
  fondoCm: number;
  altoCm: number;
  rotacionGrados: number;
  elevacionSueloCm: number;
  colorHex: string;
  /** Opciones específicas para muebles de categoría "sofa" */
  formaSofa?: FormaSofa;
  ladoBrazoL?: LadoBrazoSofaL;
  fondoBrazoPrincipalCm?: number;
  anchoBrazoSecundarioCm?: number;
  respaldoEnBrazoL?: boolean;
}

export interface ConfigSofaLResuelta {
  esL: boolean;
  ladoBrazoL: LadoBrazoSofaL;
  fondoBrazoPrincipalCm: number;
  anchoBrazoSecundarioCm: number;
  respaldoEnBrazoL: boolean;
}

/**
 * Resuelve y valida de forma retrocompatible la configuración de un sofá en L,
 * garantizando siempre al menos 20 cm de hueco interior en ambos ejes para que
 * la L nunca colapse en un rectángulo.
 */
export function resolverConfigSofaL(m: Mueble): ConfigSofaLResuelta {
  const esL = m.categoria === 'sofa' && m.formaSofa === 'L';
  const ladoBrazoL: LadoBrazoSofaL = m.ladoBrazoL === 'derecha' ? 'derecha' : 'izquierda';
  const respaldoEnBrazoL = m.respaldoEnBrazoL !== undefined ? Boolean(m.respaldoEnBrazoL) : true;

  const maxFondoPpal = Math.max(20, m.fondoCm - 20);
  const maxAnchoSec = Math.max(20, m.anchoCm - 20);
  const fondoRaw =
    typeof m.fondoBrazoPrincipalCm === 'number' && Number.isFinite(m.fondoBrazoPrincipalCm)
      ? m.fondoBrazoPrincipalCm
      : 95;
  const anchoSecRaw =
    typeof m.anchoBrazoSecundarioCm === 'number' && Number.isFinite(m.anchoBrazoSecundarioCm)
      ? m.anchoBrazoSecundarioCm
      : 95;

  return {
    esL,
    ladoBrazoL,
    fondoBrazoPrincipalCm: Math.max(20, Math.min(maxFondoPpal, fondoRaw)),
    anchoBrazoSecundarioCm: Math.max(20, Math.min(maxAnchoSec, anchoSecRaw)),
    respaldoEnBrazoL,
  };
}

export interface GeometriaDibujoHabitacion {
  x: number;
  y: number;
  anchoCm: number;
  largoCm: number;
  recorte?: RecorteHabitacionL;
}

export type FormaEscalera = 'recta' | 'L' | 'U';
export type GiroEscalera = 'izquierda' | 'derecha';
export type ModoSentidoEscalera = 'sube' | 'baja' | 'sube_y_baja';
export type OrientacionEscaleraGrados = 0 | 90 | 180 | 270;
export type BarandillaEscalera = 'ninguna' | 'izquierda' | 'derecha' | 'ambas';

export interface Escalera {
  id: string;
  nombre: string;
  forma: FormaEscalera;
  giro: GiroEscalera;
  modoSentido: ModoSentidoEscalera;
  orientacionGrados: OrientacionEscaleraGrados;
  invertirSentido: boolean;
  xCm: number;
  yCm: number;
  anchoCm: number;
  largoCm: number;
  anchoTramoCm: number;
  numPeldanos: number;
  alturaDesnivelCm?: number;
  barandilla: BarandillaEscalera;
  colorPeldanosHex: string;
  colorBarandillaHex: string;
}

export const ETIQUETAS_FORMA_ESCALERA: Record<FormaEscalera, string> = {
  recta: 'Recta',
  L: 'En L (90°)',
  U: 'En U (180°)',
};

export const ETIQUETAS_MODO_ESCALERA: Record<ModoSentidoEscalera, string> = {
  sube: 'Solo sube',
  baja: 'Solo baja',
  sube_y_baja: 'Sube y baja',
};

export const ETIQUETAS_BARANDILLA_ESCALERA: Record<BarandillaEscalera, string> = {
  ninguna: 'Ninguna',
  izquierda: 'Izquierda',
  derecha: 'Derecha',
  ambas: 'Ambas',
};

export interface Habitacion {
  id: string;
  nombre: string;
  tipo: TipoHabitacion;
  forma?: FormaHabitacion;
  recorte?: RecorteHabitacionL;
  geometriaDibujo?: GeometriaDibujoHabitacion;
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
  colorTechoHex?: string;
  puertas: Puerta[];
  ventanas: Ventana[];
  instalaciones: InstalacionElectrica[];
  elementosArquitectonicos: ElementoArquitectonico[];
  muebles: Mueble[];
  escaleras?: Escalera[];
}

export function crearInstantaneaGeometriaDibujo(hab: Habitacion): GeometriaDibujoHabitacion {
  return {
    x: hab.x,
    y: hab.y,
    anchoCm: hab.anchoCm,
    largoCm: hab.largoCm,
    ...(hab.forma === 'L' && hab.recorte ? { recorte: { ...hab.recorte } } : {}),
  };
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
  bloquearDibujoPlano?: boolean;
  paletaPinturas?: MuestraPintura[];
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

function normalizarMueble(raw: unknown, idx: number): Mueble {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const catRaw = m.categoria;
  const categoria: CategoriaMueble =
    typeof catRaw === 'string' && catRaw in ETIQUETAS_CATEGORIA_MUEBLE
      ? (catRaw as CategoriaMueble)
      : 'libre';
  const rotRaw = asNum(m.rotacionGrados, 0);
  const rotacionGrados = ((Math.round(rotRaw) % 360) + 360) % 360;

  const anchoCm = Math.max(10, asNum(m.anchoCm, 100));
  const fondoCm = Math.max(10, asNum(m.fondoCm, 50));

  const mueble: Mueble = {
    id: typeof m.id === 'string' && m.id ? m.id : `mueble-${idx + 1}`,
    nombre:
      typeof m.nombre === 'string' && m.nombre.trim()
        ? m.nombre.trim()
        : ETIQUETAS_CATEGORIA_MUEBLE[categoria],
    categoria,
    xCm: asNum(m.xCm ?? m.x, 20),
    yCm: asNum(m.yCm ?? m.y, 20),
    anchoCm,
    fondoCm,
    altoCm: Math.max(5, asNum(m.altoCm, 80)),
    rotacionGrados,
    elevacionSueloCm: Math.max(0, asNum(m.elevacionSueloCm ?? m.alturaSueloCm, 0)),
    colorHex: normalizarHexColor(typeof m.colorHex === 'string' ? m.colorHex : undefined, '#C8A98A'),
  };

  if (categoria === 'sofa' && m.formaSofa === 'L') {
    const anchoOk = Math.max(60, mueble.anchoCm);
    const fondoOk = Math.max(60, mueble.fondoCm);
    mueble.anchoCm = anchoOk;
    mueble.fondoCm = fondoOk;
    mueble.formaSofa = 'L';
    mueble.ladoBrazoL = m.ladoBrazoL === 'derecha' ? 'derecha' : 'izquierda';
    mueble.fondoBrazoPrincipalCm = Math.max(
      20,
      Math.min(fondoOk - 20, asNum(m.fondoBrazoPrincipalCm, 95)),
    );
    mueble.anchoBrazoSecundarioCm = Math.max(
      20,
      Math.min(anchoOk - 20, asNum(m.anchoBrazoSecundarioCm, 95)),
    );
    mueble.respaldoEnBrazoL =
      typeof m.respaldoEnBrazoL === 'boolean' ? m.respaldoEnBrazoL : true;
  } else if (categoria === 'sofa' && m.formaSofa === 'recto') {
    mueble.formaSofa = 'recto';
  }

  return mueble;
}

function normalizarEscalera(raw: unknown, idx: number): Escalera {
  const e = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const formaRaw = e.forma;
  const forma: FormaEscalera =
    formaRaw === 'recta' || formaRaw === 'L' || formaRaw === 'U' ? formaRaw : 'recta';
  const giro: GiroEscalera = e.giro === 'izquierda' ? 'izquierda' : 'derecha';
  const modoRaw = e.modoSentido;
  const modoSentido: ModoSentidoEscalera =
    modoRaw === 'sube' || modoRaw === 'baja' || modoRaw === 'sube_y_baja' ? modoRaw : 'sube';
  const oriRaw = Math.round(asNum(e.orientacionGrados, 0));
  const oriNorm = ((oriRaw % 360) + 360) % 360;
  const orientacionGrados: OrientacionEscaleraGrados =
    oriNorm === 90 ? 90 : oriNorm === 180 ? 180 : oriNorm === 270 ? 270 : 0;
  const barRaw = e.barandilla;
  const barandilla: BarandillaEscalera =
    barRaw === 'ninguna' || barRaw === 'izquierda' || barRaw === 'derecha' || barRaw === 'ambas'
      ? barRaw
      : 'ambas';

  const esc: Escalera = {
    id: typeof e.id === 'string' && e.id ? e.id : `esc-${idx + 1}`,
    nombre: typeof e.nombre === 'string' && e.nombre.trim() ? e.nombre.trim() : `Escalera ${idx + 1}`,
    forma,
    giro,
    modoSentido,
    orientacionGrados,
    invertirSentido: Boolean(e.invertirSentido),
    xCm: asNum(e.xCm, 0),
    yCm: asNum(e.yCm, 0),
    anchoCm: Math.max(40, asNum(e.anchoCm, 180)),
    largoCm: Math.max(40, asNum(e.largoCm, 260)),
    anchoTramoCm: Math.max(35, asNum(e.anchoTramoCm, 90)),
    numPeldanos: Math.max(3, Math.min(40, Math.round(asNum(e.numPeldanos, 16)))),
    barandilla,
    colorPeldanosHex: normalizarHexColor(
      typeof e.colorPeldanosHex === 'string' ? e.colorPeldanosHex : undefined,
      '#C8A98A',
    ),
    colorBarandillaHex: normalizarHexColor(
      typeof e.colorBarandillaHex === 'string' ? e.colorBarandillaHex : undefined,
      '#334155',
    ),
  };

  if (
    typeof e.alturaDesnivelCm === 'number' &&
    Number.isFinite(e.alturaDesnivelCm) &&
    e.alturaDesnivelCm > 0
  ) {
    esc.alturaDesnivelCm = Math.max(60, e.alturaDesnivelCm);
  }

  return esc;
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

      const techoHex =
        typeof h.colorTechoHex === 'string' && h.colorTechoHex
          ? normalizarHexColor(h.colorTechoHex, '#FFFFFF')
          : typeof h.techoColorHex === 'string' && h.techoColorHex
            ? normalizarHexColor(h.techoColorHex, '#FFFFFF')
            : '#FFFFFF';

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
        zonasTecho: Array.isArray(h.zonasTecho)
          ? (h.zonasTecho as ZonaTecho[]).map((z) => {
              const zHex = normalizarHexColor(z.colorTechoHex ?? z.colorHex, techoHex);
              return { ...z, colorHex: zHex, ...(z.colorTechoHex ? { colorTechoHex: zHex } : {}) };
            })
          : [],
        notas: typeof h.notas === 'string' ? h.notas : '',
        paredes,
        sueloColorHex:
          typeof h.sueloColorHex === 'string' && h.sueloColorHex ? h.sueloColorHex : '#D8C8B8',
        techoColorHex: techoHex,
        ...(typeof h.colorTechoHex === 'string' && h.colorTechoHex
          ? { colorTechoHex: techoHex }
          : {}),
        puertas: Array.isArray(h.puertas) ? (h.puertas as Puerta[]) : [],
        ventanas: Array.isArray(h.ventanas) ? (h.ventanas as Ventana[]) : [],
        instalaciones: Array.isArray(h.instalaciones)
          ? (h.instalaciones as InstalacionElectrica[])
          : [],
        elementosArquitectonicos: Array.isArray(h.elementosArquitectonicos)
          ? (h.elementosArquitectonicos as ElementoArquitectonico[])
          : [],
        muebles: Array.isArray(h.muebles)
          ? h.muebles.map((mRaw, mIdx) => normalizarMueble(mRaw, mIdx))
          : [],
        ...(Array.isArray(h.escaleras)
          ? { escaleras: h.escaleras.map((eRaw, eIdx) => normalizarEscalera(eRaw, eIdx)) }
          : {}),
      };
      if (h.geometriaDibujo && typeof h.geometriaDibujo === 'object') {
        const gd = h.geometriaDibujo as Record<string, unknown>;
        const gdAncho = Math.max(10, asNum(gd.anchoCm, anchoCm));
        const gdLargo = Math.max(10, asNum(gd.largoCm, largoCm));
        const geometriaDibujo: GeometriaDibujoHabitacion = {
          x: asNum(gd.x, hab.x),
          y: asNum(gd.y, hab.y),
          anchoCm: gdAncho,
          largoCm: gdLargo,
        };
        if (gd.recorte && typeof gd.recorte === 'object') {
          const gdRec = gd.recorte as Record<string, unknown>;
          const esqRaw = gdRec.esquina;
          const esquina: EsquinaRecorte =
            esqRaw === 'NO' || esqRaw === 'NE' || esqRaw === 'SO' || esqRaw === 'SE'
              ? esqRaw
              : 'NE';
          geometriaDibujo.recorte = {
            esquina,
            anchoCm: Math.max(
              10,
              Math.min(gdAncho - 10, asNum(gdRec.anchoCm, Math.round(gdAncho / 3))),
            ),
            largoCm: Math.max(
              10,
              Math.min(gdLargo - 10, asNum(gdRec.largoCm, Math.round(gdLargo / 3))),
            ),
          };
        }
        hab.geometriaDibujo = geometriaDibujo;
      }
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

  const paletaPinturas: MuestraPintura[] =
    Array.isArray(obj.paletaPinturas) && obj.paletaPinturas.length > 0
      ? obj.paletaPinturas.map((mRaw, mIdx) => {
          const m = (mRaw && typeof mRaw === 'object' ? mRaw : {}) as Record<string, unknown>;
          const usoRaw = m.uso;
          const uso: UsoPintura =
            usoRaw === 'pared' || usoRaw === 'techo' || usoRaw === 'ambos' ? usoRaw : 'pared';
          const muestra: MuestraPintura = {
            id: typeof m.id === 'string' && m.id ? m.id : `pintura-${mIdx + 1}`,
            nombre:
              typeof m.nombre === 'string' && m.nombre.trim()
                ? m.nombre.trim()
                : `Pintura ${mIdx + 1}`,
            colorHex: normalizarHexColor(
              typeof m.colorHex === 'string' ? m.colorHex : undefined,
              '#F8F8F6',
            ),
            uso,
            rendimientoM2PorLitro: Math.max(1, asNum(m.rendimientoM2PorLitro, 10)),
            manos: Math.max(1, Math.round(asNum(m.manos, 2))),
          };
          if (typeof m.codigo === 'string' && m.codigo.trim() !== '') {
            muestra.codigo = m.codigo.trim();
          }
          return muestra;
        })
      : crearPaletaPinturasInicial();

  const proyecto: ProyectoCasa = {
    version: asNum(obj.version, 1),
    nombreProyecto:
      typeof obj.nombreProyecto === 'string' && obj.nombreProyecto ? obj.nombreProyecto : 'Mi Casa',
    paletaPinturas,
    plantas,
  };

  if (obj.orientacionNorteGrados !== undefined && obj.orientacionNorteGrados !== null) {
    const rawDeg = asNum(obj.orientacionNorteGrados, 0);
    proyecto.orientacionNorteGrados = ((Math.round(rawDeg) % 360) + 360) % 360;
  }

  if (typeof obj.bloquearDibujoPlano === 'boolean') {
    proyecto.bloquearDibujoPlano = obj.bloquearDibujoPlano;
  }

  return proyecto;
}
