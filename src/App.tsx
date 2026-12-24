import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CampoMedidaHabitacion,
  ElementoSeleccionado,
  Habitacion,
  IdPared,
  MuestraPintura,
  ProyectoCasa,
  SolicitudFocoCampo,
  VistaActiva,
  crearInstantaneaGeometriaDibujo,
  crearPaletaPinturasInicial,
  normalizarHexColor,
  normalizarProyectoCasa,
  obtenerParedSegura,
} from './types/casa';
import { getGeometriaHabitacion } from './utils/geometria';
import {
  cargarProyectoLocal,
  cargarUltimaExportacion,
  cargarUltimoCambio,
  crearHabitacionNueva,
  crearProyectoDesdeCero,
  exportarProyectoJson,
  guardarProyectoLocal,
  guardarUltimaExportacion,
  guardarUltimoCambio,
} from './utils/storage';
import { usePwaStatus } from './hooks/usePwaStatus';
import { normalizarGrados } from './utils/orientacion';
import { OpcionesDivisionHabitacion, dividirHabitacion } from './utils/dividirHabitacion';
import { EmptyState } from './components/EmptyState';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { Planta2DView } from './components/Planta2DView';
import { AlzadoParedView } from './components/AlzadoParedView';
import { RoomEditorPanel } from './components/RoomEditorPanel';
import { SuperficiesView } from './components/SuperficiesView';
import { Vista3DView } from './components/Vista3DView';

const MAX_HISTORIAL_UNDO = 20;

export default function App() {
  const [proyecto, setProyecto] = useState<ProyectoCasa | null>(() => cargarProyectoLocal());
  const [ultimaExportacionIso, setUltimaExportacionIso] = useState<string | null>(() =>
    cargarUltimaExportacion(),
  );
  const [ultimoCambioIso, setUltimoCambioIso] = useState<string | null>(() => cargarUltimoCambio());
  const { sinConexion, actualizacionDisponible, aplicarActualizacion } = usePwaStatus();
  const [historialUndo, setHistorialUndo] = useState<ProyectoCasa[]>([]);
  const [plantaActivaId, setPlantaActivaId] = useState<string>('');
  const [habitacionSeleccionadaId, setHabitacionSeleccionadaId] = useState<string | null>(null);
  const [vistaActiva, setVistaActiva] = useState<VistaActiva>('planta2d');
  const [paredActiva, setParedActiva] = useState<IdPared>('norte');
  const [editorMovilAbierto, setEditorMovilAbierto] = useState(false);
  const [errorImportacion, setErrorImportacion] = useState<string | null>(null);
  const [avisoToast, setAvisoToast] = useState<string | null>(null);
  const [arrastreEnCurso, setArrastreEnCurso] = useState(false);
  const [elementoSeleccionado, setElementoSeleccionado] = useState<ElementoSeleccionado | null>(
    null,
  );
  const [mostrarMuebles, setMostrarMuebles] = useState(true);
  const [focoCampo, setFocoCampo] = useState<SolicitudFocoCampo | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const proyectoRef = useRef<ProyectoCasa | null>(proyecto);
  proyectoRef.current = proyecto;
  const arrastreEnCursoRef = useRef(false);
  const proyectoAntesInteraccionRef = useRef<ProyectoCasa | null>(null);
  const ultimaRafagaUndoRef = useRef<{ clave: string; ts: number } | null>(null);

  // Persistir automáticamente en localStorage (se pausa durante el arrastre y guarda al soltar)
  useEffect(() => {
    if (proyecto && !arrastreEnCurso) {
      guardarProyectoLocal(proyecto);
    }
  }, [proyecto, arrastreEnCurso]);

  // Asegurar planta activa y habitación seleccionada coherentes
  const plantaActiva = useMemo(() => {
    if (!proyecto || proyecto.plantas.length === 0) return null;
    return proyecto.plantas.find((p) => p.id === plantaActivaId) ?? proyecto.plantas[0];
  }, [proyecto, plantaActivaId]);

  useEffect(() => {
    if (plantaActiva && plantaActiva.id !== plantaActivaId) {
      setPlantaActivaId(plantaActiva.id);
    }
  }, [plantaActiva, plantaActivaId]);

  const habitacionSeleccionada = useMemo(() => {
    if (!plantaActiva || plantaActiva.habitaciones.length === 0) return null;
    return (
      plantaActiva.habitaciones.find((h) => h.id === habitacionSeleccionadaId) ??
      plantaActiva.habitaciones[0]
    );
  }, [plantaActiva, habitacionSeleccionadaId]);

  useEffect(() => {
    if (habitacionSeleccionada && habitacionSeleccionada.id !== habitacionSeleccionadaId) {
      setHabitacionSeleccionadaId(habitacionSeleccionada.id);
    } else if (!habitacionSeleccionada && habitacionSeleccionadaId !== null) {
      setHabitacionSeleccionadaId(null);
    }
    if (habitacionSeleccionada) {
      const segs = getGeometriaHabitacion(habitacionSeleccionada).segmentosPared;
      if (!segs.some((s) => s.id === paredActiva)) {
        setParedActiva(segs[0]?.id ?? 'norte');
      }
    }
  }, [habitacionSeleccionada, habitacionSeleccionadaId, paredActiva]);

  const mostrarToast = useCallback((msg: string) => {
    setAvisoToast(msg);
    window.setTimeout(() => {
      setAvisoToast((actual) => (actual === msg ? null : actual));
    }, 3000);
  }, []);

  const apilarSnapshotUndo = useCallback((snapshot: ProyectoCasa) => {
    setHistorialUndo((prev) => [...prev.slice(-(MAX_HISTORIAL_UNDO - 1)), snapshot]);
  }, []);

  const aplicarCambioProyecto = useCallback(
    (siguiente: ProyectoCasa, claveAgrupacion?: string) => {
      const actual = proyectoRef.current;
      if (actual && !arrastreEnCursoRef.current) {
        const ahora = Date.now();
        const rafaga = ultimaRafagaUndoRef.current;
        const agrupar =
          Boolean(claveAgrupacion) &&
          rafaga !== null &&
          rafaga.clave === claveAgrupacion &&
          ahora - rafaga.ts < 650;

        if (!agrupar) {
          apilarSnapshotUndo(actual);
        }
        ultimaRafagaUndoRef.current = claveAgrupacion
          ? { clave: claveAgrupacion, ts: ahora }
          : null;
      }
      setProyecto(siguiente);
      setUltimoCambioIso(guardarUltimoCambio());
    },
    [apilarSnapshotUndo],
  );

  const handleDeshacer = useCallback(() => {
    setHistorialUndo((prev) => {
      if (prev.length === 0) return prev;
      const anterior = prev[prev.length - 1];
      setProyecto(anterior);
      setUltimoCambioIso(guardarUltimoCambio());
      setElementoSeleccionado(null);
      ultimaRafagaUndoRef.current = null;
      mostrarToast('Último cambio deshecho.');
      return prev.slice(0, -1);
    });
  }, [mostrarToast]);

  // Atajo global Ctrl+Z / Cmd+Z (respetando la edición de texto activa dentro de un input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;

      const activo = document.activeElement;
      const editandoTexto =
        activo instanceof HTMLInputElement ||
        activo instanceof HTMLTextAreaElement ||
        (activo instanceof HTMLElement && activo.isContentEditable);
      if (editandoTexto) return;

      if (historialUndo.length > 0) {
        e.preventDefault();
        handleDeshacer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeshacer, historialUndo.length]);

  const abrirSelectorArchivo = () => {
    setErrorImportacion(null);
    fileInputRef.current?.click();
  };

  const handleArchivoSeleccionado = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const texto = await file.text();
      const parsed = JSON.parse(texto);
      const normalizado = normalizarProyectoCasa(parsed);
      setProyecto(normalizado);
      const ahora = guardarUltimaExportacion();
      setUltimaExportacionIso(ahora);
      setUltimoCambioIso(guardarUltimoCambio(ahora));
      setHistorialUndo([]);
      ultimaRafagaUndoRef.current = null;
      const primeraPlanta = normalizado.plantas[0];
      setPlantaActivaId(primeraPlanta?.id ?? '');
      setHabitacionSeleccionadaId(primeraPlanta?.habitaciones[0]?.id ?? null);
      setErrorImportacion(null);
      mostrarToast(`Proyecto "${normalizado.nombreProyecto}" importado correctamente.`);
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo JSON. Comprueba que tiene un formato válido.';
      setErrorImportacion(mensaje);
      mostrarToast(`Error al importar: ${mensaje}`);
    }
  };

  const handleCrearDesdeCero = () => {
    const nuevo = crearProyectoDesdeCero();
    setProyecto(nuevo);
    setUltimoCambioIso(guardarUltimoCambio());
    setHistorialUndo([]);
    ultimaRafagaUndoRef.current = null;
    setPlantaActivaId(nuevo.plantas[0].id);
    setHabitacionSeleccionadaId(nuevo.plantas[0].habitaciones[0]?.id ?? null);
    setErrorImportacion(null);
    mostrarToast('Proyecto inicial creado en este dispositivo.');
  };

  const handleExportar = () => {
    if (!proyecto) return;
    exportarProyectoJson(proyecto);
    const ahora = guardarUltimaExportacion();
    setUltimaExportacionIso(ahora);
    mostrarToast('Archivo casa.json exportado.');
  };

  const handleCambiarOrientacion = (grados: number) => {
    if (!proyecto) return;
    aplicarCambioProyecto(
      {
        ...proyecto,
        orientacionNorteGrados: normalizarGrados(grados),
      },
      'orientacion',
    );
  };

  const handleActualizarPaletaPinturas = (paletaPinturas: MuestraPintura[]) => {
    if (!proyecto) return;
    aplicarCambioProyecto(
      {
        ...proyecto,
        paletaPinturas,
      },
      'paleta',
    );
  };

  const handlePintarTodasParedesPlanta = (colorHex: string) => {
    if (!proyecto || !plantaActiva) return;
    const hex = normalizarHexColor(colorHex, '#F5F5F0');
    const habitacionesActualizadas = plantaActiva.habitaciones.map((hab) => {
      const segs = getGeometriaHabitacion(hab).segmentosPared;
      const nuevasParedes = { ...hab.paredes };
      for (const s of segs) {
        nuevasParedes[s.id] = {
          ...obtenerParedSegura(hab, s.id),
          colorHex: hex,
        };
      }
      return { ...hab, paredes: nuevasParedes };
    });
    aplicarCambioProyecto({
      ...proyecto,
      plantas: proyecto.plantas.map((p) =>
        p.id === plantaActiva.id ? { ...p, habitaciones: habitacionesActualizadas } : p,
      ),
    });
    mostrarToast(`Color ${hex} aplicado a todas las paredes de ${plantaActiva.nombre}.`);
  };

  const handleSeleccionarHabitacion = (id: string) => {
    setHabitacionSeleccionadaId(id);
    setElementoSeleccionado((prev) => (prev && prev.habitacionId === id ? prev : null));
  };

  const handleEnfocarMedida = (habitacionId: string, campo: CampoMedidaHabitacion) => {
    handleSeleccionarHabitacion(habitacionId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setEditorMovilAbierto(true);
    }
    setFocoCampo({ habitacionId, campo, ts: Date.now() });
  };

  const handleInicioInteraccion = () => {
    arrastreEnCursoRef.current = true;
    proyectoAntesInteraccionRef.current = proyectoRef.current;
    setArrastreEnCurso(true);
  };

  const handleFinInteraccion = () => {
    arrastreEnCursoRef.current = false;
    setArrastreEnCurso(false);
    const antes = proyectoAntesInteraccionRef.current;
    const despues = proyectoRef.current;
    if (antes && despues && antes !== despues) {
      apilarSnapshotUndo(antes);
      ultimaRafagaUndoRef.current = null;
    }
    proyectoAntesInteraccionRef.current = null;
  };

  const handleActualizarHabitacion = (habActualizada: Habitacion) => {
    if (!proyecto || !plantaActiva) return;
    aplicarCambioProyecto(
      {
        ...proyecto,
        plantas: proyecto.plantas.map((p) =>
          p.id === plantaActiva.id
            ? {
                ...p,
                habitaciones: p.habitaciones.map((h) =>
                  h.id === habActualizada.id ? habActualizada : h,
                ),
              }
            : p,
        ),
      },
      `hab:${habActualizada.id}`,
    );
  };

  const handleActualizarHabitacionesPlanta = (habitacionesActualizadas: Habitacion[]) => {
    if (!proyecto || !plantaActiva) return;
    aplicarCambioProyecto(
      {
        ...proyecto,
        plantas: proyecto.plantas.map((p) =>
          p.id === plantaActiva.id ? { ...p, habitaciones: habitacionesActualizadas } : p,
        ),
      },
      `planta:${plantaActiva.id}:${habitacionSeleccionadaId ?? ''}`,
    );
  };

  const handleToggleBloquearDibujoPlano = () => {
    if (!proyecto) return;
    const activar = !Boolean(proyecto.bloquearDibujoPlano);
    if (activar) {
      const plantasConSnapshot = proyecto.plantas.map((p) => ({
        ...p,
        habitaciones: p.habitaciones.map((h) => ({
          ...h,
          geometriaDibujo: h.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(h),
        })),
      }));
      aplicarCambioProyecto(
        {
          ...proyecto,
          bloquearDibujoPlano: true,
          plantas: plantasConSnapshot,
        },
        'bloquear-dibujo',
      );
      mostrarToast('Dibujo del plano bloqueado · Editas solo medidas reales.');
    } else {
      aplicarCambioProyecto(
        {
          ...proyecto,
          bloquearDibujoPlano: false,
        },
        'bloquear-dibujo',
      );
      mostrarToast('Dibujo del plano desbloqueado.');
    }
  };

  const handleAsegurarBloqueoDibujoPlano = () => {
    if (!proyecto) return;
    const yaBloqueado = Boolean(proyecto.bloquearDibujoPlano);
    const faltaAlgunSnapshot = proyecto.plantas.some((p) =>
      p.habitaciones.some((h) => !h.geometriaDibujo),
    );
    if (yaBloqueado && !faltaAlgunSnapshot) {
      return;
    }
    const plantasConSnapshot = proyecto.plantas.map((p) => ({
      ...p,
      habitaciones: p.habitaciones.map((h) => ({
        ...h,
        geometriaDibujo: h.geometriaDibujo ?? crearInstantaneaGeometriaDibujo(h),
      })),
    }));
    aplicarCambioProyecto(
      {
        ...proyecto,
        bloquearDibujoPlano: true,
        plantas: plantasConSnapshot,
      },
      'bloquear-dibujo',
    );
    if (!yaBloqueado) {
      mostrarToast('Dibujo bloqueado automáticamente · Solo cambias el dibujo visual.');
    }
  };

  const handleRestaurarDibujoHabitacion = (habId: string) => {
    if (!proyecto || !plantaActiva) return;
    const hab = plantaActiva.habitaciones.find((h) => h.id === habId);
    if (!hab) return;

    const xVis = hab.geometriaDibujo?.x ?? hab.x;
    const yVis = hab.geometriaDibujo?.y ?? hab.y;
    const geometriaRestaurada = {
      x: xVis,
      y: yVis,
      anchoCm: hab.anchoCm,
      largoCm: hab.largoCm,
      ...(hab.forma === 'L' && hab.recorte ? { recorte: { ...hab.recorte } } : {}),
    };

    // Sin clave de agrupación para que pueda revertirse en un único paso con Deshacer (Ctrl+Z)
    aplicarCambioProyecto({
      ...proyecto,
      plantas: proyecto.plantas.map((p) =>
        p.id === plantaActiva.id
          ? {
              ...p,
              habitaciones: p.habitaciones.map((h) =>
                h.id === habId ? { ...h, geometriaDibujo: geometriaRestaurada } : h,
              ),
            }
          : p,
      ),
    });
    mostrarToast(`Dibujo de «${hab.nombre}» restaurado a sus medidas reales.`);
  };

  const handleReajustarDibujoAMedidasReales = () => {
    if (!proyecto) return;
    if (
      !window.confirm(
        '¿Reajustar el dibujo del plano a las medidas reales actuales de todas las habitaciones? Podrás revertirlo con Deshacer.',
      )
    ) {
      return;
    }
    const seguirBloqueado = Boolean(proyecto.bloquearDibujoPlano);
    const plantasReajustadas = proyecto.plantas.map((p) => ({
      ...p,
      habitaciones: p.habitaciones.map((h) => {
        const x = h.geometriaDibujo?.x ?? h.x;
        const y = h.geometriaDibujo?.y ?? h.y;
        const actualizada: Habitacion = { ...h, x, y };
        if (seguirBloqueado) {
          actualizada.geometriaDibujo = crearInstantaneaGeometriaDibujo(actualizada);
        } else {
          delete actualizada.geometriaDibujo;
        }
        return actualizada;
      }),
    }));
    aplicarCambioProyecto({
      ...proyecto,
      plantas: plantasReajustadas,
    });
    mostrarToast('Dibujo reajustado a las medidas reales (reversible con Deshacer).');
  };

  const handleDividirHabitacion = (habId: string, opciones: OpcionesDivisionHabitacion) => {
    if (!proyecto || !plantaActiva) return;
    const habOriginal = plantaActiva.habitaciones.find((h) => h.id === habId);
    if (!habOriginal) return;

    const [hab1, hab2] = dividirHabitacion(habOriginal, opciones, plantaActiva.id);
    const nuevasHabitaciones = plantaActiva.habitaciones.flatMap((h) =>
      h.id === habId ? [hab1, hab2] : [h],
    );

    // Sin clave de agrupación para que quede como un único paso limpio en Deshacer (Ctrl+Z)
    aplicarCambioProyecto({
      ...proyecto,
      plantas: proyecto.plantas.map((p) =>
        p.id === plantaActiva.id ? { ...p, habitaciones: nuevasHabitaciones } : p,
      ),
    });
    setHabitacionSeleccionadaId(hab1.id);
    setElementoSeleccionado(null);
    mostrarToast(
      `«${habOriginal.nombre}» dividida en «${hab1.nombre}» y «${hab2.nombre}» (reversible con Deshacer).`,
    );
  };

  const handleAnadirHabitacion = () => {
    if (!proyecto || !plantaActiva) return;
    const nueva = crearHabitacionNueva(
      plantaActiva,
      undefined,
      Boolean(proyecto.bloquearDibujoPlano),
    );
    aplicarCambioProyecto({
      ...proyecto,
      plantas: proyecto.plantas.map((p) =>
        p.id === plantaActiva.id ? { ...p, habitaciones: [...p.habitaciones, nueva] } : p,
      ),
    });
    setHabitacionSeleccionadaId(nueva.id);
    mostrarToast(`"${nueva.nombre}" añadida a ${plantaActiva.nombre}.`);
  };

  const handleEliminarHabitacion = (id: string) => {
    if (!proyecto || !plantaActiva) return;
    const objetivo = plantaActiva.habitaciones.find((h) => h.id === id);
    if (!objetivo) return;
    if (!window.confirm(`¿Eliminar la habitación "${objetivo.nombre}"?`)) return;

    const restantes = plantaActiva.habitaciones.filter((h) => h.id !== id);
    aplicarCambioProyecto({
      ...proyecto,
      plantas: proyecto.plantas.map((p) =>
        p.id === plantaActiva.id ? { ...p, habitaciones: restantes } : p,
      ),
    });
    setHabitacionSeleccionadaId(restantes[0]?.id ?? null);
  };

  const handleIrAHabitacion = (plantaId: string, habId: string) => {
    setPlantaActivaId(plantaId);
    setHabitacionSeleccionadaId(habId);
    setVistaActiva('planta2d');
  };

  const handleSeleccionarPlantaYHabitacion = (plantaId: string, habId: string) => {
    setPlantaActivaId(plantaId);
    setHabitacionSeleccionadaId(habId);
    setElementoSeleccionado(null);
  };

  const inputArchivoOculto = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".json,application/json"
      onChange={handleArchivoSeleccionado}
      className="hidden"
    />
  );

  if (!proyecto || !plantaActiva) {
    return (
      <>
        {inputArchivoOculto}
        <EmptyState
          onSolicitarImportacion={abrirSelectorArchivo}
          onCrearDesdeCero={handleCrearDesdeCero}
          errorImportacion={errorImportacion}
        />
      </>
    );
  }

  const mostrarPanelEditor =
    vistaActiva === 'planta2d' || vistaActiva === 'alzado' || vistaActiva === 'vista3d';
  const orientacionNorteGrados = normalizarGrados(proyecto.orientacionNorteGrados ?? 0);
  const bloquearDibujoPlano = Boolean(proyecto.bloquearDibujoPlano);
  const paletaPinturas = proyecto.paletaPinturas ?? crearPaletaPinturasInicial();
  const hayCambiosSinRespaldar = Boolean(
    ultimoCambioIso && (!ultimaExportacionIso || ultimoCambioIso > ultimaExportacionIso),
  );

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50">
      {inputArchivoOculto}

      <TopBar
        nombreProyecto={proyecto.nombreProyecto}
        plantas={proyecto.plantas}
        plantaActivaId={plantaActiva.id}
        onCambiarPlanta={(id) => {
          setPlantaActivaId(id);
          const pl = proyecto.plantas.find((p) => p.id === id);
          setHabitacionSeleccionadaId(pl?.habitaciones[0]?.id ?? null);
          setElementoSeleccionado(null);
        }}
        vistaActiva={vistaActiva}
        onCambiarVista={(v) => {
          setVistaActiva(v);
          setEditorMovilAbierto(false);
        }}
        onImportar={abrirSelectorArchivo}
        onExportar={handleExportar}
        puedeDeshacer={historialUndo.length > 0}
        cantidadUndo={historialUndo.length}
        onDeshacer={handleDeshacer}
        onToggleEditorMovil={() => setEditorMovilAbierto((v) => !v)}
        mostrarBotonEditor={mostrarPanelEditor}
        sinConexion={sinConexion}
        actualizacionDisponible={actualizacionDisponible}
        onAplicarActualizacion={aplicarActualizacion}
        ultimaExportacionIso={ultimaExportacionIso}
        hayCambiosSinRespaldar={hayCambiosSinRespaldar}
      />

      {/* Aviso flotante (toast) */}
      {avisoToast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg lg:bottom-5">
          {avisoToast}
        </div>
      )}

      {/* Área principal: panel izquierdo en desktop/iPad horizontal + lienzo a la derecha */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Panel Editor en escritorio / iPad horizontal */}
        {mostrarPanelEditor && (
          <div className="hidden h-full w-[360px] shrink-0 lg:block xl:w-[390px]">
            <RoomEditorPanel
              planta={plantaActiva}
              habitacion={habitacionSeleccionada}
              paredActiva={paredActiva}
              onCambiarPared={setParedActiva}
              vistaActiva={vistaActiva}
              orientacionNorteGrados={orientacionNorteGrados}
              bloquearDibujoPlano={bloquearDibujoPlano}
              onToggleBloquearDibujoPlano={handleToggleBloquearDibujoPlano}
              onReajustarDibujoAMedidasReales={handleReajustarDibujoAMedidasReales}
              onRestaurarDibujoHabitacion={handleRestaurarDibujoHabitacion}
              onDividirHabitacion={handleDividirHabitacion}
              elementoSeleccionado={elementoSeleccionado}
              onSeleccionarElemento={setElementoSeleccionado}
              focoCampo={focoCampo}
              paletaPinturas={paletaPinturas}
              onActualizarPaletaPinturas={handleActualizarPaletaPinturas}
              onPintarTodasParedesPlanta={handlePintarTodasParedesPlanta}
              onSeleccionarHabitacion={handleSeleccionarHabitacion}
              onActualizarHabitacion={handleActualizarHabitacion}
              onActualizarHabitacionesPlanta={handleActualizarHabitacionesPlanta}
              onAnadirHabitacion={handleAnadirHabitacion}
              onEliminarHabitacion={handleEliminarHabitacion}
            />
          </div>
        )}

        {/* Drawer Editor en pantallas estrechas (móvil / iPad vertical) */}
        {mostrarPanelEditor && editorMovilAbierto && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => setEditorMovilAbierto(false)}
            />
            <div className="safe-top safe-bottom relative z-10 h-full w-[90vw] max-w-[390px] bg-white shadow-2xl">
              <RoomEditorPanel
                planta={plantaActiva}
                habitacion={habitacionSeleccionada}
                paredActiva={paredActiva}
                onCambiarPared={setParedActiva}
                vistaActiva={vistaActiva}
                orientacionNorteGrados={orientacionNorteGrados}
                bloquearDibujoPlano={bloquearDibujoPlano}
                onToggleBloquearDibujoPlano={handleToggleBloquearDibujoPlano}
                onReajustarDibujoAMedidasReales={handleReajustarDibujoAMedidasReales}
                onRestaurarDibujoHabitacion={handleRestaurarDibujoHabitacion}
                onDividirHabitacion={handleDividirHabitacion}
                elementoSeleccionado={elementoSeleccionado}
                onSeleccionarElemento={setElementoSeleccionado}
                focoCampo={focoCampo}
                paletaPinturas={paletaPinturas}
                onActualizarPaletaPinturas={handleActualizarPaletaPinturas}
                onPintarTodasParedesPlanta={handlePintarTodasParedesPlanta}
                onSeleccionarHabitacion={handleSeleccionarHabitacion}
                onActualizarHabitacion={handleActualizarHabitacion}
                onActualizarHabitacionesPlanta={handleActualizarHabitacionesPlanta}
                onAnadirHabitacion={handleAnadirHabitacion}
                onEliminarHabitacion={handleEliminarHabitacion}
                onCerrarMovil={() => setEditorMovilAbierto(false)}
              />
            </div>
          </div>
        )}

        {/* Lienzo / vista activa */}
        <main className="min-w-0 flex-1 overflow-hidden">
          {vistaActiva === 'planta2d' && (
            <Planta2DView
              planta={plantaActiva}
              habitacionSeleccionadaId={habitacionSeleccionada?.id ?? null}
              onSeleccionarHabitacion={handleSeleccionarHabitacion}
              onActualizarHabitacion={handleActualizarHabitacion}
              orientacionNorteGrados={orientacionNorteGrados}
              onCambiarOrientacion={handleCambiarOrientacion}
              bloquearDibujoPlano={bloquearDibujoPlano}
              onToggleBloquearDibujoPlano={handleToggleBloquearDibujoPlano}
              onAsegurarBloqueoDibujoPlano={handleAsegurarBloqueoDibujoPlano}
              elementoSeleccionado={elementoSeleccionado}
              onSeleccionarElemento={setElementoSeleccionado}
              mostrarMuebles={mostrarMuebles}
              onToggleMostrarMuebles={() => setMostrarMuebles((v) => !v)}
              onEnfocarMedida={handleEnfocarMedida}
              onInicioInteraccion={handleInicioInteraccion}
              onFinInteraccion={handleFinInteraccion}
            />
          )}
          {vistaActiva === 'alzado' && (
            <AlzadoParedView
              planta={plantaActiva}
              habitacion={habitacionSeleccionada}
              paredActiva={paredActiva}
              onCambiarPared={setParedActiva}
              onSeleccionarHabitacion={handleSeleccionarHabitacion}
              onActualizarHabitacion={handleActualizarHabitacion}
              orientacionNorteGrados={orientacionNorteGrados}
              bloquearDibujoPlano={bloquearDibujoPlano}
              paletaPinturas={paletaPinturas}
              onPintarTodasParedesPlanta={handlePintarTodasParedesPlanta}
              mostrarMuebles={mostrarMuebles}
              elementoSeleccionado={elementoSeleccionado}
              onSeleccionarElemento={setElementoSeleccionado}
              onInicioInteraccion={handleInicioInteraccion}
              onFinInteraccion={handleFinInteraccion}
            />
          )}
          {vistaActiva === 'superficies' && (
            <SuperficiesView
              proyecto={proyecto}
              onIrAHabitacion={handleIrAHabitacion}
              onActualizarPaletaPinturas={handleActualizarPaletaPinturas}
            />
          )}
          {vistaActiva === 'vista3d' && (
            <Vista3DView
              proyecto={proyecto}
              plantaActiva={plantaActiva}
              habitacionSeleccionada={habitacionSeleccionada}
              orientacionNorteGrados={orientacionNorteGrados}
              mostrarMuebles={mostrarMuebles}
              onToggleMostrarMuebles={() => setMostrarMuebles((v) => !v)}
              elementoSeleccionado={elementoSeleccionado}
              onSeleccionarElemento={setElementoSeleccionado}
              onSeleccionarHabitacion={handleSeleccionarHabitacion}
              onSeleccionarPlantaYHabitacion={handleSeleccionarPlantaYHabitacion}
            />
          )}
        </main>
      </div>

      <BottomNav vistaActiva={vistaActiva} onCambiarVista={setVistaActiva} />
    </div>
  );
}
