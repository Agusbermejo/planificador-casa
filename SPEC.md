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

- **Habitaciones:**
  - Nombre editable.
  - Ancho y largo.
  - Indicador `esExterior` (`boolean`) para distinguir espacios exteriores (patio, terraza, etc.) de estancias interiores.
  - Campo opcional `grupoHabitacion` (`string`) para unir subzonas rectangulares de una misma habitación en forma de L en el cálculo de superficies.
  - Altura principal de techo individual por habitación.
  - Zonas de techo a distinta altura dentro de la misma habitación (`zonasTecho`: falsos techos / desniveles).
  - Color por pared individual, suelo y techo.
  - En cada pared (`norte`, `sur`, `este`, `oeste`):
    - `tipo`: `"tabique" | "abierta" | "parcial"`.
    - `tramoAbiertoCm` (`number`, obligatorio cuando `tipo === "parcial"`): longitud en centímetros sin tabique, para no dibujar ni sumar superficie de muros inexistentes en pasos abiertos.
- **Puertas y ventanas:**
  - Posición en pared, ancho, alto, altura desde el suelo y tipo/sentido de apertura.
- **Instalaciones eléctricas:**
  - Enchufes, interruptores, puntos de luz, tomas de TV/red y termostatos.
  - Cada elemento registra pared, distancia desde esquina y altura desde el suelo.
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
