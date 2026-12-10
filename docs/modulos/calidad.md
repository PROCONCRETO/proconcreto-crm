# Módulo: Calidad

El más grande de la aplicación — control técnico de las mezclas de concreto.

## Archivos

- `js/calidad-mezclas.js` (732 líneas) — diseño de mezclas y control de ensayos
- `js/calidad-ajuste-mezcla.js` (674 líneas) — ajustes de mezcla
- `js/calidad-estadisticas.js` (462 líneas) — análisis estadístico
- `js/compresor-pdf.js` — comprime PDFs pesados (informes de laboratorio) en el navegador antes de subirlos
- `js/lector-informes.js` — lee el informe de laboratorio (PDF) en el navegador para autocompletar el modal de Ensayo

## Datos

- Tablas Supabase: `disenos_mezcla`, `ensayos_calidad`, `ajustes_mezcla`
- La tabla `no_conformidades` sigue existiendo en Supabase con sus datos intactos, pero la app ya no la consulta ni la muestra (ver nota de 2026-08-17 más abajo).
- Bucket de Supabase Storage: `laboratorio-pdf` (privado) — informes de laboratorio en PDF adjuntos a un Ensayo (ver más abajo)

## Pantallas

`diseno-mezcla`, `ajuste-mezcla`, `control-ensayos`, `analisis-estadistico`

## Diseño de Mezcla ↔ Costos de Referencia (2026-07-30)

Diseño de Mezcla y el módulo de Costeo (`docs/modulos/costeo.md`) ahora comparten el mismo catálogo de insumos, para poder costear un diseño más adelante — "las materias primas e insumos deberán hablarse entre ellos", a pedido del usuario.

- Cemento y Agua tienen un campo `<material>Producto` (`cementoProducto`, `aguaProducto`) que guarda el `nombre` del ítem real en `insumos_costos` (Costos de Referencia) que le da precio a ese material. Arena/Triturado Grueso y las Adiciones tienen su propio `producto` por fila (ver secciones siguientes). En el modal de Nuevo/Editar Diseño, la sección "MATERIALES POR M³" (solo Cemento y Agua) es una tabla con un `<select>` de "Producto" al lado de cada cantidad.
- **El picker de "Producto" está filtrado por rol, no muestra el catálogo completo** (corregido 2026-07-30 tras detectar que la primera versión mostraba TODOS los ítems de `insumos_costos` sin relación con la fila — ej. el picker de "Cemento" también ofrecía "Agua" o "Arena"). Cada ítem de Costos de Referencia tiene ahora un campo opcional `rolDiseno` (`'cemento'|'adicion'|'arena'|'grava'|'agua'|'aditivo'|''`), elegido en el modal Nuevo/Editar Ítem de esa pantalla ("Rol en Diseño de Mezcla"). `_opcionesProductoCatalogo(seleccionado, rol, tamano)` en `js/calidad-mezclas.js` filtra `INSUMOS_COSTOS` por `i.rolDiseno === rol` (y, para `grava`, además por `i.tamanoAgregado === tamano`) — así el picker de la fila "Cemento" solo ofrece ítems marcados con rol `cemento`, etc. Un ítem sin rol asignado (la mayoría de Insumos/CIF que no tienen nada que ver con mezcla, ej. "Ensayo de absorción") sigue viviendo normal en Costos de Referencia pero nunca aparece en ningún picker de Diseño de Mezcla.
- Cada aditivo (`{ tipo, producto, dosis }`) también tiene `producto` (filtrado por rol `'aditivo'`) — **`tipo`** (Superplastificante/Retardante/Acelerante) es la categoría funcional que usa Ajuste Diario para sumar dosis (`sumaPorTipo()`), no se puede volver un producto libre sin romper ese cálculo; **`producto`** es aparte, el ítem específico de Costos de Referencia (ej. "Sika Viscocrete 20") que le da precio a esa dosis.
- **`dosis` está en GRAMOS, no en kg (2026-08-25, a pedido del usuario)**: el campo decía "Dosis (kg o %)" pero el "%" nunca se implementó en ningún cálculo real (confirmado revisando `_pesoTotalMezclaM3()`/las 3 funciones de costeo — siempre tratan `dosis` como peso absoluto). En la práctica, los diseños ya guardados venían cargados en GRAMOS a pesar del rótulo "kg" (confirmado por el usuario con un PDF real de Formato de Producción: 91g/183g/730g/1096g, valores de dosis reales y sensatos, no fracciones de kg) — Ajuste Diario/Formato de Producción (`js/calidad-ajuste-mezcla.js`) ya mostraban esa misma cantidad como gramos sin convertir, así que ese lado siempre estuvo bien. El rótulo "kg" del campo era lo único que no coincidía con el dato real. Se corrigió solo el rótulo a "Dosis (g)" — **sin migrar ningún dato**, porque los diseños ya guardados ya estaban en gramos. El insumo se sigue comprando y registrando en Costos de Referencia en **kilogramos** (así lo vende el proveedor) — Costeo de Producto hace la conversión kg→g al calcular el costo (`_precioInsumoPorNombre(..., 'g')`, mismo mecanismo ya usado para el Agua m³→L, ver `docs/modulos/costeo.md`). **Este último era el bug real y consecuente**: antes de esta corrección, Costeo de Producto multiplicaba la dosis en gramos directo contra el precio en $/kg sin convertir, así que el costo del aditivo en cada producto quedaba **1000 veces más caro** de lo real — no al revés, como se pensó en un primer momento.
- **Regla dura al guardar** (`guardarDiseno()`): si un material, agregado, aditivo o adición tiene una cantidad/dosis mayor a 0, su "Producto" es obligatorio — si el producto que hace falta todavía no existe en Costos de Referencia (o existe pero no tiene el rol correcto asignado, así que no sale en el picker), el guardado se bloquea con un mensaje que dice exactamente cuál falta y dónde crearlo.
- **El Triturado Grueso (rol `grava`) no es un solo producto — cambia según su "Tamaño"** (3/8", 1/2", 3/4", 1"): son materias primas distintas, con precio distinto, así que un solo ítem de catálogo no alcanza. Se sembraron 4 ítems — `Triturado Grueso 3/8"`, `Triturado Grueso 1/2"`, `Triturado Grueso 3/4"`, `Triturado Grueso 1"` — cada uno con `rolDiseno: 'grava'` y `tamanoAgregado`. En Costos de Referencia, el campo "Tamaño máximo de agregado" del modal Ítem solo aparece (y es obligatorio) cuando el Rol elegido es "Triturado Grueso (grava)" (`_toggleTamanoAgregadoInsumo()`).

### Arena y Triturado Grueso son repetibles — `materiales.agregados[]` (2026-08-02)

El usuario notó, revisando el Excel real (`BD MEZCLA COLUMBIA`), que una misma mezcla a veces usa **más de un tipo de agregado a la vez** (ej. 8 MPa: Arena de Trituración 0,17 m³/m³ **y** Arena Gruesa 0,34 m³/m³, juntas) — el modelo anterior solo tenía un campo fijo `arena` y un campo fijo `grava` por diseño, no podía representar eso.

- **Cemento/Agua siguen siendo un solo material por diseño** (así vienen siempre en el Excel real) — sin cambios.
- **Arena y Triturado Grueso ahora viven en `materiales.agregados`**, una lista repetible (mismo patrón que `aditivos`): cada fila es `{ rolBase: 'arena'|'grava', producto, tamanoAgregado (solo grava), cantidad (kg, SH), volumen (m³, independiente del peso — ver abajo), absorcion (%) }`. En el modal de Diseño hay una sección "AGREGADOS" aparte (debajo de "MATERIALES POR M³"), con su propio "+ Agregar agregado" — cada fila elige Tipo (Arena/Triturado), y si es Triturado, su Tamaño (que filtra su propio picker de Producto, independiente de las demás filas).
- **Migración automática, sin tocar datos viejos**: `_normalizarDiseno(d)` en `js/calidad-mezclas.js` sintetiza `materiales.agregados` a partir de los campos viejos (`arena`/`arenaProducto`/`volumenArena`/`absorcionArena`, `grava`/`gravaProducto`/`volumenGrava`/`absorcionTriturado`) la primera vez que se lee un diseño guardado antes de este cambio — se aplica en `cargarDatosSupabase()` y `recargarDisenosRT()` (`js/datos-realtime.js`), así que todo el resto del código (este archivo, Ajuste Diario, Costeo de Producto) siempre puede asumir que `materiales.agregados` existe. Los diseños nuevos ya no escriben los campos viejos.
- **Volumen (m³), independiente del peso**: los agregados se compran por volumen en la región, no por peso — el campo `volumen` de cada fila (m³/m³, a mano, no calculado desde una densidad) es lo que usa Costeo de Producto para costear; el campo `cantidad` (kg, SH = Seco al Horno) es lo que sigue usando Ajuste Diario de Mezcla para la corrección de humedad. Costos de Referencia también se corrigió: los ítems de rol `arena`/`grava` tienen `unidad: 'm3'` (el Excel real los trae así — "ARENA DE TRITURACIÓN M3", "TRITURADO DE 3/8 M3").
- **Ajuste Diario de Mezcla SÍ se actualizó** (a diferencia de lo que decía esta sección antes de 2026-08-02): la tabla "CORRECCIÓN DE HUMEDAD DE AGREGADOS" ahora tiene una fila por cada agregado del diseño (no 2 fijas) — cada una con sus propias 3 pesadas del día (recipiente/húmedo/seco), su humedad, y su absorción/cantidad-diseño traídas del Diseño de Mezcla. El agua ajustada resta el aporte de humedad de **todas** las filas a la vez (antes solo sumaba arena+triturado). El Formato de Producción (PDF) imprime una fila de buggy por cada agregado, con el nombre real del producto. Ver `js/calidad-ajuste-mezcla.js` (`_normalizarAjuste()`, `renderAgregadosAjuste()`, `_recalcularAgregadoAjuste()`) — mismo criterio de migración automática que los diseños: un ajuste histórico guardado antes de este cambio se sigue viendo y editando igual, sin perder ni recalcular sus valores originales.

### Metacaolín es solo un ejemplo de Adición — `materiales.adiciones[]` (2026-08-02)

El usuario aclaró que "el metacaolín en realidad es una adición, y pueden existir más tipos (ej. puzolana, escoria, etc.)" — el campo fijo `metacaolin` no podía representar más de una adición cementante a la vez, igual que le pasaba a arena/grava.

- **`materiales.adiciones`** es una lista repetible, cada fila `{ producto, cantidad (kg/m³) }` — a diferencia de Aditivos, no tiene un campo `tipo` funcional: todas las adiciones se tratan igual (polvo cementante adicional), no hay una categoría downstream como Superplastificante/Acelerante que dependa de distinguirlas. En el modal de Diseño hay una sección "ADICIONES" aparte, después de "ADITIVOS", con su propio "+ Agregar adición".
- **`rolDiseno` del catálogo pasó de `'metacaolin'` a `'adicion'`** (más genérico) — el ítem real "Metacaolín" en Costos de Referencia se migró (`rolDiseno: 'adicion'`) para que siga apareciendo en el picker de Adiciones. El option del modal de Ítem ahora dice "Adición cementante (Metacaolín, Puzolana, Escoria...)".
- **Migración automática**: `_normalizarDiseno(d)` sintetiza `materiales.adiciones` a partir de los campos viejos `metacaolin`/`metacaolinProducto` la primera vez que se lee un diseño guardado antes de este cambio — mismo mecanismo y mismo lugar que la migración de `agregados`.
- **Costea por PESO, no por volumen** (como cemento — las adiciones se compran por peso, no como los agregados). `_pesoTotalMezclaM3()` y la Materia Prima de Costeo de Producto (`js/costeo-producto.js`) suman todas las filas de `adiciones`.
- **Ajuste Diario de Mezcla**: el campo "Adición" sigue siendo un solo total (no se desglosa por fila, a diferencia de Arena/Triturado) — no necesita corrección de humedad individual como los agregados, así que `cargarBaseDesdeDiseno()` simplemente suma la `cantidad` de todas las filas de `materiales.adiciones` del diseño.

**Capacidad de cochada de la mezcladora** (`maquinaria_equipos`, campo `capacidadCochadaM3`, en `js/costeo-maquinaria.js`): el volumen que mezcla una tanda de la mezcladora — dato de la **máquina**, no del diseño ni del producto (ej. "Mezcladora Columbia" = 0,6 m³). Solo aplica a mezcladoras; el resto de máquinas queda en 0. Sirve para que Costeo de Producto convierta un Diseño de Mezcla (dado por m³) a "por cochada" y saque cuántas unidades de producto rinde cada tanda — ver `docs/modulos/costeo.md`.

### Aditivos: ahora se digita el % de Cemento, no la Dosis (g) (2026-10-31)

A pedido del usuario: "los aditivos se calculan como un porcentaje de la cantidad de cemento que
se le aplica a la mezcla... modifiquemos la estructura... para que el valor a ingresar sea un
porcentaje, y al frente calcule la cantidad del aditivo" — hasta ahora la Dosis (g) se escribía
directo (ver bullet de arriba, 2026-08-25); ahora se escribe el **% de Cemento** y la pantalla
calcula sola la Dosis (g) al frente, en función del Cemento (kg) del mismo formulario.

- Cada fila de `materiales.aditivos[]` suma un campo nuevo, `pctCemento` — el `dosis` (gramos)
  que ya existía **sigue siendo lo único que lee el resto de la app** (`sumaPorTipo()` en Ajuste
  Diario, las 3 funciones de costeo en `costeo-producto.js`): se sigue calculando y guardando
  igual que antes, solo que ahora es un campo DERIVADO (`pctCemento / 100 * cemento_kg * 1000`),
  no el que se digita. Ese código no necesitó ningún cambio.
- `renderAditivosDiseno()` (`js/calidad-mezclas.js`) pinta el % como el `<input>` editable y la
  Dosis (g) como una celda de solo lectura calculada en vivo contra el Cemento (kg) del
  formulario — cambiar el Cemento (nuevo `oninput` en `m-diseno-cemento`) recalcula la Dosis de
  TODOS los aditivos sin tocar sus %, porque el % es lo que de verdad se conserva al variar la
  mezcla. `guardarDiseno()` recalcula `dosis` de cada fila justo antes de guardar, con el Cemento
  final del formulario — la validación de "producto obligatorio" ahora mira `pctCemento > 0`, no
  `dosis > 0` (para que siga disparando aunque el Cemento esté en 0 momentáneamente).
- **No se alteró ningún diseño ya creado**: `_normalizarDiseno()` (mismo lugar que ya migraba
  `agregados`/`adiciones` de formatos viejos) backfillea `pctCemento` en memoria, al cargar, SOLO
  si el aditivo no lo tiene todavía — derivándolo de la `dosis` y el Cemento que YA tenía ese
  diseño (`pctCemento = dosis_g / (cemento_kg × 1000) × 100`). Así, un diseño guardado antes de
  este cambio muestra el % que reproduce EXACTAMENTE su dosis de siempre, sin que nadie tenga
  que volver a digitar nada — el backfill es perezoso (en memoria), igual que ya documentaba
  "Orden manual" más abajo para `orden`; el primer guardado real de cada diseño es el que
  persiste `pctCemento` en Supabase por primera vez.
- Verificado con un arnés real: un diseño sembrado con `dosis: 3500` (g) y `cemento: 350` (kg),
  SIN `pctCemento`, al pasar por `_normalizarDiseno()` queda en `pctCemento: 1` (1% de 350 kg =
  3.500 g, exacto); al abrir "Editar" y guardar sin tocar nada, la Dosis sigue en 3500 g. Subir
  el % a 1.5 sin cambiar el Cemento calcula 5.250 g en vivo antes de guardar, y guarda `dosis:
  5250`. Cambiar el Cemento a 400 kg con el % en 1 recalcula la Dosis mostrada a 4.000 g, sin
  tocar el %. Un aditivo con % > 0 y sin Producto bloquea el guardado con el mismo mensaje que
  antes. Sin errores de consola.

### "Pigmento" como categoría más de "Tipo de aditivo" (2026-11-03)

Reporte del usuario: creó un pigmento como Materia Prima en Costos de Referencia con "Rol en
Diseño de Mezcla" = Aditivo, pero al ir a usarlo en un Diseño de Mezcla "no aparece dentro de
las opciones" — resultó ser que el selector que miraba era **"Tipo de aditivo"** (el de la
izquierda, Superplastificante/Retardante/Acelerante), no "Producto (Costos de Referencia)" (el
de la derecha, que sí lee el catálogo y ya mostraba el pigmento correctamente — verificado con
un arnés real antes de tocar nada). "Tipo" es la categoría FUNCIONAL que usa Ajuste Diario de
Mezcla para sumar dosis (`sumaPorTipo()`), así que hasta ahora era una lista cerrada de 3
opciones fijas, sin relación con el catálogo de Costos de Referencia.

- `renderAditivosDiseno()` (`js/calidad-mezclas.js`) suma **Pigmento** como 4ª opción fija del
  `<select>` de Tipo. No participa de ningún `sumaPorTipo()` (no es algo que Ajuste Diario
  necesite corregir como un plastificante/acelerante), así que agregarla no le cambia nada a ese
  cálculo ni a los diseños ya guardados con los 3 tipos de siempre.
- Verificado con un arnés real: se sembró un Pigmento en `INSUMOS_COSTOS` con `rolDiseno:
  'aditivo'`; al agregar una fila de Aditivo en un Diseño de Mezcla nuevo, "Pigmento" aparece y
  queda seleccionable en "Tipo de aditivo" junto a los 3 de siempre; guardar con Tipo=Pigmento y
  reabrir para editar conserva el Tipo; la Dosis (g) se sigue calculando bien desde el % de
  Cemento igual que con cualquier otro tipo. Sin errores de consola.

### "Duplicar" un Diseño de Mezcla (2026-11-03)

Caso de uso: variantes del mismo diseño base que solo cambian por un aditivo agregado — ej. un
mismo bloque que viene en 3 colores, cada color siendo el mismo diseño más un pigmento distinto
como aditivo. En vez de modelar esto como un "diseño padre + variantes" (que hubiera obligado a
tocar cada sitio que lee `DISENOS_MEZCLA` para resolver la herencia), se resolvió con la misma
idea que ya existía en Costeo de Producto: **"Duplicar" crea un diseño nuevo e independiente**,
precargado con todo el de origen — el usuario solo agrega el pigmento como una fila más de
Aditivos (con su % de Cemento) y ajusta el Nombre.

- Botón nuevo (📋) junto a "Editar"/🗑️ en cada fila de la tabla de Diseños de Mezcla.
- `duplicarDiseno(id)` reutiliza `editarDiseno(id)` para precargar el modal completo (agregados,
  aditivos con su `pctCemento`, adiciones, materiales, todo) y solo corrige dos campos: el `id`
  queda vacío (para que `guardarDiseno()` cree un registro NUEVO en vez de reemplazar el de
  origen) y el Código se recalcula con `siguienteCodigoDiseno()` — a diferencia de Costeo de
  Producto (donde el campo que se limpia es el Producto, elegido de un desplegable), el Código
  de un diseño es texto libre y único, así que dejarlo igual al de origen hubiera disparado la
  alerta de colisión al guardar.
- El diseño de origen queda intacto: no se le manda ningún `upsert`, solo se guarda el nuevo.
  La copia arranca con su propio historial de revisiones vacío y su propio `creadoPor`/`creadoEn`
  (no hereda los del origen), igual que cualquier diseño nuevo.
- Verificado con un arnés real: se sembró un diseño "DM-001" con cemento/agua/agregados/un
  aditivo con `pctCemento`; "Duplicar" deja el id vacío, sugiere el código "DM-002", copia
  nombre/cemento/agregados/aditivos y el título del modal dice "basado en DM-001"; tras cambiar
  el Nombre y guardar, quedan 2 diseños (el original intacto con su código y nombre de siempre,
  la copia con el nombre nuevo y el aditivo copiado) y se mandó exactamente un `upsert` a
  Supabase, con el `id` de la copia — nunca el del origen. Sin errores de consola.

### Orden manual de los diseños (2026-08-27)

A pedido del usuario ("permite que pueda subir o bajar diseños de mezcla para darle el orden que necesite"): mismo patrón de arrastre ya usado en Costeo de Producto/Costos de Referencia/Maquinaria (ver `docs/modulos/costeo.md`, "Reordenamiento manual") — handle `☰` a la izquierda de cada fila (`iniciarArrastreDiseno`/`terminarArrastreDiseno`/`permitirSoltarDiseno`/`quitarResaltadoSoltarDiseno`/`soltarDisenoSobreDiseno` en `js/calidad-mezclas.js`), reordena vía el helper genérico `_reordenarPorArrastre()` (`js/config.js`), clave por `id`. Reemplaza el orden anterior (más reciente primero, por `creadoEn`) — `DISENOS_MEZCLA` ahora llega ordenado por `orden` desde la carga (`_normalizarOrdenLista()`, ver `js/datos-realtime.js`, en `cargarDatosSupabase()` y `recargarDisenosRT()`). El reordenamiento se aplica sobre `DISENOS_MEZCLA` completo, no la vista filtrada por el buscador, así que sigue siendo consistente aunque haya una búsqueda activa. Verificado ejecutando el flujo real (no solo revisión de código): con diseños sin `orden` previo, `_normalizarOrdenLista()` los numera en orden de llegada; arrastrar uno y soltarlo sobre otro reordena `DISENOS_MEZCLA` correctamente, renumera `orden` de todo el arreglo y guarda los 3 registros afectados en Supabase, con la vista reflejando el nuevo orden tras volver a renderizar.

### Renombrar el código de un diseño se cascadea a todo lo que lo referencia (2026-08-27)

El diseño en sí se guarda con un `id` estable (`disenos_mezcla`, `onConflict: 'id'`) — renombrar su `codigo` no lo duplica ni lo pierde. El problema es que **otras 3 partes de la app guardan una copia fija del código como referencia**, no un enlace vivo por `id`, y ninguna se actualizaba sola al renombrar (pregunta real del usuario: "si le cambio el nombre al código de los diseños de mezcla, me altera algo?" — sí, y bastante):

- **Costeo de Producto** (`costeo_productos.disenoMezclaCodigo`) — `calcularCosteoProducto()` busca el diseño por ese código en cada cálculo (`DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo)`). Sin el rename en cascada, un código huérfano hace que `diseno` salga `undefined` y `m = diseno?.materiales || {}` — la Materia Prima del costeo (cemento, agua, agregados, aditivos) se cae a $0 **en silencio**, sin ninguna advertencia en la lista principal.
- **Productos del catálogo** (`productos.diseno_mezcla`) — usado para filtrar qué productos son "compatibles" con un diseño en Ajuste Diario (`PRODUCTOS.filter(p => p.disenoMezcla === disenoActual)`); con el código huérfano, ese filtro deja de encontrar productos.
- **Calidad** (`ensayos_calidad.disenoCodigo`, `ajustes_mezcla.disenoCodigo`) — registros históricos pierden el enlace al diseño: el nombre/resistencia deja de mostrarse junto a ensayos/ajustes viejos, y `_proximaRevisionDiseno()`/`_segmentoRevisionDiseno()` (qué versión de la receta estaba vigente en esa fecha, usado en Análisis Estadístico) deja de coincidir.

**Arreglo, en `guardarDiseno()` (`js/calidad-mezclas.js`)**:
- **Choque de código**: si el código nuevo ya lo usa OTRO diseño (comparando por `id`, no por el mismo registro que se está editando), se bloquea con alert antes de guardar nada — no existía ninguna validación de unicidad de código antes de esto.
- **Detección de rename**: si `existente.codigo !== codigo` (edición de un diseño que ya existía), se cuentan las referencias actuales al código viejo en las 4 tablas. Si hay alguna, se pide confirmación explícita con el detalle ("Esto también actualizará N costeos de producto, M productos del catálogo..."); si el usuario cancela, **no se guarda nada, ni siquiera el diseño mismo** (aborta todo el `guardarDiseno()`).
- **`_renombrarCodigoDiseno(codigoViejo, codigoNuevo, afectados)`**: recorre las 4 listas ya filtradas, reasigna el campo de código en cada registro y hace upsert a su tabla correspondiente (`costeo_productos`, `productos`, `ensayos_calidad`, `ajustes_mezcla`). Se llama **antes** de `_revisarImpactoPrecios()` (el mecanismo existente de "Impacto en el catálogo", ver `docs/modulos/costeo.md`) — así, cuando ese impacto recalcula cada costeo afectado, ya encuentra el diseño con el código nuevo y el costo sale igual que antes (un rename puro no debería mover ningún precio); si se hiciera al revés, el impacto vería costeos con el código todavía huérfano y mostraría una caída de precio falsa.
- Verificado ejecutando `guardarDiseno()` real (no solo revisión de código) contra 3 escenarios: rename confirmado (las 4 referencias + el diseño mismo quedan actualizados, exactamente 5 upserts a las 5 tablas correctas, sin duplicar el diseño), choque de código bloqueado (sin upserts, sin cambios), y rename cancelado en el aviso de impacto (nada se guarda, ni siquiera el diseño).

## Producto → Diseño de Mezcla en Ajuste Diario, y "NINGÚN PRODUCTO ASOCIADO"

El campo "Producto a fabricar" (`#m-ajuste-producto`, texto libre + `<datalist>` —
`poblarDatalistProductos()`) determina normalmente, en automático, qué Diseño de Mezcla aplica:
al elegir un producto real del catálogo, `cargarDesdeProducto()` lee `producto.disenoMezcla` y
autocompleta el `<select id="m-ajuste-diseno">`, que por eso vive **deshabilitado** (etiqueta
"(automático)") — nunca se elige a mano, solo se ve lo que trajo el producto.

**"NINGÚN PRODUCTO ASOCIADO"** (2026-10-20, a pedido del usuario: "incluyamos un 'producto' como
NINGÚN PRODUCTO ASOCIADO, el cual me permita ver el desplegable de diseños de mezcla y escoger
el que se necesite") — un valor especial más en el mismo `<datalist>`
(`PRODUCTO_NINGUNO_AJUSTE`, no es un producto real, no vive en `PRODUCTOS`), para ajustes que no
van atados a ningún producto comercial (ej. pruebas de diseño, calibración). Al escribirlo,
`cargarDesdeProducto()` toma una rama aparte: **habilita** el select de Diseño (ya viene
poblado con todos los diseños activos desde que se abrió el modal, `poblarSelectDisenos()`) y lo
deja vacío, para que la persona elija uno a mano — el `onchange` del select
(`cargarBaseDesdeDiseno();renderProductosAdicionalesAjuste()`, agregado en esta misma vuelta,
antes no existía porque el select nunca se tocaba a mano) carga sus materiales base igual que lo
haría un producto real. Elegir cualquier producto REAL después vuelve a deshabilitar el select
y a cargarlo en automático — el código ya hacía esto, solo faltaba el camino de ida y vuelta
para la opción especial. `abrirModalAjusteMezcla()` (Nuevo Ajuste) siempre fuerza el select
deshabilitado al abrir, por si el modal había quedado habilitado de una edición cancelada antes.

- **Guardado** (`guardarAjusteMezcla()`): la validación de campos obligatorios ya no exige un
  producto REAL, acepta también `PRODUCTO_NINGUNO_AJUSTE`; sigue exigiendo que haya ALGÚN
  Diseño de Mezcla elegido (mensaje distinto según el caso: "no tiene un Diseño de Mezcla
  asignado" para un producto real sin asignar, "Elige un Diseño de Mezcla antes de guardar" para
  la opción especial). Se guarda `productoCodigo: null, productoNombre: null,
  sinProductoAsociado: true` — ya existían varios lugares que leen `a.productoNombre`/
  `a.productoCodigo` con `|| ''`/`?.`/`if (a.productoNombre)` (la lista, el PDF de Formato de
  Producción, Estadísticas), así que todos muestran "—"/vacío sin cambios adicionales.
- **Edición** (`editarAjusteMezcla()`): si `a.sinProductoAsociado`, el campo de producto vuelve
  a mostrar el texto especial y el select de Diseño queda habilitado con el valor guardado — en
  vez de intentar re-derivar nada desde `PRODUCTOS` (que nunca tendrá una entrada para este
  caso).
- El fondo gris fijo del select (`style="background:#F7FAFC"` inline) pasó a una regla CSS
  `#m-ajuste-diseno:disabled` (`css/estilos.css`) — habilitado ahora se ve como cualquier otro
  campo editable, en vez de seguir pareciendo bloqueado.

## Cliente → Proyecto en Ajuste Diario

El Proyecto (principal y de cada cliente adicional) ya no se escribe a mano — es un `<select>` que solo se habilita y se llena con los proyectos registrados para el cliente que esté en el campo Cliente en ese momento (`cliente.proyectos`, ver "+ Agregar proyecto" en el modal de Cliente, `docs/modulos/cotizador-crm.md`). Si el cliente no coincide con ninguno real, o no tiene proyectos registrados, el desplegable queda deshabilitado con un mensaje explicando por qué. `poblarSelectProyectosDeCliente()` en `js/calidad-ajuste-mezcla.js` es el helper compartido — Logística usa el mismo (ver `docs/modulos/logistica.md`), para que "Proyecto" se llame igual en toda la app y no queden nombres distintos para la misma obra según el módulo donde se haya escrito. `_alCambiarClienteAjuste()` (principal) y `_alCambiarClienteAdicionalAjuste()` (clientes adicionales) limpian el proyecto elegido cuando el cliente de esa fila cambia.

## Buscador de Cliente (Ajuste Diario)

El campo Cliente (principal y de cada cliente adicional) usa un buscador propio con resultados en un desplegable flotante (`filtrarClienteAjuste()`/`elegirClienteAjuste()` para el principal, `filtrarClienteAdicionalAjuste(i)`/`elegirClienteAdicionalAjuste(i, nombre)` por fila adicional, en `js/calidad-ajuste-mezcla.js`) — filtra por coincidencia de texto en cualquier parte del nombre (`.includes()`), no solo desde el inicio. Reemplaza al `<datalist>` nativo del navegador, que en la práctica filtraba de forma inconsistente entre navegadores y en muchos casos solo buscaba desde el inicio del nombre (bug real reportado por el usuario). Mismo patrón ya usado para el buscador de producto y para el buscador de Cliente en Logística (`docs/modulos/logistica.md`).

## Filtros del histórico (Ajuste Diario y Control de Ensayos)

Ambas pantallas comparten el mismo patrón de filtros para encontrar registros del histórico: búsqueda de texto libre + desplegables de Cliente / Proyecto / Resistencia (tipo de mezcla), poblados dinámicamente solo con los valores que de verdad aparecen en los datos (no una lista fija). En Ajuste Diario: `_clientesProyectosAjuste()`, `poblarFiltrosAjustesLista()`, `_ajustesFiltrados()` (`js/calidad-ajuste-mezcla.js`). En Control de Ensayos: `_clientesProyectosEnsayo()`, `poblarFiltrosEnsayosLista()`, `_ensayosFiltrados()` (`js/calidad-mezclas.js`) — este último agrega también un filtro de Estado (En curado/Cumple/No cumple) y el botón "Imprimir Reporte", que Ajuste Diario no tiene.

## Informe de laboratorio adjunto (Control de Ensayos)

Cada día se ajusta la mezcla por humedad (Ajuste Diario) y a ese ajuste se le asigna un lote de cilindros (N° de cilindro); ese lote es el que se ensaya y sobre el que el laboratorio (campo "Laboratorio" del ensayo: CONSUAS INGENIERÍA, ASPRECON INGENIERÍA, o interno) manda su informe en PDF. Por eso el PDF se adjunta en el modal de **Nuevo/Editar Ensayo**, ligado siempre a ese N° de cilindro — no en Materia Prima, que es sobre insumos (cemento, arena, etc.), un concepto distinto.

- **Compresión automática por tamaño**: si el PDF pesa más de 300 KB (`_PDF_COMPRESION_UMBRAL` en `js/compresor-pdf.js`), se re-renderiza en el navegador a ~200 dpi y se reconstruye como JPEG al 20% de calidad (`_comprimirPdf()`) — esos valores se probaron a mano contra PDFs reales de laboratorio antes de fijarlos: bajar la resolución de más difumina texto/tablas, pero la calidad JPEG sí se puede bajar bastante en un documento de fondo blanco con texto negro sin que se note. Si el PDF ya es liviano (por debajo del umbral — típicamente el de un laboratorio que entrega el informe nativo, no escaneado), se sube tal cual.
- **Dónde se guarda**: bucket privado `laboratorio-pdf` en Supabase Storage (no público — solo usuarios autenticados de la app pueden subir/ver/borrar, mismas policies que el resto de la app). El registro de `ensayos_calidad` solo guarda la referencia (`pdfPath`, `pdfNombre`), no el archivo. Para verlo se genera una URL firmada de una hora (`_abrirPdfStorage()`), no un link público directo.
- **Nombre de archivo saneado**: Supabase Storage rechaza rutas con espacios, tildes u otros caracteres fuera de ASCII básico ("Invalid key") — `_sanearNombreArchivo()` en `js/compresor-pdf.js` arma la ruta interna sin esos caracteres; el nombre que ve el usuario (`pdfNombre`) sigue siendo el original tal como se subió.
- **Sin duplicados cuando un informe cubre varios cilindros**: un mismo PDF de laboratorio a veces reporta varios cilindros a la vez. Al elegir el archivo, se calcula su huella SHA-256 (`_hashArchivo()`) y se compara contra `pdfHash` de los demás ensayos ya guardados — si coincide, ese ensayo reutiliza la misma copia en Storage (mismo `pdfPath`) en vez de subir un duplicado; la zona de subida lo marca como "🔗 mismo informe que el ensayo ENS-00XX, no se duplica". Como varios ensayos pueden compartir el mismo archivo, `eliminarEnsayo()` solo borra el PDF de Storage si ningún otro ensayo lo sigue referenciando.
- **Cuándo se sube de verdad**: el archivo se procesa (comprime o no) apenas se elige, pero la subida real a Storage ocurre recién al hacer clic en "Guardar" (`guardarEnsayo()`, ahora async) — así no quedan archivos huérfanos en Storage si se cancela el modal sin guardar. Al eliminar un ensayo también se borra su PDF de Storage.
- Un botón "📄 Ver PDF" aparece en la fila de la tabla de Control de Ensayos cuando el registro tiene uno adjunto.
- **Descarga masiva**: el botón "📦 Descargar informes" (junto a "🖨️ Imprimir Reporte") arma un .zip con los informes de TODOS los ensayos que cumplen los filtros activos (Cliente/Proyecto/Resistencia/Estado/búsqueda) — pensado para bajar de una vez, por ejemplo, todos los informes de un proyecto o de un diseño de mezcla puntual. Usa JSZip (CDN) para armar el .zip en el navegador; cada ensayo sin informe adjunto se omite en silencio (`descargarInformesZip()` en `js/calidad-mezclas.js`).
- **Lectura automática del informe** (`js/lector-informes.js`, mismo principio que el lector de RUT — todo en el navegador, nunca se sube el PDF crudo a ningún lado más que a Storage): requiere elegir el **N° de Cilindro primero** — a propósito, así el lector no tiene que adivinar a cuál de las muestras del PDF corresponde este ensayo (un informe puede cubrir varios cilindros a la vez). Al soltar el archivo, busca dentro del PDF la fila de ESE cilindro puntual y autocompleta: Laboratorio (por la marca del membrete/pie — hoy reconoce ASPRECON y CONSUAS, cada uno con su propio extractor en `_EXTRACTORES_INFORME` porque el formato de tabla es distinto), Fecha de ensayo y las resistencias por probeta (agrega un resultado nuevo a "Resultados por edad"), y Observaciones (solo ASPRECON trae códigos de probeta reconocibles tipo "T2-21, T2-22..."; en CONSUAS queda vacío). Si el informe cubre otro cilindro también, se repite el proceso en un ensayo nuevo con el mismo PDF — no se duplica en Storage (ver deduplicación arriba).
- **Bloqueo si el cilindro no está en el informe**: antes de comprimir/subir nada, se verifica que el N° de Cilindro elegido aparezca en el PDF (`_cilindroEnInforme()`) — si no aparece, se muestra "⚠️ No encontramos el cilindro... no se puede adjuntar este archivo a este ensayo" y la subida se cancela por completo (no se sube a Storage), para no adjuntar por error el informe de un cilindro distinto. Este chequeo es independiente de qué tan bien se logren leer los demás datos (fecha/resistencias) — si el cilindro SÍ aparece pero la lectura de esos datos falla, la subida continúa igual, solo que sin autocompletar.
- **Bug real en informes ASPRECON con más de un cilindro (reportado 2026-08-25, corregido en `_extractorAsprecon()`)**: cuando un mismo PDF trae varias muestras, la última probeta de la muestra ANTERIOR podía colarse como si fuera la primera probeta de la muestra ACTUAL, desplazando la 3ra probeta real hacia afuera — el promedio quedaba mal (usuario: "toma el ultimo del anterior y coge solo los dos primeros del cilindro"). Confirmado corriendo el parser real contra un informe real de 2 muestras (1668-148, cilindros 1515 y 1517): la búsqueda de la 1ra probeta miraba hasta 5 líneas hacia atrás del cilindro **en orden de la más vieja a la más nueva**, y la última probeta de 1515 caía justo 1 línea antes de la 1ra probeta real de 1517 — se topaba primero con la intrusa. Corrección: la búsqueda hacia atrás ahora va de la línea más CERCANA al cilindro hacia la más lejana, y se detiene en el primer match (el más cercano) — así nunca alcanza a cruzar a la muestra anterior. La búsqueda hacia adelante no cambió (ya iba de más cercano a más lejano). Validado con el informe real: antes daba `[39.0 (de 1515), 41.6, 43.0]` para el cilindro 1517 (perdiendo su 3ra probeta real, 42.7); después da `[41.6, 43.0, 42.7]`, igual a la ficha.

## Control de Ensayos como vista de cilindros, no solo de ensayos (2026-08-12 / 2026-08-13)

**Orden de la lista**: por `cilindroNo` descendente (el consecutivo más reciente primero), no por la fecha del ensayo — la fecha es cuándo se rompió el cilindro, no cuándo se fundió, así que dos cilindros fundidos seguidos pueden romperse en fechas muy distintas según la edad de ensayo (3/7/28 días) y quedaban desordenados en la lista.

**`_cilindrosConEstado()` es la fuente única de la pantalla** (resumen y tabla) — antes se basaba solo en `ENSAYOS_CALIDAD`, así que un cilindro recién fundido sin ensayo creado todavía no aparecía en ningún lado. Ahora recorre `AJUSTES_MEZCLA` (todo lo que se fundió, la fuente real de qué cilindros existen) y para cada uno:

- Si ya tiene un Ensayo de Calidad creado (cruce por `cilindroNo`), su estado sale de `calcularEstadoEnsayo()` de siempre (En curado/Cumple/No cumple) — esa función no se tocó.
- Si **no** tiene ensayo creado, es una fila "virtual" (`_virtual: true`) armada a partir de su Ajuste Diario, y su estado depende de la **edad real** del cilindro (`_diasDesdeFecha(a.fecha)`, hoy − fecha fundida): **menos de 28 días → "En curado"** (normal, todavía no le toca romperse a los 28 días — antes esto contaba 0 porque "En curado" solo miraba ensayos ya creados sin resultado); **28 días o más → "Sin ensayo"** (a esa edad ya debería tener mínimo un ensayo creado, a pedido del usuario 2026-08-13).

**5 tarjetas del resumen, todas filtros clickeables** (mismo patrón que Centro de Costos › Productos, `js/catalogo.js`) sobre el mismo `<select id="filtro-estado-ensayo">` que ya existía (ahora con una 4ta opción, "Sin ensayo"): **En curado**, **Cumple**, **No cumple**, **⚠️ Cilindros sin ensayo** y **Totalidad cilindros** (`_filtroEnsayosTodos()`, limpia todos los filtros para ver la lista completa sin restricciones). Un clic en una tarjeta de estado (`_filtroEnsayosEstado(estado)`) selecciona ese valor en el `<select>` (o lo quita si ya estaba seleccionado); se pinta en su color sólido mientras está activa. Como "Sin ensayo" es ahora un valor de estado más, no necesita un modo aparte — se filtra exactamente igual que los otros tres.

Las filas virtuales comparten las mismas columnas de la tabla (cilindro, fecha, diseño, elemento, objetivo), con opacidad reducida para diferenciarlas a simple vista, y como única acción un botón **"✏️ Crear ensayo"** (en vez de Ver PDF/Editar/Eliminar, que no aplican sin un ensayo real) — `crearEnsayoDesdeCilindro()` abre "Nuevo Ensayo" con ese cilindro ya elegido y sus datos arrastrados del Ajuste Diario, igual que si se hubiera buscado el cilindro a mano en el formulario. Esto aplica tanto a cilindros "En curado" (por si se quiere registrar una rotura temprana, ej. 7 días, antes de los 28) como a los "Sin ensayo".

## Materia Prima, Trazabilidad, No Conformidades y Certificados eran una sola pantalla activa (2026-08-17)

Las 4 pantallas del subnav de Calidad (🧱 Materia Prima, 🔗 Trazabilidad, ⚠️ No Conformidades, 📋 Certificados) vivían todas en un único archivo, `js/calidad-trazabilidad.js`, aunque solo **Materia Prima** estaba realmente en uso — a pedido del usuario ("eliminemos estas ventanas de la ventana de calidad, que no están siendo utilizadas... conservemos la ventana de materia prima") se eliminaron las otras 3 y se dejó solo Materia Prima.

- **Se quitó de la app**: las pantallas `pantalla-trazabilidad`, `pantalla-no-conformidades` y `pantalla-certificados-calidad`, sus botones del subnav, el modal `modal-nc`, y todo su código (`buscarTrazabilidad()`, `renderNoConformidades()`/`abrirModalNC()`/`editarNC()`/`guardarNC()`/`eliminarNC()`/`siguienteNumeroNC()`, `renderCertificadosCalidad()`/`verCertificadoCalidad()`/`descargarCertificadoCalidad()`) — recuperable solo desde el historial de git si hiciera falta en el futuro.
- **Materia Prima se movió a su propio archivo**, `js/calidad-materia-prima.js`, sin ningún cambio de lógica (mismo CRUD contra la tabla `materia_prima`). **Nota (2026-08-19): la pantalla Materia Prima en sí se movió de Calidad a Producción** (`js/produccion-materia-prima.js`), ver `docs/modulos/produccion.md` — esta sección queda como registro histórico de por qué el archivo se llamó así.
- **La tabla Supabase `no_conformidades` y sus datos NO se tocaron** — a propósito, siguiendo el criterio de no borrar datos sin confirmación explícita del usuario. Solo se quitó el código que la leía/mostraba (`recargarNCRT()`, la suscripción realtime, la carga en `cargarDatosSupabase()`). Si algún día se necesita recuperar esos datos, siguen intactos en Supabase.
- Trazabilidad y Certificados no tenían tabla propia — solo leían `ENSAYOS_CALIDAD`/`DISENOS_MEZCLA`/`ORDENES`/`AJUSTES_MEZCLA`, así que no queda ningún dato huérfano por su eliminación.

## Qué hace

Gestiona el diseño técnico de cada mezcla de concreto, sus ajustes y los ensayos de calidad (resistencia, etc.). El registro de materia prima recibida vive ahora en Producción — ver `docs/modulos/produccion.md`.

### Confirmación antes de borrar (2026-11-04)

A pedido del usuario, tras un incidente real en Proyectos donde se borró una fila sin ningún
aviso ("abramos una ventana de confirmación a todas las opciones que tenemos de borrar en el
ProSuite") — se auditaron todos los botones de borrar/quitar de la app; los que ya tenían
`confirm()` (Diseño de Mezcla, Ensayo, Ajuste Diario) quedaron igual. Se le agregó `confirm()` a
los que NO lo tenían, todos filas sueltas dentro de un formulario en edición (Agregado, Adición,
Aditivo de un Diseño de Mezcla; Resultado de ensayo; Cliente/Producto adicional de un Ajuste
Diario) y al informe de laboratorio adjunto (`quitarPdfLaboratorio()` — solo pregunta si de
verdad hay algo adjunto que perder). Verificado con un arnés real — cada función respeta
`confirm()=false` (no quita nada) y `confirm()=true` (sí quita), sin errores de consola.

### Bug: el Diseño de Mezcla asignado a un producto no se arrastraba en Ajuste Diario (2026-11-05)

Reportado por el usuario: *"le asigné un diseño de mezcla a un tubo, de 31 MPa plástico. cuando
abro el ajuste de diseño por humedad, no me está arrastrando el diseño de mezcla asignado."*

**Causa real**: el selector de Producto de Ajuste Diario (`#m-ajuste-producto`) es un `<input>`
de texto libre con `<datalist>` (no un `<select>`, porque el catálogo tiene demasiados productos)
— `poblarDatalistProductos()` armaba cada `<option value="${_textoProducto(p)}">` con el código y
el nombre del producto **sin escapar**. Muchos Tubo llevan el diámetro en pulgadas DENTRO del
nombre con el símbolo `"` (ej. `Tubo Carretero 36" Clase II Pared B`, ya en el catálogo base) —
esa comilla cerraba el atributo `value="..."` a mitad de camino, así que la opción real del
navegador quedaba TRUNCADA justo ahí. Al elegir esa opción, el campo de texto terminaba con el
nombre incompleto, que ya nunca coincide con `_textoProducto(p)` tal cual lo compara
`_productoDesdeTextoAjuste()` — el producto "no se encontraba", y `cargarDesdeProducto()` limpiaba
todos los campos en silencio (sin ningún aviso) en vez de traer su Diseño de Mezcla. Mismo
problema, mismo motivo, en el datalist de "Producto adicional" (`renderProductosAdicionalesAjuste()`)
y en el `value` del propio `<input>` de cada producto adicional ya elegido.

**Corrección**: los 3 puntos envuelven el texto con `_esc()` (mismo helper ya usado en el resto
del archivo para este propósito) antes de ponerlo en un atributo `value="..."` —
`poblarDatalistProductos()`, el datalist de productos adicionales, y el `value` del `<input>` de
cada producto adicional ya elegido. El bug no era exclusivo de Tubos ni de este producto puntual:
cualquier producto con una comilla (`"`) en su nombre quedaba con el mismo problema.

Verificado con un arnés real — 10 aserciones: con un producto Tubo cuyo nombre incluye `"`, la
opción del datalist ahora trae el texto completo (antes se cortaba en la comilla); al elegirlo,
`cargarDesdeProducto()` encuentra el producto, NO muestra el alert de "sin diseño asignado", y SÍ
arrastra el Diseño de Mezcla completo (código, resistencia, tamaño máximo, cemento, agregados);
un producto sin caracteres especiales sigue funcionando igual que antes (regresión). Sin errores
de consola.

### Análisis Estadístico: edades de 1 y 2 días (2026-12-02)

El filtro "Edad de análisis" de Análisis Estadístico (`#est-filtro-edad`,
`js/calidad-estadisticas.js`) solo ofrecía 3/7/14/28 días. El usuario pidió habilitar también 1 y
2 días — edades que ya se podían registrar en Control de Ensayos (la `edad` de cada resultado se
calcula sola a partir de las fechas reales, `_calcularEdadEnsayo()`, no viene de una lista fija),
pero no se podían analizar estadísticamente porque el selector no las ofrecía.

**Cambios**:
- `cotizaciones.html`: nuevas opciones `<option value="1">1 día</option>` y
  `<option value="2">2 días</option>` en `#est-filtro-edad`.
- `js/calidad-estadisticas.js` (`renderAnalisisEstadistico()`): la tolerancia de emparejamiento
  (`_resultadoAEdad(ensayo, edadObjetivo, tolerancia)`) era fija en 3 días para cualquier edad
  objetivo — razonable para 7/14/28 (absorbe que el laboratorio rompa un cilindro un par de días
  tarde por un fin de semana), pero a 1 o 2 días esa misma tolerancia alcanzaba a tomar el
  resultado de un ensayo que en realidad solo tiene resistencia a 3 días y mostrarlo como si fuera
  de 1 o 2. Ahora la tolerancia es `0` (coincidencia exacta) cuando la edad objetivo es 1 o 2 días,
  y se mantiene en `3` para el resto — sin cambiar el comportamiento ya existente a 3/7/14/28 días.

Verificado con un arnés real — 8 aserciones con 3 ensayos de prueba (uno con resultado real a 1
día, otro con resultado real a 2 días, otro sin ninguno de los dos): el filtro "1 día" trae solo
el ensayo con resultado real a 1 día (no "roba" el de 3 días del ensayo que no tiene 1 día); el
filtro "2 días" trae solo el que tiene resultado real a 2 días; los filtros "3 días" y "28 días"
siguen trayendo exactamente los mismos ensayos que antes del cambio (regresión, incluido el caso
preexistente de que un resultado a 2 días pueda calificar como "3 días" por quedar dentro de la
tolerancia — comportamiento sin cambios, no introducido por este fix). Sin errores de consola.

### Ajuste Diario: proyección de consumo de concreto y reparto en baches (2026-12-09)

El usuario pidió, en el Formato de Producción del Ajuste Diario (`verFormatoProduccionAjuste()`,
`js/calidad-ajuste-mezcla.js`), agregar la proyección de cuánto concreto se va a consumir y cómo
se reparte en baches de mezcladora (el más grande que se fabrica hoy es de 0.7 m³). Pidió primero
revisar la estructura de datos existente (Diseño de Mezcla, Costeo de Producto, Catálogo,
programaciones de bancos de pretensado de Proyectos) para saber qué información hacía falta.

**Hallazgo clave**: el Ajuste Diario (`AJUSTES_MEZCLA`) ya guarda el producto a fabricar y su
Diseño de Mezcla, pero no guardaba ninguna cantidad — no había de dónde sacar un volumen total
proyectado. El Costeo de Producto sí tiene, para cada producto, el volumen de concreto por unidad
(`rendimiento.volumenUnidadM3`, persistido en Reforzado/Pretensado/Elemento Simple; derivado al
vuelo en Vibrocompactado vía `_volumenUnidadM3Costeo()`) — pero esa pieza nunca estaba conectada
con "cuántas unidades se van a producir". Las Losas/bancos de pretensado de Proyectos (Prelosa,
Vigueta y Bovedilla, Placa Alveolar) se descartaron como fuente: son puramente geométricas, sin
ningún vínculo a un Diseño de Mezcla ni a un Producto del catálogo.

**Decisión** (confirmada con el usuario): se agrega un campo nuevo "Cantidad a producir" al
Ajuste Diario — no se intenta derivar la cantidad de otro lado del sistema. El volumen máximo de
bache (`CAPACIDAD_MAXIMA_COCHADA_M3 = 0.7`) queda como constante fija en el código, no leída en
vivo de Maquinaria y Equipos — el usuario confirmó que ese campo (`capacidadCochadaM3`) no
siempre está diligenciado ahí todavía; se ajusta a mano el día que entre una mezcladora más
grande.

**Cambios**:
- `cotizaciones.html` (`#modal-ajuste-mezcla`): nueva columna "Cantidad a producir" junto al
  producto principal (`#m-ajuste-cantidad` + `#m-ajuste-cantidad-unidad`, este último muestra
  "unidades" o "metros lineales" según el tipo de estructura del Costeo del producto elegido) y
  junto a cada producto adicional (un mismo lote a veces alimenta varios moldes a la vez, cada
  uno con su propia cantidad).
- `js/calidad-ajuste-mezcla.js`:
  - `_productosAdicionalesAjuste` pasa de ser un array de texto a un array de objetos
    `{texto, cantidad}` — ajustados `renderProductosAdicionalesAjuste()`,
    `agregarProductoAdicionalAjuste()`, `editarAjusteMezcla()` y el loop de
    `guardarAjusteMezcla()` que los resuelve contra el catálogo.
  - `_unidadCantidadProducto(codigo)` / `_actualizarUnidadCantidadAjuste()`: resuelven si la
    cantidad de un producto se mide en unidades o en metros lineales (Pretensado mide el
    concreto por metro lineal de banco, no por pieza) — se llama cada vez que cambia el producto
    elegido (`cargarDesdeProducto()`).
  - `_volumenUnidadM3DelProducto(codigo)`: busca el Costeo del producto y reutiliza
    `_volumenUnidadM3Costeo()` (ya existente en `costeo-producto.js`, mismo cálculo que usan los
    dashboards de Producción) — no se duplica esa lógica.
  - `_proyeccionVolumenAjuste(a)`: suma, para el producto principal + cada adicional con
    cantidad > 0, `cantidad × volumen por unidad` de su Costeo. Un producto sin Costeo calculado
    queda en el detalle con `volumen: null` (se lista, no bloquea, no suma al total).
  - `_repartoEnBaches(volumenTotal)`: reparte el total en baches llenos de
    `CAPACIDAD_MAXIMA_COCHADA_M3` + un resto parcial.
  - `_bloqueProyeccionFormatoProduccion(a)`: HTML de la nueva sección "PROYECCIÓN DE CONSUMO DE
    CONCRETO" (cantidad y volumen por producto, volumen total, reparto en baches) — devuelve
    `null` si no hay ninguna cantidad digitada, para que un Ajuste guardado antes de este cambio
    imprima exactamente igual que antes. Se inserta en `verFormatoProduccionAjuste()`, antes de
    las 8 tablas de referencia por volumen (0.05 a 0.70 m³) que ya existían — esas no se tocan,
    siguen sirviendo para leer la dosificación de cualquier tamaño de bache.
  - `guardarAjusteMezcla()`: persiste `cantidadProducto` en el ajuste y `cantidad` en cada
    producto adicional resuelto.

Verificado con un arnés real — 19 aserciones: resolución de unidad (unidades/metros lineales)
por tipo de estructura; volumen por unidad calculado desde Costeos de Vibrocompactado y
Pretensado de prueba; proyección total correcta con producto principal + adicional (1.3 m³) y su
reparto en baches (1 bache de 0.70 + 1 bache de 0.60); un Ajuste sin cantidad digitada no genera
bloque de proyección (`null`); el imprimible real muestra la sección completa para un Ajuste con
cantidad y la omite por completo para uno sin ella (regresión); cambiar de producto en el
formulario actualiza en vivo la etiqueta de unidad; guardar persiste correctamente la cantidad
del producto principal y del adicional. Sin errores de consola.
