# Módulo: Centro de Costos

Módulo nuevo (2026-07-26), construido a partir del Excel real "COSTOS MAESTRO 2026_V2" que ya usaba la empresa. Se está armando por partes — este archivo se actualiza a medida que se agregan las siguientes pantallas (Listado de Insumos/Materias Primas, Amortización de Maquinaria y Equipos, Costeo de Producto).

**Nombre visible "Centro de Costos" desde 2026-08-02** (antes "Costeo" — el id interno del módulo (`activarModulo('costeo')`), el id del subnav (`subnav-costeo`) y el nombre de este archivo siguen igual, mismo criterio que el rótulo "Niveles Salariales"/"Costos de Referencia"). El mismo día, la pantalla **Productos** (antes su propio módulo de nivel superior, botón "📦 Productos" aparte en la barra principal) se movió a ser la **primera subventana** de Centro de Costos — es la pantalla por defecto al entrar al módulo. El id de la pantalla (`pantalla-productos`) y el archivo (`js/catalogo.js`, `renderProductosAdmin()`) no cambiaron, solo cómo se llega ahí: antes `activarModulo('productos')`, ahora `ir('productos')` dentro del subnav de Costeo.

## Archivos

- `js/costeo-mano-obra.js` — costo de mano de obra por clase salarial + cuadrillas productivas.
- `sql/2026-07-26_costeo_mano_obra.sql` — DDL de las tablas nuevas. **Hay que correrlo una sola vez** en el SQL Editor de Supabase antes de que esta pantalla pueda guardar datos (yo no tengo acceso para crear tablas).
- `js/costeo-maquinaria.js` — amortización de maquinaria y equipos.
- `sql/2026-07-29_costeo_maquinaria.sql` — DDL de la tabla `maquinaria_equipos`. **Hay que correrlo una sola vez** en el SQL Editor de Supabase (elegir "Run without RLS", igual que el resto de tablas de la app) antes de que esta pantalla pueda guardar datos.
- `js/costeo-referencia.js` — Costos de Referencia (unifica Cuadrillas + Maquinaria + Materias Primas + Insumos/CIF).
- `sql/2026-07-30_lista_referencia_costos.sql` — DDL de la tabla `insumos_costos`. **Hay que correrlo una sola vez** en el SQL Editor de Supabase (elegir "Run without RLS") antes de que esta pantalla pueda guardar Materias Primas/Insumos.
- `js/costeo-producto.js` — Costeo de Producto (combina Diseño de Mezcla + Maquinaria + Cuadrillas + Costos de Referencia en el costo por unidad de un producto terminado).
- `sql/2026-08-02_costeo_producto.sql` — DDL de la tabla `costeo_productos`. **Hay que correrlo una sola vez** en el SQL Editor de Supabase (elegir "Run without RLS") antes de que esta pantalla pueda guardar costeos.
- `sql/2026-08-04_rls_centro_costos.sql` — cierra el "Run without RLS" de arriba: activa RLS en las 6 tablas del módulo. **Hay que correrlo una sola vez** en Supabase — ver sección "Acceso restringido" más abajo.

## Acceso restringido (2026-08-04)

A pedido del usuario ("me preocupa que entren personas y nos puedan alterar la estructura"), Centro de Costos es el único módulo de la app con control de acceso. Solo 3 correos pueden entrar: Jose Pablo Escobar (Gerente Técnico), Ana María Mazuera (Coordinadora Técnica) y Jaime Eduardo Franco (Jefe de Producción) — el resto de cuentas del equipo (Comercial, Logística, Calidad) siguen usando el resto de la app sin verse afectadas.

Dos capas:
- **UI** (`_esUsuarioCentroCostos()`/`_EMAILS_CENTRO_COSTOS` en `js/config.js`): oculta el botón "💰 Centro de Costos" del nav y bloquea `activarModulo('costeo')` y `ir(pantalla)` para las 5 pantallas del módulo si el correo no está en la lista. Es solo conveniencia de interfaz, no seguridad real — se evade fácil desde la consola del navegador.
- **RLS en Supabase** (`sql/2026-08-04_rls_centro_costos.sql`) — la protección real. Hasta este cambio, las 6 tablas del módulo se crearon con "Run without RLS" (ver DDLs arriba), lo que significa que cualquiera con la anon key pública (visible en el código fuente de la página) podía leer y **escribir** ahí directo vía la API REST de Supabase, sin siquiera iniciar sesión. Ahora: lectura abierta a cualquier autenticado (la necesitan otras pantallas, ej. Diseño de Mezcla lee `insumos_costos` para su selector de materiales), escritura (insert/update/delete) solo para los 3 correos, vía la función `es_usuario_centro_costos()`.

Para agregar o quitar a alguien, hay que actualizar **ambos lados**: la lista `_EMAILS_CENTRO_COSTOS` en `js/config.js` y la función SQL `es_usuario_centro_costos()` (basta con correr de nuevo ese `CREATE OR REPLACE FUNCTION`, no hace falta repetir las políticas).

## Pantallas (`ir()` en `navegacion.js`, módulo `costeo`)

- `productos` — **Productos** (catálogo — código, precio de lista/mínimo, Diseño de Mezcla asignado). Primera subventana del módulo, y la que se muestra por defecto al entrar a Centro de Costos.
- `costeo-mo` — Costo de Mano de Obra (Niveles Salariales + Cuadrillas Productivas).
- `costeo-maquinaria` — Amortización de Maquinaria y Equipos.
- `costeo-referencia` — **Costos de Referencia** (nombre visible desde 2026-07-30; antes "Lista de Referencia de Costos" — solo cambió el rótulo, el id de la pantalla, el archivo `costeo-referencia.js` y el nombre de tabla `insumos_costos` siguen igual).
- `costeo-producto` — **Costeo de Producto** (lista + un solo modal, ver más abajo).

## Datos

Tablas Supabase nuevas (patrón `datos` JSONB, igual al resto de la app):

- `parametros_mo`: **un solo registro** (`id = 1` fijo). Guarda los valores que cambian con la ley — S.M.M.L.V., subsidio de transporte, días laborados al año y horas semanales (para el valor/día y valor/hora, ver más abajo), y los % de prestaciones sociales/seguridad social/parafiscales (cesantía, intereses cesantía, prima, pensión, salud, ARL, SENA, caja de compensación — **no** vacaciones, ver más abajo por qué), más la lista de ítems de dotación (nombre, valor unitario, cantidad/año — igual para todas las clases, ver más abajo).
- `clases_salariales`: una fila por clase (`nombre` único, ej. "Clase 1 (Ayudante)"), con `multiplicador` (múltiplo del S.M.M.L.V.) y `aplicaSubsidioTransporte` (booleano, por si algún día se agrega una clase que gane más de 2 S.M.M.L.V. y no le aplique).
- `cuadrillas_productivas`: una fila por cuadrilla (`nombre` único, ej. "Cuadrilla Tipo 3: 1 Oficial + 3 Ayudantes"), con `roles: [{ rol, personas, clase }]` — `personas` puede ser fraccionaria (ej. 0.1 para un supervisor compartido entre varias cuadrillas).
- `maquinaria_equipos`: una fila por máquina/equipo (`nombre` único, ej. "Máquina Columbia"), con `valorCompra`, `unidadUso` (desplegable cerrado, no texto libre — ver más abajo), `baseVidaUtil` (`'anos'` o `'usos'`), `vidaUtilAnos` + `capacidadAnual` (si `baseVidaUtil` es `'anos'`) o `usosTotal` (si es `'usos'`), `rescatePct`, `mantenimientoPct`.
- `insumos_costos`: una fila por Materia Prima o Insumo/CIF (`nombre` único, ej. "Cemento Estructural Granel"), con `categoria` (`'materia_prima'` o `'insumo_cif'`), `rolDiseno` (opcional — `'cemento'|'adicion'|'arena'|'grava'|'agua'|'aditivo'|''`, ver más abajo por qué), `unidad`, `valorUnitario`, `aplicaIva` (booleano, IVA 19%), `transporteIncluido` (booleano) + `transporteAdicional` (solo si no está incluido). **Solo** guarda Materias Primas/Insumos — Mano de Obra y Maquinaria NO se duplican aquí, se leen en vivo de sus propias tablas (ver Costos de Referencia más abajo).
- `costeo_productos`: llave natural = `producto_codigo` (código del catálogo, un costeo por producto). `datos` guarda `productoCodigo`/`productoNombre` (denormalizados, para no depender de un lookup al catálogo en la lista), `tipoEstructura` (`'vibrocompactado'|'pretensado'|'pretensado_moldeado'|'reforzado'`), `disenoMezclaCodigo`, `rendimiento: { pesoUnidadKg, ciclosDia, unidadesCiclo, unidadesBache, unidadesEstiba }`, `maquinas: [{ nombre }]`, `manoObra: [{ nombre }]`, `insumos: [{ nombre, cantidad, reparto: 'estiba'|'dia' }]`, `pctDesperdicio`, `pctHerramientaMenor`. Ver detalle completo más abajo.

## Fórmula de costo real de una clase salarial (`calcularCosteoClase()`)

Basada en la fórmula del Excel original (`MOD`), verificada al peso contra sus valores reales, con un ajuste deliberado en el divisor del valor/día (ver más abajo, decisión del 2026-07-26, ya no es una réplica literal del Excel en ese punto):

- `A` = S.M.M.L.V. × multiplicador (mensual); anual = A × 12.
- `B` = subsidio de transporte (mensual, si `aplicaSubsidioTransporte`); mismo valor para toda clase que lo tenga.
- `C` = A + B (mensual); anual = C × 12.
- `D` (base seguridad social y parafiscales) = A anual — **no** incluye el subsidio de transporte.
- `E` (base cesantía) = C anual — **sí** incluye el subsidio de transporte.
- Cesantía anual = E × (días cesantía / 365). Intereses sobre cesantía = Cesantía × %. Prima = C mensual × %.
- Dotación anual = suma de (valor unitario × cantidad/año) de `parametros_mo.dotacion` — **simplificación**: en el Excel original la cantidad de cada ítem de dotación variaba un poco por clase (ej. más pares de guantes para las clases más operativas); aquí se dejó un solo valor de cantidad por ítem, igual para todas las clases, para no tener que mantener una matriz ítem×clase por una diferencia de menos del 1% del costo total. Si en algún momento se necesita esa precisión, se puede agregar cantidad por clase. La tabla se llama "Dotación y otros gastos" en la pantalla (antes "Dotación (anual, igual para todas las clases)"). La columna de nombre (`Ítem`) ya no es editable directamente en la tabla — queda fija una vez creado el ítem; `agregarDotacionMO()` pide el nombre por `prompt()` al agregar uno nuevo. Tampoco hay botón para eliminar un ítem desde la interfaz (se quitó junto con el nombre editable y el checkbox de días laborados, 2026-07-29) — para renombrar/eliminar un ítem hay que editar el dato directamente (JS o Supabase).
  - Un ítem de dotación con `usarDiasLaborados: true` en sus datos (ej. "Transporte especial para trabajadores") no escribe su cantidad/año a mano: se iguala a `parametros_mo.diasLaboradosAno` **sin** restar el ajuste por ausentismo, porque son costos fijos que se pagan aunque el trabajador falte (el bus/ruta se paga igual haya o no incapacidades) — se ve en la tabla como un campo gris, no editable. Este campo ya no tiene un checkbox en la interfaz para activarlo/desactivarlo (se quitó por pedido del usuario, 2026-07-29) — para marcar un ítem nuevo con esta bandera hay que editar el dato directamente (JS o Supabase). Ver `_cantidadAnualDotacion()`.
- Pensión, Salud, ARL, Aporte ordinario (SENA), Subsidio familiar (caja de compensación) = D × su % respectivo.
- **Valor real anual = C anual + cesantía + intereses cesantía + prima + dotación + seguridad social + parafiscales.** Mensual = anual/12. Semana = anual/52. **Hora = valor/día ÷ (horas semanales / 5)** — ver más abajo por qué hora se deriva del día y no de un divisor semanal fijo, y por qué mes/semana sí quedan como divisores fijos.
- **Valor/día = valor real anual / días laborados netos**, donde días laborados netos = `parametros_mo.diasLaboradosAno` (220 por defecto — días realmente trabajados al año, después de descontar sábados, domingos, festivos, días de vacaciones y por certificado de votación) **menos** `parametros_mo.ausentismoDias` (9 por defecto — ajuste por incapacidades, calamidades y permisos), con un piso de 1 día (`_diasLaboradosNeto()`). Antes del 2026-07-26 el divisor era "días hábiles del mes" (20) aplicado al valor mensual; se cambió a un divisor anual real a pedido del usuario. El campo "Días laborados netos" se muestra en vivo en Parámetros generales (`_actualizarDiasNetosMO()`) y en el resumen del discriminado de cada clase, para que quede claro qué número se está usando de verdad.

### Por qué "hora" se deriva del día real, pero "mes"/"semana"/"año" no (decisión 2026-08-02)

El usuario detectó un bug real: al subir `diasLaboradosAno` de 226 a 245 (más días laborados debería, intuitivamente, **bajar** el costo por unidad de tiempo), el **valor/hora subía** en vez de bajar. Causa: `valorRealHora` salía de `anual ÷ 52 semanas ÷ 42 horas` — un divisor que asumía que **todas** las 52 semanas del año tienen las 42 horas completas trabajadas, sin restar festivos/vacaciones/ausentismo. Ese supuesto es falso (y además totalmente ajeno a `diasLaboradosAno`), mientras que el ítem de dotación "Transporte especial para trabajadores" (`usarDiasLaborados: true`) sí sube con `diasLaboradosAno` — así que subir ese parámetro subía el numerador (vía dotación) sin que el divisor de hora reaccionara nunca, dando un resultado contraintuitivo.

**La corrección (solo a "hora"):** `horasPorDiaLaborado = horasSemanales ÷ 5` (42÷5 = 8,4 horas/día); `valorRealHora = valorRealDiario ÷ horasPorDiaLaborado`. Como `valorRealDiario` ya divide por los días laborados **netos** reales, la hora queda amarrada al mismo ajuste — si el día baja, la hora baja con él, siempre en la misma dirección. `_totalCuadrilla()` en el mismo archivo tiene la misma corrección, para que Cuadrillas y Niveles Salariales sigan cuadrando entre sí.

**Por qué "semana" (`anual/52`) y "mes" (`anual/12`) NO se tocaron** — primer intento del 2026-08-02 sí las cambió (semana = día×5) por el mismo razonamiento que hora, pero el usuario preguntó directamente "¿por qué esta lógica no aplica al mes?" y, al revisarlo con cuidado, la respuesta reveló que **también sobraba el cambio en semana**: 12 meses y 52 semanas al año son **hechos calendario fijos**, no techos teóricos — a diferencia de "42 horas cada semana" (que sí es una suposición falsa, porque un festivo o una ausencia quita horas reales de esa semana), no existe un concepto de "meses laborados netos" o "semanas laboradas netas": el salario y las prestaciones se siguen devengando esos días (son festivos **pagados**, no días sin sueldo), así que `anual/12` y `anual/52` ya son, sin corrección, el costo real de tener a la persona empleada ese mes/esa semana. El error de la fórmula vieja de hora no estaba en las "52 semanas" (esas sí son reales) — estaba en asumirles 42 horas completas a cada una.

### Por qué Vacaciones no se modela como concepto de costo (decisión final, verificada con flujo de caja real)

Este punto se discutió varias veces antes de asentarse (incluso se llegó a implementar "sí súmalo" e "inclúyelo pero solo informativo" en el camino) — vale la pena dejar la razón completa por escrito para no volver a darle vueltas. `parametros_mo` ya **no tiene** un campo de % de vacaciones, y `calcularCosteoClase()` no calcula ningún valor de vacaciones — se quitó del todo, no solo de la suma.

El salario que un empleado devenga durante sus 15 días hábiles de vacaciones **no es plata extra**: es el mismo salario mensual de siempre (el salario se paga igual los 12 meses del año, haya o no vacaciones dentro de ese mes) — a diferencia de la Prima o la Cesantía, que sí son pagos adicionales reales exigidos por ley. La plata real que la empresa gasta al año en un empleado es exactamente: salario + subsidio transporte + cesantía + intereses + prima + dotación + seguridad social + parafiscales — ni un peso más ni uno menos.

El renglón "Vacaciones" del Excel original (A mensual × 50%) era un parche para compensar que su propio divisor ("20 días hábiles del mes", equivalente a 240 días/año) **no restaba los días de vacaciones** de los días disponibles para repartir el costo — sin ese parche, dividir por un divisor inflado habría subestimado el costo real por día. Ahora que el divisor `diasLaboradosAno` (220) sí resta los días de vacaciones de verdad, ese parche ya no hace falta: sumarlo aparte (aunque fuera solo como referencia informativa) y también restar esos días del divisor invitaba a confusión sobre si se estaba cobrando el mismo efecto dos veces, así que se quitó por completo del modelo. (Verificación numérica: para la Clase 1 del Excel original, el gasto real anual sin ningún renglón de vacaciones es $37.532.945 — sumarle igual un renglón de "vacaciones" de $875.500 habría inflado el total a $38.408.445, que no es plata que la empresa realmente desembolse.)

## Discriminado de costos (botón ➕ en cada clase)

Modal con cada concepto de costo (salario, subsidio, cesantía, intereses, prima, dotación, pensión, salud, ARL, parafiscales) y **dos lecturas de porcentaje** lado a lado: "% del costo" (sobre el costo real total = 100%) y "% del salario" (sobre el salario base = 100%, muestra el sobrecosto que agrega cada concepto por encima del sueldo — el total da el factor prestacional real, ~170-180% del salario).

## Cuadrillas productivas

Cada cuadrilla suma, para cada rol, `personas × valorRealMensual` de la clase asignada a ese rol — igual que `CAP.MO` en el Excel (ej. una cuadrilla de "1 Oficial + 3 Ayudantes" también reparte fracciones de Almacenista/Supervisor compartidas). La tabla muestra HORA/DÍA/SEMANA/MES/AÑO igual que Niveles Salariales, con los mismos criterios (`_totalCuadrilla()`: anual = mensual×12, diario = anual/`_diasLaboradosNeto()`, semanal = anual/52 [unidad calendario real, sin cambios], hora = diario/(horas semanales/5) [derivada del día real, ver "Por qué hora se deriva del día" más abajo]) — ya no muestra la columna de roles (se quitó por pedido del usuario, 2026-07-29, no se consideraba relevante en esa tabla; el detalle de roles sigue estando en el modal de editar cuadrilla).

**Discriminado de cuadrilla (botón ➕, 2026-08-02)**: igual que el ➕ de Niveles Salariales pero por rol en vez de por concepto de costo — `abrirDetalleCuadrilla()` abre `modal-detalle-cuadrilla` mostrando el resumen Hora/Día/Semana/Mes/Año de la cuadrilla, y una tabla con cada rol (nombre del rol, Nivel Salarial asignado, personas, valor/mes = personas × valor/mes real de esa clase, y % que representa del total mensual de la cuadrilla). Si un rol quedó apuntando a un Nivel Salarial que ya no existe (se eliminó desde Niveles Salariales), la fila lo marca en rojo ("nivel salarial eliminado") en vez de fallar.

**Nota de nombres (2026-07-29)**: en la interfaz, "Clases Salariales" pasó a llamarse **"Niveles Salariales"**, y su columna "CLASE" pasó a llamarse **"ROLES"** — es solo un cambio de rótulo visible; internamente el modelo de datos sigue siendo `clases_salariales` / `CLASES_SALARIALES` / campo `clase` en los roles de una cuadrilla, sin cambios de código más allá del texto en pantalla.

## Dotación: el precio se arrastra desde Costos de Referencia (2026-08-09)

Los ítems de "Dotación y otros gastos" (gafas, tapaoídos, tapabocas, guantes, uniforme, botas, examen médico, transporte especial) dejaron de tener su propio precio dentro de Parámetros Generales — igual que ya pasaba con Cemento/Arena/Triturado/etc. en Diseño de Mezcla, el precio vive únicamente en **Costos de Referencia** (categoría 📦 Insumo/CIF) y aquí solo se referencia por nombre. En la tabla, cada fila ahora es: **Producto** (`<select>` que solo ofrece ítems con `categoria === 'insumo_cif'`, `_opcionesDotacionHTML()`) → **Valor unitario** (de solo lectura, `_precioDotacionPorNombre()` — busca el ítem en `INSUMOS_COSTOS` por nombre y toma su costo **con IVA**, porque la dotación es un gasto operativo de la empresa, no un insumo de un producto revendible con IVA descontable) → **Cantidad/año** (la única celda editable a mano, salvo el ítem con `usarDiasLaborados` que sigue derivándose de "Días laborados al año") → Total/año.

- Si el nombre seleccionado ya no existe en Costos de Referencia (se borró o se renombró desde allá), la celda de precio muestra "no está en Costos de Referencia" en rojo en vez de $0 silencioso.
- `agregarDotacionMO()` ya no pide el nombre por `prompt()` — agrega una fila en blanco para elegir el producto desde el desplegable; `eliminarDotacionMO(i)` (botón ✕, nuevo) quita una fila, necesario ahora que agregar ya no obliga a escribir un nombre único de una vez.
- **Migración automática, de una sola vez** (`_migrarDotacionAReferenciaSiHaceFalta()`, se corre sola al entrar a la pantalla): detecta ítems de dotación que todavía traen el `valorUnitario` viejo, crea su equivalente en `insumos_costos` con ese mismo precio (para no perder los valores reales que ya se tenían cargados) y le quita el campo aquí. Es idempotente — un ítem ya migrado no tiene `valorUnitario`, así que no vuelve a hacer nada con él en la siguiente carga. Como la escritura en `insumos_costos`/`parametros_mo` está restringida al equipo de Centro de Costos (`sql/2026-08-04_rls_centro_costos.sql`), la migración solo se completa de verdad cuando alguien de ese grupo abre la pantalla.

## Amortización de Maquinaria y Equipos (`calcularCostoMaquina()` en `js/costeo-maquinaria.js`)

De la pestaña `MAQ-EQUPO` del Excel original. Fórmula de depreciación en línea recta con valor de rescate, más un % de mantenimiento sobre la depreciación — es el método estándar de la industria para este tipo de gasto (referencia clásica: US Army Corps of Engineers, EP 1110-1-8; coincide casi exactamente con la fórmula que ya usaba el Excel para "Máquina Columbia", a la que solo le faltaba restar el valor de rescate). Investigado por request explícito del usuario ("investiguemos en la red, cuál debe ser una fórmula aceptada en la industria") antes de proponerlo, y aprobado primero como mockup antes de construirlo en la app real.

- `Valor de rescate` = Valor de compra × % de rescate.
- `Valor a depreciar` = Valor de compra − Valor de rescate.
- `Capacidad total de vida útil` — cada máquina elige **una** de dos formas de fijarla (`baseVidaUtil`):
  - **Por años** (`'anos'`): Vida útil en años × Unidades de uso por año. Para máquinas cuyo desgaste depende más del calendario que del uso (ej. un montacargas, medido en días de uso al año).
  - **Por usos totales** (`'usos'`): un número fijo de usos de vida (ciclos, m³), sin pasar por años — para máquinas cuyo desgaste depende del uso y no de cuántos años tarde en llegar ahí (ej. una cortadora que dura 200.000 ciclos).
- `Depreciación por unidad` = Valor a depreciar ÷ Capacidad total de vida útil.
- **`Mantenimiento por unidad` — corregido 2026-07-31, distinto según el modo:**
  - **Por años**: el % se cobra **cada año sobre el Valor de compra completo** (no sobre la depreciación) — `Mantenimiento anual = Valor de compra × % mantenimiento`; ese monto anual se reparte entre la Capacidad anual: `Mantenimiento por unidad = Mantenimiento anual ÷ Capacidad anual`. Así, sumado sobre toda la vida útil, el mantenimiento total real es `Valor de compra × % × años` — un número realista para equipo pesado.
  - **Por usos totales**: sigue proporcional a la depreciación por uso (`Mantenimiento por unidad = Depreciación por unidad × % mantenimiento`), como en la versión original — no hay una dimensión de años a la que anclar un cargo anual, precisamente porque este modo es para máquinas cuyo desgaste no depende del calendario.
  - **Por qué se cambió**: la versión original repartía el % **una sola vez** sobre toda la depreciación total (`Mantenimiento por unidad = Depreciación por unidad × %`), lo que en modo "por años" equivale a que el mantenimiento total de TODA la vida útil sea solo `% × Valor a depreciar` — para una máquina de $1.500M con 10% de mantenimiento a 15 años, eso daba apenas $10.000.000/año (el usuario lo notó: "veo muy bajito el costo... en mantenimiento"). La corrección hace que el 10% se cobre cada año sobre el valor completo, dando $150.000.000/año — 15 veces más, y consistente con la referencia de la industria de que el mantenimiento de equipo pesado suele rondar un % del valor del activo **por año**, no repartido una sola vez en toda su vida.
- **Costo por unidad = Depreciación por unidad + Mantenimiento por unidad.** Este es el número que alimentará el costeo de producto (screen 4) multiplicado por las unidades de esa máquina que consuma cada producto.

La pantalla resume: Máquina/Equipo, Unidad de uso, Vida útil (texto: "X años" o "X usos"), Costo/unidad, Acciones (✏️/🗑️). El modal de creación/edición muestra el desglose completo en vivo (`_actualizarDesgloseMaquina()`, en cada cambio) con los mismos pasos de arriba, y un control segmentado "Por años" / "Por usos totales" que muestra/oculta los campos correspondientes (`_elegirBaseVidaUtilMaquina()`). CRUD por `nombre` (upsert con `onConflict: 'nombre'`; renombrar borra el registro viejo e inserta el nuevo, mismo patrón que Niveles Salariales y Cuadrillas). Formato de moneda: los montos grandes (valor de compra, valor de rescate, valor a depreciar) usan `_fmt()` sin decimales; los costos por unidad (depreciación, mantenimiento, costo total) usan `_fmtMaq()` con 2 decimales, porque ahí sí suelen importar los centavos (costos por unidad pequeños, ej. $199,50).

**Unidad de uso — desplegable cerrado, no texto libre** (2026-07-30, a pedido del usuario, para evitar variantes tipo "ciclo"/"Ciclos"/"CICLO" que romperían el agrupamiento por unidad más adelante en Costeo de Producto). Las opciones son las 5 unidades que realmente aparecen en las 22 máquinas de la hoja `MAQ-EQUPO` del Excel original: **Ciclo, Día, m³, m², Banco** (la hoja original decía "Golpe" — renombrado a "Ciclo" en toda la app el 2026-08-02, a pedido del usuario). El valor guardado es la clave interna (`ciclo`, `dia`, `m3`, `m2`, `banco`); la etiqueta bonita para mostrar (con tilde/superíndice) sale de `UNIDADES_USO_MAQUINA` / `_labelUnidadUso()` en `js/costeo-maquinaria.js`. Si en el futuro aparece una máquina con una unidad distinta, hay que agregar la opción al `<select>` en `cotizaciones.html` y a `UNIDADES_USO_MAQUINA`.

**`capacidadCochadaM3`** (2026-08-02): campo nuevo, opcional, solo aplica a mezcladoras (0 para el resto). Es el volumen que mezcla una tanda de esa mezcladora — dato real: "Mezcladora Columbia" = 0,6 m³. Lo usará Costeo de Producto para convertir un Diseño de Mezcla (dado por m³) a "por cochada" — ver `docs/modulos/calidad.md` (sección "Volumen (m³) de Arena y Triturado") y la sección de Costeo de Producto más abajo.

## Costos de Referencia (`js/costeo-referencia.js`)

**Nombre visible "Costos de Referencia" desde 2026-07-30** (antes "Lista de Referencia de Costos" — solo cambió el rótulo del subnav y el título de la pantalla; el id `costeo-referencia`, el archivo y todo el código interno siguen igual, mismo criterio que el rótulo "Niveles Salariales").

De la pestaña `LIST.REF` del Excel original, que ya traía la misma idea: una lista con columna `TIPO` que agrupaba **MATERIA PRIMA** (63 ítems), **MANO DE OBRA** (23, incluida dotación) y **COSTOS INDIRECTOS** (77, mezcla de maquinaria + insumos varios) en un solo lugar. Esta pantalla reproduce esa unificación, pero **sin duplicar datos**: en vez de copiar los costos de Mano de Obra y Maquinaria a una tabla nueva, los lee en vivo de sus propias tablas cada vez que se renderiza (`_listaUnificadaCostos()` combina `CUADRILLAS_PRODUCTIVAS` + `MAQUINARIA_EQUIPOS` + `INSUMOS_COSTOS` en una sola lista plana).

- **4 categorías**, cada una con su badge de color: 👷 Mano de Obra (azul), 🔧 Maquinaria (naranja), 🧱 Materia Prima (verde), 📦 Insumo / CIF (morado) — mismos tonos que `.badge-*` de Cotizaciones, aplicados aquí a un grupo semántico nuevo.
- **Mano de Obra y Maquinaria son de solo lectura aquí** (🔒 + link "Ver en Mano de Obra →" / "Ver en Maquinaria →", que simula un clic real sobre el botón del subnav vía `_irSubnavCosteo()` para que `ir()` reciba un `event.currentTarget` válido) — se editan en sus pantallas ya existentes, para no tener dos fuentes de verdad del mismo dato.
  - **Mano de Obra muestra solo Cuadrillas Productivas, NO Niveles Salariales individuales** (decisión 2026-07-30, a pedido del usuario) — lo que de verdad se usa para costear un producto es el costo de la cuadrilla completa trabajando, no el de un nivel salarial suelto. Cada cuadrilla aparece como una fila con unidad **"día"** (`_totalCuadrilla().diario`) — mismo criterio que usaba el Excel original para las filas `MANO DE OBRA` de `LIST.REF` (todas en `UND=DIA`).
  - Cada máquina aparece con su `unidadUso` y `costoUnidad` ya calculados en Maquinaria.
- **Materias Primas e Insumos/CIF se crean y editan directamente aquí** (`insumos_costos`, único CRUD nuevo de esta pantalla) — es la parte que faltaba del plan original ("Listado de referencia de insumos y materias primas").
- **Columnas "Costo sin IVA" y "Costo con IVA"** (2026-07-30, a pedido del usuario — "para nosotros es importante el costo tanto antes de IVA como el precio con el IVA incluido"): cada fila muestra las dos. Para Materia Prima/Insumo salen de `calcularCostoInsumo()` — `costoSinIva = valorUnitario + transporteAdicional` (el IVA no se aplica al transporte en este modelo) y `costoConIva = valorFinal` (el mismo `valorConIva + transporteAdicional` de antes). Para Mano de Obra y Maquinaria, que no tienen concepto de IVA, las dos columnas muestran el mismo valor (`_totalCuadrilla().diario` / `calcularCostoMaquina().costoUnidad`) — no es un error, es que no hay IVA que restar. En el modal de edición, el desglose ahora tiene un subtotal explícito "= Costo sin IVA" (Valor unitario + Transporte, antes de sumar el IVA) seguido de "+ IVA (19%)" y el total "Costo con IVA".
- **Columna "Últ. modificación"** (2026-07-30): fecha de la última vez que se guardó cada ítem, tomada de la columna `modificado` de su tabla de origen (`cuadrillas_productivas` / `maquinaria_equipos` / `insumos_costos`) — **no** de `datos.modificado` (esa columna vive aparte del JSONB). `cargarDatosSupabase()` y las funciones `recargar*RT()` de esas 3 tablas hacen `select('datos, modificado')` y adjuntan el valor como `_modificado` en cada objeto (`{ ...r.datos, _modificado: r.modificado }`) — un campo transitorio solo para mostrar en pantalla, que nunca se vuelve a guardar dentro de `datos` porque `guardarCuadrilla()`/`guardarMaquina()`/`guardarInsumoCosto()` siempre arman el objeto a guardar desde cero a partir del formulario, no a partir del objeto cargado. `_fmtFechaRef()` la formatea como "30 jul 2026"; si no hay fecha (dato viejo sin `modificado`) muestra "—".
- Filtro por categoría (chips con contador en vivo) + buscador por nombre — mismo patrón de estilos inline que el resto de Costeo (sin clases nuevas en `estilos.css`, coherente con Maquinaria).
- El modal de creación de Materia Prima/Insumo reproduce la lógica de columnas real del Excel (`VALOR UNITARIO` → `IVA` → `TRANSPORTE` → `VALOR PRESENTACIÓN + TRANSPORTE`): Valor unitario → ¿Aplica IVA (19%)? → ¿Transporte incluido en el valor unitario? (si no, campo de transporte adicional/unidad) → **Valor final de referencia** (`calcularCostoInsumo()`), que es el número que se usará en Costeo de Producto.
- **Unidades de medida** (`UNIDADES_INSUMO` en `js/costeo-referencia.js`): `kg`, `m`, `m²`, `m³`, `L`, `gal`, `kWh`, `un`, `%` — revisadas contra estándar internacional (SI) el 2026-07-30: se corrigieron a minúscula/símbolo correcto (`kg` no `KG`, `m²`/`m³` con superíndice) y se quitó `TON` (cero apariciones reales en las 63 filas de Materia Prima + 77 de CIF del Excel). Dos excepciones deliberadas, no-SI pero mantenidas por uso comercial real en Colombia: **`gal`** (combustible se factura por galón en el surtidor) y **`kWh`** (unidad real de facturación eléctrica — en el Excel original la fila "Energía Eléctrica" tenía el símbolo `$` como unidad, que no tiene sentido físico; se corrigió a `kWh`).
- **Nota para Costeo de Producto (próxima pantalla)**: el Excel original también tenía dos ítems que no son un costo por unidad física sino un **recargo porcentual sobre otro costo** — "Desperdicio" (`% MP`, 2%) y "Herramienta menor" (`% MO`, 2%). No se modelaron en `insumos_costos` porque no encajan en el patrón "cantidad × valor unitario" del resto de la lista; van a necesitar su propio tratamiento como factor de recargo cuando se construya Costeo de Producto.
- **Diseño de Mezcla ahora consume este catálogo** (2026-07-30, ver `docs/modulos/calidad.md`): cada material de un diseño (cemento, metacaolín, arena, triturado grueso, agua, cada aditivo) tiene que apuntar a un `insumos_costos.nombre` real para poder guardarse con cantidad — Diseño de Mezcla no guarda su propio precio, solo referencia el nombre; el precio vive únicamente aquí.
- **Campo "Rol en Diseño de Mezcla"** en el modal Nuevo/Editar Ítem (`m-insumo-rol-diseno` → guarda `rolDiseno`: `'cemento'|'adicion'|'arena'|'grava'|'agua'|'aditivo'|''`): opcional, casi ningún ítem de Insumo/CIF lo necesita (ej. "Ensayo de absorción", "Combustible ACPM" no tienen nada que ver con una receta de mezcla). Sirve exclusivamente para que el picker de "Producto" en Diseño de Mezcla sepa qué ítems ofrecer en cada fila — sin este campo, ese picker mostraría el catálogo completo sin ningún filtro (bug real detectado y corregido el mismo día: el picker de "Cemento" también ofrecía "Agua", "Arena", etc.).
- **El rol `grava` (Triturado Grueso) tiene una segunda dimensión: `tamanoAgregado`** (`'1"'|'3/4"'|'1/2"'|'3/8"'`, campo "Tamaño máximo de agregado *" que solo aparece en el modal cuando el rol es `grava`, obligatorio ahí) — un Triturado 3/8" y uno de 1" son materias primas distintas con precio distinto, un solo ítem no alcanza. Ítems sembrados: `Triturado Grueso 3/8"`, `Triturado Grueso 1/2"`, `Triturado Grueso 3/4"`, `Triturado Grueso 1"` (los 4 con `valorUnitario: 0`, pendientes de precio real). En Diseño de Mezcla, el picker de Triturado se filtra por rol `grava` **y** por `tamanoAgregado` igual al "Tamaño máximo de agregado" ya elegido en el diseño — se refresca solo cuando ese campo cambia.

### Varillas de acero calculadas desde Acero Figurado (2026-08-09)

`guardarInsumoCosto()` detecta cuando el ítem que se acaba de guardar es **"Acero Figurado"** (`_esNombreAceroFigurado()`, comparación exacta sin mayúsculas) **y** su precio/kg cambió respecto al que tenía antes (se captura `precioAnteriorAcero` desde `INSUMOS_COSTOS` justo antes de sobreescribir el array). Si cambió, `_ofrecerActualizarVarillasAcero()` muestra un `confirm()` con los 7 precios ya recalculados (N° 2 a N° 8, `VARILLAS_ACERO`) para que se revisen antes de aplicar — solo al aceptar corre `_generarVarillasAcero()`, que crea/actualiza esos 7 ítems como Materia Prima con unidad **`m`**: `valorUnitario = precio/kg de Acero Figurado × peso por metro de cada diámetro` (tabla estándar de varillas corrugadas, redondeado al peso más cercano).

No es un botón aparte a propósito (se evaluó y se descartó, 2026-08-09) — queda enganchado al momento real donde el precio cambia, así no depende de que alguien se acuerde de correr algo aparte. Al crear "Acero Figurado" por primera vez no se dispara (no hay un precio "anterior" con el cual comparar) — solo en ediciones donde el precio efectivamente cambia.

- Las varillas heredan de Acero Figurado su `categoria`, `aplicaIva` y `transporteIncluido`/`transporteAdicional` (mismo proveedor y condiciones, solo cambia el calibre) — nunca heredan `rolDiseno` (las varillas no son un ingrediente de Diseño de Mezcla, a diferencia de cemento/arena/grava/agua/aditivo).
- Quedan como ítems normales una vez creadas — editables a mano con ✏️ igual que cualquier otra; esto solo les da/actualiza un valor calculado, no las deja amarradas de forma invisible (cada actualización pasa otra vez por el mismo aviso). Como `nombre` es la llave primaria de `insumos_costos`, una segunda pasada simplemente actualiza los 7 en vez de duplicarlos.
- **Para que aparezcan "debajo" de Acero Figurado**: la lista de Costos de Referencia se ordena por la columna `creado` de `insumos_costos` (`.order('creado', ...)` en `datos-realtime.js`), no alfabéticamente ni a mano. Antes de guardar, se consulta el `creado` real de Acero Figurado y las 7 varillas se insertan con `creado = ese valor + 50ms × su posición` — así quedan inmediatamente después de él en el orden de la tabla sin importar qué tan vieja sea esa fila ni qué se haya creado después.
- La escritura en `insumos_costos` está restringida al equipo de Centro de Costos (`sql/2026-08-04_rls_centro_costos.sql`) — si alguien fuera de ese grupo edita el precio de Acero Figurado, Supabase rechaza el `upsert` de las varillas; `_generarVarillasAcero()` cuenta las fallas y avisa con `alert()` en vez de reportar éxito a ciegas (antes de este aviso, con el botón original, un fallo así podía pasar desapercibido — no había verificación del resultado real de cada `upsert`).

## Costeo de Producto (`js/costeo-producto.js`)

Última pantalla del módulo — combina Diseño de Mezcla + Maquinaria + Cuadrillas + Costos de Referencia para sacar el costo de producción real de cada producto, por unidad. Grounding real: Excel `FICHAS NUEVAS` (1508 filas, 46 productos, líneas MP/MOD/CIF por producto) + `BD MEZCLA COLUMBIA` (mezcla por resistencia "por cochada" + ficha de rendimiento por producto) — verificado numéricamente (Cemento: 78 kg/cochada ÷ 115 unidades/cochada = 0,678 kg/unidad, cuadra exacto con `FICHAS NUEVAS`).

El usuario pidió armar esto como **4 "estructuras tipo"** según el tipo de producto: **Vibrocompactados** (Máquina Columbia), **Pretensados**, **Pretensados Moldeados**, **Reforzados**. Construidos: Vibrocompactados (2026-08-02), Reforzados (2026-08-14) y Pretensados (2026-08-16, viguetas y prelosas — ver más abajo) — el campo `tipoEstructura` ya existe para Pretensados Moldeados, pero su lógica de cálculo todavía no está implementada.

### Pantalla: lista + un solo modal, no un asistente por pasos

Primer diseño (2026-08-02) fue un asistente de 7 pasos/ventanas — el usuario lo rechazó explícitamente: *"intentemos montarlo en una sola ventana para que podamos tener mayor claridad en una sola imagen de los datos ingresados... una ventana donde aparezca toda la lista de costeos, el cual se pueda editar, ver el consolidado y borrar, tal como está la ventana de mano de obra como los niveles salariales y las cuadrillas"*. Rediseñado y construido así:

- **Pantalla `costeo-producto`**: tabla con Producto / Tipo / Costo por unidad / Precio por unidad / Diseño de Mezcla / Últ. modificación / Acciones (➕ ver consolidado, ✏️ editar, 🗑️ eliminar) — mismo patrón exacto que Niveles Salariales, Cuadrillas Productivas y Maquinaria.
- **Precio/Unidad (2026-08-27)**, junto a Costo/Unidad para comparar margen de un vistazo: es el precio de lista ACTUAL del catálogo (`CATALOGO.find(p => p.codigo === c.productoCodigo).lista`), no el "precio sugerido" que calcula el costeo (`k.precioSugeridoLista`, costo + `margenLista`%) — normalmente son el mismo número (ver "Impacto en el catálogo" más abajo, que los mantiene sincronizados), pero el de catálogo es el que de verdad se cotiza; si un cambio de costo todavía no se aprobó en el flujo de impacto, pueden estar momentáneamente desalineados, y el de catálogo sigue siendo el real. Si el producto ya no existe en el catálogo (costeo huérfano), muestra un aviso "no encontrado" en rojo en vez de dejar la celda en blanco — mismo patrón `noEncontrado` usado en el resto de Materia Prima (ver más abajo).
- **Un solo modal (`modal-costeo-producto`)**: las 7 secciones (Producto y tipo, Diseño de Mezcla, Rendimiento, Máquinas, Mano de Obra, Insumos y recargos, Resumen) están numeradas y apiladas en un mismo formulario scrolleable — sin paginación ni "siguiente/anterior". El resumen con el costo final se recalcula en vivo mientras se edita cualquier campo (`_actualizarResumenCosteo()`), igual que el desglose de Maquinaria.
- Clases CSS nuevas en `css/estilos.css` (`.seccion-costeo`, `.caja-costeo`, `.tipo-chip`) — el resto de Costeo usa estilos inline; aquí se justificó por la cantidad de secciones repetidas del mismo formulario.

### Modelo de datos: qué vive en `costeo_productos` vs. qué se reusa en vivo

Igual que Costos de Referencia, este módulo **no duplica** nada de lo que ya existe — solo guarda lo que es propio del costeo del producto y referencia todo lo demás por nombre/código:

- **Rendimiento de producción** (`pesoUnidadKg`, `ciclosDia`, `unidadesCiclo`, `unidadesBache`, `unidadesEstiba`) es dato propio del producto (depende del molde), no del Diseño de Mezcla — vive aquí. ("Placas/día"/"Unidades/placa" se renombraron a "Ciclos/día"/"Unidades/Ciclo" en toda la app el 2026-08-02, junto con la unidad "golpe"→"Ciclo" de Maquinaria — ver más abajo.) `unidadesBache` es dato real de planta (2026-08-03) — cuántas unidades rinde una mezclada completa de la mezcladora; se digita directo, `pesoUnidadKg` ya no participa en el cálculo (queda solo informativo).
- **Diseño de Mezcla** (`disenoMezclaCodigo`) solo se referencia — la receta (kg/m³ para cemento/agua/adiciones/aditivos, m³/m³ para arena/triturado) se lee en vivo de `DISENOS_MEZCLA`.
- **Máquinas** (`maquinas: [{nombre}]`) y **Mano de Obra** (`manoObra: [{nombre, nota}]`) solo referencian nombres de `MAQUINARIA_EQUIPOS`/`CUADRILLAS_PRODUCTIVAS` — el costo/ciclo, costo/día, etc. se calcula en vivo con `calcularCostoMaquina()`/`_totalCuadrilla()`, nunca se copia. **`nota`** (2026-08-21, a pedido del usuario): campo de texto libre y opcional por fila de Mano de Obra, para describir qué función específica cumple esa cuadrilla EN ESE producto (ej. "armado de molde", "vaciado y compactación") — útil porque la misma cuadrilla (ej. "Cuadrilla Tipo 3: 1 Oficial + 3 Ayudantes") se reutiliza en varios costeos con tareas distintas cada vez. Puramente informativo, no participa en ningún cálculo. Se muestra en el detalle línea-por-línea de Mano de Obra (`_seccionesDetalleCosteo()`, tanto en el formulario en vivo como en el consolidado ➕) concatenado al nombre de la cuadrilla (`"Cuadrilla X — nota"`) — se arma así en los 3 `manoObraDetalle.push(...)` (Vibrocompactado/Reforzado/Pretensado) en vez de darle un parámetro nuevo a `_filaDetalleCosteo()`, que es compartida por las otras 7 secciones de detalle (Materia Prima, Refuerzo, Maquinaria, Empaque, Consumos, Otros insumos) y no necesita este campo.
- **Insumos y consumos** (`insumos: [{nombre, cantidad, reparto}]`): una sola tabla flexible para empaque (estiba, zuncho, grapa...) y consumos (energía, agua, ACPM...) en vez de dos secciones separadas — cada fila declara cómo se reparte (`reparto: 'estiba'` ÷ Unidades/estiba, o `'dia'` ÷ Unidades/día). El resumen igual muestra "Empaque" y "Consumos" como líneas separadas, sumando por `reparto`.

### Fórmula (`calcularCosteoProducto()`)

**Cambio 2026-08-03, a pedido del usuario**: el rendimiento de una mezclada (cuántas unidades produce un bache de la mezcladora) se derivaba antes de una relación de PESO (peso total teórico de la mezcla ÷ Peso/unidad) — esto no es como de verdad se dosifica en planta para Vibrocompactados, donde las cantidades del Diseño se dan más por volumen y el rendimiento por bache es un dato real que ya se conoce, no algo que haya que calcular. Se reemplazó por `unidadesBache`, un campo de Rendimiento digitado directo. `pesoUnidadKg` sigue existiendo pero ya no participa en el cálculo — es dato informativo del producto.

1. **Capacidad de bache**: se toma automáticamente de la máquina de la línea que tenga `capacidadCochadaM3 > 0` en Maquinaria (ej. "Mezcladora Columbia", 0,68 m³) — no se vuelve a digitar en el costeo.
2. **Unidades/Bache**: dato real de planta, digitado directo en Rendimiento — no se deriva de ningún cálculo de peso.
3. **Unidades/día** = Ciclos/día × Unidades/Ciclo (esto sigue siendo un cálculo — es un concepto distinto de Unidades/Bache: cuántas unidades produce la línea en un día completo de ciclos de la máquina, no cuántas rinde una sola mezclada).
4. **Materia Prima**: cemento/agua/adiciones/aditivos se costean por su cantidad en PESO (se compran por peso); arena/triturado (`materiales.agregados[]` — puede haber más de uno de cada uno, ver `docs/modulos/calidad.md`) se costean por su cantidad en VOLUMEN (`agregado.volumen`) — se compran por volumen en la región (decisión 2026-08-02). Cantidad por unidad = (cantidad por m³ del Diseño × capacidad de bache) ÷ Unidades/Bache; precio de `calcularCostoInsumo().valorFinal` (con IVA) o `.costoSinIva` según el régimen de IVA del producto (ver más abajo).
5. **Desperdicio** = Materia Prima × % (configurable por producto, no global — default 4%).
6. **Mano de Obra** = Σ costo/día de cada cuadrilla (`_totalCuadrilla().diario`) ÷ Unidades/día.
7. **Herramienta Menor** = Mano de Obra × % (configurable, default 2%).
8. **Maquinaria**: cada máquina se reparte según su **propia** `unidadUso` — `'ciclo'` ÷ Unidades/Ciclo (un ciclo de la línea completa produce esas unidades — Máquina Columbia, Mezcladora, Moldes, Anaqueles, Banda, Sistema de retorno todos comparten esta unidad porque están sincronizados al mismo ciclo de producción), `'dia'` ÷ Unidades/día (Montacargas, Minicargador, Puente Grúa).
9. **Empaque** = Σ (cantidad × precio) de filas con `reparto:'estiba'` ÷ Unidades/estiba. **Consumos** = Σ (cantidad × precio) de filas con `reparto:'dia'` ÷ Unidades/día.
10. **Total por unidad** = Materia Prima + Desperdicio + Mano de Obra + Herramienta Menor + Maquinaria + Empaque + Consumos.

### % del costo total por insumo, en el detalle línea-por-línea (2026-08-04)

Cada fila del detalle (`_filaDetalleCosteo()`, usado por `_seccionesDetalleCosteo()` en el formulario editable y en el consolidado ➕) tiene una columna extra a la derecha, "% Costo": `costo del insumo / k.totalUnidad` (`_pctCosteoProd()`). También aplica a las filas de recargo (Desperdicio, Herramienta Menor) y a cada Subtotal por sección — así se ve de un vistazo qué insumos o categorías pesan más en el costo del producto, sin tener que sacar la cuenta a mano. Si `totalUnidad` es 0 (costeo recién creado, sin datos todavía) muestra "—" en vez de dividir por cero.

### IVA descontable/no descontable en el precio de los insumos (2026-08-02)

Si el producto final **genera IVA** (`iva: 'SI'` en el catálogo), el IVA pagado por sus insumos es descontable (se recupera vía la declaración de IVA) — no es un costo real, así que se asume el precio **sin IVA** del insumo (`calcularCostoInsumo().costoSinIva`). Si el producto es **excluido de IVA** (`iva: 'NO'`), ese IVA no es descontable — sí es un costo real, así que se asume el precio **con IVA** (`.valorFinal`). Aplica a Materia Prima e Insumos de empaque/Consumos — Mano de Obra y Maquinaria no tienen concepto de IVA en este modelo. `_precioInsumoPorNombre(nombre, productoGeneraIva, unidadReceta)` centraliza la regla; el régimen se resuelve una vez en `calcularCosteoProducto()` buscando el producto en `CATALOGO` por `c.productoCodigo`. Se muestra una nota visible ("🧾 Producto genera IVA → ...") tanto en el formulario como en el consolidado, para que nunca sea una regla invisible.

### Conversión automática de unidad — Agua (m³↔L) y Aditivos (kg↔g) (2026-08-03, ampliado 2026-08-25)

El campo "Unidad" de un insumo en Costos de Referencia es solo una etiqueta para mostrar en pantalla — **no convertía nada** hasta este cambio: el costeo siempre multiplicaba la cantidad tal como la trae el Diseño de Mezcla (litros para Agua, kg para Cemento/Adiciones, m³ para Arena/Triturado) directo contra el valor unitario del insumo. Si alguien cargaba el precio del Agua pensando en su unidad de compra real (m³, tarifa de acueducto) sin convertirlo a $/L a mano, el costeo salía disparado ×1000 (bug real reportado: "el costo del agua... está demasiado alto", $399 en vez de $0,41 por unidad).

- **`_UNIDAD_RECETA_MATERIAL`** (`js/costeo-producto.js`) declara la unidad que de verdad usa la receta para cada material — hoy solo `agua: 'L'` (Cemento se compra y se dosifica igual en kg, no necesita nada). Aditivos no usa este mapa porque no viene de `_MATERIALES_COSTEO_PESO` (es una lista, no un campo fijo) — cada uno de los 3 bloques de costeo pasa `'g'` directo.
- **`_precioInsumoPorNombre(nombre, productoGeneraIva, unidadReceta)`** recibe esa unidad de receta y, si el insumo está cargado en una unidad distinta (`_CONVERSION_UNIDAD` — antes `_CONVERSION_UNIDAD_VOLUMEN`, renombrada 2026-08-25 al dejar de ser solo de volumen —, hoy `m3↔L` y `kg↔g`, ambas factor 1000), convierte el precio antes de costear. Así el Agua se puede cargar en Costos de Referencia exactamente como llega la factura (por m³) y el Aditivo exactamente como lo factura el proveedor (por kg), sin cuentas a mano, y el costeo internamente pasa cada uno a $/L o $/g según corresponda.
- **Solo se automatiza para equivalencias físicas EXACTAS** (m³↔L, kg↔g), nunca masa↔volumen (kg↔m³), que necesitaría una densidad supuesta — la app deliberadamente no adivina densidades (mismo criterio que el volumen de agregados en `docs/modulos/calidad.md`). Si algún día hace falta otra conversión exacta (ej. galón↔litro para ACPM), se agrega como una entrada más en `_CONVERSION_UNIDAD`.
- **Aditivos en gramos, no en kg (2026-08-25)**: la Dosis de Aditivos en Diseño de Mezcla decía "kg" en el rótulo, pero los diseños ya guardados venían cargados en gramos en la práctica (confirmado por el usuario con un PDF real de Formato de Producción — valores como 91g/730g/1096g, dosis reales y sensatas, no fracciones de kg) — Ajuste Diario/Formato de Producción ya mostraban esa cantidad como gramos sin convertir, así que ese lado siempre estuvo bien; solo el rótulo del campo estaba mal. Se corrigió el rótulo a "Dosis (g)" (ver `docs/modulos/calidad.md`) **sin migrar ningún dato** — los diseños ya guardados ya estaban en gramos. `cantidad` en los 3 bloques de costeo queda igual que antes (la fórmula no cambia); lo único nuevo es pasar `'g'` como `unidadReceta` para que el precio se convierta desde el kg en que sigue registrado el insumo. **Ahí SÍ estaba el bug real**: antes de esta corrección, `cantidad` (en gramos) se multiplicaba directo contra el precio en $/kg sin convertir, así que el costo del aditivo quedaba 1000× más caro de lo real en todo costeo que lo usara. `_pesoTotalMezclaM3()` también se ajustó (÷1000 antes de sumar aditivos al resto, que sigue en kg).

### Máquinas por defecto de la línea Vibrocompactada (2026-08-02)

Al elegir el tipo "Vibrocompactado" en un costeo nuevo (o uno guardado sin máquinas), la sección 4 se precarga sola con la línea completa que el usuario definió: `Columbia 16`, `Mezcladora Columbia`, `Anaqueles Columbia`, `Moldes Columbia 16`, `Placas Columbia 16`, `Banda transportadora Columbia 16`, `Minicargador`, `Montacargas 3 TON` (`_MAQUINAS_DEFECTO_VIBROCOMPACTADO` en `js/costeo-producto.js`). Solo se precarga si el costeo todavía no tiene ninguna máquina — si ya hay alguna (editando uno guardado, o si el usuario ya las tocó a mano) no se sobreescribe.

### Buscador de producto — desplegable propio, no `<datalist>` nativo (2026-08-04)

El campo "Producto" (sección 1) filtra sobre `PRODUCTOS` en JS y pinta sus propias sugerencias en `#costeo-producto-sugerencias` (`_filtrarProductosCosteo()`/`_pintarSugerenciasProductoCosteo()`/`_elegirProductoCosteo()` en `js/costeo-producto.js`), en vez del `<input list>+<datalist>` que se usaba antes (mismo patrón que Ajuste Diario/Ensayos). Motivo: el `<datalist>` nativo recorta/trunca los nombres largos en el desplegable del navegador y su ancho no se puede controlar por CSS — a pedido del usuario, para poder leer el nombre completo del producto mientras filtra. Cada sugerencia muestra nombre completo + código + grupo + medidas; soporta flechas ↑/↓ y Enter, y clic (con `onmousedown` para ganarle al blur del input). El contrato interno no cambió: el input sigue guardando exactamente `"codigo — nombre"` y `_productoDesdeTextoCosteo()` sigue resolviéndolo por match exacto contra `PRODUCTOS`.

**Solo ofrece productos sin costeo (2026-08-04):** el desplegable excluye cualquier producto que ya tenga un registro en `COSTEO_PRODUCTOS`, para no volver a costear el mismo producto dos veces. La única excepción es el propio producto del costeo que se está editando (`m-costeo-producto-codigo-anterior`), que sigue apareciendo aunque ya tenga costeo — es el suyo. Si la búsqueda matchea un producto real pero no aparece por esta regla, el mensaje de "sin resultados" lo aclara ("Ese producto ya tiene un Costeo de Producto guardado") en vez de dar a entender que el producto no existe.

### Insumos por defecto de la línea Vibrocompactada (2026-08-04)

Mismo criterio que las máquinas: al elegir "Vibrocompactado" en un costeo nuevo (o uno guardado sin insumos), la sección 6 se precarga con los insumos de empaque/consumos/recargos que se repiten igual en todo producto de esta línea (`_INSUMOS_DEFECTO_VIBROCOMPACTADO` en `js/costeo-producto.js`): Zuncho PET 16mm (9, por estiba), Grapa para zuncho 16mm (2, por estiba), Estiba de madera (1, por estiba), Combustible ACPM (16, por día), Agua (5, por día), Energía (200, por día), Ensayo a compresión de bloques (2, por día), Ensayo de absorción (2, por día). Solo se precarga si el costeo todavía no tiene ningún insumo — no sobreescribe uno guardado o ya tocado a mano.

### Estructura tipo "Reforzado" (2026-08-14)

Segundo tipo construido, junto a Vibrocompactado — cimentaciones, prelosas y demás piezas reforzadas (viguetas, pedestales...). Grounding real: hoja de costeo del producto "C3" (cimentación reforzada) del Excel de costeo anterior, más las decisiones tomadas con el usuario en esa misma conversación. **Camino de cálculo totalmente aparte** (`_calcularCosteoReforzado()` en `js/costeo-producto.js`, invocado desde `calcularCosteoProducto()` cuando `tipoEstructura === 'reforzado'`) — a propósito, para no arriesgar el de Vibrocompactado, que ya estaba probado y funcionando.

Diferencias reales frente a Vibrocompactado:

- **Rendimiento directo, sin ciclos**: una pieza reforzada no sale en "golpes" de una máquina vibrocompactadora — el rendimiento de producción es el de la cuadrilla, directo (**Unidades / día**, campo nuevo — reemplaza Ciclos/día × Unidades/Ciclo solo para este tipo). Sección 3 del modal muestra un bloque de campos u otro según el tipo (`rendimiento-campos-vibrocompactado` / `rendimiento-campos-reforzado`, alternados en `_elegirTipoEstructuraCosteo()`), sin cambiar la numeración de las 8 secciones.
- **Volumen es el dato manual; el peso es el derivado** (2026-08-14, corregido — la primera versión lo tenía al revés): el usuario aclaró que el volumen de concreto de la pieza es el dato real que se conoce de su diseño/geometría, no el peso — así que **Volumen de concreto / unidad (m³)** (`m-costeo-volumen-unidad`) es el campo nuevo y manual, propio de Reforzado (no comparte el `Peso/unidad` de Vibrocompactado, que ahora solo vive dentro de `rendimiento-campos-vibrocompactado`). El peso equivalente (`pesoEstimadoKg = volumenUnidadM3 × 2450`, `DENSIDAD_CONCRETO_KG_M3`) se muestra derivado, de solo referencia, no participa en ningún cálculo. **Validado contra el Excel real**: para el producto de referencia (2450 kg de peso, volumen 1 m³ exacto), la Mezcladora y el Vibrador de Aguja del Excel traen cantidad `1,0000` — coincide exacto con `volumenUnidadM3 = 1`.
- **Materia Prima más simple que Vibrocompactado**: `cantidad = valor_receta_por_m³ del Diseño × volumenUnidadM3`, directo — no depende de la capacidad de la mezcladora ni de "unidades/bache" (cada pieza reforzada se dosifica según lo que necesita, no según cuántas caben en una mezclada completa). El Desperdicio se mantiene igual que Vibrocompactado: % sobre esta Materia Prima (el usuario confirmó no cambiar esa base, aunque el Excel de referencia calculaba el suyo sobre el Costo Directo total).
- **Categoría nueva "🔩 Refuerzo"**: Acero Figurado es una **cantidad manual** por unidad (`m-costeo-acero-kg`, kg/unidad) — depende del diseño de refuerzo real de cada pieza (flejes, geometría), no se puede derivar de una fórmula genérica. Alambre Dulce sí se deriva: **% del peso del Acero** (`m-costeo-pct-alambre`, por defecto 2%, editable) — **validado contra el Excel real**: 74 kg de acero × 2% = 1,48 kg, coincide exacto con la cantidad de Alambre Dulce de ese producto. Los precios de ambos salen de los ítems "Acero Figurado"/"Alambre Dulce" de Costos de Referencia (mismo "Acero Figurado" que ya alimenta las varillas de acero calculadas, ver más arriba) vía `_precioInsumoPorNombre()` — si el ítem no existe ahí, el precio sale en 0, sin alerta nueva (mismo comportamiento que cualquier otro insumo no encontrado).
- **Maquinaria por m³, y moldes "directo"**: `calcularCostoMaquina()`/`UNIDADES_USO_MAQUINA` (`js/costeo-maquinaria.js`) ya soportaban unidad de uso `m3`/`m2`/`banco`, pero Costeo de Producto nunca las usaba (solo `ciclo`/`dia`). Ahora, dentro de `_calcularCosteoReforzado()`: `'dia'` → `costoUnidad / unidadesDia` (grúa, montacargas, minicargador — igual que Vibrocompactado); `'m3'` → `costoUnidad × volumenUnidadM3` (mezcladora, vibrador de aguja — rama nueva); `'ciclo'` → `costoUnidad` directo, sin dividir (moldes: 1 uso del molde = 1 pieza producida, ya que Reforzado no tiene "unidades/ciclo" como Vibrocompactado) — **validado contra el Excel real**: "Moldes Tipo 1" trae cantidad `1,0000` y Vlr Unit = Vlr Total ($52.500), exactamente ese patrón.
- **Reparto "Directo" en Insumos, categoría nueva "📎 Otros insumos"**: la tabla de Insumos (sección 6, compartida por ambos tipos) suma una tercera opción de reparto — `directo`, "la cantidad ya es por unidad, no se reparte" (`_opcionesRepartoInsumoCosteo()`) — para Desmoldante y similares, cuya cantidad por pieza ya viene calculada a mano fuera de la app (en el Excel, a partir del área de contacto con formaleta × una tasa g/m² — esa cuenta no se reproduce en la app, se carga directo el resultado). Estas filas se acumulan aparte de Empaque/Consumos porque no encajan en ninguna de esas dos categorías. Cambio puramente aditivo: las filas ya existentes con `estiba`/`dia` no cambian de comportamiento. "Por estiba" tampoco aplica a Reforzado — ver "Coherencia del reparto de Insumos por tipo" más abajo (Pretensado, corregido el 2026-08-25) — el mismo problema existe aquí por la misma razón (sin Unidades/estiba diligenciable).
- **Sin máquinas/insumos por defecto**: a diferencia de Vibrocompactado (que trae precargada la línea Columbia real que armó el usuario), Reforzado no precarga nada — no hay una lista real confirmada; se elige de lo que ya esté registrado en Maquinaria y Costos de Referencia.
- **Fuera de alcance, a propósito**: no se capturan dimensiones (a/b/h) ni "área de contacto con formaleta" — el Excel las usa solo como justificación de por qué el Desmoldante pesa lo que pesa; esa cuenta se hace fuera de la app y se carga como cantidad directa, igual que el Acero. Superplastificante/Plastocrete del Excel no necesitan tratamiento especial — ya son aditivos del Diseño de Mezcla y se costean automáticamente vía la Materia Prima, igual que en Vibrocompactado.

### Estructura tipo "Pretensado" — viguetas y prelosas (2026-08-16)

Tercer tipo construido — a diferencia de Vibrocompactado y Reforzado (que costean "por unidad/pieza"), Pretensado costea **por metro lineal (ml)**: los 12 productos reales (5 viguetas H11/H18, 7 prelosas de distintos anchos, `js/catalogo.js`, grupos "Viga Pretensada"/"Prelosa", códigos `PVGPPH...`/`PPREPRET...`) ya están cargados en el catálogo con `unidad: 'ML'` — se venden por metro lineal, no por pieza. Camino de cálculo totalmente aparte (`_calcularCosteoPretensado()`, invocado desde `calcularCosteoProducto()` cuando `tipoEstructura === 'pretensado'`). Grounding real: Excel `COSTOS MAESTRO 2026_V2 para subir.xlsx`, pestañas **BD MEZCLA PRETENSADOS** y **FICHAS NUEVAS** (categoría "PRETENSADOS", 475 filas) — cada fórmula de abajo se verificó numéricamente exacta contra los $ reales de esas 475 filas antes de escribir el código.

**El modelo de producción es "Banco de Pretensado"**: una cama de tensionado de largo fijo (**Metros lineales / banco** — dato real de la colada, ej. 840 ml para Vigueta H11, 190 ml para una Prelosa) donde se tensan varios **Hilos de pretensado / banco** (ej. 27), se vacía concreto una sola vez, se cura, se corta en piezas y se destensa. Todo lo que se gasta en esa colada (mano de obra, máquinas, energía/agua) se reparte entre los metros lineales que rinde el banco — por eso Rendimiento (sección 3, bloque `rendimiento-campos-pretensado`) pide, además de esos dos, la **Longitud bruta del hilo (m)** (incluye las colas del banco, ej. 101 m) y un **Bancos / día** de línea (rendimiento por defecto, anulable fila por fila — ver Mano de Obra/Maquinaria más abajo).

- **Materia Prima**: idéntico criterio que Reforzado — `cantidad = valor_receta_por_m³ del Diseño × Volumen de concreto/ml` (`m-costeo-volumen-unidad-pretensado`, mismo concepto que el "Volumen de concreto/unidad" de Reforzado, pero en un `<input>` propio porque ambos bloques de Rendimiento no se muestran a la vez). Validado exacto: Arena Delgada 0,662 m³/m³ × 0,00989920806335493 m³/ml = 0,00655327573794096 m³/ml, igual a la ficha real de Vigueta H11 2 Hilos.
- **Acero de Pretensionamiento cuenta como Materia Prima, no como Refuerzo aparte (2026-08-25, a pedido del usuario)**: a diferencia del Acero Figurado de Reforzado (manual, no se puede derivar, sigue en su propia sección de Refuerzo), el alambre de pretensado sí tiene una fórmula geométrica exacta — `cantidad = (Hilos de pretensado/banco × Longitud bruta del hilo) ÷ Metros lineales/banco`. Validado exacto: Vigueta H11 2H, 27 × 101 ÷ 840 = 3,246428571, igual a la ficha real. El precio sale del ítem **"Acero 5mm Pretensionamiento"** de Costos de Referencia vía `_precioInsumoPorNombre()` (mismo criterio que cualquier otro insumo: si no existe ahí, precio 0, sin alerta nueva). Se suma directo a `materiaPrima`/`materiaPrimaDetalle` (`refuerzo`/`refuerzoDetalle` quedan siempre en `0`/`[]` para Pretensado — el bloque "🔩 Refuerzo" del desglose, compartido con Reforzado, simplemente no aparece), y se suma DESPUÉS de calcular `desperdicio`, para no aplicarle el % de desperdicio de la mezcla. El resto del refuerzo real (Resorte Loza 3mm en prelosas, Alambre Dulce Cal 17) **no tiene fórmula** — se cargan como filas normales de Insumos con reparto "Directo" (cantidad ya calculada por ml), igual que Reforzado hace con su Desmoldante.
- **Otras materias primas fuera del Diseño de Mezcla (2026-08-25, a pedido del usuario)**: una pieza de Pretensado a veces lleva materiales reales que no son parte de la receta de concreto (insertos, placas de anclaje, espuma de vacíos...) y por eso no tienen cómo entrar por el Diseño de Mezcla. Lista nueva en la sección 2 (`_materiaPrimaExtraCosteoActual` / `costeo-mp-extra-body` en `cotizaciones.html`, visible solo para Pretensado), con el mismo `<select>` de Costos de Referencia que ya usa Insumos (`_opcionesInsumoCosteo()`) — a propósito, para no duplicar ese catálogo ni forzar estos materiales dentro de la receta ni mezclarlos con Insumos/Consumos (que es empaque y consumibles, no materia prima). "Cantidad" ya es la cantidad por unidad de producto, mismo criterio que el reparto "Directo" de Insumos (no hay fórmula que la derive). Se suma a `materiaPrima`/`materiaPrimaDetalle` igual que el Acero de Pretensionamiento (después de `desperdicio`), así que aparece en el mismo desglose "🧱 Materia Prima", sin distinguirse de un material de la receta.
- **Mano de Obra y Maquinaria "por día" — rendimiento por fila, anulable**: el Excel real muestra que cada cuadrilla (Bobcat, Montacargas, Puente Grúa, oficial+ayudantes) y cada máquina priced `día` tiene su PROPIA velocidad de bancos/día — no comparten un solo "unidades/día" de línea como Vibrocompactado/Reforzado, y el ritmo hasta cambia entre vigueta y prelosa para la misma cuadrilla (validado con varios ejemplos reales: Bobcat 5 bancos/día, Montacargas 2, Puente Grúa 1, cuadrilla "1 Oficial + 3 Ayudantes" medio banco/día en Vigueta H11 pero 1 banco/día en Prelosa 3H). Por eso las tablas de Mano de Obra (sección 5) y Maquinaria (sección 4) ganan una columna por fila, visible solo para Pretensado (`row.bancosDiaFila`) — vacía hereda el rendimiento de línea (Rendimiento, sección 3). Fórmula: `unidadesDiaFila = bancosDiaFila × Metros lineales/banco`; `costo = costoDía ÷ unidadesDiaFila`. Validado exacto contra 6 cuadrillas reales de Vigueta H11 (Herramienta Menor incluida: la suma de las 6 cuadrillas dio $3.641,73169/día, exactamente el "precio" que trae la fila HERRAMIENTA MENOR de la ficha). **La columna y el campo de línea muestran/capturan "Días/banco" (el recíproco de `bancosDiaFila`), no "Bancos/día"** — ver "Días/banco en vez de Bancos/día" más abajo (2026-08-25) para el porqué; el dato guardado (`bancosDiaFila`/`bancosDiaLinea`) y esta fórmula no cambiaron.
- **Maquinaria — un uso fijo por colada, con 3 excepciones**: por defecto (unidad de uso `'banco'`/`'m2'`/`'ciclo'`, sin "N° de hilos" diligenciado) una máquina se usa **una vez por banco completo**, sin importar cuántos hilos tenga — `costo = costoUnidad ÷ Metros lineales/banco` (Bancos de Pretensado, Moldeadora Classic Prensoland, Cortadora Prensoland, Pinza Sacadora, Gato de Destensionamiento — validado exacto para los 5). Tres excepciones reales: `'m3'` escala con el volumen de concreto (Mezcladora, Vibrador de Aguja — igual que Reforzado, validado exacto: 15.000 × 0,00989920806335493 = 148,488120950324). `'dia'` usa el mismo mecanismo de rendimiento-por-fila que Mano de Obra (Minicargador/Bobcat, Montacargas, Puente Grúa — su ritmo real coincide con el de su operario). Y la fila con **"N° de hilos"** diligenciado (columna nueva en la tabla de Máquinas, solo Pretensado — ver "N° de hilos del elemento" más abajo, 2026-08-25) se usa una vez **por cada hilo de ESE elemento**, no una vez por banco — caso real: **Prensa de Tensionamiento** (`costo = costoUnidad × N° de hilos del elemento ÷ Metros lineales/banco`).
- **Insumos**: mismo mecanismo ya existente (sección 6, sin cambios de esquema) — reparto "Por día" usa `Bancos/día de línea × Metros lineales/banco` como divisor (Energía, Agua, ACPM, Detergente, Ensayo de compresión, Discos de corte — se carga la cantidad "por banco" tal como trae el Excel, ej. 120 kVA/banco, y el reparto hace el resto); reparto "Directo" para Resorte Loza/Alambre Dulce (cantidad ya es por ml, sin fórmula). "Por estiba" no aplica — ver "Coherencia del reparto de Insumos por tipo" más abajo, corregido el 2026-08-25 (la nota original de esta sección decía que quedaba disponible "por si algún producto puntual lo necesita", pero en realidad nunca pudo funcionar: no hay dónde diligenciar Unidades/estiba fuera de Vibrocompactado).
- **Sin máquinas/cuadrillas/insumos por defecto**: mismo criterio que Reforzado — no hay una lista real confirmada; el usuario registra en Maquinaria/Cuadrillas Productivas/Costos de Referencia lo que haga falta (Gato de Tensionamiento, Bancos de Pretensado, Acero 5mm Pretensionamiento, cuadrillas Tipo 3/4/7/8/9/10, etc. — ninguno existía en el catálogo del CRM al construir este tipo).
- **Fuera de alcance, a propósito**: Panel Pretensado (se vende por m², estructura de reparto distinta) y Durmiente (usa Hombro Ferroviario, insumo propio de vía férrea) quedan fuera — el usuario pidió enfocar solo en viguetas y prelosas. "Hilos de pretensado/cinta" (dato del Excel, cuántos hilos van en cada cinta del molde) no se captura — es informativo para la planta pero no participa en ningún cálculo de costo.

### "Valor/Unidad" y aviso de "no encontrado" en toda Materia Prima (2026-08-25)

A pedido del usuario: "en los resumen del consolidado y del editable de los costeos, en la columna del precio, pon VALOR/UNIDAD como lo tienes en las filas editables". `_seccionDetalleCosteo()`/`_filaDetalleCosteo()` (`js/costeo-producto.js`) son la tabla compartida por las 7 secciones del desglose (Materia Prima, Refuerzo, Mano de Obra, Maquinaria, Empaque, Consumos, Otros insumos) y por los DOS lugares donde se ven — el consolidado de solo lectura (➕) y el propio formulario de edición en vivo (`_seccionesDetalleCosteo()`, ver "Impacto en el catálogo" más abajo) — así que un solo cambio corrigió ambos.

- Columna "Precio" → **"Valor/Unidad"**, y cada celda ahora muestra el precio CON su unidad (ej. `$642,60/kg`), igual que ya lo hacía la fila editable de Insumos (`renderInsumosCosteo()`). Antes solo mostraba el número, sin decir de qué unidad.
- Mano de Obra ahora muestra `/día` (ya lo decía el subtítulo de la sección, pero no la celda) y Maquinaria muestra la unidad de uso real de cada máquina (`f.unidadUso` — `/día`, `/m³`, `/banco`, `/ciclo`, según cada fila), en vez de dejarlo genérico.
- Empaque/Consumos/Otros insumos no traían la unidad del insumo hasta este cambio (`empaqueDetalle`/`consumosDetalle`/`otrosDetalle` solo guardaban nombre/cantidad/precio/costo) — ahora capturan `unidad: _labelUnidadInsumo(ins.unidad)` al costear, en las 3 funciones de cálculo.

**De paso, se cerró un hueco real** mientras se revisaba esto: Cemento/Agua/Agregados/Adiciones (las filas que vienen directo del Diseño de Mezcla) nunca marcaban `noEncontrado` — a diferencia de Mano de Obra/Maquinaria/Acero de Pretensionamiento/Otras Materias Primas, que sí avisan en rojo "(ya no existe)" cuando el nombre guardado ya no resuelve contra ningún ítem de Costos de Referencia. Si el `producto` de un material/agregado/adición no encontraba coincidencia exacta por nombre, el precio quedaba en `$0` **en silencio**, igual que los otros casos ya corregidos esta sesión (Operario de Maquinaria, Acero de Pretensionamiento, "Por estiba" en Reforzado/Pretensado) — mismo patrón de bug, ahora cerrado en el único punto de entrada de Materia Prima que todavía le faltaba.

### Acero de Pretensionamiento — ítem elegible, no nombre fijo (2026-08-25)

El usuario reportó que el precio del Acero de Pretensionamiento (ver arriba, "también es una materia prima") no se estaba arrastrando de Costos de Referencia. Causa: `_calcularCosteoPretensado()` buscaba el precio por un nombre fijo, `_precioInsumoPorNombre('Acero 5mm Pretensionamiento', ...)`, que tenía que coincidir letra por letra con lo registrado en Costos de Referencia — si el ítem real tenía otro nombre (o cualquier variación), el precio quedaba en `0` en silencio, sin ningún aviso (mismo tipo de fragilidad que ya se corrigió para "Operario de maquinaria" en Mano de Obra — un nombre fijo hardcodeado es fácil de desalinear del catálogo real).

- Campo nuevo en Rendimiento (sección 3, solo Pretensado): **"Ítem de Acero de Pretensionamiento"**, un `<select>` con el mismo catálogo de Costos de Referencia que ya usan Insumos y Otras Materias Primas (`_opcionesInsumoCosteo()`) — se elige el ítem real en vez de depender de que el nombre coincida. Guardado en `rendimiento.itemAceroPretensado`.
- `_calcularCosteoPretensado()`: `_precioInsumoPorNombre(r.itemAceroPretensado || 'Acero 5mm Pretensionamiento', ...)` — sin elegir nada (costeos ya guardados antes de este cambio), sigue intentando el nombre fijo de antes, para no dejar en `0` lo que ya venía funcionando. La fila del desglose ahora también marca `noEncontrado` si el ítem elegido (o el nombre de respaldo) no existe en Costos de Referencia — antes nunca se marcaba, aunque el precio fuera 0.
- `_costeoUsaInsumo()` (la función que decide qué costeos se ven afectados al cambiar un precio en Costos de Referencia, ver "Impacto en el catálogo" más abajo) actualizada para revisar `rendimiento.itemAceroPretensado` en vez del nombre fijo — y de paso se le agregó la revisión de "Otras Materias Primas" (`c.materiaPrimaExtra`), que se había quedado afuera cuando se agregó esa sección y nunca disparaba el aviso de impacto en precios.

**El desplegable ahora se acota solo a los ítems de acero de pretensionamiento (2026-09-19)** — a pedido del usuario: "genera un desplegable para poder escoger el tipo de acero de pretensionamiento. actualmente estamos trabajando con Acero de Pretensionamiento 5mm y Acero de pretensionamiento Torón 3/8, ambos ya están creados como una materia prima". Hasta esta fecha, "Ítem de Acero de Pretensionamiento" usaba `_opcionesInsumoCosteo()` — el mismo listado genérico de TODO Costos de Referencia que usan las filas de Insumos/Otras Materias Primas (cemento, arena, aditivos, acero figurado, alambre dulce...), lo que hacía difícil encontrar la opción correcta entre ítems que no aplican a este campo.

- `_opcionesAceroPretensadoCosteo(seleccionado)` (`js/costeo-producto.js`) — filtra `INSUMOS_COSTOS` a los nombres que contienen "pretensionamiento" (sin distinguir mayúsculas, sin exigir además la palabra "Acero" — ese único término ya es lo bastante específico). No hace falta mantener una lista fija de nombres: cualquier ítem nuevo de acero de pretensionamiento que se registre en Costos de Referencia con ese término en el nombre aparece solo, sin tocar código. Si no hay ninguno registrado, el `<select>` muestra un mensaje explicativo en vez de quedar vacío en silencio.
- Reemplaza a `_opcionesInsumoCosteo()` en los dos puntos donde se puebla este campo (`abrirModalCosteoProducto()` para un costeo nuevo, `editarCosteoProducto()` para uno existente, conservando la selección ya guardada) — el resto de desplegables de insumos de Costeo de Producto (Insumos, Otras Materias Primas) no se tocó, siguen mostrando el catálogo completo, que sí es correcto para esos campos.
- Verificado con un arnés real — 6 aserciones: el desplegable de un costeo nuevo trae exactamente los 2 ítems de pretensionamiento (nunca cemento/arena/acero figurado/alambre dulce), sin selección previa; al editar un costeo existente conserva la selección guardada; y el caso sin ningún acero de pretensionamiento registrado muestra el mensaje explicativo — sin errores de consola.

### La vista previa de precio en "Insumos"/"Otras Materias Primas" ignoraba el IVA del producto (2026-09-19)

El usuario reportó: "en la sección de materias primas del costeo de pretensados, me está arrastrando los precios de materias primas con IVA incluido, sabiendo que el producto que estoy costeando genera IVA... las demás materias primas las está arrastrando bien" — y al pedir precisión, señaló exactamente la tabla "Otras materias primas" (la fila con el desplegable + columna Precio + Cantidad/unidad), aclarando que **el resumen de costos final sí lo calculaba bien**.

- **Causa confirmada**: `renderMateriaPrimaExtraCosteo()` y `renderInsumosCosteo()` (`js/costeo-producto.js`) — las dos tablas donde se elige un insumo de un `<select>` y se muestra su precio de referencia EN VIVO mientras se arma el costeo — llamaban `calcularCostoInsumo(ins).valorFinal` directo, que siempre trae el precio **con** IVA, sin mirar si el producto que se está costeando genera IVA o no. El cálculo final (`_calcularCosteoPretensado()`/`_calcularCosteoReforzado()`/rama Vibrocompactado de `calcularCosteoProducto()`) ya usaba correctamente `_precioInsumoPorNombre(nombre, productoGeneraIva)` desde que existe la regla de IVA descontable — el bug era solo de esta vista previa por fila, que nunca se actualizó a ese mismo criterio cuando se agregó.
- **Regla de negocio** (ya documentada, sin cambios): si el producto genera IVA, ese IVA es descontable → se asume/muestra el precio SIN IVA de sus insumos. Si el producto está excluido de IVA, ese IVA no es descontable → se asume/muestra el precio CON IVA.
- **Fix**: nuevo helper `_productoGeneraIvaCosteoActual()` — lee el producto actualmente elegido en el campo de texto del formulario (`_productoDesdeTextoCosteo()`, mismo buscador que ya usa el resto del formulario) y devuelve si genera IVA, para poder aplicar la misma regla ANTES de guardar (cuando todavía no existe un `c` guardado del que leer `productoCodigo`). Las dos tablas ahora llaman `_precioInsumoPorNombre(nombre, _productoGeneraIvaCosteoActual())` en vez de `calcularCostoInsumo(ins).valorFinal` directo — mismo camino que ya usa el cálculo final, así que la vista previa por fila y el resumen ya no pueden desincronizarse.
- Verificado con un arnés real — 7 aserciones: con un producto que genera IVA, ambas tablas muestran el precio sin IVA (nunca el de con IVA); con un producto que NO genera IVA, ambas muestran el precio con IVA; y una regresión confirmando que el cálculo final (`calcularCosteoProducto()`) seguía calculando bien desde antes de este fix, sin verse afectado por él — sin errores de consola.

### "Minutos/unidad" y "Minutos/banco" — alternativa a Unidades/día y Días/banco para tareas puntuales cortas (2026-09-20)

El usuario, para Reforzado: "la mano de obra solo me deja determinar por unidades/día. Sin embargo, hay actividades puntuales de cuadrillas donde intervienen un tiempo parcial del día para una unidad, como... la cuadrilla de preparación de concreto, donde por ejemplo, se demoran media hora para la preparación de concreto de una unidad producida. ¿cómo podemos incluir esta opción?" — y luego, al construir el de Vibrocompactado/Reforzado, pidió explícitamente revisar Pretensado también: "revisa cómo lo estamos haciendo con pretensados para que quede algo coherente en todas las estructuras".

**El cálculo YA soportaba matemáticamente este caso** — "Unidades/día" de una fila siempre pudo ser un número grande derivado de una tarea corta (media hora/unidad ⇒ ~17 unidades/día en una jornada de 8,4h), pero exigía que el usuario hiciera esa conversión mentalmente (¿cuántas unidades cabrían en un día completo si la cuadrilla solo hiciera esto?) — una cuenta innecesaria y nada intuitiva para una tarea puntual de minutos. La mejora es de **entrada de datos**, no de fórmula: dejar digitar directamente el tiempo real de la tarea, y que la app haga la conversión.

- **`_unidadesDiaDesdeMinutos(minutosPorUnidad)`** (Vibrocompactado/Reforzado) y **`_bancosDiaDesdeMinutos(minutosPorBanco)`** (Pretensado) — ambas en `js/costeo-producto.js`, misma fórmula: `(horasPorDiaLaborado × 60) ÷ minutos`, con `horasPorDiaLaborado = PARAMETROS_MO.horasSemanales ÷ 5` — la MISMA base que ya usa `_totalCuadrilla()` (`js/costeo-mano-obra.js`) para sacar el valor/hora de una cuadrilla; no es una suposición nueva, es la jornada laboral ya configurada en Parámetros de Mano de Obra.
- **Nueva columna "Min/unidad"** en la tabla de Mano de Obra (sección 5) para Vibrocompactado/Reforzado, junto a "Unidades/día" — si se diligencia, tiene prioridad sobre "Unidades/día" de esa misma fila (más específico). Guardado en `row.minutosUnidadFila`.
- **Nueva columna "Min/banco"** para Pretensado, junto a "Días/banco" — mismo alivio, pensado en "banco" (el equivalente pretensado de "una unidad de esfuerzo": una colada que rinde varios metros lineales de una vez). Si se diligencia, tiene prioridad sobre "Días/banco" de esa misma fila. Guardado en `row.minutosBancoFila`.
- **Coherencia entre las 3 estructuras**: cada una conserva su propio par natural (Unidades/día ↔ Min/unidad para Vibrocompactado/Reforzado; Días/banco ↔ Min/banco para Pretensado) — no se intentó forzar una sola columna genérica para los tres tipos, porque "unidad" y "banco" no son la misma cosa (un banco puede rendir varias piezas), y el criterio de "solo mostrar los campos del tipo elegido" ya está establecido en toda esta sección del formulario.
- Ambos campos se guardan tal cual en la fila de `manoObra[]` (deep copy sin cambios en `_leerFormularioCosteo()`, no hizo falta tocarlo) y no aparecen en el detalle de solo lectura de un costeo guardado — mismo criterio ya establecido para "Unidades/día"/"Días/banco" (el detalle solo muestra el costo resultante por cuadrilla, no de dónde salió el rendimiento).
- Verificado con un arnés real — 20 aserciones: la conversión de minutos (Vibrocompactado/Reforzado y Pretensado) da el número esperado con la jornada configurada; el cálculo final respeta la prioridad minutos > unidades/día-o-días/banco propios > el de la línea, en los 3 tipos de estructura; y en la interfaz, las columnas "Min/unidad"/"Min/banco" aparecen y se ocultan según el tipo elegido, mostrando el valor guardado correctamente — sin errores de consola.

### Reorganización de las secciones 2-3: "Materias Primas" agrupa todo lo relacionado con insumos (2026-09-20)

Una ronda de ajustes de UI al formulario de Costeo de Producto, todos a pedido del usuario, todos confirmados de no afectar costeos ya guardados ("todas estas instrucciones deben afectar la estructura de los costeos, pero no deben afectar los costeos ya desarrollados, pues los datos de entrada hasta ahora no cambian") — ninguno cambia nombres de campos, formas de guardar datos, ni fórmulas; solo dónde y en qué orden se ven en el formulario:

1. **"Otras materias primas" ahora también existe en Reforzado, no solo en Pretensado** — el usuario, viendo el campo ya construido en Pretensado, pidió: "incluyamos la opción que tenemos en pretensados... para poder escoger materias primas adicionales utilizadas en el elemento" (insertos, placas de anclaje — igual de reales en un tubo o caja Reforzado que en una prelosa Pretensada). `_calcularCosteoReforzado()` ganó el mismo bloque que ya tenía `_calcularCosteoPretensado()` (`(c.materiaPrimaExtra || []).forEach(...)`, sumado a Materia Prima DESPUÉS de `desperdicio`, mismo criterio). La sección se muestra ahora si `esPretensado || esReforzado` (antes solo `esPretensado`); Vibrocompactado sigue sin ella, no se ha pedido. Para un costeo Reforzado guardado antes de este cambio, `materiaPrimaExtra` no existe → el `forEach` sobre `[]`/`undefined` no suma nada → el total es idéntico a como venía calculando.
2. **El numeral 2 ("Diseño de Mezcla") se renombró a "Materias Primas"** — más preciso ahora que la sección también contiene Acero Figurado/Alambre Dulce y Otras materias primas, no solo la selección del Diseño. El campo interno sigue llamándose "Diseño de Mezcla" donde corresponde (el propio `<select>`, el módulo de Calidad que lo administra) — solo cambió el título de la sección.
3. **Se intercambió el orden: "Rendimiento de producción" pasó a ser la sección 2, "Materias Primas" la sección 3** (antes era al revés). Cambio puramente de orden visual en el DOM — ningún id, handler ni referencia de `getElementById()` cambió, así que no tiene ningún efecto en el cálculo ni en cómo se cargan costeos guardados.
4. **"Acero Figurado (kg/unidad)" y "% Alambre Dulce" se movieron de "Rendimiento de producción" a "Materias Primas"** — el usuario señaló el porqué: "como tal esta es una materia prima y no depende del rendimiento". Se reubicó el bloque `#rendimiento-refuerzo-reforzado` completo (mismos ids `m-costeo-acero-kg`/`m-costeo-pct-alambre`, mismo `oninput`) a la sección "Materias Primas", justo después de la vista previa del Diseño y antes de "Otras materias primas". **El dato se sigue guardando exactamente igual** — `rendimiento.aceroKgUnidad`/`rendimiento.pctAlambre`, leído tal cual por `_calcularCosteoReforzado()` para el bloque de "🔩 Refuerzo" (que sigue siendo una categoría de costo aparte de Materia Prima en el resumen, eso no cambió) — solo se movió dónde se ve el campo en el formulario, no dónde vive el dato ni cómo se calcula.
- Verificado con un arnés real — 19 aserciones: el cálculo de Reforzado con una materia prima extra da el total correcto y el desperdicio no se le aplica a esa fila extra; la sección "Otras materias primas" aparece en Reforzado, sigue oculta en Vibrocompactado, y sigue visible en Pretensado (regresión); los títulos y el orden real en el DOM de las secciones 2/3 son los nuevos; un costeo Reforzado "viejo" (sin `materiaPrimaExtra`, con `aceroKgUnidad`/`pctAlambre` ya guardados) calcula exactamente los mismos totales y el mismo Refuerzo que antes de este cambio; y el bloque de Acero Figurado/Alambre Dulce aparece dentro de "Materias Primas" (no de "Rendimiento"), visible solo en Reforzado — sin errores de consola.

### El operario de maquinaria ahora sigue en vivo el ritmo de su máquina (2026-09-21)

El usuario reportó: "la maquinaria permite agregar la mano de obra correspondiente al operario de dicha máquina, pero al ingresar el valor de min/unidad, no se actualiza automáticamente al valor de la mano de obra del operario asociado". Causa: el botón "👷 Asignar operario" (`_asignarOperarioMaquina()`) copiaba el ritmo de la máquina (Unidades/día, Min/unidad, o Días/banco en Pretensado) a la nueva fila de Mano de Obra UNA SOLA VEZ, al momento de crearla — era una copia, no un vínculo. Si después se corregía el ritmo en la fila de la máquina, el operario ya creado se quedaba con el valor viejo, sin ningún aviso.

- **`_sincronizarOperarioMaquina(nombreMaquina, campo, valor)`** (nueva): busca en Mano de Obra la fila cuya `nota` sea exactamente `"Operario de <nombre de la máquina>"` (el mismo texto que ya escribía `_asignarOperarioMaquina()` al crearla) y le copia el campo que se acaba de editar. Si esa máquina nunca tuvo un operario asignado con el botón, no encuentra ninguna fila y no hace nada — no crea una fila nueva ni avisa, es puramente un "si existe, se actualiza".
- Se llama desde los mismos `oninput` que ya editan "Unidades/día"/"Min/unidad" (Reforzado, Elemento Simple) y "Días/banco" (Pretensado) en la tabla de Máquinas — cada tecleo que cambia el ritmo de la máquina empuja el mismo valor al operario vinculado, y se vuelve a dibujar Mano de Obra para que se vea de inmediato.
- Es de una sola vía (máquina → operario): el ritmo real es el de la máquina, el operario la sigue — editar el operario directamente en su propia fila de Mano de Obra NO cambia la máquina, mismo criterio con el que ya se pensó el botón original.
- Fuera de alcance a propósito: si se cambia CUÁL máquina tiene asignada esa fila (el desplegable "Máquina"), el vínculo por nombre queda apuntando al nombre viejo — mismo tipo de fragilidad ya aceptada en otros vínculos por nombre de la app (ej. Acero de Pretensionamiento), no se pidió resolver ese caso.
- Verificado con un arnés real — 9 aserciones: la sincronización actualiza Unidades/día, Min/unidad y Días/banco de un operario ya creado sin necesidad de volver a pulsar el botón; una fila de Mano de Obra sin vínculo no se toca y no revienta; y una prueba de integración disparando el evento `input` real sobre el propio `<input>` de la tabla (no solo llamando la función directo) confirma que el operario queda sincronizado — sin errores de consola.

### Indicador "$/m³" en el Precio de venta sugerido (2026-09-21)

A pedido del usuario: "al final del formulario donde ponemos el precio de venta, incluyamos un indicador de precio por metro cúbico, que no es más que dividir el precio de venta entre el volumen de concreto de la pieza". Se agregó al mismo bloque `_pintarPrecioSugerido()` que ya arma la sección 8 — un solo punto que alimenta tanto el formulario en vivo como el consolidado de solo lectura, así que el indicador aparece en los dos lugares sin duplicar código.

- `_volumenUnidadM3Costeo(c, k)` (nueva): en Reforzado, Pretensado y Elemento Simple usa `k.volumenUnidadM3` directo — ya es un dato del formulario. En Pretensado ese volumen es "por metro lineal", pero como su precio sugerido también se calcula por ml, la razón precio÷volumen sigue dando $/m³ real (el "ml" se cancela en la división). Vibrocompactado no tiene ese campo — se deriva de `capacidadCochadaM3 ÷ Unidades/Bache` (m³ de la mezclada completa ÷ cuántas unidades rinde), el mismo criterio con el que ya se costea su Materia Prima.
- Se muestran dos filas nuevas al final de la sección: "💧 $/m³ — Lista sugerido" y "$/m³ — Mínimo sugerido", cada una dividiendo el precio sugerido correspondiente entre ese volumen. Sin volumen disponible (dato aún sin diligenciar), muestra "—" en vez de un error o un `Infinity`.
- Verificado con un arnés real — 16 aserciones: el cálculo da el valor exacto esperado en los 4 tipos de estructura (incluida la derivación de Vibrocompactado desde capacidad de cochada); el caso sin volumen no explota y muestra "—"; una integración real con `calcularCosteoProducto()` confirma que `_volumenUnidadM3Costeo()` lee el campo correcto del cálculo real (no solo de un mock) — sin errores de consola.

### Bug: "Elige el tipo de estructura" al guardar un costeo Elemento Simple (2026-09-21)

El usuario reportó el aviso "Elige el tipo de estructura (por ahora solo Vibrocompactado, Reforzado y Pretensado están disponibles)" al intentar guardar un costeo recién armado de tipo Elemento Simple. Causa: `guardarCosteoProducto()` tenía su PROPIA validación de tipo, hardcodeada por separado del placeholder de `_elegirTipoEstructuraCosteo()` (que sí se había actualizado al construir Elemento Simple el día anterior) — se pasó por alto este segundo punto de validación, así que el formulario dejaba elegir y calcular el tipo nuevo con total normalidad, pero rechazaba el guardado al final. Corregido cambiando la comparación `!==` encadenada por `!['vibrocompactado','reforzado','pretensado','elemento_simple'].includes(tipoElegido)`, y se revisó el resto del archivo por si había más enumeraciones de tipos hardcodeadas sueltas (no había ninguna otra). Verificado — sin arnés nuevo, la corrección es la misma lista ya usada y probada en `_elegirTipoEstructuraCosteo()`.

### Nueva estructura "Elemento Simple" — piezas de concreto sin refuerzo automático (2026-09-20/21)

El usuario pidió "una nueva estructura de costeo, para elementos no reforzados". Al confirmar el alcance, quedó claro que el motor de cálculo debía ser IDÉNTICO al de Reforzado (Diseño de Mezcla × volumen real de la pieza, Mano de Obra/Máquinas con rendimiento por fila anulable — Unidades/día, Min/unidad —, Otras materias primas, Insumos por día/directo/estiba), quitando SOLO la sección de "🔩 Refuerzo" (Acero Figurado kg/unidad + % Alambre Dulce automático). El nombre final no fue "No Reforzado" sino **"Elemento Simple"**, porque el usuario aclaró un matiz real: "puede ser reforzado... pero el refuerzo lo incluiríamos como una materia prima más" — es decir, un elemento de este tipo SÍ puede llevar algo de acero puntual, solo que sin la derivación automática (% Alambre Dulce) que tiene Reforzado; ese acero se agrega como cualquier otra fila de "Otras materias primas", con cantidad digitada a mano.

- `_calcularCosteoElementoSimple(c)` es prácticamente un clon de `_calcularCosteoReforzado(c)` (mismo `DENSIDAD_CONCRETO_KG_M3`, misma lógica de Materia Prima/Mano de Obra/Máquinas — incluida "Amortizar en (uds)" para moldes y el Combustible ACPM automático para Montacargas/Minicargador — e Insumos), pero sin leer `r.aceroKgUnidad`/`r.pctAlambre` y devolviendo `refuerzo: 0, refuerzoDetalle: []` (mismo patrón que ya usaba Vibrocompactado para "apagar" una sección que no le aplica). El resto de la pantalla (resumen, detalle de solo lectura, consolidado) ya sabía ignorar Refuerzo cuando viene vacío — no hizo falta tocar esa parte.
- Campos de Rendimiento propios (`m-costeo-volumen-unidad-simple`, `m-costeo-unidades-dia-simple`) — deliberadamente NO comparten id con los de Reforzado, mismo criterio ya establecido entre Reforzado y Pretensado (cada tipo tiene sus propios campos aislados, aunque el concepto sea idéntico, para que cambiar de tipo en el mismo formulario nunca arrastre un valor de otro tipo por accidente).
- Extendido a Elemento Simple, en todo lo que antes solo cubría Reforzado: "Otras materias primas" visible; columnas "Unidades/día"/"Min/unidad" de Máquinas; reparto por defecto "Por día" al agregar un insumo nuevo (evita el mismo bug de coherencia ya documentado — "Por estiba" por defecto ahí no tiene con qué repartir); y el botón "👷 Asignar operario" copia `unidadesDiaFila`/`minutosUnidadFila` igual que en Reforzado.
- **Bug real encontrado durante la propia verificación** (antes de que el usuario lo viera): el resumen en vivo (`_actualizarResumenCosteo()`) y el consolidado de solo lectura (`abrirDetalleCosteoProducto()`) tenían un `if/else` de 3 vías (Pretensado / Reforzado / "todo lo demás = Vibrocompactado") que no conocía el tipo nuevo — al elegir Elemento Simple, caían por accidente en la rama de Vibrocompactado y reventaban con `Cannot read properties of undefined (reading 'toLocaleString')` sobre `k.capacidadCochadaM3` (un campo que Elemento Simple, igual que Reforzado, no devuelve). Se corrigió agregando la rama explícita de Elemento Simple en los dos lugares, y se blindaron con `|| 0` los `.toLocaleString()` de esa rama por si vuelve a faltar un campo en el futuro.
- Sin ningún efecto sobre Vibrocompactado/Reforzado/Pretensado: es un tipo nuevo, aislado (su propio `tipoEstructura: 'elemento_simple'`, sus propios ids de formulario) — los costeos ya guardados de los otros tipos calculan exactamente igual que antes.
- Verificado con un arnés real — 24 aserciones: el despachador (`calcularCosteoProducto`) enruta correctamente; Materia Prima sale de Diseño × volumen igual que Reforzado; Otras materias primas se suma bien (incluido un caso de "acero puntual" ahí, no en Refuerzo); Mano de Obra y Máquinas respetan Min/unidad, Amortizar-en-uds (molde) y el ACPM automático; Insumos reparte bien entre Consumos/Otros; la interfaz muestra los bloques correctos (Rendimiento propio, Otras materias primas, columnas de Máquinas) y mantiene ocultas las secciones que no aplican (Refuerzo, Días/banco de Pretensado); Reforzado sigue calculando su Refuerzo exactamente igual (regresión); y el reparto por defecto y el botón de asignar operario funcionan igual que en Reforzado — sin errores de consola.

### Los desplegables de "Otras materias primas" e "Insumos" ya no se mezclan (2026-09-20)

El usuario reportó: "en materias primas, el desplegable me muestra tanto materias primas como insumos, y en insumos me muestra también materias primas como insumos" — correcto: ambos desplegables (`renderMateriaPrimaExtraCosteo()`, `renderInsumosCosteo()`) llamaban a la MISMA función sin filtrar, `_opcionesInsumoCosteo()`, que listaba TODO `INSUMOS_COSTOS` tal cual (cemento y arena mezclados con energía, agua y ACPM, en los dos lados).

- Costos de Referencia ya clasifica cada ítem con `categoria` (`'materia_prima'` o `'insumo_cif'`, `CATEGORIAS_REFERENCIA` en `costeo-referencia.js`) desde que se da de alta — no era un dato nuevo que hubiera que inventar. Se reemplazó la función única por `_opcionesInsumoPorCategoria(seleccionado, categoria)` + dos wrappers: `_opcionesMateriaPrimaExtraCosteo()` (solo `'materia_prima'`, usado en "Otras materias primas") y `_opcionesConsumoCosteo()` (solo `'insumo_cif'`, usado en "Insumos"). El desplegable de Acero de Pretensionamiento (2026-09-19) no cambió — sigue acotado por NOMBRE, ya que "materia_prima" solo no basta para distinguirlo de cemento/arena/aditivos.
- Sin cambio de datos: un costeo ya guardado con una fila de "Otras materias primas" o "Insumos" sigue mostrando el ítem seleccionado tal cual (el filtro solo aplica a qué se puede ELEGIR de ahora en adelante, no borra ni reinterpreta lo ya elegido).
- Verificado con un arnés real — 11 aserciones: cada desplegable lista solo su categoría y excluye la otra; una categoría sin ítems muestra un mensaje claro en vez de una lista vacía confusa; y una fila ya guardada con un ítem de la categoría correcta se sigue viendo seleccionada al renderizar — sin errores de consola.

**Sobre la segunda parte de la pregunta** ("revisa en reforzados cómo estás clasificando los insumos, pues los consumos me aparecen en ceros y se muestran en Otros"): se revisó la lógica de `_calcularCosteoReforzado()` línea por línea contra la de Pretensado (que usa el mismo mecanismo) y **no hay ningún error de código** — lo que decide si un insumo cae en "⚡ Consumos", "📎 Otros insumos" o "📦 Empaque" es el campo **"reparto"** de esa fila (un desplegable propio de cada fila de Insumos, independiente de la categoría de Costos de Referencia): "Por día" → Consumos (÷ Unidades/día de la línea), "Directo" → Otros (cantidad × precio, sin repartir), "Por estiba" → Empaque. Que "Consumos" salga en $0 mientras esos mismos ítems aparecen en "Otros" indica que esas filas puntuales tienen el reparto en **"Directo"** en vez de **"Por día"** — probablemente arrastrado de antes de que quedara arreglado el valor por defecto ("Por estiba" por defecto en Reforzado, documentado arriba, en "N° de hilos..."/"Días/banco"), o cambiado a mano en algún momento. La fila nueva sí trae "Por día" por defecto en Reforzado y Pretensado (`agregarInsumoCosteo()`). Revisando las filas de Insumos del costeo afectado y cambiando su "reparto" a "Por día" debería moverlas a "Consumos" con el valor correcto.

### "Amortizar en (uds)" por fila — moldes compartidos entre varios productos (2026-09-20)

El usuario preguntó cómo meter al sistema los moldes de tubos, cajas y demás productos (distintos de máquinas como la Columbia o las moldeadoras). Su estructura anterior en Excel tenía "moldes tipo" (Tipo 1, Tipo 2...) con un valor arrastrado, y en cada costeo decidía en cuántas unidades amortizarlo — eso le evitaba tener que cargar un molde distinto por cada producto que lo usa. El modelo de Maquinaria y Equipos ya calculaba bien la depreciación de un molde (`baseVidaUtil:'usos'`, pensado justo para "máquinas cuyo desgaste depende del uso, no del calendario" — un molde, exactamente), pero la vida útil en usos (`usosTotal`) vivía SOLO en el catálogo, compartida por todos los costeos que usaran ese molde — sin la flexibilidad de decidir la base de amortización costeo por costeo que sí tenía en Excel.

- Cada fila de Máquinas tiene una columna nueva, **"Amortizar en (uds)"**, visible en los 3 tipos de estructura (no solo en uno, porque un mismo molde se puede reutilizar entre productos de distinto tipo). Vacío = sigue usando la vida útil en usos configurada en Maquinaria y Equipos, sin ningún cambio; con un valor, ese número reemplaza la vida útil SOLO para ese costeo puntual, sin tocar el catálogo ni afectar a ningún otro producto que comparta el mismo molde.
- **Alcance corregido dos veces el mismo día, ambas a pedido explícito del usuario, cada vez más preciso**: la primera versión activaba el override en cualquier máquina con unidad de uso "Ciclo" — el usuario no quedó conforme ("no me gustó el último cambio") porque eso mostraba la columna como un input editable en CUALQUIER fila 'ciclo', sin distinguir si esa máquina era realmente un molde. Se cambió a detectar el molde por el NOMBRE en vez de por su unidad de uso — mismo criterio que ya se usa para acotar el desplegable de Acero de Pretensionamiento (`/pretensionamiento/i`) — y de inmediato el usuario lo acotó aún más: "incluso... solo los que digan 'Molde tipo...'". Quedó en `_esMaquinaMolde(maq)`: el nombre debe EMPEZAR con "Molde Tipo" (`/^molde\s+tipo/i`, sin distinguir mayúsculas) — así "Molde Tipo 2" SÍ activa el override, pero "Repuesto para Molde Tipo 5" u "Otro Molde Cualquiera" NO, aunque ambos contengan la palabra "molde". Para el resto de las máquinas, la celda de esa fila ni siquiera muestra un input — se ve un "—" en blanco, para no invitar a diligenciar un campo que no tendría ningún efecto.
- La fórmula reutiliza `calcularCostoMaquina()` tal cual — mismo valor de compra, % de rescate y % de mantenimiento del molde — sustituyendo únicamente su capacidad total de vida útil por el valor de la fila (`_costoUnidadMaquinaPorUsosFila(maq, usosFila)`, que arma un objeto temporal `{...maq, baseVidaUtil:'usos', usosTotal:usosFila}` y le pasa la función de siempre). Así la depreciación/mantenimiento nunca se calcula dos veces con fórmulas distintas — si mañana cambia la fórmula de `calcularCostoMaquina()`, este override la hereda automáticamente.
- El "Costo Unidad" que se ve en el detalle de Maquinaria del costeo refleja el valor con el override ya aplicado (para que sea transparente de dónde sale la cifra), pero el "Costo Unidad" que se ve en la propia pantalla de Maquinaria y Equipos NO cambia — esa sigue mostrando la vida útil real del catálogo, el override es exclusivo de ese costeo.
- Sin migración de datos ni cambio a costeos ya guardados: un costeo con un molde y sin "Amortizar en (uds)" diligenciado (todo lo guardado hasta ahora) sigue calculando exactamente con la vida útil del catálogo, como siempre.
- **Bug real encontrado al probarlo en vivo, corregido el mismo día**: el usuario reportó "no me está funcionando" con una captura donde una fila recién creada con "Molde Tipo 1" seguía mostrando "—" tanto en "Costo" como en "Amortizar en (uds)". Causa: el `<select>` de "Máquina" de cada fila solo llamaba a `_actualizarResumenCosteo()` en su `onchange` — nunca a `renderMaquinasCosteo()` — así que al ELEGIR una máquina distinta, esa fila se quedaba con las celdas calculadas en el render anterior (cuando la fila todavía estaba vacía o tenía otra máquina), aunque el propio `<select>` sí mostrara la nueva selección (el navegador refleja el cambio del control, no las demás celdas de la fila). Este bug ya existía desde antes para la columna "Costo" (cosmético, pasaba desapercibido), pero con "Amortizar en (uds)" se volvió bloqueante: no había forma de que apareciera el input hasta que algo más disparara un re-render de la tabla. Se corrigió agregando `renderMaquinasCosteo()` al `onchange` (mismo patrón que ya usan los desplegables de Insumos y Otras materias primas, que sí lo tenían) — ahora cambiar de máquina en una fila refresca al instante su "Costo" y su "Amortizar en (uds)".
- Verificado con un arnés real — 32 aserciones en total entre las tres rondas: la fórmula con override da el resultado exacto esperado (probado contra el cálculo manual completo, con rescate y mantenimiento no-cero) en los 3 tipos de estructura, incluida la rama "ciclo directo" de Reforzado y la rama "una vez por banco" de Pretensado; sin override, el resultado es idéntico al de antes del cambio (regresión); el criterio final por nombre distingue correctamente "Molde Tipo 2" (sí aplica) de "Repuesto para Molde Tipo 5" y "Otro Molde Cualquiera" (no aplica, aunque ambos contengan "molde"), sin distinguir mayúsculas/minúsculas; y se reprodujo el bug real paso a paso (fila vacía → elegir "Molde Tipo 1" → la celda de Costo y el input de "Amortizar en (uds)" aparecen de inmediato; cambiar luego a una máquina normal → el input desaparece y vuelve el "—") — sin errores de consola.

### Columna "Valor de compra" en Máquinas y Equipos (2026-09-20)

A pedido del usuario, la tabla de Máquinas y Equipos ahora muestra el valor de compra de cada máquina en una columna propia (entre "Máquina/Equipo" y "Unidad de uso", mismo orden en que aparece en el formulario de alta/edición) — antes solo se veía indirectamente dentro del desglose de depreciación al editar una máquina, no en el listado. Cambio puramente de presentación en `renderCosteoMaquinaria()` (`js/costeo-maquinaria.js`): no toca `calcularCostoMaquina()` ni ningún dato guardado. Verificado junto con el arnés de arriba — la celda nueva muestra el valor de compra formateado correctamente.

### Combustible ACPM automático para Montacargas/Minicargador (2026-09-20)

El usuario pidió: "para los equipos de montacargas y minicargador, agrega siempre por defecto la asignación de 1 galón de acpm por hora, por equipo" — y de inmediato advirtió el riesgo real: "en los vibrocompactados, lo puse manual. revisa que no se duplique el consumo de acpm con esta nueva condición" (en Vibrocompactado, "Combustible ACPM" viene precargado como insumo manual — 16 galones/día por defecto, editable — en la lista `_INSUMOS_DEFECTO_VIBROCOMPACTADO`, y el propio código ya documentaba que Pretensado también admite cargarlo igual a mano en Insumos).

- Cada máquina cuyo nombre contiene "Montacargas" o "Minicargador" (sin importar mayúsculas — `/montacargas|minicargador/i`) y cuya unidad de uso es "Día" ahora suma automáticamente, en los 3 tipos de estructura (Vibrocompactado, Reforzado, Pretensado), un costo de combustible = **1 galón/hora × horas de la jornada laboral estándar** (`PARAMETROS_MO.horasSemanales ÷ 5`, la misma jornada que ya usan "Min/unidad"/"Min/banco") **× precio del galón de "Combustible ACPM"** (el mismo insumo que ya existe en Costos de Referencia, con la misma regla de IVA descontable/no descontable que el resto del costeo). Ese total diario se reparte entre unidades exactamente con el mismo divisor que ya usa el costo propio de esa fila de máquina — el de línea, o el propio de la fila si tiene "Unidades/día"/"Min/unidad" (Reforzado) o "Días/banco" (Pretensado) diligenciado — así que hereda automáticamente cualquier ajuste de "uso real" que ya se le haya dado a esa máquina.
- Aparece como una **fila nueva y separada** ("Combustible ACPM (Montacargas 3 TON)", por ejemplo) — originalmente en el detalle de Maquinaria; **reclasificada al detalle de Consumos desde 2026-10-19, ver más abajo** —, no se mezcla con el costo propio de depreciación/mantenimiento de la máquina (ese "Costo Unidad" que se ve en la pantalla de Maquinaria y Equipos no cambió ni se tocó) — así queda transparente en el consolidado de dónde sale cada peso.
- **Protección contra duplicado**: si el propio costeo YA tiene una fila de Insumos con un nombre que contiene "ACPM" (con o sin la palabra "Combustible" delante), la asignación automática se omite por completo para todas las máquinas de ese costeo — sin importar el tipo de estructura. Esto cubre tanto el caso ya conocido de Vibrocompactado (que trae el insumo manual por defecto) como cualquier costeo de Reforzado o Pretensado donde alguien también lo haya cargado a mano.
- Sin migración de datos ni cambio de modelo: no se agregó ningún campo nuevo a `maquinas[]` ni a ningún costeo guardado — la condición se evalúa en cada cálculo, a partir del nombre de la máquina y de si hay o no un insumo de ACPM manual en ese costeo puntual. Un costeo guardado con un Montacargas/Minicargador y SIN el insumo manual empezará a mostrar este costo adicional la próxima vez que se abra o recalcule — es el comportamiento buscado, no un efecto secundario.
- Verificado con un arnés real — 22 aserciones: el costo automático da el valor esperado en los 3 tipos de estructura, respeta la regla de IVA (con/sin), usa el mismo divisor de fila que el costo propio de la máquina (probado con "Unidades/día" propio en Reforzado y "Días/banco" propio en Pretensado); se omite por completo cuando hay ACPM manual en Insumos (probado en Vibrocompactado y en Pretensado) sin afectar el cálculo del insumo manual en sí; una máquina de control que no es Montacargas/Minicargador nunca lo recibe; una máquina Montacargas con unidad de uso distinta a "Día" (caso límite) tampoco lo recibe; una fila de máquina huérfana (ya no existe en el catálogo) sigue sin explotar; y el detalle de solo lectura renderiza la fila nueva correctamente — sin errores de consola.

#### Reclasificado de Maquinaria a Consumos (2026-10-19)

El usuario, viendo el resumen detallado real de un costeo, pidió: "en los resúmenes detallados de los costeos, en la sección de maquinaria, estamos incluyendo el acpm de las máquinas. este insumo debe ser parte del resumen de consumos. hagamos la reclasificación, sin modificar el cálculo del combustible" — la fila "Combustible ACPM (Montacargas 3 TON)" vivía dentro de "🔧 Maquinaria" (ver arriba, "Aparece como una fila nueva y separada en el detalle de Maquinaria"), pero conceptualmente es un consumo (energía/agua/combustible), no un costo de la máquina en sí.

- **El cálculo del costo NO cambió** — sigue siendo exactamente `_costoAcpmDiaMaquinaAutomatico()` (1 galón/hora × horas de jornada × precio del galón), dividido entre el mismo divisor de siempre (unidades/día de línea, o el propio de la fila en Reforzado/Pretensado). Lo único que cambia es a cuál de las dos bolsas (`maquinaria`/`maquinariaDetalle` vs `consumos`/`consumosDetalle`) se suma — `totalUnidad` (el costo final del producto) queda idéntico, porque es la suma de TODAS las categorías: mover un monto de una bolsa a otra no cambia el total.
- En los 4 cálculos que tienen esta lógica (`calcularCosteoProducto`/Vibrocompactado, `_calcularCosteoReforzado`, `_calcularCosteoElementoSimple`, `_calcularCosteoPretensado`, todos en `js/costeo-producto.js`) se tuvo que **adelantar la declaración de `consumos`/`consumosDetalle`** a ANTES del loop de Maquinaria (en vez de en la sección "Insumos y consumos" más abajo, donde vivían antes) — el ACPM automático se calcula DENTRO del loop de Maquinaria (depende de cada fila de máquina), así que necesita esas variables ya declaradas en ese punto; el loop de Insumos que viene después sigue sumando sobre esas MISMAS variables (no las vuelve a declarar).
- La fila pasa de la forma que esperaba Maquinaria (`{ nombre, unidadUso, costoUnidad, costo }`, columna "Cantidad" siempre en "—") a la forma que espera Consumos (`{ nombre, cantidad: null, unidad, precio, costo }`) — mismo renderizador compartido `_filaDetalleCosteo()` para ambas secciones, así que el único cambio real es la categoría; los números que se ven ($/día y costo/unidad) no cambiaron.
- Verificado con un arnés real — 23 aserciones: en los 4 tipos de estructura, la fila de ACPM ya NO aparece en `maquinariaDetalle` y SÍ aparece en `consumosDetalle` con el costo esperado (recalculado a mano para cada uno); `totalUnidad` sigue siendo exactamente la suma de todas las categorías devueltas; la protección contra duplicado (ACPM manual en Insumos) sigue sin duplicar nada; y el HTML renderizado del resumen detallado (`_seccionesDetalleCosteo()`) ubica el texto "Combustible ACPM" dentro del bloque de "⚡ Consumos", no dentro del de "🔧 Maquinaria" — sin errores de consola.

### Máquinas de Reforzado: asignación por uso real, no todo el día (2026-09-20)

El usuario reportó, con una captura de "Máquinas involucradas" en un costeo Reforzado (ej. "Puente Grúa 10 TON $262.500,00/Día"): "la maquinaria está asumiendo como si se usara todo el día para la producción. revisa en el costeo de pretensados para que lo pongamos igual y podamos asignar de acuerdo al uso real que se le da". Causa: en `_calcularCosteoReforzado()`, cualquier máquina con `unidadUso==='dia'` dividía SIEMPRE su costo/día entre el `unidadesDia` de la línea (el rendimiento general del producto) — sin ninguna forma de decir "esta máquina en particular solo interviene X minutos por unidad, o rinde menos unidades/día que el resto de la línea". Pretensado ya tenía ese escape desde antes ("Días/banco" por fila, 2026-08-25); Reforzado no.

- Se agregaron a cada fila de Máquinas (solo visibles en Reforzado, solo en máquinas con unidad de uso "por día"): **"Unidades/día"** (cuántas unidades completa ESA máquina en un día — vacío = usa el rendimiento de la línea, igual que antes) y **"Min/unidad"** (minutos que le toma a esa máquina intervenir en una unidad — para usos puntuales cortos, como una grúa que solo levanta una pieza unos minutos; si se llena, manda sobre "Unidades/día"). Reutiliza tal cual el helper `_unidadesDiaDesdeMinutos()` ya construido para Mano de Obra (2026-09-20): `(horas laborales/día × 60) ÷ minutos`.
- Prioridad de cálculo por fila: `minutosUnidadFila` (si tiene valor) > `unidadesDiaFila` propio > `unidadesDia` de la línea (comportamiento de siempre) — misma jerarquía que ya usa Mano de Obra.
- El botón "👷 Asignar operario" (que copia el ritmo de una máquina a una nueva fila de Mano de Obra "Operario de maquinaria") ahora también copia `unidadesDiaFila`/`minutosUnidadFila` en Reforzado, igual que ya copiaba `bancosDiaFila` en Pretensado — para que el operario asignado a esa máquina puntual quede con el mismo ritmo real, no el de toda la línea.
- Cambio **deliberadamente acotado a Reforzado** — es la estructura sobre la que se recibió la queja. Vibrocompactado tiene la misma limitación de fondo (sus máquinas 'por día' también usan siempre el rendimiento de la línea), pero no se tocó porque no se ha pedido; si en algún momento hace falta ahí también, es la misma extensión.
- Sin efecto en máquinas 'm³' o 'ciclo' (no usan `unidadesDia` para nada) ni en costeos ya guardados: una fila de máquina sin `unidadesDiaFila`/`minutosUnidadFila` (todo lo guardado hasta ahora) sigue calculando exactamente con el `unidadesDia` de la línea, como siempre.
- Verificado con un arnés real — 12 aserciones: prioridad de cálculo (minutos > unidades/día propio > línea) en una máquina 'día'; una máquina 'm³' no se ve afectada; las columnas nuevas aparecen solo en Reforzado y se ocultan en Vibrocompactado/Pretensado (con las columnas propias de Pretensado —Días/banco, N° hilos— confirmadas intactas como control de regresión); el botón "👷" copia los campos nuevos a Mano de Obra; y un costeo Reforzado "viejo" (fila de máquina sin los campos nuevos) calcula el mismo total que antes de este cambio — sin errores de consola.

### N° de hilos del elemento reemplaza el checkbox "× hilo" (2026-08-25)

El usuario reportó que la Prensa de Tensionamiento no estaba costeando bien: "el cálculo lo debemos hacer así: valor del ciclo × metros lineales/banco / número de hilos (que no son los del banco, sino los del elemento, que se ponen en el cuadro 4)". Causa: el checkbox "× hilo" existente usaba SIEMPRE `hilosBanco` (Hilos de pretensado/banco, Rendimiento sección 3) — el total de hilos de TODO el banco. Pero el elemento real que se está fabricando (ej. "Vigueta H11 2H") puede tener MENOS hilos que el banco completo si el banco produce varias piezas a la vez — un dato que hasta ahora no tenía dónde diligenciarse.

- El checkbox "× hilo" se eliminó (a pedido del usuario: "no le veo mucho sentido") y se reemplazó por un input numérico, **"N° hilos"**, en la misma columna de la tabla de Máquinas (solo Pretensado) — vacío = la máquina reparte igual que el resto de su categoría (por banco/m³/día, sin cambios); con valor > 0 = se usa una vez por cada hilo **de ese elemento**, no del banco. La presencia del valor reemplaza al checkbox como el "interruptor" — un campo menos que mantener sincronizado.
- Fórmula, confirmada por el usuario contra un ejemplo (Prensa de Tensionamiento $630/ciclo, banco 840 ml, 2 hilos del elemento → $1,50/ml, no los $264.600/ml que daría multiplicar en vez de dividir por metros): `costo = costoUnidad × row.numeroHilos ÷ Metros lineales/banco` — misma estructura que ya tenía el checkbox "× hilo", solo que con `row.numeroHilos` (nuevo, por fila, del elemento) en vez de `hilosBanco` (de línea, del banco completo).
- `hilosBanco` (Rendimiento, sección 3) no cambió de significado ni de uso en ningún otro lado — sigue siendo el total del banco, usado tal cual en el Acero de Pretensionamiento (`cantidadAcero = hilosBanco × Longitud bruta del hilo ÷ Metros lineales/banco`, sin tocar).
- Sin migración de datos: los costeos ya guardados con el checkbox `porHilo` marcado (si alguno) pierden ese comportamiento en silencio — vuelven al reparto por defecto de su unidad de uso hasta que alguien les diligencie "N° hilos" a mano. Se decidió no migrar porque, según el propio usuario, el checkbox no tenía uso real hoy ("no le veo mucho sentido").

### Días/banco en vez de Bancos/día (2026-08-25)

El usuario reportó, con una captura real de Mano de Obra en un Pretensado, que la columna "Bancos/día" invita a un error de captura: es mucho más natural pensar "¿cuánto tiempo del día le dedico a esta actividad?" que "¿cuántos bancos completo por día?" — y esas dos preguntas piden números RECÍPROCOS, no el mismo número. En la captura, Operario de Montacargas tenía `0,5` y Operario de Minicargador `0,2` en la columna "Bancos/día" — pero los valores reales validados contra el Excel (ver arriba) son Montacargas **2** bancos/día y Bobcat/Minicargador **5** bancos/día. `0,5` y `0,2` son exactamente los recíprocos de `2` y `5`: quien cargó esos datos estaba pensando en "días que le toma completar un banco" (0,5 día, 0,2 día) y los escribió tal cual en un campo que en realidad esperaba la tasa contraria — el costo de esas dos filas quedaba varias veces más alto de lo real, en silencio, sin ningún error.

Corrección — **input transform puro, sin tocar el dato guardado ni la fórmula**:

- `_diasBancoTexto(bancosDia)` / `_bancosDiaDesdeDias(valorDias)` (`js/costeo-producto.js`) — el primero convierte lo guardado (`bancosDiaFila`/`bancosDiaLinea`, siempre bancos/día) a lo que se MUESTRA en el input (`1 / bancosDia`, redondeado a 4 decimales); el segundo hace el camino inverso al escribir. `bancosDiaFila`/`bancosDiaLinea` **siguen significando exactamente lo mismo que siempre** (bancos/día, la tasa que ya usan `unidadesDiaFila = bancosDiaFila × Metros lineales/banco` y todas las fórmulas de costo) — no hay ninguna migración de datos ni reinterpretación silenciosa de lo ya guardado. Vacío ↔ vacío en los dos sentidos (mismo criterio "hereda de línea" de siempre).
- Aplicado en los 3 puntos que antes leían/escribían "Bancos/día" directo: la columna de Máquinas (`renderMaquinasCosteo()`), la columna de Mano de Obra (`renderManoObraCosteo()`) y el campo de línea en Rendimiento (`m-costeo-bancos-dia`, sección 3) — los tres relabelados **"Días/banco"** (`cotizaciones.html`), y los paneles de solo lectura (resumen, consolidado, preview de "Duplicar") que mostraban el valor también.
- `_asignarOperarioMaquina()` (botón 👷) no necesitó ningún cambio — copia `row.bancosDiaFila` tal cual entre la fila de Máquina y la fila nueva de Mano de Obra, y como el dato guardado sigue siendo bancos/día en ambos lados, la copia sigue siendo correcta sin tocarla.
- Efecto en costeos ya guardados: **ninguno automático** — el dato guardado no cambia solo con este despliegue, y la app no puede adivinar qué quiso decir quien lo cargó. Al abrir un costeo existente para editar, el input ahora muestra el recíproco puro de lo que había (ej. la fila de Minicargador de la captura del usuario pasaría de mostrar "0,2" a mostrar "5") — **no** es necesariamente "el valor correcto", es solo el mismo dato guardado expresado en la unidad contraria. Sirve para delatar el error porque, si el dato original estaba mal pensado (como en este caso), el recíproco mostrado no tiene sentido físico ("5 días para que un minicargador termine un banco" salta a la vista como absurdo) — eso es la señal para revisarlo y volver a escribirlo con el valor real de días/banco (en este caso, el usuario debe confirmar y volver a digitar el que corresponda de verdad, la app no lo corrige sola). Cualquier costeo Pretensado ya guardado con esta confusión (costo de esa fila varias veces distinto del real) queda visible al reabrirlo, pero requiere corrección manual — no se migró nada en Supabase.

### Rendimiento por fila en Mano de Obra — Vibrocompactado/Reforzado (2026-08-25)

A pedido del usuario: "la mano de obra está asignada para todo el proceso con el rendimiento día... sin embargo, hay mano de obra que se pone adicional para procesos complementarios que debemos darles un rendimiento diario y la estructura de estos costos no lo permite". Hasta ahora, en Vibrocompactado y Reforzado, **toda** la mano de obra de la línea repartía su costo/día contra el mismo `unidadesDia` de línea (Sección 3, Rendimiento) — sin forma de anularlo fila por fila. Una cuadrilla adicional para un proceso complementario (ej. un acabado o empaque que no avanza al mismo ritmo que la línea principal) quedaba mal costeada: dividida entre unidades que no le corresponden.

Pretensado ya tenía resuelto este mismo problema con su columna "Bancos/día" por fila (ver arriba). La corrección extiende el mismo concepto a los otros dos tipos, con su propio nombre porque ahí el rendimiento de línea ya se llama así:

- Columna nueva **"Unidades/día"** en la tabla de Mano de Obra (sección 5), visible para Vibrocompactado/Reforzado (`costeo-mo-th-unidades-dia` en `cotizaciones.html`) — espejo de "Bancos/día", que sigue siendo exclusiva de Pretensado (nunca se muestran las dos juntas, son mutuamente excluyentes según el tipo).
- `row.unidadesDiaFila`: vacío hereda el `unidadesDia` de línea (mismo criterio "de línea" que ya usan Pretensado y Maquinaria); con valor, ese valor reemplaza al de línea SOLO para esa fila. Cambiado en `calcularCosteoProducto()` (Vibrocompactado) y `_calcularCosteoReforzado()` — antes `costo = costoDia / unidadesDia`, ahora `costo = costoDia / (row.unidadesDiaFila || unidadesDia)`.
- Cambio puramente aditivo: una fila sin `unidadesDiaFila` (todas las que ya existían antes de este cambio) se comporta exactamente igual que antes — nada se recalcula distinto salvo que el usuario diligencie el campo nuevo a propósito.

### Coherencia del reparto de Insumos por tipo (2026-08-25)

Bug real reportado por el usuario con una captura de un costeo Pretensado: Agua, Energía y Combustible ACPM quedaron en reparto **"Por estiba"** (el valor por defecto de toda fila nueva) mientras que solo Ensayo a compresión de cilindros quedó bien, en "Por día". "Por estiba" reparte `÷ Unidades/estiba` (`m-costeo-unidades-estiba`, sección 3 Rendimiento) — pero ese campo vive dentro de `rendimiento-bache-vibrocompactado`, un bloque que `_elegirTipoEstructuraCosteo()` solo muestra para Vibrocompactado. Reforzado y Pretensado no tienen dónde diligenciarlo, así que `r.unidadesEstiba` siempre es `0` ahí — y las tres funciones de cálculo (`calcularCosteoProducto()`, `_calcularCosteoReforzado()`, `_calcularCosteoPretensado()`) tienen la misma guarda `if (r.unidadesEstiba > 0) {...}`, que simplemente no suma nada si es `0`. Una fila en "Por estiba" en Reforzado/Pretensado no daba error ni advertencia — su costo quedaba en $0 en silencio, sin importar la cantidad digitada.

Corrección en `js/costeo-producto.js`:
- `agregarInsumoCosteo()` ahora elige el reparto por defecto según el tipo: `dia` para Reforzado/Pretensado, `estiba` para Vibrocompactado (antes siempre `estiba`) — las filas nuevas ya no nacen rotas.
- `_opcionesRepartoInsumoCosteo(seleccionado, estibaAplica)` relabela la opción como **"Por estiba (no aplica a este tipo)"** cuando `estibaAplica` es `false`, en vez de quitarla del todo (se deja visible a propósito, por si una fila vieja quedó así, para que se pueda ver y corregir en vez de desaparecer sin explicación).
- `renderInsumosCosteo()` calcula `estibaAplica` a partir de `m-costeo-tipo` y, si una fila existente quedó en `estiba` sin aplicar, pinta un aviso en rojo bajo el desplegable: "⚠️ No aplica a este tipo — no suma costo" — exactamente el caso de la captura del usuario.
- `_elegirTipoEstructuraCosteo()` ahora llama `renderInsumosCosteo()` sin condición (antes solo se llamaba, condicionalmente, al armar los insumos por defecto de Vibrocompactado) — necesario para que el aviso se pinte bien la primera vez que se abre un costeo existente para editar, ya que antes `renderInsumosCosteo()` se ejecutaba desde `editarCosteoProducto()` ANTES de que `m-costeo-tipo` tuviera el tipo correcto en el DOM.
- No se migran datos existentes en Supabase — si alguna cotización de Reforzado/Pretensado ya guardada tiene filas en "Por estiba" con cantidad real digitada, su costo llevaba tiempo en $0 sin avisar; el aviso nuevo las hace visibles la próxima vez que se abran para editar, pero hay que corregirlas a mano (cambiar a "Por día" o "Directo", según corresponda).

### Asignar operario desde Máquinas (2026-08-25)

Botón **"👷"** en cada fila de la sección 4 (Máquinas involucradas) — `_asignarOperarioMaquina(i)` en `js/costeo-producto.js` — agrega de una vez, en la sección 5 (Mano de Obra), la cuadrilla **"Operario de maquinaria"** (debe existir ya con ese nombre exacto en Cuadrillas Productivas — el `<select>` de Mano de Obra solo lista lo que ya está registrado ahí, no admite texto libre), con una nota por defecto `"Operario de {máquina}"`. A pedido del usuario: cada máquina real la opera alguien, y antes tocaba acordarse de agregarlo a mano.

Solo Pretensado copia una cantidad al agregar la fila — es el único tipo con una columna "Bancos/día" **por fila**, compartida entre Máquinas y Mano de Obra (ver arriba, "su ritmo real coincide con el de su operario"): si la máquina tiene unidad de uso `'dia'` (rendimiento propio por fila, no fijo por banco/volumen), se copia el mismo `bancosDiaFila` de la máquina a la fila nueva de mano de obra. Si la unidad de la máquina no es `'dia'` (`'m3'`/`'banco'`/`'ciclo'`/`'m2'`, sin ritmo por fila), el campo Bancos/día de la fila nueva queda en blanco para asignarlo a mano. Vibrocompactado y Reforzado no tienen columna de cantidad por fila en ninguna de las dos secciones, así que ahí el botón solo agrega el rol, sin nada que copiar.

### Duplicar un costeo como base de uno nuevo (2026-08-21)

Muchos productos comparten la misma estructura de costeo (mismas máquinas, misma mano de obra, mismos insumos) y solo cambian rendimiento/cantidades — a pedido del usuario: "hay muchos productos que son muy semejantes entre sí... ¿cómo podemos llamar un costeo que ya esté hecho y nos sirva de base?".

- Botón **"📋"** en la lista (`duplicarCosteoProducto(codigo)`) — reutiliza TODO el prellenado de campos de `editarCosteoProducto()` (rendimiento, máquinas, mano de obra con sus notas, insumos, porcentajes, márgenes) para no duplicar esa lógica, y luego corrige lo que distingue "duplicar" de "editar": dejar `m-costeo-producto-codigo-anterior` vacío (para que `guardarCosteoProducto()` cree un registro nuevo en vez de reemplazar el de origen) y vaciar el campo Producto (obligatorio elegir uno nuevo — el desplegable ya excluye productos con costeo guardado, así que ni siquiera se puede duplicar encima del propio producto de origen). El rendimiento se copia con los valores del original, a propósito, para solo tener que ajustar lo que de verdad cambia (a pedido del usuario, confirmado explícitamente frente a la alternativa de dejarlo en blanco).
- El título del modal cambia a "🏗️ Nuevo Costeo de Producto (basado en X)" para dejar claro que es una copia en edición, no el costeo original.
- Sin botón "copiar desde" dentro del modal de Nuevo Costeo — un solo camino de entrada (el botón de la lista), a propósito, más simple.

### Impacto en el catálogo — acotado a los costeos que de verdad se ven afectados (2026-08-02, corregido 2026-08-19)

Guardar un insumo, una máquina, una cuadrilla, un nivel salarial o un Diseño de Mezcla puede mover el costo (y el precio sugerido) de cualquier producto que dependa de eso — `_revisarImpactoPrecios(origenLabel, filtro)` (`js/costeo-producto.js`) se llama al final de cada uno de esos 5 `guardarX()` y muestra un modal de aprobación con el antes/después antes de tocar el catálogo (nunca automático).

- **Bug real (reportado 2026-08-19)**: `_costeosAfectadosPorCambio()` recalculaba **todos** los `COSTEO_PRODUCTOS` sin filtrar, comparaba contra el precio guardado en catálogo, y mostraba cualquier diferencia como si la hubiera causado lo que se acababa de guardar. Si un producto ya estaba desincronizado del catálogo por otro motivo (ej. un precio sembrado a mano en `PRODUCTOS_SEED` que nunca se hizo coincidir con el costo real), aparecía en la lista de "afectados" de cualquier guardado posterior, sin ninguna relación real — reportado por el usuario al guardar un Diseño de Mezcla nuevo, sin usar todavía en ningún producto, y ver 2 productos de otra línea "cambiando de precio".
- **Corregido**: `_costeosAfectadosPorCambio(filtro)` ahora acepta un predicado y solo recalcula los costeos donde `filtro(c)` da `true`. Cada uno de los 5 sitios que llaman a `_revisarImpactoPrecios()` arma su propio filtro según cómo se referencia esa entidad desde un costeo:
  - **Diseño de Mezcla** (`js/calidad-mezclas.js`): `c.disenoMezclaCodigo === codigo`.
  - **Máquina** (`js/costeo-maquinaria.js`) y **Cuadrilla** (`js/costeo-mano-obra.js`): el costeo tiene una fila en `c.maquinas`/`c.manoObra` con ese nombre — incluyendo el nombre ANTERIOR si se renombró (los costeos ya guardados siguen referenciando el nombre viejo hasta que alguien los vuelva a guardar).
  - **Nivel salarial** (`js/costeo-mano-obra.js`): no se referencia directo desde el costeo — primero se buscan las cuadrillas que usan esa clase en algún rol (`CUADRILLAS_PRODUCTIVAS`, mismo criterio que ya usa `eliminarClaseSalarial()` para avisar si está en uso), y de ahí los costeos que usan esas cuadrillas.
  - **Insumo** (`js/costeo-referencia.js`): `_costeoUsaInsumo(c, nombres)` (`js/costeo-producto.js`) — cubre uso directo (tabla de Insumos del costeo) e indirecto vía el Diseño de Mezcla asignado (Cemento/Agua/Agregados/Adiciones/Aditivos) y vía los insumos hardcodeados de Refuerzo ("Acero Figurado"/"Alambre Dulce" en Reforzado, "Acero 5mm Pretensionamiento" en Pretensado).

## Bug real: "Aplicar precios al catálogo" solo arrastraba Lista, no Mínimo (2026-10-27)

Reportado por el usuario: "creé un producto nuevo, hice el costeo y lo asocié. Al aplicar el precio del costeo, solo me arrastra los precios de lista pero no el precio mínimo" — confirmado con dos capturas: el panel del Costeo mostraba "Precio actual en catálogo — Mínimo" ya en el valor sugerido (correcto en memoria, justo después de aplicar), pero la fila del producto en el Catálogo seguía mostrando el Mínimo viejo (Lista sí reflejaba el valor nuevo).

- **Causa real — condición de carrera, no un error de cálculo**: tanto `_aplicarPreciosCatalogo()` (botón "Aplicar precios al catálogo" de Costeo de Producto) como `confirmarImpactoPrecios()` (la actualización masiva cuando cambia un insumo compartido, ver "Impacto en el catálogo" arriba) llamaban a `actualizarPrecioProducto()` **dos veces seguidas** para el mismo producto — una para `'lista'`, otra para `'minimo'`. `_upsertProducto()` (`js/catalogo.js`) sube la **fila completa** a Supabase en cada llamada, no solo el campo que cambió; como son dos escrituras async independientes al mismo registro, no hay garantía de que lleguen a la base de datos en el mismo orden en que se enviaron — la que llega de última "gana" y pisa el campo que la otra ya había actualizado, con el valor viejo que llevaba en su propia foto de ese instante. En la práctica Lista casi siempre sobrevivía (las dos fotos coincidían en ese valor, porque nunca cambiaba entre las dos llamadas), pero Mínimo quedaba expuesto a revertirse — justo el síntoma reportado. El estado EN MEMORIA (`CATALOGO`) sí quedaba correcto de inmediato (por eso el panel de Costeo, que lee directo de memoria, mostraba bien el "Precio actual"); lo que se perdía era lo que terminaba persistido en Supabase, visible recién en la tabla del Catálogo tras un refresco real de datos.
- **Corregido**: nueva `_actualizarPreciosProducto(codigo, nuevoLista, nuevoMinimo)` (`js/catalogo.js`, junto a `actualizarPrecioProducto()`) — escribe los dos campos en el objeto y hace **una sola** llamada a `_upsertProducto()`, eliminando la carrera por construcción (ya no hay dos escrituras compitiendo). `_aplicarPreciosCatalogo()` y `confirmarImpactoPrecios()` (`js/costeo-producto.js`) ahora llaman a esta función en vez de `actualizarPrecioProducto()` dos veces. `actualizarPrecioProducto()` (la edición de un solo campo, `onchange` en la tabla del Catálogo) no se tocó — ahí solo se escribe un campo por evento, nunca dos a la vez, así que nunca tuvo esta carrera.
- Verificado con un arnés real — 10 aserciones: espiando `_upsertProducto()` (no `window.sb` — es `const` en `config.js`, no se puede stubear desde afuera) se confirma que `_aplicarPreciosCatalogo()` ahora dispara **una** sola escritura por producto, con Lista Y Mínimo ya correctos juntos en esa misma llamada (antes habría sido 2, con el mínimo nuevo "aislado" en la segunda); `confirmarImpactoPrecios()` con 2 productos dispara exactamente 2 escrituras (antes 4), una por producto, cada una con sus dos precios nuevos juntos; el estado en memoria de `CATALOGO` queda correcto en ambos caminos; y la edición de un solo campo en la tabla (`actualizarPrecioProducto()`) sigue disparando una sola escritura como siempre — regresión, sin verse afectada por el cambio.

## Bug real: el precio de Acero Figurado/Alambre Dulce no se arrastraba en Reforzado (2026-10-09)

Reportado por el usuario con una captura real: en el detalle de un costeo Reforzado, la sección "🔩 Refuerzo (Acero Figurado + Alambre Dulce)" mostraba Cantidad correcta (ej. 300 kg) pero Valor/Unidad, Costo/unidad y % Costo en $0,00 — sin ningún aviso.

- **Causa**: `_precioInsumoPorNombre()` (`js/costeo-producto.js`) busca el insumo con `INSUMOS_COSTOS.find(x => x.nombre === nombre)` — comparación EXACTA, sensible a mayúsculas y espacios. "Acero Figurado"/"Alambre Dulce" son los dos únicos nombres de insumo que están *hardcodeados como texto* en el costeo de Reforzado (todos los demás insumos se eligen de un `<select>` poblado desde `INSUMOS_COSTOS`, así que siempre coinciden letra por letra con lo que hay registrado) — si en Costos de Referencia alguien los guardó con otra mayúscula o un espacio de más/menos (ej. "ACERO FIGURADO"), la comparación exacta fallaba y el precio salía en 0 en silencio. Para colmo, `_esNombreAceroFigurado()` (la función que decide si ofrecer actualizar las varillas de acero calculadas, en `js/costeo-referencia.js`) SÍ es insensible a mayúsculas/espacios — así que esa otra parte de la app trataba el ítem como "Acero Figurado" con normalidad, dando la falsa impresión de que todo estaba bien registrado.
- **Corregido de raíz**: `_precioInsumoPorNombre()` ahora compara con `_mismoNombreInsumo()` (insensible a mayúsculas y espacios, mismo criterio que `_esNombreAceroFigurado()`) — beneficia a TODOS los insumos buscados por nombre, no solo Acero/Alambre, sin ningún riesgo para los que se eligen de un desplegable (ahí la comparación exacta ya coincidía siempre, así que no cambia nada para ellos).
- **Además, diagnóstico visible cuando el insumo de verdad no existe**: las filas de Acero Figurado/Alambre Dulce en `_calcularCosteoReforzado()` ahora llevan `noEncontrado` (mismo campo que ya usan Materia Prima, Mano de Obra, Maquinaria, Insumos y el Acero de Pretensionamiento de Pretensado) — si de verdad no hay ningún insumo con ese nombre en Costos de Referencia, el detalle del costeo muestra "(ya no existe)" en rojo junto al nombre, en vez de un $0,00 sin explicación. De paso se corrigió que la fila de Refuerzo en `_seccionesDetalleCosteo()` tenía el parámetro `noEncontrado` de `_filaDetalleCosteo()` hardcodeado en `false` — nunca podía mostrar el aviso aunque el dato ya lo trajera, a diferencia de las demás secciones del detalle.
- Verificado con un arnés real — 22 aserciones: `_mismoNombreInsumo()` con mayúsculas/espacios/nombres distintos; el caso que reproduce el bug reportado (insumo registrado en mayúsculas, el precio ahora sí se arrastra, costo correcto, sin falso aviso de "no encontrado"); el caso de verdad-no-existe (precio en 0, SÍ marca "no encontrado", el HTML muestra "(ya no existe)" para ambas filas); regresión con el nombre exacto de siempre (sigue funcionando igual, sin aviso falso); regresión de Pretensado (su Acero de Pretensionamiento sigue marcando "no encontrado" como antes); y regresión de un insumo normal elegido por desplegable (Cemento, nombre exacto, sin cambios) — sin errores de consola.

### Acero Figurado y Alambre Dulce ahora SÍ llevan el % de Desperdicio (2026-10-09)

Inmediatamente después del bug de arriba, el usuario señaló algo más: "tanto el acero como el alambre dulce, son materias primas, y no estás considerando el desperdicio para estos". Cierto — `_calcularCosteoReforzado()` calculaba `desperdicio` (el % que se agrega sobre el costo de la mezcla) ANTES de sumar el Refuerzo, y el Refuerzo se mantenía como un total completamente aparte (`totalUnidad = materiaPrima + desperdicio + refuerzo + ...`) — el acero/alambre nunca entraban en esa cuenta.

- `desperdicioRefuerzo = (costoAcero + costoAlambre) × pctDesperdicio/100` — nuevo valor, calculado aparte del `desperdicio` de la mezcla (son conceptos independientes: uno es % sobre concreto, el otro % sobre acero; nunca se suman entre sí ni se mezclan). Se suma a `totalUnidad` igual que el resto.
- En el detalle del costeo, la sección "🔩 Refuerzo" ahora trae su propia fila "+ Desperdicio (X%)" (mismo estilo que ya tenía "🧱 Materia Prima"), y el "Subtotal Refuerzo" pasa a incluirlo. Mismo ajuste en las dos tarjetas-resumen rápidas (la vista en vivo del formulario y el bloque "Resumen — costo por unidad").
- **"Otras materias primas" (insertos, placas de anclaje) sigue sin desperdicio, sin cambios** — no son parte de la mezcla de concreto ni del acero, mismo criterio de siempre.
- Verificado con un arnés real — 19 aserciones: el cálculo exacto de `desperdicioRefuerzo` sobre un caso con números reales; que `totalUnidad` lo incluye; que el HTML de detalle muestra la fila y el subtotal correctos; regresión con 0% de desperdicio (no aparece la fila, el refuerzo no cambia); regresión de que el desperdicio de la mezcla y el del refuerzo son valores independientes que no se confunden entre sí; y regresión de que Vibrocompactado/Elemento Simple (sin este concepto) no se vieron afectados — sin errores de consola ni `NaN`.

### El Acero de Pretensionamiento de Pretensado también pasó a llevar Desperdicio (2026-10-09)

Al revisar el cambio de arriba, el usuario preguntó por la decisión contraria y explícita que existía para Pretensado (2026-08-25: "el acero de pretensionamiento también es una materia prima... se suma DESPUÉS de calcular `desperdicio` a propósito, para no aplicarle el % de desperdicio... es acero, no material de la mezcla"). Confirmó que quería el mismo criterio ahí también — con una advertencia explícita de por medio: **esto cambia el total que muestran los costeos Pretensado ya existentes la próxima vez que se abran**, porque Costeo de Producto nunca guarda un total "congelado" — siempre recalcula en vivo con la fórmula y los precios actuales (igual que cualquier corrección de fórmula de esta sesión). Lo que NO cambia solo: el precio de venta ya guardado en el catálogo (`PRODUCTOS.lista`/`minimo`) es un valor aparte, manual, que no se actualiza automáticamente.

- El Acero de Pretensionamiento (`materiaPrimaDetalle`, ya existente, "no se discrimine en el desglose") ahora se suma a `materiaPrima` **antes** de calcular `desperdicio`, en vez de después — así que el % de Desperdicio SÍ incluye su costo en la base sobre la que se calcula. "Otras materias primas" de Pretensado sigue sumándose después, sin cambios (mismo criterio que en Reforzado).
- A diferencia de Reforzado (que tiene su propia sección de "🔩 Refuerzo" con un desglose aparte), el Acero de Pretensionamiento va mezclado dentro de "🧱 Materia Prima" sin discriminarse — así que no hace falta ningún campo `desperdicioRefuerzo` ni fila nueva en el detalle para Pretensado: ya se ve reflejado directamente en el "+ Desperdicio" que esa sección siempre tuvo.
- Verificado con un arnés real — 15 aserciones: el desperdicio de un Pretensado con acero SÍ sube al incluirlo en la base (comparado contra la base sin acero); "Otras materias primas" sigue sin afectar el desperdicio; sin acero de pretensionamiento (cantidad 0) el comportamiento es idéntico al de siempre; `totalUnidad` consistente; el aviso de "no encontrado" del acero sigue funcionando; y el fix anterior de Reforzado (`desperdicioRefuerzo`) sigue intacto, sin interferencia entre los dos cambios — sin errores de consola.

### Despiece de Acero Figurado — el peso ya no se digita, se calcula de una tabla de barras (2026-10-09)

A pedido del usuario, con una captura de referencia del formato que usan para el despiece real de una pieza (columnas Código/Nombre, Ubicación, Diámetro, Longitud, Cantidad): "pongamos un (+) Incluir despiece, al cual si lo pincho, me abra una nueva ventana con una tabla... donde podamos... calcular el peso total del figurado, que deberá ser el resultante de esta tabla y no un valor digitado". Antes, "Acero Figurado (kg/unidad)" siempre era un número escrito a mano, sin ninguna relación con las barras reales de la pieza.

- Botón **"➕ Incluir despiece"** junto al campo de Acero Figurado (sección 3, solo visible en Reforzado) abre un modal nuevo (`#modal-despiece-acero`) **encima** del modal de Costeo, sin cerrarlo — mismo mecanismo de `.modal-overlay`/`classList.add('abierto')` que cualquier otro modal de la app; no hay ningún problema de que dos queden abiertos a la vez (`cerrarModal(id)` es genérico, por id, no asume que solo hay un modal abierto).
- Cada fila del despiece es una barra o grupo de barras reales: **Código/Nombre** y **Ubicación** son solo de referencia (no participan en el cálculo); el peso sale de **Cantidad × Longitud (m) × peso/metro de su Diámetro**. El Diámetro se elige de un `<select>` poblado con `VARILLAS_ACERO` (N°2 a N°8, la misma tabla estándar de pesos que ya usa Costos de Referencia para calcular las varillas de acero, `js/costeo-referencia.js`) — nunca se escribe a mano, a propósito, para no repetir el mismo tipo de bug recién corregido (un nombre/diámetro que no coincide letra por letra con lo esperado).
- `_pesoTotalDespieceAcero(despiece)` suma el peso de todas las barras; el modal muestra el peso de cada fila y el total en vivo mientras se edita.
- **El campo "Acero Figurado (kg/unidad)" deja de ser editable mientras haya despiece** — `_sincronizarCampoAceroDespiece()` lo pone en modo solo-lectura con el total calculado, y cambia el botón a "✏️ Editar despiece (N)". El botón **"🗑️ Quitar despiece"** (dentro del modal, con confirmación) borra todas las filas y devuelve el campo a edición manual, para quien prefiera seguir digitando el peso a mano en piezas simples.
- El despiece se guarda dentro de `rendimiento.despieceAcero` (mismo costeo, mismo `JSON.parse(JSON.stringify(...))` que ya usan `maquinas`/`manoObra`/`insumos`) — al reabrir un costeo para editarlo, las barras y el total reaparecen tal cual se dejaron.
- **El cálculo real no depende de que el campo esté bien sincronizado**: `_calcularCosteoReforzado()` usa `_pesoTotalDespieceAcero(r.despieceAcero)` directamente como la cantidad de Acero Figurado cuando hay despiece cargado, sin importar lo que diga `aceroKgUnidad` — el campo del formulario es solo la vitrina de ese mismo cálculo, no una segunda fuente de verdad que se pueda desincronizar.
- Sin despiece (el caso de todos los costeos ya guardados, y de cualquier pieza simple donde no vale la pena desglosar barra por barra), el campo sigue funcionando exactamente igual que siempre — 100% retrocompatible, sin ningún costeo existente afectado por este cambio.
- Verificado con un arnés real — 29 aserciones, de punta a punta: el cálculo de peso por barra y el total; las opciones del desplegable de diámetro; un costeo nuevo arranca sin despiece (campo editable); agregar filas desde el modal y ver el total en vivo; guardar el despiece sincroniza el campo (solo-lectura, valor correcto, botón actualizado) y cierra el modal; el cálculo del costeo usa el despiece aunque el campo manual tenga a propósito un valor viejo distinto (999, para probar que el despiece manda); `guardarCosteoProducto()` de punta a punta deja el despiece guardado en `COSTEO_PRODUCTOS`; `editarCosteoProducto()` lo recarga y vuelve a dejar el campo en modo solo-lectura con el total correcto; "Quitar despiece" vacía todo y devuelve el campo a edición manual; regresión sin despiece (el valor manual sigue funcionando); y eliminar una fila dentro del modal — sin errores de consola.
- **Peso unitario y Peso total, en columnas separadas (2026-10-09)**: a pedido del usuario, la única columna "Peso (kg)" se partió en dos — `_pesoUnitarioBarraDespieceAcero(row)` (Longitud × peso/metro, UNA sola barra, sin multiplicar por Cantidad) y el peso total de la fila (`_pesoBarraDespieceAcero(row)`, ahora expresado como `_pesoUnitarioBarraDespieceAcero(row) × cantidad`, ya no una fórmula repetida aparte) — para poder ver a simple vista cuánto pesa cada barra individual antes de multiplicarla. `_pesoTotalDespieceAcero()` (el total que alimenta el costeo) no cambió, sigue sumando el peso total de cada fila.
- **Tabla más ancha, columna de Ubicación ampliada (2026-10-09)**: el modal pasó de 760px a 1020px y la tabla a `min-width:900px` (con scroll horizontal propio si la pantalla es angosta) — la columna Ubicación quedó con 230px de ancho explícito, pensada para los ~30 caracteres que el usuario mencionó que puede tener una ubicación real ("Parrilla superior izquierda extremo norte" cabe completo), en vez de competir por el espacio sobrante con Código/Nombre.
- Verificado con un arnés real adicional — 12 aserciones: el peso unitario y el peso total de una fila dan números distintos y correctos (unitario × cantidad = total); la fila renderizada tiene las 8 columnas esperadas; el colspan del estado vacío se actualizó de 7 a 8; y los anchos explícitos del modal/columnas quedaron como se pidió — sin errores de consola.

### Bug real: no se podía escribir el punto/coma decimal en Longitud (2026-10-11)

Reportado por el usuario: "cuando intento meter la longitud en metros y voy a darle un decimal, inmediatamente me salta de campo y no me deja poner el punto o coma". Causa: los campos de Longitud y Cantidad llamaban `renderDespieceAcero()` (reconstruye TODA la tabla, `tbody.innerHTML = ...`) directamente en su propio `oninput` — cada tecla destruía y volvía a crear el `<input>` donde el usuario estaba escribiendo, así que perdía el foco a mitad de escritura; la tecla siguiente (el punto decimal) ya no le llegaba a ningún campo. Mismo tipo de bug que las demás tablas de filas del Costeo (Máquinas, Insumos...) ya evitan a propósito, llamando solo a `_actualizarResumenCosteo()` en sus campos de texto/número, nunca un re-render de su propia tabla.

- Nueva `_actualizarFilaDespieceAcero(i)` recalcula y actualiza SOLO el Peso unitario/total de esa fila (por `id`, `despiece-peso-unit-N`/`despiece-peso-total-N`) y el total general, sin tocar los `<input>`/`<select>` de la fila — Longitud, Cantidad y el `<select>` de Diámetro ahora llaman esta función en vez de `renderDespieceAcero()`. `renderDespieceAcero()` (reconstrucción completa) se sigue usando solo donde de verdad cambia el NÚMERO de filas: agregar, borrar, abrir el modal.
- Verificado con un arnés real — 14 aserciones: el `<input>` de Longitud/Cantidad y el `<select>` de Diámetro siguen siendo el MISMO nodo del DOM después de "escribir" (en vez de uno nuevo); el foco se mantiene en el campo tras la actualización; el valor escrito no se pisa; los pesos de la fila y el total general sí se recalculan correctamente con cada cambio; y agregar/borrar filas sigue reconstruyendo la tabla completa como corresponde — sin errores de consola.

### Columna "Longitud total" y llenado vertical sin perder filas a medio llenar (2026-10-13)

Dos pedidos seguidos del usuario sobre la misma ventana de despiece:

1. **"en la posición 6 agreguemos una columna de longitud total, y dejamos el peso unitario en la 7 y el peso total en la 8"** — nueva `_longitudTotalBarraDespieceAcero(row)` = Longitud × Cantidad (en metros), columna nueva entre Cantidad y Peso unitario. `_actualizarFilaDespieceAcero(i)` (ver el fix de foco de arriba) también actualiza esta celda — mismo mecanismo, sin reconstruir la fila. La tabla pasó de 8 a 9 columnas (colspan del estado vacío actualizado); el modal se ensanchó de 1020px a 1140px para que quepa cómoda.
2. **"permitamos que al momento de yo agregar una nueva fila, ya quede guardada dentro de los cambios sin tener que digitar toda la fila, pues en ocasiones las hago de manera vertical"** — el usuario llena una columna completa para todas las barras antes de pasar a la siguiente (ej. todos los Códigos primero, después todas las Ubicaciones), no fila por fila. `guardarDespieceAcero()` descartaba cualquier fila sin Diámetro+Cantidad al cerrar el modal — con el llenado vertical, cualquier fila a la que todavía no le había llegado el turno de esas dos columnas se borraba en silencio, con todo lo demás que ya llevaba escrito. Corregido: ya NO se descartan filas incompletas — una fila sin diámetro/cantidad simplemente no aporta peso todavía (`_pesoBarraDespieceAcero` ya lo maneja solo) y se sigue viendo para completarla después. Solo se descarta una fila si está **completamente** vacía en TODOS sus campos (la "basura" de un "+ Agregar barra" de más, nunca tocado).
- Verificado con un arnés real — 20 aserciones: el orden exacto de las 9 columnas del encabezado; el cálculo y la celda de Longitud total con datos reales; que el fix de foco sigue intacto con la columna nueva; el colspan del estado vacío; y el flujo completo de llenado vertical — agregar 3 filas vacías, llenar solo la columna Código, guardar a medio llenar (las 3 sobreviven con su código intacto), reabrir, seguir con Ubicación, guardar de nuevo (sigue sin perder nada), y una 4ta fila agregada por error y nunca tocada sí se descarta — sin errores de consola.

## Tabla independiente para Costeos de productos ocultos (2026-10-11)

A pedido del usuario: "en la ventana de costeos de producto, discriminemos en la parte de abajo de la ventana en una tabla independiente aquellos costeos de productos ocultos" — el listado de Costeo de Producto (`renderCosteoProductos()`, `js/costeo-producto.js`) ya no mezcla en una sola tabla los costeos de productos que siguen vigentes con los de productos que quedaron ocultos en el Catálogo (ver "oculto" en `docs/01-arquitectura-tecnica.md`/`js/catalogo.js`: `activo:false`, ya sea descontinuado o "No de línea").

- Se agregó una segunda tabla ("🚫 Costeos de productos ocultos") debajo de la principal, en su propia tarjeta, en `cotizaciones.html` — mismas columnas que la principal salvo la columna de arrastre (reordenar manual no aplica a un costeo oculto).
- `renderCosteoProductos()` filtra `data` (ya con el buscador/filtro de tipo aplicados, así que buscar sigue funcionando sobre ambas tablas por igual) en `visibles`/`ocultos` según `CATALOGO.find(...).activo === false`. Un costeo cuyo producto **ya no existe** en el Catálogo (caso raro, producto borrado) se queda en la tabla principal tal como ya mostraba antes ("no encontrado" en Precio/Unidad) — discrimina solo por estar oculto, no por faltar, son casos distintos.
- El HTML de cada fila (`_celdasFilaCosteoProducto()`, nueva) se factorizó para que ambas tablas compartan exactamente el mismo contenido de celdas — solo la fila de la tabla principal envuelve la columna de arrastre y los handlers de drag & drop.
- Verificado con un arnés real — 19 aserciones: la tabla principal excluye productos ocultos "de siempre" y "especiales" pero conserva un costeo "no encontrado"; la tabla de ocultos incluye ambos tipos de oculto y muestra su precio de catálogo real (no "no encontrado", porque el producto sí existe); el buscador filtra ambas tablas; el estado vacío propio de la tabla de ocultos aparece cuando no hay ninguno — sin errores de consola.

## "% del costo total" en el resumen "Costo por unidad" (2026-10-14)

A pedido del usuario: "en las estructuras de todos los costeos, en el resumen, incluyamos el porcentaje del costo total de cada uno de los capítulos, tal como lo tienen detallados los capítulos como tal" — cada capítulo de la sección 7 ("Resumen — costo por unidad": 🧱 Materia Prima, 🔩 Refuerzo, 👷 Mano de Obra, 🔧 Maquinaria, 📦 Insumos de empaque, ⚡ Consumos, 📎 Otros insumos, y sus respectivas filas "+ Desperdicio"/"+ Herramienta Menor") ya tenía su % calculado más abajo, en la tabla de detalle de esa misma categoría (columna "% Costo") — solo faltaba mostrarlo también acá arriba, sin tener que bajar a buscarlo.

- Nueva `_valorConPctCosteo(valor, totalUnidad)` (`js/costeo-producto.js`) — envuelve `_fmtCosteoProd()` + `_pctCosteoProd()` (ambas ya existentes) en un solo string: `$763.736,16 (10,0%)`, con el % en gris y más pequeño para no competir visualmente con el valor en pesos. Reemplaza `_fmtCosteoProd()` en cada fila de capítulo de las DOS tarjetas-resumen que existen (la vista en vivo del formulario y el Consolidado de solo lectura, `abrirDetalleCosteoProducto()`) — una sola función nueva, cero duplicación de la fórmula del %.
- **"Costo total por unidad" (la fila final) NO lleva porcentaje** — a propósito, es trivialmente 100% y no es un capítulo, agregar "(100,0%)" ahí sería ruido.
- Como `calcularCosteoProducto()` ya dispatcha a la fórmula de cada tipo de estructura por igual, este cambio aplica automáticamente a Vibrocompactado, Reforzado, Pretensado y Elemento Simple sin tocar cada uno por separado — un solo punto de cambio para los 4 tipos, tal como pidió el usuario ("en las estructuras de todos los costeos").
- Verificado con un arnés real — 13 aserciones: `_valorConPctCosteo()` directo; cada capítulo (Materia Prima, Refuerzo, Mano de Obra, Maquinaria) muestra su % correcto tanto en la vista en vivo como en el Consolidado; "Costo total por unidad" NO lleva un "(100,0%)" de más; y el % mostrado en el resumen coincide EXACTO con el % que ya tenía el "Subtotal Materia Prima" en su propia tabla de detalle (la misma fórmula, sin duplicar el cálculo); regresión con Vibrocompactado (sin Refuerzo) — sin errores de consola.

## Nota de contexto por fila — ícono "📝" (2026-09-22)

A pedido del usuario ("al lado derecho de la (x), pongamos... un icono también pequeño de agregar un post-it, para agregar notas que den contexto a cantidades o datos que se ingresan"), las 4 tablas de filas dinámicas del formulario de Costeo — **Otras materias primas**, **Máquinas involucradas**, **Mano de obra involucrada** e **Insumos de empaque, consumos y recargos** — tienen ahora un botón "📝" al final de cada fila, inmediatamente a la izquierda del botón de eliminar ("✕", que sigue siendo el último de la fila — orden ajustado 2026-09-22 a pedido del usuario, primero se probó a la derecha del "✕").

- Al hacer clic, `_editarNotaFila(arr, i, renderFn)` (`js/costeo-producto.js`) pide el texto con `prompt()` (precargado con la nota existente si ya había una) y lo guarda en `row.notaContexto` — campo nuevo, separado de `row.nota` (que en Mano de Obra ya se usa para "Función específica" y es una columna visible de la tabla, no una anotación aparte).
- El botón se pinta con fondo amarillo claro (estilo post-it, `#FFF3CD`) cuando la fila ya tiene una nota, y el texto completo se ve en el `title` (tooltip) al pasar el mouse — sin nota, el botón queda con el estilo normal y el tooltip invita a agregar una.
- `notaContexto` se guarda igual que el resto de la fila (`JSON.parse(JSON.stringify(...))` en `guardarCosteoProducto()`, el mismo patrón que ya usan `maquinas`, `manoObra`, `insumos` y `materiaPrimaExtra`) — no participa en ningún cálculo del costeo, es puramente informativo.
- Bug menor pre-existente encontrado de paso: el colspan del mensaje "Agrega insumos..." en la tabla de Insumos estaba en `4` cuando la fila real ya tenía 5 columnas desde que se agregó "Se reparte" — corregido junto con el ajuste por la columna nueva (ahora `6`, con el botón de nota incluido).

## Reordenamiento manual — Costos de Referencia, Maquinaria, Costeo de Producto (2026-08-21)

A pedido del usuario ("darle un orden de acuerdo al avance"), estas 3 pantallas ganaron un
handle de arrastre (☰) para reordenar sus filas a mano, reemplazando/complementando el orden
que traían antes. Mismo patrón de drag-and-drop HTML5 nativo (sin librerías) que ya usa
Logística (`viaje.orden`/`soltarViajeSobreViaje()` en `js/logistica.js`), generalizado en dos
funciones compartidas en `js/config.js`:

- **`_normalizarOrdenLista(lista)`**: rellena `orden` en los ítems que no lo tengan todavía (con
  su posición de llegada, mismo respaldo que usa Logística con el id/timestamp) y ordena la
  lista por ese campo. Se llama en `js/datos-realtime.js` cada vez que se cargan/recargan
  `MAQUINARIA_EQUIPOS`, `INSUMOS_COSTOS` y `COSTEO_PRODUCTOS` (`cargarDatosSupabase()` y cada
  `recargarXRT()` correspondiente) — mismo criterio que `_normalizarDiseno()`/
  `_normalizarAjuste()`.
- **`_reordenarPorArrastre(lista, claveArrastrada, claveDestino, claveFn, guardarFila)`**: mueve
  un ítem a la posición de otro DENTRO del arreglo completo (nunca de una vista filtrada — el
  resultado es consistente aunque haya un buscador/filtro activo) y renumera `orden` de todo el
  arreglo (0..n-1), igual que `soltarViajeSobreViaje()`. Cada pantalla trae sus propias 5
  funciones de arrastre (`iniciarArrastreX`/`terminarArrastreX`/`permitirSoltarX`/
  `quitarResaltadoSoltarX`/`soltarXSobreX`) que solo arman el `guardarFila` (un upsert de esa
  fila) y llaman a esta función compartida.
- `orden` vive dentro de `datos` (JSONB) de cada fila, igual que `viaje.orden` — sin migración
  de base de datos.
- **Amortización de Maquinaria y Equipos**: reordena `MAQUINARIA_EQUIPOS` directo — antes no
  ordenaba nada (orden de llegada de Supabase).
- **Costos de Referencia**: el orden **fijo por categoría** (Materia Prima → Insumo/CIF → Mano
  de Obra → Maquinaria, decisión 2026-08-09, sin tocar) sigue siendo la clave primaria del sort
  en `_listaUnificadaCostos()` — el arrastre solo decide la posición DENTRO de Materia
  Prima/Insumo-CIF (las únicas categorías con `orden` propio, backadas por `INSUMOS_COSTOS`). El
  handle **no aparece** en las filas de Mano de Obra/Maquinaria (`soloLectura:true` en esta
  pantalla — son un espejo de otras pantallas) — su orden se controla desde donde de verdad
  viven: Maquinaria y Equipos (este mismo cambio) y Cuadrillas Productivas (ver "Reordenamiento
  manual — Niveles Salariales y Cuadrillas Productivas" más abajo, 2026-08-25).
- **Costeo de Producto**: `renderCosteoProductos()` pasó de ordenar alfabético por nombre a
  ordenar por `orden` — se aplica después del filtro de búsqueda/tipo existente, así que
  buscar/filtrar sigue funcionando igual.
- **Productos hereda el orden de Costeo de Producto, sin tocar `js/catalogo.js`**: esa pantalla
  ya priorizaba "tiene Costeo de Producto" primero (`_ordenCosteo`, un `Map` armado directo
  desde el arreglo global `COSTEO_PRODUCTOS`, tal como llega) — como `COSTEO_PRODUCTOS` ahora
  siempre queda físicamente ordenado por `orden` (tanto al cargar como después de cada
  arrastre, que muta el arreglo en el sitio), esa herencia ya existente empieza a reflejar el
  orden manual solo, sin ningún cambio en `catalogo.js`.
- **Fuera de alcance, a propósito**: sin flechas ▲▼ como mecanismo alternativo (Logística sí las
  tiene) — el usuario describió específicamente el handle de arrastre. Sin reordenar Mano de
  Obra/Maquinaria desde Costos de Referencia (son de solo lectura ahí). Sin renumeración masiva
  en Supabase — el backfill de `orden` es perezoso (en memoria, al cargar) y el primer arrastre
  real de cada pantalla es lo que persiste valores limpios por primera vez.

## Reordenamiento manual — Niveles Salariales y Cuadrillas Productivas (2026-08-25)

Extiende el mismo mecanismo de arriba (`_normalizarOrdenLista()`/`_reordenarPorArrastre()` en
`js/config.js`) a las dos tablas de `js/costeo-mano-obra.js`, a pedido del usuario ("tal cual
como hicimos ayer en las otras ventanas"):

- **Niveles Salariales** (`CLASES_SALARIALES`/`clases_salariales`): `iniciarArrastreClase`/
  `terminarArrastreClase`/`permitirSoltarClase`/`quitarResaltadoSoltarClase`/
  `soltarClaseSobreClase`, handle nuevo como primera columna de `tabla-clases-salariales`.
- **Cuadrillas Productivas** (`CUADRILLAS_PRODUCTIVAS`/`cuadrillas_productivas`):
  `iniciarArrastreCuadrilla`/`terminarArrastreCuadrilla`/`permitirSoltarCuadrilla`/
  `quitarResaltadoSoltarCuadrilla`/`soltarCuadrillaSobreCuadrilla`, handle nuevo como primera
  columna de `tabla-cuadrillas`.
- `_normalizarOrdenLista()` se suma a `CLASES_SALARIALES`/`CUADRILLAS_PRODUCTIVAS` en
  `js/datos-realtime.js` (`cargarDatosSupabase()`, `recargarClasesSalarialesRT()`,
  `recargarCuadrillasRT()`) — mismo criterio que ya tenían Maquinaria/Insumos/Costeo de
  Producto.
- **Se refleja solo, en cascada, en Costos de Referencia** — mismo caso que Maquinaria arriba:
  las filas de solo lectura "👷 Mano de Obra" ahí (`_listaUnificadaCostos()` en
  `js/costeo-referencia.js`) se arman recorriendo `CUADRILLAS_PRODUCTIVAS` tal como llega, así
  que al quedar ese arreglo físicamente ordenado por `orden` (tanto al cargar como después de
  cada arrastre), el orden manual que se arrastre en Cuadrillas Productivas aparece ahí también,
  sin ningún cambio en `costeo-referencia.js`.

## Editar un Costeo de Producto ya no pierde su orden manual (2026-10-31)

A pedido del usuario: "cuando actualicemos un costeo, no lo mandemos al final de la lista...
dejemoslo en el orden que estaba". `guardarCosteoProducto()` reconstruye el registro desde cero
con `_leerFormularioCosteo()` — que no incluye `orden` porque no es un campo del formulario — y
luego lo reemplaza entero dentro de `COSTEO_PRODUCTOS[idx]`. Eso borraba, en cada edición, el
`orden` manual que el usuario hubiera fijado arrastrando la fila (ver sección de arriba). Al
recargar (realtime), `_normalizarOrdenLista()` (`js/config.js`) rellena cualquier `orden` faltante
con la posición del registro en el orden de CREACIÓN (`creado` en Supabase, no el de arrastre) —
así que un costeo creado hace tiempo pero subido a mano cerca del principio del listado, al
editarlo, "saltaba" de vuelta hacia abajo (a menudo cerca del final, si era de los más viejos).

Arreglo acotado a `guardarCosteoProducto()` (`js/costeo-producto.js`): antes de reemplazar el
registro, se copia `orden` del que ya existía en `COSTEO_PRODUCTOS[idx]` hacia el nuevo objeto
— en las dos ramas (producto sin cambiar, y producto cambiado con `codigoAnterior`). Si el
registro nunca tuvo un `orden` explícito (nunca se arrastró), sigue sin tenerlo después de
editar, exactamente como antes — el arreglo solo evita que se PIERDA un orden que sí existía.

Verificado con un arnés real — se sembró `COSTEO_PRODUCTOS` con 5 costeos donde el `orden`
manual no coincide con el orden de los códigos (P2 con `orden:4`, el más alto, simulando que fue
arrastrado hacia el final a propósito), se abrió "Editar" sobre P2, se cambió el % de
desperdicio y se guardó: P2 conserva `orden:4` y su posición dentro del arreglo no cambia; el
campo editado sí se guardó. Como control, se corrió el mismo test contra una copia del archivo
con el arreglo revertido — ahí sí falla (`orden` queda `undefined`), confirmando que el test
detecta el problema real. 5/5 PASS con el arreglo puesto, sin errores de consola.

### Pendiente (no bloquea el uso de Vibrocompactados, Reforzados ni Pretensados)

- Pretensados Moldeados — ni empezado. Requiere revisar `BD MEZCLA AMOBLAMIENTO` en el Excel (probablemente otra estructura distinta a la de banco de pretensado).
- El tratamiento de "Ensayo de compresión/absorción" como línea CIF — la cantidad/unidad en el Excel (0,000356) no se ha explicado del todo (parece ligada a la frecuencia de muestreo de calidad, a confirmar con el usuario).
- Los datos reales de Costos de Referencia (precios de agregados, insumos de empaque como estiba/zuncho/grapa, insumos de consumo como energía/agua/ACPM) todavía no están cargados en Supabase — sin esos precios el costeo calcula con ceros para esas líneas hasta que se creen en Costos de Referencia.

### Confirmación antes de borrar (2026-11-04)

A pedido del usuario, tras un incidente real en Proyectos donde se borró una fila sin ningún
aviso ("abramos una ventana de confirmación a todas las opciones que tenemos de borrar en el
ProSuite") — se auditaron todos los botones de borrar/quitar del módulo; los que ya tenían
`confirm()` (Máquina, Clase salarial, Cuadrilla, Insumo de Costos de Referencia, Costeo de
Producto completo) quedaron igual. Se le agregó `confirm()` a los que no lo tenían: en Dotación
y Roles de Cuadrilla (`js/costeo-mano-obra.js`), y en las 5 tablas de filas sueltas del modal de
Costeo de Producto — Materia Prima, Despiece de Acero, Máquinas, Mano de Obra e Insumos
(`js/costeo-producto.js`), que antes borraban la fila con el ✕ sin avisar nada (antes eran
`onclick` inline con `.splice()` directo; ahora son funciones propias —
`eliminarMateriaPrimaExtraCosteo()`, `eliminarFilaDespieceAcero()`, `eliminarMaquinaCosteo()`,
`eliminarManoObraCosteo()`, `eliminarInsumoCosteo()` — con el mismo `confirm()` por delante).
Verificado con un arnés real — cada función respeta `confirm()=false` (no quita nada) y
`confirm()=true` (sí quita), sin errores de consola.

### Régimen de IVA, visible en los primeros renglones (2026-11-12)

A pedido del usuario: *"mostremos en los primeros renglones la selección de si es producto que
genera IVA o si es excluido de IVA, el cual si se arrastra desde el producto se marque el que
trae, o si es un costeo nuevo se pueda seleccionar si es excluido o no"*. El dato ya existía y ya
se USABA (`producto.iva`, decide si los insumos se costean con o sin IVA — ver
`_precioInsumoPorNombre()`/`calcularCosteoProducto()`), pero solo se mostraba muy abajo, dentro
del resumen final (`notaIva` en `_actualizarResumenCosteo()`) — y al crear un producto nuevo
desde Costeo (botón "+ Crear producto especial") quedaba fijo en `'NO'` sin preguntar.

- **Sección 1 del modal** (`cotizaciones.html`, justo debajo del campo Producto): dos chips
  "Genera IVA"/"Excluido de IVA" (`#costeo-iva-chips`, mismo estilo `.tipo-chip` que los chips de
  tipo de estructura) + una nota debajo (`#costeo-iva-nota`) + un input oculto
  `#m-costeo-iva-nuevo` que guarda la selección mientras el producto todavía no existe.
- **Si el producto YA existe** (de línea o especial — se resuelve igual que en todo el resto del
  módulo, con `_productoDesdeTextoCosteo()`): los chips marcan el que trae ese producto —
  `producto.iva` sigue siendo el único origen de verdad para ese dato. *(Actualizado el mismo
  día — ver la sección siguiente: ahora también se puede cambiar desde aquí, no solo desde
  Catálogo de productos.)*
- **Si el producto todavía NO existe** (el texto escrito no matchea nada del catálogo, antes de
  usar "+ Crear producto especial"): los chips quedan habilitados — la selección se guarda en
  `#m-costeo-iva-nuevo` y `_crearProductoEspecialDesdeCosteo()` la usa para el `iva` del producto
  nuevo, en vez del `'NO'` que antes quedaba fijo sin preguntar.
- **`_actualizarChipsIvaCosteo()`** (nueva) centraliza el pintado de los chips/la nota según si
  hay o no un producto resuelto; se llama desde `_actualizarResumenCosteo()` (así se repinta con
  cualquier cambio del campo Producto o del tipo de estructura, sin tener que tocar cada llamador
  por separado) y, además, directo desde `abrirModalCosteoProducto()` — un Costeo nuevo sin tipo
  de estructura elegido todavía NO dispara `_actualizarResumenCosteo()` (está condicionado a
  `disponible`, ver `_elegirTipoEstructuraCosteo()`), así que sin esta llamada aparte los chips
  quedarían vacíos hasta elegir un tipo o tocar el campo Producto.
- **Duplicar un Costeo** (`duplicarCosteoProducto()`): al vaciar el campo Producto para el
  producto nuevo, el régimen de IVA queda precargado con el del producto de origen (editable) —
  mismo criterio que el resto de los datos generales que "Duplicar" ya copia como punto de
  partida.

Verificado con un arnés real — 15 aserciones: un Costeo nuevo recién abierto muestra "Excluido de
IVA" seleccionado y editable; un clic en "Genera IVA" sin producto resuelto lo cambia; elegir un
producto real con `iva:'SI'` bloquea los chips mostrando "Genera IVA" con la nota correcta
(opacidad reducida confirmada); un clic mientras está bloqueado no cambia nada; elegir un
producto real con `iva:'NO'` muestra "Excluido de IVA"; vaciar el campo Producto vuelve a dejarlo
editable; crear un producto especial con "Genera IVA" elegido lo guarda con `iva:'SI'` en el
catálogo (no el `'NO'` de antes); duplicar un costeo cuyo producto de origen genera IVA precarga
"Genera IVA" en el producto nuevo, editable. Sin errores de consola.

### Los chips de IVA quedan enlazados con Catálogo, en los dos sentidos (2026-11-12)

A pedido de seguimiento del usuario, el mismo día: *"enlaza los dos puntos para que se pueda
modificar desde bien sea el producto o del costeo"*. La sección anterior dejaba los chips de
`#costeo-iva-chips` **bloqueados** (solo lectura) en cuanto el producto ya existía en el catálogo
— cambiar el régimen de IVA de un producto real solo se podía hacer desde Catálogo de productos.
Ahora los chips quedan siempre activos; si hay un producto resuelto, el clic escribe directo
sobre `producto.iva` (el mismo registro que edita el modal de Catálogo, nunca un campo propio del
Costeo) y lo sube a Supabase — sigue habiendo un solo origen de verdad, ahora con dos puertas de
entrada para cambiarlo.

- **`_elegirIvaCosteoNuevo(valor)`**: si hay producto resuelto y el valor es distinto al actual,
  guarda el valor anterior, actualiza `producto.iva` de una, refresca `PRODUCTOS` (el filtro de
  activos) y `_actualizarResumenCosteo()` (repinta los chips y vuelve a calcular el costeo — el
  régimen de IVA cambia si los insumos se costean con o sin IVA, ver `_precioInsumoPorNombre()`),
  y si el modal de Catálogo de productos está abierto detrás (ventanas no bloqueantes), también
  llama a `renderProductosAdmin()` para que su tabla no quede con el valor viejo. Mismo patrón de
  escritura optimista + reversión que ya usa `actualizarPrecioProducto()`: si el `upsert` a
  Supabase falla, vuelve a dejar `producto.iva` en el valor anterior, repinta todo otra vez y
  avisa con `alert()`. Si el producto todavía no existe, el comportamiento no cambió: el clic solo
  elige con qué régimen se va a crear.
- Un clic sobre el valor que el producto YA tiene no dispara ningún `upsert` (no hay nada que
  guardar).
- La nota (`#costeo-iva-nota`) ahora dice explícitamente que cambiarlo desde acá también lo
  actualiza en Catálogo de productos, para que quede claro que están sincronizados y no son dos
  copias independientes.
- La dirección contraria (editar `#mp-iva` en el modal de producto de Catálogo y guardar con
  `guardarProducto()`) ya actualizaba el mismo objeto de `CATALOGO` desde antes de este cambio —
  no necesitó tocarse; el Costeo lo refleja la próxima vez que repinta sus chips (no hay un
  listener en vivo entre ventanas, igual que el resto de la app).

Verificado con un arnés real — 16 aserciones: un producto resuelto con `iva:'NO'` muestra el chip
correcto; clic en "Genera IVA" cambia `producto.iva` a `'SI'`, dispara un único `upsert` con el
código y el IVA correctos, y el chip activo cambia; un segundo clic sobre el mismo valor no
dispara un `upsert` de más; forzar que el `upsert` falle y hacer clic en "Excluido de IVA" deja
`producto.iva` en `'NO'` de inmediato (optimista) y lo revierte a `'SI'` después del error, con el
chip y el `alert()` reflejando la reversión; un Costeo nuevo sin producto resuelto sigue dejando
elegir el régimen en el input oculto; crear el producto especial desde ahí lo guarda con el
régimen elegido. Sin errores de consola.

### Bug real: "Duplicar" costeaba los insumos con el régimen de IVA equivocado (2026-11-18)

A pedido del usuario: *"intenté duplicar el costeo de una prelosa... este producto está marcado
como generador de IVA. cuando lo dupliqué, el costeo duplicado me está tomando los insumos como
si fuera excluido de IVA, así esté bien marcado en la parte superior de la ventana donde se
indica que es generador de IVA."*

Causa raíz: desde que existen los chips de IVA (ver la sección de arriba, 2026-11-12), hay DOS
lugares distintos que necesitan saber el régimen de IVA del costeo en curso — los chips
(solo para PINTAR) y el cálculo real de `calcularCosteoProducto()`/`_calcularCosteoReforzado()`/
`_calcularCosteoPretensado()`/`_calcularCosteoElementoSimple()` (para decidir si los insumos se
costean con o sin IVA). Los chips sí sabían resolver el caso "el producto todavía no está
resuelto" cayendo al borrador de `#m-costeo-iva-nuevo` (`_actualizarChipsIvaCosteo()`), pero el
CÁLCULO nunca se enteró de ese borrador: seguía buscando `CATALOGO.find(p => p.codigo ===
c.productoCodigo)`, y `duplicarCosteoProducto()` deja el campo Producto vacío a propósito (para
obligar a elegir/crear uno nuevo) — con el código vacío, esa búsqueda no encuentra nada,
`productoGeneraIva` caía a `false` sin mirar el borrador, y los insumos se costeaban como
EXCLUIDO de IVA aunque los chips de arriba, que sí consultaban el borrador, mostraran "Genera
IVA" correctamente. Mismo hueco en `_productoGeneraIvaCosteoActual()` (el precio en vivo junto a
cada fila de Insumos/Otras Materias Primas mientras se arma el costeo).

- **`_leerFormularioCosteo()`**: ahora resuelve `ivaRegimen` con el MISMO criterio que los chips
  (`producto.iva` si el producto ya existe; si no, el borrador de `#m-costeo-iva-nuevo`) y lo
  deja en el objeto `c` que ya consume todo el resto del cálculo.
- Las 4 funciones de cálculo (`calcularCosteoProducto()`/`_calcularCosteoReforzado()`/
  `_calcularCosteoPretensado()`/`_calcularCosteoElementoSimple()`): la búsqueda directa en
  `CATALOGO` se reemplaza por leer `c.ivaRegimen` directo — ya viene resuelto con el respaldo
  incluido, un solo lugar decide esto en vez de 4 copias del mismo criterio incompleto.
- **`_productoGeneraIvaCosteoActual()`** (precio en vivo junto a cada fila mientras se arma el
  costeo): mismo respaldo agregado directo ahí.

Verificado con un arnés real — 10 aserciones, con un insumo de prueba cuyo precio SIN IVA (100) y
CON IVA (119) son claramente distinguibles: editar (no duplicar) el costeo de una Prelosa real
con `iva:'SI'` cuesta el insumo a 100 (SIN IVA, correcto desde antes); **duplicar ese mismo
costeo** — el bug reportado — ahora también cuesta el insumo a 100 (antes de este cambio habría
quedado en 119, tratado como excluido, aunque el chip mostrara "Genera IVA"); de regresión, un
producto EXCLUIDO de IVA (`iva:'NO'`) sigue costeando el mismo insumo a 119 (CON IVA) tanto al
editar como al duplicar, sin que el cambio afecte el sentido contrario de la regla. Sin errores
de consola.

### El mismo bug seguía apareciendo, en el Consolidado y en costeos ya guardados (2026-11-30)

A pedido del usuario, con una captura del Consolidado de un Box Culvert real: *"seguimos
presentando inconvenientes en el costo de los insumos en productos que generan IVA, pues está
arrastrando precios de insumos con iva incluido, y recuerda que cuando genera iva, el iva de
materias primas es descontable, por tanto el costeo lo asumimos con materias primas antes de
iva."* La captura mostraba la nota correcta arriba ("Producto genera IVA → insumos costeados SIN
IVA") pero el Valor/Unidad de Cemento/Metacaolín abajo seguía siendo el de CON IVA — la etiqueta
bien, el número mal, la pista de que había DOS fuentes de verdad desincronizadas.

Causa raíz: el arreglo del 2026-11-19 (ver arriba) agregó `c.ivaRegimen` — un campo que solo
existe en el objeto que arma `_leerFormularioCosteo()` para el FORMULARIO EN VIVO, y que recién
empieza a guardarse dentro de cada Costeo a partir de esa fecha. Pero `abrirDetalleCosteoProducto()`
(el Consolidado de solo lectura, "➕") pasa el costeo TAL COMO quedó guardado en Supabase directo
a `calcularCosteoProducto()`, sin pasar nunca por `_leerFormularioCosteo()` — así que en
CUALQUIER costeo guardado antes del 2026-11-19 (la inmensa mayoría de los reales, este sistema
es bastante más viejo que ese arreglo) `c.ivaRegimen` es `undefined`, `undefined === 'SI'` da
`false`, y los insumos se costean CON IVA aunque el producto sí genere IVA. El mismo problema
reaparece si el RÉGIMEN DE IVA del producto cambia en Catálogo en cualquier momento DESPUÉS de
guardar el costeo (así se haya guardado ya con `ivaRegimen` correcto en su momento) — ese campo
queda congelado con el valor de cuando se guardó, nunca se vuelve a mirar. La nota de texto del
Consolidado (`_seccionesDetalleCosteo()`) nunca tuvo este problema porque SIEMPRE consultó el
catálogo en vivo por separado (`CATALOGO.find(p => p.codigo === c.productoCodigo)`) — de ahí que
dijera bien "Genera IVA" mientras los números de al lado, calculados por una vía distinta,
seguían mal.

- **`_productoGeneraIvaDesdeCosteo(c)`** (nueva, junto a `calcularCosteoProducto()`): unifica el
  criterio — SIEMPRE resuelve primero por el código actual en `CATALOGO` (mismo criterio que ya
  usaba la nota de texto, y mismo arreglo de fondo que ya se le hizo a
  `_pesoProductoEntregaVivo()` en `js/logistica.js` el 2026-11-24/25: matchear por código es
  inmune tanto a que el producto se haya renombrado como a que su régimen de IVA haya cambiado
  después). Solo si el producto no existe en absoluto en el catálogo (un costeo nuevo/duplicado
  sin producto creado todavía) se cae al borrador de los chips (`c.ivaRegimen`) como respaldo.
- Las 4 funciones de cálculo (`calcularCosteoProducto()`/`_calcularCosteoReforzado()`/
  `_calcularCosteoPretensado()`/`_calcularCosteoElementoSimple()`) pasan de leer `c.ivaRegimen`
  directo a llamar `_productoGeneraIvaDesdeCosteo(c)` — arregla de una el Consolidado y
  CUALQUIER otro lugar que recalcule un costeo guardado (eran 8 lugares más, además del
  Consolidado, que ya se benefician sin tocarlos — todos pasan por estas 4 funciones).

Verificado con un arnés real — 6 aserciones, con un insumo de prueba cuyo precio SIN IVA (100) y
CON IVA (119) son claramente distinguibles: un costeo guardado SIN `ivaRegimen` (simulando
cualquier costeo real anterior al 2026-11-19) para un producto `iva:'SI'` ahora cuesta el insumo
a 100 (antes de este cambio habría dado 119); el Consolidado real (`abrirDetalleCosteoProducto()`)
de punta a punta muestra 100 y no 119; un producto EXCLUIDO sigue costeando a 119 sin cambios; un
costeo borrador sin producto creado todavía sigue funcionando por el respaldo de `ivaRegimen`; y,
el caso que de verdad separa este arreglo del anterior, un costeo que SÍ tenía `ivaRegimen`
guardado pero con un valor viejo que ya no coincide con el catálogo actual ahora deja ganar al
catálogo, no al campo congelado. Sin errores de consola.

### Tercera vuelta: el precio en vivo junto a cada fila no se refrescaba con el chip (2026-11-30)

A pedido de seguimiento del usuario, el mismo día del arreglo anterior: *"sigue sin funcionar...
al cambiar el botón de excluido de iva a genera iva, no se cambian los precios de las materias
primas."* El arreglo de arriba corrigió el CÁLCULO (el total del cuadro de resumen de abajo,
`#costeo-resumen`) — pero hay un TERCER lugar que muestra precio de insumo, que ese arreglo no
tocaba: el precio que se ve EN VIVO junto a cada fila de "🧱 Otras materias primas" e "📦
Insumos" mientras se arma el costeo (`renderMateriaPrimaExtraCosteo()`/`renderInsumosCosteo()`,
vía `_productoGeneraIvaCosteoActual()` — ver la nota del 2026-09-19 junto a esa función, el
primer bug de esta misma familia).

Causa: ese precio por fila solo se recalcula cuando esa tabla se vuelve a PINTAR — agregar/quitar
una fila, o cambiar el insumo elegido. Clickear el chip de IVA (`_elegirIvaCosteoNuevo()`) sí
llama a `_actualizarResumenCosteo()` (por eso el TOTAL de abajo ya quedaba bien desde el arreglo
anterior), pero nunca repintaba estas dos tablas — así que el precio de cada fila se quedaba con
el régimen de ANTES del clic, aunque el total de más abajo ya reflejara el nuevo.

- **`_elegirIvaCosteoNuevo(valor)`**: ahora también llama `renderMateriaPrimaExtraCosteo()`/
  `renderInsumosCosteo()` después de cambiar `producto.iva` (y de nuevo si hay que revertir por
  un error al guardar). A propósito NO se agregó este repintado DENTRO de
  `_actualizarResumenCosteo()` (que sí se llama en cada tecla de Cantidad) — repintar esas tablas
  completas en cada tecla le quitaría el foco al input mientras se escribe; el clic del chip no
  es una tecla continua, así que ahí sí es seguro.
- **`cargarProductoCosteo()`** (se dispara al elegir/cambiar el producto del costeo): mismo
  parche — si ya había filas cargadas en esas dos tablas antes de cambiar de producto, también
  quedaban con el régimen de IVA del producto anterior.

Verificado con un arnés real, con un insumo de prueba (SIN IVA=100, CON IVA=119) y otro para
Insumos (SIN IVA=50, CON IVA=59.5): con un producto `iva:'NO'`, una fila de "Otras materias
primas" y una de "Insumos" muestran bien `$119/kg`/`$59,5` (CON IVA); clic en el chip "Genera
IVA" — el bug reportado — ahora SÍ actualiza las dos a `$100/kg`/`$50/kg` (SIN IVA) de inmediato,
sin tener que agregar ni quitar ninguna fila; el cuadro de resumen de abajo sigue de acuerdo (100).
Sin errores de consola.

### Despiece de Acero Figurado: resumen por diámetro (2026-12-10)

A pedido del usuario, viendo el modal de Despiece (`#modal-despiece-acero`): *"ampliemos este
resumen, mostrando los metros totales por cada tipo de varilla, los kilos totales por cada tipo
de varilla, y el peso total del despiece del acero (este último que ya se tiene)"*. Antes, la
parte inferior del modal solo totalizaba el peso completo del despiece (`#despiece-acero-total`)
— sin ningún desglose por diámetro de varilla, así que para saber "cuántos metros de N°4 hay que
pedir" había que sumar las filas a mano.

- **`_resumenPorDiametroDespieceAcero(despiece)`** (`js/costeo-producto.js`, junto a
  `_pesoTotalDespieceAcero()`): agrupa las filas del despiece por `diametro` y suma la longitud
  total (`_longitudTotalBarraDespieceAcero()`) y el peso total (`_pesoBarraDespieceAcero()`) de
  cada grupo — reutiliza esas dos funciones ya existentes, no duplica el cálculo. El orden de
  salida es el de `VARILLAS_ACERO` (N°2 a N°8), no el orden en que se fueron agregando las
  filas, para que el resumen no cambie de orden según cómo se haya digitado el despiece.
- **`_htmlResumenPorDiametroDespieceAcero(despiece)`**: tabla nueva (Diámetro | Longitud total
  (m) | Peso total (kg)) que se pinta en `#despiece-acero-resumen-diametro` (contenedor nuevo en
  `cotizaciones.html`, entre "+ Agregar barra" y la fila de "Peso total Acero Figurado"). Vacía
  (sin tabla) cuando no hay ninguna fila con diámetro elegido — mismo criterio que ya usan otras
  tablas de resumen de la app (nunca mostrar una tabla vacía).
- Se repinta desde los 2 sitios que ya actualizaban el peso total: `renderDespieceAcero()`
  (reconstrucción completa — agregar/quitar fila) y `_actualizarFilaDespieceAcero(i)` (recalcula
  solo lo necesario en cada tecla, sin reconstruir la tabla principal — mismo criterio que ya
  usa esa función para no robarle el foco al input mientras se escribe; acá es seguro porque el
  resumen es una tabla de solo lectura, no tiene inputs propios que puedan perder el foco).

Verificado con un arnés real — 14 aserciones: con 3 barras de prueba (dos N°4, una N°5,
agregadas a propósito en el orden N°5→N°4 para probar el reordenamiento) el resumen agrupa bien
en 2 filas, en el orden N°4 antes que N°5 (no el orden de captura), con la longitud y el peso
total correctos de cada grupo (verificados contra el cálculo esperado, no solo que "algo"
apareciera); el HTML muestra ambos diámetros con sus pulgadas en el orden correcto; cambiar la
cantidad de una fila con `_actualizarFilaDespieceAcero()` (la ruta de cada tecla) refresca el
resumen correctamente; sin ninguna fila con diámetro, el contenedor del resumen queda vacío (sin
tabla). Sin errores de consola.
