import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Armchair,
  Building2,
  DoorOpen,
  Eye,
  Home,
  Layers,
  Maximize2,
  Sun,
  Undo2,
  Zap,
} from 'lucide-react';
import { ElementoSeleccionado, Habitacion, Planta, ProyectoCasa } from '../types/casa';
import { getGeometriaVisualHabitacion } from '../utils/geometria';
import {
  Alcance3D,
  ElevacionPlanta3D,
  ModoTechos3D,
  construirEscenaCasa3D,
  disposeObject3D,
} from '../utils/builder3d';
import {
  ETIQUETAS_EPOCA_SOLAR,
  EpocaSolar,
  calcularPosicionSolar3D,
  formatearHoraDecimal,
} from '../utils/sol3d';

interface Vista3DViewProps {
  proyecto: ProyectoCasa;
  plantaActiva: Planta;
  habitacionSeleccionada: Habitacion | null;
  orientacionNorteGrados: number;
  mostrarMuebles: boolean;
  onToggleMostrarMuebles: () => void;
  elementoSeleccionado: ElementoSeleccionado | null;
  onSeleccionarElemento: (sel: ElementoSeleccionado | null) => void;
  onSeleccionarHabitacion: (id: string) => void;
  onSeleccionarPlantaYHabitacion: (plantaId: string, habId: string) => void;
}

type ModoCamara3D = 'maqueta' | 'interior';

export const Vista3DView: React.FC<Vista3DViewProps> = ({
  proyecto,
  plantaActiva,
  habitacionSeleccionada,
  orientacionNorteGrados,
  mostrarMuebles,
  onToggleMostrarMuebles,
  elementoSeleccionado,
  onSeleccionarElemento,
  onSeleccionarHabitacion,
  onSeleccionarPlantaYHabitacion,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Controles de visualización
  const [alcance, setAlcance] = useState<Alcance3D>('planta');
  const [separacionPlantasM, setSeparacionPlantasM] = useState<number>(0);
  const [modoTechos, setModoTechos] = useState<ModoTechos3D>('ocultos');
  const [modoCamara, setModoCamara] = useState<ModoCamara3D>('maqueta');
  const [puertasAbiertas, setPuertasAbiertas] = useState<boolean>(false);
  const [mostrarInstalaciones, setMostrarInstalaciones] = useState<boolean>(false);

  // Luz solar
  const [panelSolAbierto, setPanelSolAbierto] = useState<boolean>(false);
  const [horaSolar, setHoraSolar] = useState<number>(12.5);
  const [epocaSolar, setEpocaSolar] = useState<EpocaSolar>('equinoccio');

  // Referencias WebGL persistentes durante la vida del componente
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const casaGroupRef = useRef<THREE.Group | null>(null);
  const interactablesRef = useRef<THREE.Object3D[]>([]);
  const boundsRef = useRef<THREE.Box3>(new THREE.Box3());
  const centerRef = useRef<THREE.Vector3>(new THREE.Vector3(4, 1.3, 3));
  const elevacionesRef = useRef<Map<string, ElevacionPlanta3D>>(new Map());

  // Memoria de cámara de maqueta para restaurar al salir de Vista Interior
  const camMaquetaBackupRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const modoTechosPrevioRef = useRef<ModoTechos3D>('ocultos');
  const primerEncuadreHechoRef = useRef<boolean>(false);
  const ultimoContextoEncuadreRef = useRef<string>('');

  // Callbacks actualizados por ref para el listener del canvas (evita recrear renderer)
  const callbacksRef = useRef({
    plantaActivaId: plantaActiva.id,
    onSeleccionarHabitacion,
    onSeleccionarPlantaYHabitacion,
    onSeleccionarElemento,
  });
  callbacksRef.current = {
    plantaActivaId: plantaActiva.id,
    onSeleccionarHabitacion,
    onSeleccionarPlantaYHabitacion,
    onSeleccionarElemento,
  };

  const estadoSolar = useMemo(
    () => calcularPosicionSolar3D(horaSolar, epocaSolar, orientacionNorteGrados, 28),
    [horaSolar, epocaSolar, orientacionNorteGrados],
  );

  const aplicarConfigOrbitMaqueta = useCallback((controls: OrbitControls) => {
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.rotateSpeed = 0.72;
    controls.minDistance = 1.2;
    controls.maxDistance = 60;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
  }, []);

  const encuadrarMaqueta = useCallback(() => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;

    const bounds = boundsRef.current;
    const center = centerRef.current.clone();
    const size = new THREE.Vector3(8, 3, 6);
    if (!bounds.isEmpty()) {
      bounds.getSize(size);
    }
    const maxDim = Math.max(size.x, size.y, size.z, 4);
    const dist = maxDim * 1.42;

    cam.fov = 45;
    cam.updateProjectionMatrix();
    cam.position.set(center.x + dist * 0.62, center.y + dist * 0.74, center.z + dist * 0.72);
    controls.target.copy(center);
    aplicarConfigOrbitMaqueta(controls);
    controls.update();
  }, [aplicarConfigOrbitMaqueta]);

  const posicionarCamaraInterior = useCallback(
    (hab: Habitacion) => {
      const cam = cameraRef.current;
      const controls = controlsRef.current;
      if (!cam || !controls) return;

      const geom = getGeometriaVisualHabitacion(hab, Boolean(proyecto.bloquearDibujoPlano));
      const yBaseM =
        alcance === 'casa' ? (elevacionesRef.current.get(plantaActiva.id)?.yBaseM ?? 0) : 0;
      const cx = geom.centroEtiqueta.x / 100;
      const cz = geom.centroEtiqueta.y / 100;
      const alturaOjosM = Math.min(1.7, Math.max(1.2, hab.alturaTechoCm / 100 - 0.25));
      const cy = yBaseM + alturaOjosM;

      cam.fov = 68;
      cam.updateProjectionMatrix();
      cam.position.set(cx, cy, cz);
      controls.target.set(cx, cy - 0.02, cz - 0.14);
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.enableRotate = true;
      controls.rotateSpeed = -0.55;
      controls.minDistance = 0.08;
      controls.maxDistance = 0.22;
      controls.minPolarAngle = Math.PI * 0.12;
      controls.maxPolarAngle = Math.PI * 0.88;
      controls.update();
    },
    [alcance, plantaActiva.id, proyecto.bloquearDibujoPlano],
  );

  const handleEntrarHabitacion = () => {
    if (!habitacionSeleccionada || !cameraRef.current || !controlsRef.current) return;
    if (modoCamara === 'maqueta') {
      camMaquetaBackupRef.current = {
        pos: cameraRef.current.position.clone(),
        target: controlsRef.current.target.clone(),
      };
      modoTechosPrevioRef.current = modoTechos;
    }
    setModoTechos('visibles');
    setModoCamara('interior');
    posicionarCamaraInterior(habitacionSeleccionada);
  };

  const handleVolverMaqueta = useCallback(() => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    setModoCamara('maqueta');
    setModoTechos(modoTechosPrevioRef.current);

    if (cam && controls) {
      cam.fov = 45;
      cam.updateProjectionMatrix();
      aplicarConfigOrbitMaqueta(controls);
      if (camMaquetaBackupRef.current) {
        cam.position.copy(camMaquetaBackupRef.current.pos);
        controls.target.copy(camMaquetaBackupRef.current.target);
        controls.update();
      } else {
        encuadrarMaqueta();
      }
    }
  }, [aplicarConfigOrbitMaqueta, encuadrarMaqueta]);

  // Si estamos en Vista Interior y cambia la habitación seleccionada o el alcance, recolocamos a 170 cm
  useEffect(() => {
    if (modoCamara === 'interior' && habitacionSeleccionada) {
      posicionarCamaraInterior(habitacionSeleccionada);
    }
  }, [modoCamara, habitacionSeleccionada, separacionPlantasM, posicionarCamaraInterior]);

  // 1. Inicialización única de Scene, Camera, Renderer, Lights, OrbitControls, ResizeObserver y Raycaster
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e6f0f8');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.08, 160);
    camera.position.set(10, 9, 11);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    aplicarConfigOrbitMaqueta(controls);
    controlsRef.current = controls;

    // Luces base + sol direccional con sombras suaves
    const hemiLight = new THREE.HemisphereLight('#f0f9ff', '#cbd5e1', 0.65);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const ambientLight = new THREE.AmbientLight('#ffffff', 0.35);
    scene.add(ambientLight);
    ambientLightRef.current = ambientLight;

    const sunLight = new THREE.DirectionalLight('#fff7e8', 1.4);
    sunLight.castShadow = true;
    const shadowRes = window.innerWidth <= 1024 ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.camera.left = -14;
    sunLight.shadow.camera.right = 14;
    sunLight.shadow.camera.top = 14;
    sunLight.shadow.camera.bottom = -14;
    scene.add(sunLight);
    scene.add(sunLight.target);
    sunLightRef.current = sunLight;

    // Base de terreno discreta que recibe sombras exteriores
    const groundGeo = new THREE.PlaneGeometry(140, 140);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.26;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(40, 40, '#cbd5e1', '#dce4ee');
    gridHelper.position.set(4, -0.258, 3);
    scene.add(gridHelper);

    // Raycasting de clic / toque (< 6 px) para seleccionar habitaciones en 3D
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownInfo: { x: number; y: number; id: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pointerDownInfo = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownInfo || pointerDownInfo.id !== e.pointerId) return;
      const dist = Math.hypot(e.clientX - pointerDownInfo.x, e.clientY - pointerDownInfo.y);
      pointerDownInfo = null;
      if (dist >= 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(interactablesRef.current, false);
      const primero = hits.find((h) => typeof h.object.userData?.habitacionId === 'string');
      if (!primero) return;

      const habId = primero.object.userData.habitacionId as string;
      const plantaId = primero.object.userData.plantaId as string;
      const muebleId = primero.object.userData.muebleId as string | undefined;
      const escaleraId = primero.object.userData.escaleraId as string | undefined;

      if (plantaId && plantaId !== callbacksRef.current.plantaActivaId) {
        callbacksRef.current.onSeleccionarPlantaYHabitacion(plantaId, habId);
      } else {
        callbacksRef.current.onSeleccionarHabitacion(habId);
      }

      if (escaleraId) {
        callbacksRef.current.onSeleccionarElemento({
          habitacionId: habId,
          tipo: 'escalera',
          id: escaleraId,
        });
      } else if (muebleId) {
        callbacksRef.current.onSeleccionarElemento({
          habitacionId: habId,
          tipo: 'mueble',
          id: muebleId,
        });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver para adaptarse al instante al rotar el iPad o redimensionar el panel
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      casaGroupRef.current = null;
      interactablesRef.current = [];
      primerEncuadreHechoRef.current = false;
    };
  }, [aplicarConfigOrbitMaqueta]);

  // 2. Reconstrucción reactiva de la geometría 3D en tiempo real al cambiar el proyecto u opciones
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (casaGroupRef.current) {
      scene.remove(casaGroupRef.current);
      disposeObject3D(casaGroupRef.current);
      casaGroupRef.current = null;
    }

    const res = construirEscenaCasa3D(proyecto, {
      alcance,
      plantaActivaId: plantaActiva.id,
      habitacionSeleccionadaId: habitacionSeleccionada?.id ?? null,
      muebleSeleccionadoId:
        elementoSeleccionado?.tipo === 'mueble' ? elementoSeleccionado.id : null,
      escaleraSeleccionadaId:
        elementoSeleccionado?.tipo === 'escalera' ? elementoSeleccionado.id : null,
      modoTechos,
      puertasAbiertas,
      mostrarInstalaciones,
      mostrarMuebles,
      separacionPlantasM,
    });

    scene.add(res.root);
    casaGroupRef.current = res.root;
    interactablesRef.current = res.interactables;
    boundsRef.current = res.bounds;
    centerRef.current = res.center;
    elevacionesRef.current = res.elevacionesPorPlanta;

    // Ajustar el frustum de sombras al tamaño real visible
    const sun = sunLightRef.current;
    if (sun && !res.bounds.isEmpty()) {
      const size = new THREE.Vector3();
      res.bounds.getSize(size);
      const r = Math.max(9, Math.max(size.x, size.y, size.z) * 0.95);
      sun.shadow.camera.left = -r;
      sun.shadow.camera.right = r;
      sun.shadow.camera.top = r;
      sun.shadow.camera.bottom = -r;
      sun.shadow.camera.updateProjectionMatrix();
      sun.target.position.copy(res.center);
    }

    // Encuadrar cámara solo la primera vez o al cambiar de planta/alcance en modo maqueta
    const claveContexto = `${alcance}:${alcance === 'planta' ? plantaActiva.id : 'all'}`;
    if (
      modoCamara === 'maqueta' &&
      (!primerEncuadreHechoRef.current || ultimoContextoEncuadreRef.current !== claveContexto)
    ) {
      encuadrarMaqueta();
      primerEncuadreHechoRef.current = true;
      ultimoContextoEncuadreRef.current = claveContexto;
    }
  }, [
    proyecto,
    plantaActiva.id,
    habitacionSeleccionada?.id,
    elementoSeleccionado,
    alcance,
    modoTechos,
    puertasAbiertas,
    mostrarInstalaciones,
    mostrarMuebles,
    separacionPlantasM,
    modoCamara,
    encuadrarMaqueta,
  ]);

  // 3. Actualización en vivo de la luz solar según hora, época y brújula
  useEffect(() => {
    const sun = sunLightRef.current;
    const hemi = hemiLightRef.current;
    const amb = ambientLightRef.current;
    const scene = sceneRef.current;
    if (!sun || !hemi || !amb || !scene) return;

    const c = centerRef.current;
    sun.position.set(c.x + estadoSolar.x, c.y + estadoSolar.y, c.z + estadoSolar.z);
    sun.target.position.copy(c);
    sun.intensity = estadoSolar.intensidadSol;
    sun.color.set(estadoSolar.colorSolHex);
    hemi.intensity = estadoSolar.intensidadAmbiente;
    amb.intensity = estadoSolar.esDeDia ? 0.32 : 0.42;
    scene.background = new THREE.Color(estadoSolar.colorCieloHex);
  }, [estadoSolar, alcance, plantaActiva.id, separacionPlantasM]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-slate-200">
      {/* Contenedor WebGL con touch-action: none para iPad/iPhone */}
      <div ref={mountRef} className="h-full w-full flex-1" style={{ touchAction: 'none' }} />

      {/* Barra flotante superior */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
        {/* Grupo izquierdo: Alcance + Techos + Separar plantas */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Alcance: Planta activa vs Casa completa */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md backdrop-blur">
            <button
              type="button"
              onClick={() => {
                setAlcance('planta');
                if (modoCamara === 'interior') handleVolverMaqueta();
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                alcance === 'planta'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              <span>Planta activa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAlcance('casa');
                if (modoCamara === 'interior') handleVolverMaqueta();
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                alcance === 'casa'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Casa completa (3 plantas)</span>
            </button>
          </div>

          {/* Control de techos */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md backdrop-blur">
            <span className="hidden sm:inline px-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
              Techos
            </span>
            {(
              [
                { id: 'ocultos', label: 'Ocultos' },
                { id: 'semitransparentes', label: 'Semi' },
                { id: 'visibles', label: 'Visibles' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModoTechos(opt.id)}
                className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  modoTechos === opt.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Separar plantas (vista explotada vertical en modo Casa completa) */}
          {alcance === 'casa' && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-2.5 py-1.5 shadow-md backdrop-blur">
              <button
                type="button"
                onClick={() => setSeparacionPlantasM((v) => (v > 0 ? 0 : 1.8))}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  separacionPlantasM > 0
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Separar plantas</span>
              </button>
              <input
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={separacionPlantasM}
                onChange={(e) => setSeparacionPlantasM(Number(e.target.value))}
                aria-label="Separación vertical entre plantas en metros"
                className="h-2 w-20 cursor-pointer accent-indigo-600 sm:w-24"
              />
              <span className="w-10 text-right font-mono text-[11px] font-bold text-slate-600">
                {separacionPlantasM.toFixed(1)}m
              </span>
            </div>
          )}
        </div>

        {/* Grupo derecho: Puertas, Instalaciones, Cámara interior / maqueta y Centrar */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMostrarMuebles}
            aria-pressed={mostrarMuebles}
            title={mostrarMuebles ? 'Ocultar muebles (ver casa vacía)' : 'Mostrar muebles'}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur transition ${
              mostrarMuebles
                ? 'border-sky-400 bg-sky-600 text-white hover:bg-sky-700'
                : 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Armchair className="h-4 w-4" />
            <span className="hidden sm:inline">Muebles</span>
          </button>

          <button
            type="button"
            onClick={() => setPuertasAbiertas((v) => !v)}
            aria-pressed={puertasAbiertas}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur transition ${
              puertasAbiertas
                ? 'border-amber-400 bg-amber-500 text-white hover:bg-amber-600'
                : 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <DoorOpen className="h-4 w-4" />
            <span>{puertasAbiertas ? 'Cerrar puertas' : 'Abrir puertas'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMostrarInstalaciones((v) => !v)}
            aria-pressed={mostrarInstalaciones}
            title="Mostrar u ocultar enchufes, interruptores y puntos de luz"
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur transition ${
              mostrarInstalaciones
                ? 'border-sky-400 bg-sky-600 text-white hover:bg-sky-700'
                : 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Zap className="h-4 w-4" />
            <span className="hidden sm:inline">Instalaciones</span>
          </button>

          {modoCamara === 'maqueta' ? (
            <button
              type="button"
              onClick={handleEntrarHabitacion}
              disabled={!habitacionSeleccionada}
              title="Colocar cámara a 170 cm dentro de la habitación seleccionada"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-500 bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Eye className="h-4 w-4" />
              <span>Entrar en habitación</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleVolverMaqueta}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white shadow-md transition hover:bg-slate-800"
            >
              <Undo2 className="h-4 w-4" />
              <span>Volver a maqueta</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (modoCamara === 'interior' && habitacionSeleccionada) {
                posicionarCamaraInterior(habitacionSeleccionada);
              } else {
                encuadrarMaqueta();
              }
            }}
            title="Centrar vista"
            aria-label="Centrar vista"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Indicador de estancia seleccionada en Vista Interior */}
      {modoCamara === 'interior' && habitacionSeleccionada && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-xl bg-slate-900/85 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur sm:top-16">
          Vista interior (170 cm) ·{' '}
          <span className="text-emerald-300">{habitacionSeleccionada.nombre}</span> · Arrastra para
          mirar 360°
        </div>
      )}

      {/* Panel plegable inferior izquierdo: Luz solar real conectada a orientacionNorteGrados */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-col items-start gap-2">
        {panelSolAbierto && (
          <div className="pointer-events-auto w-[285px] rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Sun className="h-4 w-4 text-amber-500" />
                Luz solar real (Norte {orientacionNorteGrados}°)
              </span>
              <span className="font-mono text-xs font-extrabold text-amber-700">
                {formatearHoraDecimal(horaSolar)}
              </span>
            </div>

            <div className="mt-2.5 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>07:00</span>
                  <span>
                    {estadoSolar.esDeDia
                      ? `Sol desde ${estadoSolar.rumboDesde} · ${estadoSolar.elevacionGrados}°`
                      : 'Crepúsculo / bajo horizonte'}
                  </span>
                  <span>21:00</span>
                </div>
                <input
                  type="range"
                  min={7}
                  max={21}
                  step={0.25}
                  value={horaSolar}
                  onChange={(e) => setHoraSolar(Number(e.target.value))}
                  aria-label="Hora del día"
                  className="mt-1 h-2 w-full cursor-pointer accent-amber-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(['invierno', 'equinoccio', 'verano'] as EpocaSolar[]).map((ep) => (
                  <button
                    key={ep}
                    type="button"
                    onClick={() => setEpocaSolar(ep)}
                    className={`min-h-[34px] rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      epocaSolar === ep
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {ETIQUETAS_EPOCA_SOLAR[ep]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setPanelSolAbierto((v) => !v)}
          aria-expanded={panelSolAbierto}
          className={`pointer-events-auto inline-flex min-h-[42px] items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold shadow-md backdrop-blur transition ${
            panelSolAbierto
              ? 'border-amber-400 bg-amber-50/95 text-amber-900'
              : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Sun className="h-4 w-4 text-amber-500" />
          <span>Luz solar</span>
          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-800">
            {formatearHoraDecimal(horaSolar)}
          </span>
        </button>
      </div>

      {/* Ayuda discreta de gestos en esquina inferior derecha */}
      <div className="pointer-events-none absolute bottom-3 right-3 z-10 hidden md:flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/85 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm backdrop-blur">
        <span>
          {habitacionSeleccionada
            ? `Activa: ${habitacionSeleccionada.nombre}`
            : 'Toca una habitación para editarla'}
        </span>
        <span>·</span>
        <span>
          {modoCamara === 'maqueta'
            ? '1 dedo/izq: girar · 2 dedos/der: mover · pellizco/rueda: zoom'
            : 'Arrastra para mirar 360°'}
        </span>
      </div>
    </div>
  );
};
