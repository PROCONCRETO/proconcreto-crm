# Módulo: Proyectos (2026-10-11)

## Archivos

- `js/proyectos.js`
- `sql/2026-10-11_proyectos.sql` (correr una sola vez en el SQL Editor de Supabase)
- `js/losas-proyecto.js` — extensión de Lista de Producción/Control de Producción/Despacho (ver sección propia más abajo)
- `sql/2026-10-11_losas_proyecto.sql` (correr una sola vez; incluye además las instrucciones para crear a mano el bucket de Storage `proyectos-pdf`)

## Datos

- Tabla Supabase: `proyectos` (`id text primary key`, `datos jsonb` — mismo patrón que el resto de la app)
- Tabla Supabase: `losas_proyecto` (mismo molde — ver sección propia)
- RLS: abierto a cualquier usuario autenticado, sin restricción por correo (mismo criterio que `clientes`/`cotizaciones` — todo el equipo necesita leer y escribir)

## Pantallas

- `pantalla-proyectos` — listado + modal de crear/editar, sin subnav propio.
- `pantalla-proyecto-carpetas` — carpetas-ícono de un proyecto (ver sección propia).
- `pantalla-proyecto-documentos` — Memorias de Cálculo / Planos de Producción reunidos (ver sección propia).
- `pantalla-proyecto-losas` — Losas de un proyecto, en modo "lista" o "producción" (ver sección propia).
- `pantalla-losa-detalle` — lista de producción de una Losa, o su seguimiento de producción/despacho según el modo (ver sección propia).

## Qué hace

A pedido del usuario: "vamos a crear una nueva ventana de PROYECTOS... incluyela en la pantalla de inicio y en la fila superior con las demás ventanas". Al preguntar qué debía mostrar/gestionar, eligió explícitamente **"gestión de proyectos como entidad nueva"**: un registro propio (nombre, cliente, ciudad, estado, fechas, responsable, descripción), **independiente** de lo que ya existe en Clientes (`cliente.proyectos[]`) y Cotizaciones (`cot.cliente.proyecto`) — no reutiliza ni modifica esas estructuras, son conceptos separados que coexisten.

- **Campos de un Proyecto**: `nombre` (único obligatorio), `cliente` (texto libre, con buscador contra `CLIENTES` para autocompletar — no obliga a que el cliente ya exista en el catálogo), `ciudad`, `estado` (`Planeación` / `En ejecución` / `Finalizado` / `Cancelado`), `fechaInicio`, `fechaFinEstimada`, `responsable` (texto libre), `descripcion`.
- **Listado** (`renderProyectos()`): desde el 2026-10-13, a pedido del usuario ("en vez de un listado de proyectos, iconos de acceso para los proyectos... tamaño similar a los iconos de la pantalla de inicio"), ya no es una tabla — es una grilla de tarjetas-ícono, una por proyecto, reusando tal cual las clases `.inicio-grid`/`.inicio-modulo` (`css/estilos.css`) que ya arma el grid de módulos de Inicio, para que el tamaño quede idéntico sin duplicar CSS. Buscador (nombre/cliente/ciudad) y filtro por estado, más reciente primero. Cada tarjeta: ícono 🏗️, nombre, cliente como subtítulo, badge de color según el estado, y dos botones chiquitos "✏️"/"🗑️" con `stopPropagation` (para no disparar también el clic de la tarjeta). **El clic en la tarjeta misma entra a las Carpetas de ese proyecto** (`abrirCarpetasProyecto()`, ver sección propia más abajo) — es la puerta de entrada a todo lo demás del proyecto. (2026-10-16: se probó primero poner acá mismo, por tarjeta, botones de atajo a las subventanas — el usuario aclaró que no era eso: lo que quería era una sub-navegación tipo Cotizaciones y Ventas, debajo de la barra superior; ver "Sub-navegación dinámica de Proyectos" más abajo. Ese primer intento se revirtió del todo.)
- **Ubicación en la navegación**: botón nuevo en la barra superior y en la pantalla de Inicio, **entre Calidad y Centro de Costos** (a pedido explícito del usuario: "pongamos la de proyectos al lado de la de calidad... movamos la ventana de costos para el extremo derecho" — Centro de Costos ya estaba al final, insertar Proyectos justo antes deja ambos pedidos resueltos a la vez).
- **Sub-nav propia, dinámica** (2026-10-16, ver sección "Sub-navegación dinámica de Proyectos" más abajo) — `activarModulo('proyectos')` sigue yendo directo a la grilla de todos los proyectos (sin subnav visible ahí, nada que mostrar todavía), pero una vez dentro de un proyecto aparece una fila de sub-navegación igual en estilo a la de los demás módulos.
- Verificado con un arnés real — 32 aserciones: el orden de los botones en la barra superior y en Inicio; la navegación activa/desactiva las pantallas correctas; el estado vacío; crear un proyecto completo de punta a punta (validación de Nombre obligatorio, el upsert real hacia Supabase, el modal cerrando y la tabla mostrando el registro); editar sin duplicar y sin perder `creadoEn`; el buscador de cliente; los filtros de estado y de búsqueda; eliminar con su `delete` real; y que los demás módulos (Calidad, Cotizaciones, Inicio) siguen funcionando igual que antes — sin errores de consola.

## Carpetas de un proyecto y separación Ingeniería/Producción/Despachos (2026-10-13)

A pedido del usuario, en 3 pasos el mismo día: primero "incluyamos subcarpetas por ahora, de,
memorias de cálculo, planos de producción, listas de producción, producción y despachos, todas
a modo de ícono"; después la razón de fondo, "vamos a independizar las listas de producción,
que salen del departamento de ingeniería como un insumo para el área de producción, la cual al
hacer la producción, genera un insumo para el área de despachos"; y por último "partamos
producción de despachos en dos carpetas diferentes" — no es solo una reorganización visual, es
un flujo real entre **3 áreas** con una sola dirección: Ingeniería → Producción → Despachos,
cada una con su propia carpeta.

- **`pantalla-proyecto-carpetas`** (`abrirCarpetasProyecto()`): 5 tarjetas-ícono, mismo tamaño
  `.inicio-modulo` que el resto de la app, con un conteo en cada una:
  - 📐 **Memorias de Cálculo** y 📋 **Planos de Producción** → `abrirDocumentosProyecto('memoria'|'plano')`
    → `pantalla-proyecto-documentos`: junta en una sola tabla los PDF que **ya se adjuntan por
    Losa** (`planoPath`/`memoriaCalculoPath`, ver sección de Losas) de TODAS las losas del
    proyecto — no duplica el archivo ni reinventa la subida, solo reúne lo que Ingeniería ya
    adjuntó al crear/editar cada Losa, para no tener que entrar losa por losa a buscarlo.
  - 📄 **Listas de Producción**, 🏗️ **Producción** y 📦 **Despachos** → las 3 llaman
    `abrirLosasDeProyecto(modo)` con `modo` = `'lista'` / `'produccion'` / `'despacho'` — la
    MISMA pantalla de Losas y el MISMO registro de Losa por debajo, pero con permisos y
    contenido distintos (ver abajo).

- **`_MODO_FLUJO_LOSA`** (`'lista'` | `'produccion'` | `'despacho'`, variable de módulo en
  `js/losas-proyecto.js`): decide qué puede hacer y qué ve cada pantalla reusada:
  | | `lista` (Ingeniería) | `produccion` (Planta) | `despacho` (Logística) |
  |---|---|---|---|
  | `pantalla-proyecto-losas` | "+ Nueva Losa", ✏️ Editar, 🗑️ Eliminar visibles | Solo "🏗️ Ver producción" | Solo "📦 Ver despachos" |
  | Filas de la lista | Celdas editables, botón ✕ eliminar fila, barra de Agregar/Pegar/Importar/Guardar | Celdas de **solo lectura**, sin acción por fila (la producción se registra en lote con "+ Programar"/"+ Cargar producción", ver sección propia más abajo) | Celdas de **solo lectura**, sin acción por fila (el despacho se registra en lote con "+ Programar"/"+ Cargar despacho", mismo patrón que Producción, ver sección propia más abajo) |
  | Botones "+ Programar"/"+ Cargar producción"/"📊 Producción diaria" / "+ Programar"/"+ Cargar despacho" | Ocultos | Los 3 de producción visibles | Los 2 de despacho visibles |
  | Tarjeta "🏗️ Producciones registradas" / "📦 Despachos registrados" (siempre visible, no un botón) | Ocultas | Solo "Producciones registradas" | Solo "Despachos registrados" |
  | Bovedilla | `tipo`/`cantidadRequerida` editables, sin seguimiento | Solo lectura + SOLO columna "Entradas (producción)" | Solo lectura + SOLO columna "Salidas (despacho)" |

  Lo que Ingeniería define (cuadro, dimensión, cantidad, tipo/cantidad de bovedilla) nunca se
  puede tocar desde Producción ni desde Despachos — ahí solo se **consume** como insumo de solo
  lectura. Y ahora tampoco se mezclan entre sí: Producción no ve ni registra despachos, y
  Despachos no ve ni registra producción — cada una ve solo lo suyo (`bov-columna-produccion`/
  `bov-columna-despacho` se muestran una a la vez, nunca juntas fuera del modo lista). El
  resumen de Bovedilla también quedó partido: en modo producción solo menciona "Producido/
  Pendiente producción", en modo despacho solo "Despachado/Pendiente despacho" — antes mostraba
  ambos pares juntos. Pendiente de producción/despacho se sigue calculando igual en los 3 modos
  (`Math.max(0, total − Σeventos)`).

- Pantallas reusadas, no duplicadas: en vez de crear 3 pantallas HTML separadas (una por cada
  modo), se mantuvo una sola `pantalla-losa-detalle` y `pantalla-proyecto-losas`, con varios
  bloques (`#losa-barra-lista`, `#losa-btn-registrar-despacho`, `#losa-card-despachos`,
  `#bov-campos-editables`, `#bov-columna-produccion`/`#bov-columna-despacho`, botones Editar/
  Eliminar/Nueva Losa) que se muestran/ocultan según `_MODO_FLUJO_LOSA` — mismo registro de
  Losa, misma lógica de cálculo, una sola fuente de verdad.

- Verificado con dos arneses reales — 43 aserciones para la primera versión (Carpetas + modos
  lista/producción) y 29 más para la partición en Producción/Despachos: el clic en una tarjeta
  de proyecto entra a Carpetas; las 5 carpetas (ya no 4) con sus conteos correctos; Documentos
  reúne los PDF de las losas que sí tienen adjunto; en modo lista las celdas son editables y el
  guardado persiste; en modo producción las celdas aparecen de solo lectura con el botón de
  registrar producción funcionando (sin ningún rastro de despacho — botón e historial ocultos);
  en modo despacho aparece el botón de registrar despacho multi-fila funcionando y el historial
  visible (sin ningún rastro de producción — sin botón por fila); Bovedilla muestra solo la
  columna y el resumen que corresponden a cada modo, nunca ambos a la vez fuera de modo lista —
  sin errores de consola.

## Losas / Lista de Producción / Control de Producción y Despacho (2026-10-11)

A pedido del usuario, tras revisar en detalle 3 proyectos reales ya ejecutados (Edificio Boreal
Sohnos — Prelosa; SYMA Tarso y SYMA Andes — Vigueta y Bovedilla): "donde tendríamos más
utilidad sería en atender lo relacionado a las listas de producción y al desarrollo y control
en producción y despachos" — se descartó explícitamente construir el motor de cálculo
estructural (memorias de cálculo, ingeniería real de pretensado) por su alcance y riesgo, y se
priorizó digitalizar el flujo real: plano → distribución por cuadros → **lista de
producción** → **control de producción** → **control de despacho**.

### Por qué una entidad "Losa" y no una lista plana por proyecto

Revisando el Excel real de SYMA Andes (28 "Órdenes de Fabricación" distintas, una por cada
combinación de piso/torre) quedó claro que un proyecto grande no tiene una sola lista — tiene
una **Losa** por cada nivel/torre, cada una con su propia lista de producción. Boreal (un
edificio más chico) solo necesitó 2. El modelo soporta ambos casos sin cambios.

### Modelo de datos — tabla `losas_proyecto`

Un registro `datos jsonb` por Losa (mismo molde `id/datos/creado/modificado` del resto de la
app), con **todo anidado adentro** (filas, despachos, bovedilla) — mismo criterio que ya usa
Despiece de Acero en Costeo de Producto: nadie necesita sincronizar en tiempo real una sola
fila suelta, la Losa completa es la unidad natural de guardado/sincronización.

- `proyectoId`, `nombre`, `ubicacion` (torre, opcional), `sistema` (`prelosa` /
  `vigueta_bovedilla` / `placa_alveolar`), `estado`.
- `espesorCm`/`densidadKgM3` (Prelosa/Placa Alveolar) o `pesoFactorKgM` (Vigueta) — factor
  simple para calcular el peso de cada fila, editable por Losa (no es todavía una tabla de
  referencia tipo `VARILLAS_ACERO` — no hay suficiente variedad confirmada como para
  justificarla; se puede migrar más adelante si el usuario nota que repite los mismos valores
  entre proyectos).
- `planoPath`/`planoNombre`, `memoriaCalculoPath`/`memoriaCalculoNombre` — PDF opcionales,
  bucket `proyectos-pdf`, mismo mecanismo exacto que ya usa Calidad para informes de
  laboratorio (`js/compresor-pdf.js`: comprimir si pesa, sanear el nombre, subir recién al
  Guardar) — reutilizado tal cual, sin duplicar lógica.
- `filas[]` — una fila por pieza/grupo de piezas idénticas: `ejesEntre` ("Ejes numéricos" en
  pantalla), `laterales` ("Ejes alfabéticos" en pantalla — mismo nombre interno de siempre, solo
  cambió la etiqueta visible), `cuadro`, campos específicos del sistema (`ancho`/`hilos` para
  Prelosa/Placa Alveolar — **`ancho` se captura en CENTÍMETROS** (2026-10-14, a pedido del
  usuario), se convierte a metros solo dentro de `_pesoFila()` para el cálculo —;
  `tipoVigueta`/`hilosAbajo`/`hilosArriba` para Vigueta), `dimension`,
  - **Ancho estandarizado — SOLO prelosa, no placa alveolar** (2026-10-16, a pedido del usuario:
    "para las prelosas, el ancho del elemento no se debe salir de 20 30 40 o 50cm por
    estandarización. no puede ser menos, no puede ser mas ni puede ser intermedio") —
    `ANCHOS_ESTANDAR_PRELOSA = [20, 30, 40, 50]`, validado en dos capas: (1) al terminar de
    escribir el ancho en modo lista (`onchange`, no `oninput` — para no interrumpir a mitad de
    tecleo), `_validarAnchoPrelosa(i)` avisa y resetea a 0 si el valor no es uno de los 4
    válidos; (2) al Guardar (`guardarListaProduccion()`), un bloqueo real que SÍ impide guardar
    si queda algún ancho fuera del estándar — cubre Pegar/Importar además de la digitación
    manual, que son las otras 2 vías por las que un ancho inválido podría colarse sin pasar por
    el input. Placa Alveolar usa el mismo campo `ancho` pero NO tiene esta restricción — el
    usuario fue explícito en que es "para las prelosas".
  `cantidad`, `observaciones`, y `produccion: [{fecha, cantidad, tipo}]` (tipo `Vaciado` o
  `Cortado` — una pieza no estándar cortada de otra en vez de fundida a su propia medida,
  distinción real vista en el Excel de SYMA Andes). Cada fila tiene un `id` propio estable (no
  un `#` correlativo renumerable) para poder referenciarla desde un despacho sin romperse si se
  borra otra fila.
  - **Ejes numéricos/Ejes alfabéticos como "(cuadro) - (cuadro)"** (2026-10-13, a pedido del
    usuario): en modo lista, cada una de estas dos columnas se captura con dos cuadros de texto
    chicos separados por un guion visual, en vez de un solo campo libre — coincide con cómo se
    ve el dato en los Excel reales ("1-1´", "I-G": un eje de inicio y uno de fin). El dato
    SIGUE guardándose como un solo texto combinado (`ejesEntre`/`laterales`, sin cambiar el
    modelo de datos ni el mapeo de Importar/Pegar, que ya traían ese valor combinado en una
    sola celda) — los dos cuadros solo parten y recomponen ese string en memoria
    (`_actualizarParEje()`), partiendo en el primer guion que encuentren. En modo
    producción/despacho se ve de nuevo como un solo texto de solo lectura, sin los cuadros.
  - **Orden de columnas** (2026-10-13, a pedido del usuario): `Cuadro` va en la posición 2,
    justo después del consecutivo `#` — antes de Ejes numéricos/Ejes alfabéticos. El orden
    esperado al pegar desde Excel (`onPasteFilasProduccion()`) se actualizó igual (Cuadro, Ejes
    numéricos, Ejes alfabéticos, ...) — Importar Excel no se vio afectado, mapea por nombre de
    encabezado, no por posición.
  - **Celdas numéricas vacías en una fila nueva, no en "0"** (2026-10-14, a pedido del usuario:
    "deja todos los campos sin datos, pues algunos están incluyendo ceros de entrada que me
    dificultan la digitación") — `agregarFilaProduccion()` sigue inicializando el modelo en 0
    internamente (nada cambia en el dato guardado), pero el `<input>` ya no renderiza
    `value="0"` sino `value=""` cuando el campo está en 0 — así el usuario escribe directo en
    vez de tener que borrar el cero primero. `oninput` sigue guardando 0 si el campo queda
    vacío (`parseFloat(this.value)||0`), mismo comportamiento de siempre.
  - **Columnas más angostas** (2026-10-14, a pedido del usuario: "estamos muy holgados y para
    ver el listado completo me toca mover el scroll") — se redujo el ancho de los `<input>` de
    cada celda (Cuadro 50→40px, Ejes num./alfa. 30→24px cada cuadro, Ancho/Hilos/Vigueta/Hilos
    Abajo/Arriba ~55-60→38-48px, Dimensión 65→50px, Cantidad 55→42px, Observaciones
    110→90px) y el `min-width` de la tabla bajó de 1400px a 980px, para que cupiera completa
    sin scroll horizontal en pantallas normales.
  - **Pend. Producción/Pend. Despacho, una sola por pantalla** (2026-10-13, a pedido del
    usuario: "las listas de producción, pasémoslas tal cual a la ventana de producción como un
    no editable" — la tabla de Producción/Despachos es la MISMA de Listas de Producción, de
    solo lectura, más la única columna de pendiente que le compete a esa área): modo lista no
    muestra ninguna (Ingeniería solo define cantidades, nada se ha producido/despachado
    todavía); modo producción muestra solo "Pend. Producción" (no le compete Despacho); modo
    despacho muestra solo "Pend. Despacho" (no le compete Producción) — mismo criterio ya usado
    en Bovedilla (`bov-columna-produccion`/`bov-columna-despacho`), aplicado también a la tabla
    principal de filas.
  - **🖨️ Imprimir lista de producción — QUITADO (2026-10-16)**. Existió entre el 2026-10-13 y
    el 2026-10-16 un botón en la barra superior del modo producción que imprimía la Lista de
    Producción completa (todas las filas, con membrete real, mismo lenguaje gráfico que
    `verFormatoProduccionAjuste()` en Calidad). Se quitó por quedar redundante: una vez que
    existió el imprimible de "+ Programar producción" (ver más abajo), que sí refleja el plan
    real del día, nadie usaba ya el de la lista completa — confirmado con el usuario
    ("¿qué función quedó cumpliendo el botón de imprimir... no sería reemplazado por el que
    tenemos ya en las programaciones de producción?"). `imprimirListaProduccion()`/
    `descargarPDFListaProduccion()` y el botón `losa-btn-imprimir-produccion` se eliminaron del
    todo; el helper compartido `_descargarPDFConMembrete()` se conservó porque lo sigue usando
    `descargarPDFProgramacionProduccion()`.
- `despachos[]` — **a nivel de Losa, no por fila**: `{remision, fecha, observaciones,
  lineas: [{filaId, cantidad}]}` — una remisión real cubre varias filas a la vez, mismo
  espíritu que ya usa Logística con `viaje.entregas[].productos[]`. Sigue siendo el libro real
  de remisiones (sin cambios en su forma), ahora alimentado por "+ Cargar despacho" en vez de
  directo por el usuario — ver "Control de Despacho" más abajo.
- `despachosProgramados[]` — mismo molde EXACTO que `produccionesProgramadas[]` (ver "Control de
  Producción" más abajo): `{id, fecha, observaciones, lineas: [{filaId, cantidadProgramada,
  cantidadReal}]}`, más `remision` una vez que se carga por primera vez. Es el PLAN; `despachos[]`
  sigue siendo el libro REAL — misma separación plan/real que ya existe entre
  `produccionesProgramadas[]` y `fila.produccion[]`.
- `bovedilla` (solo si `sistema === 'vigueta_bovedilla'`, si no `null`) — **sin desglose por
  fila**, a pedido explícito del usuario ("no es tan riguroso su control más allá de cantidad
  de entradas de producción y salidas... como fabricar un bloque de cemento"): `tipo`,
  `cantidadRequerida`, `produccion: [{fecha,cantidad}]`, `despacho: [{remision,fecha,cantidad}]`.
- **No se modela una dualidad "cantidad original/cantidad nueva"** — se vio en el Excel de SYMA
  Andes (correcciones de campo), pero el usuario confirmó que no es un patrón recurrente. Cada
  fila lleva un único valor vigente + `observaciones` libres.

### Pendientes — mismo patrón ya usado en Logística/Órdenes de Producción

`Math.max(0, total − Σ(eventos))`, **siempre recalculado en vivo**, nunca cacheado:
- Pendiente de producción de una fila = `cantidad − Σ(fila.produccion[].cantidad)`.
- Pendiente de despacho de una fila = `cantidad − Σ(sobre TODOS los despachos de la Losa, las
  líneas cuyo `filaId` sea esta fila)`.
- Mismo cálculo para Bovedilla, con `cantidadRequerida` en vez de `cantidad` por fila.

### Control de Producción — flujo de dos pasos (2026-10-15, a pedido del usuario, reemplaza el
### registro rápido por fila que había antes)

El registro original (botón 🏗️ por fila, `abrirModalProduccionFila()`) se reemplazó por completo
por un flujo de **Programar → Cargar**, igual al que usa la planta en la práctica: primero se
define qué se va a fabricar, después se confirma qué se fabricó de verdad.

- **`losa.produccionesProgramadas[]`** — mismo molde que `despachos[]`: un lote
  `{id, fecha, observaciones, lineas: [{filaId, cantidadProgramada, cantidadReal}]}`.
  `cantidadReal: null` significa que esa línea todavía no se cargó. Vive en memoria mientras se
  edita la Losa (`_programacionesLosaActual`, cargada/guardada junto con `filas`/`despachos`/
  `bovedilla` en `abrirLosaDetalle()`/`_guardarLosaActual()`) — mismo criterio que el resto de
  sub-entidades de una Losa.
- **"+ Programar producción"** (`abrirModalProgramarProduccion()`/`guardarProgramacionProduccion()`)
  — modal con solo las filas que tienen saldo pendiente de producción (mismo filtro y misma UI
  que "📦 Registrar despacho": cantidad por fila, 0 = no se incluye), más fecha y observaciones.
  Crea una entrada nueva en `produccionesProgramadas[]` con todas sus líneas en
  `cantidadReal: null`.
  - **Casilla por fila que autocompleta el pendiente** (`_marcarFilaProgramar()`, 2026-10-15, a
    pedido del usuario: "pueda seleccionar una fila, y automáticamente se programen las
    cantidades pendientes de esa fila, pues por lo general siempre se funden juntas") —
    marcarla pone en "A programar" el pendiente completo de esa fila; desmarcarla lo vuelve a
    dejar en 0. El campo sigue editable a mano aparte, para programar solo una parte. Un
    checkbox "marcar todas" en el encabezado (`_marcarTodasFilasProgramar()`) hace lo mismo con
    todas las filas visibles de una vez.
  - **Filtros por tipo, combinables** (`TIPOS_FILTRO_PROGRAMAR`, `_agregarFiltroProgramar()`,
    `_aplicarFiltrosProgramar()`, 2026-10-15, a pedido del usuario: "hagamos que pueda uno
    seleccionar el tipo de filtro a aplicar... permite agregar filtros adicionales, de forma
    tal que pueda yo por ejemplo acotar entre ejes A y C y ejes 3 y 4... o entre los cuadros 10
    al 30, de 50cm de ancho" — sustituye el filtro fijo original de "Desde/Hasta cuadro") — en
    Losas grandes (Boreal real tuvo 247 filas) acota la tabla por el criterio que haga falta en
    vez de buscar a mano. Botón "+ Agregar filtro" agrega una fila con: selector de tipo
    (Entre cuadros / Entre ejes numéricos / Entre ejes alfabéticos / Ancho de prelosa / Número
    de hilos — estas dos últimas solo aparecen si el sistema no es vigueta, no existen ahí) +
    un área de valor que cambia según el tipo elegido + botón ✕ para quitarla. Se pueden agregar
    varios filtros de tipos distintos a la vez, combinados con Y (una fila solo se ve si pasa
    TODOS los filtros activos). Oculta filas con `display:none` en vez de volver a renderizar la
    tabla, para no perder cantidades ya digitadas en filas que quedan fuera del filtro. "Marcar
    todas" respeta el filtro — solo toca las filas visibles. Misma lógica exacta en Programar
    despacho (prefijo `mpd` en vez de `mpp`, funciones compartidas).
    - **Ejes numéricos/alfabéticos: Desde/Hasta, por CONTENCIÓN** — el valor de la fila ya es en
      sí un rango ("1-2", "A-B"); "pasa el filtro" si ese rango queda COMPLETO dentro del rango
      pedido (`_parRangoFiltro()` + comparación en `_filaPasaFiltroProgramar()`); un rango de
      fila al revés ("C-A") se normaliza antes de comparar. **Corregido 2026-10-19** — la
      primera versión (2026-10-15) usaba CRUCE en vez de contención ("un cuadro que va de eje 2
      a eje 5 sí aparece al filtrar 'entre eje 3 y 4', porque pasa por esa zona del plano"); el
      usuario reportó el bug real: "cuando aplico los filtros de los ejes numéricos y
      alfabéticos, me está mostrando cuadros que no pertenecen a dichos ejes" — un cuadro que
      solo TOCA el borde del rango pedido (ej. "2-3" al filtrar "3 a 4") no "pertenece" a ese
      rango para el usuario, aunque técnicamente se cruce con él. Ahora usa el mismo criterio que
      ya tenían cuadro/ancho/hilos (contención simple), más consistente y menos sorprendente.
    - **Ancho de prelosa / Número de hilos: UN SOLO desplegable de valor exacto** (`soloValorUnico`
      en `TIPOS_FILTRO_PROGRAMAR`, `_valoresDisponiblesFiltro()`, 2026-10-19, a pedido del
      usuario: "se nos debe habilitar solamente una casilla para las opciones de número de
      hilos y ancho, que sea un desplegable con los anchos y número de hilos que hay disponibles
      en la lista") — a diferencia de Desde/Hasta, estos dos campos no son un rango libre sino
      valores estandarizados y pocos (20/30/40/50cm de ancho, unos pocos conteos de hilos), así
      que el filtro muestra UN desplegable con "Todos" + los valores que de verdad existen entre
      las filas de esa Losa en ese momento (no una lista fija) — elegir compara por IGUALDAD
      exacta, no por rango. Cambiar el tipo de filtro reconstruye el área de valor
      (`_cambiarTipoFiltroProgramar()`/`_filtroValorAreaHTML()`) — Desde/Hasta para
      cuadro/ejes, el desplegable de valor único para ancho/hilos, en cualquier dirección.
  - **Columnas "Ejes num."/"Ejes alfa." en la tabla del propio modal** (2026-10-19, a pedido del
    usuario: "agreguemos nuevamente los ejes numéricos y alfabéticos en el cuadro que se abre de
    programación de despachos y de producción") — de solo lectura, junto a "Cuadro", mismo valor
    crudo que ya alimenta el filtro por ejes — deja verificar a simple vista qué cuadro cae en
    qué eje, sin tener que adivinar o cruzar con la pantalla principal. Mismas columnas en los
    dos modales (`mpp`/`mpd`).
  - **Mismos filtros en el cuadro principal de cada Losa (Lista/Producción/Despacho)**
    (2026-10-20, a pedido del usuario: "en las ventanas de listas de producción, producción y
    despachos, en los cuadros principales de cada losa, implementemos los mismos filtros que
    implementamos en programar producción y programar despachos") — reutiliza TAL CUAL
    `_agregarFiltroProgramar()`/`_aplicarFiltrosProgramar()`/`TIPOS_FILTRO_PROGRAMAR` (antes
    solo consumidas con prefijo `mpp`/`mpd`), ahora también con prefijo **`fp`** sobre la tabla
    principal (`#tabla-filas-produccion`) — misma barra "FILTROS (opcional)" + "+ Agregar
    filtro" arriba de la tabla, visible en las TRES vistas (a diferencia de la tabla colapsable,
    que no aplica en Lista). El `<tbody>` de esa tabla se renombró de `#filas-produccion-body` a
    **`#fp-filas-body`** (el genérico `_aplicarFiltrosProgramar(prefijo)` espera siempre
    `#${prefijo}-filas-body`) — `<thead>`/`<tfoot>` conservan su id de siempre, sin tocar.
    - **Cada `<tr>` de fila ahora trae `data-cuadro`/`data-eje-num`/`data-eje-alfa`/`data-ancho`/
      `data-hilos`** (`_filaProduccionHTML()`), igual que ya traían las filas de los modales de
      Programar — es lo que lee `_filaPasaFiltroProgramar()` para decidir si una fila pasa.
    - **El filtro se REAPLICA después de cada render completo** (`_aplicarFiltrosProgramar('fp')`
      al final de `renderFilasProduccion()`) — a diferencia de los modales (que se abren una vez
      y no vuelven a reconstruir su `<tbody>` mientras están abiertos), esta tabla SÍ se
      reconstruye por completo muchas veces en una sesión (cada guardado, cada "+ Agregar fila",
      pegar/importar) — sin esto, el filtro configurado en `#fp-filtros-lista` (que vive FUERA
      del `<tbody>`, así que sobrevive solo al re-render) se habría visto "roto": los criterios
      seguirían ahí pero todas las filas nuevas se habrían mostrado sin filtrar.
    - **Editar Cuadro/Ejes/Ancho/Hilos en vivo (modo Lista) resincroniza el filtro al instante**
      — como esta tabla (a diferencia de los modales de Programar) permite EDITAR esos mismos
      campos inline, y la edición es quirúrgica (solo toca la celda tocada, nunca reconstruye el
      `<tr>`, para no perder el foco a mitad de tecleo — mismo criterio ya usado en toda la
      pantalla), hacía falta sincronizar el `data-*` del `<tr>` a mano en cada edición relevante.
      Se centralizó en `_actualizarFilaProduccion(i)` (ya se llamaba en cada edición de
      ancho/dimensión/cantidad; se agregó también a la edición de cuadro y de ejes
      `_actualizarParEje()`) — sincroniza los 5 `data-*` y llama a
      `_aplicarFiltrosProgramar('fp')` de inmediato: si se edita, por ejemplo, el ancho de una
      fila visible bajo un filtro de "ancho=50" y deja de cumplirlo, desaparece de la vista sin
      necesidad de guardar ni recargar nada.
    - **"Marcar todas" y la tabla colapsable no cambiaron** — el filtro solo esconde filas con
      `display:none`, igual que en los modales; colapsar/expandir sigue escondiendo el `<tbody>`
      completo sin relación con qué filas pasan el filtro en ese momento.
    - Verificado con un arnés real — 18 aserciones: filtrar por cuadro/ancho/ejes en modo Lista;
      quitar un filtro restaura todas las filas; el filtro sobrevive y se reaplica solo tras
      "+ Agregar fila" (sin perderse ni mostrar de más); editar el cuadro de una fila visible la
      saca o la mete del filtro activo en vivo, sin recargar; el filtro funciona igual en
      Producción y en Despacho (mismas filas, solo de solo lectura); vigueta no ofrece los tipos
      "Ancho de prelosa"/"Número de hilos"; el estado sin filas no se rompe; y una regresión — el
      filtro de los modales Programar producción/despacho (prefijo `mpp`/`mpd`) sigue intacto,
      sin interferencia del nuevo prefijo `fp` — sin errores de consola.
    - **4 tipos de filtro nuevos: Fabricado / Pendiente de producción / Pendiente de despacho /
      Disponible para despacho** (2026-10-20, a pedido del usuario: "agreguemos los filtros de
      pendientes y fabricado") — disponibles en los TRES lugares que comparten
      `TIPOS_FILTRO_PROGRAMAR` (cuadro principal `fp`, y los modales `mpp`/`mpd`, que ahora
      también traen estos 4 `data-*` en cada `<tr>` aunque no muestren esa columna en pantalla
      — ej. `mpp` puede filtrar por "Disponible para despacho" aunque esa tarjeta solo muestre
      "Pendiente") y en AMBOS sistemas (a diferencia de ancho/hilos, vigueta SÍ tiene
      pendiente/fabricado/disponible — lo que no tiene es un "ancho" real).
      - **Desplegable Sí/No, no Desde/Hasta (corregido el mismo día)** — la primera versión los
        armó como rango Desde/Hasta, igual que cuadro/ejes (`TIPOS_FILTRO_RANGO_SIMPLE`), pero el
        usuario reportó, con una captura real: "los últimos cuatro filtros que agregamos no
        generan ningún efecto al aplicarlo. no sé si se requiera acotarlo en ciertos límites,
        pero en realidad para estos solo aplica o sí o no". Se verificó que NO había ningún bug
        de despliegue ni de código (el archivo servido en producción era idéntico byte a byte al
        local, y un arnés real confirmó que Desde/Hasta sí filtraba) — el problema era de diseño:
        como ningún pendiente/fabricado/disponible puede ser negativo, escribir "Desde 0" no
        excluye NADA (todo es `≥ 0`), así que el filtro se sentía "roto" aunque técnicamente
        funcionara. Se reemplazó por un desplegable de 3 opciones (`soloSiNo` en
        `TIPOS_FILTRO_PROGRAMAR`, `TIPOS_FILTRO_SI_NO`): "Todos" / "Sí (mayor a 0)" / "No (en
        0)" — mucho más directo para la pregunta real que se quiere responder ("¿esta fila
        todavía tiene algo pendiente/fabricado/disponible, o no?"), sin necesitar ningún rango.
      - `_filaPasaFiltroProgramar()`: los 4 tipos nuevos se evalúan contra `tr.dataset[tipo]` —
        el id de cada tipo coincide a propósito con la clave camelCase que el DOM arma sola a
        partir del atributo (`data-pend-prod` → `dataset.pendProd`), así no hace falta un mapeo
        aparte. "cuadro" volvió a su rama propia (ya no comparte lista con estos 4, que ahora son
        Sí/No en vez de rango).
      - **Vive sincronizado en vivo** — como `_actualizarFilaProduccion(i)` ya corría en cada
        edición de Cantidad (la única "importante" que sigue editable con fila ya fabricada, ver
        candado de medidas), se le agregó sincronizar también
        `data-fabricado`/`data-pend-prod`/`data-pend-desp`/`data-disponible` del `<tr>` (fabricado
        no cambia al editar esta fila — depende de `fila.produccion[]`, no de lo planeado — pero
        pendiente/disponible sí, al depender de Cantidad) y reaplicar el filtro de inmediato.
      - Verificado con un arnés real — 14 aserciones: el área de valor de los 4 tipos nuevos es
        un `<select>` Sí/No/Todos, no Desde/Hasta; cada combinación tipo+Sí/No da el subconjunto
        correcto de cuadros (fijado a mano contra un caso con fabricado/despachado parciales
        reales); "Todos" no excluye ninguna fila; editar la Cantidad de una fila en vivo la
        saca/mete de un filtro "Pendiente de producción = Sí" activo sin recargar nada; y una
        regresión — "Entre cuadros" sigue con su Desde/Hasta de siempre, sin verse afectado —
        sin errores de consola.
      - **Se quitó el desplegable Sí/No/Todos — ahora elegir el TIPO ya filtra, de un clic**
        (2026-10-22, a pedido del usuario: "no están funcionando los últimos 4 filtros" → al
        investigar, el mecanismo sí filtraba bien técnicamente (confirmado con un arnés real,
        12/12 PASS, y con el archivo desplegado idéntico byte a byte al local) — el problema era
        de nuevo de diseño, no de código: el usuario esperaba que elegir "Fabricado" en la lista
        ya mostrara las piezas fabricadas directo, sin el paso adicional de elegir "Sí" en el
        segundo desplegable — "es claro el nombre del filtro". Confirmó además que la opción
        "No" ya no hace falta para estos 4 (cada uno "muestra las piezas [fabricadas/pendientes/
        disponibles] (totales y parciales por renglón)" apenas se elige, sin alternativa). Se
        quitó el `<select data-rol="sino">` por completo — el área de valor de estos 4 tipos
        ahora es solo un `<span>✓ filtro aplicado</span>` informativo, sin nada seleccionable;
        `_cambiarTipoFiltroProgramar()` (sin cambios) ya llama a `_aplicarFiltrosProgramar()`
        apenas se elige el tipo, así que el filtro queda activo de inmediato.
        `_filtrosProgramarActivos()` ya no lee ningún `<select>` de valor para estos 4 — los da
        por `siNo: 'si'` siempre que la fila de filtro exista (la única forma de "apagarlo" es
        quitar la fila entera con el botón "✕"). `_filaPasaFiltroProgramar()` simplificado a
        `v > 0` directo, sin la rama "No (en 0)". Reverificado con un arnés real — 10
        aserciones: los 4 tipos filtran correcto apenas se elige el tipo (sin tocar nada más);
        ninguno deja un `<select>`/`<input>` seleccionable en el área de valor; quitar el
        filtro vuelve a mostrar todo; y "Entre cuadros" (Desde/Hasta) sigue intacto —
        regresión, sin verse afectado por el cambio.
      - **Filtro nuevo "Despachado"** (2026-10-22, a pedido del usuario: "agreguemos un filtro
        nuevo, con la misma lógica, que sea Despachado, que muestre las unidades despachadas
        parciales o totales") — mismo tipo `soloSiNo` y mismo criterio de un clic que los otros
        4 (`despachado > 0`, sin distinguir parcial de total). Nuevo `data-despachado="${...}"`
        en el `<tr>` de las tres tablas que ya traían los otros 4 `data-*` de seguimiento (el
        cuadro principal `fp`, y los modales `mpp`/`mpd`), calculado con `_despachadoFila(f.id,
        _despachosLosaActual)` (ya existía, usada hasta ahora solo para derivar
        Disponible/Pendiente de despacho). Sincronizado también en
        `_actualizarFilaProduccion(i)`, mismo criterio que Fabricado (no cambia al editar la
        fila, depende de `losa.despachos[]`, pero se sincroniza igual por consistencia).
        Verificado con un arnés real — 5 aserciones: el tipo aparece en la lista de opciones;
        un clic filtra correcto a las filas con despacho parcial o total (sin mezclar la que no
        tiene nada despachado); sin segundo campo seleccionable; quitar el filtro restaura
        todo; y el modal "Programar producción" (mpp, filtro compartido) también lo ofrecía en
        ese momento — ver el siguiente punto, que lo retira de ahí el mismo día.
      - **Los 5 filtros de estado (Fabricado/Pendiente de producción/Pendiente de
        despacho/Disponible para despacho/Despachado) ya NO aparecen dentro de los modales
        "Programar producción"/"Programar despacho" — solo en el cuadro principal** (2026-10-22,
        a pedido del usuario, primero sobre el recién agregado "Despachado": "pero en los
        modales de programar no deberíamos mostrar solamente lo faltante? para que voy a
        programar fabricación/despacho algo que ya se fabricó/despachó?", y confirmado para los
        otros 4 también: "en programación de producción, solo deberíamos mostrar lo pendiente
        de producción, y en programación de despachos, solo deberíamos mostrar lo pendiente de
        despacho"). La razón de fondo: la LISTA DE FILAS de estos dos modales ya viene
        pre-filtrada en el origen a lo único que tiene sentido programar ahí —
        `conPendiente` en `abrirModalProgramarProduccion()` (solo filas con
        `_pendienteProduccionFila(f) > 0`) y `conDisponible` en `abrirModalProgramarDespacho()`
        (solo filas con `_disponibleDespachoFila(f, ...) > 0`) — así que ofrecer ahí un filtro
        de estado adicional sería o redundante ("Pendiente de producción" dentro de `mpp` sería
        siempre Sí, porque la lista entera ya lo es) o derechamente contrario al propósito del
        modal ("Despachado" invita a programar algo que ya salió). Propiedad nueva
        `soloPrefijos` en `TIPOS_FILTRO_PROGRAMAR` (ej. `soloPrefijos: ['fp']`) — sin ella, un
        tipo sigue disponible en los 3 lugares (como Cuadro/Ejes/Ancho/Hilos, que sí son
        posición/medida y siguen siendo relevantes en cualquier pantalla);
        `_filaFiltroProgramarHTML(prefijo, esVigueta)` filtra las opciones de la lista por esta
        propiedad además de la ya existente `soloConAncho`. Verificado con un arnés real — 26
        aserciones: el cuadro principal (`fp`) sigue ofreciendo los 5 (regresión); ninguno de
        los dos modales ofrece ninguno de los 5; ambos siguen ofreciendo los 5 filtros
        estructurales (Cuadro/Ejes num./Ejes alfa./Ancho/Hilos); y "Entre cuadros" sigue
        filtrando bien dentro de `mpp` — regresión, sin verse afectado por el cambio.
      - **Filtro nuevo "Largo de pieza"** (2026-10-27, a pedido del usuario: "agreguemos el
        filtro a los cuadros de las ventanas de proyectos (lista de producción, producción y
        despachos) de largo de la pieza para los diferentes sistemas") — mismo mecanismo exacto
        que Ancho/Hilos (`soloValorUnico`: desplegable con los valores de `f.dimension` que de
        verdad existen en esa Losa, ordenados), pero **sin** `soloConAncho`: a diferencia de
        Ancho/Hilos (que vigueta no tiene como campo escalar — ahí son Hilos Abajo/Arriba),
        `dimension` existe igual en los 3 sistemas (prelosa, vigueta, placa alveolar) — "para
        los diferentes sistemas", en las propias palabras del usuario — así que este filtro NO
        se oculta en vigueta como sí les pasa a Ancho/Hilos. Tampoco lleva `soloPrefijos`
        (disponible en `fp`/`mpp`/`mpd` los tres, como Cuadro/Ejes/Ancho/Hilos — es posición/
        medida, no un filtro de estado como los 5 del bullet anterior). Nuevo `data-dimension=
        "${f.dimension || 0}"` en el `<tr>` de las tres tablas (`fp`, `mpp`, `mpd`), sincronizado
        también en `_actualizarFilaProduccion(i)` (el Largo SÍ es editable en vivo en modo
        Lista, antes de que la fila tenga algo fabricado — a diferencia de Fabricado/Pendiente/
        Disponible/Despachado, que nunca cambian por editar la fila). `_filaPasaFiltroProgramar()`
        de paso se generalizó: la rama `soloValorUnico` ya no revisa `tipo === 'ancho' ||
        tipo === 'hilos'` a mano, sino `TIPOS_FILTRO_PROGRAMAR.find(t => t.id ===
        tipo)?.soloValorUnico` — así un tercer tipo de este estilo (como "Largo de pieza") no
        necesita que nadie vuelva a tocar esa función. Verificado con un arnés real — 12
        aserciones: el tipo aparece en la lista de `fp`/`mpp`/`mpd`; el desplegable trae los
        largos reales de la Losa, ordenados; filtrar por un largo muestra solo los cuadros con
        esa medida; quitar el filtro restaura todo; en vigueta SÍ sigue disponible mientras
        Ancho/Hilos siguen ocultos como siempre (regresión); y editar el Largo de una fila en
        vivo (modo Lista) sincroniza `data-dimension` de inmediato.
  - **Columnas "Ancho (cm)"/"Hilos" (o "Vigueta"/"Hilos Abajo"/"Hilos Arriba" en vigueta y
    bovedilla) en la tabla del propio modal** (2026-10-16, a pedido del usuario: "en la ventana
    que se abre de programación de producción y programación de despachos, incluyamos las filas
    de ancho y número de hilos") — mismo criterio que las columnas de Ejes: de solo lectura,
    encabezado y columnas armados en `abrirModalProgramarProduccion()`/
    `abrirModalProgramarDespacho()` según `l.sistema` (prelosa/placa alveolar muestran
    Ancho+Hilos; vigueta_bovedilla muestra Vigueta+Hilos Abajo+Hilos Arriba en su lugar), para
    que el operario vea de una sola vez qué medida va a programar sin tener que cruzar con la
    lista principal. El `<thead>` de ambos modales ahora tiene id propio
    (`#mpp-filas-thead`/`#mpd-filas-thead`) porque se reconstruye por completo cada vez que se
    abre el modal (antes era un `<tr>` fijo en el HTML).
  - **Bancos de producción de prelosa** (`BANCO_PRELOSA_METROS_UTILES = 96`,
    `BANCO_PRELOSA_NUM_CINTAS = 2`, `BANCO_PRELOSA_MAX_ANCHOS = 2`, `_topeMetrosBanco()`,
    `_actualizarResumenBancosPrelosa()`, 2026-10-19, a pedido del usuario: "los bancos de
    producción de prelosa son dos cintas de 96 metros útiles por cinta. Lo más común es
    programar un banco (las dos cintas) de 50cm de ancho... en otras ocasiones se programa una
    cinta de 50cm y otra de 20, 30 o 40cm... condicionemos para que sean máximo 96 metros por
    cinta, en función del ancho. Programemos también para que se puedan programar solo dos
    anchos") — cada cinta fabrica un único ancho a la vez, y como mucho 2 anchos distintos en
    toda la programación del día (una cinta por ancho). **Solo aplica a PRELOSA** — Placa
    Alveolar y Vigueta y Bovedilla no se fabrican en estas cintas, el usuario habló
    específicamente de "bancos de producción de prelosa" (si en el futuro se confirma que Placa
    Alveolar comparte el mismo banco físico, extender la condición de `l.sistema === 'prelosa'`).
    - **El tope por ancho es dinámico, no siempre 96 m (corregido 2026-10-20, a pedido del
      usuario: "estamos limitando a 96 metros que es lo de una cinta, pero en realidad debe ser
      eso por 2, en el caso que se programe todo de 50cm de ancho, o todo de 40 o 30 o 20")** —
      el límite de 96 m es por CINTA, no por ancho: una cinta no se puede repartir entre dos
      anchos distintos a la vez (es una tira continua, configurada para un solo ancho por
      corrida), así que el tope real de un ancho depende de CUÁNTAS cintas le tocan ese día.
      `_topeMetrosBanco(cantidadAnchos)`: si la programación usa **un solo ancho**, ese ancho
      tiene las 2 cintas completas para él (`96 × 2 = 192` m); si usa **2 anchos distintos**,
      cada uno queda con una sola cinta (`96` m cada uno — no se puede "prestar" cinta de un
      ancho a otro aunque la suma total no llegue a 192). El resumen en vivo
      (`#mpp-resumen-bancos`) recalcula este tope con cada tecla, según cuántos anchos distintos
      haya en ese momento ("50 cm (2 cintas): 180.00 / 192 m" con un solo ancho; "50 cm (1
      cinta): 80.00 / 96 m" con dos). **Tope duro al guardar**
      (`guardarProgramacionProduccion()`) — mismo cálculo recalculado contra `lineas` (lo que de
      verdad se va a guardar), con un mensaje que explica el porqué del tope en ese caso
      concreto ("usa las 2 cintas completas" / "solo tiene disponible 1 cinta... hay otro ancho
      programado ese día").
    - **Tope por cinta subido de 96 a 98 m (2026-10-20, a pedido del usuario: "modifiquemos la
      programación de los bancos a 98 metros por cinta, 196 metros de prelosa por banco (dos
      cintas)")** — un solo cambio de constante (`BANCO_PRELOSA_METROS_UTILES = 98`), el resto
      de la lógica de `_topeMetrosBanco()` no se tocó: un solo ancho sigue usando las 2 cintas
      completas (ahora `98 × 2 = 196` m, antes 192), dos anchos distintos siguen con 98 m cada
      uno (antes 96). Se corrigió también el título fijo del resumen en vivo
      (`#mpp-resumen-bancos`), que antes decía "2 cintas de 96 m c/u" en texto plano — ahora
      interpola `BANCO_PRELOSA_METROS_UTILES` para que nunca vuelva a quedar desactualizado si
      la cifra cambia de nuevo.
    - **Botón "✕" para quitar un ancho completo, incluidas filas escondidas por el filtro**
      (`_quitarAnchoProgramar(ancho)`, 2026-10-16, a pedido del usuario tras un caso real: filtró
      la tabla por "ancho 50", programó 100.80 m de ese ancho, y el sistema lo bloqueó —
      resultó que una fila de ancho 40 que el filtro tenía escondida (fuera de pantalla, no
      limpiada) ya tenía 8.76 m puestos de antes, y el cálculo del tope cuenta TODAS las filas
      con cantidad, estén o no visibles bajo el filtro actual — por diseño, porque eso es
      justo lo que se va a guardar. El resumen (`#mpp-resumen-bancos`) ya mostraba ambos anchos
      con sus metros, pero el usuario no se dio cuenta de que el ancho sobrante estaba
      escondido). Cada línea del resumen trae ahora un botón "✕" que pone en 0 el campo "A
      programar" y desmarca el checkbox de TODAS las filas de ese ancho (usa el `data-ancho` del
      propio `<tr>`, no el filtro activo, así que alcanza filas escondidas), y recalcula el
      resumen al instante — deshace de un clic un ancho que no se quería incluir, sin tener que
      cazarlo cambiando filtros a mano.
  - **"🖨️ Imprimir" dentro del propio modal** (`imprimirProgramacionProduccion()`/
    `descargarPDFProgramacionProduccion()`, 2026-10-15, a pedido del usuario: "la idea es poder
    imprimir lo que se espera producir, osea la programación de producción que damos con el
    primer botón" — antes el único botón de imprimir sacaba la Lista de Producción completa,
    no lo que se iba a programar ese día) — a la misma altura de "Guardar programación". Lee lo
    que esté digitado en el modal EN ESE MOMENTO (no hace falta haber guardado antes). Mismo
    lenguaje gráfico que `imprimirListaProduccion()` (membrete + clases compartidas), pero
    titulado "PROGRAMACIÓN DE PRODUCCIÓN", con solo cuadro/ancho(o vigueta)/largo/cantidad a
    programar — es un plan, no lleva pendientes ni unidades fabricadas. Antes de mostrar la vista previa
    cierra el modal (`cerrarModal('modal-programar-produccion')`) — si no, el fondo oscuro del
    modal (`z-index` más alto) tapa la vista previa por completo. El PDF usa el helper
    compartido `_descargarPDFConMembrete()` (factorizado de `descargarPDFListaProduccion()` en
    esta misma vuelta — ambos imprimibles comparten el 100% de la lógica de paginación con
    membrete, solo cambia qué contenido se captura y el nombre del archivo), con el nombre
    `Programacion_Produccion_<Losa>_<fecha programada>.pdf`.
    - **"← Volver" reabre el modal, no solo la pantalla de atrás** (2026-10-19, bug real
      reportado por el usuario: "cuando le doy imprimir y luego le doy volver, se me cierra la
      ventana de programar producción y/o programar despachos. Garanticemos que cuando le demos
      volver, volvamos a la ventana como la teníamos digitada") — `cerrarModal()` solo quita la
      clase `.abierto` (no borra nada del DOM ni de los valores de los `<input>`/`<select>`), así
      que todo lo digitado (cantidades, filtros, fecha, observaciones, vehículo) seguía intacto
      todo el tiempo, solo escondido detrás de la vista previa. El botón "← Volver" ahora
      re-agrega `.abierto` al modal correspondiente además de reactivar `pantalla-losa-detalle`,
      mostrándolo exactamente como se dejó — sin guardar/restaurar nada aparte. Mismo arreglo en
      Programar despacho.
  - **"RESUMEN POR MEDIDAS"** (`_resumenPorMedidasHTML()`, 2026-10-17 — **movido de "al pie" a
    "al principio" el 2026-10-22, ver el bullet al final de este grupo**, a
    pedido del usuario: "incluyamos un resumen, que muestre la cantidad por medidas, esto
    porque en ocasiones la medida es la misma para varios cuadros en el plano... y termina
    siendo más fácil revisar unos totales que cuadro por cuadro") — agrupa las líneas impresas
    por la medida REAL de la pieza, no por fila: en prelosa/placa alveolar, Ancho + Dimensión
    (dos piezas del mismo ancho y largo son intercambiables, sin importar en qué cuadro vayan);
    en vigueta, Vigueta (tipo) + Dimensión — el tipo de vigueta es parte de la medida, no un
    dato aparte, así que dos viguetas del mismo largo pero de tipo distinto NO se agrupan.
    Bloque aparte con su propia fila de totales — incluye **columna de Peso (kg)** (2026-10-17, a pedido del usuario: "incluyamos
    también en ambos imprimibles en el cuadro inferior, la columna de peso" — a diferencia de
    la tabla principal, donde Peso es solo del lado de despacho, en este resumen va en LOS DOS
    imprimibles; peso por grupo = Σ `_pesoFila()` de cada línea que cae en ese grupo, válido
    porque todas comparten el mismo ancho/vigueta y dimensión — lo que determina el peso por
    pieza — así que sumar línea por línea da lo mismo que peso-por-unidad × cantidad total del
    grupo). Función compartida entre `imprimirProgramacionProduccion()` e
    `imprimirProgramacionDespacho()` — ambos imprimibles la llevan igual.
    - **Columna "Hilos"** (2026-10-19, a pedido del usuario: "incluir una columna con el número
      de hilos") — entra también en la CLAVE de agrupación, no solo como columna: dos líneas del
      mismo ancho/vigueta y dimensión pero con distinto número de hilos NO son la misma pieza
      (distinto refuerzo), agruparlas bajo un solo valor de hilos sería engañoso. Vigueta no
      tiene un único campo "hilos" (son dos: Abajo/Arriba) — se muestra combinado "2+1".
    - **Un cuadro separado por cada ancho/hilos distinto** (2026-10-22, a pedido del usuario:
      "cuando se tengan dos anchos o dos cantidades de hilos diferentes, independiza en un
      cuadro una medida y en el otro otra medida, para facilidad del operario al momento de
      producir") — agrupa las filas ya calculadas (por ancho/vigueta + hilos + dimensión) un
      nivel más arriba, por ancho/vigueta + hilos SOLAMENTE (sin la dimensión): cada combinación
      distinta se separa en su propia tabla, con su propio título ("ANCHO 50 CM · 3 HILOS" /
      "VIGUETA H11 · 2+1 HILOS") y su propia fila de TOTALES — en vez de una sola tabla
      mezclando filas de distinta medida. Coincide con el caso real que lo motivó: los "bancos
      de producción de prelosa" (`_topeMetrosBanco()`, más arriba) — cada cinta se arma con un
      ancho fijo, así que ver de un vistazo "esto es lo de la cinta de 50cm, esto lo de la de
      30cm" es justo lo que facilita el montaje. Los cuadros van en una grilla de 2 columnas
      (`display:grid;grid-template-columns:1fr 1fr`, envuelve a una fila nueva si hay más de 2),
      como las 2 cintas reales en planta, una al lado de la otra. **Si solo hay UNA combinación**
      (el caso más común, sin mezclar anchos/hilos en la misma programación), su tarjeta ocupa
      el ancho completo en vez de dejar una columna vacía al lado (ver el siguiente bullet,
      `gridCols`).
    - **Rediseño "el resumen gana más relevancia" — pasa de pie a cabecera, con tiles y
      tarjetas** (2026-10-22, a pedido del usuario: "el cuadro resumen es más importante que el
      cuadro detallado al momento de fabricar y de despachar... hagamos un mockup de el cuadro
      detallado partido en dos columnas... para que el resumen gane más relevancia", confirmado
      con un mockup real en un Artifact de Claude antes de tocar el código, y luego "montemoslo"
      para llevarlo al imprimible real) — tres cambios juntos:
      1. **Orden**: RESUMEN POR MEDIDAS pasa de ir DESPUÉS del cuadro detallado (justo antes de
         la firma) a ir ANTES — lo primero que se ve en la página después de los datos de la
         Losa, en los dos imprimibles.
      2. **3 tiles de totales generales de toda la Losa**, arriba de las tarjetas por medida —
         Piezas totales / Long. total / Peso total (en toneladas), número grande (26px) en
         fondo azul suave (`var(--azul-suave)`), sumados directo sobre `lineas` (sin pasar por
         `grupos`/`bloques` — son el total de TODA la impresión, no de un grupo). Antes no
         existía ningún total agregado visible de un vistazo; había que sumar las tarjetas a
         mano o mirar la tabla de abajo.
      3. **Tarjetas en vez de tablas planas** — cada bloque (o la única tarjeta, si no hay más
         de uno) ahora es una tarjeta con borde izquierdo de acento (`border-left:5px solid
         #1565C0`), sombra suave, una insignia redondeada con el total de piezas del bloque
         ("20 pzs") junto al título, y una fila TOTAL en tipografía más grande (14px) con fondo
         azul suave — antes era una tabla plana con una fila de totales en negrita, sin acento
         de color ni insignia. La CLAVE de agrupación (medida+hilos+dimensión) y los bloques
         (medida+hilos) no cambiaron — solo cómo se ve cada uno. Ya no existe la rama
         `conMedidaHilos` (alternaba entre mostrar Ancho/Hilos como columnas de la tabla o como
         título de bloque, según hubiera 1 o más de 1 bloque) — ahora el título de la tarjeta
         SIEMPRE lleva la medida+hilos, haya 1 bloque o varios, así que la tabla interna de cada
         tarjeta siempre tiene las mismas 4 columnas (Largo/Cant./Long. tot./Peso).
    - **El cuadro detallado baja de jerarquía — partido en 2 columnas, más chico** (mismo pedido
      del 2026-10-22) — antes era UNA tabla ancha (`class="preview-tabla"`, encabezado azul
      sólido) con su propia fila de TOTALES; ahora, como el resumen de arriba ya trae los
      totales generales y por medida, el cuadro detallado baja a ser solo una referencia rápida
      de "qué cuadro es cuál": se parte en 2 tablas lado a lado (`_cuadroDetalladoDosColsHTML()`,
      nueva, compartida entre Producción y Despacho — reparte el arreglo de filas por la mitad,
      la primera mitad a la izquierda), con encabezado gris claro (`#EDF2F7`/`#4A5568`, ya NO
      azul — para que se vea claramente secundario frente a las tarjetas) y tipografía más chica
      (9.5px vs. 12px antes). Columnas recortadas a lo esencial: `#, Cuadro, Ancho(o
      Vigueta)/Hilos, Largo, Cant. a programar, Observaciones (cant. real)` — se quitaron
      "Long. tot. (m)" (trivial = Largo × Cantidad, y ya agrupada en el resumen) y la fila de
      TOTALES completa (la cubren los 3 tiles de arriba); Despacho conserva su columna de Peso
      (`_cuadroDetalladoTheadHTML(esVigueta, conPeso)`, el único parámetro que distingue a los
      dos imprimibles) porque sí le sirve a logística para repartir la carga entre viajes, aun
      con el peso total ya visible en "Vehículo (X ton)" y en el resumen. La columna
      "Observaciones (cant. real)" se mantiene en blanco a propósito — es donde planta anota a
      mano la cantidad real lograda, un campo operativo real, no solo de auditoría.
      - Verificado con un arnés real — 23 aserciones (prelosa con 2 anchos distintos + vigueta
        con un solo bloque): RESUMEN POR MEDIDAS aparece antes que "Detalle por cuadro" en los
        dos imprimibles; los 3 tiles dan los totales correctos (contrastados a mano contra los
        mismos números ya validados en el mockup: 39 piezas, 72.24 m, 3.93 ton); cada tarjeta
        trae su título, su insignia de piezas y su fila TOTAL correctos; el detalle queda
        repartido en exactamente 2 tablas sin perder ninguna fila (11 filas → 6+5); ya no
        aparece "TOTALES" en el detalle; Producción no lleva columna de Peso en el detalle,
        Despacho sí; y vigueta combina "2+3" igual que antes. Revisado también con una captura
        de pantalla real del imprimible completo (con el membrete y el pie reales de la app, no
        solo el HTML aislado) antes de darlo por terminado.
  - **Columnas de la tabla principal** (2026-10-17, dos ajustes a pedido del usuario): "Dim."
    pasó a decir **"Largo"** en las dos tablas de cada imprimible (la principal y el resumen por
    medidas) — más claro para planta/logística que la abreviatura. La columna
    Ancho(cm)/Vigueta, que antes solo aparecía en el resumen por medidas, ahora también
    aparece en la tabla principal, **justo antes de "Largo"** ("incluyamos en el primer cuadro,
    el ancho antes del largo"). **Las columnas "Ejes num."/"Ejes alfa." se quitaron del todo**
    de ambos imprimibles ("no son necesarios en estos imprimibles y podrían llegar a confundir
    a los operarios") — siguen viéndose en la pantalla normal (`_filaProduccionHTML()`), solo
    se quitaron de lo que se imprime; el `colspan` de la fila TOTALES bajó de 6 a 4 para
    acompañar. Orden final de columnas: `#, Cuadro, Ancho(cm)/Vigueta, Largo (m), Cant. a
    programar, Long. tot. (m)` (más Peso y Observaciones solo en despacho, ver los dos bullets
    siguientes).
    - **Columna "Hilos", justo después de Ancho/Vigueta** (2026-10-22, a pedido del usuario:
      "incluyamos una columna con la cantidad de número de hilos del elemento", y al preguntar
      el alcance: "tanto en el cuadro detallado como en el cuadro resumen") — el "cuadro
      resumen" (`RESUMEN POR MEDIDAS`, ver el bullet de arriba) YA traía Hilos desde el
      2026-10-19; lo que faltaba era el cuadro principal/detallado (una fila por línea
      programada, no agrupada por medida). Mismo criterio que el resumen: prelosa/placa
      alveolar muestra `f.hilos` directo; vigueta combina `hilosAbajo`+`hilosArriba` en una sola
      celda ("2+3"), porque no tiene un único campo "hilos". **Nota**: esta columna se agregó
      sobre la tabla ancha de ENTONCES, de una sola pieza con su propia fila de TOTALES — ese
      mismo día, más tarde, esa tabla se partió en 2 columnas y perdió la fila de TOTALES (ver
      el bullet "El cuadro detallado baja de jerarquía" más arriba); la columna "Hilos" en sí
      sigue igual, solo cambió la tabla que la contiene.
  - **Datos centrados bajo su etiqueta** (2026-10-17, a pedido del usuario: "centremos los
    datos, debajo del título, pues como las columnas son tan anchas, no se identifica bien a
    qué corresponde cada dato") — el bloque Sistema/Piezas a programar, que antes era
    "ETIQUETA: valor" en una sola línea dentro de una grilla de 2 columnas muy anchas, pasó a
    ser una etiqueta chica en mayúsculas arriba y el valor centrado debajo, mismo estilo en los
    dos imprimibles.
  - **Columna de Peso en la tabla PRINCIPAL — SOLO en el imprimible de despacho, no en el de
    producción** (2026-10-17, a pedido del usuario: "en el imprimible de despachos, a
    diferencia del de producción, es muy importante incluir el peso como otra columna
    adicional" — logística necesita saber cuánto va a pesar cada viaje; producción no lo
    necesita en SU imprimible, por eso se había quitado antes del que sacaba la lista
    completa). Va después de "Long. tot. (m)". Reusa `_pesoFila()` (mismo cálculo de la
    pantalla normal), pero evaluado sobre la **cantidad que se está imprimiendo** (`{...f,
    cantidad}`), no sobre `f.cantidad` — si solo se programa una parte de una fila, el peso
    impreso corresponde a esa parte, no a la fila completa. La columna de Peso del RESUMEN POR
    MEDIDAS (ver bullet más arriba) es aparte — esa sí la llevan los DOS imprimibles.
  - **Columna de Observaciones (cant. real) — en los dos imprimibles, última columna**
    (2026-10-17, a pedido del usuario: "incluyamos una columna a mano derecha de
    observaciones, donde el personal pueda registrar a mano cuántas unidades se produjeron o se
    despacharon, y con este insumo podamos cargar las producciones y los despachos reales al
    sistema") — celda vacía por diseño (`<td style="min-width:65px"></td>`, sin contenido), para
    que planta/logística anoten a mano sobre el papel impreso cuánto se produjo/despachó
    realmente; ese papel es después el insumo con el que se digita en "+ Cargar producción"/"+
    Cargar despacho". No guarda nada en el sistema — es una columna de papel, no de datos.
- **"+ Cargar producción"** (`abrirModalCargarProduccion()`/`_renderLineasCargarProduccion()`/
  `guardarCargaProduccion()`) — selector de TODAS las programaciones (ya no solo las que tienen
  líneas pendientes, ver más abajo); al elegir una, cada línea muestra "lo teórico programado"
  justo al lado de un campo para digitar lo que realmente se produjo (precargado con el valor ya
  cargado, o con lo programado si todavía no se cargó). **Esta es la única puerta de entrada
  real a `fila.produccion[]`** — al guardar, cada línea con un valor digitado fija su
  `cantidadReal` y empuja/actualiza `{fecha: <fecha de la programación>, cantidad,
  tipo:'Vaciado', programacionId}` en la fila correspondiente. Se puede cargar parcial (dejar
  algunas líneas en blanco para otro día) — las que se dejan en blanco siguen ofreciéndose la
  próxima vez, sin cambios.
  - **Una línea ya cargada se puede volver a editar** (2026-10-16, a pedido del usuario:
    "permitamos que se puedan también editar producciones ya cargadas, pues es posible que se
    cometan errores en el camino que se deban solucionar") — ya NO es de solo lectura; el
    selector ahora lista TODAS las programaciones (antes solo las que tenían algo pendiente), y
    una completa se marca "(completa, editable)". Al corregir el valor de una línea ya cargada,
    `guardarCargaProduccion()` busca la entrada EXISTENTE que esa línea ya había empujado a
    `fila.produccion[]` (identificada por `programacionId`) y la ACTUALIZA en el lugar — nunca
    empuja una segunda entrada, así nunca se duplica el conteo. Si el valor no cambió frente al
    ya guardado, esa línea se ignora (no hay nada que corregir).
- **"📋 Producciones programadas"** (`renderProduccionProgramada()`, tarjeta nueva entre la
  tabla de filas y "🏗️ Producciones registradas", solo en modo producción — 2026-10-21, a
  pedido del usuario: "metamos otro cuadro intermedio, entre el cuadro general y el cuadro de
  producciones registradas, donde incluyamos las producciones programadas. de esta manera
  podemos hacer varias programaciones, editarlas e imprimirlas luego de su programación
  inicial. cuando se carga la producción asociada a una programación, esta programación baja al
  cuadro de producciones registradas") — lista las `produccionesProgramadas[]` que TODAVÍA no
  tienen NINGUNA línea cargada (`every(l => l.cantidadReal == null)`), el complemento exacto del
  filtro de "Producciones registradas" (`some(...)`, ver bullet siguiente): en cuanto se carga
  la primera línea de una programación, desaparece de acá y aparece allá, automáticamente, sin
  ningún dato duplicado ni ninguna lógica extra — las dos tarjetas leen del mismo
  `_programacionesLosaActual[]`, solo cambia el filtro. Antes de esto, una programación sin
  nada cargado todavía era invisible en la pantalla principal (solo se veía dentro del
  desplegable de "+ Cargar producción"), así que no había forma de ver de un vistazo, editar ni
  reimprimir varias programaciones hechas de antemano.
  - **Mismas tres acciones** (Formato/Editar/Borrar, mismo patrón visual que el resto de
    tarjetas de esta pantalla):
    - **"✏️ Editar"** (`editarProgramacionProduccion()`) → reabre "+ Programar producción"
      (`abrirModalProgramarProduccion(programacionId)`, ahora acepta un id opcional) en modo
      edición: título cambia a "✏️ Editar programación de producción", `#mpp-id` guarda qué
      programación se está editando, y la fecha/observaciones/cantidades ya digitadas se
      precargan (`editando.lineas.find(l => l.filaId === f.id)?.cantidadProgramada`, por fila).
      Una programación sin cargar no resta nada del pendiente de producción (eso solo lo hace
      `fila.produccion[]`, vía "+ Cargar producción") — así que la lista de filas ofrecidas es
      la misma de siempre, sin ninguna lógica de "liberar cupo" al editar.
      `guardarProgramacionProduccion()` ahora revisa `#mpp-id`: si trae un id, ACTUALIZA esa
      entrada en `_programacionesLosaActual` en vez de empujar una nueva.
    - **"🖨️ Formato"** (`imprimirProgramacionProduccionGuardada(id)`) → imprime la programación
      guardada directo, sin pasar por el modal. El imprimible mismo se factorizó en
      `_htmlProgramacionProduccion(l, p, sis, esVigueta, fecha, observaciones, lineas, origen)`
      — tanto esta función como la ya existente `imprimirProgramacionProduccion()` (la que lee
      en vivo del modal abierto) arman `lineas` a su manera y le pasan el resto a este HTML
      compartido; `origen` ('modal' | 'tarjeta') solo decide a dónde vuelve el botón "← Volver"
      (reabre el modal si se venía de ahí, o solo regresa a la pantalla de la Losa si se
      imprimió directo desde la tarjeta, donde nunca hubo ningún modal abierto que reabrir). El
      ancho/dimensión/peso de cada línea se siguen leyendo EN VIVO de `_filasLosaActual` en los
      dos casos — nunca se congela nada en la programación misma.
    - **"🗑️ Borrar"** (`eliminarProgramacionProduccion()`) → a diferencia de
      `eliminarProduccionRegistrada()` (más abajo), acá NUNCA hay nada que deshacer en
      `fila.produccion[]`: una programación solo vive en esta tarjeta mientras nada se ha
      cargado, así que borrarla no mueve ningún pendiente.
- **"🏗️ Producciones registradas"** (`renderProduccionRegistrada()`/
  `verDetalleProduccionRegistrada()`, tarjeta nueva debajo de la tabla de filas, solo en modo
  producción — 2026-10-15, a pedido del usuario: "algo similar a lo que tenemos en Despachos de
  Despachos Registrados... fila a fila lo producido y seleccionándola podamos ver el resumen...
  lo realmente fabricado") — lista las `produccionesProgramadas[]` que ya tienen AL MENOS una
  línea cargada (`cantidadReal != null`) — una programación 100% sin cargar todavía no es
  "producción", es solo un plan, no aparece acá (sigue ofreciéndose completa en "+ Cargar
  producción"). La columna "Contenido" cuenta solo lo REALMENTE fabricado (`Σ cantidadReal`), no
  lo programado, y avisa si a esa programación todavía le faltan líneas por cargar. (Esta
  tarjeta fue el molde que se replicó para Despachos el 2026-10-16, ver sección propia más
  abajo.)
  - **Columna "Acciones"** (2026-10-18, a pedido del usuario: "manejemos la misma lógica de la
    ventana que tenemos por ejemplo en ajuste diario de mezclas, con las acciones en el lado
    derecho teniendo las mismas tres, del formato, editar y borrar") — reemplaza el clic sobre
    la fila por tres botones, mismo patrón visual EXACTO que `renderAjustesMezcla()`
    (`js/calidad-ajuste-mezcla.js`):
    - **"👁️ Detalle"** (renombrado 2026-10-19 — se llamaba "🖨️ Formato" hasta entonces; a pedido
      del usuario, mirando la tarjeta real: "cambiemos el botón de 'formato', pues en realidad
      no generamos un imprimible. nombrémoslo como 'Detalle' y cambiemos el loguito" — a
      diferencia de "🖨️ Formato" de la tarjeta "📋 Producciones programadas" de arriba, que SÍ
      genera un PDF real con `imprimirProgramacionProduccionGuardada()`, este botón NUNCA
      imprimió nada — siempre abrió `#modal-detalle-produccion`, un modal de solo lectura en
      pantalla. Ícono nuevo 👁️, mismo que ya usa el resto de la app para "ver" algo de solo
      lectura (`👁️ Ver PDF`/`👁️ Ver orden`/`👁️ Ver`) — ningún precedente de 🖨️ para algo que no
      imprime) = lo que antes abría el clic en la fila: `#modal-detalle-produccion` (Cuadro /
      Programado / Producido, de solo lectura) — se mantiene tal cual, solo cambia la etiqueta y
      el ícono del botón.
      - **Columnas Ancho/Hilos (o Vigueta/Hilos Abajo/Hilos Arriba) + Largo** (2026-10-19, a
        pedido del usuario: "en el detalle de producción cargada, metamos las columnas de
        largo, ancho y número de hilos") — de solo lectura, tomadas de la fila real
        (`_filasLosaActual`) vía `linea.filaId`, mismo criterio que ya usan los modales de
        Programar producción/despacho y la matriz de "Producción diaria" (ver abajo): columnas
        condicionales según `l.sistema`, entre "Cuadro" y "Programado". El `<thead>`
        (`#vdp-thead`) se reconstruye por completo cada vez que se abre el modal — modal
        ensanchado de 620px a 720px para que quepan cómodas.
    - **"✏️ Editar"** (`editarProduccionRegistrada()`) = abre "+ Cargar producción" con esta
      programación ya elegida en el combo (`_renderLineasCargarProduccion()`), en vez de que el
      usuario tenga que volver a buscarla — la edición in-situ en sí ya existía desde el
      2026-10-16 (corrige la entrada existente de `fila.produccion[]`, no la duplica).
    - **"🗑️ Borrar"** (`eliminarProduccionRegistrada()`) = con `confirm()` de por medio, elimina
      la PROGRAMACIÓN COMPLETA (plan + lo cargado), mismo criterio que `eliminarAjusteMezcla()`
      (el botón borra el registro entero, no solo "lo cargado"). También recorre las líneas de
      esa programación y quita de `fila.produccion[]` la entrada que le correspondía a cada una
      (`entrada.programacionId === p.id`) — si no se hiciera, la fila quedaría con piezas
      "fabricadas" fantasma sin ninguna programación detrás, y su pendiente de producción no
      subiría de vuelta.
- **Columna "Unidades fabricadas"** (`_filaProduccionHTML()`, justo antes de "Pend.
  Producción", solo en modo producción) = `cantidad − pendienteProducción` — mismo origen que el
  pendiente, solo mostrado desde el otro lado.
- **Columna "m²"** (`_filaProduccionHTML()`, justo después de "Long. total (m)", 2026-10-17, a
  pedido del usuario: "incluyamos una nueva fila de m2, que es el resultado de multiplicar el
  largo por el ancho") — en las TRES vistas (lista/producción/despacho), solo en
  prelosa/placa alveolar. `m2 = (ancho/100) × dimensión × cantidad` — mismo patrón que "Long.
  total (m)" (multiplica por `cantidad`, no es un valor por unidad), para que sumarla en la fila
  de TOTALES dé directamente los m² reales de la Losa sin necesitar ponderar nada aparte.
  Vigueta no la lleva — no tiene un "ancho" real, se mide en metros lineales, no en área.
- **Fila de "TOTALES"** (`_pieTotalesHTML()`, 2026-10-17, a pedido del usuario: "incluyamos al
  final del cuadro... una fila de totales, donde totalicemos unidades, los metros lineales como
  los metros cuadrados") — en las TRES vistas, a diferencia del avance ponderado de abajo, que
  sigue siendo solo de producción; en producción quedan las DOS filas de pie, una debajo de la
  otra. `Σ cantidad`, `Σ (dimensión×cantidad)`, si no es vigueta `Σ m2`, y (2026-10-18, a pedido
  del usuario: "en el total de la última fila de los cuadros, incluyamos también el total del
  peso") `Σ _pesoFila(f,l)`. **Alineada debajo de su propia columna** (2026-10-17, a pedido del
  usuario: "cuadra los totales para que queden debajo de cada columna" — la primera versión era
  un solo banner de texto de ancho completo, más fácil de armar pero más difícil de leer de un
  vistazo): la celda "📐 TOTALES" lleva un `colspan` calculado que cubre exactamente las
  columnas antes de "Cantidad" (# + Cuadro + Ejes num. + Ejes alfa. + las columnas propias del
  sistema + Dimensión), luego los totales van en celdas reales justo debajo de "Cantidad"/"Long.
  total (m)"/"m²"/"Peso (kg)", y un último `colspan` cubre el resto (Pend./Fabricadas,
  Observaciones, acciones) — mismo criterio que ya usa el `colspan` de la fila TOTALES de los
  imprimibles. `_actualizarFilaProduccion(i)` (la actualización quirúrgica al escribir en modo
  lista) también refresca esta fila completa en cada tecla — depende de TODAS las filas, no solo
  de la que se está editando, así que no se puede actualizar celda por celda como las demás; como
  no tiene ningún `<input>` adentro, reemplazar su `innerHTML` no le quita el foco a nada. El pie
  de "Avance de producción" de abajo sigue siendo un banner de ancho completo (no se pidió
  alinearlo por columna).
  - **Recalcula solo sobre lo filtrado, con una señal naranja "⚠️ FILTRADO (N/M)"** (2026-10-20,
    a pedido del usuario: "al aplicar los filtros, recalculemos los totales (con una nota o
    señal que indique la parcialidad)") — antes `_pieTotalesHTML()`/`_pieAvanceProduccionHTML()`
    sumaban siempre TODA `_filasLosaActual`, sin importar si un filtro (ver "Mismos filtros en
    el cuadro principal" más arriba) tenía filas escondidas: el total nunca cambiaba con el
    filtro puesto, y nada avisaba que lo que se veía en pantalla no era el total real de la
    Losa. `_filasVisiblesFp()` (nuevo) devuelve `null` cuando no hay ningún filtro configurado
    (se usan todas las filas, comportamiento de siempre, sin badge) o el subconjunto exacto que
    pasa el filtro (incluso si son 0 filas — caso válido, no se confunde con "sin filtro").
    Recalcula `_filaPasaFiltroProgramar()` directo contra cada `<tr>`, sin depender de que
    `_aplicarFiltrosProgramar('fp')` ya se haya corrido antes en esa misma pasada por el render.
    El badge (`N` filas visibles / `M` filas totales de la Losa) se agrega adentro de la celda
    "📐 TOTALES" y del texto de "📊 Avance de producción", sin tocar ningún `colspan`.
    - **Orden corregido en `_actualizarFilaProduccion(i)`** — al editar Cantidad en vivo (modo
      Lista) con un filtro activo que depende de esa Cantidad (ej. "Pendiente de producción =
      Sí"), hacía falta sincronizar primero el `data-*` del `<tr>` y reaplicar el filtro, y
      RECIÉN DESPUÉS refrescar el pie de TOTALES/avance — si se refrescaba antes (como estaba
      desde que se agregaron los filtros del cuadro principal), el pie usaba el estado de esa
      fila desactualizado un instante.
    - `_filtrosProgramarActivos(prefijo)` — se extrajo de `_aplicarFiltrosProgramar()` el armado
      de la lista de criterios (sin aplicarla todavía), para poder preguntar "¿hay algún filtro
      configurado ahora mismo?" desde `_pieTotalesHTML()`/`_pieAvanceProduccionHTML()` sin
      duplicar esa lógica.
    - Verificado con un arnés real — 12 aserciones: sin filtro, totales completos y sin badge;
      con un filtro Sí/No activo, TOTALES y el avance ponderado recalculan exactos solo sobre
      las filas que pasan (fijado a mano contra un caso con fabricado parcial real), con el
      badge "N/M" correcto; al quitar el filtro, vuelve a los totales completos sin badge; un
      filtro sin ninguna coincidencia muestra "FILTRADO (0/3)" con los totales en 0, sin
      romperse; y editar Cantidad en vivo con un filtro dependiente de ella activo actualiza el
      badge y los totales de inmediato, en el orden correcto — sin errores de consola.
    - **BUG real reportado (2026-10-22, "en proyectos, no me esta funcionando los subtotales de
      los cuadros cuando filtro") — corregido**: el bloque anterior quedó verificado con 12/12
      PASS pero el badge "FILTRADO (N/M)" nunca se veía al filtrar de verdad desde la pantalla.
      Causa real: `_aplicarFiltrosProgramar(prefijo)` — la función que SÍ corre en cada tecla/
      cambio de los campos propios del filtro (`oninput`/`onchange` armados en
      `_filtroValorAreaHTML()`) — solo escondía/mostraba filas (`tr.style.display`); nunca
      tocaba el `<tfoot>`. El refresco del pie solo vivía en `renderFilasProduccion()` (corre al
      cargar/guardar/agregar fila) y en `_actualizarFilaProduccion(i)` (corre al editar una
      fila) — ninguno de los dos se dispara al escribir en el propio filtro. La prueba anterior
      no lo detectó porque su función auxiliar de prueba llamaba a `renderFilasProduccion()` a
      mano después de fijar el filtro, un atajo que no ocurre en el uso real. Arreglo: el
      refresco del `<tfoot>` (`_pieTotalesHTML(l) + (esProduccion ? _pieAvanceProduccionHTML() :
      '')`) se movió DENTRO de `_aplicarFiltrosProgramar()`, acotado a `prefijo === 'fp'` (mpp/
      mpd no tienen pie de totales); se quitó el refresco explícito ya redundante de
      `renderFilasProduccion()` y de `_actualizarFilaProduccion(i)`, que ahora delegan en esa
      misma llamada. Reverificado con un arnés nuevo que simula la interacción real (clic en
      "+ Agregar filtro", `change` sobre el `<select>` de tipo, `change` sobre el valor Sí/No —
      sin ningún `renderFilasProduccion()` manual de por medio): el pie sí actualiza al filtrar
      así, y al quitar el filtro con el botón "✕" vuelve a los totales completos de inmediato;
      más 2 aserciones de regresión confirmando que editar una fila en vivo y recargar la Losa
      completa siguen refrescando el pie correctamente tras quitarles el refresco redundante.
- **"Unidades faltantes"/"Long. total faltante (m)" en Producción, "Unidades por despachar"/
  "Long. total por despachar (m)" en Despacho, con totales reales en el pie** (2026-10-22, a
  pedido del usuario: "metamos una columna adicional de pendiente de producción y de despacho,
  esa en metros lineales... en los totales de la parte inferior, incluyamos también los de las
  columnas de unidades fabricadas, pendiente de producción (en unidades) y pendientes de
  producción (en metros)... cambiemos los nombres de estas dos últimas, por unidades faltantes,
  y metros/long total faltante") — antes "Pend. Producción"/"Pend. Despacho" solo mostraban
  unidades: una fila con pocas piezas largas pendientes y otra con muchas piezas cortas podían
  mostrar el mismo número de unidades y representar cantidades de concreto muy distintas.
  - Columna nueva `<th>Long. total faltante (m)</th>`/`<th>Long. total por despachar (m)</th>`
    justo al lado de la de unidades, = unidades faltantes × Dimensión de esa fila (todas las
    piezas de una fila comparten la misma medida, mismo criterio que "Long. total (m)"). Celdas
    `fp-pendprodm-${i}`/`fp-penddespm-${i}` (mismo patrón de ids que las columnas de unidades,
    actualizadas tanto en `_filaProduccionHTML()` como quirúrgicamente en
    `_actualizarFilaProduccion(i)`, aunque en la práctica esta última solo corre con `<input>`
    reales — modo Lista — donde estas columnas ni se muestran; queda ahí por consistencia/
    por si algún día se dispara desde otro lugar).
  - Renombre de las columnas de unidades: "Pend. Producción" → "Unidades faltantes", "Pend.
    Despacho" → "Unidades por despachar" — el nombre de Despacho es análogo por decisión
    explícita del usuario (solo mencionó Producción en el pedido, pero confirmó que aplica
    igual a Despachos para que ambas vistas queden consistentes). La etiqueta del FILTRO
    Sí/No ("Pendiente de producción"/"Pendiente de despacho", `TIPOS_FILTRO_PROGRAMAR`) NO
    cambia — ahí la pregunta sigue siendo "¿tiene pendiente?", un concepto distinto al nombre
    de la columna que se ve en la tabla.
  - **El pie de TOTALES ya no deja esas columnas en blanco** — antes quedaban dentro de un
    `colspan` vacío (nunca se sumaban); ahora `_pieTotalesHTML()` suma "Unidades
    fabricadas"/"Disponible despacho" (`totalColFabricada`), "Unidades faltantes"/"Unidades
    por despachar" (`totalFaltanteUnidades`) y la nueva columna de metros
    (`totalFaltanteMetros`) en celdas reales, respetando el mismo filtro/badge "FILTRADO
    (N/M)" que ya tenían Cantidad/Long. total/m²/Peso. Modo Lista sigue sin estas columnas
    (no aplica, igual que antes).
  - `exportarFilasLosaExcel()` actualizado para exportar exactamente las mismas 3 columnas
    con los mismos nombres nuevos, con su propia fila de TOTALES — mismo criterio ya
    establecido de que el Excel reproduce fielmente lo que se ve en pantalla en el modo activo.
  - Verificado con un arnés real — 20 aserciones: encabezados renombrados correctos en
    Producción y Despacho (y que el nombre viejo ya no aparece); valores de metros faltantes
    por fila correctos contra un caso con fabricado parcial real (fila con 10 de cantidad, 6
    fabricadas, dimensión 2.0 m → 4 unidades / 8.00 m faltantes); totales del pie exactos en
    ambos modos; modo Lista sin ninguna columna de seguimiento (regresión); encabezado y fila
    de TOTALES del Excel exportado con los mismos nombres y números (XLSX.writeFile
    interceptado en la prueba para no disparar una descarga real).
- **Encabezado fijo al bajar, en las TRES vistas** (clase `.tabla-items.fija-al-bajar`,
  `css/estilos.css`, 2026-10-17, a pedido del usuario: "bloquea las primeras filas... pues al
  bajar se pierden los títulos y no sabe uno qué está viendo") — `renderFilasProduccion()`
  pone siempre `tabla-filas-produccion` como `tabla-items fija-al-bajar`, que agrega
  `position:sticky` manteniendo el mismo fondo azul de siempre — se usa una clase ADITIVA nueva
  en vez de cambiar directamente a `.tabla-cots`, porque esa trae su propio estilo de
  encabezado (fondo blanco, texto gris) que no se pidió cambiar. Mismo `top:94px` que
  `.tabla-cots` (una sola `.nav` de 44px bajo el `.nav-top` de 50px, sea la fija del módulo o la
  dinámica de Proyectos). **Al principio (2026-10-17) se dejó afuera de Lista a propósito**, por
  el mismo motivo documentado junto a `.tabla-items` en `css/estilos.css` (el bug real de una
  fila nueva tapada detrás del encabezado pegado, visto una vez en el formulario de Costeo de
  Producto); se volvió a pedir expresamente el 2026-10-18 ("no está bloqueando la fila de
  títulos en la ventana de listas de producción, bloquéala también") y, probado con una tabla
  corta (2 filas) + el bloque de Bovedilla justo debajo (el caso real más parecido al que causó
  el bug original: otra sección después de una tabla corta), no se reprodujo — se verificó con
  `getBoundingClientRect()` en varias posiciones de scroll que el `<thead>` nunca se solapa con
  el bloque de Bovedilla. Acá la tabla SÍ es el contenido que se scrollea (igual que
  `.tabla-cots`, con muchas filas en los casos reales: Boreal tuvo 247), así que el encabezado
  se suelta en cuanto se pasa de largo la tabla completa.
  - **Bug real encontrado al probarlo (2026-10-18, reportado por el usuario: "no se están
    bloqueando las filas de los títulos... incluso en el de producción, está quedando montado")**
    — la clase estaba bien puesta, pero la `<div class="card">` que envuelve la tabla
    (`cotizaciones.html`) traía `style="padding:0;overflow-x:auto"` para permitir scroll
    horizontal (la tabla es ancha: `min-width:980px`). Cualquier ancestro con `overflow`
    distinto de `visible` se vuelve el límite real del `position:sticky` — y por una regla real
    de CSS, `overflow-x:auto` con `overflow-y` sin especificar NO deja a `overflow-y` en
    `visible`: el navegador la sube a `auto` también (no se puede evitar declarando
    `overflow-y:visible` a mano, la regla igual aplica). Como esa tarjeta nunca scrollea por sí
    sola (solo scrollea la página), el encabezado terminaba sin pegarse a ningún lado — mismo
    diagnóstico que ya está documentado junto a `.tabla-cots` en `css/estilos.css` para el resto
    de listados de la app ("Las tablas que viven en una tarjeta... dejaron de tener ese
    overflow:hidden... porque rompe position:sticky"), pero esta tarjeta en particular se había
    quedado afuera de ese ajuste porque es nueva (Losas de Proyecto) y necesitaba scroll
    horizontal, algo que ninguna otra `.tabla-cots`/`.tabla-items` de la app necesitó antes.
    **Arreglo**: se quitó el `overflow-x:auto` de la tarjeta (ahora es `style="padding:0"`, igual
    que el resto); si la tabla no cabe en pantallas angostas, ahora desborda hacia la página
    completa (mismo comportamiento que ya toleran los demás listados anchos de la app) en vez de
    atraparse en un scroll propio que rompía el sticky.
- **"⬇️ Exportar Excel"** (`exportarFilasLosaExcel()`, botón siempre visible junto a los demás
  botones de arriba de la tabla, en las TRES vistas — 2026-10-18, a pedido del usuario: surgió de
  una diferencia real que reportó entre su suma manual y el total de metros lineales de ProSuite
  para la Losa "PISO 6" de Torres de la Francia (1376.05 vs 1425.16) — "la tabla tiene muchas
  filas y no caben en la foto", así que en vez de mandar una captura se exporta la tabla completa
  para auditarla fila por fila) — mismo patrón ya establecido en
  `exportarEstadisticasProduccionExcel()` (`js/estadisticas-produccion.js`): `aoa_to_sheet` →
  `book_new` → `book_append_sheet` → `writeFile` (SheetJS, ya cargado en la app). Exporta
  EXACTAMENTE las mismas columnas que se ven en pantalla en el modo activo en ese momento (mismos
  cálculos por fila que `_filaProduccionHTML()`, sin redondear antes de sumar), más una fila de
  TOTALES al final con la misma fórmula de `_pieTotalesHTML()` — para que una diferencia entre lo
  que alguien suma a mano y lo que muestra la pantalla quede auditable en el mismo archivo.
  Archivo `Losa_<nombre>_<vista>_<fecha>.xlsx`.
- **Pie de "Avance de producción" ponderado por longitud** (`_pieAvanceProduccionHTML()`, fila
  nueva al final de la tabla, solo en modo producción): el avance NO es "filas completas / filas
  totales" ni "piezas hechas / piezas totales" — cada fila pesa según sus metros reales
  (`dimensión × cantidad`), igual que ya usa el imprimible para el total de metros lineales. Una
  fila con pocas piezas muy largas cuenta tanto como le corresponde en metros, no menos que una
  fila con muchas piezas cortas. `% avance = Σ(dimensión×fabricadas) / Σ(dimensión×cantidad)`,
  `% faltante = 100 − % avance`.
- **"📊 Producción diaria"** (`abrirMatrizProduccionDiaria()`) — matriz fila × fecha, mismo
  formato que los Excel reales del usuario (una columna por día de producción). Las fechas
  salen de `fila.produccion[].fecha` de toda la Losa, sin pasar por `produccionesProgramadas`
  (así también refleja cualquier producción antigua que ya existiera antes de este flujo).
  - **Siempre lista TODAS las filas de la Losa** (2026-10-15, a pedido del usuario: "la idea es
    que aparezcan todas las filas de la losa") — antes, si no había ninguna producción cargada
    todavía (`fechas.length === 0`), se mostraba un mensaje y NINGUNA fila; ahora las filas
    siempre aparecen (con "Total fabricado" en 0 y sin columnas de fecha si aún no hay nada
    registrado). Solo se muestra un mensaje si la Losa en sí no tiene filas todavía.
  - **Columnas fijas (`position:sticky;left:...`) a la izquierda — Cuadro, Ancho, Hilos, Largo,
    Cant. a fabricar y Total fabricado** (2026-10-15, a pedido del usuario: "si la losa es muy
    grande, [las columnas de fecha] van a ser muchas... permitamos que se vean todas los
    registros de fabricación, bloqueando [esas columnas]... y permitiendo desplazar con la
    barra hacia la derecha") — mismo mecanismo que ya fija `.tabla-cots th` arriba al bajar
    (`top:0`, ya heredado de la clase), aplicado ahora también al eje horizontal con un `left`
    numérico por columna (no sirve con anchos automáticos — thead/tbody/tfoot usan exactamente
    el mismo ancho por columna para que las celdas congeladas queden alineadas). Ancho (cm)
    solo aparece en prelosa/placa alveolar (vigueta no tiene un "ancho" propio — tiene
    `tipoVigueta`/hilos en su lugar), así que el `left` de las columnas siguientes se recalcula
    según si esa columna existe o no. El pie "Total día" muestra el total general de Cant. a
    fabricar y de Total fabricado en sus columnas fijas, más el total de cada fecha a la
    derecha. **Caveat ya documentado para `position:sticky` en este repo**
    (`docs/01-arquitectura-tecnica.md`): su recálculo visual no es verificable de forma
    confiable con el arnés de Chrome headless (`--dump-dom`) — se probaron los valores de
    `left`/`position` en el DOM, no el resultado visual en pantalla.
  - **Columna "Hilos" agregada (2026-10-19, a pedido del usuario: "incluyamos una columna con
    el número de hilos"; y recordó explícitamente que debía seguir fija: "para esta ventana...
    debemos bloquear las columnas hasta TOTAL FABRICADO")** — prelosa/placa alveolar trae una
    sola columna "Hilos" (`f.hilos`, justo después de "Ancho (cm)"); vigueta trae "Hilos
    Abajo"/"Hilos Arriba" por separado (`f.hilosAbajo`/`f.hilosArriba`, justo después de
    "Cuadro", donde iría "Ancho" si lo tuviera) — mismo criterio que ya usan los modales de
    Programar producción/despacho, nunca un "hilos" genérico para vigueta. Sigue siendo parte
    del bloque congelado: se agregó a la misma cascada de `left` acumulado (`AW.hilos`/
    `AW.hilosAbajo`/`AW.hilosArriba`), así que el resto de columnas fijas (Largo, Cant. a
    fabricar, Total fabricado) corrieron su `left` en consecuencia. La celda de Hilos del pie
    "Total día" queda vacía a propósito (sumar números de hilos no significa nada).
- **Selección de filas por checkbox, eliminada** (2026-10-15, a pedido del usuario: "quitemos
  mejor el seleccionable de la primera columna") — existía solo para elegir qué imprimir con el
  ahora ya eliminado `imprimirListaProduccion()` (ver bullet "🖨️ Imprimir lista de producción —
  QUITADO" más arriba).

### Control de Despacho — mismo flujo que Producción (2026-10-16, a pedido del usuario:
### "incluyamos la misma lógica que tenemos en producción, con los tres botones superiores de
### programar despacho, cargar despacho e historial de despachos")

Réplica casi exacta del flujo Programar → Cargar de Producción, con dos diferencias reales:
Despacho necesita el número de **remisión** del camión (Producción no tiene un equivalente), y
el libro real sigue siendo `despachos[]` **a nivel de Losa** (una remisión cubre varias filas a
la vez) en vez de `fila.produccion[]` **por fila** — esa asimetría ya existía desde antes y se
conservó a propósito (mismo espíritu que `viaje.entregas[].productos[]` en Logística).

- **"+ Programar despacho"** (`abrirModalProgramarDespacho()`/`guardarProgramacionDespacho()`)
  — idéntico a "+ Programar producción" en estructura: casilla por fila que autocompleta
  (`_marcarFilaProgramarDespacho()`/`_marcarTodasFilasProgramarDespacho()`), filtros por tipo
  combinables (`_agregarFiltroProgramar('mpd')`/`_aplicarFiltrosProgramar('mpd')` — mismas
  funciones compartidas que usa Programar producción, ver bullet correspondiente más arriba).
  Crea una entrada en `despachosProgramados[]` con todas sus líneas en `cantidadReal: null`.
  - **Filtrado por DISPONIBLE, no por pendiente** (2026-10-19, a pedido del usuario: "incluir
    una columna... de disponible para despacho, que será arrastrada de la ventana de
    producción. Condicionar la programación de despachos solo para elementos que estén
    disponibles para despacho") — antes ofrecía programar hasta el pendiente TOTAL de despacho
    (`cantidad − despachado`), sin importar si ya se había fabricado o no. Ahora
    (`_disponibleDespachoFila()` = `_fabricadoFila()` [Σ `fila.produccion[]`] − despachado) solo
    se ofrecen, y solo se puede programar hasta, las piezas que YA existen físicamente en
    planta — una fila con pendiente de despacho pero nada fabricado todavía ni siquiera
    aparece en el modal. Columna nueva **"Disponible despacho"** en la tabla de filas de la
    pantalla (modo despacho, junto a "Pend. Despacho", que sigue existiendo — una es "cuánto
    debo despachar en total" y la otra "cuánto puedo despachar hoy"). Tope duro al guardar:
    `guardarProgramacionDespacho()` recalcula `_disponibleDespachoFila()` por línea contra el
    estado real (no contra el `max` del `<input>`, que solo es una sugerencia visual) y rechaza
    si alguna línea lo supera.
  - **Vehículo y peso máximo** (2026-10-19, a pedido del usuario: "condicionemos también el
    peso del despacho a la capacidad que tenemos de los vehículos sencillos como lo tenemos
    codificado actualmente en la ventana de logística. podríamos poner un desplegable para
    escoger el tipo de vehículo y en función de este, programar el peso máximo") — desplegable
    `#mpd-vehiculo` (`_poblarSelectVehiculoDespacho()`) poblado directamente desde
    `CAPACIDAD_VEHICULO` (`js/logistica.js`, toneladas) — sin duplicar el catálogo de
    vehículos: si la flota cambia en Logística, acá se actualiza solo. Funciona porque
    `logistica.js` carga antes que `losas-proyecto.js` (incluso siendo ambas una `const` de
    nivel superior — mismo mecanismo que ya usa `sb` de `config.js` en toda la app). Resumen de
    peso en vivo (`_actualizarResumenPesoDespacho()`, Σ `_pesoFila()` de lo programado) junto al
    desplegable, con ⚠️ si supera la capacidad. **Elegir vehículo es obligatorio** para guardar
    — sin eso no hay peso máximo contra qué comparar. El vehículo elegido queda guardado en la
    programación (`despachosProgramados[].vehiculo`) y se muestra también en el imprimible
    (`imprimirProgramacionDespacho()`, tercera columna del recuadro de info junto a
    Sistema/Piezas a programar, con el peso total en toneladas en la etiqueta).
    - **El exceso de peso es informativo, ya NO bloquea el guardado (corregido 2026-10-20, a
      pedido del usuario: "mostremos el aviso de que supera el peso máximo a modo informativo
      pero sin restringir el despacho")** — la primera versión (2026-10-19) hacía que
      `guardarProgramacionDespacho()` recalculara el peso total contra `lineas` (lo que de
      verdad se iba a guardar) y rechazara el guardado por completo si pasaba de la capacidad ×
      1000 (kg). Se quitó ese `return` — en la práctica a veces sí hace falta sobrecargar un
      vehículo a propósito (ej. un tercerizado más grande del que figura en el catálogo, o una
      excepción puntual aprobada aparte), y el aviso no debía impedir guardar la programación.
      El aviso en sí NO desapareció: `_actualizarResumenPesoDespacho()` sigue mostrando el peso
      en rojo con "⚠️ supera la capacidad" en vivo, mientras se arma la programación, antes
      incluso de intentar guardar — eso ya cumplía el rol de "modo informativo" que pedía el
      usuario, solo hacía falta dejar de usarlo también como bloqueo. El cálculo de peso/
      capacidad que solo servía para ese bloqueo (`totalKg`/`l` dentro de
      `guardarProgramacionDespacho()`) se quitó entero por quedar sin ningún uso, no solo el
      `return`. Las demás validaciones de esa función (fecha, vehículo elegido, cantidad
      programada contra lo disponible real de cada fila) no cambiaron — siguen bloqueando igual
      que siempre, solo el tope de capacidad del vehículo pasó a ser informativo.
      - Verificado con un arnés real — 13 aserciones: programar un despacho que supera la
        capacidad del vehículo más chico del catálogo (18 ton contra 11 ton) sigue mostrando el
        aviso en rojo en vivo, y SÍ se guarda completo, con la cantidad programada intacta y sin
        la alerta de bloqueo de antes; y cuatro regresiones — sin vehículo elegido sigue
        bloqueando, programar más de lo disponible sigue bloqueando, y un despacho normal
        (dentro de capacidad) se sigue guardando exactamente igual que siempre — sin errores de
        consola.
  - **"🖨️ Imprimir" dentro del propio modal** (`imprimirProgramacionDespacho()`/
    `descargarPDFProgramacionDespacho()`, 2026-10-17, a pedido del usuario: "incluyamos el
    botón de imprimir, para poder pasar el impreso de lo que se debe organizar y cargar en el
    viaje") — mismo patrón EXACTO que `imprimirProgramacionProduccion()` (membrete, resumen por
    medidas al pie), con dos diferencias: título/firmas propios de despacho ("Programado por" /
    "Cargado por", en vez de "Recibido en planta") y **sin remisión** — esa se captura recién
    en "+ Cargar despacho"; acá todavía es solo un plan, el camión ni ha llegado. Archivo
    `Programacion_Despacho_<Losa>_<fecha programada>.pdf`.
- **"+ Cargar despacho"** (`abrirModalCargarDespacho()`/`_renderLineasCargarDespacho()`/
  `guardarCargaDespacho()`) — el selector lista TODAS las programaciones (editable incluso si ya
  están completas, igual que Producción), más dos campos que Producción no tiene: **N° Remisión**
  (obligatorio) y **Fecha** (de cuándo salió realmente el camión, puede diferir de la fecha
  programada). Al guardar: fija `cantidadReal` en cada línea tocada (o la corrige si ya estaba
  cargada, sin duplicar — mismo mecanismo que Producción), guarda la remisión en
  `p.remision`, y **reconstruye por completo** la entrada de esa programación en el libro real
  `despachos[]` (`_despachosLosaActual.find(d => d.despachoProgramadoId === p.id)`, find-or-create)
  a partir de TODAS las líneas ya cargadas de ese plan en ese momento — nunca parcial ni
  duplicado. `_pendienteDespachoFila()` sigue funcionando exactamente igual que siempre, sin
  tocar su fórmula ni su firma.
- **"📊 Despacho diario"** (`abrirMatrizDespachoDiaria()`, 2026-10-19, a pedido del usuario: "este
  botón nos hace falta, pues es en este donde puedo revisar lo que se ha despachado al
  detalle... desarrollemoslo con la misma filosofia del boton que tenemos en producción") —
  misma filosofía y misma pantalla EXACTA que "📊 Producción diaria" (matriz fila × fecha,
  columnas fijas `position:sticky` a la izquierda — Cuadro/Ancho/Hilos (o Vigueta/Hilos Abajo/
  Hilos Arriba)/Largo/Cantidad/Total despachado —, una columna por fecha desplazable con la
  barra a la derecha, siempre lista TODAS las filas de la Losa aunque no tengan despacho
  todavía). **Única diferencia real de fondo**: la producción vive EN CADA FILA
  (`fila.produccion[]`), pero el despacho vive a nivel de LOSA (`_despachosLosaActual[]` — cada
  evento trae una `fecha` y una lista de `lineas[]` que referencian varias filas a la vez, como
  una remisión real cubre varias piezas), así que `abrirMatrizDespachoDiaria()` arma primero un
  mapa `filaId → fecha → cantidad` recorriendo los despachos UNA sola vez (en vez de filtrar
  `fila.produccion` directo por fila, como hace Producción diaria) — mismo resultado visual,
  fuente de datos distinta por necesidad del modelo. Modal nuevo `#modal-despacho-diario`
  (`dd-thead`/`dd-tbody`/`dd-tfoot`), botón nuevo "📊 Despacho diario" junto a "+ Cargar
  despacho", visible solo en modo despacho. Verificado con un arnés real — 28 aserciones: ambos
  sistemas (prelosa/vigueta), varias líneas de un mismo despacho repartidas entre distintas
  filas, varios despachos en fechas distintas agregando correctamente por fila y por fecha, el
  pie "Total día" sumando bien tanto el total general como cada columna de fecha, el caso sin
  despachos todavía (lista las filas igual, en 0, sin romperse) y el colspan del estado vacío —
  más una captura real confirmando que se ve idéntica a Producción diaria.
- **"📋 Despachos programados"** (`renderDespachoProgramado()`, 2026-10-21) — misma lógica
  EXACTA que "📋 Producciones programadas" (ver bullet propio más arriba), del lado de
  Despacho: tarjeta entre la tabla de filas y "📦 Despachos registrados", lista las
  `despachosProgramados[]` sin ninguna línea cargada todavía, con las mismas tres acciones
  (`editarProgramacionDespacho()` → `abrirModalProgramarDespacho(despachoProgramadoId)`, ahora
  también acepta id opcional en modo edición — incluye restaurar el **vehículo** elegido
  (`editando.vehiculo`) además de fecha/observaciones/cantidades;
  `imprimirProgramacionDespachoGuardada()` → `_htmlProgramacionDespacho(...)`, mismo HTML
  factorizado que usa `imprimirProgramacionDespacho()` desde el modal;
  `eliminarProgramacionDespacho()`, sin nada que deshacer). Columna propia **"Vehículo"** (acá
  sí vale la pena verlo de un vistazo en la tarjeta, a diferencia de Producción, que no tiene un
  dato equivalente).
- **"📦 Despachos registrados"** (`renderDespachosRegistrados()`/`verDetalleDespachoRegistrado()`)
  — tarjeta SIEMPRE VISIBLE debajo de la tabla de filas, misma lógica EXACTA que "🏗️
  Producciones registradas". Pasó por dos vueltas: primero se preguntó explícitamente si debía
  ser una lista clicable (como Producciones registradas) o una matriz día × fila (como
  Producción diaria) — el usuario eligió "lista clicable como Producciones registradas" — pero
  se implementó por error como un botón+modal ("📜 Historial de despachos"); el usuario corrigió
  (2026-10-17): "eliminaste el segundo cuadro que mostraba el resumen de despachos... inclúyelo
  nuevamente, con la misma lógica que tiene en la ventana de producción, el segundo cuadro de
  Producciones registradas" — es decir, quería la tarjeta SIEMPRE VISIBLE, no un botón que la
  esconde. Se quitó el botón "📜 Historial de despachos" y su modal por completo; la tarjeta
  quedó en el mismo lugar que ocupaba la antigua "📦 Despachos registrados" (debajo de la tabla
  de filas, junto a "🏗️ Producciones registradas"). Lista las `despachosProgramados[]` con AL
  MENOS una línea cargada; "Contenido" cuenta solo lo REALMENTE despachado.
  - **Columna "Acciones"** (2026-10-18) — misma lógica EXACTA que la de "🏗️ Producciones
    registradas" (ver bullet correspondiente más arriba): **"👁️ Detalle"** (renombrado
    2026-10-19, se llamaba "🖨️ Formato" — mismo cambio y mismo motivo que su equivalente de
    Producción: nunca generó un PDF, es un modal de solo lectura) abre `#modal-detalle-despacho`
    (Remisión / Fecha / Observaciones + Cuadro / Programado / Despachado por línea, solo lectura
    — no cambió, solo la etiqueta/ícono del botón y cómo se llega a él) — **columnas Ancho/Hilos
    (o Vigueta/Hilos Abajo/Hilos Arriba) + Largo agregadas 2026-10-19**, mismo cambio y mismo
    criterio que "👁️ Detalle" de Producción (ver esa nota más arriba, el usuario pidió
    aplicarlo también acá: "ten en cuenta los cambios que hemos hecho hoy también en la ventana
    de despachos en proyectos") — `#vdd-thead` dinámico, modal ensanchado de 620px a 720px;
    **"✏️ Editar"**
    (`editarDespachoRegistrado()`) abre "+ Cargar despacho" con esta programación ya elegida;
    **"🗑️ Borrar"** (`eliminarDespachoRegistrado()`) elimina la programación completa Y,
    a diferencia de Producción, también quita la entrada correspondiente del libro real
    `despachos[]` (`despachoProgramadoId === p.id`) — acá sí hay un segundo lugar donde queda la
    carga (`guardarCargaDespacho()` lo crea aparte, por remisión), y si no se borrara también de
    ahí, el peso y los totales de despacho seguirían contando piezas sin ninguna programación
    detrás.
- **El antiguo "📦 Registrar despacho" de un solo paso se eliminó del todo**
  (`abrirModalDespachoLosa()`/`guardarDespachoLosa()`/`renderDespachosLosa()`/
  `#modal-despacho-losa`) — reemplazado enteramente por Programar/Cargar, igual que ya se había
  hecho antes con el registro rápido de Producción. No quedaron dos caminos paralelos para
  registrar un despacho.

### Peso — regresión verificada contra los 2 Excel reales

- Prelosa/Placa Alveolar: `(ancho/100) × dimensión × (espesorCm/100) × densidadKgM3 × cantidad`
  — `ancho` se captura en cm en pantalla (2026-10-14), de ahí el `/100` extra frente a la
  versión original de esta fórmula. Con los valores reales de Boreal (ancho 50 cm, dimensión
  2,24 m, espesor 5 cm, densidad 2400 kg/m³) da **134,4 kg**, el mismo número exacto visto en
  la columna "KG" del Excel real.
- Vigueta: `dimensión × pesoFactorKgM × cantidad` — con los valores reales de SYMA Andes
  (dimensión 2,84 m, factor 21,5 kg/ml de la vigueta H11) da **61,06 kg**, también el número
  exacto visto en el Excel real.

### Carga de las 100-250+ filas por Losa — las 3 formas (a pedido del usuario)

Capturarlas una por una sería impracticable (Boreal tuvo 247 filas en una sola losa):
1. **Fila por fila** (`agregarFilaProduccion()`) — igual al patrón ya usado en Despiece de
   Acero de Costeo de Producto.
2. **Pegar desde Excel** (`onPasteFilasProduccion()`, listener `onpaste` sobre la tabla) —
   parsea el texto del portapapeles (filas por salto de línea, columnas por tab) en el mismo
   orden de columnas que la tabla visible.
3. **Importar archivo Excel/CSV** (`onSeleccionImportarFilas()`) — reusa SheetJS (ya cargado en
   la app) y `_normHdr()` (`js/catalogo.js`, el mismo helper que ya usa el import de Catálogo)
   para mapear columnas por nombre de encabezado, tolerante a mayúsculas/tildes — funciona
   directo con los Excel reales de la empresa (mismos encabezados vistos en Boreal/SYMA:
   CUADRO, DIMENSIONES, CANTIDAD...). Busca la fila de encabezados aunque no sea la primera
   (los Excel reales traen un título arriba).

`guardarListaProduccion()` solo descarta filas 100% vacías (mismo criterio que
`guardarDespieceAcero()`), nunca las parcialmente llenas.

- **Decimales con coma al pegar/importar** (`_parseFloatEs()`, 2026-10-20, reportado por el
  usuario: "cuando intento pegar un cuadro de excel... los decimales vienen con comas y al
  pegarlo solo queda el entero sin los decimales") — Excel en configuración regional en español
  copia los decimales con coma ("3,5"), y `parseFloat()` de JS se detiene ahí (`parseFloat("3,5")`
  da `3`, no `3.5`) — perdía el decimal en silencio, sin ningún error. `_parseFloatEs(valor)`
  reemplaza la coma por un punto antes de parsear (ningún campo de esta pantalla — dimensión,
  ancho, cantidad, hilos — necesita nunca un separador de miles, así que no hay ambigüedad).
  Reemplaza todos los `parseFloat()` numéricos tanto en **Pegar** (`onPasteFilasProduccion()`)
  como en **Importar Excel/CSV** (`onSeleccionImportarFilas()`) — el import es menos propenso
  (SheetJS suele entregar los números ya parseados desde celdas numéricas reales), pero una
  celda de texto o un CSV exportado en español puede traer la misma coma. Sigue aceptando el
  punto decimal normal sin cambios.

- **Números cortados en los campos angostos** (2026-10-19, reportado por el usuario con una
  captura real de "PISO 6": "no se ve con claridad los números digitados... aparecen cortados
  en algunos casos" — el campo de Ancho mostraba "50" como "5C") — causa real: las flechitas
  nativas de subir/bajar de `<input type="number">` ocupan ~20px fijos, que en un campo de
  40-50px (la fila tiene muchas columnas, no sobra espacio) son casi la mitad del ancho
  disponible, recortando visualmente el número. **Arreglo** en dos partes: (1)
  `css/estilos.css`, se ocultan esas flechitas para todo `.tabla-items input[type="number"]`
  (`-webkit-appearance:none` en los pseudo-elementos de Chrome/Safari +
  `-moz-appearance:textfield` para Firefox) — nadie las usaba para escribir un ancho o un
  número de hilos, siempre se teclea directo; (2) se amplió el `width` en píxeles de los campos
  más angostos en `_filaProduccionHTML()` (Cuadro 40→48, Ancho/Vigueta 44→54, Hilos
  Abajo/Arriba/Hilos 38→44, Dimensión 50→58, Cantidad 42→50, los dos cuadritos de Ejes
  numéricos/alfabéticos 24→28 cada uno). Verificado con una captura de pantalla real del
  arnés de pruebas (no solo revisión de código) — el `document.styleSheets`/`cssRules` del
  arnés no deja inspeccionar la hoja de estilos cargada por `file://` (CORS), así que la
  verificación de esta regla específica fue visual, no por aserción de DOM.

- **Candado de medidas ya fabricadas** (2026-10-20, a pedido del usuario: "me preocupa que se
  modifique la lista y se cambie algo que ya está fabricado o despachado... el ancho, largo,
  cantidad y número de hilos... deberíamos congelar también la fila en la lista de producción,
  para indicarle a quien vaya a modificar que dicho material ya se fabricó") — antes de esto, el
  Peso/m²/Long. total de una fila se recalculaban siempre en vivo desde `ancho`/`dimension`/
  `cantidad` de la fila (`_pesoFila()`, etc.), así que corregir la medida de una fila que YA
  tenía piezas fabricadas o despachadas corría ese número "por arte de magia" sin que las piezas
  físicas cambiaran — ni se notaba en pantalla que había pasado.
  - **Qué se bloquea** (`_filaProduccionHTML()`, modo Lista): en cuanto una fila tiene AL MENOS
    una unidad fabricada (`_fabricadoFila(f) > 0` — la misma función que ya usa "Disponible
    despacho"), su **ancho, dimensión (largo) e hilos** (o **tipo de vigueta, Hilos Abajo,
    Hilos Arriba, dimensión** en sistema vigueta) pasan a verse como `<input disabled>` con un
    `title` explicativo ("🔒 Ya tiene unidades fabricadas... agrega una fila nueva") — ya no hay
    forma de "corregirlos" editando, porque lo físico ya existe con esa medida. El botón ✕ de
    borrar fila también se reemplaza por un ícono 🔒 (no se puede borrar una fila con historial).
    **La Cantidad es la única "importante" que sigue editable** (decisión explícita del usuario,
    tras preguntarle: "la cantidad... la editemos hasta el piso de lo ya fabricado" — es normal
    que cambie el total planeado sin que eso tenga que ver con lo ya hecho), con un piso = lo ya
    fabricado (`_validarCantidadMinima(i)`, valida en caliente al salir del campo —
    `onchange`, mismo patrón que `_validarAnchoPrelosa()`). Cuadro/Ejes/Observaciones NO se
    bloquean (no afectan ningún cálculo, son administrativos).
  - **Por qué no hace falta "congelar" nada en los registros de producción/despacho aparte**:
    una vez el ancho/dimensión/hilos no pueden cambiar más (candado activo), el valor que lee
    `_pesoFila()` en vivo desde la fila YA ES, de hecho, el valor congelado — no puede haber
    drift porque la edición está bloqueada desde el primer momento en que existe producción. Más
    simple y con menos superficie de cambio que agregar una copia aparte por cada línea de
    `fila.produccion[]`/`despachos[].lineas[]` (alternativa que se consideró y se descartó por
    innecesaria, justo por este motivo).
  - **Tope real al guardar, no solo visual** (`guardarListaProduccion()`) — cubre Pegar/Importar
    y cualquier mutación directa de `_filasLosaActual` que no pase por los `<input>` bloqueados
    de la UI (igual que ya hacía la estandarización de ancho de prelosa, mismo patrón). Compara
    cada fila contra la ÚLTIMA versión persistida de la Losa (`l.filas`, no lo que haya en
    memoria en ese momento) para detectar si un campo bloqueado de verdad cambió en la sesión de
    edición; si una fila con historial desaparece de la lista (por ejemplo, al pegar un bloque
    que reemplaza filas existentes), también se rechaza el guardado completo — perdería el
    historial de producción/despacho que vive adentro de ella.
- **Fila de "← Volver / nombre / Exportar Excel / Programar.../Cargar..." fija al bajar**
  (`#losa-acciones-row`, 2026-10-21, a pedido del usuario: "fijemos también la fila del medio
  donde están los botones de Exportar excel, en ambas ventanas de producción y despachos") —
  mismo criterio que el encabezado de la tabla (`renderLosaDetalle()` le cambia el `className`
  a `acciones-row fija-al-bajar` en Producción/Despacho, `acciones-row` a secas en Lista). Como
  esta fila se cuela ENTRE la pila fija de siempre (`.nav-top` 50px + `.nav` 44px = 94px) y la
  tabla, el encabezado de la tabla tiene que correrse hacia abajo exactamente lo que esta fila
  ocupa al pegarse: se midió una sola vez (28px de alto + 16px de `margin-bottom` = 44px) y se
  fijó ese número (`top:138px`) en una regla aparte por ID
  (`#tabla-filas-produccion.fija-al-bajar th`, más específica que la regla genérica de
  `.tabla-items.fija-al-bajar th`, así que la pisa sin tocar ninguna otra tabla de la app). Si el
  contenido de esta fila cambia de tamaño en el futuro (otra línea de botones, fuente más
  grande), hay que volver a medir y actualizar ese número.
- **Tabla de filas colapsable, solo Producción/Despacho** (`_filasColapsadas`,
  `_toggleFilasProduccion()`, 2026-10-21, a pedido del usuario: "las listas de producción
  pueden ser muy largas, y para llegar abajo se demora uno con el scroll... dejemos la opción de
  poder pincharla para que se abra cuando se necesite revisar") — arranca COLAPSADA (una barra
  clicable "▶ Ver tabla de producción/despacho (N filas)" en vez de la tabla completa), así que
  las tarjetas "Producciones programadas"/"registradas" (o sus equivalentes de despacho) quedan
  visibles casi de inmediato, sin tener que pasar por cientos de filas de scroll para llegar a
  ellas. Clic en la barra la abre/cierra (`▼ Ocultar tabla...`). En Lista NO aplica — ahí la
  tabla es el formulario principal de la pantalla, siempre se ve completa, la barra ni se
  muestra. El estado por defecto (colapsada) se fija UNA SOLA VEZ en `abrirLosaDetalle()` (al
  entrar a la Losa o cambiar de modo) — **a propósito NO se reinicia dentro de
  `renderFilasProduccion()`**, que se repite constantemente durante la sesión (cada guardado,
  cada carga): si se reiniciara ahí, cualquier acción sin relación volvería a cerrar la tabla
  aunque el usuario la hubiera abierto a propósito un momento antes.
  - **Colapsar esconde solo las filas individuales, no el resumen** (corregido 2026-10-16, a
    pedido del usuario: "mostremosla... para ver el resumen sin tener que abrir el cuadro" —
    la primera versión escondía la tabla ENTERA con `tablaWrap.style.display='none'`, lo que de
    paso tapaba la fila de TOTALES y el avance ponderado justo cuando más se necesita una
    mirada rápida). Ahora `#losa-filas-tabla-wrap` siempre queda visible; lo único que se
    esconde con `_filasColapsadas` es el `<tbody>` (`#fp-filas-body`, renombrado 2026-10-20 — ver
    "Filtros en el cuadro principal" más abajo) — el `<thead>` y
    el `<tfoot>` (`_pieTotalesHTML()` + `_pieAvanceProduccionHTML()`) se siguen armando y
    mostrando igual que siempre. Resultado: colapsada, la tarjeta queda reducida a encabezado +
    fila "📐 TOTALES" + "📊 Avance de producción", sin una sola fila individual — exactamente lo
    que se ve siempre en el pie de la tabla expandida, solo que ahora también disponible sin
    desplegarla. El caso sin filas (estado vacío, "No hay filas todavía...") y el modo Lista
    ignoran `_filasColapsadas` por completo — ahí el `<tbody>` siempre se ve.

### Navegación — pantalla nueva, no un patrón ya existente

No existe en la app ningún patrón de "pantalla completa con alcance a un registro padre"
(confirmado explorando el código antes de construir esto) — se armó uno a mano: variables de
estado (`_PROYECTO_ACTIVO_ID`/`_LOSA_ACTIVA_ID`/`_MODO_FLUJO_LOSA`) + activar/desactivar
`.pantalla` directamente, sin pasar por `ir()`/subnav (esas funciones no soportan pantallas
parametrizadas por id). Se entra desde la tarjeta de un proyecto en `pantalla-proyectos` → las
Carpetas del proyecto → según la carpeta elegida, Losas en modo lista o en modo producción (ver
sección "Carpetas de un proyecto..." más arriba).

**Realtime**: `pantalla-proyecto-losas` sí se refresca automáticamente
(`rerenderPantallaActiva()`); `pantalla-losa-detalle` **a propósito no** — esa pantalla trabaja
sobre arreglos de edición en memoria (`_filasLosaActual`/`_despachosLosaActual`/
`_bovedillaLosaActual`/`_programacionesLosaActual`) y recargarlos automáticamente en medio de
una edición en curso borraría
cambios sin guardar — mismo criterio ya aceptado en Ajustes de Mezcla (valores "congelados"
mientras se edita).

### Sub-navegación dinámica de Proyectos (2026-10-16, a pedido del usuario)

El usuario pidió primero "en la segunda fila los botones para entrar a las subventanas de
proyectos" — se interpretó mal al principio (se probó poner esos botones EN CADA TARJETA de la
grilla de proyectos, ver nota en "Listado" más arriba, y se revirtió del todo). Lo que en
realidad pedía era una fila de sub-navegación igual a la que ya tienen los demás módulos
(Cotizaciones y Ventas: "+ Nueva Cotización" / "Pipeline" / "Histórico" / "Clientes" /
"Estadísticas", debajo de la barra superior) — pero como Proyectos tiene un nivel adicional
(primero se elige UN proyecto, después sus secciones), el primer botón de esa fila no abre una
pantalla fija: muestra el **nombre del proyecto activo** y sirve para **salir** de él ("al
costado izquierdo de la fila podemos nombrar el proyecto... si quiero salir del proyecto, pincho
el botón del nombre del proyecto y de ahí me manda a la ventana donde me muestra los iconos de
todos los proyectos"). La pantalla de Carpetas (el "inicio" de cada proyecto, con sus tarjetas-
ícono) **no se eliminó** — el usuario fue explícito: "sin eliminar la ventana de inicio de cada
proyecto". La sub-nav es un atajo ADICIONAL para moverse entre secciones sin tener que volver a
Carpetas primero, no un reemplazo.

- **`#subnav-proyecto-activo`** (`cotizaciones.html`, junto a las otras 5 filas `<nav class="nav"
  id="subnav-*">` que arma `js/navegacion.js`) — mismas clases `.nav`/`.nav-btn` que las demás
  (mismo `box-shadow`/sticky/`top:50px`/altura 44px, `css/estilos.css`), para que se vea
  idéntica. A diferencia de esas 5, que son listas de botones 100% fijas en el HTML (confirmado
  explorando el código: no existe en toda la app ningún otro precedente de una fila de
  sub-navegación cuyo contenido dependa del estado — esto es la primera), el HTML de esta trae
  los botones de sección fijos (sus etiquetas no cambian; son 6 desde que se agregó "📊 Resumen
  general", ver más abajo), más el primer botón (`#subnav-proyecto-nombre-btn`) vacío, que
  `_sincronizarSubnavProyecto()` llena con el nombre del proyecto activo.
- **`_sincronizarSubnavProyecto(seccion)`** (`js/losas-proyecto.js`) — la única función que
  decide todo sobre esta fila: si `_PROYECTO_ACTIVO_ID` no apunta a un proyecto real, la
  esconde; si sí, la muestra, pone `🏛️ <nombre>` en el primer botón, y resalta (`.activo`) el
  botón cuya `data-seccion-proyecto` sea igual al parámetro `seccion` (`null` = ninguno
  resaltado, para cuando se está viendo la propia pantalla de Carpetas). Se llama al final de
  **todas** las funciones de navegación dentro de Proyectos: `abrirCarpetasProyecto()` (`null`),
  `abrirResumenProyecto()` (`'resumen'`), `abrirDocumentosProyecto(tipo)` (`tipo`),
  `abrirLosasDeProyecto(modo)`/`abrirLosaDetalle(id)`/`volverALosasProyecto()`
  (`modo`/`_MODO_FLUJO_LOSA`), `volverACarpetasProyecto()` (`null`), `volverAProyectos()` (`null`,
  la esconde porque ya no hay `_PROYECTO_ACTIVO_ID`).
- **Botón del nombre del proyecto = "salir"**: `onclick="volverAProyectos()"` directo — mismo
  destino que ya usaba el único botón "← Volver a Proyectos" que existía en Carpetas, ahora
  también alcanzable desde cualquier sección sin tener que pasar primero por Carpetas.
- **Se esconde al cambiar de módulo** — `activarModulo()` (`js/navegacion.js`) esconde
  `#subnav-proyecto-activo` en cualquier rama que no sea `modulo === 'proyectos'` (una línea
  nueva, junto a las 5 que ya prendían/apagaban las otras filas). La rama `proyectos` en sí
  siempre resetea `_PROYECTO_ACTIVO_ID = null` y llama `_sincronizarSubnavProyecto(null)` — así
  entrar por la barra superior aterriza siempre en la grilla con la fila escondida, **incluso
  si se vuelve a hacer clic en "Proyectos" estando ya dentro de uno** (caso borde real:
  sin ese `_sincronizarSubnavProyecto(null)` ahí, la fila se quedaba pegada mostrando el
  proyecto anterior, porque esa rama no pasa por el `if (modulo !== 'proyectos')` que esconde
  las demás).

### Resumen general de un Proyecto (2026-10-16, a pedido del usuario: "hagamos una ventana
### nueva en proyectos de resumen general, donde mostremos en términos absolutos y porcentuales
### y de manera gráfica el tamaño del proyecto, y el avance en producción y despachos
### (considerando todas las losas)")

Nueva pantalla (`#pantalla-proyecto-resumen`, `abrirResumenProyecto()`/`renderResumenProyecto()`,
`js/losas-proyecto.js`) — tarjeta nueva en Carpetas del proyecto y botón nuevo ("📊 Resumen
general") en el sub-nav, el primero después del nombre del proyecto. A diferencia de TODAS las
demás pantallas de Losas, esta no trabaja sobre una sola Losa abierta: agrega **todas las Losas
del proyecto activo a la vez**, leyendo directo de `LOSAS_PROYECTO` (los datos ya persistidos,
no las variables "_actual" de edición de una sola Losa) — por eso el resumen es correcto aunque
el usuario nunca haya entrado al detalle de ninguna Losa en la sesión, y por eso sí se refresca
automáticamente con realtime (`rerenderPantallaActiva()`, `js/datos-realtime.js`), a diferencia
de `pantalla-losa-detalle`.

- **Orden de la tarjeta en Carpetas del proyecto** (corregido 2026-10-16, a pedido del usuario
  tras ver la grilla real con 6 tarjetas: "sube despacho a primera línea y ubica resumen general
  solo en segunda línea") — `.inicio-grid` es `flex-wrap` con tarjetas de 190px, sin columnas
  fijas, así que con 6 tarjetas entran 5 por fila y la 6ta cae sola en una segunda fila. La
  primera versión puso "Resumen general" PRIMERO, lo que empujaba "Despachos" (la última de las
  6) a quedar sola abajo — se movió "Resumen general" al FINAL del arreglo en
  `renderCarpetasProyecto()` para que sea esa la que cae sola, dejando Memorias/Planos/Listas de
  Producción/Producción/Despachos completas en la primera fila. El botón del sub-nav NO se tocó
  — ahí sigue siendo el primero después del nombre del proyecto, es una fila distinta con su
  propio criterio de orden (atajo directo a cada sección, no depende de cuántas tarjetas quepan
  por fila).

- **`_agregadosResumenProyecto(losas)`** — la función central, pura (sin tocar el DOM), que
  recorre TODAS las filas de TODAS las Losas del proyecto una sola vez y devuelve los agregados.
  Mismo criterio de "pendiente/avance = total − Σeventos, recalculado siempre en vivo" ya usado
  en toda la app (Logística, Órdenes de Producción, y cada Losa individual) — nada se cachea ni
  se guarda aparte.
  - **Tamaño del proyecto (términos absolutos)**: número de Losas, piezas planeadas (Σ
    `cantidad`), metros lineales (Σ `dimension × cantidad`), peso total (Σ `_pesoFila(f, l)` —
    reutiliza tal cual el cálculo por fila ya usado en cada Losa individual, que ya sabe
    distinguir prelosa/placa alveolar de vigueta, así que el total agrega correctamente aunque
    el proyecto mezcle sistemas distintos entre sus Losas), convertido a toneladas para que el
    número sea legible en proyectos grandes. **m² solo se muestra si al menos una Losa no es
    vigueta_bovedilla** (`hayM2`) — vigueta no tiene un "ancho" real, mostrar "0 m²" cuando en
    realidad es "no aplica" sería engañoso.
    - **Siempre en una sola fila** (corregido 2026-10-16, a pedido del usuario: "comprime esta
      fila en una sola" — con el `repeat(4, 1fr)` fijo que trae `.stats-grid` en el resto de la
      app, la 5ta tarjeta (m², cuando aplica) se iba sola a una segunda fila). `#resumen-proy-
      tamano` sobrescribe `grid-template-columns` por JS, en línea, con la cantidad REAL de
      tarjetas que se van a mostrar ese render (4 o 5, según `hayM2`) — nunca un número fijo —
      para que encajen exactas en una sola fila sin dejar una columna vacía ni partir a una
      segunda fila. Es una sobrescritura puntual de ESE contenedor nada más (`style.
      gridTemplateColumns` por elemento, no una regla CSS nueva); el resto de `.stats-grid` de
      la app (Logística/Producción, siempre con 4 tarjetas fijas) sigue con el `repeat(4, 1fr)`
      de la hoja de estilos, sin tocar.
  - **Avance de producción/despacho, ponderado por longitud**: mismo criterio exacto que
    `_pieAvanceProduccionHTML()` de cada Losa (una fila con pocas piezas muy largas pesa en el
    avance lo que corresponde a sus metros reales, no menos que una fila con muchas piezas
    cortas), pero sumado sobre TODAS las filas de TODAS las Losas antes de sacar el porcentaje
    — no es un promedio de porcentajes por Losa (eso subestimaría/sobreestimaría según el tamaño
    relativo de cada Losa), es `Σ(dim×fabricadas) / Σ(dim×cantidad)` de una sola vez. El
    despacho usa `_pendienteDespachoFila(f, l.despachos)` — el `despachos[]` de CADA Losa
    (`l.despachos`), no `_despachosLosaActual` (esa variable solo tiene datos de la Losa que
    esté abierta en ese momento en `pantalla-losa-detalle`, que acá no aplica).
  - **Bovedilla**: agregado aparte, por CANTIDAD (no ponderado por longitud, igual que cada Losa
    individual — "como fabricar un bloque de cemento", no tiene filas) — solo suma las Losas
    `vigueta_bovedilla` que ya tengan el bloque `bovedilla` definido. La tarjeta completa se
    esconde si ninguna Losa del proyecto tiene bovedilla todavía.
- **Gráficas (de manera gráfica, a pedido explícito del usuario)**: dos donas de Chart.js
  (`_chartResumenAvance()`, Producción y Despacho), con el % en el centro vía un plugin local a
  cada instancia (`afterDraw`, no registrado globalmente) — más fácil de leer de un vistazo que
  una leyenda para un solo número, a diferencia de `_chartCumplimiento()` en Logística que sí
  necesita leyenda por tener varias categorías. **Bug real encontrado y corregido en la primera
  prueba visual**: las donas salían completamente NEGRAS en vez de con el color del semáforo —
  `_colorSemaforo()` (ya usado en los dashboards de Logística/Producción) devuelve una variable
  CSS (`'var(--naranja)'`), que el motor de CSS del DOM sí resuelve en un `style="color:..."` de
  un `<div>` normal, pero que el contexto 2D de un `<canvas>` (Chart.js) **no resuelve** — un
  `backgroundColor`/`fillStyle` con una variable CSS sin resolver queda en negro por defecto,
  sin ningún error visible en consola, así que solo se detectó mirando la captura de pantalla
  real, no por lectura de código. Se agregó `_colorSemaforoHex()`, los mismos umbrales que
  `_colorSemaforo()` pero devolviendo hex literal (`#2E7D32`/`#E65100`/`#C62828`), usado SOLO
  para lo que dibuja un `<canvas>` (la dona y el texto del centro) — `_colorSemaforo()` se sigue
  usando tal cual para todo lo que es DOM normal (tarjetas KPI, barras de la tabla "Avance por
  Losa"), donde sí resuelve bien.
- **Tabla "Avance por Losa"** (`_barraAvanceLosaHTML()`) — debajo de las donas, una fila por
  Losa con una barra de progreso en línea (no Chart.js, una tabla con hasta 28 Losas reales en
  un proyecto grande se lee mejor en tabla que en un gráfico de barras) para Avance producción y
  Avance despacho por separado, mismo color semáforo que el resto de la pantalla — para que un
  proyecto con varias Losas (SYMA Andes llegó a 28) deje ver de un vistazo cuáles van atrasadas,
  sin tener que entrar una por una.
- **`.stat-card`/`_tarjetaKPI()`/`_colorSemaforo()`** (`js/estadisticas-logistica.js`, cargado
  antes que `js/losas-proyecto.js` en `cotizaciones.html` — mismo mecanismo de scope compartido
  ya documentado para `CAPACIDAD_VEHICULO`) — se reutilizan tal cual, sin duplicar el componente
  de tarjeta KPI que ya usan los dashboards de Logística/Producción.

### Fuera de alcance en esta vuelta (conocido, no es un olvido)

- Motor de cálculo estructural (memorias de cálculo) — descartado explícitamente por el
  usuario, alcance de ingeniería real, no un CRUD.
- Tabla de referencia reutilizable para el factor de peso de vigueta (tipo `VARILLAS_ACERO`) —
  por ahora es un campo simple por Losa.
- Eliminar un Proyecto no borra en cascada sus Losas — una Losa huérfana (con `proyectoId`
  apuntando a un proyecto ya borrado) queda en la tabla pero no es alcanzable desde la
  navegación; no se automatizó la limpieza, es un caso borde poco frecuente.

Verificado con un arnés real — 68 aserciones (incluye las de la sección original de arriba):
crear una Losa de cada sistema (Prelosa y Vigueta y Bovedilla) y confirmar que el modal muestra
solo los campos relevantes a cada una; navegación Proyectos → Losas → Detalle y de vuelta;
columnas de la tabla de filas correctas según el sistema; las 3 formas de cargar filas,
incluyendo un `.xlsx` real armado en memoria con los mismos encabezados que trae el Excel real
de la empresa; el peso calculado exacto contra los 2 casos reales (Boreal y SYMA Andes);
control de producción por fila con su pendiente recalculado; control de despacho multi-fila
por remisión, confirmando que una fila NO incluida en una remisión conserva su pendiente
intacto; Bovedilla (entradas/salidas, rechazo de un despacho sin remisión); adjuntar un PDF
real (firma `%PDF-` válida) y el rechazo de uno sin esa firma; eliminar una Losa con Deshacer —
sin errores de consola.

## Paneles de Cerramiento — 4º sistema (2026-10-29)

A pedido del usuario: "para proyectos, metamos otra opción que serían los paneles de
cerramiento. estos se hacen en los mismos bancos de pretensado, por lo que tendrían las mismas
condiciones. estos se hacen de 4cm de espesor macizo o de 8cm alveolares. una condición
particular, es que algunos vienen con dos largos, el de un lado y el del otro, para conformar
un lado con pendiente y generar cuchillas... los anchos de los paneles son estandar de 25 y 50
cm... los clasificamos como: Panel, Panel cuchilla, Dintel, Dintel cuchilla, Antepecho...
organicemos la estructura tomando como principio lo que ya tenemos de estructura de prelosa,
agregandole los requerimientos que te planteo" — a diferencia de los otros 3 sistemas
(entrepiso, horizontales), los paneles son de fachada/muro, VERTICALES (casas, colegios,
bodegas), y se fabrican en los mismos bancos de pretensado (Centro de Costos, módulo aparte —
solo comparten la condición física de producción, no ningún dato).

Antes de implementarlo se armó un plan completo (3 rondas de preguntas al usuario, cada una
confirmada antes de tocar código):
- Espesor (4cm macizo/8cm alveolar): **un solo valor por registro completo**, igual que
  `espesorCm` ya es hoy para Prelosa/Placa Alveolar — *"para un proyecto, pueden cambiar los
  espesores, pero por unidad constructiva se conservan por lo general los espesores"*.
- Los dos largos (piezas cuchilla): **dos campos por fila** (`largoA`/`largoB`), mismo patrón
  que ya usa Vigueta con Hilos Abajo/Hilos Arriba — con la aclaración: *"debes hacer los
  cálculos de ocupación del banco o la cinta con el más largo"*.
- Tope de bancos: **sí**, replicar el mismo tipo de límite que ya tiene Prelosa, con el mismo
  número — *"mismo numero de la prelosa, por siempre a no ser que lo corrijamos"* — pero en
  constantes independientes, para poder ajustarlo sin afectar a Prelosa.

### Terminología: "Losa" → "Unidad", acotado a los textos visibles

*"no lo llamemos por losa, si no por unidad, pues en este caso no hacemos losas sino casas,
escuelas, bodegas, etc, y se utilizan de manera vertical"* — `_etiquetaRegistroLosa(sistema)`
(`js/losas-proyecto.js`) devuelve `"Unidad"` para `paneles_cerramiento` y `"Losa"` para los
demás. **Solo se tocó donde ya hay un sistema puntual conocido en ese momento**:
- Título del modal `#modal-losa-titulo`, recalculado dentro de `_alCambiarSistemaLosa()` (que ya
  corre al abrir el modal Y en cada `onchange` del `<select>` de sistema) — cambia en vivo a
  "🏗️ Nueva Unidad"/"✏️ Editar Unidad — X" apenas se elige Paneles, sin esperar a guardar.
  Variables transitorias `_modalLosaEsEdit`/`_modalLosaNombreActual` (mismo criterio que
  `_archivosLosaPendientes`/`_archivosLosaExistentes`) para que el título se pueda recalcular
  sin tener que releer el DOM completo cada vez.
- `eliminarLosa()`: el `confirm()` y el mensaje de `_ofrecerDeshacer()` usan la etiqueta
  correcta ("¿Eliminar la unidad...?"/"Unidad... eliminada").

**NO se tocó** (decisión explícita): el botón "+ Nueva Losa" y el empty-state de
`renderLosasProyecto()` (genéricos a TODO el proyecto, que puede mezclar Losas de entrepiso y
Unidades de Paneles a la vez — sin un sistema puntual conocido en ese momento); ningún nombre
interno (`LOSAS_PROYECTO`, tabla `losas_proyecto`, `_LOSA_ACTIVA_ID`, `_filasLosaActual`,
`abrirLosaDetalle()`, `guardarLosa()`, `SISTEMAS_ENTREPISO`), ni los comentarios de código.

### Modelo de datos

`SISTEMAS_ENTREPISO` (línea ~82) gana un 4º elemento, `{clave: 'paneles_cerramiento', etiqueta:
'Paneles de Cerramiento'}`. Nueva constante de catálogo:
```js
const CLASIFICACIONES_PANEL = [
  { clave: 'panel', etiqueta: 'Panel', cuchilla: false },
  { clave: 'panel_cuchilla', etiqueta: 'Panel cuchilla', cuchilla: true },
  { clave: 'dintel', etiqueta: 'Dintel', cuchilla: false },
  { clave: 'dintel_cuchilla', etiqueta: 'Dintel cuchilla', cuchilla: true },
  { clave: 'antepecho', etiqueta: 'Antepecho', cuchilla: false },
];
```
El flag `cuchilla` embebido evita repetir `.endsWith('_cuchilla')` por todo el código.
`ANCHOS_ESTANDAR_PANEL = [25, 50]` y `ESPESORES_ESTANDAR_PANEL = [4, 8]`, mismo patrón que
`ANCHOS_ESTANDAR_PRELOSA`.

Campos nuevos por fila (sumados a los que ya existen siempre en TODAS las filas, mismo patrón
que Vigueta): `clasificacion`, `largoA`, `largoB`. `dimension` se sigue derivando/guardando en
cada edición como el **promedio** de `largoA`/`largoB` (`_sincronizarLargosPanel(i)`, junto a
`_actualizarFilaProduccion()`) — es la fórmula físicamente exacta del volumen de un trapecio
(ancho constante, altura variando linealmente entre los dos largos), y con esto **todo** el
código compartido que ya lee `f.dimension` (peso, Long. total, filtro "Largo de pieza", resumen
por medidas, impresos, Excel) sigue funcionando sin tocarlo — el ÚNICO lugar que usa el MÁXIMO
en vez del promedio es la ocupación de banco/cinta (ver más abajo), por instrucción explícita
del usuario. Si la clasificación NO es cuchilla, `largoB` copia automáticamente a `largoA` cada
vez que se sincroniza.

### Formulario de fila — Clasificación antepuesta a las medidas

`_filaProduccionHTML()`: rama nueva de 3 vías (antes `esVigueta ? X : Y`, ahora `esVigueta ? X :
esPanel ? Z : Y`) con, en orden: `<select>` de Clasificación (`_alCambiarClasificacionFilaPanel`,
en realidad inline: `onchange` fija `f.clasificacion` y llama a `_sincronizarLargosPanel(i)`),
Ancho (mismo helper `num()` de siempre, validado con `_validarAnchoPanel(i)` contra
`ANCHOS_ESTANDAR_PANEL`), Largo A, y Largo B — esta última en una celda con id propio
(`fp-largob-${i}`) que `_actualizarFilaProduccion()` repinta completa (no solo el texto) cada
vez que cambia la Clasificación, porque su estado habilitado/deshabilitado cambia: deshabilitada
y copiando Largo A mientras la clasificación no es cuchilla, editable e independiente apenas se
elige una "...cuchilla". La columna "Dimensión (m)" deja de ser un `<input>` editable para
Panel — pasa a ser una celda de solo lectura (`fp-dimension-${i}`) que muestra el promedio
calculado, porque editarla a mano no tendría cómo repartirse de vuelta entre los dos largos
reales. El candado de medidas ya fabricadas (`fabricado > 0`) se extendió para bloquear también
Clasificación/Largo A/Largo B, mismo criterio que ya bloqueaba Ancho/Hilos en los otros sistemas.

Mismas 4 columnas (Clasif./Ancho/Largo A/Largo B) en los 2 modales de Programar
(`abrirModalProgramarProduccion()`/`abrirModalProgramarDespacho()`, de solo lectura ahí), en el
thead de `renderFilasProduccion()`, y en `exportarFilasLosaExcel()`. Sin columna "Hilos" — no se
pidió ese campo para Paneles.

### Tope de bancos — constantes independientes de Prelosa

`BANCO_PANEL_METROS_UTILES = 98`, `BANCO_PANEL_NUM_CINTAS = 2`, `BANCO_PANEL_MAX_ANCHOS = 2` —
mismo valor que Prelosa hoy, pero constantes separadas a propósito (ajustar una no mueve la
otra). Nuevo `_configBancoSistema(sistema)` — único punto que sabe qué sistema tiene tope y con
qué números (`null` para Vigueta/Placa Alveolar, sin tope) — generaliza `_topeMetrosBanco()`
(ahora recibe `cfg` en vez de leer las constantes de Prelosa a fuego),
`_metrosPorAnchoProgramar()`, `_actualizarResumenBancosProgramar()` (renombrada de
`_actualizarResumenBancosPrelosa()`) y la validación dura en `guardarProgramacionProduccion()` —
una sola función/flujo parametrizado por config en los 4 sitios, sin duplicar ninguno.

**Ocupación con el largo MÁS LARGO, no el promedio** — `_metrosPorAnchoProgramar()` calcula, para
Panel, `Math.max(largoA, largoB) × cantidad` en vez de `dimension × cantidad`: el molde/la cinta
reserva espacio físico según el lado más largo de la pieza cuchilla, sin importar que el otro
lado sea más corto (instrucción explícita del usuario, distinta del criterio de peso/Long.
total, que sí usa el promedio).

### Resumen por medidas e imprimibles — tarjetas por ancho + clasificación

`_resumenPorMedidasHTML()`: para Panel, la clave de AGRUPACIÓN interna (dentro de una tarjeta)
incluye `largoA`/`largoB` explícitos, no solo `dimension` — dos piezas cuchilla con el mismo
promedio pero largos reales distintos (ej. 3.0/3.0 vs 2.5/3.5) no son la misma pieza y no deben
agruparse como si lo fueran. La clave de BLOQUE (tarjeta) es `ancho + clasificación` (en vez de
`ancho + hilos`) — título "ANCHO 50 CM · PANEL" vs "ANCHO 50 CM · DINTEL CUCHILLA", separando
piezas que se arman distinto en planta, mismo criterio exacto que ya separaba anchos distintos
el 2026-10-22. Las tarjetas de clasificación "...cuchilla" muestran **Largo A | Largo B** como 2
columnas separadas (en vez de un solo "Largo") — mostrar el promedio ahí solo confundiría.
Orden de las tarjetas: `[ancho, posición en CLASIFICACIONES_PANEL, largoA]` — Panel → Panel
cuchilla → Dintel → Dintel cuchilla → Antepecho, el orden en que el operario agrupa el trabajo.

`_cuadroDetalladoTheadHTML()` gana un parámetro `esPanel` (reestructurado a un array de columnas
en vez de concatenación lineal, para insertar/omitir limpio la rama de Panel); los 2 imprimibles
(`_htmlProgramacionProduccion()`/`_htmlProgramacionDespacho()`) arman su fila de detalle con una
rama propia para Panel (Clasif./Ancho/Largo A/Largo B, sin "Hilos").

### Filtros — `soloConAncho` ya no alcanza con 4 sistemas

`TIPOS_FILTRO_PROGRAMAR`: **Ancho** debe verse en Panel (tiene ancho real 25/50cm) pero **Número
de hilos** NO (no existe ese campo ahí) — el booleano `soloConAncho` (2 vías) no distinguía esto.
Reemplazado por `sistemas: [...]` (lista explícita de sistemas donde el tipo aplica; sin
`sistemas`, disponible en los 4, como Cuadro/Ejes/"Largo de pieza"/los 5 de estado). Nuevo filtro
**"Clasificación"** (`soloValorUnico`, solo para `paneles_cerramiento`) — primer filtro de TEXTO
de este sistema (hasta ahora Ancho/Hilos/Largo de pieza eran todos numéricos): `Number()`
siempre da `NaN` para una clave como `"panel_cuchilla"`, así que `_valoresDisponiblesFiltro()`,
`_filtrosProgramarActivos()` y `_filaPasaFiltroProgramar()` se generalizaron para aceptar texto
o número según corresponda, sin romper ningún filtro numérico existente. Etiqueta de "ancho"
simplificada de "Ancho de prelosa" a "Ancho" (ya no es exclusivo de esa — lo comparte también
Placa Alveolar y ahora Panel). `_filaFiltroProgramarHTML()`/`_agregarFiltroProgramar()` pasan a
recibir el `sistema` completo en vez de solo el booleano `esVigueta`.

### Fuera de alcance en esta vuelta (a propósito)

- Pegar desde Excel / Importar archivo para filas de Panel (`onPasteFilasProduccion()`/
  `onSeleccionImportarFilas()`) — agregar una fila a mano cubre el caso mínimo; se completa si
  se pide más adelante.
- Validación defensiva del espesor contra `ESPESORES_ESTANDAR_PANEL` en `guardarLosa()` — el
  `<select>` de 2 opciones ya restringe la UI, la validación en código es solo cinturón-y-tirantes.

Verificado con un arnés real en 7 tandas (una por paso de implementación) — 68 aserciones en
total: catálogo de sistema y modal de creación (título dinámico "Nueva Unidad", bloque de
espesor/densidad propio, validación de espesor 4/8, regresión de Prelosa sin cambios); modelo de
fila y formulario en modo Lista (Clasificación antepuesta, Largo B copiando/independiente según
cuchilla, Dimensión derivada repintándose en vivo, Peso/Long. total calculados sobre el
promedio — no el máximo —, candado de medidas fabricadas, validación de ancho 25/50 al guardar
la lista); exportación a Excel; filtros (Ancho sí, Hilos no, Clasificación con las etiquetas
reales en el desplegable, regresión completa de Prelosa/Vigueta); los 2 modales de Programar;
tope de bancos (el caso crítico: 5 piezas cuchilla 2.0/3.0 dan 15.00 m de ocupación —
`5 × 3.0`, el máximo — no 12.50 m que daría el promedio; 1 solo ancho topa en 196m, 2 anchos
distintos topan en 98m cada uno; bloqueo duro al guardar si se excede; constantes
`BANCO_PANEL_*`/`BANCO_PRELOSA_*` verificadas independientes entre sí); y el resumen por medidas
con los 2 imprimibles (tarjetas separadas por clasificación, columnas Largo A/Largo B solo en
las cuchilla, regresión completa de Prelosa) — además de una captura de pantalla real del
imprimible completo (con el membrete y el pie reales de la app) con las 5 clasificaciones a la
vez, para confirmar visualmente que las tarjetas y el detalle se ven bien juntos — sin errores
de consola en ninguna de las 7 tandas.

### "Cuadro" → "N° Panel", y "Cantidad" fija en 1 (2026-10-30)

A pedido del usuario, el mismo día siguiente a la entrega inicial: *"para los paneles, no
tenemos cuadros, pero si tenemos un número para cada panel. con esto podemos cambiar el cuadro
por panel y la cantidad sobra porque se hace uno a uno"* — en Prelosa/Vigueta, una fila de la
lista representa un GRUPO de piezas idénticas (un "cuadro" del plano, con una Cantidad de
piezas iguales); en Paneles cada fila es **una sola pieza física**, identificada por su propio
número — "Cantidad" no tiene nada que decidir, siempre es 1.

- **"Cuadro" se reutiliza tal cual** (mismo dato, mismo `f.cuadro`, sin campo nuevo ni migración)
  para el número propio de cada panel — solo cambia el RÓTULO visible a "N° Panel" cuando
  `l.sistema === 'paneles_cerramiento'`, en todos los lugares que ya mostraban "Cuadro": thead
  de `renderFilasProduccion()`, los 2 modales de Programar, los 2 imprimibles
  (`_cuadroDetalladoTheadHTML()`, que ya tenía el parámetro `esPanel` de la entrega anterior —
  solo le faltaba aplicarlo acá; además "Detalle por cuadro" → "Detalle por panel" en el título
  de esa sección, `_cuadroDetalladoDosColsHTML()` gana un 3er parámetro `esPanel`), Excel
  (`exportarFilasLosaExcel()`), y los 2 modales de "Ver detalle" de una programación ya guardada
  (`verDetalleProduccionRegistrada()`/`verDetalleDespachoRegistrado()`). El filtro "Entre
  cuadros" (`TIPOS_FILTRO_PROGRAMAR`, tipo `cuadro`) también pasa a decir "Entre N° Panel" para
  este sistema — como es el único tipo de filtro cuya etiqueta depende del sistema (todos los
  demás tienen un `label` fijo), se resolvió con un helper nuevo, `_etiquetaFiltroTipo(t,
  sistema)`, en vez de agregarle un campo a todo `TIPOS_FILTRO_PROGRAMAR` para un solo caso.
  - **Gap conocido, sin resolver todavía**: `abrirMatrizProduccionDiaria()`/
    `abrirMatrizDespachoDiaria()` (las matrices fila×fecha de "Producción diaria"/"Despacho
    diario") siguen mostrando "Cuadro" literal y las columnas Ancho/Hilos aunque la Losa sea de
    Paneles — no se tocaron en esta vuelta (son las funciones más grandes y complejas del
    archivo, con anchos de columna fijos en píxeles para el `position:sticky` horizontal;
    extenderlas a Paneles es un trabajo de tamaño comparable al de los 2 modales de Programar de
    la entrega anterior) — no rompen con una Losa de Paneles, solo se ven incompletas/con la
    terminología vieja. Se completa si se pide más adelante.
- **"Cantidad" deja de ser editable para Paneles** — la celda de la tabla principal
  (`_filaProduccionHTML()`) pasa de un `<input type="number">` a un texto fijo "1" (gris, con
  `title` explicando el porqué), sin quitar la columna de la tabla — así ningún `colspan` de la
  fila de TOTALES, de los imprimibles, ni de los modales de Programar necesita recalcularse (ya
  dependían de este mismo número de columnas). `agregarFilaProduccion()` arranca cada fila nueva
  de Panel en `cantidad: 1` directamente (en vez de 0, como el resto de los sistemas, donde el
  usuario sí la digita). `guardarListaProduccion()` además fuerza `cantidad = 1` en TODAS las
  filas de una Unidad de Paneles justo antes de guardar, como refuerzo defensivo — por si algún
  dato llega con otro valor por una vía distinta a la UI normal (ej. Pegar/Importar el día que se
  construyan para este sistema, hoy todavía fuera de alcance).
- Los mensajes de validación de ancho (`_validarAnchoPanel()`, y el bloqueo al guardar en
  `guardarListaProduccion()`) se ajustaron para no seguir diciendo "Cuadro" en el texto del
  aviso — ahora dicen "panel" / "(sin número)".

Verificado con un arnés real — 14 aserciones: el thead dice "N° Panel" y ya no "Cuadro"; la
celda de Cantidad muestra "1" fijo sin ningún `<input>`; una fila nueva arranca en cantidad=1;
`guardarListaProduccion()` revierte a 1 una cantidad que se hubiera puesto en otro valor a mano
(simulando un dato corrupto); el filtro dice "Entre N° Panel"; el imprimible trae "N° Panel" en
el encabezado del detalle y "Detalle por panel — orden de referencia" en el título de esa
sección; `verDetalleProduccionRegistrada()` también dice "N° Panel"; el Excel exporta "N° Panel"
como encabezado de columna; y Prelosa sigue exactamente igual que antes en los 4 mismos puntos
(thead con "Cuadro", Cantidad como `<input>` editable normal, filtro "Entre cuadros") —
regresión, sin errores de consola.

### Filtro "Largo de pieza" — multi-select con popover de checkboxes (2026-10-31)

A pedido del usuario: *"el filtro que tenemos de largo de pieza, me abre un desplegable con las
que se tienen y me permite escoger solo una medida. pongamosle la opción de poder pinchar varias
medidas del listado en el mismo filtro"* — pedido acotado explícitamente a ESTE filtro
(`dimension`/"Largo de pieza"), no a los demás `soloValorUnico` (Ancho, Número de hilos,
Clasificación), que siguen siendo un `<select>` de una sola opción.

Se investigó primero si ya existía algún patrón de "elegir varios valores de una lista" en el
resto de la app (chips, checkboxes-en-popover, `<select multiple>`) para reutilizarlo — no hay
ninguno: los "chips" de Costeo/Estadísticas/Referencias son de selección única (pestañas con
estilo de chip), y los checkboxes existentes son filtros booleanos independientes o selección de
filas para una acción masiva, no "varios valores del mismo campo". Se construyó desde cero,
siguiendo el estilo visual de los desplegables de cliente ya existentes (`#mpy-cliente-resultados`
en `js/proyectos.js`): un popover con `position:absolute`, `z-index:60` y
`box-shadow:var(--sombra-md)`.

- **Nueva propiedad `multiple: true`** en la definición de `dimension` dentro de
  `TIPOS_FILTRO_PROGRAMAR` — mecanismo genérico (cualquier tipo `soloValorUnico` podría marcarse
  `multiple` en el futuro), pero por ahora solo "Largo de pieza" la tiene, tal como se pidió.
- **`_filtroValorAreaHTML()`**: para un tipo `soloValorUnico` con `multiple`, en vez del
  `<select data-rol="valor">` de siempre, renderiza un botón (`.filtro-multi`) que muestra
  "Todos" / los valores marcados / "N seleccionados", y un panel (`.filtro-multi-panel`) con un
  `<input type="checkbox" data-rol="valor-multi">` por cada valor real presente en la Losa
  (mismos valores que ya calculaba `_valoresDisponiblesFiltro()`, sin cambios ahí).
- **`_toggleFiltroMultiPanel(btn)`** (nueva) abre/cierra el panel, cerrando cualquier otro que
  haya quedado abierto. Un `document.addEventListener('click', ...)` nuevo (una sola vez, a nivel
  de módulo) cierra cualquier panel abierto al hacer clic fuera de `.filtro-multi` — mismo patrón
  ya usado por los buscadores de cliente, adaptado a que puede haber varias filas de filtro
  `multiple` abiertas en pantalla a la vez.
- **`_actualizarResumenFiltroMulti(checkboxEl)`** (nueva) recalcula el texto del botón cada vez
  que se marca/desmarca un checkbox.
- **`_filtrosProgramarActivos()`**: para un filtro `multiple`, lee los checkboxes marcados del
  panel en vez del `.value` de un `<select>`, y devuelve `{ tipo, valoresMultiples: [...] }` (sin
  marcar ninguno = filtro inactivo, igual criterio que "Todos" en el `<select>` simple).
- **`_filaPasaFiltroProgramar()`**: para `valoresMultiples`, la fila pasa si su valor coincide
  con CUALQUIERA de los marcados (OR dentro de este filtro — sigue siendo AND contra los demás
  filtros de la lista, sin cambios en `_aplicarFiltrosProgramar()`).

Como `TIPOS_FILTRO_PROGRAMAR`/`_filaFiltroProgramarHTML()`/`_agregarFiltroProgramar()` ya eran
100% genéricos por `prefijo` (compartidos entre el cuadro principal `fp` y ambos modales de
Programar `mpp`/`mpd`), el popover queda disponible en los tres lugares sin tocar nada aparte —
tal como pidió el usuario ("tanto en las programaciones como en los cuadros").

Verificado con un arnés real — 31 aserciones: el popover reemplaza al `<select>` solo para
"Largo de pieza" (Ancho sigue con `<select>` simple, regresión); muestra los valores reales y
distintos de `dimension` de la Losa; marcar 2 valores filtra las filas por OR (ambos valores,
ninguno de los demás) y el botón resume "2.04, 3"; marcar un tercero cambia el resumen a "3
seleccionados"; desmarcar todos vuelve a "Todos" y a mostrar todas las filas;
`_filtrosProgramarActivos()` refleja `valoresMultiples` correctamente y lo excluye cuando no hay
nada marcado; abrir/cerrar el panel con el botón y cerrarlo con un clic afuera (evento real de
clic en `document.body`); el mismo popover funciona igual dentro de "Programar producción"
(`mpp`) sin errores; y quitar la fila de filtro limpia todo. Sin regresión en Ancho/Prelosa.

### "Paneles de Cerramiento" se separa en 3 sistemas propios (2026-11-04)

A pedido del usuario: *"especifiquemos los paneles de cerramiento, así: Paneles de cerramiento
macizos 4cm / Paneles de cerramiento alveolares 8cm / Paneles de cerramiento alveolares 15cm...
los que tenemos actualmente en el ProSuite incluidos, son de 4cm para que los tipifiques como
tal. De la información específica de cada panel para 8 y 15, que no tengamos datos, ponlos en
cero"* — hasta ahora había un único sistema genérico `paneles_cerramiento` con el espesor (4 u
8cm) como un campo más a elegir dentro del mismo registro; ahora son **3 sistemas propios** en
el desplegable "Sistema" del modal de creación (`SISTEMAS_ENTREPISO` pasa de 4 a 6 entradas),
porque en la práctica el espesor va amarrado al tipo de panel, no es una variable libre.

- Claves nuevas: `paneles_macizo_4cm`, `paneles_alveolar_8cm`, `paneles_alveolar_15cm`
  (reemplazan a `paneles_cerramiento`). Los 3 comparten TODO el resto del comportamiento
  (clasificación, anchos, cuchilla, tope de bancos) — se tratan como una sola familia con un
  helper nuevo, `_esSistemaPanel(sistema)` (`js/losas-proyecto.js`), que reemplaza las ~25
  comparaciones sueltas `sistema === 'paneles_cerramiento'` que había por todo el archivo (mismo
  patrón `esVigueta`/`esPanel` ya usado en el resto del código, solo que ahora `esPanel` cubre 3
  claves en vez de 1).
- El Espesor **ya no se digita** — lo define el Sistema elegido (`ESPESOR_DENSIDAD_DEFAULT_PANEL`,
  un mapa `clave → {espesorCm, densidadKgM3}`); el campo "Espesor" del modal pasó de un
  `<select>` de 2 opciones a un `<input disabled>` puramente informativo que se actualiza solo
  al cambiar de sistema. La Densidad sigue siendo editable, pero con un default distinto por
  sistema: **2.400 kg/m³ para Macizos 4cm** (dato real, es el que ya usan las Unidades
  existentes) y **0 para Alveolares 8cm/15cm**, porque todavía no hay ficha técnica propia de
  esos dos — el usuario puede corregirlo a mano apenas tenga el dato real. El default solo se
  autocompleta al CREAR una Unidad nueva; al EDITAR una ya existente se respeta la Densidad real
  ya guardada, aunque el usuario cambie de sistema a mitad de la edición (no se pisa un dato real
  con el genérico del sistema nuevo).
- **Migración de las Unidades ya existentes**: `_normalizarLosaProyecto(l)` (nueva, llamada
  desde `cargarDatosSupabase()` y `recargarLosasProyectoRT()` en `js/datos-realtime.js`, mismo
  criterio que `_normalizarDiseno()` en Calidad) reclasifica en memoria, al cargar, cualquier
  registro que todavía tenga la clave vieja `paneles_cerramiento` — por el espesor REAL que ya
  tenía guardado (4→Macizo 4cm, 8→Alveolar 8cm), no a ciegas asumiendo que todas eran de 4cm,
  aunque en la práctica el usuario confirmó que sí lo eran. Es una migración perezosa: corrige la
  pantalla de inmediato, y el primer guardado real de cada Unidad (editarla y darle Guardar)
  persiste la clave nueva en Supabase — mismo tradeoff ya aceptado para el backfill de `orden` y
  de `pctCemento` en otros módulos.
- Filtros (`TIPOS_FILTRO_PROGRAMAR`) y tope de bancos (`_configBancoSistema()`) generalizados
  para aceptar las 3 claves nuevas en vez de la única de antes (`sistemas: [...SISTEMAS_PANEL_CERRAMIENTO]`
  en vez de `['paneles_cerramiento']`) — los 3 sistemas comparten exactamente el mismo tope de
  banco (`BANCO_PANEL_*`, sin cambios), porque la ocupación de la cinta depende del largo de la
  pieza, no de su espesor.

Verificado con un arnés real — 27 aserciones: migración de un registro viejo de 4cm y de uno de
8cm a sus claves nuevas respectivas; crear una Unidad nueva muestra "4 cm"/2.400 al elegir
Macizo, "8 cm"/0 al elegir Alveolar 8cm, "15 cm"/0 al elegir Alveolar 15cm; guardar una Unidad
Alveolar 15cm persiste `sistema`/`espesorCm`/`densidadKgM3` correctos con un solo upsert; editar
una Unidad existente con Densidad real 2.350 la conserva (no la pisa con el default); regresión
completa de Prelosa (título "Nueva Losa", bloques correctos); los 3 sistemas de panel comparten
la misma config de tope de bancos, Vigueta sigue sin tope y Prelosa conserva la suya propia; los
filtros Ancho/Clasificación están disponibles en los 3 sistemas de panel y Número de hilos en
ninguno; la lista de Unidades muestra las 3 etiquetas nuevas correctamente. Sin errores de
consola.

### Cimientos Prefabricados — conteo aparte debajo del listado de Paneles (2026-11-04)

A pedido del usuario: *"para cuando tengamos lista de paneles, incluyamos en un recuadro debajo
del listado de paneles, donde podamos incluir la cantidad de cimientos prefabricados para dicha
lista. El cimiento es un elemento en el cual entra el panel, por tanto es un producto distinto y
especificaciones distintas que no entran en el listado de paneles"* — el cimiento no es una fila
más de la lista de piezas (tiene su propia unidad de fabricación, no comparte banco/cinta con los
paneles), así que se modeló como un bloque aparte en la pantalla de detalle de la Unidad, **con
el mismo patrón exacto que ya usa Bovedilla**: sin control fila-por-fila, solo cantidad requerida
+ entradas (producción) / salidas (despacho) por remisión — confirmado con el usuario que quería
el mismo nivel de seguimiento que Bovedilla, no un simple número sin registro.

- Dato nuevo en la Losa: `l.cimientos = { cantidadRequerida, produccion: [], despacho: [] }` —
  mismo molde exacto que `l.bovedilla`, sin el campo `tipo` (acá el nombre no se digita, lo fija
  el sistema de la Unidad). `_cimientosLosaActual` (variable de trabajo en memoria, mismo
  criterio que `_bovedillaLosaActual`) se persiste junto con el resto de la Losa en
  `_guardarLosaActual()`. Una Unidad de Panel nueva arranca con `cimientos` ya inicializado en
  `guardarLosa()` (mismo patrón que `bovedilla` para `vigueta_bovedilla`).
- El nombre del cimiento es fijo por sistema, no un campo libre: *"serían: CIMIENTO PREFABRICADO
  PARA PANEL DE 4 cm / 8 cm / 15 cm, respectivamente para cada sistema"* →
  `NOMBRES_CIMIENTO_PANEL` (`js/losas-proyecto.js`), un mapa `clave → nombre`, consumido por
  `_nombreCimientoPanel(sistema)`. Todavía **no está vinculado a un producto real del
  Catálogo/Costeo** (decisión explícita del usuario) — por ahora es solo una cantidad con este
  nombre fijo delante; vincularlo a un producto para poder costearlo queda fuera de alcance de
  esta vuelta.
- `renderCimientosLosa()` (análoga a `renderBovedillaLosa()`) controla las 3 vistas por modo: en
  **Lista** (Ingeniería) se edita la Cantidad requerida, sin ver el seguimiento; en
  **Producción** se ve de solo lectura + SOLO las entradas; en **Despacho**, igual pero con SOLO
  las salidas — Producción y Despachos quedan tan separados acá como en Bovedilla y en las filas
  normales. El bloque completo (`#losa-detalle-bloque-cimientos`) solo se muestra cuando
  `_esSistemaPanel(l.sistema)` es verdadero — ninguna Losa de entrepiso (Prelosa/Vigueta/Placa
  Alveolar) lo ve.
- **Peso unitario** (2026-11-04, mismo día, a pedido del usuario: *"el cimiento para panel de
  4cm pesa 40 kilogramos"*) — `PESO_UNITARIO_CIMIENTO_PANEL_KG`, mismo mapa `clave → número` que
  `NOMBRES_CIMIENTO_PANEL`, con 0 para Alveolares 8cm/15cm (todavía sin dato real, mismo criterio
  "ponlos en cero" ya aplicado a la Densidad de esos dos sistemas). Se usa solo para MOSTRAR el
  peso total junto a cada cantidad (`_fmtCantidadConPeso()`: "24 (960 kg)") — nunca para calcular
  ni alterar `cantidadRequerida` ni los eventos de producción/despacho, que se siguen guardando
  en UNIDADES. Cuando el peso unitario es 0 (sin dato), se omite el "(0 kg)" en vez de mostrar un
  número que no informa nada.

Verificado con un arnés real — 36 aserciones en 2 tandas: el bloque de Cimientos es visible solo
para Unidades de Panel (no para Prelosa, regresión); el nombre mostrado coincide con el sistema
de la Unidad; en modo Lista se edita y persiste la cantidad requerida (un solo upsert); en modo
Producción se ve de solo lectura con solo la columna de entradas, y registrar una entrada
actualiza "Producido"/"Pendiente producción" en vivo; en modo Despacho, igual con solo salidas, y
un despacho sin N° de remisión queda bloqueado con alerta (como ya exige Bovedilla) mientras que
con remisión sí se guarda; una Unidad de Panel nueva arranca con `cimientos` ya inicializado en
0; el peso unitario de 40 kg/u (Macizo 4cm) se refleja correctamente en el nombre y en cada
cantidad mostrada (requerido/producido/pendiente/despachado), mientras que Alveolares 8cm/15cm
(peso 0, sin dato) muestran la cantidad sola, sin "(0 kg)". Sin errores de consola en ninguna de
las 2 tandas.

### Columna "Última modificación" en la Lista de producción (2026-11-04)

A pedido del usuario: *"en los listados de listas de producción, producción y despachos, al lado
de la columna de observaciones, pongamos una nueva columna que muestra la fecha de inclusión/
modificación"* — acotado después a *"solo hazlo en la lista de producción como tal... que las
inclusiones o cambios de la lista de producción, se vea cuando se hizo"*: el alcance quedó en la
tabla de filas (`#tabla-filas-produccion`/`fp-filas-body`) de la pantalla de detalle de una Losa/
Unidad, NO en los 4 cuadros de eventos de Producción/Despacho programados-y-registrados (esos ya
muestran su propia "Fecha" operativa, que es otra cosa).

- Campo nuevo por fila: `f.actualizadoEn` (timestamp ISO, mismo formato que `creadoEn` en el
  resto de la app) — se sella en `guardarListaProduccion()` (único punto de guardado real de esta
  tabla, cubre edición a mano, Pegar e Importar por igual) comparando cada fila contra un
  snapshot de la ÚLTIMA versión guardada (`_filasLosaBaseFecha`, clonado en `abrirLosaDetalle()` y
  reclonado tras cada guardado exitoso): sin snapshot con ese `id` (fila nueva → inclusión) o con
  algún campo relevante distinto al del snapshot (cuadro/ejes/ancho/hilos/vigueta/clasificación/
  largos/dimensión/cantidad/observaciones) → se sella `ahora`; sin cambios reales → conserva la
  fecha que ya tenía.
- **Por qué un snapshot propio y no comparar contra `l.filas` directo** (como ya hace el candado
  de medidas ya fabricadas, más arriba en el mismo archivo): `_guardarLosaActual()` asigna
  `filas: _filasLosaActual` por referencia, no clona — así que apenas corre el primer guardado de
  una visita, `l.filas` pasa a ser literalmente el mismo arreglo/objetos que `_filasLosaActual`.
  Para el candado de medidas esto no importa en la práctica (los campos que bloquea quedan
  `disabled` en el HTML apenas hay algo fabricado, así que nunca llegan a editarse una segunda vez
  en la misma visita), pero para esta fecha SÍ importa — Observaciones/Cantidad/etc. se pueden
  editar y guardar varias veces en una misma visita, y sin un snapshot aparte la segunda edición
  se compararía contra sí misma (siempre "sin cambios", la fecha se quedaría pegada en la primera).
- Columna nueva en el `<thead>` y en cada `<tr>` (`_filaProduccionHTML()`), justo entre
  Observaciones y la columna de acciones, siempre de solo lectura (nunca es un dato que se
  digite): `f.actualizadoEn` formateado con `toLocaleString('es-CO', {day,month,year,hour,
  minute})`, o "—" si la fila todavía no se ha guardado nunca. Visible en los 3 modos (Lista/
  Producción/Despacho) de esta misma tabla, igual que ya es Observaciones. `colspan` del
  empty-state (17→18) y de la celda final de la fila de TOTALES (+1) ajustados; Excel
  (`exportarFilasLosaExcel()`) exporta la misma columna con el mismo formato de fecha.

Verificado con un arnés real — 15 aserciones: el encabezado nuevo aparece después de
Observaciones; una fila recién cargada (nunca guardada) muestra "—"; guardar sin cambios no sella
fecha en ninguna fila; editar una fila y guardar sella fecha solo en esa fila, la otra sigue en
"—"; un segundo guardado sin cambios nuevos conserva exactamente la misma fecha (confirma que no
hay aliasing con el snapshot); una segunda edición real de la misma fila SÍ avanza la fecha; una
fila nueva agregada y guardada queda sellada como inclusión; el `colspan` del empty-state quedó en
18. Sin errores de consola.

### Aviso de "cambios sin guardar" al salir de la Lista de producción (2026-11-04)

Incidente real que lo motivó: el usuario borró una fila con el ✕ de la Lista de producción del
proyecto Vitra, y como nunca le dio "Guardar", se pudo recuperar sin perder nada — pero solo
porque no había guardado. A pedido del usuario: *"abramos una ventana cuando se modifique algo en
la lista, y se intente salir de ella sin guardar cambios, preguntando si desea guardar cambios y
garantizar que los cambios que se hagan queden guardados o por el contrario descartar que se
guarden."*

- **Detección de "sin guardar"**: `_listaProduccionSinGuardar()` (`js/losas-proyecto.js`) —
  reutiliza exactamente el mismo snapshot y la misma lista de campos comparables
  (`CAMPOS_COMPARABLES_FILA`, hoisted a nivel de módulo) que ya sostiene la columna "Última
  modificación" (ver sección de arriba): hay cambios sin guardar si cambió la cantidad de filas
  (se agregó o se borró alguna) o si algún campo relevante de alguna fila que sigue existiendo es
  distinto al de `_filasLosaBaseFecha` (la última versión realmente persistida).
- **Modal de 3 opciones** (`#modal-salir-lista-sin-guardar`, `cotizaciones.html`) — a propósito NO
  es un `confirm()` nativo de 2 botones (eso solo deja "salir"/"quedarse", nunca "guardar"): tiene
  "💾 Guardar y salir", "🗑️ Descartar cambios y salir" y "Seguir editando". `guardarListaProduccion()`
  ahora devuelve `true`/`false` (antes no devolvía nada) para que "Guardar y salir" sepa si el
  guardado de verdad procedió o si una validación lo bloqueó (ancho inválido, medida ya
  fabricada...) — en ese caso el `alert()` de la validación ya explica por qué, el modal se queda
  abierto y NO se navega, para que el usuario corrija antes de intentar salir otra vez. "Descartar
  cambios y salir" repone `_filasLosaActual` desde el snapshot (sin tocar Supabase, nada que
  deshacer ahí) y sí navega de una.
- **Único punto de entrada**: `_conGuardiaSalirLista(accionContinuar)` — cualquier función que
  pueda sacar al usuario de la Lista de producción envuelve su cuerpo real en esto en vez de
  ejecutarlo directo; si no hay cambios sin guardar, corre `accionContinuar()` de inmediato (cero
  cambio de comportamiento). Envueltas: `volverALosasProyecto()` y `abrirLosasDeProyecto(modo)`
  (`js/losas-proyecto.js` — el botón "← Volver" y las 3 pestañas Lista/Producción/Despacho de la
  sub-nav de Proyectos, que quedan fijas en pantalla incluso dentro del detalle de una Losa/
  Unidad), y `activarModulo(modulo)`/`irInicio()` (`js/navegacion.js` — la barra de módulos y el
  logo, también fijos en pantalla). `ir(pantalla)` y `volverAProyectos()` NO se envolvieron: no
  son alcanzables directo desde el detalle de una Losa sin pasar antes por una de las funciones ya
  envueltas, así que el aviso ya disparó antes de llegar a esos dos.
- **Cierre real del navegador** (`beforeunload`) — recargar (F5), cerrar la pestaña o escribir
  otra URL no pasan por ninguna función de este programa, así que se cubren aparte con un listener
  de `beforeunload` que llama `e.preventDefault()`/`e.returnValue=''` cuando hay cambios sin
  guardar. El mensaje que muestra el navegador es genérico (Chrome/Edge no permiten personalizarlo
  por seguridad), pero sigue evitando perder una fila sin querer — justo el escenario real que
  disparó todo esto.

Verificado con un arnés real — 31 aserciones: sin cambios, "← Volver" navega directo sin mostrar
el aviso; con cambios, se abre el aviso y NO navega; "Seguir editando" cierra el aviso, se queda
en la pantalla y conserva la edición intacta; "Descartar cambios y salir" revierte la fila al
snapshot, cierra el aviso y SÍ navega; "Guardar y salir" guarda de verdad (nuevo alert de
"guardada"), cierra el aviso y navega; con una validación que bloquea el guardado (ancho inválido)
"Guardar y salir" muestra el alert de la validación, el aviso se queda abierto y NO navega; las 3
pestañas Lista/Producción/Despacho disparan el mismo aviso y, al descartar, sí cambian de pestaña
con el modo correcto; el menú superior (`activarModulo('calidad')`) también dispara el aviso,
respeta "cancelar" (se queda) y "descartar" (sí cambia de módulo); `beforeunload` llama
`preventDefault()` solo cuando hay cambios sin guardar, nunca si no los hay. Sin errores de
consola.

### Confirmación antes de borrar en toda la app (2026-11-04)

Mismo pedido de arriba, extendido: *"abramos una ventana de confirmación a todas las opciones que
tenemos de borrar en el ProSuite de forma tal que se confirme si algo se quiere borrar"* — se
auditaron todos los botones de borrar/quitar de TODA la app (no solo Proyectos), módulo por
módulo (ver las secciones equivalentes en `calidad.md`, `costeo.md`, `cotizador-crm.md` y
`logistica.md`). En Proyectos:

- El ✕ de una fila de la Lista de producción — justo el botón que el usuario borró sin querer en
  el incidente que disparó todo esto — pasó de `onclick="_filasLosaActual.splice(${i},1);..."`
  inline (sin ningún aviso) a una función propia, `eliminarFilaProduccion(i)`, con
  `confirm()` por delante. Sigue siendo un borrado solo en memoria hasta que se le da "Guardar" —
  el aviso de "cambios sin guardar" de la sección de arriba ya cubre ese caso si se sale sin
  guardar, así que ahora hay DOS capas: el `confirm()` al momento de hacer clic en ✕, y el aviso
  de salir sin guardar si de todas formas se sale sin confirmar el guardado.
- `quitarArchivoLosa(tipo)` (plano/memoria de cálculo adjuntos a una Losa/Unidad) — ahora pregunta
  antes de quitar, pero SOLO si de verdad hay algo adjunto que perder (igual criterio que
  `quitarDespieceAcero()`/`quitarPdfLaboratorio()`, que ya seguían ese mismo patrón).
- `eliminarLosa()` y los 4 `eliminarX` de Programaciones/Registros de Producción/Despacho ya
  tenían `confirm()` desde antes — quedaron igual.

Verificado con un arnés real — cada función respeta `confirm()=false` (no quita nada) y
`confirm()=true` (sí quita), sin errores de consola.

### "Duplicar" una Losa/Unidad — copia la Lista de producción completa (2026-11-04)

A pedido del usuario: *"en muchas ocasiones se repiten las losas al ser losas tipo. lo mismo pasa
con los paneles de casas que son tipo... que copie la lista de elementos y simplemente se
modifiquen los datos generales de la losa. de igual manera, se podrán modificar las listas por
pequeñas variaciones... podrá ser editables los campos ya ingresados automáticos"* — mismo botón
📋 "Duplicar" que ya existe en Costeo de Producto y Diseño de Mezcla, pero con una mecánica
distinta por cómo está repartida la información de una Losa: ahí "Duplicar" abre el modal de
edición pre-llenado y espera a que el usuario le dé Guardar, porque el registro completo
(incluidos sus materiales/filas) vive en un solo modal. En Losas, la Lista de producción NO vive
en el modal de datos generales (`#modal-losa`) — vive en su propia pantalla — así que
`duplicarLosa(id)` (`js/losas-proyecto.js`) crea la Losa duplicada de una vez (ya persistida en
Supabase) y de inmediato abre el modal de datos generales en modo edición sobre esa copia, lista
para renombrarla o ajustar sistema/espesor.

- **Se copia** (son "datos generales" / "tipo"): nombre (con sufijo " (copia)", para que no
  queden dos filas idénticas en la lista hasta que se renombre), ubicación, sistema, espesor,
  densidad, factor de peso de vigueta, y **toda la Lista de producción** (`filas[]`, con `id`
  nuevo por fila — nunca comparte id con las de origen) tal cual estaba, incluido
  `bovedilla.tipo` (texto libre, describe el tipo de bovedilla, no un avance).
- **Se reinicia en cero** (es trabajo físico que todavía no existe para esta copia): `estado`
  (siempre arranca en "Planeación", sin importar en qué estado estuviera el original),
  `produccion` de cada fila copiada (así ninguna queda con el candado de "ya fabricado" de
  `_filaProduccionHTML()` — quedan 100% editables, que es justo lo que permite ajustar "pequeñas
  variaciones" sin desbloquear nada a mano), `despachos[]`, `bovedilla.cantidadRequerida/
  produccion/despacho`, `cimientos.cantidadRequerida/produccion/despacho`,
  `produccionesProgramadas`/`despachosProgramados`, y `creadoPor`/`creadoEn` (quedan del usuario y
  el momento de la copia, no del original).
- **No se copia**: plano y memoria de cálculo adjuntos — son archivos puntuales de esa Losa
  específica, no un dato "de tipo"; si de verdad aplican igual, se vuelven a adjuntar a mano.
- Botón visible solo en modo Lista (Ingeniería), junto a "✏️" y antes de "🗑️" en
  `renderLosasProyecto()` — mismo criterio que esos dos (no aplica en las vistas de solo lectura
  de Producción/Despacho).

Verificado con un arnés real — 24 aserciones en 3 casos: Prelosa con una fila ya fabricada (la
copia la trae sin esa producción, con id nuevo, y el original queda intacto con su producción
real); el nombre queda con "(copia)", el estado en "Planeación", sistema/espesor/densidad
copiados, despachos/programaciones/adjuntos en blanco, persistido en Supabase y el modal de
edición abierto listo para renombrar; las filas copiadas no muestran el candado 🔒 y sus inputs
quedan editables; renombrar la copia y darle Guardar conserva sus filas duplicadas (confirma que
`guardarLosa()` no las pisa al editar por `id`); Vigueta y Bovedilla (`bovedilla.tipo` se copia,
`cantidadRequerida`/producción/despacho en cero); Panel (`cimientos` en cero). Sin errores de
consola.

### Bug: el teclado "se enloquecía" al escribir el segundo largo de una pieza cuchilla (2026-11-05)

Reportado por el usuario: *"cuando voy a agregar una lista de paneles, cuando van en cuchilla
(dintel o panel), cuando voy a ingresar el segundo largo, se enloquece el teclado."*

**Causa real**: `_actualizarFilaProduccion(i)` corre en cada `oninput` de Largo A Y de Largo B
(ambos llaman `_sincronizarLargosPanel()`, que a su vez la llama) — y, para Paneles, reconstruía
SIEMPRE la celda de Largo B entera con `innerHTML` (para reflejar si debía quedar habilitada o
deshabilitada según la Clasificación). El problema: al escribir justo DENTRO de Largo B, cada
tecla disparaba su propio `oninput`, que destruía con `innerHTML` el mismo `<input>` que el
usuario tenía con el foco en ese instante y lo reemplazaba por uno nuevo — perdiendo el foco a
mitad de tecleo, tecla por tecla. El cursor terminaba en el limbo (`document.activeElement` ni
siquiera quedaba en un campo de texto), así que las teclas siguientes podían disparar lo que
fuera que hubiera enlazado al teclado a nivel de documento — de ahí la sensación de "se
enloquece el teclado". Es exactamente el mismo bug que el comentario de esta función ya advertía
evitar ("un render completo en cada tecla destruye el `<input>`... bug real ya corregido una vez
acá") — se había vuelto a introducir al agregar Largo B el 2026-10-29.

**Corrección**: antes de reconstruir la celda de Largo B, se compara el `<input>` que hay adentro
contra `document.activeElement` — si es el mismo (el usuario está escribiendo justo ahí), no se
toca nada; la reconstrucción real solo hace falta cuando puede haber cambiado si debe estar
habilitado o no (la Clasificación, elegida en un `<select>` que nunca es ese `<input>`), nunca
por escribir un número en A o en B. Escribir en Largo A sigue reflejando el espejo en vivo sobre
el Largo B deshabilitado (ese sí puede reconstruirse sin problema — nunca tiene el foco).

Verificado con un arnés real — 11 aserciones: escribir "3", "3." y "3.5" seguidos en Largo B deja
el MISMO nodo `<input>` en el DOM en todo momento (nunca se reconstruye), el foco no se pierde en
ninguna tecla, y el valor final llega completo sin truncarse a mitad de tecleo; con Clasificación
NO cuchilla, escribir en Largo A sigue reflejando el valor en vivo sobre el Largo B deshabilitado
(regresión); cambiar la Clasificación a una cuchilla desde el `<select>` sigue habilitando Largo B
correctamente. Sin errores de consola.

### Al pasar a cuchilla, Largo B ya no hereda el valor de Largo A (2026-11-05)

A pedido del usuario: *"cuando estoy metiendo medidas de cuchillas (en panel y en dintel), no
arrastremos la primera medida por defecto, pues estas siempre serán en diagonal, por tanto
siempre serán dos medidas distintas y se vuelve tedioso... toca borrar lo que ya se tiene por
defecto."*

**Por qué pasaba**: mientras una fila es Panel/Dintel/Antepecho (no cuchilla), Largo B siempre
"espeja" en vivo lo que se escribe en Largo A (`_sincronizarLargosPanel()`, porque esas piezas
solo tienen un largo real). Si el usuario digitaba Largo A ANTES de darse cuenta de que la pieza
era cuchilla, Largo B ya quedaba con ese mismo valor copiado; al cambiar la Clasificación a
"Panel cuchilla"/"Dintel cuchilla", Largo B se habilitaba pero seguía mostrando el valor
espejado — como una cuchilla es siempre un corte en diagonal (dos medidas reales SIEMPRE
distintas), ese valor por defecto nunca servía y había que borrarlo a mano cada vez.

**Corrección**: `_alCambiarClasificacionPanel(i, valorNuevo)` (nueva, es ahora el `onchange` del
`<select>` de Clasificación, antes inline) — si la fila ENTRA a una clasificación cuchilla
viniendo de una que no lo era, limpia Largo B a 0/blanco en vez de dejarlo con el espejo viejo;
Largo A no se toca. Cambiar entre dos cuchillas (Panel cuchilla ↔ Dintel cuchilla) o salir de
cuchilla de vuelta a Panel/Dintel/Antepecho NO limpia nada — ahí sigue aplicando el espejo de
siempre, sin cambios.

Verificado con un arnés real — 10 aserciones: escribir Largo A en una fila Panel espeja Largo B
en vivo; cambiar esa fila a "Panel cuchilla" limpia Largo B a 0 (tanto en memoria como en el
`<input>` en pantalla, que queda habilitado y vacío) sin tocar Largo A; escribir ahí la medida
diagonal real la deja distinta de Largo A; cambiar de "Panel cuchilla" a "Dintel cuchilla" NO
limpia Largo B; volver de cuchilla a "Panel" sí vuelve a espejar Largo B = Largo A (regresión);
una fila que YA arranca como cuchilla nunca llena Largo B al escribir en Largo A. Sin errores de
consola.

### Cuchillas: Long. total, m² y Peso usan el largo MÁS LARGO, no el promedio (2026-11-05)

A pedido del usuario: *"cuando metemos unidades de panel de cuchilla y dintel de cuchilla, la
longitud que suma y el área que se calcula, no debería ser el promedio si no con la longitud más
larga, esto porque cuando se fabrican con corte a 90 grados y luego se cortan, por lo que en
producción sí sería el largo y el área por la altura mayor y no por el promedio."*

Corrige una decisión tomada el 2026-10-29 que resultó ser físicamente incorrecta: `dimension`
(Largo A/Largo B de una pieza cuchilla) se calculaba como el PROMEDIO de los dos, razonando que
era la fórmula exacta del volumen de un trapecio — correcta solo SI la pieza se fundiera ya con
el corte diagonal de una vez. El usuario aclaró que no es así: una pieza cuchilla se funde
primero como un rectángulo completo al largo MÁS LARGO (corte recto a 90°), y SOLO DESPUÉS se le
hace el corte diagonal — el concreto del recorte sí se vació, aunque termine siendo sobrante. El
promedio subestimaba sistemáticamente cuánto concreto/área se usa realmente en producción.

- **`_sincronizarLargosPanel()`** (`js/losas-proyecto.js`) — `dimension = Math.max(largoA,
  largoB)` en vez del promedio. Como es el ÚNICO campo que leen Peso (`_pesoFila()`), Long. total,
  m², el filtro "Largo de pieza", el resumen por medidas, los imprimibles y el Excel, el cambio se
  propaga automáticamente a los 7 sin tocar nada más en esos lugares — ninguno sabe ni necesita
  saber que la pieza tiene dos largos.
- **`_metrosPorAnchoProgramar()`** y la validación dura de `guardarProgramacionProduccion()` (el
  cálculo de ocupación de banco/cinta) ya usaban el máximo por separado desde el 2026-10-29,
  porque el molde físico siempre reserva el espacio del lado más largo — con este cambio
  `dimension` ya ES ese máximo, así que el cálculo aparte quedó redundante y se simplificó para
  leer `f.dimension` directo, igual que en los demás sistemas.
- Lo que NO cambia: el resumen por medidas sigue agrupando por `largoA`/`largoB` por separado (no
  solo por `dimension`) para no confundir dos piezas cuchilla con el mismo máximo pero distinto
  largo corto (ej. 3.5/3.5 vs 3.5/2.0) — esa distinción seguía siendo necesaria y no tiene que ver
  con cuál métrica agregada (antes promedio, ahora máximo) se usa para Peso/Long. total/m².

Verificado con un arnés real — 10 aserciones: una fila cuchilla con Largo A=3.5/Largo B=2.0 queda
con `dimension=3.5` (el máximo, no 2.75 el promedio), y esa misma pieza refleja el máximo en la
celda Dimensión, en Long. total (14.00 = 3.5×4), en m² (7.00 = 0.5×3.5×4) y en Peso; la fila de
TOTALES suma correctamente usando ese máximo; una pieza NO cuchilla sigue calculando con su único
largo real, sin regresión; programar esa misma fila cuchilla sigue topando la ocupación de banco
con el máximo (14 m), ahora leído directo de `dimension`. Sin errores de consola.

### Columna y filtro de Observaciones en Programar producción/despacho (2026-11-09)

A pedido del usuario: *"en las ventanas de programación tanto de producción como de despachos,
incluyamos la columna de OBSERVACIONES"*, y *"incluyamos en los listados generales... como
también en las programaciones de producción y despachos, el filtro de OBSERVACIONES, donde pueda
filtrar de acuerdo a las observaciones que se tengan que vienen de la lista de producción."*

- **Columna nueva** (solo lectura) en `abrirModalProgramarProduccion()`/`abrirModalProgramarDespacho()`
  (`js/losas-proyecto.js`), entre Dimensión y Pendiente/Disponible — mismo texto crudo de
  `f.observaciones` que ya se ve y se edita en la Lista de producción, nunca editable desde acá
  (esa sigue siendo su única fuente). `colspanVacio` del estado vacío de ambos modales ajustado
  (+1).
- **Filtro nuevo** — `{ id: 'observaciones', label: 'Observaciones', soloValorUnico: true }` en
  `TIPOS_FILTRO_PROGRAMAR`, sin `sistemas` (existe igual en los 4) ni `soloPrefijos` (disponible
  en los 3: el cuadro principal de cada Losa/Unidad — prefijo `fp` — y ambos modales de Programar
  — `mpp`/`mpd`), mismo mecanismo exacto que ya usa "Clasificación" (desplegable con los valores
  reales de `f.observaciones` que existen en la Losa, comparación de texto). Nuevo
  `data-observaciones` en el `<tr>` de los 3 lugares que ya traían `data-cuadro`/`data-ancho`/etc,
  sincronizado en vivo al editar Observaciones en la Lista (`_actualizarFilaProduccion()`, ver
  `txt(f.observaciones, 'observaciones', 90, false, true)` — antes ese último `true` no estaba,
  así que editar Observaciones no disparaba ningún `oninput` que sincronizara nada).
- **Bug de paso, corregido en el mismo cambio**: `_filtroValorAreaHTML()` armaba el `<option>` de
  cualquier filtro `soloValorUnico` con el texto SIN escapar — invisible mientras esos filtros
  solo fueron números o claves internas fijas (Ancho/Hilos/Largo de pieza/Clasificación), pero
  Observaciones es texto libre de verdad: una comilla (`"`) en la observación (ej. "Cliente
  especial 24\" pendiente") rompía el atributo `value="..."` igual que el bug real ya corregido en
  Ajuste Diario (`docs/modulos/calidad.md`, 2026-11-05) — se corrigió con `_escAttr()`/`_esc()`,
  sin afectar los demás tipos (escapar un número o una clave interna es un no-op).

Verificado con un arnés real — 15 aserciones: "Observaciones" aparece como opción de filtro;
`data-observaciones` queda en el `<tr>` de la Lista principal; filtrar por una observación exacta
deja solo esa fila visible, incluida una con comillas (antes se habría truncado); quitar el
filtro restaura las 3 filas; editar Observaciones en vivo actualiza el dataset sin re-render
completo; ambos modales de Programar muestran la columna nueva con el texto correcto (incluida la
observación con comillas) y el filtro de Observaciones funciona igual ahí; un filtro ya existente
(Ancho) sigue funcionando sin regresión. Sin errores de consola.

### Pegar por columna en la Lista de producción (2026-11-10)

A pedido del usuario: *"cuando le doy pegar, a veces es difícil porque no cuadran bien las
columnas de como se tienen en el archivo base... podemos dejar la opción de copiar también solo
por columnas?"* — alternativa a `onPasteFilasProduccion()` (el pegado "de siempre", que exige
pegar TODAS las columnas juntas en el orden fijo de la tabla, y por eso se rompe si el Excel
base trae las columnas en otro orden o con alguna de más/de menos).

- **`onPasteColumnaFilaProduccion(event, i, campo, tipo)`** (`js/losas-proyecto.js`) — se pega
  sobre UN campo puntual de una fila ya existente (el `<input>` donde se hizo Ctrl+V), y el valor
  se reparte hacia abajo fila por fila, igual que "pegar una columna" en Excel, sin tocar ninguna
  otra columna. Conectado desde los mismos helpers `txt()`/`num()`/`largoNum()` que ya arman cada
  campo editable de `_filaProduccionHTML()`, así que cubre Cuadro, Ancho, Hilos, Vigueta/Hilos
  Abajo/Hilos Arriba, Largo A/Largo B y Observaciones de una sola vez, sin tocar columna por
  columna. **No cubre** Ejes numéricos/alfabéticos (van partidos en 2 cuadros chicos por guion —
  pegar una columna ahí sería ambiguo) ni Clasificación (es un `<select>`, cuyo evento `paste` no
  es confiable entre navegadores).
- Si el pegado trae más de una columna (tabulador de por medio — se copió de más por error), solo
  se usa la PRIMERA columna de cada línea, en vez de fallar o mezclar columnas.
- Si faltan filas debajo para recibir todos los valores pegados, se agregan filas nuevas (vacías
  salvo el campo pegado) al final, en vez de perder los valores que no alcanzaron fila.
- Respeta el mismo candado de medidas ya fabricadas que `guardarListaProduccion()` — una fila con
  `fabricado > 0` no cambia su campo bloqueado por esta vía tampoco (se cuenta aparte y se avisa
  al final, en vez de dejarlo pasar en silencio o fallar a mitad del pegado); Cantidad respeta el
  mismo piso de lo ya fabricado que `_validarCantidadMinima()`. En Paneles, pegar Largo A/Largo B
  dispara la misma sincronización que su `oninput` normal (`_sincronizarLargosPanel()`), así que
  Dimensión queda consistente igual que si se hubiera escrito a mano.
- El evento `paste` burbujea desde el `<input>` hasta el contenedor de la tabla (que tiene su
  propio `onpaste` para el pegado de "todas las columnas juntas") — sin `event.stopPropagation()`
  los dos pegados correrían a la vez sobre el mismo portapapeles, duplicando filas.

Verificado con un arnés real — 15 aserciones en 2 tandas: pegar una columna de Ancho sobre 2 filas
existentes + 1 línea de más agrega una fila nueva; una fila con producción ya fabricada no cambia
su Ancho bloqueado; un pegado con tabulador de más solo toma la primera columna (Cuadro); Cantidad
pegada por debajo de lo fabricado se sube sola al piso; en una pieza cuchilla, pegar Largo A y
Largo B por separado deja la Dimensión recalculada al máximo de los dos; Observaciones también se
puede pegar por columna; un evento `paste` real (burbujeable, `ClipboardEvent`/`DataTransfer`)
disparado sobre el `<input>` de Ancho solo aplica el pegado por columna, sin disparar también el
pegado de todas las columnas del contenedor (sin filas duplicadas). Sin errores de consola.

### Reordenar Losas/Unidades a mano, con handle de arrastre (2026-11-10)

A pedido del usuario: *"en proyectos, en los listados de losas, demos la opción de poder
subirlas o bajarlas de acuerdo al orden que necesitemos darle (como lo hacemos con los costeos,
por ejemplo). adicional a esto... que al subir o bajar... en el orden del listado, se amarra
este orden para producción y despachos"* — mismo mecanismo EXACTO que ya usan Costeo de
Producto/Costos de Referencia/Maquinaria y Equipos (`_reordenarPorArrastre()`/
`_normalizarOrdenLista()`, genéricos en `js/config.js`), aplicado por primera vez a un listado
que vive DENTRO de un proyecto en particular, no a una lista plana global.

- **Campo `orden` nuevo en la Losa** — `_normalizarOrdenLista(LOSAS_PROYECTO)` lo rellena al
  cargar/recargar (`js/datos-realtime.js`, `cargarDatosSupabase()`/`recargarLosasProyectoRT()`,
  mismo patrón que `COSTEO_PRODUCTOS`/`MAQUINARIA_EQUIPOS`/`INSUMOS_COSTOS`); `guardarLosa()` lo
  preserva al editar una Losa existente (una Losa/Unidad nueva queda sin `orden` todavía, igual
  que un costeo nuevo, hasta la próxima normalización).
- **Por qué el reordenamiento opera sobre un SUBCONJUNTO, no sobre `LOSAS_PROYECTO` completo** —
  a diferencia de Costeo/Maquinaria/Costos de Referencia (listas planas globales),
  `LOSAS_PROYECTO` mezcla Losas de TODOS los proyectos a la vez. `soltarLosaSobreLosa()` arma
  `LOSAS_PROYECTO.filter(l => l.proyectoId === _PROYECTO_ACTIVO_ID)` y pasa ESE arreglo filtrado
  a `_reordenarPorArrastre()` — como el filtro no clona (son los mismos objetos), renumerar
  `orden` ahí ya actualiza los objetos reales dentro de `LOSAS_PROYECTO`, pero sin tocar ni
  mezclar el orden de Losas de OTROS proyectos.
- **"Se amarra para producción y despachos"** — `renderLosasProyecto()` es la ÚNICA función que
  arma esta tabla en los 3 modos (Lista/Producción/Despacho, alternados por `_MODO_FLUJO_LOSA`),
  así que un solo `.sort((a,b) => (a.orden ?? 0) - (b.orden ?? 0))` ahí basta para que el orden
  quede igual en los 3 — no hizo falta tocar nada más. El handle ☰ de arrastre solo se ofrece en
  modo Lista (Ingeniería decide el orden); Producción/Despacho lo heredan y lo muestran de solo
  lectura, mismo criterio ya aplicado al resto de esas 2 vistas (nunca tocan lo que define
  Ingeniería) — la celda del handle sigue presente en los 3 modos (vacía fuera de Lista) para que
  la tabla no cambie de columnas al cambiar de pestaña.

Verificado con un arnés real — 11 aserciones: el orden inicial respeta `orden` ascendente; el
handle de arrastre aparece en Lista; arrastrar la última Losa y soltarla sobre la primera deja el
orden correcto y renumera `orden` 0/1/2 de las 3 Losas del proyecto activo; una Losa de OTRO
proyecto no se toca (ni su `orden` ni se le manda un upsert de más — solo se persisten las 3
Losas realmente reordenadas); el mismo orden nuevo se ve igual en modo Producción y en modo
Despacho, y en ninguno de los 2 aparece el handle de arrastre (solo lectura); el `colspan` del
estado vacío quedó en 7 (columna nueva del handle incluida). Sin errores de consola.

### Bug: la fila de TOTALES de Paneles quedaba corrida 2 columnas (2026-11-13)

A pedido del usuario: *"en proyectos, los totales de las listas de paneles, no están alineados
con las columnas correspondientes, lo que confunde. organiza la alineación de los totales con las
columnas correspondientes"*.

`_pieTotalesHTML()` (la fila "📐 TOTALES" de Lista/Producción/Despacho, agregada el 2026-10-17)
calcula el `colspan` de su primera celda contando cuántas columnas hay ANTES de "Cantidad", para
que el resto de las celdas de total caigan justo debajo de "Cantidad"/"Long. total (m)"/"m²"/
"Peso (kg)". Esa cuenta solo conocía dos casos — Vigueta (3 columnas propias: Vigueta/Hilos Abajo/
Hilos Arriba) y "todo lo demás" (2 columnas: Ancho/Hilos, el caso de Prelosa/Placa Alveolar) — y
Paneles, agregado después (ver "4º sistema" más arriba), en realidad tiene 4 columnas propias
(Clasificación/Ancho/Largo A/Largo B), no 2. El `colspan` quedaba corto por 2, así que toda la
fila de totales se recorría 2 columnas a la izquierda: el total de unidades caía debajo de "Largo
A", el de longitud debajo de "Largo B", etc. — exactamente la confusión que reportó el usuario.
Los modales de Programar producción/despacho y el resumen por medidas ya tenían esta cuenta bien
hecha para Paneles (`colspanVacio`/`_cuadroDetalladoTheadHTML()`); solo faltaba actualizar esta
fila de totales de la Lista/Producción/Despacho de cada Losa.

- **`_pieTotalesHTML()`**: se agrega `const esPanel = _esSistemaPanel(l.sistema);` y el cálculo
  pasa de `4 + (esVigueta ? 3 : 2) + 1` a `4 + (esVigueta ? 3 : esPanel ? 4 : 2) + 1` — mismo
  patrón de 3 vías que ya usa el resto del archivo para distinguir Vigueta/Panel/el resto.

Verificado con un arnés real — 9 aserciones, sembrando una Unidad de Paneles con 2 filas (una
normal, una cuchilla): el total de "Cantidad" (15) cae exactamente debajo de la columna
"Cantidad" del encabezado (mismo índice de columna, no solo "se ve parecido"); el total de "Long.
total (m)" (45.00) cae debajo de "Long. total (m)"; el de "m²" y el de "Peso (kg)" igual, cada uno
debajo de su propia columna; de regresión, una Losa de Prelosa sigue alineando "Cantidad"
correctamente como antes del cambio. Sin errores de consola.

### Bug: pegar el bloque completo en Paneles solo pegaba la primera columna (2026-11-18)

A pedido del usuario: *"en proyectos, al ingresar listas nuevas, no me está funcionando bien la
opción de pegar por columnas... siempre la pega en la primera columna, y pega debajo de lo que
haya en la primera columna."*

Dos bugs reales distintos, ambos en el mismo flujo de pegado de una Unidad de Paneles:

1. **`onPasteFilasProduccion()`** (pegar el bloque completo contra el contenedor de la tabla,
   `_filaProduccionHTML()`/2026-10-18) nunca tuvo una rama para Paneles — solo conocía Vigueta y
   "todo lo demás" (el orden de columnas de Prelosa: Ancho/Hilos/Dimensión/Cantidad). Al pegar un
   bloque de Paneles ahí caía en esa rama genérica y mezclaba Clasificación/Ancho/Largo A/Largo B
   en los campos equivocados.
2. **El bug que describió el usuario, confirmado con un arnés real simulando el clic +
   pegado**: `onPasteColumnaFilaProduccion()` (el "pegar por columna" del 2026-11-10) está
   pensado para pegar UNA sola columna sobre un campo puntual. Si el portapapeles trae más de
   una columna (tabulador de por medio), se quedaba con la PRIMERA columna de cada línea y
   descartaba el resto en silencio — pensado originalmente solo como defensa contra "copiar una
   columna de más por accidente". El reflejo natural al pegar un Excel completo es pararse en la
   celda superior-izquierda del destino (acá, el campo Cuadro/N° Panel, la primera columna
   visible) y pegar TODO el bloque de una — exactamente lo que describió el usuario: todo caía
   en esa primera columna, y hacia abajo según cuántas filas traía el bloque, con el resto de
   columnas (Clasificación/Ancho/Largo A/Largo B) perdidas.

- **`onPasteFilasProduccion()`**: se agrega la rama de Paneles — Clasificación se resuelve por
  texto con `_claveClasificacionPanelDesdeTexto()` (nueva, busca por etiqueta sin importar
  mayúsculas/tildes, 'panel' si no matchea nada), Ancho/Largo A/Largo B se parsean directo,
  Cantidad siempre queda en 1 (Paneles no trae esa columna — ver nota en
  `guardarListaProduccion()`), y Dimensión se deriva después con `_sincronizarLargosPanel()` para
  cada fila nueva, igual que al escribirla a mano.
- **`onPasteColumnaFilaProduccion()`**: si el pegado trae tabuladores Y arrancó en el campo
  `cuadro`, ya no se recorta a una sola columna — se delega a la nueva
  **`_pegarBloqueColumnasAnclado(i, lineas, l)`**, que reparte TODAS las columnas del bloque
  (mismo criterio por sistema que `onPasteFilasProduccion()`) pero ANCLADAS en la fila donde se
  pegó — sobre filas existentes desde ahí hacia abajo, agregando filas nuevas al final si no
  alcanzan, en vez de ir todo al final de la lista sin importar dónde se pegó. Una fila con
  unidades ya fabricadas no se sobreescribe (mismo candado que el resto de las vías de carga). Un
  pegado multi-columna que arranca en un campo DISTINTO a Cuadro sigue con el comportamiento
  histórico (se queda solo con la primera columna) — ese caso es genuinamente ambiguo (no hay un
  ancla de columna clara) y no es el que reportó el usuario.

Verificado con un arnés real — reproduciendo primero el bug exacto (clic en Cuadro + pegar un
bloque de 2 filas × varias columnas) y confirmando que SÍ se perdían Ancho/Largo A/Largo B antes
del cambio; después del cambio, 16 aserciones: el bloque completo pegado sobre Cuadro reparte
Cuadro/Clasificación/Ancho/Largo A/Largo B en sus campos correctos para las 2 filas, con
Dimensión derivada bien (promedio para "Panel", máximo para "Dintel cuchilla") y Cantidad en 1;
el pegado de una sola columna (sin tabuladores) sobre Largo A sigue funcionando igual que antes,
sin tocar Cuadro; un pegado con 2 columnas sobre un campo distinto a Cuadro sigue tomando solo la
primera (regresión del comportamiento histórico); el pegado contra el contenedor completo
(`onPasteFilasProduccion()`) también reparte bien Paneles ahora; de regresión, el mismo bloque
pegado sobre una Losa de Vigueta sigue repartiendo Tipo de vigueta/Hilos Abajo/Hilos Arriba/
Dimensión/Cantidad sin cambios. Sin errores de consola.

### PDF de "Producción/Despacho Registrado" — lo FINALMENTE fabricado/despachado (2026-11-24)

A pedido del usuario, con una captura de las tarjetas "Despachos programados"/"Despachos
registrados": *"los detalles de lo fabricado o lo despachado, no son tan amigables. hagamos para
esto, un PDF igual al imprimible de programación de producción y despacho, con el resumen de lo
finalmente producido/despachado"*.

Hasta ahora "Producciones registradas"/"Despachos registrados" solo ofrecían "👁️ Detalle" — una
tabla plana en un modal (Cuadro/Ancho/Hilos/Largo/Programado/Real), sin membrete ni el RESUMEN
POR MEDIDAS agrupado que sí tiene el imprimible de "Programar producción/despacho". De hecho ese
mismo botón se LLAMÓ "🖨️ Formato" hasta el 2026-10-19 y se renombró a "Detalle" justamente porque
en ese momento no generaba ningún PDF (ver la nota junto a `renderProduccionRegistrada()`) — esto
construye el PDF que en ese momento no existía.

- **`_htmlProduccionRegistrada(l, p, sis, esVigueta, prog, lineas)`**/**`_htmlDespachoRegistrado(...)`**
  (nuevas, junto a `descargarPDFProgramacionProduccion()`/`descargarPDFProgramacionDespacho()`):
  copian CASI literal el HTML de `_htmlProgramacionProduccion()`/`_htmlProgramacionDespacho()`
  (mismo membrete, mismo `_resumenPorMedidasHTML()`, mismo cuadro detallado en 2 columnas, misma
  mecánica de "Descargar PDF"/"← Volver") — las diferencias: título "PRODUCCIÓN REGISTRADA"/
  "DESPACHO REGISTRADO" en vez de "PROGRAMACIÓN DE...", "Piezas fabricadas"/"Piezas despachadas"
  en vez de "Piezas a programar", y firmas "Reportado por"/"Verificado en planta" (Producción) o
  "Despachado por"/"Recibido por" (Despacho) en vez de "Programado por"/"Recibido en planta"/
  "Cargado por" — todas más propias de un registro de algo YA HECHO que de un plan. El Despacho
  Registrado agrega una 4ª casilla **Remisión** junto a Sistema/Piezas/Vehículo (el dato que de
  verdad identifica un despacho ya hecho, que la programación todavía no tiene).
- **La diferencia que de verdad importa**: `lineas` se arma con `cantidadReal` (lo que de verdad
  se cargó) en vez de `cantidadProgramada`, y descarta las líneas con `cantidadReal == null`
  (todavía sin cargar) — esas no son "lo producido/despachado". Si quedan líneas de la
  programación sin cargar, se avisa con una nota naranja ("⚠️ Quedan N fila(s)... no se incluyen
  en este resumen") en vez de dejarlo en silencio.
- **`imprimirProduccionRegistrada(id)`**/**`imprimirDespachoRegistrado(id)`**: mismo patrón que
  `imprimirProgramacionProduccionGuardada()`/`imprimirProgramacionDespachoGuardada()`, con un
  `alert()` si la programación todavía no tiene NINGUNA línea cargada (nada que imprimir).
- **`descargarPDFProduccionRegistrada()`**/**`descargarPDFDespachoRegistrado()`**: mismo
  `_descargarPDFConMembrete()` de siempre, con sus propios ids de contenedor (`prr-`/`pdr-` en
  vez de `pp-`/`pd-prog-`) para no chocar con los PDFs de "programación" si ambos se generan en
  la misma sesión.
- **Botón nuevo** "🖨️ Formato" agregado a las columnas de ACCIONES de "Producciones registradas"
  y "Despachos registrados" (`renderProduccionRegistrada()`/`renderDespachosRegistrados()`), al
  lado de "👁️ Detalle" — no lo reemplaza, por si se sigue usando.

Verificado con un arnés real — 19 aserciones: una programación con una fila ya cargada (8 de 10
piezas) y otra todavía pendiente genera un PDF que muestra "PRODUCCIÓN REGISTRADA", el tile
"Piezas fabricadas", la fila cargada con su cantidad REAL (8, no el 10 programado), la fila
pendiente NO aparece, y la nota de "Quedan 1 fila(s)... sin cargar" sí aparece; firmas y los ids
de botón/contenedor correctos; el botón "🖨️ Formato" aparece en la tarjeta con el `onclick`
correcto. Mismas aserciones del lado de Despacho, más Remisión ("7905") y Vehículo visibles, el
tile "Piezas despachadas" y el peso por fila presente, firmas "Despachado por"/"Recibido por". De
regresión: una programación sin NINGUNA línea cargada muestra la alerta en vez de imprimir vacío.
Sin errores de consola.

### Bug: avance real de producción sin registro en "Producciones registradas" (2026-11-25)

A pedido del usuario, con una captura de un proyecto real de Paneles: *"en este proyecto, tenemos
un avance en producción pero no me aparece el registro en producciones registradas... mira que
puede estar pasando."* La tabla principal mostraba 11 unidades fabricadas (de 81) en la fila de
TOTALES, pero TANTO "Producciones programadas" COMO "Producciones registradas" decían "no hay
nada todavía" — las dos tarjetas vacías a la vez, con avance real en la tabla.

Causa raíz: "Unidades fabricadas" en TOTALES se calcula sumando `fila.produccion[]` directo
(`_fabricadoFila()`), mientras que las dos tarjetas listan `_programacionesLosaActual` — dos
fuentes DISTINTAS que en el flujo normal siempre quedan sincronizadas entre sí (toda entrada de
`fila.produccion[]` lleva un `programacionId` que apunta a una programación real, puesto único y
exclusivamente por `guardarCargaProduccion()`). Pero `eliminarProgramacionProduccion()` (el
"🗑️ Borrar" de la tarjeta "Producciones PROGRAMADAS") nunca tocaba `fila.produccion[]` —
confiaba ciegamente en que una programación sin NADA cargado nunca llega a mostrarse ahí (la
tarjeta ya la filtra así), así que asumía que borrarla ahí nunca podía afectar producción ya
fabricada. Si por cualquier motivo esa separación se rompe aunque sea una vez — ej. una pestaña
con el render desactualizado tras cargar producción en otra — se puede terminar borrando desde
ese botón una programación que YA tenía cantidades cargadas, perdiendo el REGISTRO (la
programación) pero no el CRÉDITO (`fila.produccion[]` queda intacto, huérfano, sin que ninguna
programación lo respalde) — exactamente el síntoma reportado. Mismo riesgo exacto, espejado, del
lado de Despacho (`eliminarProgramacionDespacho()`/`_despachosLosaActual`).

- **Candado agregado** en `eliminarProgramacionProduccion()`/`eliminarProgramacionDespacho()`: si
  la programación que se intenta borrar desde "programada" SÍ tiene alguna línea con
  `cantidadReal != null`, ya no se borra en seco — se delega a
  `eliminarProduccionRegistrada()`/`eliminarDespachoRegistrado()` (el borrado correcto, que sí
  revierte el crédito), cerrando la puerta por la que se pudo perder el registro sin perder el
  avance.
- **`repararProduccionHuerfana()`**/**`repararDespachoHuerfano()`** (nuevas, recuperación para
  cuando esto ya pasó): buscan crédito sin programación que lo respalde — en Producción,
  agrupando `fila.produccion[]` por `programacionId` huérfano (o por fecha, si ni eso tenía) y
  reconstruyendo una programación nueva por grupo, reasignando ese id a las entradas afectadas;
  en Despacho, más simple, porque `_despachosLosaActual` (el libro real por remisión) ya trae
  todo lo necesario (remisión, fecha, líneas) — solo hace falta reconstruir la programación con
  el MISMO `despachoProgramadoId` como `id`, sin tocar el libro real para nada. Ninguna de las
  dos cambia ninguna cantidad ya fabricada/despachada — solo reconstruyen el registro que
  faltaba. Botón "🔧 ¿Hay avance sin registrar?" agregado al estado vacío de "Producciones
  registradas"/"Despachos registrados" (`renderProduccionRegistrada()`/
  `renderDespachosRegistrados()`), justo donde el usuario lo necesita.

Verificado con un arnés real — Producción (13 aserciones): sembrando 2 filas con
`fila.produccion[]` cargado (6 y 5 unidades, `programacionId` huérfano) y
`_programacionesLosaActual` vacío, reproduce el síntoma exacto (TOTALES=11 fabricadas, tarjeta
vacía con el botón de recuperación visible); `repararProduccionHuerfana()` reconstruye una
programación con las 2 líneas y 11 piezas en total, reasigna el `programacionId`, y la tarjeta ya
muestra la fila; correrlo de nuevo no encuentra nada (no-op); borrar desde "programada" una
programación con `cantidadReal` ya cargado dispara el `confirm()` de "producción registrada" (no
el de "programada"), la borra de verdad y revierte el crédito de esa fila. Despacho (11
aserciones): mismo patrón con `_despachosLosaActual` huérfano (remisión 9999, 7 unidades) y
`_despachosProgramadosLosaActual` vacío — la recuperación reutiliza el mismo id, la remisión
vuelve a aparecer en la tarjeta, y el candado de borrado funciona igual. Sin errores de consola.

## "Concreto a consumir" en Programar producción (2026-12-10)

El usuario, viendo que ya se calculaba una proyección de consumo de concreto en el Ajuste Diario
de Mezcla (ver `docs/modulos/calidad.md`), pidió lo mismo para Proyectos: *"como hacemos
programación de producción de prelosa/paneles/viguetas, deberíamos saber de acuerdo a dicha
programación, cuál sería el concreto a consumirse"*. De entrada pidió también vincular cada
producto del catálogo con su equivalente en Proyectos ("a la final son los mismos productos") —
ver `docs/modulos/catalogo-productos.md` para esa parte (`sistemaLosa`/`espesorCmLosa`/
`anchoLosa` en Producto + `_productoPorMedidasLosa()`).

**Decisiones confirmadas con el usuario antes de implementar**:
1. Solo hace falta el volumen TOTAL de concreto + su reparto en baches (igual que en Ajuste
   Diario) — no el desglose de materiales (cemento/agua/agregados), así que esto NO necesita
   resolver el Diseño de Mezcla ni el vínculo a Catálogo: el volumen sale 100% de la geometría
   que cada Losa ya guarda (ancho, dimensión, espesor), mismos campos que ya usa `_pesoFila()`
   para el peso.
2. **Vigueta y Bovedilla queda excluida.** El único dato que existe ahí ("Peso por metro
   lineal", `losa.pesoFactorKgM`) casi seguro incluye el acero de pretensado, no solo concreto —
   dividirlo entre la densidad del concreto daría un volumen inventado (sobreestimado), no uno
   real. Se deja dicho explícitamente en vez de mostrar un número que podría estar mal; se puede
   resolver después si se consigue el dato real de ficha técnica.

**`_volumenUnidadFila(fila, losa)`** (`js/losas-proyecto.js`, junto a `_pesoFila()`) — misma
fórmula geométrica que `_pesoFila()` (ancho en cm → m, × dimensión, × espesor en cm → m) pero
SIN el factor de densidad (el peso lo necesita, el volumen no) y sin multiplicar por cantidad —
eso lo hace quien la llame, con la cantidad que corresponda en cada caso. `null` para Vigueta y
Bovedilla.

**En vivo, dentro de "Programar producción"** — `_actualizarResumenBancosProgramar()` (el mismo
cuadro que ya mostraba el tope de bancos de Prelosa/Panel) se reestructuró: antes salía por
completo (`cont.innerHTML=''`) si el sistema no tenía tope de bancos configurado (`cfg` nulo,
el caso de Placa Alveolar); ahora el bloque de bancos y el bloque de volumen son independientes
— Placa Alveolar no tiene tope de bancos (sigue sin esa sección) pero SÍ tiene volumen
geométrico calculable, así que ahora sí muestra la tarjeta nueva "Concreto a consumir" con el
total en m³ y su reparto en baches. De paso, cada línea de ancho del cuadro de bancos (Prelosa/
Panel) ahora también muestra el nombre del producto del catálogo que coincide con ese ancho, si
hay uno configurado (`_productoPorMedidasLosa()`) — prueba visible de que el vínculo con
Catálogo funciona, sin tener que ir a revisarlo en otra pantalla.

**En el imprimible** (`_htmlProgramacionProduccion()`) — mismo cálculo, sumado sobre las
`lineas` ya resueltas (igual que el resto de esa función, nunca un valor guardado): una tarjeta
nueva "Concreto a consumir" junto a "Sistema"/"Piezas a programar" (el grid pasa de 2 a 3
columnas solo cuando aplica) y una línea con el reparto en baches debajo. En blanco para Vigueta
y Bovedilla — el imprimible queda exactamente igual que antes para ese sistema.

**`_textoRepartoBaches(volumenTotal)`** reutiliza tal cual `_repartoEnBaches()` y
`CAPACIDAD_MAXIMA_COCHADA_M3` ya definidos en `js/calidad-ajuste-mezcla.js` para la misma
proyección en Ajuste Diario — mismo criterio (0.70 m³ fijo en el código, no leído en vivo de
Maquinaria y Equipos, ver `docs/modulos/calidad.md`), sin duplicar esa lógica entre los dos
módulos.

Verificado con un arnés real — 32 aserciones (compartidas con la parte de Catálogo): guardar y
releer un producto con `sistemaLosa`/`espesorCmLosa`/`anchoLosa`; el bloque de medidas se oculta
para Vigueta; `_productoPorMedidasLosa()` resuelve bien (y no resuelve con otro ancho, ni para
Vigueta); `_volumenUnidadFila()` da el valor geométrico correcto para Prelosa/Panel/Placa
Alveolar y `null` para Vigueta; el modal real de "Programar producción" para una Losa de Prelosa
(30 unidades de ancho 60cm, espesor 5cm) muestra bancos + el nombre del producto que coincide +
"Concreto a consumir: 2.70 m³" + "3 baches de 0.70 m³ + 1 bache de 0.60 m³"; una Losa de Panel
(20 unidades) muestra bancos + volumen (1.20 m³); una Losa de Placa Alveolar (8 unidades) NO
muestra bancos pero SÍ muestra volumen (6.00 m³) — el caso que antes se perdía por el early
return; una Losa de Vigueta no muestra ningún bloque nuevo, ni en el resumen en vivo ni en el
imprimible (regresión, exactamente igual que antes de este cambio). Sin errores de consola.
