# SPEC.md — Especificaciones Permanentes de `mi-casa-3d`

Este documento define las reglas permanentes de arquitectura, funcionalidad, privacidad y compatibilidad del proyecto **`mi-casa-3d`**. Todo desarrollo futuro debe respetar estrictamente estas especificaciones.

---

## 1. Objetivo

Aplicación web **PWA** (**React + Vite + TypeScript**) para diseñar, medir y decorar una vivienda de **3 plantas** (**Planta Baja**, **Planta 1** y **Planta 2**) con **habitaciones renombrables**.

---

## 2. Tres vistas sincronizadas a partir de un único JSON

Toda la aplicación se alimenta de un **único modelo de datos JSON**. Cualquier cambio sobre el modelo se refleja de forma sincronizada e inmediata en tres vistas:

1. **Planta 2D (SVG):**
   - Vista superior de cada planta y de cada habitación.
   - Líneas de cota visibles que se actualizan al instante al editar cualquier medida.
   - Las zonas de techo con distinta altura se representan con **línea discontinua** y **etiqueta de altura**.

2. **Alzado de pared 2D (SVG):**
   - Vista frontal de cada pared individual (**Norte**, **Sur**, **Este**, **Oeste**).
   - Muestra medidas horizontales, alturas desde el suelo y el **perfil real del techo** (incluyendo escalones si hay zonas con distinta altura en esa pared).
   - Permite situar con precisión ventanas, puertas, interruptores, enchufes y elementos arquitectónicos.

3. **Vista 3D (Three.js):**
   - Representación volumétrica sincronizada en tiempo real.
   - Respeta la altura individual de cada habitación.
   - Dibuja los desniveles o falsos techos definidos en `zonasTecho`.

---

## 3. Elementos editables

Todos los elementos editables almacenan sus dimensiones y su posición en **centímetros (`cm`)**:

- **Proyecto (nivel raíz):**
  - `orientacionNorteGrados` (`number` opcional, de `0` a `359`, por defecto `0`): ángulo del Norte real sobre la Planta 2D (`0°` = arriba, `90°` = derecha, `180°` = abajo, `270°` = izquierda). Permite rotar la brújula y traducir en la interfaz las 4 claves internas de pared (`norte`, `este`, `sur`, `oeste`) a su rumbo cardinal real en 8 direcciones (`Norte`, `Noreste`, `Este`, `Sureste`, `Sur`, `Suroeste`, `Oeste`, `Noroeste`) mediante `(anguloParedPantalla - orientacionNorteGrados + 360) % 360`, sin alterar nunca las claves internas del JSON.
  - `bloquearDibujoPlano` (`boolean` opcional, por defecto `false`): activa el modo «Bloquear dibujo del plano» para editar medidas reales sin mover, separar ni solapar el esquema visual de la planta.
- **Habitaciones:**
  - Nombre editable.
  - Ancho y largo totales (`anchoCm`, `largoCm`).
  - Forma opcional `forma`: `"rectangular" | "L"` (por defecto `"rectangular"` para retrocompatibilidad total). Cuando `forma === "L"`, incluye `recorte`: `{ esquina: "NO" | "NE" | "SO" | "SE", anchoCm: number, largoCm: number }`, generando un polígono continuo de 6 vértices y 6 paredes perimetrales ordenadas en sentido horario sin ninguna línea divisoria interna.
  - Instantánea visual opcional `geometriaDibujo`: `{ x: number, y: number, anchoCm: number, largoCm: number, recorte?: { esquina, anchoCm, largoCm } }` (retrocompatible; se guarda automáticamente al activar `bloquearDibujoPlano` en cualquier habitación que aún no la tenga).
  - Indicador `esExterior` (`boolean`) para distinguir espacios exteriores (patio, terraza, etc.) de estancias interiores.
  - Campo opcional `grupoHabitacion` (`string`) mantenido por retrocompatibilidad con archivos JSON que agrupen subzonas.
  - Altura principal de techo individual por habitación.
  - Zonas de techo a distinta altura dentro de la misma habitación (`zonasTecho`: falsos techos / desniveles).
  - Color por pared individual, suelo y techo.
  - En cada pared del perímetro (`norte`, `sur`, `este`, `oeste`, y además `recorte_h` y `recorte_v` en habitaciones con `forma === "L"`):
    - `tipo`: `"tabique" | "abierta" | "parcial"`.
    - `tramoAbiertoCm` (`number`, obligatorio cuando `tipo === "parcial"`): longitud en centímetros sin tabique, para no dibujar ni sumar superficie de muros inexistentes en pasos abiertos.
    - Convención única en las 4 o 6 paredes: `posicionCm = 0` es siempre el extremo izquierdo mirando esa pared de frente desde el interior de la habitación.
- **Puertas y ventanas:**
  - Posición en pared (`posicionCm`, medida desde el borde izquierdo mirando la pared de frente desde el interior), ancho, alto, altura desde el suelo (ventanas) y configuración detallada de apertura (retrocompatible con el campo histórico `apertura` en puertas):
    - `tipoApertura`: `"hoja" | "doble_hoja" | "corredera" | "fija"` (`"fija"` solo en ventanas).
    - `sentidoApertura`: `"interior" | "exterior"` (para `"hoja"` y `"doble_hoja"`).
    - `ladoBisagra`: `"izquierda" | "derecha"` (para `"hoja"` simple, mirando la pared de frente desde el interior de la habitación).
    - `deslizamientoCorredera`: `"izquierda" | "derecha" | "doble"` (para `"corredera"`).
- **Instalaciones eléctricas:**
  - Enchufes, interruptores, puntos de luz, tomas de TV/red y termostatos.
  - Cada elemento registra pared, distancia desde esquina izquierda (`posicionCm`), altura desde el suelo (`alturaSueloCm`), `unidades`, `notas` y dimensiones opcionales `anchoCm` y `altoCm` (retrocompatibles: si faltan, se calculan automáticamente a partir de `unidades` y `tipo`, por ejemplo `Math.max(1, unidades || 1) * 8 × 8 cm` o `10 × 10 cm` en termostato/punto de luz).
- **Edición interactiva directa en 2D y Alzado:**
  - Puertas, ventanas, instalaciones eléctricas y elementos arquitectónicos pueden seleccionarse explícitamente sobre el plano 2D o el alzado para moverlos o redimensionarlos arrastrando desde sus tiradores de esquina/extremo (con esquina opuesta fija, redondeo a 1 cm entero, límites de muro/techo y áreas táctiles amplias para iPad/iPhone).
- **Elementos arquitectónicos:**
  - Pilares, mochetas, vigas, armarios empotrados, radiadores, unidades de aire acondicionado, bajantes o huecos de escalera.
- **Muebles y decoración paramétricos:**
  - Dimensiones exactas en `cm`, posición, rotación y altura.

---

## 4. Comportamiento dinámico

- Se parte de **medidas estimadas** que pueden afinarse progresivamente conforme se miden las estancias reales.
- Al editar cualquier medida (incluidas alturas de techo y desniveles), las proporciones se recalculan automáticamente en las **tres vistas** y las nuevas cifras figuran de inmediato en los planos 2D.

---

## 5. Privacidad (arquitectura carcasa vacía)

- El código fuente **NUNCA** debe incluir los planos ni el archivo `casa.json` incrustados en el repositorio ni en el paquete final (`dist`).
- La aplicación funciona como una carcasa vacía cuyos datos personales residen únicamente en el dispositivo del usuario:
  - Persistencia automática en `localStorage`.
  - Copia de seguridad y traslado entre dispositivos mediante botones de **Exportar JSON** e **Importar JSON**.
- Las carpetas `planos/` y `mis-datos-privados/` permanecen siempre excluidas del control de versiones mediante `.gitignore`.

---

## 6. Compatibilidad obligatoria

- Compatible con **ordenador** y **iPad/iPhone**:
  - **PWA offline** (instalable y utilizable sin conexión).
  - **Interfaz táctil** adaptada a pantallas táctiles.
  - Campos numéricos con `inputMode="decimal"`.
  - En la vista 3D (Three.js), limitar el `dpr` a un **máximo de `2`** para garantizar fluidez y evitar consumo excesivo de memoria en dispositivos iOS/iPadOS.

---

## 7. Unidades

- **Todas las medidas internas se guardan siempre en centímetros (`cm`).**

---

## 8. Cálculo automático de superficies en tiempo real

La aplicación incorpora un módulo de cálculo automático de superficies en tiempo real que deriva siempre todas las áreas directamente desde las medidas actuales del modelo JSON. **Las superficies nunca se almacenan en `casa.json`.**

### Niveles de desglose
- **Por habitación:** desglose individual por estancia y, adicionalmente, vista agrupada para habitaciones en forma de L que compartan el mismo `grupoHabitacion`.
- **Por planta:** totales acumulados de cada planta (Planta Baja, Planta 1 y Planta 2).
- **Total de toda la vivienda:** suma global de las tres plantas.

### Magnitudes calculadas (siempre en `m²` con 2 decimales)
1. **Superficie de suelo:**
   - Área horizontal de cada habitación (`anchoCm * largoCm / 10000`).
   - En los totales por planta y total vivienda se distingue explícitamente entre **"Interior"** (`esExterior: false`) y **"Exterior"** (`esExterior: true`).
2. **Superficie de techo:**
   - Si `esExterior` es `true`, la superficie de techo es siempre **`0,00 m²`**.
   - Si `esExterior` es `false` y existen `zonasTecho`, se indica el **total horizontal** del techo y, aparte, la **superficie vertical de los frentes/escalones del desnivel**.
3. **Superficie de paredes:**
   - **Paredes brutas:** suma de las paredes con tabique real, excluyendo por completo las paredes con `tipo: "abierta"`, descontando `tramoAbiertoCm` en las paredes con `tipo: "parcial"` y respetando las alturas rebajadas definidas en `zonasTecho`.
   - **Paredes netas:** superficie de paredes brutas menos el área de huecos de **puertas** y **ventanas**, ofreciendo además una **opción en la UI** para restar también el área frontal de los **armarios empotrados** (`tipo: "armario_empotrado"`).

---

## 9. Desplazamiento rígido en cadena, recolocación magnética e historial Deshacer

- **Regla estricta de desplazamiento rígido:** al modificar `anchoCm`, `largoCm`, `recorte.anchoCm`, `recorte.largoCm` o los tramos restantes de una habitación, **nunca** se alteran las dimensiones ni el recorte de ninguna habitación vecina; únicamente se traslada su posición (`x` o `y`).
- **Dos modos en el Panel Editor:**
  - **«Pegadas (empujar / tirar)»** (activo por defecto): propaga el desplazamiento en cadena mediante **BFS** con conjunto `Set` de visitados (sin desplazamientos dobles) usando los segmentos reales de `getGeometriaHabitacion(hab)` (tolerancia de contacto pared con pared `<= 2 cm` y solapamiento perpendicular `> 5 cm` para ignorar contactos solo por esquina), tanto en habitaciones rectangulares como en L y en sus muros de recorte.
  - **«Libre (solo esta)»**: redimensiona únicamente la habitación seleccionada de forma aislada.
- **Elección del borde móvil (Ancla):**
  - En `anchoCm`: borde **Derecho** (por defecto, `x` fijo) o **Izquierdo** (borde derecho fijo, `x` ajustado en `-delta`).
  - En `largoCm`: borde **Inferior** (por defecto, `y` fijo) o **Superior** (borde inferior fijo, `y` ajustado en `-delta`).
- **Modo «Mover habitaciones» en Planta 2D:** desactivado por defecto; al activarlo permite arrastrar cualquier estancia con imán magnético automático (`<= 12 cm`) contra muros y esquinas de otras habitaciones, mostrando líneas guía discontinuas finas y redondeando a `1 cm` entero, sin interferir con el arrastre de puertas/ventanas cuando está desactivado.
- **Historial «Deshacer» (`Ctrl+Z`):** botón siempre accesible en la barra superior con los últimos **20 cambios** de la sesión para revertir al instante cualquier ajuste de medidas o posición.

---

## 10. Vista 3D en tiempo real (Three.js)

- **Motor directo sin wrappers:** construida con `three` y `OrbitControls`, sincronizada en vivo con el estado de la aplicación y con el Panel Editor izquierdo (sin reiniciar la cámara al editar medidas, colores o elementos).
- **Escala y geometría arquitectónica (`1 unidad = 1 metro = cm / 100`):**
  - Suelos y forjados (`25 cm`) mediante `THREE.Shape` desde `getGeometriaHabitacion(hab)` (4 vértices rectangulares o 6 en L sin líneas internas), diferenciando zonas `esExterior: true` (sin techo y con petos bajos donde no existan huecos altos).
  - Paredes perimetrales (4 o 6 segmentos) extruidas con huecos perforados reales (puertas contorneadas hasta el suelo y ventanas perforadas con `THREE.Path`), respetando colores por pared y tipos `tabique`, `parcial` y `abierta`.
  - Techos principales a `alturaTechoCm` y falsos techos `zonasTecho` como volúmenes reales descolgados, con control rápido **Ocultos / Semitransparentes / Visibles**.
  - Puertas y ventanas con marcos, cristal semitransparente que deja pasar la luz solar, hojas según `tipoApertura`, `sentidoApertura`, `ladoBisagra` y `deslizamientoCorredera` e interruptor **«Abrir puertas»** (`0°` / `45°` / corredera).
  - Elementos arquitectónicos a escala y visualización opcional de instalaciones eléctricas (**«Mostrar instalaciones»**).
- **Alcance, cámara e iluminación solar:**
  - **Planta activa** vs **Casa completa (3 plantas)** con forjados de `25 cm` y control **«Separar plantas»** (vista explotada vertical).
  - **Modo Maqueta (Órbita)** y **Vista Interior** a altura de ojos (`170 cm`, activando techos visibles automáticamente y giro 360°), con raycasting táctil/ratón (`< 6 px`) para seleccionar habitaciones.
  - **Luz solar real** (`DirectionalLight` con sombras suaves + luz hemisférica/ambiental) conectada a `orientacionNorteGrados`, con panel plegable de hora (`7:00`–`21:00`) y época (`Invierno` / `Prim.–Otoño` / `Verano`).
- **Rendimiento iPad/iPhone:** `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`, `touch-action: none`, `ResizeObserver` y liberación recursiva con `.dispose()` de geometrías, materiales, controles y renderer al actualizar o desmontar.

---

## 11. Sistema de pintura y calculadora automática de litros

- **Paleta de pinturas del proyecto (`paletaPinturas` a nivel de proyecto en `casa.json`):**
  - Array editable de muestras `{ id, nombre, codigo?, colorHex, uso ("pared" | "techo" | "ambos"), rendimientoM2PorLitro (por defecto 10), manos (por defecto 2) }`.
  - Retrocompatibilidad: si un `casa.json` cargado aún no incluye `paletaPinturas`, la app inicializa 5 muestras editables de partida (`Blanco mate #F8F8F6`, `Blanco roto #F2EFE9`, `Greige #CFC8BE`, `Azul suave #8FA8B8` y `Arena #D9CBB8`).
  - Se guarda `colorTechoHex` (opcional, sincronizado con `techoColorHex` / `colorHex` para compatibilidad con versiones anteriores) en cada habitación y en cada `zonaTecho`.
- **Controles rápidos de pintura (Editor y Alzado 2D):**
  - Selección con un clic/toque desde `paletaPinturas` o color libre HEX sobre la pared activa, además de botones rápidos **«Aplicar a todas las paredes de esta habitación»**, **«Pintar techo de esta habitación»** y **«Aplicar a todas las paredes de esta planta»** (reversibles con **Deshacer**).
  - Reflejo instantáneo en Alzado 2D y en la Vista 3D con acabado mate realista sensible a la luz solar.
- **Calculadora de pintura en la pestaña Superficies («Resumen de pintura»):**
  - Agrupa en tiempo real los `m²` netos de paredes (excluyendo tramos abiertos y respetando el interruptor de descontar armarios empotrados) y techos por cada color/muestra asignada, desglosado por planta y total vivienda.
  - Calcula los litros estimados con `(m2 * manos / rendimientoM2PorLitro) * (1 + margenDesperdicio)`, permitiendo ajustar el margen de desperdicio (por defecto `10%`), rendimiento y manos en directo.

---

## 12. Muebles a medida sincronizados (Planta 2D, Alzado 2D y Vista 3D)

- **Modelo de datos retrocompatible (`habitacion.muebles`, por defecto `[]`):**
  - Cada mueble almacena `{ id, nombre, categoria, xCm, yCm, anchoCm, fondoCm, altoCm, rotacionGrados, elevacionSueloCm, colorHex }`, con `(xCm, yCm)` relativos al origen `(hab.x, hab.y)` de la habitación (de modo que acompañan automáticamente a su habitación al usar desplazamiento rígido BFS).
  - Categorías soportadas: `"cama" | "mesilla" | "comoda" | "armario" | "sofa" | "mesa" | "escritorio" | "silla" | "estanteria" | "mueble_tv" | "electrodomestico" | "libre"`.
  - **Sofás en L (rinconera / chaise longue, campos opcionales en categoría `"sofa"`):** `formaSofa` (`"recto" | "L"`, por defecto `"recto"`), `ladoBrazoL` (`"izquierda" | "derecha"` mirando el sofá de frente), `fondoBrazoPrincipalCm` (por defecto `95 cm`, acotado `< fondoCm - 20`), `anchoBrazoSecundarioCm` (por defecto `95 cm`, acotado `< anchoCm - 20`) y `respaldoEnBrazoL` (`true` = rinconera con respaldo continuo en ambos brazos; `false` = chaise longue sin respaldo en el brazo saliente). `anchoCm` es el largo exterior del brazo principal y `fondoCm` el largo exterior del brazo lateral. Su polígono real de **6 vértices** (`getPoligonoMueble`) se usa para área clicable (permitiendo seleccionar una mesa de centro en el hueco interior), colisiones, proyección en Alzado 2D y modelado 3D en dos módulos sin solapamiento.
- **Catálogo y edición (Panel Editor):**
  - Plantillas paramétricas realistas 100 % editables al centímetro, botón rápido **«Rotar 90°»**, **«Duplicar»**, **«Eliminar»** e interruptor global **«Mostrar muebles»** compartido entre Planta 2D y Vista 3D.
- **Planta 2D (SVG):**
  - Iconos arquitectónicos a escala por categoría + etiqueta corta, arrastre táctil/ratón (`stopPropagation`) con imán suave (`<= 8 cm`) contra muros (4 o 6 en L) y otros muebles, redondeado a `1 cm`.
  - **Cotas temporales de paso libre** al seleccionar o arrastrar un mueble hasta las paredes más cercanas.
  - **Detector visual de conflictos:** borde rojo suave y aviso discreto si el mueble sobresale del polígono de la habitación (incluyendo recortes en L) o invade el arco de barrido de una puerta o ventana abatible interior.
- **Alzado de Pared 2D y Vista 3D:**
  - En Alzado 2D: siluetas semitransparentes (con opción de ocultar) de muebles situados a `<= 20 cm` de la pared activa para comprobar si tapan enchufes, interruptores o ventanas.
  - En Vista 3D: modelos paramétricos ligeros por categoría a escala (`cm / 100`), seleccionables mediante raycasting táctil/ratón y liberados siempre con `.dispose()`.

---

## 13. PWA instalable 100 % offline y publicación como carcasa vacía

- **Configuración `vite-plugin-pwa` y rutas relativas:**
  - `base: './'` en `vite.config.ts` para funcionar tanto en dominio raíz (Vercel/Netlify) como en subcarpeta (GitHub Pages).
  - `registerType: 'autoUpdate'`, manifiesto completo (`display: 'standalone'`, `orientation: 'any'`, `start_url: './'`, `scope: './'`, `theme_color: '#0f172a'`, `background_color: '#f8fafc'`) y precache de Workbox con `maximumFileSizeToCacheInBytes: 5 * 1024 * 1024` (garantizando el cacheo offline del bundle completo de Three.js).
- **Iconos PNG reales y adaptación nativa Safari iOS/iPadOS:**
  - Iconos PNG reales en `public/icons/`: `apple-touch-icon.png` (`180×180`), `icon-192.png` (`192×192`), `icon-512.png` (`512×512`) e `icon-512-maskable.png` (`512×512`).
  - Metadatos `viewport-fit=cover`, `apple-mobile-web-app-capable`, `mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style="default"` y márgenes seguros (`env(safe-area-inset-top/bottom/left/right)`) en barra superior, navegación inferior y cajones móviles.
- **Robustez offline y protección de datos:**
  - Solicitud silenciosa de almacenamiento persistente (`navigator.storage?.persist?.()`).
  - Indicador discreto en la barra superior **«Sin conexión · Guardado local»**, aviso clicable cuando hay una actualización PWA disponible y recordatorio con fecha/hora de la última exportación junto a **«Exportar JSON»**.
- **Privacidad antes de publicar:** `src/`, `public/`, `index.html` y `dist/` permanecen 100 % libres de datos privados, planos, rutas locales o IPs.

---

## 14. Modo «Bloquear dibujo del plano» (doble geometría real vs visual)

- **Modelo retrocompatible en `casa.json`:**
  - `bloquearDibujoPlano?: boolean` a nivel de proyecto (con interruptor visible en la barra de Planta 2D y en la sección *Dimensiones y forma* del Panel Editor).
  - `geometriaDibujo?: { x, y, anchoCm, largoCm, recorte? }` en cada habitación.
  - Al activar `bloquearDibujoPlano`, se guarda automáticamente en `geometriaDibujo` la instantánea actual de toda habitación que aún no la tenga.
  - Con `bloquearDibujoPlano` activo, editar `anchoCm`, `largoCm` o `recorte` actualiza **solo** las medidas reales: nunca altera `geometriaDibujo` ni dispara el desplazamiento rígido en cadena de habitaciones vecinas (los controles *«Pegadas / Libre»* y *«Mover borde»* quedan deshabilitados con aviso).
- **Doble geometría y mapeo proporcional inverso (`real <-> visual`):**
  - `getGeometriaRealHabitacion(hab)` calcula siempre la geometría real `1:1` en `cm`.
  - `getGeometriaVisualHabitacion(hab, bloquearDibujoPlano)` usa `geometriaDibujo` cuando el bloqueo está activo (y delega en la geometría real si no lo está).
  - `realAVisualEnHabitacion(hab, xReal, yReal)` y su inversa exacta `visualARealEnHabitacion(hab, xVis, yVis)`:
    - En habitaciones rectangulares: mapeo lineal exacto (`xVis = xReal * (anchoVis / anchoReal)`, `yVis = yReal * (largoVis / largoReal)`).
    - En habitaciones en L (misma esquina de recorte): mapeo lineal **por tramos** usando como punto de corte la coordenada interior del recorte en X y en Y, preservando las proporciones de cada ala y evitando que ningún mueble cruce visualmente la esquina interior de la L si no la cruza en medidas reales.
- **Reglas estrictas por vista:**
  - **Alzado de Pared 2D (100 % escala real 1:1):** usa exclusivamente `getGeometriaRealHabitacion(hab)` y medidas reales en `cm` para pared, `alturaTechoCm`, `zonasTecho`, puertas, ventanas, instalaciones, elementos arquitectónicos y siluetas proyectadas de muebles.
  - **Planta 2D (SVG):** dibuja polígonos, muros y *bounds* con `getGeometriaVisualHabitacion`, pero muestra siempre **medidas reales** en las etiquetas azules de cotas y en el rótulo de `m²`. Puertas, ventanas, arcos de barrido e instalaciones se proyectan multiplicando posición y ancho por `longitudVisualSegmento / longitudRealSegmento` (al arrastrar o redimensionar, las coordenadas del puntero se convierten de vuelta a `cm` reales). Muebles (rectangulares y sofás en L) se dibujan transformando los vértices reales de `getPoligonoMueble(mueble)` con `realAVisualEnHabitacion` (y al arrastrarlos se usa `visualARealEnHabitacion` para guardar `xCm`/`yCm` reales). Las cotas de paso libre, el detector de conflictos, Superficies y la calculadora de pintura se calculan siempre con **medidas reales**.
  - **Vista 3D (Three.js):** en los ejes horizontales (planta X/Z) usa `getGeometriaVisualHabitacion` y el mapeo proporcional para huecos, puertas, ventanas, instalaciones, elementos y muebles (envueltos con escala horizontal `(sx, 1, sy)`). En el eje vertical (Y) usa siempre medidas reales `1:1` (`alturaTechoCm`, `zonasTecho`, `alturaSueloCm`, `altoCm` y `elevacionSueloCm`).
- **Controles de apoyo:**
  - Insignia discreta en Planta 2D cuando el bloqueo está activo: **«Dibujo bloqueado · Medidas reales»**.
  - El modo **«Mover habitaciones»** (y los campos `Posición X/Y (dibujo)` del Editor) actualiza únicamente `geometriaDibujo.x` e `y` sin tocar medidas reales.
  - Botón secundario **«Reajustar dibujo a medidas reales»** con confirmación previa y compatible con **Deshacer** (`Ctrl+Z`).

---

## 15. Herramienta «Dividir habitación»

- **Interfaz en el Panel Editor (cómoda en iPad):**
  - Botón **«Dividir habitación»** dentro de *Dimensiones y forma* de la habitación seleccionada.
  - Abre el modal táctil `DividirHabitacionModal` con:
    - Selector de dirección: **«Corte horizontal (Arriba / Abajo)»** o **«Corte vertical (Izquierda / Derecha)»**.
    - **Vista previa SVG en vivo** diferenciando claramente qué parte queda arriba/abajo o izquierda/derecha, nombres en directo y dimensiones resultantes (`W × H cm`).
    - Deslizador y campo numérico (`inputMode="decimal"`) en `cm` para la medida de la primera parte (por defecto `50 %`, acotado para que ninguna parte quede con menos de **`30 cm`**).
    - Nombres editables pre-rellenados (`"[Nombre] 1"` y `"[Nombre] 2"`).
    - Casilla **«Unión abierta sin tabique»** (marcada por defecto): asigna `tipo: "abierta"` a las dos paredes enfrentadas en el corte para que en 3D el paso sea diáfano y en Superficies/Pintura no sume pared inexistente.
- **Lógica geométrica y compatibilidad con `casa.json` / `bloquearDibujoPlano`:**
  - Reemplaza la habitación original en su misma posición por dos habitaciones rectangulares independientes contiguas conservando exactamente el perímetro exterior original (`x + xCorteCm` y `anchoOriginal - xCorteCm` en vertical; `y + yCorteCm` y `largoOriginal - yCorteCm` en horizontal).
  - Si la habitación tiene `geometriaDibujo`, divide también `geometriaDibujo` con la misma proporción (`xCorteCm / anchoOriginal` o `yCorteCm / largoOriginal`) o por su corte natural visual en L, para encajar exactamente en el hueco congelado sin mover ni `1 mm` a las vecinas.
  - En **habitaciones en L**, el corte se alinea automáticamente a la línea natural del recorte para generar dos rectángulos limpios sin polígonos rotos (mostrando aviso y bloqueando la dirección si algún ala quedara `< 30 cm`). Con *«Unión abierta sin tabique»* activa, la pared del brazo largo que combina un tramo exterior del recorte con la unión se configura como `tipo: "parcial"` (`tramoAbiertoCm` igual al tramo de unión) para conservar el tabique exterior y abrir exactamente el paso.
- **Herencia automática y Deshacer:**
  - Copia en ambas estancias `tipo`, `esExterior`, `alturaTechoCm`, `colorTechoHex`/`techoColorHex`, `sueloColorHex`, `medidaConfirmada`, `alturaTechoConfirmada`, `notas`, `grupoHabitacion` y los colores/tipos de las paredes exteriores correspondientes (acotando `tramoAbiertoCm` en paredes parciales divididas).
  - Reasigna puertas, ventanas, instalaciones en pared y elementos anclados a pared proyectando sus coordenadas reales de planta sobre los nuevos segmentos (recalculando `posicionCm` / `posicionParedCm` y acotando si hace falta para no sobresalir del muro, respetando los sentidos inversos de `sur` y `oeste`).
  - Reasigna muebles, elementos libres y `zonasTecho` a la mitad donde cae su centro trasladando sus coordenadas al nuevo origen (y recortando `zonasTecho` al perímetro de la nueva habitación).
  - La división completa se registra como un único paso atómico en **Deshacer (`Ctrl+Z`)**.

---

## 16. Modo «Ajustar dibujo (solo visual)» en Planta 2D

- **Activación y seguridad automática:**
  - Botón/interruptor **«Ajustar dibujo (visual)»** en color naranja/ámbar en la barra superior de la Planta 2D (mutuamente excluyente con *«Mover habitaciones»*), acompañado de un banner discreto cuando está activo: **«Editando solo el dibujo · Las medidas reales no cambian»**.
  - Si `bloquearDibujoPlano` estaba desactivado al activarlo, se activa automáticamente y guarda la instantánea inicial en `geometriaDibujo` de todas las habitaciones que aún no la tengan.
  - Si se desactiva manualmente *«Bloquear dibujo»*, el modo *«Ajustar dibujo (visual)»* se cierra automáticamente.
  - Regla estricta: mientras este modo esté activo, se desactiva la interacción directa con cotas azules, puertas, ventanas, elementos y muebles (`pointerEvents: "none"`), y ninguna acción puede modificar `x`, `y`, `anchoCm`, `largoCm` ni `recorte` reales, ni Superficies, ni la Calculadora de pintura, ni el Alzado de Pared 2D.
- **Manipulación directa en Planta 2D (ratón y táctil en iPad):**
  - Al seleccionar una habitación se muestran tiradores naranjas con área táctil dinámica `>= 24 px` en pantalla (escalada con `cmPorPx` según el zoom actual, `stopPropagation()` y `setPointerCapture` para no mover el lienzo):
    - **Bordes:** `4` lados en habitaciones rectangulares y `6` lados en habitaciones en L (incluidos `recorte_h` y `recorte_v`), recortados ligeramente en los extremos para priorizar las esquinas.
    - **Esquinas:** `4` en rectangulares y `6` en L, destacando con un **rombo naranja** la esquina interior del recorte para ajustar ambos lados a la vez.
    - **Interior:** arrastrando dentro de la habitación seleccionada se desplaza únicamente `geometriaDibujo.x` e `y` (tocar otra habitación la selecciona; arrastrar fuera o pellizcar con dos dedos mantiene el paneo/zoom).
  - **Imán magnético a `≤ 10 cm`** en coordenadas del dibujo contra paredes paralelas de habitaciones vecinas, mostrando líneas guía finas discontinuas naranjas.
  - **Límites seguros:** impide tamaños visuales `< 40 cm` y evita que el recorte o las alas de una habitación en L colapsen (`MIN_RECORTE_VISUAL_CM = 20`, `MIN_ALA_L_VISUAL_CM = 40`).
- **Sincronización en vivo y ajuste numérico en Editor:**
  - Las etiquetas azules y el rótulo de `m²` siguen mostrando siempre las **medidas reales** mientras puertas, ventanas, elementos y muebles se reescalan proporcionalmente en tiempo real con `realAVisualEnHabitacion` (en Planta 2D y Vista 3D).
  - Tooltip en vivo diferenciando `Dibujo: W × H cm · Real: W × H cm` + insignia **«Imán»** al acoplar.
  - En el Panel Editor (*Dimensiones y forma*, visible solo cuando `bloquearDibujoPlano` está activo), desplegable compacto **«Ajuste visual del plano»** con campos numéricos de `geometriaDibujo` (`X visual`, `Y visual`, `Ancho visual`, `Largo visual` y `Ancho/Largo recorte visual` en L) y botón **«Restaurar dibujo de esta habitación a sus medidas reales»** (conservando la posición visual `x/y`).
  - La cámara de Planta 2D solo se reinicia al cambiar de planta (evitando saltos al estirar o mover habitaciones del perímetro exterior).
  - Todas las acciones (arrastre de bordes, esquinas, interior, edición numérica y restauración) son 100 % compatibles con **Deshacer (`Ctrl+Z`)**.

---

## 17. Paredes compartidas y propagación automática de huecos

- **Detección geométrica automática (`detectarParedesCompartidas` en `src/utils/paredesCompartidas.ts`):**
  - Analiza las habitaciones de la planta activa usando `getGeometriaVisualHabitacion(hab, bloquearDibujoPlano)` (soportando estancias rectangulares, en L con `recorte_h`/`recorte_v` y muros largos que colindan con varias vecinas).
  - Dos segmentos de habitaciones distintas se detectan como una única pared compartida cuando:
    - Son paralelos y enfrentados (producto escalar de normales interiores `nxA * nxB + nyA * nyB < -0.95`).
    - Su distancia perpendicular en el plano visual es **`<= 15 cm`** (`TOLERANCIA_CONTACTO_PARED_CM = 15`).
    - Tienen un solapamiento real a lo largo de la pared de al menos **`20 cm`** (`MIN_SOLAPAMIENTO_PARED_CM = 20`).
  - Excluye paredes de tipo `"abierta"` (como uniones diáfanas tras dividir una habitación) y calcula la intersección de tramos sólidos cuando alguna pared es `"parcial"`.

- **Fusión visual sin perder colores independientes:**
  - **Planta 2D (SVG):** sustrae los tramos sólidos compartidos de los muros individuales y dibuja cada tabique compartido una sola vez sobre su `lineaMedia` como un muro limpio y continuo (sin líneas dobles).
  - **Vista 3D (Three.js):** en los tramos sólidos compartidos, cada habitación extruye su media pared desde el plano medio exacto (`zStartM = -separacionExteriorM / 2`) hacia su propio interior, eliminando el Z-fighting y las rendijas mientras cada estancia conserva intacto su propio `colorHex` interior independiente.

- **Propagación automática y retrocompatibilidad con `casa.json`:**
  - Cada puerta y ventana incorpora el campo opcional `compartirConContigua?: boolean` (por defecto `true` cuando cae en un tramo compartido; editable mediante la casilla **«Compartir con habitación contigua»** en el Panel Editor).
  - **Sin duplicar datos en `casa.json`:** las ventanas y puertas reflejadas en la habitación vecina B se derivan en tiempo real con referencia a `habitacionOrigenId`, `paredOrigen` y `huecoOrigenId` (ID determinista `compartido:<habOrigenId>:<huecoOrigenId>`).
  - **Proyección espejada bidireccional:** como `posicionCm` se mide siempre desde la izquierda mirando cada pared desde el interior de su habitación, la proyección de A a B invierte la dirección (`uB = -uA`) convirtiendo correctamente entre coordenadas reales y visuales (y espejando `sentidoApertura`, `ladoBisagra` y `deslizamientoCorredera`).
  - **Prevención de duplicados:** si un `casa.json` previo ya contenía manualmente una puerta o ventana en el mismo punto de la habitación vecina, no se genera reflejo duplicado ni se dibujan dos símbolos o marcos superpuestos.

- **Reflejo sincronizado en todas las vistas y cálculos:**
  - **Planta 2D:** dibuja un único símbolo limpio centrado en la `lineaMedia` del tabique unido con recorte suficiente y arco de apertura orientado hacia su lado físico real; los huecos compartidos pueden seleccionarse, arrastrarse y redimensionarse desde cualquiera de las dos habitaciones.
  - **Alzado de Pared 2D (1:1 real):** muestra las puertas y ventanas compartidas de la pared contigua en su posición y altura reales con la etiqueta discreta **«Compartida con [Nombre de A]»**, permitiendo seleccionarlas, moverlas, redimensionarlas y editarlas directamente (actualizando la habitación origen).
  - **Vista 3D (Three.js):** perfora el hueco (`THREE.Path` hole / contorno de puerta) en **ambas** paredes usando las coordenadas visuales proyectadas y coloca un único marco/cristal/hoja (con grosor combinado en huecos compartidos y umbral a ras de suelo en tabiques anchos, o confinado a la media pared si `compartirConContigua === false`) para que la luz solar y la visión atraviesen limpiamente de una estancia a otra.
  - **Panel Editor:** muestra la casilla **«Compartir con habitación contigua»** en huecos nativos compartidos y lista los huecos reflejados en la habitación vecina con insignia **«Compartida con [Nombre]»**, botón **«Ir a [Nombre]»**, edición bidireccional y borrado sincronizado.
  - **Superficies y Calculadora de pintura:** descuenta automáticamente la superficie de las puertas y ventanas compartidas en las paredes netas y en los `m²`/litros de pintura de **ambas** habitaciones (sin doble descuento ante duplicados heredados).
  - **Conflictos de muebles:** `detectarConflictosMueble` considera también el barrido de puertas y ventanas compartidas que abren hacia el interior de la habitación vecina.

---

## 18. Escaleras paramétricas (Planta 2D y Vista 3D)

- **Modelo de datos retrocompatible (`escaleras?: Escalera[]` en `Habitacion`):**
  - Campo estrictamente opcional en `casa.json` (sin romper proyectos existentes). Normalizado en `normalizarProyectoCasa` mediante `normalizarEscalera`.
  - Propiedades de cada `Escalera`: `id`, `nombre`, `forma` (`"recta" | "L" | "U"`), `giro` (`"izquierda" | "derecha"`), `modoSentido` (`"sube" | "baja" | "sube_y_baja"`), `orientacionGrados` (`0 | 90 | 180 | 270`), `invertirSentido` (`boolean`), `xCm`, `yCm`, `anchoCm`, `largoCm`, `anchoTramoCm` (por defecto `90 cm`), `numPeldanos` (por defecto `16`), `alturaDesnivelCm` (opcional; por defecto `alturaTechoCm + 25 cm` de forjado), `barandilla` (`"ninguna" | "izquierda" | "derecha" | "ambas"`), `colorPeldanosHex` y `colorBarandillaHex`.
  - **Migración no destructiva:** los elementos heredados de `elementosArquitectonicos` con `tipo: "escalera"` siguen renderizándose por retrocompatibilidad y muestran en el Panel Editor el botón **«Convertir a escalera paramétrica»** (reversible con Deshacer).
  - **División de habitaciones:** `dividirHabitacion` reasigna cada escalera según su centro a la estancia resultante trasladando `(xCm, yCm)` al nuevo origen.

- **Motor geométrico puro (`src/utils/escaleras.ts`):**
  - Transforma coordenadas canónicas `(u, v)` preservando quiralidad en `0° / 90° / 180° / 270°`.
  - Resuelve descansillos intermedios para formas en L y en U, inversión de sentido (`invertirSentido`, intercambiando también barandilla izquierda/derecha), contrahuella y huella estimadas, polilíneas de barandilla, líneas de marcha, doble línea diagonal de corte arquitectónica y polígonos de hueco recortados al interior seguro de la habitación (`obtenerPoligonoHuecoEscaleraRecortado`).
  - Incluye `crearEscaleraNueva` (sentido automático según orden de planta: baja `sube`, intermedia `sube_y_baja`, alta `baja`), `ajustarEscaleraAHabitacion`, `escalerasSeSolapanEnPlanta` y `calcularSnapEscalera2D` (imán magnético a muros a `8 cm`).

- **Controles cómodos en el Panel Editor (pensados para iPad):**
  - Sección **«Escaleras»** con botón `+ Añadir escalera`, **«Ajustar a toda la habitación»**, selector de **forma** (*Recta / En L (90°) / En U (180°)*), selector de **sentido en planta** (*Solo sube / Solo baja / Sube y baja*), botones de un toque **Rotar 90°**, **Cambiar giro (Izq/Der)** e **Invertir (Sub↔Baj)**, selector cardinal directo (**Arriba / Derecha / Abajo / Izquierda**), campos numéricos con `inputMode="decimal"`, botón **Auto** para restaurar `alturaDesnivelCm`, lectura ergonómica en vivo de **Contrahuella y Huella**, selector de **Barandilla** y selectores de color.

- **Representación arquitectónica en Planta 2D (SVG):**
  - Capa independiente de `mostrarMuebles` (siempre visible), adaptada al modo `bloquearDibujoPlano` mediante `puntoLocalRealAPlantaVisual`.
  - Peldaños y descansillos a escala real, líneas de barandilla, punto en el inicio y flecha en el sentido de marcha con etiquetas **siempre horizontales y legibles**:
    - **`sube`**: trazo continuo oscuro y etiqueta `SUBE`.
    - **`baja`**: trazo discontinuo índigo y etiqueta `BAJA`.
    - **`sube_y_baja`**: doble línea diagonal de corte arquitectónica dividiendo el tramo continuo (`SUBE ↑`) y el tramo discontinuo/suave (`BAJA ↓`).
  - Arrastre directo en Planta 2D con imán suave de `8 cm` a los muros, tooltip de coordenadas y soporte completo de **Deshacer (`Ctrl+Z`)**.

- **Representación real en Vista 3D (Three.js):**
  - Construida a escala real (`cm / 100`, alturas 1:1 y planta mapeada con `realAVisualEnHabitacion`) con descansillos, postes y pasamanos de barandilla y selección por raycasting sincronizada con el Editor.
  - Comportamiento según `modoSentido`:
    - **`sube`**: peldaños de `y = 0` hasta `alturaDesnivelCm` y hueco perforado en el techo.
    - **`baja`**: hueco perforado en suelo/forjado y peldaños descendiendo hacia `-alturaDesnivelCm`.
    - **`sube_y_baja`**: tramo superior subiendo desde `y = 0` y tramo inferior bajando por debajo del suelo sin solaparse (separación vertical completa de un piso en todo punto), con hueco en techo y hueco de suelo únicamente en la zona de bajada.
  - En vista de casa completa con `separacionPlantasM <= 0.01`, evita duplicar el tramo descendente si la planta inferior ya tiene una escalera solapada en planta (`escalerasSeSolapanEnPlanta`).
  - Todas las geometrías y materiales se liberan automáticamente mediante `disposeObject3D`.

