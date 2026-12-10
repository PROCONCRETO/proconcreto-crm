// ═══════════════════════════════
// COSTEO — COSTEO DE PRODUCTO
// ═══════════════════════════════
// Arma el costo por unidad de un producto terminado combinando lo que ya vive en las demás
// pantallas del módulo (no duplica nada de eso):
//   - Diseño de Mezcla (Calidad): la receta, por m³.
//   - Maquinaria y Equipos: costo por ciclo/día de cada máquina de la línea.
//   - Cuadrillas Productivas: costo/día de la mano de obra de la línea.
//   - Costos de Referencia: precio final (con IVA) de cada insumo/materia prima.
// Grounding real (Excel FICHAS NUEVAS + BD MEZCLA COLUMBIA, verificado 2026-08-02): el
// "rendimiento" de un producto (peso/unidad, ciclos/día, unidades/ciclo, unidades/estiba)
// es un dato propio del producto (depende del molde usado), no del Diseño de Mezcla — por
// eso vive aquí, no allá. "golpe"/"placa" se renombraron a "Ciclo" en toda la app
// (2026-08-02, a pedido del usuario — un golpe de la máquina = un ciclo de producción).
let COSTEO_PRODUCTOS = [];

const TIPOS_ESTRUCTURA_COSTEO = {
  vibrocompactado:      { label: '🧱 Vibrocompactado',      bg: '#E8F5E9', fg: '#2E7D32' },
  pretensado:            { label: '➰ Pretensado',            bg: '#E3F2FD', fg: '#1565C0' },
  pretensado_moldeado:   { label: '🏗️ Pretensado Moldeado',  bg: '#FFF3E0', fg: '#E65100' },
  reforzado:             { label: '🔩 Reforzado',             bg: '#F3E5F5', fg: '#6A1B9A' },
  elemento_simple:       { label: '⬛ Elemento Simple',        bg: '#ECEFF1', fg: '#455A64' },
};

function _fmtCosteoProd(n) {
  return '$' + (n || 0).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ── Buscador de producto — desplegable propio en vez de <input>+<datalist> nativo. El
// datalist del navegador recorta/trunca los nombres largos en la lista de sugerencias y su
// ancho no se puede controlar por CSS (2026-08-04, a pedido del usuario: "permite que se vea
// el nombre completo del producto en el desplegable que va filtrando").
// `PRODUCTOS` (solo activos) NO alcanza acá: un producto "especial/borrador" (2026-09-22) nace
// inactivo a propósito (no aparece en Cotizaciones hasta que alguien autorizado lo active), pero
// SÍ se debe poder costear desde Centro de Costos — este módulo entero ya es de acceso
// restringido a Centro de Costos (ver activarModulo()/ir() en navegacion.js), así que no hay
// riesgo nuevo en dejarlo buscar productos inactivos-porque-son-especiales; solo se excluyen los
// inactivos "genuinos" (descontinuados), que de verdad no tiene sentido seguir costeando.
function _productosDisponiblesParaCostear() {
  return CATALOGO.filter(p => p.activo !== false || p.especial === true);
}
function _textoProductoCosteo(p) { return `${p.codigo} — ${p.nombre}`; }
function _productoDesdeTextoCosteo(texto) {
  const t = (texto || '').trim();
  if (!t) return null;
  return _productosDisponiblesParaCostear().find(p => _textoProductoCosteo(p) === t) || null;
}

// Si el producto elegido en el formulario en curso (antes de guardar) genera IVA — para el
// precio EN VIVO que se muestra junto a cada fila de Insumos/Otras Materias Primas mientras se
// arma el costeo (2026-09-19, corrige que esas dos vistas previas siempre mostraban el precio
// CON IVA sin importar si el producto lo genera o no — el usuario lo detectó comparando contra
// el resumen final, que sí lo calculaba bien). Mismo criterio que `productoGeneraIva` dentro de
// calcularCosteoProducto()/_calcularCosteoReforzado()/_calcularCosteoPretensado(), pero leído del
// campo de texto del formulario en vez de `c.productoCodigo` (todavía no hay `c` mientras se está
// armando un costeo nuevo).
function _productoGeneraIvaCosteoActual() {
  const p = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto')?.value);
  // Mismo respaldo que `_leerFormularioCosteo()`/`_actualizarChipsIvaCosteo()`: si el producto
  // todavía no existe (ej. recién duplicado), se usa el borrador de los chips en vez de asumir
  // 'NO' sin mirarlo.
  return p ? p.iva === 'SI' : document.getElementById('m-costeo-iva-nuevo')?.value === 'SI';
}

let _sugerenciasProductoCosteo = [];
let _indiceSugerenciaCosteo = -1;
let _sugerenciasOcultasPorCosteo = false;

// El desplegable solo ofrece productos que TODAVÍA no tienen un Costeo de Producto guardado,
// para no volver a costear el mismo producto dos veces (2026-08-04, a pedido del usuario). El
// producto que se está editando en este momento (`m-costeo-producto-codigo-anterior`) es la
// única excepción — sigue apareciendo aunque ya tenga costeo, porque es el suyo.
function _filtrarProductosCosteo() {
  const input = document.getElementById('m-costeo-producto');
  if (!input) return;
  const q = input.value.trim().toLowerCase();
  const codigoEnEdicion = document.getElementById('m-costeo-producto-codigo-anterior')?.value || '';
  const disponibles = _productosDisponiblesParaCostear().filter(p =>
    p.codigo === codigoEnEdicion || !COSTEO_PRODUCTOS.some(c => c.productoCodigo === p.codigo));
  const _matchTexto = p => (p.codigo + ' ' + p.nombre + ' ' + (p.medidas || '')).toLowerCase().includes(q);
  _sugerenciasProductoCosteo = (q ? disponibles.filter(_matchTexto) : disponibles)
    .sort((a, b) => a.grupo.localeCompare(b.grupo) || a.nombre.localeCompare(b.nombre)).slice(0, 60);
  // Si no hay sugerencias pero SÍ hay un producto real que matchea (solo que ya tiene costeo),
  // el mensaje de "sin resultados" lo aclara en vez de sugerir que el producto no existe.
  _sugerenciasOcultasPorCosteo = !_sugerenciasProductoCosteo.length && q && PRODUCTOS.some(_matchTexto);
  _indiceSugerenciaCosteo = -1;
  _pintarSugerenciasProductoCosteo();
  cargarProductoCosteo();
}

function _pintarSugerenciasProductoCosteo() {
  const box = document.getElementById('costeo-producto-sugerencias');
  if (!box) return;
  if (!_sugerenciasProductoCosteo.length) {
    // "+ Crear producto especial" (2026-10-20, ver nota completa en
    // _crearProductoEspecialDesdeCosteo()) — solo cuando de verdad no hay NADA que coincida con
    // lo escrito (ni siquiera "ya tiene costeo guardado", caso en el que SÍ existe un producto
    // real con ese nombre — crear uno nuevo ahí sería un duplicado) y hay texto escrito (no se
    // puede crear un producto sin nombre).
    const q = (document.getElementById('m-costeo-producto')?.value || '').trim();
    const puedeCrear = q && !_sugerenciasOcultasPorCosteo;
    box.innerHTML = `<div style="padding:10px 12px;color:var(--gris-medio);font-size:12px">${_sugerenciasOcultasPorCosteo ? 'Ese producto ya tiene un Costeo de Producto guardado.' : 'Sin resultados.'}</div>`
      + (puedeCrear ? `<div onmousedown="_crearProductoEspecialDesdeCosteo()" style="padding:10px 12px;cursor:pointer;border-top:1px solid var(--gris-borde);color:var(--azul);font-weight:600;font-size:13px">➕ Crear "${_esc(q)}" como producto especial (oculto) y costearlo</div>` : '');
    box.style.display = 'block';
    return;
  }
  box.innerHTML = _sugerenciasProductoCosteo.map((p, i) => `
    <div onmousedown="_elegirProductoCosteo(${i})" style="padding:8px 12px;cursor:pointer;border-bottom:1px solid var(--gris-borde);${i === _indiceSugerenciaCosteo ? 'background:var(--azul-suave)' : 'background:white'}">
      <div style="font-weight:600;font-size:13px">${_esc(p.nombre)}${p.especial ? ' <span style="font-size:10px;font-weight:700;color:#6A1B9A;background:#F3E5F5;padding:1px 6px;border-radius:8px;vertical-align:middle" title="Producto oculto (no de línea) — especial/borrador, no aparece todavía en Cotizaciones">🔬 Oculto (No de línea)</span>' : ''}</div>
      <div style="font-size:11px;color:var(--gris-medio)">${_esc(p.codigo)} · ${_esc(p.grupo)}${p.medidas ? ' · ' + _esc(p.medidas) : ''}</div>
    </div>`).join('');
  box.style.display = 'block';
}

function _elegirProductoCosteo(i) {
  const p = _sugerenciasProductoCosteo[i];
  if (!p) return;
  document.getElementById('m-costeo-producto').value = _textoProductoCosteo(p);
  document.getElementById('costeo-producto-sugerencias').style.display = 'none';
  cargarProductoCosteo();
}

// "+ Crear producto especial" directo desde el buscador de Costeo (2026-10-20, a pedido del
// usuario: "cuando vamos a costear un producto que no es de línea, me obliga a crear primero el
// producto y luego costearlo. planteemos la opción de no tener que crear el producto, si no
// hasta que lo vaya a pasar a activo"). El concepto de "producto especial/borrador" (oculto,
// código provisional "ESP-...", solo el Nombre es obligatorio) ya existía desde Catálogo
// (`_generarCodigoEspecial()`/`guardarProducto()` en `js/catalogo.js`) — lo único nuevo es
// poder crearlo SIN salir de Costeo de Producto, reutilizando exactamente el mismo modelo de
// datos (mismo prefijo de código, mismos valores por defecto) para que después se pueda seguir
// editando/activando desde Catálogo con "⬆️ Activar a línea" como cualquier otro especial.
function _crearProductoEspecialDesdeCosteo() {
  const input = document.getElementById('m-costeo-producto');
  const nombre = (input?.value || '').trim();
  if (!nombre) return;
  const codigo = _generarCodigoEspecial();
  const prod = {
    codigo, nombre, grupo: '', medidas: '', unidad: 'UD', peso: null,
    iva: document.getElementById('m-costeo-iva-nuevo')?.value === 'SI' ? 'SI' : 'NO',
    lista: 0, minimo: 0, activo: false, especial: true, disenoMezcla: '',
  };
  CATALOGO.push(prod);
  PRODUCTOS = CATALOGO.filter(x => x.activo !== false);
  // Mismo rollback que `guardarProducto()` si Supabase rechaza el guardado — no deja un
  // producto "fantasma" en memoria que bloquee un futuro intento.
  _upsertProducto(prod).then(({ error }) => {
    if (error) {
      CATALOGO = CATALOGO.filter(x => x.codigo !== codigo);
      PRODUCTOS = CATALOGO.filter(x => x.activo !== false);
      alert('No se pudo crear el producto especial: ' + error.message);
    }
  });
  input.value = _textoProductoCosteo(prod);
  document.getElementById('costeo-producto-sugerencias').style.display = 'none';
  cargarProductoCosteo();
}

// Delay para que el onmousedown de una sugerencia alcance a dispararse antes de que el blur
// del input la oculte.
function _cerrarSugerenciasProductoCosteoDiferido() {
  setTimeout(() => {
    const box = document.getElementById('costeo-producto-sugerencias');
    if (box) box.style.display = 'none';
  }, 150);
}

function _teclaSugerenciasProductoCosteo(ev) {
  const box = document.getElementById('costeo-producto-sugerencias');
  if (!box || box.style.display === 'none' || !_sugerenciasProductoCosteo.length) return;
  if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    _indiceSugerenciaCosteo = Math.min(_indiceSugerenciaCosteo + 1, _sugerenciasProductoCosteo.length - 1);
    _pintarSugerenciasProductoCosteo();
  } else if (ev.key === 'ArrowUp') {
    ev.preventDefault();
    _indiceSugerenciaCosteo = Math.max(_indiceSugerenciaCosteo - 1, 0);
    _pintarSugerenciasProductoCosteo();
  } else if (ev.key === 'Enter') {
    if (_indiceSugerenciaCosteo >= 0) { ev.preventDefault(); _elegirProductoCosteo(_indiceSugerenciaCosteo); }
  } else if (ev.key === 'Escape') {
    box.style.display = 'none';
  }
}

// Régimen de IVA en los primeros renglones del modal (2026-11-12, a pedido del usuario: "que si
// se arrastra desde el producto se marque el que trae, o si es un costeo nuevo se pueda
// seleccionar si es excluido o no"; y el mismo día, a pedido de seguimiento: "enlaza los dos
// puntos para que se pueda modificar desde bien sea el producto o del costeo") — si el producto
// elegido ya existe (de línea o especial) los chips muestran lo que ya tiene en el catálogo Y
// se pueden cambiar desde aquí mismo: el clic escribe directamente sobre `producto.iva` (mismo
// registro que edita Catálogo de productos, nunca un valor propio del costeo — sigue habiendo un
// solo origen de verdad, ahora con dos puertas de entrada) y lo sube a Supabase con el mismo
// patrón de `actualizarPrecioProducto()`. Si el producto todavía no existe, el clic solo elige
// con qué régimen se va a crear (ver _crearProductoEspecialDesdeCosteo()).
function _elegirIvaCosteoNuevo(valor) {
  const producto = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto')?.value);
  if (producto) {
    if (producto.iva === valor) return;
    const anterior = producto.iva;
    producto.iva = valor;
    PRODUCTOS = CATALOGO.filter(x => x.activo !== false);
    _actualizarResumenCosteo();
    // Bug real reportado (2026-11-30, seguimiento del mismo bug): "al cambiar el botón de
    // excluido de iva a genera iva, no se cambian los precios de las materias primas".
    // `_actualizarResumenCosteo()` recalcula bien el TOTAL (el cuadro de resumen de abajo),
    // pero el precio EN VIVO que se ve junto a cada fila de "Otras materias primas"/"Insumos"
    // (`_productoGeneraIvaCosteoActual()`, usado dentro de `renderMateriaPrimaExtraCosteo()`/
    // `renderInsumosCosteo()`) solo se recalcula cuando esas tablas se vuelven a pintar — y
    // ninguna de las dos se repinta solo por cambiar el chip de IVA (a propósito: repintarlas
    // en cada tecla de Cantidad, dentro de `_actualizarResumenCosteo()`, le quitaría el foco al
    // input mientras se escribe). Clic en el chip no es una tecla continua, así que acá sí es
    // seguro repintarlas enteras.
    renderMateriaPrimaExtraCosteo();
    renderInsumosCosteo();
    if (typeof renderProductosAdmin === 'function') renderProductosAdmin(); // por si Catálogo de productos está abierto detrás (ventanas no bloqueantes)
    _upsertProducto(producto).then(({ error }) => {
      if (error) {
        producto.iva = anterior;
        PRODUCTOS = CATALOGO.filter(x => x.activo !== false);
        _actualizarResumenCosteo();
        renderMateriaPrimaExtraCosteo();
        renderInsumosCosteo();
        if (typeof renderProductosAdmin === 'function') renderProductosAdmin();
        alert('No se pudo guardar el régimen de IVA: ' + error.message);
      }
    });
  } else {
    document.getElementById('m-costeo-iva-nuevo').value = valor;
    _actualizarChipsIvaCosteo();
  }
}

function _actualizarChipsIvaCosteo() {
  const wrap = document.getElementById('costeo-iva-chips');
  const nota = document.getElementById('costeo-iva-nota');
  if (!wrap || !nota) return;
  const producto = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto')?.value);
  const valorActual = producto ? producto.iva : (document.getElementById('m-costeo-iva-nuevo')?.value || 'NO');
  wrap.querySelectorAll('.tipo-chip').forEach(chip => {
    chip.classList.toggle('activo', chip.dataset.iva === valorActual);
  });
  nota.innerHTML = producto
    ? `🧾 ${producto.iva === 'SI' ? '<b>Genera IVA</b>' : '<b>Excluido de IVA</b>'} — viene del producto; cambiarlo aquí también lo actualiza en Catálogo de productos (quedan sincronizados).`
    : '🧾 El producto todavía no existe — elige con qué régimen de IVA se va a crear.';
}

// Al elegir/cambiar el producto, si tiene un Diseño de Mezcla asignado en el catálogo
// (ventana de Productos) se preselecciona — el usuario lo puede cambiar igual.
function cargarProductoCosteo() {
  const producto = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto').value);
  if (producto && producto.disenoMezcla) {
    agregarOpcionSiNoExiste('m-costeo-diseno', producto.disenoMezcla);
    document.getElementById('m-costeo-diseno').value = producto.disenoMezcla;
  }
  _actualizarResumenCosteo();
  // El precio EN VIVO que se muestra junto a cada fila de "Otras materias primas"/"Insumos"
  // (si ya había filas cargadas, ej. al elegir otro producto mientras se edita) queda
  // congelado con el régimen de IVA de cuando se pintaron por última vez — ver la nota
  // completa en `_elegirIvaCosteoNuevo()`, mismo motivo exacto.
  renderMateriaPrimaExtraCosteo();
  renderInsumosCosteo();
}

// Máquinas por defecto de la línea Vibrocompactada (Máquina Columbia completa + montacargas/
// minicargador) — se precargan solo cuando el costeo todavía no tiene ninguna máquina (un
// costeo nuevo, o uno guardado sin máquinas); si ya hay máquinas cargadas — porque se está
// editando un costeo guardado con las suyas, o porque el usuario ya las tocó — no se
// sobreescriben (2026-08-02, a pedido del usuario, con la lista real que él mismo armó).
const _MAQUINAS_DEFECTO_VIBROCOMPACTADO = [
  'Columbia 16', 'Mezcladora Columbia', 'Anaqueles Columbia', 'Moldes Columbia 16',
  'Placas Columbia 16', 'Banda transportadora Columbia 16', 'Minicargador', 'Montacargas 3 TON',
];

// Mismo criterio que las máquinas por defecto: insumos de empaque/consumos/recargos que se
// repiten igual en todo costeo de Vibrocompactado (2026-08-04, a pedido del usuario, con la
// lista real que él mismo armó) — solo se precargan si la lista de insumos está vacía.
const _INSUMOS_DEFECTO_VIBROCOMPACTADO = [
  { nombre: 'Zuncho PET 16mm', cantidad: 9, reparto: 'estiba' },
  { nombre: 'Grapa para zuncho 16mm', cantidad: 2, reparto: 'estiba' },
  { nombre: 'Estiba de madera', cantidad: 1, reparto: 'estiba' },
  { nombre: 'Combustible ACPM', cantidad: 16, reparto: 'dia' },
  { nombre: 'Agua', cantidad: 5, reparto: 'dia' },
  { nombre: 'Energía', cantidad: 200, reparto: 'dia' },
  { nombre: 'Ensayo a compresión de bloques', cantidad: 2, reparto: 'dia' },
  { nombre: 'Ensayo de absorción', cantidad: 2, reparto: 'dia' },
];

// La estructura completa del cuestionario (Diseño de Mezcla, Rendimiento, Máquinas...) depende
// del tipo elegido aquí — un Vibrocompactado se arma distinto a un Reforzado (ver BD MEZCLA
// VIBROCOMPACTADOS del Excel, la fuente real de esa estructura) — por eso las secciones 2-8
// quedan ocultas hasta que se elige un tipo (2026-08-02, a pedido del usuario). Hoy Vibrocompactado,
// Reforzado, Pretensado y Elemento Simple (2026-09-20) tienen su cuestionario construido;
// Pretensado Moldeado sigue pendiente.
function _elegirTipoEstructuraCosteo(tipo) {
  document.getElementById('m-costeo-tipo').value = tipo;
  document.querySelectorAll('#costeo-tipo-chips .tipo-chip').forEach(el => {
    el.classList.toggle('activo', el.dataset.tipo === tipo);
  });
  const disponible = tipo === 'vibrocompactado' || tipo === 'reforzado' || tipo === 'pretensado' || tipo === 'elemento_simple';
  const esReforzado = tipo === 'reforzado';
  const esPretensado = tipo === 'pretensado';
  const esVibrocompactado = tipo === 'vibrocompactado';
  const esElementoSimple = tipo === 'elemento_simple';
  const wrapper = document.getElementById('costeo-secciones-tipo');
  const placeholder = document.getElementById('costeo-tipo-placeholder');
  if (wrapper) wrapper.style.display = disponible ? '' : 'none';
  if (placeholder) {
    placeholder.style.display = disponible ? 'none' : '';
    if (!disponible) {
      placeholder.innerHTML = tipo
        ? `El cuestionario de <b>${(TIPOS_ESTRUCTURA_COSTEO[tipo] || {}).label || tipo}</b> todavía no está construido — por ahora solo están disponibles Vibrocompactado, Reforzado, Pretensado y Elemento Simple.`
        : 'Elige un tipo de estructura arriba para continuar — cada tipo tiene su propio cuestionario (la receta y las máquinas de un Vibrocompactado no son las de un Reforzado).';
    }
  }
  // Sección 3 (Rendimiento): qué campos se muestran depende del tipo — Vibrocompactado reparte
  // por Ciclos/Unidades-Ciclo/Unidades-Bache; Reforzado usa un rendimiento directo de cuadrilla
  // (Unidades/día) y trae su propio bloque de Refuerzo (Acero/Alambre); Pretensado usa el modelo
  // de Banco (metros lineales/banco, hilos/banco, longitud del hilo, bancos/día). "display:contents"
  // en los bloques de la fila superior para que sus campos sigan siendo celdas del mismo
  // form-grid-3, no un bloque aparte que rompa la cuadrícula.
  const camposVibro = document.getElementById('rendimiento-campos-vibrocompactado');
  const camposReforzado = document.getElementById('rendimiento-campos-reforzado');
  const camposPretensado = document.getElementById('rendimiento-campos-pretensado');
  const camposElementoSimple = document.getElementById('rendimiento-campos-elemento-simple');
  const bacheVibro = document.getElementById('rendimiento-bache-vibrocompactado');
  const refuerzoReforzado = document.getElementById('rendimiento-refuerzo-reforzado');
  const hintRendimiento = document.getElementById('costeo-hint-rendimiento');
  if (camposVibro) camposVibro.style.display = esVibrocompactado ? 'contents' : 'none';
  if (camposReforzado) camposReforzado.style.display = esReforzado ? 'contents' : 'none';
  if (camposPretensado) camposPretensado.style.display = esPretensado ? 'contents' : 'none';
  if (camposElementoSimple) camposElementoSimple.style.display = esElementoSimple ? 'contents' : 'none';
  if (bacheVibro) bacheVibro.style.display = esVibrocompactado ? '' : 'none';
  // El bloque de Refuerzo (Acero Figurado/Alambre Dulce) es EXCLUSIVO de Reforzado — Elemento
  // Simple (2026-09-20) no lo trae aunque comparta el resto del motor: "puede ser reforzado...
  // pero el refuerzo lo incluiríamos como una materia prima más" (ver _calcularCosteoElementoSimple()).
  if (refuerzoReforzado) refuerzoReforzado.style.display = esReforzado ? '' : 'none';
  const bancoPretensado = document.getElementById('rendimiento-banco-pretensado');
  if (bancoPretensado) bancoPretensado.style.display = esPretensado ? '' : 'none';
  // Otras materias primas (fuera del Diseño de Mezcla) — Pretensado (2026-08-25), Reforzado
  // (2026-09-20, a pedido del usuario: "incluyamos la opción que tenemos en pretensados... para
  // poder escoger materias primas adicionales utilizadas en el elemento" — insertos, placas de
  // anclaje, etc.) y Elemento Simple (2026-09-20, mismo motor que Reforzado — y además es donde
  // entra cualquier acero puntual de un elemento de este tipo). Vibrocompactado no la muestra —
  // no se ha pedido para ese tipo.
  const mpExtraWrap = document.getElementById('costeo-mp-extra-wrap');
  if (mpExtraWrap) mpExtraWrap.style.display = (esPretensado || esReforzado || esElementoSimple) ? '' : 'none';
  // Columnas "Bancos/día" (Máquinas y Mano de Obra) y "N° hilos" (Máquinas) solo tienen sentido
  // para Pretensado, que reparte por banco. Vibrocompactado/Reforzado tienen su propia columna
  // por fila equivalente en Mano de Obra, "Unidades/día" (2026-08-25, a pedido del usuario: "hay
  // mano de obra que se pone adicional para procesos complementarios que debemos darles un
  // rendimiento diario [propio]" — antes TODA la mano de obra de la línea repartía contra el
  // mismo "unidades/día" de línea, sin poder anularlo fila por fila, ver más abajo).
  ['costeo-maq-th-banco', 'costeo-maq-th-hilo', 'costeo-mo-th-banco', 'costeo-mo-th-minutos-banco'].forEach(id => {
    const th = document.getElementById(id);
    if (th) th.style.display = esPretensado ? '' : 'none';
  });
  // "Unidades/día"/"Min/unidad" de Máquinas (2026-09-20) — a diferencia de las de Mano de Obra
  // (compartidas por Vibrocompactado y Reforzado), estas son para Reforzado y Elemento Simple
  // (mismo motor de Máquinas), que es donde el usuario reportó el problema ("la maquinaria está
  // asumiendo como si se usara todo el día") — Vibrocompactado sigue repartiendo sus máquinas
  // 'día' contra el Unidades/día de línea sin anular por fila, no se ha pedido cambiar eso.
  ['costeo-maq-th-unidades-dia', 'costeo-maq-th-minutos-unidad'].forEach(id => {
    const th = document.getElementById(id);
    if (th) th.style.display = (esReforzado || esElementoSimple) ? '' : 'none';
  });
  const thUnidadesDia = document.getElementById('costeo-mo-th-unidades-dia');
  if (thUnidadesDia) thUnidadesDia.style.display = esPretensado ? 'none' : '';
  const thMinutosUnidad = document.getElementById('costeo-mo-th-minutos-unidad');
  if (thMinutosUnidad) thMinutosUnidad.style.display = esPretensado ? 'none' : '';
  if (hintRendimiento) hintRendimiento.textContent = esPretensado
    ? 'Metros lineales/banco, Hilos/banco y Longitud bruta del hilo son datos reales de la colada — con ellos se calcula solo el Acero de Pretensionamiento. Días/banco (cuántos días le toma a la línea completar un banco) es el rendimiento por defecto de toda la línea; cada cuadrilla o máquina lo puede anular más abajo si tiene un ritmo real distinto.'
    : (esReforzado || esElementoSimple)
    ? 'El Volumen de concreto por unidad es un dato real de la pieza (viene de su diseño/geometría) — se digita directo. El peso equivalente se muestra abajo, derivado con una densidad de 2450 kg/m³, solo de referencia.'
    : 'Unidades / Bache es un dato real de planta (cuántas unidades rinde una mezclada completa de la mezcladora) — no se calcula desde el peso, se digita directo. La Materia Prima se reparte con este número, no con Peso/unidad.';
  // A diferencia de Vibrocompactado, ni Reforzado ni Pretensado traen máquinas/insumos por
  // defecto — no hay una lista real confirmada para ellos (los defaults de Vibrocompactado los
  // armó el usuario a mano en una sesión anterior); se elige de lo que ya esté registrado en
  // Maquinaria y Costos de Referencia.
  if (disponible) {
    if (esVibrocompactado && !_maquinasCosteoActual.length) {
      _maquinasCosteoActual = _MAQUINAS_DEFECTO_VIBROCOMPACTADO.map(nombre => ({ nombre }));
      renderMaquinasCosteo();
    }
    if (esVibrocompactado && !_insumosCosteoActual.length) {
      _insumosCosteoActual = JSON.parse(JSON.stringify(_INSUMOS_DEFECTO_VIBROCOMPACTADO));
      renderInsumosCosteo();
    }
    renderMaquinasCosteo();
    renderManoObraCosteo();
    // Sin condición, a diferencia del bloque de arriba — el aviso de "Por estiba no aplica a
    // este tipo" (ver renderInsumosCosteo()) depende de `m-costeo-tipo`, así que tiene que
    // volver a pintarse cada vez que cambia el tipo (incluida la primera vez que se abre un
    // costeo existente para editar, antes de esto `m-costeo-tipo` todavía no tenía el valor
    // correcto cuando editarCosteoProducto() llamó a renderInsumosCosteo() por su cuenta).
    renderInsumosCosteo();
    _actualizarResumenCosteo();
  }
}

// ── Preview de la receta del Diseño de Mezcla elegido ──
// Cemento/Agua son un solo material por diseño (peso, kg/m³). Arena/Triturado Grueso viven en
// `materiales.agregados[]` y las Adiciones cementantes (Metacaolín/Puzolana/Escoria...) en
// `materiales.adiciones[]` — ambas pueden tener más de una fila (2026-08-02). Los agregados se
// costean por VOLUMEN (m³/m³, no peso), porque se compran por volumen en la región; las
// adiciones, como el cemento, se costean por PESO (se compran por peso).
const _MATERIALES_COSTEO_PESO = ['cemento', 'agua'];
const _LABEL_MAT_COSTEO = { cemento: 'Cemento', agua: 'Agua' };
// Unidad real que usa la receta para cada material — solo Agua tiene una unidad de compra
// habitual (m³, acueducto) distinta de su unidad de receta (L); Cemento se compra y se dosifica
// igual en kg, no necesita conversión. Ver _precioInsumoPorNombre().
const _UNIDAD_RECETA_MATERIAL = { agua: 'L' };
const _LABEL_ROL_AGREGADO_COSTEO = { arena: 'Arena', grava: 'Triturado Grueso' };

// Regla tributaria real (2026-08-02, a pedido del usuario): si el producto final GENERA IVA,
// el IVA que se paga por sus insumos es descontable (se recupera vía la declaración de IVA)
// — no es un costo real, así que se asume el precio SIN IVA del insumo. Si el producto es
// EXCLUIDO de IVA, ese IVA no es descontable — sí es un costo real, así que se asume el
// precio CON IVA. `productoGeneraIva` viene del campo `iva` ('SI'/'NO') del catálogo.
//
// Conversión de unidad (2026-08-03, a pedido del usuario): el Agua del Diseño de Mezcla
// siempre está en LITROS (mismo criterio que Ajuste Diario/Formato de Producción), pero el
// acueducto factura por m³ — si en Costos de Referencia el ítem quedó cargado en m³ (precio
// real de la factura, sin tener que hacer la cuenta a mano), aquí se convierte el precio a
// $/L antes de costear. Es una conversión física EXACTA (1 m³ = 1000 L), a diferencia de
// kg↔m³ que necesitaría una densidad supuesta — por eso solo se automatiza para volumen.
// `unidadReceta` es la unidad que de verdad usa la receta para ese material (ej. 'L' para
// agua, 'g' para aditivos — ver más abajo); si no se pasa, o si el insumo ya está en esa
// unidad, no se convierte nada.
const _CONVERSION_UNIDAD = { 'm3->L': 1000, 'L->m3': 0.001, 'kg->g': 1000, 'g->kg': 0.001 };
// Comparación de nombre insensible a mayúsculas/espacios — un insumo de referencia con nombre
// hardcodeado en el costeo (ej. "Acero Figurado"/"Alambre Dulce" en Reforzado, más abajo) tiene
// que coincidir letra por letra tal como lo escribió quien lo registró en Costos de Referencia;
// una diferencia de mayúscula o un espacio de más/menos ahí hacía que el precio saliera en $0
// en silencio, sin ningún aviso (bug real reportado 2026-10-09: "no está arrastrando el precio
// del acero figurado" — Acero Figurado y Alambre Dulce ambos en $0,00/kg).
function _mismoNombreInsumo(a, b) {
  return (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
}
function _precioInsumoPorNombre(nombre, productoGeneraIva, unidadReceta) {
  const i = INSUMOS_COSTOS.find(x => _mismoNombreInsumo(x.nombre, nombre));
  if (!i) return 0;
  const costo = calcularCostoInsumo(i);
  let precio = productoGeneraIva ? costo.costoSinIva : costo.valorFinal;
  if (unidadReceta && i.unidad && i.unidad !== unidadReceta) {
    const factor = _CONVERSION_UNIDAD[`${i.unidad}->${unidadReceta}`];
    if (factor) precio = precio / factor;
  }
  return precio;
}

// Peso total de la mezcla (kg/m³, aprox — agua en L se trata como kg) — se usa para sacar
// cuánto pesa una cochada, y de ahí cuántas unidades rinde (ver calcularCosteoProducto()).
// Los aditivos se dosifican en GRAMOS (ver renderAditivosDiseno() en calidad-mezclas.js), así
// que se convierten a kg (÷1000) antes de sumarlos al resto, que sí está en kg.
function _pesoTotalMezclaM3(diseno) {
  if (!diseno) return 0;
  const m = diseno.materiales || {};
  let peso = (m.cemento || 0) + (m.agua || 0);
  (m.agregados || []).forEach(a => { peso += Number(a.cantidad) || 0; });
  (m.adiciones || []).forEach(a => { peso += Number(a.cantidad) || 0; });
  (m.aditivos || []).forEach(a => { peso += (Number(a.dosis) || 0) / 1000; });
  return peso;
}

function _actualizarPreviewDiseno() {
  const div = document.getElementById('costeo-diseno-preview');
  if (!div) return;
  const codigo = document.getElementById('m-costeo-diseno').value;
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === codigo);
  if (!diseno) { div.innerHTML = '<div style="color:var(--gris-medio)">Selecciona un Diseño de Mezcla para ver su receta.</div>'; return; }
  const m = diseno.materiales || {};
  const filas = [];
  _MATERIALES_COSTEO_PESO.forEach(k => {
    if ((m[k] || 0) > 0) filas.push(`<div class="fila"><span>${_LABEL_MAT_COSTEO[k]}</span><span>${m[k]} kg/m³</span></div>`);
  });
  (m.agregados || []).forEach(a => {
    if ((Number(a.volumen) || 0) > 0) filas.push(`<div class="fila"><span>${a.producto || _LABEL_ROL_AGREGADO_COSTEO[a.rolBase] || a.rolBase}</span><span>${a.volumen} m³/m³</span></div>`);
  });
  (m.adiciones || []).forEach(a => {
    if ((Number(a.cantidad) || 0) > 0) filas.push(`<div class="fila"><span>${a.producto || 'Adición'}</span><span>${a.cantidad} kg/m³</span></div>`);
  });
  (m.aditivos || []).forEach(a => {
    if ((Number(a.dosis) || 0) > 0) filas.push(`<div class="fila"><span>${a.producto || a.tipo}</span><span>${a.dosis} g/m³</span></div>`);
  });
  filas.push(`<div class="fila" style="border-top:1px solid #BFDBFE;margin-top:4px;padding-top:5px;font-weight:700"><span>Peso total de la mezcla</span><span>≈ ${_pesoTotalMezclaM3(diseno).toLocaleString('es-CO')} kg/m³</span></div>`);
  div.innerHTML = filas.join('');
}

// ── Otras materias primas, fuera del Diseño de Mezcla (solo Pretensado) ──
// Una pieza de Pretensado a veces lleva materiales reales que no son parte de la receta de
// concreto (ej. insertos, placas de anclaje, espuma de vacíos) y por eso no tienen cómo entrar
// por el Diseño de Mezcla — a pedido del usuario (2026-08-25), esta lista deja agregarlas
// igual que cualquier otra materia prima del desglose (mismo catálogo de precio, Costos de
// Referencia, misma sección "🧱 Materia Prima" en el resumen), sin forzarlas dentro de la
// receta ni mezclarlas con la sección de Insumos/Consumos (que es de empaque y consumibles,
// no de materia prima). "Cantidad" ya es la cantidad por unidad de producto (mismo criterio
// que el reparto "Directo" de Insumos), porque no hay una fórmula que la derive.
let _materiaPrimaExtraCosteoActual = [];
// Ícono "📝" por fila (Materias Primas, Máquinas, Mano de Obra, Insumos) — nota de contexto
// libre para explicar una cantidad o un dato ingresado (2026-09-22, a pedido del usuario: dar
// contexto a valores que de otra forma quedan "sueltos" en el costeo). Campo `notaContexto` en
// la fila — separado de `nota` (Mano de Obra), que ya se usa para "Función específica" y es un
// campo visible de la tabla, no una anotación aparte. Se guarda igual que el resto de la fila
// (JSON.parse(JSON.stringify(...)) en guardarCosteoProducto()), sin tocar el cálculo del costeo.
function _editarNotaFila(arr, i, renderFn) {
  const row = arr[i];
  if (!row) return;
  const nueva = prompt('Nota de contexto para esta fila (opcional) — qué explica la cantidad o el dato ingresado:', row.notaContexto || '');
  if (nueva === null) return;
  row.notaContexto = nueva.trim();
  renderFn();
}
function _botonNotaFila(row, arrNombre, i, renderFnNombre) {
  const tiene = !!(row.notaContexto && row.notaContexto.trim());
  const titulo = tiene ? row.notaContexto : 'Agregar nota de contexto';
  return `<button class="btn btn-secundario btn-xs" style="${tiene ? 'background:#FFF3CD;border-color:#FFE69C' : ''}" title="${_escAttr(titulo)}" onclick="_editarNotaFila(${arrNombre},${i},${renderFnNombre})">📝</button>`;
}
function renderMateriaPrimaExtraCosteo() {
  const tbody = document.getElementById('costeo-mp-extra-body');
  if (!tbody) return;
  if (!_materiaPrimaExtraCosteoActual.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:10px;color:var(--gris-medio);font-size:12px">Sin materias primas adicionales</td></tr>`;
    return;
  }
  const _generaIva = _productoGeneraIvaCosteoActual();
  tbody.innerHTML = _materiaPrimaExtraCosteoActual.map((row, i) => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    const precio = ins ? `${_fmtRef(_precioInsumoPorNombre(row.nombre, _generaIva))}/${_labelUnidadInsumo(ins.unidad)}` : '—';
    return `<tr>
      <td><select onchange="_materiaPrimaExtraCosteoActual[${i}].nombre=this.value;renderMateriaPrimaExtraCosteo();_actualizarResumenCosteo()">${_opcionesMateriaPrimaExtraCosteo(row.nombre)}</select></td>
      <td style="color:var(--gris-medio);white-space:nowrap">${precio}</td>
      <td><input type="number" value="${row.cantidad}" min="0" step="0.001" oninput="_materiaPrimaExtraCosteoActual[${i}].cantidad=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>
      <td>${_botonNotaFila(row, '_materiaPrimaExtraCosteoActual', i, 'renderMateriaPrimaExtraCosteo')}</td>
      <td><button class="btn btn-rojo btn-xs" onclick="eliminarMateriaPrimaExtraCosteo(${i})">✕</button></td>
    </tr>`;
  }).join('');
}
function agregarMateriaPrimaExtraCosteo() { _materiaPrimaExtraCosteoActual.push({ nombre: '', cantidad: 0 }); renderMateriaPrimaExtraCosteo(); }
function eliminarMateriaPrimaExtraCosteo(i) {
  if (!confirm('¿Quitar esta materia prima?')) return;
  _materiaPrimaExtraCosteoActual.splice(i, 1);
  renderMateriaPrimaExtraCosteo();
  _actualizarResumenCosteo();
}

// ── Despiece de Acero Figurado (solo Reforzado, 2026-10-09) ──
// A pedido del usuario: "pongamos un (+) Incluir despiece... donde podamos de acuerdo a la
// cantidad, diametro y peso por metro... calcular el peso total del figurado, que deberá ser el
// resultante de esta tabla y no un valor digitado". Cada fila es una barra/grupo de barras
// reales de la pieza (código/nombre y ubicación son solo de referencia, no participan en el
// cálculo); el peso sale de Cantidad × Longitud × peso/metro de su diámetro, usando la MISMA
// tabla estándar de pesos (VARILLAS_ACERO, N°2 a N°8) que ya usa Costos de Referencia para
// calcular las varillas de acero — el diámetro se elige de un desplegable con esos mismos
// valores, nunca se escribe a mano, para no repetir el mismo tipo de bug recién corregido en
// Acero Figurado/Alambre Dulce (nombre que no coincide letra por letra con lo registrado).
let _despieceAceroActual = [];

// Longitud total de la fila (Longitud × Cantidad, en metros) — columna propia entre Cantidad y
// Peso unitario (2026-10-13, a pedido del usuario), útil para pedir el material por longitud
// antes de pasar a peso.
function _longitudTotalBarraDespieceAcero(row) {
  return (Number(row.longitud) || 0) * (Number(row.cantidad) || 0);
}
// Peso unitario (UNA barra, sin multiplicar por cantidad) y peso total de la fila (unitario ×
// cantidad) — columnas separadas en el modal (2026-10-09, a pedido del usuario), para poder ver
// a simple vista cuánto pesa cada barra individual antes de multiplicarla por cuántas hay.
function _pesoUnitarioBarraDespieceAcero(row) {
  const v = VARILLAS_ACERO.find(x => x.designacion === row.diametro);
  return (v ? v.pesoKgM : 0) * (Number(row.longitud) || 0);
}
function _pesoBarraDespieceAcero(row) {
  return _pesoUnitarioBarraDespieceAcero(row) * (Number(row.cantidad) || 0);
}
function _pesoTotalDespieceAcero(despiece) {
  return (despiece || []).reduce((sum, row) => sum + _pesoBarraDespieceAcero(row), 0);
}

// Resumen por diámetro (2026-12-10, a pedido del usuario: "ampliemos este resumen, mostrando
// los metros totales por cada tipo de varilla, los kilos totales por cada tipo de varilla") —
// agrupa las filas del despiece por `diametro` y suma longitud total/peso total de cada grupo.
// Orden fijo N°2 a N°8 (el de VARILLAS_ACERO), no el orden en que se fueron agregando las filas,
// para que el resumen salga siempre igual sin importar en qué orden se digitaron las barras.
function _resumenPorDiametroDespieceAcero(despiece) {
  const porDiametro = new Map();
  (despiece || []).forEach(row => {
    if (!row.diametro) return;
    const acc = porDiametro.get(row.diametro) || { longitud: 0, peso: 0 };
    acc.longitud += _longitudTotalBarraDespieceAcero(row);
    acc.peso += _pesoBarraDespieceAcero(row);
    porDiametro.set(row.diametro, acc);
  });
  return VARILLAS_ACERO
    .filter(v => porDiametro.has(v.designacion))
    .map(v => ({ diametro: v.designacion, pulgadas: v.pulgadas, ...porDiametro.get(v.designacion) }));
}
function _htmlResumenPorDiametroDespieceAcero(despiece) {
  const filas = _resumenPorDiametroDespieceAcero(despiece);
  if (!filas.length) return '';
  const fmt = (v) => v.toLocaleString('es-CO', { maximumFractionDigits: 2 });
  return `
    <div style="margin-top:10px">
      <div style="font-size:12px;font-weight:700;color:var(--gris-medio);margin-bottom:4px">Resumen por diámetro</div>
      <table class="tabla-items" style="width:100%">
        <thead><tr><th>Diámetro</th><th style="text-align:right">Longitud total (m)</th><th style="text-align:right">Peso total (kg)</th></tr></thead>
        <tbody>
          ${filas.map(f => `<tr><td>${f.diametro} (${f.pulgadas})</td><td style="text-align:right">${fmt(f.longitud)}</td><td style="text-align:right;font-weight:600">${fmt(f.peso)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

// Mientras haya filas de despiece, el campo "Acero Figurado (kg/unidad)" deja de ser editable a
// mano y muestra el total calculado — se llama al abrir/editar un costeo y cada vez que cambia
// algo en el despiece, para que el campo nunca se desincronice de la tabla que lo origina.
function _sincronizarCampoAceroDespiece() {
  const input = document.getElementById('m-costeo-acero-kg');
  const btn = document.getElementById('btn-despiece-acero');
  if (!input || !btn) return;
  const tiene = _despieceAceroActual.length > 0;
  if (tiene) {
    const total = _pesoTotalDespieceAcero(_despieceAceroActual);
    input.value = Math.round(total * 100) / 100;
    input.readOnly = true;
    input.title = 'Calculado a partir del despiece — usa el botón para editarlo';
    input.style.background = 'var(--gris-claro)';
    btn.textContent = `✏️ Editar despiece (${_despieceAceroActual.length})`;
  } else {
    input.readOnly = false;
    input.title = '';
    input.style.background = '';
    btn.textContent = '➕ Incluir despiece';
  }
}

function abrirModalDespieceAcero() {
  renderDespieceAcero();
  document.getElementById('modal-despiece-acero').classList.add('abierto');
}
function _opcionesDiametroDespieceAcero(seleccionado) {
  return '<option value="">— Diámetro —</option>' + VARILLAS_ACERO.map(v => `<option value="${_escAttr(v.designacion)}" ${v.designacion === seleccionado ? 'selected' : ''}>${v.designacion} (${v.pulgadas})</option>`).join('');
}
function renderDespieceAcero() {
  const tbody = document.getElementById('despiece-acero-body');
  if (!tbody) return;
  if (!_despieceAceroActual.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:10px;color:var(--gris-medio);font-size:12px">Agrega las barras de la pieza</td></tr>`;
  } else {
    tbody.innerHTML = _despieceAceroActual.map((row, i) => `<tr>
      <td><input type="text" value="${_escAttr(row.codigo || '')}" placeholder="Ej: N1" oninput="_despieceAceroActual[${i}].codigo=this.value"></td>
      <td><input type="text" value="${_escAttr(row.ubicacion || '')}" placeholder="Ej: Parrilla superior" oninput="_despieceAceroActual[${i}].ubicacion=this.value"></td>
      <td><select onchange="_despieceAceroActual[${i}].diametro=this.value;_actualizarFilaDespieceAcero(${i})">${_opcionesDiametroDespieceAcero(row.diametro)}</select></td>
      <td><input type="number" min="0" step="0.01" value="${row.longitud || ''}" oninput="_despieceAceroActual[${i}].longitud=parseFloat(this.value)||0;_actualizarFilaDespieceAcero(${i})"></td>
      <td><input type="number" min="0" step="1" value="${row.cantidad || ''}" oninput="_despieceAceroActual[${i}].cantidad=parseFloat(this.value)||0;_actualizarFilaDespieceAcero(${i})"></td>
      <td style="text-align:right;color:var(--gris-medio)" id="despiece-long-total-${i}">${_longitudTotalBarraDespieceAcero(row).toLocaleString('es-CO', { maximumFractionDigits: 2 })}</td>
      <td style="text-align:right;color:var(--gris-medio)" id="despiece-peso-unit-${i}">${_pesoUnitarioBarraDespieceAcero(row).toLocaleString('es-CO', { maximumFractionDigits: 2 })}</td>
      <td style="text-align:right;font-weight:600" id="despiece-peso-total-${i}">${_pesoBarraDespieceAcero(row).toLocaleString('es-CO', { maximumFractionDigits: 2 })}</td>
      <td><button class="btn btn-rojo btn-xs" onclick="eliminarFilaDespieceAcero(${i})">✕</button></td>
    </tr>`).join('');
  }
  document.getElementById('despiece-acero-total').textContent = _pesoTotalDespieceAcero(_despieceAceroActual).toLocaleString('es-CO', { maximumFractionDigits: 2 }) + ' kg';
  document.getElementById('despiece-acero-resumen-diametro').innerHTML = _htmlResumenPorDiametroDespieceAcero(_despieceAceroActual);
}
// Recalcula solo el peso de UNA fila (y el total) sin reconstruir la tabla completa — a
// diferencia de llamar renderDespieceAcero() en cada tecla, que destruye y recrea el <input>
// que se está escribiendo (el elemento pierde el foco a mitad de escritura, y la tecla
// siguiente, por ejemplo el punto decimal, ya no le llega a nada). Bug real reportado por el
// usuario (2026-10-11): "cuando intento meter la longitud en metros y voy a darle un decimal,
// inmediatamente me salta de campo y no me deja poner el punto o coma". Mismo criterio que ya
// usan las demás tablas de filas del Costeo (Máquinas, Insumos...): un campo de texto/número
// nunca debe disparar un re-render completo de su propia fila en el evento `oninput`.
function _actualizarFilaDespieceAcero(i) {
  const row = _despieceAceroActual[i];
  if (!row) return;
  const celdaLongTotal = document.getElementById(`despiece-long-total-${i}`);
  const celdaUnit = document.getElementById(`despiece-peso-unit-${i}`);
  const celdaTotal = document.getElementById(`despiece-peso-total-${i}`);
  if (celdaLongTotal) celdaLongTotal.textContent = _longitudTotalBarraDespieceAcero(row).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  if (celdaUnit) celdaUnit.textContent = _pesoUnitarioBarraDespieceAcero(row).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  if (celdaTotal) celdaTotal.textContent = _pesoBarraDespieceAcero(row).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  document.getElementById('despiece-acero-total').textContent = _pesoTotalDespieceAcero(_despieceAceroActual).toLocaleString('es-CO', { maximumFractionDigits: 2 }) + ' kg';
  document.getElementById('despiece-acero-resumen-diametro').innerHTML = _htmlResumenPorDiametroDespieceAcero(_despieceAceroActual);
}
function agregarFilaDespieceAcero() { _despieceAceroActual.push({ codigo: '', ubicacion: '', diametro: '', longitud: 0, cantidad: 0 }); renderDespieceAcero(); }
function eliminarFilaDespieceAcero(i) {
  if (!confirm('¿Eliminar esta fila del despiece?')) return;
  _despieceAceroActual.splice(i, 1);
  renderDespieceAcero();
}
function guardarDespieceAcero() {
  // Ya NO se descartan las filas sin Diámetro/Cantidad todavía (2026-10-13, a pedido del
  // usuario: "permitamos que al momento de yo agregar una nueva fila, ya quede guardada dentro
  // de los cambios sin tener que digitar toda la fila, pues en ocasiones las hago de manera
  // vertical" — llena una columna completa para todas las barras antes de pasar a la siguiente,
  // no fila por fila). Antes, cerrar el despiece a medio llenar borraba silenciosamente lo que
  // ya se había escrito en esas filas. Una fila sin diámetro o sin cantidad simplemente no aporta
  // peso todavía (_pesoBarraDespieceAcero ya lo maneja solo, sin romper nada) — se sigue viendo
  // y se puede completar después. Solo se descartan las filas TOTALMENTE vacías (ningún campo
  // tiene nada), para no dejar basura de un "+ Agregar barra" de más que nunca se llegó a usar.
  _despieceAceroActual = _despieceAceroActual.filter(row =>
    (row.codigo || '').trim() || (row.ubicacion || '').trim() || row.diametro || (row.longitud || 0) > 0 || (row.cantidad || 0) > 0
  );
  _sincronizarCampoAceroDespiece();
  _actualizarResumenCosteo();
  cerrarModal('modal-despiece-acero');
}
function quitarDespieceAcero() {
  if (_despieceAceroActual.length && !confirm('¿Quitar el despiece? El peso de Acero Figurado vuelve a ser un valor digitado a mano.')) return;
  _despieceAceroActual = [];
  _sincronizarCampoAceroDespiece();
  _actualizarResumenCosteo();
  cerrarModal('modal-despiece-acero');
}

// "Bancos/día" (cuántos bancos completa por día una cuadrilla/máquina) es un rendimiento
// difícil de estimar directo — es mucho más natural pensarlo al revés: "¿cuántos DÍAS le toma
// completar UN banco?" (a pedido del usuario, 2026-08-25: confundir las dos cosas ya causó
// valores invertidos en costeos reales — una cuadrilla que en realidad hace 5 bancos/día quedó
// registrada como 0,2 bancos/día, en vez de a 0,2 días/banco). Por eso los campos "Días/banco"
// de Máquinas, Mano de Obra y Rendimiento de línea capturan y muestran el recíproco — el dato
// que de verdad se guarda y con el que calcula todo el costeo sigue siendo `bancosDiaFila`/
// `bancosDiaLinea` (bancos/día), sin cambiar la fórmula ni los datos ya guardados.
function _diasBancoTexto(bancosDia) {
  return (bancosDia > 0) ? String(Math.round((1 / bancosDia) * 10000) / 10000) : '';
}
function _bancosDiaDesdeDias(valorDias) {
  const v = parseFloat(valorDias);
  return (v > 0) ? 1 / v : 0;
}

// "Minutos/unidad" por fila de Mano de Obra — alternativa a "Unidades/día" para Vibrocompactado
// y Reforzado (2026-09-20, a pedido del usuario: "hay actividades puntuales de cuadrillas donde
// intervienen un tiempo parcial del día para una unidad, como... la cuadrilla de preparación de
// concreto, donde se demoran media hora para la preparación de concreto de una unidad producida"
// — pensar en "Unidades/día" para una tarea de minutos exige convertir mentalmente cuántas
// unidades cabrían en un día completo, un paso innecesario e intuitivo al revés). Se digita en
// minutos (más natural que horas para una tarea corta) y se convierte a "unidades/día
// equivalentes" con las MISMAS horas laboradas por día que ya usa costeo-mano-obra.js para sacar
// el valor/hora de una cuadrilla (`PARAMETROS_MO.horasSemanales ÷ 5`, ver _totalCuadrilla()) —
// mismo criterio, no una suposición nueva. Si se diligencia, manda sobre "Unidades/día" de la
// misma fila (más específico); si no, esa fila sigue funcionando exactamente igual que antes.
function _unidadesDiaDesdeMinutos(minutosPorUnidad) {
  if (!(minutosPorUnidad > 0)) return 0;
  const horasPorDiaLaborado = (PARAMETROS_MO.horasSemanales || 42) / 5;
  return (horasPorDiaLaborado * 60) / minutosPorUnidad;
}

// Mismo alivio que _unidadesDiaDesdeMinutos(), pero para Pretensado — que en vez de "Unidades/día"
// reparte por "Días/banco" (2026-09-20, a pedido del usuario: "revisa cómo lo estamos haciendo con
// pretensados para que quede algo coherente en todas las estructuras"). Un banco es el equivalente
// pretensado de "una unidad de esfuerzo" — la tarea corta de este tipo (ej. preparación de
// concreto para UN banco) se piensa igual de natural en minutos/banco, no en bancos/día. Si se
// diligencia, manda sobre "Días/banco" de la misma fila.
function _bancosDiaDesdeMinutos(minutosPorBanco) {
  if (!(minutosPorBanco > 0)) return 0;
  const horasPorDiaLaborado = (PARAMETROS_MO.horasSemanales || 42) / 5;
  return (horasPorDiaLaborado * 60) / minutosPorBanco;
}

// Combustible ACPM automático para Montacargas/Minicargador — 1 galón/hora por equipo (2026-09-20,
// a pedido del usuario: "para los equipos de montacargas y minicargador, agrega siempre por
// defecto la asignación de 1 galón de acpm por hora, por equipo"). Se asume que el equipo está
// ocupado la jornada laboral estándar completa (misma `horasPorDiaLaborado` que ya usan
// `_unidadesDiaDesdeMinutos()`/`_bancosDiaDesdeMinutos()`) — es el mismo supuesto detrás de
// cualquier fila "por día", solo que a distinto ritmo; por eso el galonaje diario NO cambia según
// "Unidades/día"/"Días/banco" de la fila, solo el reparto entre unidades sí (se divide igual que
// el propio `costoUnidad` de la máquina, ver los 3 bloques de Maquinaria que la llaman).
// `acpmManual` corta la asignación por completo cuando el propio costeo YA trae "Combustible
// ACPM" cargado a mano en Insumos (la costumbre en Vibrocompactado, y también posible en
// Reforzado/Pretensado) — para no duplicar el consumo, a pedido explícito del usuario ("revisa
// que no se duplique el consumo de acpm con esta nueva condición").
function _costoAcpmDiaMaquinaAutomatico(maq, productoGeneraIva, acpmManual) {
  if (acpmManual || !maq || maq.unidadUso !== 'dia' || !/montacargas|minicargador/i.test(maq.nombre || '')) return 0;
  const horasPorDiaLaborado = (PARAMETROS_MO.horasSemanales || 42) / 5;
  const precioGalon = _precioInsumoPorNombre('Combustible ACPM', productoGeneraIva);
  return horasPorDiaLaborado * precioGalon;
}
function _tieneAcpmManualCosteo(c) {
  return (c.insumos || []).some(row => /acpm/i.test(row.nombre || ''));
}

// "Amortizar en (uds)" por fila — para moldes compartidos entre varios productos, ej. "Molde
// Tipo 2" usado tanto en tubos como en cajas (2026-09-20, a pedido del usuario: "lo que tenía en
// mi anterior estructura era unos moldes tipo... arrastraba el valor del molde, y en cada costeo
// determinaba las unidades a amortizarlo... eso me facilitaba no tener que cargar un molde para
// cada producto"). La vida útil en usos de Maquinaria y Equipos (`usosTotal`) queda como el dato
// de catálogo, compartido por todos los costeos que usan ese molde — pero cada costeo puede pedir
// una base de amortización propia (ej. "este molde en particular lo amortizo en 5.000 piezas para
// este producto") sin tocar el catálogo ni afectar a los demás productos que comparten el mismo
// molde. Se reutiliza `calcularCostoMaquina()` tal cual (mismo valor de compra, % de rescate y %
// de mantenimiento del molde) solo sustituyendo su capacidad total de vida útil por la de esta
// fila — así la fórmula de depreciación/mantenimiento nunca se duplica ni se desincroniza de la
// de Maquinaria y Equipos.
// Se identifica un molde por el NOMBRE de la máquina — debe EMPEZAR con "Molde Tipo" (la
// convención real de nombres del usuario: "Molde Tipo 1", "Molde Tipo 2"...), no por su unidad de
// uso — mismo criterio que ya se usa para acotar el desplegable de Acero de Pretensionamiento
// (`_opcionesAceroPretensadoCosteo()`, `/pretensionamiento/i`); corregido 2026-09-20 después de
// que la primera versión (basada en `unidadUso === 'ciclo'`) mostrara la columna en toda fila sin
// distinguir si esa máquina era o no un molde real — y acotado aún más, a pedido explícito del
// usuario ("incluso... solo los que digan 'Molde tipo...'"), para no atrapar por accidente algo
// como "Repuesto para Molde Tipo 2" u otro nombre que solo mencione la palabra "molde" de paso.
function _esMaquinaMolde(maq) {
  return !!maq && /^molde\s+tipo/i.test((maq.nombre || '').trim());
}
function _costoUnidadMaquinaPorUsosFila(maq, usosFila) {
  if (!(usosFila > 0)) return null;
  return calcularCostoMaquina({ ...maq, baseVidaUtil: 'usos', usosTotal: usosFila }).costoUnidad;
}

// Mantiene sincronizada la fila de Mano de Obra "Operario de maquinaria" que crea el botón "👷
// Asignar operario" (ver _asignarOperarioMaquina() más abajo) — 2026-09-21, a pedido del usuario:
// "al ingresar el valor de min/unidad, no se actualiza automáticamente al valor de la mano de
// obra del operario asociado". Antes el botón solo copiaba el ritmo de la máquina UNA VEZ, al
// momento de crear la fila — si después se corregía "Unidades/día"/"Min/unidad"/"Días/banco" en
// la máquina, el operario ya creado se quedaba con el valor viejo. Se identifica la fila
// vinculada por su `nota` ("Operario de <nombre de la máquina>", el mismo texto exacto que pone
// _asignarOperarioMaquina() al crearla) — si el usuario nunca usó el botón para esa máquina, no
// hay ninguna fila que coincida y no pasa nada. Es de una sola vía (máquina → operario): el
// ritmo real es el de la máquina, el operario la sigue, no al revés.
function _sincronizarOperarioMaquina(nombreMaquina, campo, valor) {
  if (!nombreMaquina) return;
  const nota = `Operario de ${nombreMaquina}`;
  let cambio = false;
  _manoObraCosteoActual.forEach(row => {
    if (row.nota === nota) { row[campo] = valor; cambio = true; }
  });
  if (cambio) renderManoObraCosteo();
}

// ── Máquinas involucradas (filas dinámicas) ──
let _maquinasCosteoActual = [];
function renderMaquinasCosteo() {
  const tbody = document.getElementById('costeo-maquinas-body');
  if (!tbody) return;
  const esPretensado = document.getElementById('m-costeo-tipo')?.value === 'pretensado';
  const esReforzado = document.getElementById('m-costeo-tipo')?.value === 'reforzado';
  const esElementoSimple = document.getElementById('m-costeo-tipo')?.value === 'elemento_simple';
  if (!_maquinasCosteoActual.length) {
    tbody.innerHTML = `<tr><td colspan="${(esPretensado || esReforzado || esElementoSimple) ? 8 : 6}" style="text-align:center;padding:10px;color:var(--gris-medio);font-size:12px">Agrega las máquinas de la línea de producción</td></tr>`;
    return;
  }
  tbody.innerHTML = _maquinasCosteoActual.map((row, i) => {
    const m = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
    const info = m ? `${_fmtMaq(calcularCostoMaquina(m).costoUnidad)}/${_labelUnidadUso(m.unidadUso)}` : '—';
    // "Amortizar en (uds)" — solo se ofrece cuando el NOMBRE de la máquina de esta fila contiene
    // "molde" (ver _esMaquinaMolde()); para el resto de filas la celda queda en blanco, no un
    // input inerte. Se muestra en cualquier tipo de estructura porque un mismo molde compartido
    // puede usarse en Vibrocompactado, Reforzado o Pretensado. Vacío = usa la vida útil en usos
    // ya configurada para ese molde en Maquinaria y Equipos, sin cambios.
    const celdaAmortizarUsos = _esMaquinaMolde(m)
      ? `<td><input type="number" min="0" step="1" value="${row.usosAmortizarFila || ''}" placeholder="de catálogo" title="Si se llena, reemplaza SOLO para este costeo la vida útil en usos configurada en Maquinaria y Equipos — útil para un molde compartido entre varios productos, cada uno con su propia base de amortización. Vacío = usa la vida útil del catálogo." style="width:95px" oninput="_maquinasCosteoActual[${i}].usosAmortizarFila=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>`
      : `<td style="text-align:center;color:var(--gris-medio)">—</td>`;
    // "Días/banco" y "N° de hilos" solo aplican a Pretensado. "N° de hilos" reemplaza al
    // checkbox "× hilo" que había antes (2026-08-25, a pedido del usuario: "no le veo mucho
    // sentido" — el checkbox usaba SIEMPRE los hilos totales del banco, sin poder distinguir
    // que el elemento real (la pieza que se está fabricando, ej. "Vigueta H11 2H") puede tener
    // menos hilos que el banco completo). Con valor, la máquina se usa una vez POR CADA hilo DE
    // ESE ELEMENTO (no del banco) — caso real: Prensa de Tensionamiento. Vacío = se reparte
    // igual que las demás máquinas de su unidad de uso (una vez por banco, por m³, etc.).
    const celdasPretensado = esPretensado ? `
      <td><input type="number" min="0" step="0.01" value="${_diasBancoTexto(row.bancosDiaFila)}" placeholder="de línea" title="Días que le toma a esta máquina completar un banco" style="width:90px" oninput="_maquinasCosteoActual[${i}].bancosDiaFila=_bancosDiaDesdeDias(this.value);_sincronizarOperarioMaquina('${_escNombreOnclick(row.nombre)}','bancosDiaFila',_maquinasCosteoActual[${i}].bancosDiaFila);_actualizarResumenCosteo()"></td>
      <td><input type="number" min="0" step="1" value="${row.numeroHilos || ''}" placeholder="—" title="N° de hilos de ESTE elemento (no del banco completo) — con valor, se usa una vez por cada hilo" style="width:70px" oninput="_maquinasCosteoActual[${i}].numeroHilos=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>` : '';
    // "Unidades/día" y "Min/unidad" — Reforzado y Elemento Simple (2026-09-20, a pedido del
    // usuario: "la maquinaria está asumiendo como si se usara todo el día para la producción...
    // podamos asignar de acuerdo al uso real que se le da"; Elemento Simple comparte el mismo
    // motor de Máquinas que Reforzado). Solo tienen efecto en máquinas con unidad de uso "día"
    // (grúa, montacargas...) — en las demás (m³, ciclo) no cambia nada aunque se llenen. Mismo
    // patrón que ya tiene Mano de Obra en este tipo: si se llena "Min/unidad", manda sobre
    // "Unidades/día" de esa misma fila.
    const celdasReforzado = (esReforzado || esElementoSimple) ? `
      <td><input type="number" min="0" step="0.01" value="${row.unidadesDiaFila || ''}" placeholder="de línea" title="Unidades que esta máquina completa en un día (solo aplica a máquinas que se reparten 'por día'). Si además llenas 'Min/unidad', ese dato manda sobre este." style="width:90px" oninput="_maquinasCosteoActual[${i}].unidadesDiaFila=parseFloat(this.value)||0;_sincronizarOperarioMaquina('${_escNombreOnclick(row.nombre)}','unidadesDiaFila',_maquinasCosteoActual[${i}].unidadesDiaFila);_actualizarResumenCosteo()"></td>
      <td><input type="number" min="0" step="1" value="${row.minutosUnidadFila || ''}" placeholder="—" title="Minutos que le toma a esta máquina intervenir en UNA unidad — para usos puntuales cortos (solo aplica a máquinas 'por día'). Si se llena, reemplaza 'Unidades/día' de esta fila." style="width:75px" oninput="_maquinasCosteoActual[${i}].minutosUnidadFila=parseFloat(this.value)||0;_sincronizarOperarioMaquina('${_escNombreOnclick(row.nombre)}','minutosUnidadFila',_maquinasCosteoActual[${i}].minutosUnidadFila);_actualizarResumenCosteo()"></td>` : '';
    return `<tr>
      <td><select onchange="_maquinasCosteoActual[${i}].nombre=this.value;renderMaquinasCosteo();_actualizarResumenCosteo()">${_opcionesMaquinariaCosteo(row.nombre)}</select></td>
      <td style="color:var(--gris-medio)">${info}</td>
      ${celdaAmortizarUsos}
      ${celdasPretensado}
      ${celdasReforzado}
      <td><button class="btn btn-secundario btn-xs" title="Asignar operario en Mano de Obra" onclick="_asignarOperarioMaquina(${i})">👷</button></td>
      <td>${_botonNotaFila(row, '_maquinasCosteoActual', i, 'renderMaquinasCosteo')}</td>
      <td><button class="btn btn-rojo btn-xs" onclick="eliminarMaquinaCosteo(${i})">✕</button></td>
    </tr>`;
  }).join('');
}
// Botón "👷" por fila de máquina — agrega de una vez, en Mano de Obra, la cuadrilla
// "Operario de maquinaria" (a pedido del usuario: cada máquina real la opera alguien, y hoy
// tocaba acordarse de agregarla a mano en la sección de abajo). Pretensado y Reforzado (2026-09-20)
// tienen una cantidad "por fila" que copiar — mismas columnas en Máquinas y Mano de Obra (ver
// docs/modulos/costeo.md, "su ritmo real coincide con el de su operario") — y solo tiene sentido
// copiarla cuando la unidad de uso de la máquina es 'dia' (rendimiento propio por fila); las
// demás unidades ('m3'/'banco'/'ciclo'/'m2') no tienen ritmo por fila, así que el campo queda
// en blanco para asignarlo a mano. Vibrocompactado no tiene columna de cantidad por fila en
// ninguna de las dos secciones, así que ahí el botón solo agrega el rol.
function _asignarOperarioMaquina(i) {
  const row = _maquinasCosteoActual[i];
  if (!row) return;
  const tipo = document.getElementById('m-costeo-tipo')?.value;
  const esPretensado = tipo === 'pretensado';
  const esReforzado = tipo === 'reforzado';
  const esElementoSimple = tipo === 'elemento_simple';
  const maq = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
  const nuevaFila = { nombre: 'Operario de maquinaria', nota: row.nombre ? `Operario de ${row.nombre}` : '' };
  if (esPretensado && maq && maq.unidadUso === 'dia') nuevaFila.bancosDiaFila = row.bancosDiaFila;
  if ((esReforzado || esElementoSimple) && maq && maq.unidadUso === 'dia') {
    nuevaFila.unidadesDiaFila = row.unidadesDiaFila;
    nuevaFila.minutosUnidadFila = row.minutosUnidadFila;
  }
  _manoObraCosteoActual.push(nuevaFila);
  renderManoObraCosteo();
  _actualizarResumenCosteo();
}
function _opcionesMaquinariaCosteo(seleccionado) {
  if (!MAQUINARIA_EQUIPOS.length) return '<option value="">Sin máquinas registradas</option>';
  return '<option value="">— Selecciona —</option>' + MAQUINARIA_EQUIPOS.map(m => `<option value="${_escAttr(m.nombre)}" ${m.nombre === seleccionado ? 'selected' : ''}>${m.nombre}</option>`).join('');
}
function agregarMaquinaCosteo() { _maquinasCosteoActual.push({ nombre: '' }); renderMaquinasCosteo(); }
function eliminarMaquinaCosteo(i) {
  if (!confirm('¿Quitar esta máquina del costeo?')) return;
  _maquinasCosteoActual.splice(i, 1);
  renderMaquinasCosteo();
  _actualizarResumenCosteo();
}

// ── Mano de obra involucrada (filas dinámicas) ──
let _manoObraCosteoActual = [];
function renderManoObraCosteo() {
  const tbody = document.getElementById('costeo-mano-obra-body');
  if (!tbody) return;
  const esPretensado = document.getElementById('m-costeo-tipo')?.value === 'pretensado';
  if (!_manoObraCosteoActual.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:10px;color:var(--gris-medio);font-size:12px">Agrega las cuadrillas de la línea de producción</td></tr>`;
    return;
  }
  tbody.innerHTML = _manoObraCosteoActual.map((row, i) => {
    const cu = CUADRILLAS_PRODUCTIVAS.find(x => x.nombre === row.nombre);
    const info = cu ? `${_fmt(_totalCuadrilla(cu).diario)}/día` : '—';
    // "Días/banco" solo aplica a Pretensado — cada cuadrilla real (Bobcat, Montacargas, Puente
    // Grúa, oficial+ayudantes) tiene su propio ritmo de producción; vacío = usa el de la línea.
    const celdaPretensado = esPretensado
      ? `<td><input type="number" min="0" step="0.01" value="${_diasBancoTexto(row.bancosDiaFila)}" placeholder="de línea" title="Días que le toma a esta cuadrilla completar un banco. Si además llenas 'Min/banco', ese dato manda sobre este." style="width:90px" oninput="_manoObraCosteoActual[${i}].bancosDiaFila=_bancosDiaDesdeDias(this.value);_actualizarResumenCosteo()"></td>` : '';
    // "Minutos/banco" por fila — Pretensado (2026-09-20, a pedido del usuario: "revisa cómo lo
    // estamos haciendo con pretensados para que quede algo coherente en todas las estructuras")
    // — mismo alivio que "Minutos/unidad" en Vibrocompactado/Reforzado, para una tarea puntual
    // corta (ej. preparación de concreto para UN banco). Si se llena, tiene prioridad sobre
    // "Días/banco" de la misma fila — ver _bancosDiaDesdeMinutos().
    const celdaMinutosBanco = esPretensado
      ? `<td><input type="number" min="0" step="1" value="${row.minutosBancoFila || ''}" placeholder="—" title="Minutos que le toma a esta cuadrilla en una tarea puntual por CADA banco (ej. preparación de concreto). Si se llena, reemplaza 'Días/banco' de esta fila." style="width:75px" oninput="_manoObraCosteoActual[${i}].minutosBancoFila=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>` : '';
    // "Unidades/día" por fila — Vibrocompactado/Reforzado (2026-08-25, a pedido del usuario):
    // antes toda la mano de obra de la línea repartía siempre contra el mismo Unidades/día de
    // línea (Sección 3); mano de obra adicional para un proceso complementario (con su propio
    // ritmo real, distinto al de la línea) no tenía forma de anularlo. Vacío = hereda el de la
    // línea, mismo criterio que "de línea" en Pretensado/Maquinaria.
    const celdaUnidadesDia = !esPretensado
      ? `<td><input type="number" min="0" step="0.01" value="${row.unidadesDiaFila || ''}" placeholder="de línea" title="Unidades que esta cuadrilla completa en un día. Si además llenas 'Min/unidad', ese dato manda sobre este." style="width:90px" oninput="_manoObraCosteoActual[${i}].unidadesDiaFila=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>` : '';
    // "Minutos/unidad" por fila (2026-09-20, a pedido del usuario) — alternativa a "Unidades/día"
    // para actividades puntuales rápidas donde la cuadrilla solo interviene una fracción del día
    // por unidad (ej. preparación de concreto, media hora = 30). Si se llena, tiene prioridad
    // sobre "Unidades/día" de la misma fila — ver _unidadesDiaDesdeMinutos().
    const celdaMinutosUnidad = !esPretensado
      ? `<td><input type="number" min="0" step="1" value="${row.minutosUnidadFila || ''}" placeholder="—" title="Minutos que le toma a esta cuadrilla producir UNA unidad — para tareas puntuales cortas (ej. preparación de concreto, media hora = 30). Si se llena, reemplaza 'Unidades/día' de esta fila." style="width:75px" oninput="_manoObraCosteoActual[${i}].minutosUnidadFila=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>` : '';
    return `<tr>
      <td><select onchange="_manoObraCosteoActual[${i}].nombre=this.value;_actualizarResumenCosteo()">${_opcionesCuadrillaCosteo(row.nombre)}</select></td>
      <td style="color:var(--gris-medio)">${info}</td>
      <td><input type="text" value="${_escAttr(row.nota || '')}" placeholder="ej: armado de molde, vaciado..." style="width:100%" oninput="_manoObraCosteoActual[${i}].nota=this.value;_actualizarResumenCosteo()"></td>
      ${celdaPretensado}
      ${celdaMinutosBanco}
      ${celdaUnidadesDia}
      ${celdaMinutosUnidad}
      <td>${_botonNotaFila(row, '_manoObraCosteoActual', i, 'renderManoObraCosteo')}</td>
      <td><button class="btn btn-rojo btn-xs" onclick="eliminarManoObraCosteo(${i})">✕</button></td>
    </tr>`;
  }).join('');
}
function _opcionesCuadrillaCosteo(seleccionado) {
  if (!CUADRILLAS_PRODUCTIVAS.length) return '<option value="">Sin cuadrillas registradas</option>';
  return '<option value="">— Selecciona —</option>' + CUADRILLAS_PRODUCTIVAS.map(c => `<option value="${_escAttr(c.nombre)}" ${c.nombre === seleccionado ? 'selected' : ''}>${c.nombre}</option>`).join('');
}
function agregarManoObraCosteo() { _manoObraCosteoActual.push({ nombre: '' }); renderManoObraCosteo(); }
function eliminarManoObraCosteo(i) {
  if (!confirm('¿Quitar esta mano de obra del costeo?')) return;
  _manoObraCosteoActual.splice(i, 1);
  renderManoObraCosteo();
  _actualizarResumenCosteo();
}

// ── Insumos y consumos (empaque + energía/agua/combustible en una sola tabla) ──
// Cada fila se reparte de una de dos formas: "Por estiba" (÷ Unidades/estiba — para empaque:
// estiba, zuncho, grapa...) o "Por día" (÷ Unidades/día — para consumos: kVA, m³ agua,
// galones ACPM...). El resumen final igual separa Empaque de Consumos usando este campo.
let _insumosCosteoActual = [];
function renderInsumosCosteo() {
  const tbody = document.getElementById('costeo-insumos-body');
  if (!tbody) return;
  if (!_insumosCosteoActual.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:10px;color:var(--gris-medio);font-size:12px">Agrega insumos de empaque (estiba, zuncho...) o consumos (energía, agua, ACPM...)</td></tr>`;
    return;
  }
  // "Por estiba" reparte ÷ Unidades/estiba (sección 3, Rendimiento) — ese campo solo existe en
  // el cuestionario de Vibrocompactado (ver rendimiento-bache-vibrocompactado en
  // cotizaciones.html); Reforzado y Pretensado no tienen dónde diligenciarlo, así que una fila
  // dejada en "Por estiba" en esos dos tipos no tiene ÷ 0 con qué repartir y su costo no suma
  // NADA al total (bug de coherencia real, no solo de rótulo — 2026-08-25, a pedido del
  // usuario). Se avisa en el propio desplegable y con un aviso en la fila.
  const tipo = document.getElementById('m-costeo-tipo')?.value;
  const estibaAplica = tipo === 'vibrocompactado' || !tipo;
  const _generaIva = _productoGeneraIvaCosteoActual();
  tbody.innerHTML = _insumosCosteoActual.map((row, i) => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    const precio = ins ? _fmtRef(_precioInsumoPorNombre(row.nombre, _generaIva)) + '/' + _labelUnidadInsumo(ins.unidad) : '—';
    return `<tr>
      <td><select onchange="_insumosCosteoActual[${i}].nombre=this.value;renderInsumosCosteo();_actualizarResumenCosteo()">${_opcionesConsumoCosteo(row.nombre)}</select></td>
      <td style="color:var(--gris-medio);white-space:nowrap">${precio}</td>
      <td><input type="number" value="${row.cantidad}" min="0" step="0.001" oninput="_insumosCosteoActual[${i}].cantidad=parseFloat(this.value)||0;_actualizarResumenCosteo()"></td>
      <td>
        <select onchange="_insumosCosteoActual[${i}].reparto=this.value;renderInsumosCosteo();_actualizarResumenCosteo()">${_opcionesRepartoInsumoCosteo(row.reparto, estibaAplica)}</select>
        ${(!estibaAplica && row.reparto === 'estiba') ? '<div style="color:var(--rojo);font-size:10px;margin-top:2px">⚠️ No aplica a este tipo — no suma costo</div>' : ''}
      </td>
      <td>${_botonNotaFila(row, '_insumosCosteoActual', i, 'renderInsumosCosteo')}</td>
      <td><button class="btn btn-rojo btn-xs" onclick="eliminarInsumoCosteo(${i})">✕</button></td>
    </tr>`;
  }).join('');
}
// Los desplegables de "Otras materias primas" e "Insumos" ANTES compartían la misma lista sin
// filtrar (INSUMOS_COSTOS completo) — mezclando cemento/arena/aditivos con energía/agua/ACPM en
// los dos lados, a pedido del usuario ("en materias primas el desplegable me muestra tanto
// materias primas como insumos, y en insumos me muestra también materias primas"). Costos de
// Referencia ya clasifica cada ítem con `categoria` ('materia_prima' o 'insumo_cif', ver
// CATEGORIAS_REFERENCIA en costeo-referencia.js) al darlo de alta — se reutiliza ese mismo dato
// para acotar cada desplegable a lo que en verdad le corresponde (2026-09-20).
function _opcionesInsumoPorCategoria(seleccionado, categoria) {
  const items = INSUMOS_COSTOS.filter(i => i.categoria === categoria);
  const vacioLabel = categoria === 'materia_prima' ? 'Sin materias primas registradas en Costos de Referencia' : 'Sin insumos/CIF registrados en Costos de Referencia';
  if (!items.length) return `<option value="">${vacioLabel}</option>`;
  return '<option value="">— Selecciona —</option>' + items.map(i => `<option value="${_escAttr(i.nombre)}" ${i.nombre === seleccionado ? 'selected' : ''}>${i.nombre}</option>`).join('');
}
function _opcionesMateriaPrimaExtraCosteo(seleccionado) { return _opcionesInsumoPorCategoria(seleccionado, 'materia_prima'); }
function _opcionesConsumoCosteo(seleccionado) { return _opcionesInsumoPorCategoria(seleccionado, 'insumo_cif'); }
// Desplegable ACOTADO solo a los ítems de acero de pretensionamiento (2026-09-19, a pedido del
// usuario — hoy se trabaja con "Acero de Pretensionamiento 5mm" y "Acero de pretensionamiento
// Torón 3/8", ambos ya registrados como materia prima en Costos de Referencia). A diferencia de
// _opcionesInsumoPorCategoria() (que acota por categoría), acá eso todavía mezclaría cemento,
// arena y aditivos (todos "materia_prima") con las 1-2 opciones reales que de verdad aplican a
// este campo — hace falta un filtro más específico, por nombre. Coincide sin distinguir
// mayúsculas y sin exigir además la palabra "Acero" — "pretensionamiento" solo ya es lo bastante
// específico, y el nombre de respaldo legado 'Acero 5mm Pretensionamiento' trae las palabras en
// otro orden que "Acero de Pretensionamiento 5mm".
function _opcionesAceroPretensadoCosteo(seleccionado) {
  const items = INSUMOS_COSTOS.filter(i => /pretensionamiento/i.test(i.nombre || ''));
  if (!items.length) return '<option value="">Sin acero de pretensionamiento registrado en Costos de Referencia</option>';
  return '<option value="">— Selecciona —</option>' + items.map(i => `<option value="${_escAttr(i.nombre)}" ${i.nombre === seleccionado ? 'selected' : ''}>${i.nombre}</option>`).join('');
}
// El reparto por defecto de una fila nueva depende del tipo: Vibrocompactado sí tiene
// "Unidades/estiba" diligenciable (empaque real, se vende por estiba); Reforzado, Pretensado y
// Elemento Simple (2026-09-20) no tienen ese campo en su cuestionario (se venden por unidad/ml,
// no por estiba) — dejarlas en "Por estiba" por defecto ahí es exactamente el bug de coherencia
// que reportó el usuario (fila que no suma costo sin ningún aviso). "Por día" es el reparto que
// sí tienen los cuatro tipos.
function agregarInsumoCosteo() {
  const tipo = document.getElementById('m-costeo-tipo')?.value;
  const repartoDefecto = (tipo === 'reforzado' || tipo === 'pretensado' || tipo === 'elemento_simple') ? 'dia' : 'estiba';
  _insumosCosteoActual.push({ nombre: '', cantidad: 0, reparto: repartoDefecto });
  renderInsumosCosteo();
}
function eliminarInsumoCosteo(i) {
  if (!confirm('¿Quitar este insumo del costeo?')) return;
  _insumosCosteoActual.splice(i, 1);
  renderInsumosCosteo();
  _actualizarResumenCosteo();
}
function _opcionesRepartoInsumoCosteo(seleccionado, estibaAplica) {
  const opciones = [
    ['estiba', estibaAplica === false ? 'Por estiba (no aplica a este tipo)' : 'Por estiba'],
    ['dia', 'Por día'],
    ['directo', 'Directo (ya es cantidad/unidad)'],
  ];
  return opciones.map(([v, label]) => `<option value="${v}" ${v === seleccionado ? 'selected' : ''}>${label}</option>`).join('');
}

// ── Cálculo del costeo completo ──
function _leerFormularioCosteo() {
  // Se resuelve aquí también (no solo en guardarCosteoProducto()) para que el cálculo en vivo
  // (_actualizarResumenCosteo()) ya sepa si el producto genera IVA o no mientras se arma el
  // costeo, sin esperar a guardar (ver calcularCosteoProducto() → productoGeneraIva).
  const productoEnCurso = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto').value);
  // Régimen de IVA para costear los insumos — mismo criterio que ya usa `_actualizarChipsIvaCosteo()`
  // para PINTAR los chips (el del producto si ya está resuelto; si no, el borrador de
  // `#m-costeo-iva-nuevo`), pero que el cálculo real no respetaba: antes, mientras el producto
  // no estaba resuelto (ej. justo después de "Duplicar", que vacía el campo Producto a
  // propósito), `calcularCosteoProducto()` buscaba `c.productoCodigo` (vacío) en el catálogo, no
  // encontraba nada y asumía 'NO' sin mirar el borrador — los insumos se costeaban como
  // EXCLUIDO de IVA aunque los chips de arriba mostraran "Genera IVA" correctamente (bug real
  // reportado 2026-11-18).
  const ivaRegimen = productoEnCurso ? productoEnCurso.iva : (document.getElementById('m-costeo-iva-nuevo')?.value || 'NO');
  const tipoEstructura = document.getElementById('m-costeo-tipo').value || 'vibrocompactado';
  return {
    productoCodigo: productoEnCurso ? productoEnCurso.codigo : '',
    productoNombre: productoEnCurso ? productoEnCurso.nombre : '',
    ivaRegimen,
    tipoEstructura,
    disenoMezclaCodigo: document.getElementById('m-costeo-diseno').value,
    rendimiento: {
      pesoUnidadKg: parseFloat(document.getElementById('m-costeo-peso-unidad').value) || 0,
      ciclosDia: parseFloat(document.getElementById('m-costeo-ciclos-dia').value) || 0,
      unidadesCiclo: parseFloat(document.getElementById('m-costeo-unidades-ciclo').value) || 0,
      unidadesBache: parseFloat(document.getElementById('m-costeo-unidades-bache').value) || 0,
      unidadesEstiba: parseFloat(document.getElementById('m-costeo-unidades-estiba').value) || 0,
      // Propios de Reforzado — inofensivos para Vibrocompactado (quedan en 0/sin uso ahí).
      // "Volumen de concreto/unidad" y "Unidades/día" son el mismo concepto para Reforzado,
      // Pretensado y Elemento Simple (2026-09-20 — mismo motor que Reforzado, ver
      // _calcularCosteoElementoSimple()), pero cada uno vive en su propio <input> porque solo
      // uno está visible a la vez — se lee del que corresponda al tipo elegido.
      volumenUnidadM3: parseFloat(document.getElementById(
        tipoEstructura === 'pretensado' ? 'm-costeo-volumen-unidad-pretensado' :
        tipoEstructura === 'elemento_simple' ? 'm-costeo-volumen-unidad-simple' :
        'm-costeo-volumen-unidad'
      ).value) || 0,
      unidadesDia: parseFloat(document.getElementById(tipoEstructura === 'elemento_simple' ? 'm-costeo-unidades-dia-simple' : 'm-costeo-unidades-dia-reforzado').value) || 0,
      aceroKgUnidad: parseFloat(document.getElementById('m-costeo-acero-kg').value) || 0,
      despieceAcero: JSON.parse(JSON.stringify(_despieceAceroActual)),
      pctAlambre: document.getElementById('m-costeo-pct-alambre').value === '' ? 2 : (parseFloat(document.getElementById('m-costeo-pct-alambre').value) || 0),
      // Propios de Pretensado — inofensivos para los demás tipos (quedan en 0/sin uso ahí).
      metrosLinealesBanco: parseFloat(document.getElementById('m-costeo-metros-banco').value) || 0,
      hilosBanco: parseFloat(document.getElementById('m-costeo-hilos-banco').value) || 0,
      longitudBrutaHilo: parseFloat(document.getElementById('m-costeo-longitud-hilo').value) || 0,
      bancosDiaLinea: _bancosDiaDesdeDias(document.getElementById('m-costeo-bancos-dia').value),
      itemAceroPretensado: document.getElementById('m-costeo-item-acero-pretensado')?.value || '',
    },
    maquinas: JSON.parse(JSON.stringify(_maquinasCosteoActual)).filter(x => x.nombre),
    manoObra: JSON.parse(JSON.stringify(_manoObraCosteoActual)).filter(x => x.nombre),
    insumos: JSON.parse(JSON.stringify(_insumosCosteoActual)).filter(x => x.nombre),
    materiaPrimaExtra: JSON.parse(JSON.stringify(_materiaPrimaExtraCosteoActual)).filter(x => x.nombre),
    pctDesperdicio: parseFloat(document.getElementById('m-costeo-pct-desperdicio').value) || 0,
    pctHerramientaMenor: parseFloat(document.getElementById('m-costeo-pct-herramienta').value) || 0,
    margenLista: parseFloat(document.getElementById('m-costeo-margen-lista').value) || 0,
    margenMinimo: parseFloat(document.getElementById('m-costeo-margen-minimo').value) || 0,
  };
}

// Capacidad de cochada: se toma de la máquina mezcladora de la línea (la que tiene
// capacidadCochadaM3 > 0 en Maquinaria y Equipos) — no se vuelve a digitar aquí.
function _capacidadCochadaDeLinea(c) {
  for (const row of c.maquinas || []) {
    const m = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
    if (m && (Number(m.capacidadCochadaM3) || 0) > 0) return Number(m.capacidadCochadaM3);
  }
  return 0;
}

// Precio de venta sugerido a partir del costo y un % de margen — reutilizado por Vibrocompactado
// y Reforzado. "% Margen" es margen sobre el PRECIO DE VENTA (utilidad / precio), no recargo
// sobre el costo — así se maneja históricamente en Pro Concreto (verificado contra COSTEO Y
// LISTA DE PRECIOS.xlsx: costo $1.718 + margen 30% -> precio $2.450, y (2450-1718)/2450 = 30%
// exacto; con recargo sobre costo hubiera dado 42,6%, no 30%). Fórmula: precio = costo / (1 -
// margen/100).
function _precioPorMargenSobreVenta(costo, margenPct) {
  const factor = 1 - (margenPct || 0) / 100;
  return factor > 0 ? costo / factor : costo;
}

// Si el producto de un Costeo GENERA IVA — único punto que consultan las 4 funciones de
// cálculo (acá, Reforzado, Pretensado, Elemento Simple). SIEMPRE se resuelve primero por el
// código actual en `CATALOGO` — inmune a que el producto se haya renombrado desde que se
// guardó este costeo (mismo bug ya corregido en `_pesoProductoEntregaVivo()`,
// js/logistica.js, 2026-11-24/25: matchear por nombre completo en vez de por código se rompe
// en cuanto alguien edita el nombre en Catálogo) y a que el régimen de IVA del producto haya
// cambiado DESPUÉS de guardar el costeo. Solo si el producto todavía no existe en absoluto (un
// costeo nuevo/duplicado sin producto creado todavía) se cae al borrador de los chips
// (`c.ivaRegimen`, resuelto por `_leerFormularioCosteo()` — ver esa nota).
//
// Bug real reportado (2026-11-30): "seguimos presentando inconvenientes en el costo de los
// insumos en productos que generan IVA... está arrastrando precios de insumos con iva
// incluido". Causa: antes, las 4 funciones leían `c.ivaRegimen` directo — un campo que SOLO
// existe en el objeto que arma `_leerFormularioCosteo()` para el formulario EN VIVO, y que
// recién empezó a guardarse dentro de cada Costeo a partir del 2026-11-19. El Consolidado de
// solo lectura ("➕", `abrirDetalleCosteoProducto()`) pasa el costeo TAL COMO está guardado en
// Supabase directo a `calcularCosteoProducto()`, sin pasar nunca por `_leerFormularioCosteo()`
// — así que en CUALQUIER costeo guardado antes de esa fecha (la inmensa mayoría de los reales)
// `c.ivaRegimen` era `undefined`, `undefined === 'SI'` daba `false`, y los insumos se costeaban
// CON IVA aunque el producto sí generara IVA. La nota de texto de arriba del Consolidado
// (`_seccionesDetalleCosteo()`) sí consultaba el catálogo en vivo por separado — por eso decía
// bien "Genera IVA" mientras los números de la tabla de abajo seguían mal: exactamente lo que
// reportó el usuario con la captura del Box Culvert.
function _productoGeneraIvaDesdeCosteo(c) {
  const p = CATALOGO.find(x => x.codigo === c.productoCodigo);
  return p ? p.iva === 'SI' : c.ivaRegimen === 'SI';
}
function calcularCosteoProducto(c) {
  if (c.tipoEstructura === 'reforzado') return _calcularCosteoReforzado(c);
  if (c.tipoEstructura === 'pretensado') return _calcularCosteoPretensado(c);
  if (c.tipoEstructura === 'elemento_simple') return _calcularCosteoElementoSimple(c);
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo);
  const r = c.rendimiento || {};
  const capacidadCochadaM3 = _capacidadCochadaDeLinea(c);
  // Unidades/Bache: para Vibrocompactados, en la fábrica esto NO se calcula desde el peso — es
  // un dato real que ya se conoce (cuántas unidades rinde una mezclada completa de la
  // mezcladora, ej. 0,68 m³) y se digita directo (2026-08-03, a pedido del usuario, corrigiendo
  // el modelo anterior que lo derivaba de Peso/unidad × peso teórico de la mezcla — esa relación
  // no es como de verdad se dosifica en planta). `pesoUnidadKg` queda como dato informativo del
  // producto, ya no participa en este cálculo.
  const unidadesBache = r.unidadesBache || 0;
  const unidadesDia = (r.ciclosDia || 0) * (r.unidadesCiclo || 0);

  // Si el producto GENERA IVA, el IVA de sus insumos es descontable → se asume el precio SIN
  // IVA. Si es EXCLUIDO de IVA, ese IVA no es descontable → se asume el precio CON IVA (ver
  // _precioInsumoPorNombre()). El campo `iva` ('SI'/'NO') ya existe en el catálogo de
  // productos — se arrastra tal cual, no se vuelve a preguntar en el costeo.
  const productoGeneraIva = _productoGeneraIvaDesdeCosteo(c);

  // Materia Prima — cantidad por unidad = (cantidad por m³ del Diseño × capacidad de la
  // mezcladora) ÷ Unidades/Bache. Cemento/agua/adiciones/aditivos se compran por PESO (se
  // toma su cantidad en kg/m³); arena/triturado se compran por VOLUMEN en la región (se toma
  // su `volumen`, m³/m³) — arena, triturado y adiciones viven en listas
  // (`materiales.agregados[]`/`adiciones[]`) porque puede haber más de uno de cada uno, se
  // suman todos. `materiaPrimaDetalle` guarda cada insumo por separado (cantidad/precio/costo)
  // para el consolidado de solo lectura (➕).
  let materiaPrima = 0;
  const materiaPrimaDetalle = [];
  const m = diseno?.materiales || {};
  if (unidadesBache > 0) {
    _MATERIALES_COSTEO_PESO.forEach(k => {
      if (!((m[k] || 0) > 0)) return;
      const cantidad = ((m[k] || 0) * capacidadCochadaM3) / unidadesBache;
      const precio = _precioInsumoPorNombre(m[`${k}Producto`], productoGeneraIva, _UNIDAD_RECETA_MATERIAL[k]);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: m[`${k}Producto`] || _LABEL_MAT_COSTEO[k], unidad: k === 'agua' ? 'L' : 'kg', cantidad, precio, costo, esCemento: k === 'cemento', noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === m[`${k}Producto`]) });
    });
    (m.agregados || []).forEach(a => {
      if (!((Number(a.volumen) || 0) > 0)) return;
      const cantidad = ((Number(a.volumen) || 0) * capacidadCochadaM3) / unidadesBache;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || _LABEL_ROL_AGREGADO_COSTEO[a.rolBase] || a.rolBase, unidad: 'm³', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.adiciones || []).forEach(a => {
      if (!((Number(a.cantidad) || 0) > 0)) return;
      const cantidad = ((Number(a.cantidad) || 0) * capacidadCochadaM3) / unidadesBache;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || 'Adición', unidad: 'kg', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.aditivos || []).forEach(a => {
      if (!((Number(a.dosis) || 0) > 0)) return;
      const cantidad = ((Number(a.dosis) || 0) * capacidadCochadaM3) / unidadesBache;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva, 'g');
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || a.tipo, unidad: 'g', cantidad, precio, costo });
    });
  }
  const desperdicio = materiaPrima * ((c.pctDesperdicio || 0) / 100);

  // Mano de Obra — costo/día de cada cuadrilla, repartido entre unidades/día. Por defecto, la
  // de línea (arriba); "Unidades/día" por fila (2026-08-25, a pedido del usuario) la anula
  // cuando esa cuadrilla es un proceso complementario con su propio ritmo real (ej. una mano de
  // obra adicional que no avanza al ritmo de la línea principal) — vacío = hereda la de línea.
  // "Minutos/unidad" por fila (2026-09-20) tiene prioridad sobre "Unidades/día" cuando se
  // diligencia — ver _unidadesDiaDesdeMinutos().
  let manoObra = 0;
  const manoObraDetalle = [];
  (c.manoObra || []).forEach(row => {
    const cu = CUADRILLAS_PRODUCTIVAS.find(x => x.nombre === row.nombre);
    const costoDia = cu ? _totalCuadrilla(cu).diario : 0;
    const unidadesDiaFila = _unidadesDiaDesdeMinutos(row.minutosUnidadFila) || row.unidadesDiaFila || unidadesDia;
    const costo = (cu && unidadesDiaFila > 0) ? costoDia / unidadesDiaFila : 0;
    manoObra += costo;
    manoObraDetalle.push({ nombre: row.nota ? `${row.nombre} — ${row.nota}` : row.nombre, costoDia, costo, noEncontrado: !cu });
  });
  const herramientaMenor = manoObra * ((c.pctHerramientaMenor || 0) / 100);

  // Maquinaria — cada máquina se reparte según su PROPIA unidad de uso: "ciclo" ÷
  // unidades/ciclo (un ciclo produce esas unidades), "día" ÷ unidades/día.
  let maquinaria = 0;
  const maquinariaDetalle = [];
  const _acpmManualCosteo = _tieneAcpmManualCosteo(c);
  // Combustible ACPM (Montacargas/Minicargador) — reclasificado a Consumos (2026-10-19, a
  // pedido del usuario: "en los resúmenes detallados de los costeos, en la sección de
  // maquinaria, estamos incluyendo el ACPM de las máquinas. este insumo debe ser parte del
  // resumen de consumos. hagamos la reclasificación, sin modificar el cálculo de combustible")
  // — `consumos`/`consumosDetalle` se declaran ACÁ, antes del loop de Maquinaria (en vez de en
  // "Insumos y consumos" más abajo, donde vivían antes), porque el ACPM automático se calcula
  // DENTRO del loop de Maquinaria (depende de cada fila de máquina, ver
  // _costoAcpmDiaMaquinaAutomatico()) — el loop de Insumos de abajo sigue sumando sobre estas
  // MISMAS variables, no las vuelve a declarar. El total (`totalUnidad`) no cambia: es la misma
  // plata, solo se mueve de categoría/subtotal.
  let consumos = 0;
  const consumosDetalle = [];
  (c.maquinas || []).forEach(row => {
    const maq = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
    if (!maq) { maquinariaDetalle.push({ nombre: row.nombre, unidadUso: '', costoUnidad: 0, costo: 0, noEncontrado: true }); return; }
    // "Amortizar en (uds)" por fila — solo para máquinas cuyo nombre contiene "molde"; ver
    // _esMaquinaMolde() y _costoUnidadMaquinaPorUsosFila().
    const costoUnidad = (_esMaquinaMolde(maq) && row.usosAmortizarFila > 0)
      ? _costoUnidadMaquinaPorUsosFila(maq, row.usosAmortizarFila)
      : calcularCostoMaquina(maq).costoUnidad;
    let costo = 0;
    if (maq.unidadUso === 'ciclo' && r.unidadesCiclo > 0) costo = costoUnidad / r.unidadesCiclo;
    else if (maq.unidadUso === 'dia' && unidadesDia > 0) costo = costoUnidad / unidadesDia;
    maquinaria += costo;
    maquinariaDetalle.push({ nombre: row.nombre, unidadUso: _labelUnidadUso(maq.unidadUso), costoUnidad, costo });
    // Combustible ACPM automático (Montacargas/Minicargador) — ver _costoAcpmDiaMaquinaAutomatico().
    // Mismo cálculo de siempre (costoAcpmDia/costoAcpmUnidad, sin tocar); solo cambia la
    // categoría a la que se suma (Consumos en vez de Maquinaria, ver nota arriba).
    const costoAcpmDia = _costoAcpmDiaMaquinaAutomatico(maq, productoGeneraIva, _acpmManualCosteo);
    if (costoAcpmDia > 0) {
      const costoAcpmUnidad = unidadesDia > 0 ? costoAcpmDia / unidadesDia : 0;
      consumos += costoAcpmUnidad;
      consumosDetalle.push({ nombre: `Combustible ACPM (${row.nombre})`, cantidad: null, unidad: _labelUnidadUso(maq.unidadUso), precio: costoAcpmDia, costo: costoAcpmUnidad, automatico: true });
    }
  });

  // Insumos y consumos — "por estiba" (empaque) ÷ unidades/estiba, "por día" (consumos) ÷ unidades/día.
  // Misma regla de IVA descontable/no descontable que la Materia Prima (ver arriba).
  // `consumos`/`consumosDetalle` ya vienen declarados arriba (junto al loop de Maquinaria, por
  // el ACPM automático) — este loop solo sigue sumando sobre esas mismas variables.
  let empaque = 0;
  const empaqueDetalle = [];
  (c.insumos || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    if (!ins) return;
    const costoIns = calcularCostoInsumo(ins);
    const precio = productoGeneraIva ? costoIns.costoSinIva : costoIns.valorFinal;
    if (row.reparto === 'dia') {
      if (unidadesDia > 0) { const costo = (row.cantidad * precio) / unidadesDia; consumos += costo; consumosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    } else {
      if (r.unidadesEstiba > 0) { const costo = (row.cantidad * precio) / r.unidadesEstiba; empaque += costo; empaqueDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    }
  });

  const totalUnidad = materiaPrima + desperdicio + manoObra + herramientaMenor + maquinaria + empaque + consumos;

  // Precio de venta sugerido, configurable por producto (2026-08-02, a pedido del usuario)
  // — informativo hasta que se presione "Aplicar al catálogo"; nunca se escribe solo en
  // `productos` (ver _aplicarPreciosCatalogo()). Ver _precioPorMargenSobreVenta() más arriba.
  const precioSugeridoLista = _precioPorMargenSobreVenta(totalUnidad, c.margenLista);
  const precioSugeridoMinimo = _precioPorMargenSobreVenta(totalUnidad, c.margenMinimo);

  return {
    capacidadCochadaM3, unidadesBache, unidadesDia,
    materiaPrima, desperdicio, manoObra, herramientaMenor, maquinaria, empaque, consumos, totalUnidad,
    precioSugeridoLista, precioSugeridoMinimo,
    materiaPrimaDetalle, manoObraDetalle, maquinariaDetalle, empaqueDetalle, consumosDetalle,
    // Refuerzo/Otros son propios de Reforzado — en 0/vacío aquí para que el resto de la
    // pantalla (resumen, detalle, consolidado) pueda leerlos sin distinguir el tipo.
    refuerzo: 0, desperdicioRefuerzo: 0, refuerzoDetalle: [], otros: 0, otrosDetalle: [],
  };
}

// ── Reforzado ──
// Cimentaciones, prelosas y demás piezas reforzadas: no hay "ciclos de máquina" (una pieza no
// sale en golpes de una máquina vibrocompactadora) — el rendimiento de producción es directo,
// unidades/día de la cuadrilla asignada. El volumen de concreto de cada pieza se deriva del
// Peso/unidad asumiendo una densidad estándar (no se pide un campo aparte), y la Materia Prima
// sale directo de la receta del Diseño de Mezcla × ese volumen — más simple que Vibrocompactado
// porque no depende de la capacidad de la mezcladora ni de "unidades/bache" (cada pieza se
// dosifica según lo que necesita, no según cuántas caben en una mezclada completa).
// Grounding real: Excel de costeo de producto "C3" (cimentación reforzada) que aportó el
// usuario 2026-08-14, y las respuestas de esa misma conversación sobre cómo tratar Acero/
// Alambre/Desmoldante/maquinaria por m³ — ver docs/modulos/costeo.md.
const DENSIDAD_CONCRETO_KG_M3 = 2450;

function _calcularCosteoReforzado(c) {
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo);
  const r = c.rendimiento || {};
  // Volumen es el dato real que se conoce de la pieza (viene de su diseño/geometría) — se
  // digita directo. El peso es el derivado (solo de referencia, no participa en ningún
  // cálculo), asumiendo la densidad estándar del concreto.
  const volumenUnidadM3 = r.volumenUnidadM3 || 0;
  const pesoEstimadoKg = volumenUnidadM3 * DENSIDAD_CONCRETO_KG_M3;
  const unidadesDia = r.unidadesDia || 0;

  const productoGeneraIva = _productoGeneraIvaDesdeCosteo(c);

  // Materia Prima — cantidad por unidad = cantidad por m³ del Diseño × volumen real de la pieza.
  let materiaPrima = 0;
  const materiaPrimaDetalle = [];
  const m = diseno?.materiales || {};
  if (volumenUnidadM3 > 0) {
    _MATERIALES_COSTEO_PESO.forEach(k => {
      if (!((m[k] || 0) > 0)) return;
      const cantidad = (m[k] || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(m[`${k}Producto`], productoGeneraIva, _UNIDAD_RECETA_MATERIAL[k]);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: m[`${k}Producto`] || _LABEL_MAT_COSTEO[k], unidad: k === 'agua' ? 'L' : 'kg', cantidad, precio, costo, esCemento: k === 'cemento', noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === m[`${k}Producto`]) });
    });
    (m.agregados || []).forEach(a => {
      if (!((Number(a.volumen) || 0) > 0)) return;
      const cantidad = (Number(a.volumen) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || _LABEL_ROL_AGREGADO_COSTEO[a.rolBase] || a.rolBase, unidad: 'm³', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.adiciones || []).forEach(a => {
      if (!((Number(a.cantidad) || 0) > 0)) return;
      const cantidad = (Number(a.cantidad) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || 'Adición', unidad: 'kg', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.aditivos || []).forEach(a => {
      if (!((Number(a.dosis) || 0) > 0)) return;
      const cantidad = (Number(a.dosis) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva, 'g');
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || a.tipo, unidad: 'g', cantidad, precio, costo });
    });
  }
  const desperdicio = materiaPrima * ((c.pctDesperdicio || 0) / 100);

  // Otras materias primas fuera del Diseño de Mezcla (insertos, placas de anclaje, espuma de
  // vacíos...) — mismo bloque que ya tenía Pretensado (2026-08-25), extendido a Reforzado
  // (2026-09-20, a pedido del usuario: "incluyamos la opción que tenemos en pretensados... para
  // poder escoger materias primas adicionales utilizadas en el elemento"). Se suman a Materia
  // Prima DESPUÉS de `desperdicio`, para no aplicarles el % de desperdicio de la mezcla — mismo
  // criterio que Pretensado, un inserto no es parte de la mezcla de concreto.
  (c.materiaPrimaExtra || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    const precio = _precioInsumoPorNombre(row.nombre, productoGeneraIva);
    const costo = (row.cantidad || 0) * precio;
    materiaPrima += costo;
    materiaPrimaDetalle.push({ nombre: row.nombre, unidad: ins ? _labelUnidadInsumo(ins.unidad) : '', cantidad: row.cantidad, precio, costo, noEncontrado: !ins });
  });

  // Refuerzo — Acero Figurado es, por defecto, una cantidad manual (depende de la geometría/
  // complejidad real de cada pieza, no se puede derivar de una fórmula genérica) — salvo que
  // haya un Despiece cargado (2026-10-09, a pedido del usuario: "calcular el peso total del
  // figurado, que deberá ser el resultante de esta tabla y no un valor digitado"), en cuyo caso
  // ESE es el valor que manda, sin importar lo que diga `aceroKgUnidad` (el campo del formulario
  // se mantiene sincronizado con el despiece por `_sincronizarCampoAceroDespiece()`, pero el
  // cálculo real no depende de esa sincronización — es la misma fuente, por si acaso). Alambre
  // Dulce sí se deriva: un % del peso del Acero (editable, 2% por defecto) — a pedido del
  // usuario, 2026-08-14. Los precios salen del mismo "Acero Figurado"/"Alambre Dulce" de Costos
  // de Referencia que ya alimenta las varillas de acero calculadas (js/costeo-referencia.js); si
  // el ítem no existe ahí (o está registrado con otro nombre, mayúscula o espacio — ver
  // _mismoNombreInsumo()), se marca `noEncontrado` igual que cualquier otro insumo del costeo,
  // para que se vea el aviso "(ya no existe)" en vez de un $0,00 silencioso sin explicación.
  const cantidadAcero = (r.despieceAcero && r.despieceAcero.length) ? _pesoTotalDespieceAcero(r.despieceAcero) : (r.aceroKgUnidad || 0);
  const precioAcero = _precioInsumoPorNombre('Acero Figurado', productoGeneraIva);
  const costoAcero = cantidadAcero * precioAcero;
  const pctAlambre = r.pctAlambre ?? 2;
  const cantidadAlambre = cantidadAcero * (pctAlambre / 100);
  const precioAlambre = _precioInsumoPorNombre('Alambre Dulce', productoGeneraIva);
  const costoAlambre = cantidadAlambre * precioAlambre;
  const refuerzo = costoAcero + costoAlambre;
  // Acero Figurado y Alambre Dulce SÍ llevan el mismo % de Desperdicio que el resto de la
  // materia prima (2026-10-09, a pedido del usuario: "tanto el acero como el alambre dulce, son
  // materias primas, y no estás considerando el desperdicio para estos") — a diferencia de
  // "Otras materias primas" (sección aparte, insertos/placas de anclaje) y del Acero de
  // Pretensionamiento de Pretensado, que a propósito NO lo llevan (ver sus propios comentarios,
  // más abajo) porque no son materia prima de la mezcla de concreto — el acero/alambre de
  // Reforzado sí se trata explícitamente como materia prima real.
  const desperdicioRefuerzo = refuerzo * ((c.pctDesperdicio || 0) / 100);
  const refuerzoDetalle = [
    { nombre: 'Acero Figurado', unidad: 'kg', cantidad: cantidadAcero, precio: precioAcero, costo: costoAcero, noEncontrado: !INSUMOS_COSTOS.some(x => _mismoNombreInsumo(x.nombre, 'Acero Figurado')) },
    { nombre: `Alambre Dulce (${pctAlambre}% del Acero)`, unidad: 'kg', cantidad: cantidadAlambre, precio: precioAlambre, costo: costoAlambre, noEncontrado: !INSUMOS_COSTOS.some(x => _mismoNombreInsumo(x.nombre, 'Alambre Dulce')) },
  ];

  // Mano de Obra — mismo patrón que Vibrocompactado: costo/día de cada cuadrilla ÷ unidades/día,
  // anulable fila por fila con "Unidades/día" (2026-08-25, a pedido del usuario) para mano de
  // obra de un proceso complementario con ritmo propio, distinto al de la línea. "Minutos/unidad"
  // por fila (2026-09-20) tiene prioridad sobre "Unidades/día" cuando se diligencia — ver
  // _unidadesDiaDesdeMinutos().
  let manoObra = 0;
  const manoObraDetalle = [];
  (c.manoObra || []).forEach(row => {
    const cu = CUADRILLAS_PRODUCTIVAS.find(x => x.nombre === row.nombre);
    const costoDia = cu ? _totalCuadrilla(cu).diario : 0;
    const unidadesDiaFila = _unidadesDiaDesdeMinutos(row.minutosUnidadFila) || row.unidadesDiaFila || unidadesDia;
    const costo = (cu && unidadesDiaFila > 0) ? costoDia / unidadesDiaFila : 0;
    manoObra += costo;
    manoObraDetalle.push({ nombre: row.nota ? `${row.nombre} — ${row.nota}` : row.nombre, costoDia, costo, noEncontrado: !cu });
  });
  const herramientaMenor = manoObra * ((c.pctHerramientaMenor || 0) / 100);

  // Maquinaria — cada máquina según su PROPIA unidad de uso: "día" ÷ unidades/día (grúa,
  // montacargas, minicargador — igual criterio que Vibrocompactado); "m³" × volumen de la pieza
  // (mezcladora, vibrador de aguja — máquinas que se cobran por m³ de concreto, no por día ni
  // por ciclo); "ciclo" directo, sin dividir (moldes: 1 uso del molde = 1 pieza producida —
  // Reforzado no tiene "unidades/ciclo" como Vibrocompactado). Las máquinas "día" son anulables
  // fila por fila con "Unidades/día" o "Minutos/unidad" (2026-09-20, a pedido del usuario: "la
  // maquinaria está asumiendo como si se usara todo el día para la producción... podamos asignar
  // de acuerdo al uso real que se le da" — corrige que ANTES toda máquina 'día' repartía siempre
  // contra el Unidades/día de la línea completa, sin poder anularlo; mismo criterio que ya tenía
  // Mano de Obra en este mismo tipo, y que Máquinas ya tenía en Pretensado con "Días/banco").
  let maquinaria = 0;
  const maquinariaDetalle = [];
  const _acpmManualCosteo = _tieneAcpmManualCosteo(c);
  // Combustible ACPM — reclasificado a Consumos (2026-10-19, ver nota completa en
  // `calcularCosteoProducto()`); `consumos`/`consumosDetalle` se declaran acá, antes del loop de
  // Maquinaria, porque el ACPM automático se calcula ahí mismo. El loop de Insumos de abajo
  // sigue sumando sobre estas MISMAS variables.
  let consumos = 0;
  const consumosDetalle = [];
  (c.maquinas || []).forEach(row => {
    const maq = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
    if (!maq) { maquinariaDetalle.push({ nombre: row.nombre, unidadUso: '', costoUnidad: 0, costo: 0, noEncontrado: true }); return; }
    // "Amortizar en (uds)" por fila — solo para máquinas cuyo nombre contiene "molde"; ver
    // _esMaquinaMolde() y _costoUnidadMaquinaPorUsosFila().
    const costoUnidad = (_esMaquinaMolde(maq) && row.usosAmortizarFila > 0)
      ? _costoUnidadMaquinaPorUsosFila(maq, row.usosAmortizarFila)
      : calcularCostoMaquina(maq).costoUnidad;
    let costo = 0;
    let unidadesDiaFila = 0;
    if (maq.unidadUso === 'dia') {
      unidadesDiaFila = _unidadesDiaDesdeMinutos(row.minutosUnidadFila) || row.unidadesDiaFila || unidadesDia;
      costo = unidadesDiaFila > 0 ? costoUnidad / unidadesDiaFila : 0;
    }
    else if (maq.unidadUso === 'm3' && volumenUnidadM3 > 0) costo = costoUnidad * volumenUnidadM3;
    else if (maq.unidadUso === 'ciclo') costo = costoUnidad;
    maquinaria += costo;
    maquinariaDetalle.push({ nombre: row.nombre, unidadUso: _labelUnidadUso(maq.unidadUso), costoUnidad, costo });
    // Combustible ACPM automático (Montacargas/Minicargador) — ver _costoAcpmDiaMaquinaAutomatico().
    // Mismo cálculo de siempre; solo cambia la categoría a la que se suma (Consumos).
    const costoAcpmDia = _costoAcpmDiaMaquinaAutomatico(maq, productoGeneraIva, _acpmManualCosteo);
    if (costoAcpmDia > 0) {
      const costoAcpmUnidad = unidadesDiaFila > 0 ? costoAcpmDia / unidadesDiaFila : 0;
      consumos += costoAcpmUnidad;
      consumosDetalle.push({ nombre: `Combustible ACPM (${row.nombre})`, cantidad: null, unidad: _labelUnidadUso(maq.unidadUso), precio: costoAcpmDia, costo: costoAcpmUnidad, automatico: true });
    }
  });

  // Insumos — "por día" (consumos: ensayos, combustible...) o "directo" (Desmoldante y
  // similares: la cantidad ya es por unidad, no se reparte) — acumulados en "Otros insumos",
  // separado de Empaque/Consumos porque no encaja en ninguna de esas dos categorías.
  // `consumos`/`consumosDetalle` ya vienen declarados arriba, junto al loop de Maquinaria.
  let empaque = 0, otros = 0;
  const empaqueDetalle = [], otrosDetalle = [];
  (c.insumos || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    if (!ins) return;
    const costoIns = calcularCostoInsumo(ins);
    const precio = productoGeneraIva ? costoIns.costoSinIva : costoIns.valorFinal;
    if (row.reparto === 'dia') {
      if (unidadesDia > 0) { const costo = (row.cantidad * precio) / unidadesDia; consumos += costo; consumosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    } else if (row.reparto === 'directo') {
      const costo = row.cantidad * precio;
      otros += costo;
      otrosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo });
    } else {
      if (r.unidadesEstiba > 0) { const costo = (row.cantidad * precio) / r.unidadesEstiba; empaque += costo; empaqueDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    }
  });

  const totalUnidad = materiaPrima + desperdicio + refuerzo + desperdicioRefuerzo + manoObra + herramientaMenor + maquinaria + empaque + consumos + otros;
  const precioSugeridoLista = _precioPorMargenSobreVenta(totalUnidad, c.margenLista);
  const precioSugeridoMinimo = _precioPorMargenSobreVenta(totalUnidad, c.margenMinimo);

  return {
    volumenUnidadM3, pesoEstimadoKg, unidadesDia,
    materiaPrima, desperdicio, refuerzo, desperdicioRefuerzo, manoObra, herramientaMenor, maquinaria, empaque, consumos, otros, totalUnidad,
    precioSugeridoLista, precioSugeridoMinimo,
    materiaPrimaDetalle, refuerzoDetalle, manoObraDetalle, maquinariaDetalle, empaqueDetalle, consumosDetalle, otrosDetalle,
  };
}

// ── Elemento Simple (piezas de concreto sin acero de refuerzo estructural) ──
// Mismo motor que Reforzado — Diseño de Mezcla × volumen real de la pieza, Mano de Obra/Máquinas
// con rendimiento por fila anulable (Unidades/día, Min/unidad), Otras materias primas, Insumos
// por día/directo/estiba — la única diferencia real es que NO trae la sección de "🔩 Refuerzo"
// (Acero Figurado + % Alambre Dulce automático). Nace a pedido del usuario (2026-09-20): "hagamos
// una nueva estructura de costeo, para elementos no reforzados". Al preguntarle si equivalía a
// "Reforzado sin Refuerzo", confirmó que sí, pero aclaró un matiz importante: "puede ser
// reforzado... pero el refuerzo lo incluiríamos como una materia prima más" — por eso el nombre
// final es "Elemento Simple" (no "No Reforzado": si un elemento puntual de este tipo sí necesita
// algo de acero, se agrega como una fila más de "Otras materias primas", con cantidad digitada a
// mano, igual que un inserto — sin la derivación automática de Alambre Dulce que sí tiene
// Reforzado, porque ese % no aplicaría a un uso ocasional de acero).
function _calcularCosteoElementoSimple(c) {
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo);
  const r = c.rendimiento || {};
  const volumenUnidadM3 = r.volumenUnidadM3 || 0;
  const pesoEstimadoKg = volumenUnidadM3 * DENSIDAD_CONCRETO_KG_M3;
  const unidadesDia = r.unidadesDia || 0;

  const productoGeneraIva = _productoGeneraIvaDesdeCosteo(c);

  // Materia Prima — idéntico a Reforzado: cantidad por unidad = cantidad por m³ del Diseño ×
  // volumen real de la pieza.
  let materiaPrima = 0;
  const materiaPrimaDetalle = [];
  const m = diseno?.materiales || {};
  if (volumenUnidadM3 > 0) {
    _MATERIALES_COSTEO_PESO.forEach(k => {
      if (!((m[k] || 0) > 0)) return;
      const cantidad = (m[k] || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(m[`${k}Producto`], productoGeneraIva, _UNIDAD_RECETA_MATERIAL[k]);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: m[`${k}Producto`] || _LABEL_MAT_COSTEO[k], unidad: k === 'agua' ? 'L' : 'kg', cantidad, precio, costo, esCemento: k === 'cemento', noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === m[`${k}Producto`]) });
    });
    (m.agregados || []).forEach(a => {
      if (!((Number(a.volumen) || 0) > 0)) return;
      const cantidad = (Number(a.volumen) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || _LABEL_ROL_AGREGADO_COSTEO[a.rolBase] || a.rolBase, unidad: 'm³', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.adiciones || []).forEach(a => {
      if (!((Number(a.cantidad) || 0) > 0)) return;
      const cantidad = (Number(a.cantidad) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || 'Adición', unidad: 'kg', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.aditivos || []).forEach(a => {
      if (!((Number(a.dosis) || 0) > 0)) return;
      const cantidad = (Number(a.dosis) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva, 'g');
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || a.tipo, unidad: 'g', cantidad, precio, costo });
    });
  }
  const desperdicio = materiaPrima * ((c.pctDesperdicio || 0) / 100);

  // Otras materias primas — mismo bloque que Reforzado/Pretensado. Acá también entra cualquier
  // acero/alambre puntual que necesite un elemento de este tipo (ver comentario de arriba).
  (c.materiaPrimaExtra || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    const precio = _precioInsumoPorNombre(row.nombre, productoGeneraIva);
    const costo = (row.cantidad || 0) * precio;
    materiaPrima += costo;
    materiaPrimaDetalle.push({ nombre: row.nombre, unidad: ins ? _labelUnidadInsumo(ins.unidad) : '', cantidad: row.cantidad, precio, costo, noEncontrado: !ins });
  });

  // Mano de Obra — idéntico a Reforzado (Unidades/día ÷ Min/unidad por fila).
  let manoObra = 0;
  const manoObraDetalle = [];
  (c.manoObra || []).forEach(row => {
    const cu = CUADRILLAS_PRODUCTIVAS.find(x => x.nombre === row.nombre);
    const costoDia = cu ? _totalCuadrilla(cu).diario : 0;
    const unidadesDiaFila = _unidadesDiaDesdeMinutos(row.minutosUnidadFila) || row.unidadesDiaFila || unidadesDia;
    const costo = (cu && unidadesDiaFila > 0) ? costoDia / unidadesDiaFila : 0;
    manoObra += costo;
    manoObraDetalle.push({ nombre: row.nota ? `${row.nombre} — ${row.nota}` : row.nombre, costoDia, costo, noEncontrado: !cu });
  });
  const herramientaMenor = manoObra * ((c.pctHerramientaMenor || 0) / 100);

  // Maquinaria — idéntico a Reforzado: incluye "Amortizar en (uds)" para moldes y el Combustible
  // ACPM automático para Montacargas/Minicargador (reclasificado a Consumos, 2026-10-19 — ver
  // nota completa en `calcularCosteoProducto()`).
  let maquinaria = 0;
  const maquinariaDetalle = [];
  const _acpmManualCosteo = _tieneAcpmManualCosteo(c);
  let consumos = 0;
  const consumosDetalle = [];
  (c.maquinas || []).forEach(row => {
    const maq = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
    if (!maq) { maquinariaDetalle.push({ nombre: row.nombre, unidadUso: '', costoUnidad: 0, costo: 0, noEncontrado: true }); return; }
    const costoUnidad = (_esMaquinaMolde(maq) && row.usosAmortizarFila > 0)
      ? _costoUnidadMaquinaPorUsosFila(maq, row.usosAmortizarFila)
      : calcularCostoMaquina(maq).costoUnidad;
    let costo = 0;
    let unidadesDiaFila = 0;
    if (maq.unidadUso === 'dia') {
      unidadesDiaFila = _unidadesDiaDesdeMinutos(row.minutosUnidadFila) || row.unidadesDiaFila || unidadesDia;
      costo = unidadesDiaFila > 0 ? costoUnidad / unidadesDiaFila : 0;
    }
    else if (maq.unidadUso === 'm3' && volumenUnidadM3 > 0) costo = costoUnidad * volumenUnidadM3;
    else if (maq.unidadUso === 'ciclo') costo = costoUnidad;
    maquinaria += costo;
    maquinariaDetalle.push({ nombre: row.nombre, unidadUso: _labelUnidadUso(maq.unidadUso), costoUnidad, costo });
    const costoAcpmDia = _costoAcpmDiaMaquinaAutomatico(maq, productoGeneraIva, _acpmManualCosteo);
    if (costoAcpmDia > 0) {
      const costoAcpmUnidad = unidadesDiaFila > 0 ? costoAcpmDia / unidadesDiaFila : 0;
      consumos += costoAcpmUnidad;
      consumosDetalle.push({ nombre: `Combustible ACPM (${row.nombre})`, cantidad: null, unidad: _labelUnidadUso(maq.unidadUso), precio: costoAcpmDia, costo: costoAcpmUnidad, automatico: true });
    }
  });

  // Insumos — idéntico a Reforzado (por día → Consumos, directo → Otros, por estiba → Empaque).
  // `consumos`/`consumosDetalle` ya vienen declarados arriba, junto al loop de Maquinaria.
  let empaque = 0, otros = 0;
  const empaqueDetalle = [], otrosDetalle = [];
  (c.insumos || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    if (!ins) return;
    const costoIns = calcularCostoInsumo(ins);
    const precio = productoGeneraIva ? costoIns.costoSinIva : costoIns.valorFinal;
    if (row.reparto === 'dia') {
      if (unidadesDia > 0) { const costo = (row.cantidad * precio) / unidadesDia; consumos += costo; consumosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    } else if (row.reparto === 'directo') {
      const costo = row.cantidad * precio;
      otros += costo;
      otrosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo });
    } else {
      if (r.unidadesEstiba > 0) { const costo = (row.cantidad * precio) / r.unidadesEstiba; empaque += costo; empaqueDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    }
  });

  const totalUnidad = materiaPrima + desperdicio + manoObra + herramientaMenor + maquinaria + empaque + consumos + otros;
  const precioSugeridoLista = _precioPorMargenSobreVenta(totalUnidad, c.margenLista);
  const precioSugeridoMinimo = _precioPorMargenSobreVenta(totalUnidad, c.margenMinimo);

  return {
    volumenUnidadM3, pesoEstimadoKg, unidadesDia,
    materiaPrima, desperdicio, manoObra, herramientaMenor, maquinaria, empaque, consumos, otros, totalUnidad,
    precioSugeridoLista, precioSugeridoMinimo,
    materiaPrimaDetalle, manoObraDetalle, maquinariaDetalle, empaqueDetalle, consumosDetalle, otrosDetalle,
    // Sin Refuerzo — un Elemento Simple no lleva el cálculo automático de acero de refuerzo; si
    // necesita algo puntual, entra por "Otras materias primas" (ver arriba).
    refuerzo: 0, desperdicioRefuerzo: 0, refuerzoDetalle: [],
  };
}

// ── Pretensado (viguetas, prelosas) ──
// Se produce por "Banco de Pretensado": una cama de tensionado de largo fijo (metros lineales/
// banco) donde se tensan varios hilos de acero, se vacía concreto una sola vez, se cura, se corta
// en piezas y se destensa. Todo lo que se gasta en esa colada (mano de obra, máquinas, energía)
// se reparte entre los metros lineales que rinde el banco — por eso el costeo es "por metro
// lineal" (ml), no "por unidad/pieza" como Vibrocompactado/Reforzado (los 12 productos reales,
// 5 viguetas + 7 prelosas, ya están en el catálogo con `unidad: 'ML'`, ver js/catalogo.js).
// Grounding real: Excel "COSTOS MAESTRO 2026_V2 para subir.xlsx", pestañas BD MEZCLA PRETENSADOS
// y FICHAS NUEVAS (categoría "PRETENSADOS", 475 filas) — verificado 2026-08-16 que las fórmulas
// de abajo reproducen exacto los $ de esa ficha para los 12 productos reales.
function _calcularCosteoPretensado(c) {
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo);
  const r = c.rendimiento || {};
  const volumenUnidadM3 = r.volumenUnidadM3 || 0;
  const metrosLinealesBanco = r.metrosLinealesBanco || 0;
  const hilosBanco = r.hilosBanco || 0;
  const longitudBrutaHilo = r.longitudBrutaHilo || 0;
  const bancosDiaLinea = r.bancosDiaLinea || 0;
  const unidadesDiaLinea = bancosDiaLinea * metrosLinealesBanco;

  const productoGeneraIva = _productoGeneraIvaDesdeCosteo(c);

  // Materia Prima — idéntico criterio que Reforzado: cantidad por ml = cantidad por m³ del
  // Diseño × volumen real de concreto por ml (confirmado exacto contra el Excel).
  let materiaPrima = 0;
  const materiaPrimaDetalle = [];
  const m = diseno?.materiales || {};
  if (volumenUnidadM3 > 0) {
    _MATERIALES_COSTEO_PESO.forEach(k => {
      if (!((m[k] || 0) > 0)) return;
      const cantidad = (m[k] || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(m[`${k}Producto`], productoGeneraIva, _UNIDAD_RECETA_MATERIAL[k]);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: m[`${k}Producto`] || _LABEL_MAT_COSTEO[k], unidad: k === 'agua' ? 'L' : 'kg', cantidad, precio, costo, esCemento: k === 'cemento', noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === m[`${k}Producto`]) });
    });
    (m.agregados || []).forEach(a => {
      if (!((Number(a.volumen) || 0) > 0)) return;
      const cantidad = (Number(a.volumen) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || _LABEL_ROL_AGREGADO_COSTEO[a.rolBase] || a.rolBase, unidad: 'm³', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.adiciones || []).forEach(a => {
      if (!((Number(a.cantidad) || 0) > 0)) return;
      const cantidad = (Number(a.cantidad) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva);
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || 'Adición', unidad: 'kg', cantidad, precio, costo, noEncontrado: !INSUMOS_COSTOS.some(x => x.nombre === a.producto) });
    });
    (m.aditivos || []).forEach(a => {
      if (!((Number(a.dosis) || 0) > 0)) return;
      const cantidad = (Number(a.dosis) || 0) * volumenUnidadM3;
      const precio = _precioInsumoPorNombre(a.producto, productoGeneraIva, 'g');
      const costo = cantidad * precio;
      materiaPrima += costo;
      materiaPrimaDetalle.push({ nombre: a.producto || a.tipo, unidad: 'g', cantidad, precio, costo });
    });
  }
  // Acero de Pretensionamiento: única cantidad de refuerzo que SÍ se puede derivar de una
  // fórmula exacta (a diferencia del Acero Figurado de Reforzado, que depende del diseño de
  // cada pieza y no se puede calcular solo). Cantidad = hilos tensados en el banco × longitud
  // bruta de cada hilo (incluye colas), repartido entre los metros lineales que rinde ese banco
  // — confirmado exacto contra el Excel real (vigueta H11 2H: 27 × 101 ÷ 840 = 3,246428571). Se
  // suma a Materia Prima, no a Refuerzo aparte (a pedido del usuario, 2026-08-25: "el acero de
  // pretensionamiento también es una materia prima, que no se discrimine en el desglose") — a
  // diferencia de Reforzado, donde el Acero Figurado sí queda en su propia sección de Refuerzo
  // porque es una cantidad manual, no derivada de esta fórmula. Se suma ANTES de calcular
  // `desperdicio` (2026-10-09, decisión revisada — antes se sumaba después, a propósito, para
  // no aplicarle el % de desperdicio; el usuario confirmó que el acero SÍ debe llevar el mismo
  // desperdicio que el resto de la materia prima, igual que ya se corrigió para Acero
  // Figurado/Alambre Dulce de Reforzado). El resto del refuerzo real de Pretensado (Resorte
  // Loza, Alambre Dulce) no tiene fórmula — se carga como Insumo normal con reparto "Directo"
  // (sección 6), igual que Reforzado hace con su Desmoldante.
  const cantidadAcero = metrosLinealesBanco > 0 ? (hilosBanco * longitudBrutaHilo) / metrosLinealesBanco : 0;
  // El ítem de Costos de Referencia se elige en un <select> (`m-costeo-item-acero-pretensado`,
  // sección 3) en vez de buscarse por un nombre fijo — a pedido del usuario (2026-08-25: "no
  // está arrastrando el precio de la ventana de Costos de referencia"), porque el nombre exacto
  // "Acero 5mm Pretensionamiento" tenía que coincidir letra por letra con lo registrado ahí, y
  // si no coincidía el precio quedaba en 0 en silencio (mismo riesgo que cualquier búsqueda por
  // nombre fijo). Sin elegir nada (costeos ya guardados antes de este cambio), se sigue
  // intentando ese nombre fijo como respaldo, para no dejar en 0 lo que ya funcionaba.
  const _nombreItemAcero = r.itemAceroPretensado || 'Acero 5mm Pretensionamiento';
  const _itemAceroExiste = INSUMOS_COSTOS.some(x => x.nombre === _nombreItemAcero);
  const precioAcero = _precioInsumoPorNombre(_nombreItemAcero, productoGeneraIva);
  const costoAcero = cantidadAcero * precioAcero;
  if (cantidadAcero > 0) {
    materiaPrima += costoAcero;
    materiaPrimaDetalle.push({ nombre: 'Acero de Pretensionamiento', unidad: 'm', cantidad: cantidadAcero, precio: precioAcero, costo: costoAcero, noEncontrado: !_itemAceroExiste });
  }
  const refuerzo = 0;
  const refuerzoDetalle = [];
  // Desperdicio se calcula acá, después de sumar el Acero de Pretensionamiento a `materiaPrima`
  // (ver nota arriba) — sí incluye el acero en su base, a diferencia de "Otras materias primas"
  // (justo abajo), que sigue excluida a propósito.
  const desperdicio = materiaPrima * ((c.pctDesperdicio || 0) / 100);

  // Otras materias primas fuera del Diseño de Mezcla (insertos, placas de anclaje, espuma de
  // vacíos...) — se suman a Materia Prima DESPUÉS de `desperdicio`, para no aplicarles el % de
  // desperdicio de la mezcla (un inserto no es parte de la mezcla de concreto ni del acero).
  (c.materiaPrimaExtra || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    const precio = _precioInsumoPorNombre(row.nombre, productoGeneraIva);
    const costo = (row.cantidad || 0) * precio;
    materiaPrima += costo;
    materiaPrimaDetalle.push({ nombre: row.nombre, unidad: ins ? _labelUnidadInsumo(ins.unidad) : '', cantidad: row.cantidad, precio, costo, noEncontrado: !ins });
  });

  // Mano de Obra — cada cuadrilla real tiene su propio ritmo (Bobcat, Montacargas, Puente Grúa y
  // las cuadrillas de oficial+ayudantes NO avanzan igual de rápido; confirmado contra el Excel
  // que hasta cambia entre vigueta y prelosa para la misma cuadrilla) — por fila, "Bancos/día"
  // propio si se indica, si no hereda el de la línea. "Minutos/banco" por fila (2026-09-20) tiene
  // prioridad sobre "Días/banco" cuando se diligencia — ver _bancosDiaDesdeMinutos().
  let manoObra = 0;
  const manoObraDetalle = [];
  (c.manoObra || []).forEach(row => {
    const cu = CUADRILLAS_PRODUCTIVAS.find(x => x.nombre === row.nombre);
    const costoDia = cu ? _totalCuadrilla(cu).diario : 0;
    const bancosDiaFila = _bancosDiaDesdeMinutos(row.minutosBancoFila) || row.bancosDiaFila || bancosDiaLinea;
    const unidadesDiaFila = bancosDiaFila * metrosLinealesBanco;
    const costo = (cu && unidadesDiaFila > 0) ? costoDia / unidadesDiaFila : 0;
    manoObra += costo;
    manoObraDetalle.push({ nombre: row.nota ? `${row.nombre} — ${row.nota}` : row.nombre, costoDia, costo, noEncontrado: !cu });
  });
  const herramientaMenor = manoObra * ((c.pctHerramientaMenor || 0) / 100);

  // Maquinaria — por defecto, un uso fijo por colada (÷ metros lineales/banco: Bancos de
  // Pretensado, Moldeadora, Cortadora, Pinza Sacadora, Gato de Destensionamiento — todas se usan
  // UNA vez por banco completo, sin importar cuántos hilos tenga). Tres excepciones reales:
  // "m³" escala con el volumen de concreto (mezcladora, vibrador de aguja, igual que Reforzado);
  // "día" tiene su propio rendimiento por fila igual que Mano de Obra (Bobcat, Montacargas,
  // Puente Grúa — confirmado que su ritmo real coincide con el de su operario); y la fila con
  // "N° de hilos" diligenciado se usa una vez POR CADA hilo del ELEMENTO (no del banco completo
  // — reemplaza el checkbox "× hilo" que sí usaba los hilos del banco, 2026-08-25, a pedido del
  // usuario: caso real, Prensa de Tensionamiento — confirmado: costoUnidad × N° hilos del
  // elemento ÷ Metros lineales/banco).
  let maquinaria = 0;
  const maquinariaDetalle = [];
  const _acpmManualCosteo = _tieneAcpmManualCosteo(c);
  // Combustible ACPM — reclasificado a Consumos (2026-10-19, ver nota completa en
  // `calcularCosteoProducto()`); declarado acá, antes del loop de Maquinaria, porque el ACPM
  // automático se calcula ahí mismo.
  let consumos = 0;
  const consumosDetalle = [];
  (c.maquinas || []).forEach(row => {
    const maq = MAQUINARIA_EQUIPOS.find(x => x.nombre === row.nombre);
    if (!maq) { maquinariaDetalle.push({ nombre: row.nombre, unidadUso: '', costoUnidad: 0, costo: 0, noEncontrado: true }); return; }
    // "Amortizar en (uds)" por fila — solo para máquinas cuyo nombre contiene "molde"; ver
    // _esMaquinaMolde() y _costoUnidadMaquinaPorUsosFila().
    const costoUnidad = (_esMaquinaMolde(maq) && row.usosAmortizarFila > 0)
      ? _costoUnidadMaquinaPorUsosFila(maq, row.usosAmortizarFila)
      : calcularCostoMaquina(maq).costoUnidad;
    let costo = 0;
    let unidadesDiaFila = 0;
    if (row.numeroHilos > 0) costo = metrosLinealesBanco > 0 ? (costoUnidad * row.numeroHilos) / metrosLinealesBanco : 0;
    else if (maq.unidadUso === 'm3') costo = costoUnidad * volumenUnidadM3;
    else if (maq.unidadUso === 'dia') {
      const bancosDiaFila = row.bancosDiaFila || bancosDiaLinea;
      unidadesDiaFila = bancosDiaFila * metrosLinealesBanco;
      costo = unidadesDiaFila > 0 ? costoUnidad / unidadesDiaFila : 0;
    } else costo = metrosLinealesBanco > 0 ? costoUnidad / metrosLinealesBanco : 0;
    maquinaria += costo;
    maquinariaDetalle.push({ nombre: row.nombre, unidadUso: _labelUnidadUso(maq.unidadUso), costoUnidad, costo });
    // Combustible ACPM automático (Montacargas/Minicargador) — ver _costoAcpmDiaMaquinaAutomatico().
    // Mismo cálculo de siempre; solo cambia la categoría a la que se suma (Consumos).
    const costoAcpmDia = _costoAcpmDiaMaquinaAutomatico(maq, productoGeneraIva, _acpmManualCosteo);
    if (costoAcpmDia > 0) {
      const costoAcpmUnidad = unidadesDiaFila > 0 ? costoAcpmDia / unidadesDiaFila : 0;
      consumos += costoAcpmUnidad;
      consumosDetalle.push({ nombre: `Combustible ACPM (${row.nombre})`, cantidad: null, unidad: _labelUnidadUso(maq.unidadUso), precio: costoAcpmDia, costo: costoAcpmUnidad, automatico: true });
    }
  });

  // Insumos — mismo mecanismo ya existente (sección 6, compartida con los demás tipos):
  // "Por día" usa el rendimiento de línea (Energía, Agua, ACPM, Detergente, Ensayo de compresión,
  // Discos de corte); "Directo" para cantidades ya calculadas por ml (Resorte Loza, Alambre
  // Dulce). "Por estiba" no aplica a Pretensado (se vende por ml) pero queda disponible por si
  // algún producto puntual lo necesita. `consumos`/`consumosDetalle` ya vienen declarados
  // arriba, junto al loop de Maquinaria.
  let empaque = 0, otros = 0;
  const empaqueDetalle = [], otrosDetalle = [];
  (c.insumos || []).forEach(row => {
    const ins = INSUMOS_COSTOS.find(x => x.nombre === row.nombre);
    if (!ins) return;
    const costoIns = calcularCostoInsumo(ins);
    const precio = productoGeneraIva ? costoIns.costoSinIva : costoIns.valorFinal;
    if (row.reparto === 'dia') {
      if (unidadesDiaLinea > 0) { const costo = (row.cantidad * precio) / unidadesDiaLinea; consumos += costo; consumosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    } else if (row.reparto === 'directo') {
      const costo = row.cantidad * precio;
      otros += costo;
      otrosDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo });
    } else {
      if (r.unidadesEstiba > 0) { const costo = (row.cantidad * precio) / r.unidadesEstiba; empaque += costo; empaqueDetalle.push({ nombre: row.nombre, cantidad: row.cantidad, unidad: _labelUnidadInsumo(ins.unidad), precio, costo }); }
    }
  });

  const totalUnidad = materiaPrima + desperdicio + refuerzo + manoObra + herramientaMenor + maquinaria + empaque + consumos + otros;
  const precioSugeridoLista = _precioPorMargenSobreVenta(totalUnidad, c.margenLista);
  const precioSugeridoMinimo = _precioPorMargenSobreVenta(totalUnidad, c.margenMinimo);

  return {
    volumenUnidadM3, metrosLinealesBanco, hilosBanco, longitudBrutaHilo, bancosDiaLinea,
    materiaPrima, desperdicio, refuerzo, desperdicioRefuerzo: 0, manoObra, herramientaMenor, maquinaria, empaque, consumos, otros, totalUnidad,
    precioSugeridoLista, precioSugeridoMinimo,
    materiaPrimaDetalle, refuerzoDetalle, manoObraDetalle, maquinariaDetalle, empaqueDetalle, consumosDetalle, otrosDetalle,
  };
}

function _actualizarResumenCosteo() {
  _actualizarChipsIvaCosteo();
  const div = document.getElementById('costeo-resumen');
  if (!div) return;
  _actualizarPreviewDiseno();
  const c = _leerFormularioCosteo();
  const k = calcularCosteoProducto(c);
  const producto = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto').value);
  const esReforzado = c.tipoEstructura === 'reforzado';
  const esPretensado = c.tipoEstructura === 'pretensado';
  const esElementoSimple = c.tipoEstructura === 'elemento_simple';
  document.getElementById('costeo-calculo-vivo').innerHTML = esPretensado
    ? `<div class="fila"><span>Volumen de concreto / ml</span><span>${(k.volumenUnidadM3 || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} m³</span></div>
       <div class="fila"><span>Metros lineales / banco</span><span>${(k.metrosLinealesBanco || 0).toLocaleString('es-CO')} ml</span></div>
       <div class="fila"><span>Hilos de pretensado / banco</span><span>${(k.hilosBanco || 0).toLocaleString('es-CO')}</span></div>
       <div class="fila"><span>Días / banco (línea)</span><span>${_diasBancoTexto(k.bancosDiaLinea) || 0}</span></div>`
    : (esReforzado || esElementoSimple)
    ? `<div class="fila"><span>Volumen de concreto por unidad</span><span>${(k.volumenUnidadM3 || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} m³</span></div>
       <div class="fila sub"><span>≈ Peso equivalente (× 2450 kg/m³, solo de referencia)</span><span>${(k.pesoEstimadoKg || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })} kg</span></div>
       <div class="fila"><span>Unidades / día</span><span>${(k.unidadesDia || 0).toLocaleString('es-CO')} unidades</span></div>`
    : `<div class="fila"><span>Capacidad de bache (de la mezcladora de la línea)</span><span>${(k.capacidadCochadaM3 || 0).toLocaleString('es-CO')} m³</span></div>
       <div class="fila"><span>Unidades / día (ciclos/día × unidades/ciclo)</span><span>${(k.unidadesDia || 0).toLocaleString('es-CO')} unidades</span></div>`;
  // El régimen de IVA del PRODUCTO (ya definido en el catálogo) decide si los insumos se
  // costean con o sin IVA — ver calcularCosteoProducto()/_precioInsumoPorNombre(). Se muestra
  // aquí explícito para que no sea una regla invisible.
  const notaIva = producto
    ? (producto.iva === 'SI'
      ? '🧾 Producto <b>genera IVA</b> → insumos y materias primas costeados <b>SIN IVA</b> (descontable)'
      : '🧾 Producto <b>excluido de IVA</b> → insumos y materias primas costeados <b>CON IVA</b> (no descontable)')
    : '🧾 Selecciona un producto para saber si sus insumos se costean con o sin IVA';
  div.innerHTML = `
    <div style="font-size:11px;color:var(--gris-medio);margin-bottom:8px">${notaIva}</div>
    <div class="fila"><span>🧱 Materia Prima</span><span>${_valorConPctCosteo(k.materiaPrima, k.totalUnidad)}</span></div>
    <div class="fila sub"><span>+ Desperdicio (${c.pctDesperdicio}%)</span><span>${_valorConPctCosteo(k.desperdicio, k.totalUnidad)}</span></div>
    ${k.refuerzo > 0 ? `<div class="fila"><span>🔩 Refuerzo${esPretensado ? ' (Acero de Pretensionamiento)' : ' (Acero + Alambre)'}</span><span>${_valorConPctCosteo(k.refuerzo, k.totalUnidad)}</span></div>
    ${k.desperdicioRefuerzo > 0 ? `<div class="fila sub"><span>+ Desperdicio (${c.pctDesperdicio}%)</span><span>${_valorConPctCosteo(k.desperdicioRefuerzo, k.totalUnidad)}</span></div>` : ''}` : ''}
    <div class="fila"><span>👷 Mano de Obra</span><span>${_valorConPctCosteo(k.manoObra, k.totalUnidad)}</span></div>
    <div class="fila sub"><span>+ Herramienta Menor (${c.pctHerramientaMenor}%)</span><span>${_valorConPctCosteo(k.herramientaMenor, k.totalUnidad)}</span></div>
    <div class="fila"><span>🔧 Maquinaria</span><span>${_valorConPctCosteo(k.maquinaria, k.totalUnidad)}</span></div>
    <div class="fila"><span>📦 Insumos de empaque</span><span>${_valorConPctCosteo(k.empaque, k.totalUnidad)}</span></div>
    <div class="fila"><span>⚡ Consumos (energía/agua/combustible)</span><span>${_valorConPctCosteo(k.consumos, k.totalUnidad)}</span></div>
    ${k.otros > 0 ? `<div class="fila"><span>📎 Otros insumos</span><span>${_valorConPctCosteo(k.otros, k.totalUnidad)}</span></div>` : ''}
    <div class="fila fila-total"><span>Costo total por unidad</span><span>${_fmtCosteoProd(k.totalUnidad)}</span></div>`;
  // Desglose línea-por-línea (cada material, cada máquina, cada cuadrilla, cada insumo) —
  // mismo bloque que el consolidado (➕), pero aquí en vivo mientras se arma el costeo, para
  // no tener que guardar y salir a revisar precios/cantidades (2026-08-03, a pedido del usuario).
  const divDetalle = document.getElementById('costeo-resumen-detalle');
  if (divDetalle) divDetalle.innerHTML = _seccionesDetalleCosteo(c, k);
  _pintarPrecioSugerido('costeo-precio-sugerido', c, k, producto);
}

// Volumen de concreto de la pieza (m³) — para el indicador "$/m³" de abajo. Reforzado,
// Pretensado y Elemento Simple ya lo tienen como dato directo del formulario (`k.volumenUnidadM3`
// — en Pretensado es "por ml", pero como su precio también se sugiere por ml, la razón
// precio÷volumen sigue dando $/m³ real, el "ml" se cancela). Vibrocompactado no tiene ese campo
// — se deriva de la capacidad de la cochada de la mezcladora (m³) ÷ Unidades/Bache (cuántas
// unidades rinde una mezclada completa), el mismo criterio con el que ya se costea su Materia
// Prima (2026-09-21, a pedido del usuario: "un indicador de precio por metro cúbico, que no es
// más que dividir el precio de venta entre el volumen de concreto de la pieza").
function _volumenUnidadM3Costeo(c, k) {
  if (c.tipoEstructura === 'reforzado' || c.tipoEstructura === 'pretensado' || c.tipoEstructura === 'elemento_simple') return k.volumenUnidadM3 || 0;
  return (k.unidadesBache > 0) ? (k.capacidadCochadaM3 || 0) / k.unidadesBache : 0;
}

// Precio sugerido (costo + margen) vs. precio actual del catálogo — mismo bloque se
// reutiliza en el modal de edición y en el consolidado de solo lectura.
function _pintarPrecioSugerido(divId, c, k, producto) {
  const div = document.getElementById(divId);
  if (!div) return;
  const volumenM3 = _volumenUnidadM3Costeo(c, k);
  const porM3 = (valor) => (volumenM3 > 0 && valor) ? _fmt(valor / volumenM3) : '—';
  div.innerHTML = `
    <div class="fila"><span>Precio sugerido — Lista (margen ${c.margenLista}%)</span><span>${_fmt(k.precioSugeridoLista)}</span></div>
    <div class="fila sub"><span>Precio actual en catálogo — Lista</span><span>${producto ? _fmt(producto.lista) : '—'}</span></div>
    <div class="fila" style="border-top:1px dashed var(--gris-borde);margin-top:6px;padding-top:8px"><span>Precio sugerido — Mínimo (margen ${c.margenMinimo}%)</span><span>${_fmt(k.precioSugeridoMinimo)}</span></div>
    <div class="fila sub"><span>Precio actual en catálogo — Mínimo</span><span>${producto ? _fmt(producto.minimo) : '—'}</span></div>
    <div class="fila" style="border-top:1px dashed var(--gris-borde);margin-top:6px;padding-top:8px"><span>💧 $/m³ — Lista sugerido</span><span>${porM3(k.precioSugeridoLista)}</span></div>
    <div class="fila sub"><span>$/m³ — Mínimo sugerido</span><span>${porM3(k.precioSugeridoMinimo)}</span></div>`;
}

// Único punto que escribe en el catálogo — siempre con confirmación explícita mostrando
// el antes/después (2026-08-02, a pedido del usuario: "sugerido + aplicar manual", nunca
// automático, porque esto cambia precios que ven los clientes en cotizaciones nuevas).
function _aplicarPreciosCatalogo(codigo, nuevoLista, nuevoMinimo) {
  const producto = CATALOGO.find(p => p.codigo === codigo);
  if (!producto) { alert('Producto no encontrado en el catálogo.'); return; }
  nuevoLista = Math.round(nuevoLista);
  nuevoMinimo = Math.round(nuevoMinimo);
  const ok = confirm(`¿Actualizar los precios de "${producto.nombre}" en el catálogo?\n\nPrecio Lista: ${_fmt(producto.lista)} → ${_fmt(nuevoLista)}\nPrecio Mínimo: ${_fmt(producto.minimo)} → ${_fmt(nuevoMinimo)}\n\nEsto afecta las cotizaciones nuevas de inmediato.`);
  if (!ok) return;
  // Una sola escritura con los dos campos (2026-10-27, ver nota junto a
  // `_actualizarPreciosProducto()` en catalogo.js) — dos `actualizarPrecioProducto()` seguidas
  // acá mismo eran la causa real del bug "solo me arrastra Lista, no Mínimo".
  _actualizarPreciosProducto(codigo, nuevoLista, nuevoMinimo);
  alert('Precios actualizados en el catálogo.');
}

function aplicarPreciosCatalogoCosteo() {
  const producto = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto').value);
  if (!producto) { alert('Selecciona un producto válido primero.'); return; }
  const c = _leerFormularioCosteo();
  const k = calcularCosteoProducto(c);
  _aplicarPreciosCatalogo(producto.codigo, k.precioSugeridoLista, k.precioSugeridoMinimo);
  _actualizarResumenCosteo();
}

function aplicarPreciosCatalogoDesdeDetalle(codigo) {
  const c = COSTEO_PRODUCTOS.find(x => x.productoCodigo === codigo);
  if (!c) return;
  const k = calcularCosteoProducto(c);
  _aplicarPreciosCatalogo(c.productoCodigo, k.precioSugeridoLista, k.precioSugeridoMinimo);
  abrirDetalleCosteoProducto(codigo);
}

// ── Impacto en el catálogo cuando cambia un insumo/máquina/cuadrilla/nivel salarial/diseño ──
// (2026-08-02, a pedido del usuario: el precio de venta SÍ debe seguir el costo real de
// inmediato en vez de quedar "atrasado" hasta que alguien entre producto por producto — pero
// mostrando antes una aprobación con el impacto real, porque un insumo compartido como el
// cemento puede mover el precio de decenas de productos a la vez. Las cotizaciones YA
// guardadas no se ven afectadas: cada ítem de una cotización copia el precio en el momento
// de agregarse al carrito (ver `precio: prod.lista` en cotizador.js) — esto solo cambia el
// precio de catálogo que verán las cotizaciones NUEVAS de aquí en adelante.
let _impactoPreciosActual = [];

// `filtro(c)` acota a los costeos que de verdad dependen de lo que se acaba de guardar — sin
// esto, cualquier costeo que ya estuviera desincronizado del catálogo por OTRO motivo (ej. un
// precio de catálogo cargado a mano en la semilla, distinto del costo real) aparecía como si lo
// hubiera causado el cambio actual, aunque no tuviera ninguna relación (bug real, reportado
// 2026-08-19: guardar un Diseño de Mezcla nuevo, sin usar todavía en ningún producto, mostraba
// "2 productos cambian de precio" de otros productos sin relación). Si no se pasa `filtro`, se
// revisan todos — usarlo siempre que se sepa qué costeos pueden verse afectados de verdad.
function _costeosAfectadosPorCambio(filtro) {
  return COSTEO_PRODUCTOS.filter(c => !filtro || filtro(c)).map(c => {
    const producto = CATALOGO.find(p => p.codigo === c.productoCodigo);
    if (!producto) return null;
    const k = calcularCosteoProducto(c);
    const listaNueva = Math.round(k.precioSugeridoLista);
    const minimoNueva = Math.round(k.precioSugeridoMinimo);
    if (listaNueva === (producto.lista || 0) && minimoNueva === (producto.minimo || 0)) return null;
    return { codigo: c.productoCodigo, nombre: c.productoNombre, listaActual: producto.lista || 0, listaNueva, minimoActual: producto.minimo || 0, minimoNueva };
  }).filter(Boolean);
}

// Un costeo "usa" un insumo si aparece directo en su tabla de Insumos, en su lista de Otras
// Materias Primas (Pretensado), indirecto vía el Diseño de Mezcla que tiene asignado
// (Cemento/Agua/Agregados/Adiciones/Aditivos), o vía los insumos de Refuerzo (Acero
// Figurado/Alambre Dulce, hardcodeados en Reforzado; el Acero de Pretensionamiento de
// Pretensado ya no es hardcodeado, se elige en `rendimiento.itemAceroPretensado` — ver
// _calcularCosteoReforzado()/_calcularCosteoPretensado()).
// `nombres` es un arreglo porque un insumo renombrado hay que buscarlo por el nombre nuevo Y el
// anterior (los costeos ya guardados todavía referencian el nombre viejo hasta que alguien los
// vuelva a guardar).
function _costeoUsaInsumo(c, nombres) {
  if ((c.insumos || []).some(r => nombres.includes(r.nombre))) return true;
  if ((c.materiaPrimaExtra || []).some(r => nombres.includes(r.nombre))) return true;
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo);
  const m = diseno?.materiales || {};
  if (nombres.includes(m.cementoProducto) || nombres.includes(m.aguaProducto)) return true;
  if ((m.agregados || []).some(a => nombres.includes(a.producto))) return true;
  if ((m.adiciones || []).some(a => nombres.includes(a.producto))) return true;
  if ((m.aditivos || []).some(a => nombres.includes(a.producto))) return true;
  if (c.tipoEstructura === 'reforzado' && (nombres.includes('Acero Figurado') || nombres.includes('Alambre Dulce'))) return true;
  if (c.tipoEstructura === 'pretensado' && nombres.includes(c.rendimiento?.itemAceroPretensado || 'Acero 5mm Pretensionamiento')) return true;
  return false;
}

// Se llama al final de cada guardarX() que pueda mover un costo (insumo, máquina, cuadrilla,
// nivel salarial, diseño de mezcla) — si ningún costeo cambió de precio no muestra nada.
function _revisarImpactoPrecios(origenLabel, filtro) {
  const afectados = _costeosAfectadosPorCambio(filtro);
  if (!afectados.length) return;
  _impactoPreciosActual = afectados;
  document.getElementById('impacto-precios-origen').textContent = origenLabel;
  document.getElementById('impacto-precios-count').textContent = afectados.length;
  document.getElementById('impacto-precios-body').innerHTML = afectados.map(a => `
    <tr>
      <td style="font-weight:600">${_esc(a.nombre)}</td>
      <td style="text-align:right;white-space:nowrap">${_fmt(a.listaActual)} → <b style="color:var(--azul)">${_fmt(a.listaNueva)}</b></td>
      <td style="text-align:right;white-space:nowrap">${_fmt(a.minimoActual)} → <b style="color:var(--azul)">${_fmt(a.minimoNueva)}</b></td>
    </tr>`).join('');
  document.getElementById('modal-impacto-precios').classList.add('abierto');
}

function confirmarImpactoPrecios() {
  // Una sola escritura por producto (2026-10-27, mismo motivo que `_aplicarPreciosCatalogo()`
  // más arriba — ver nota junto a `_actualizarPreciosProducto()` en catalogo.js).
  _impactoPreciosActual.forEach(a => {
    _actualizarPreciosProducto(a.codigo, a.listaNueva, a.minimoNueva);
  });
  const n = _impactoPreciosActual.length;
  _impactoPreciosActual = [];
  cerrarModal('modal-impacto-precios');
  alert(`Se actualizaron los precios de ${n} producto${n === 1 ? '' : 's'} en el catálogo. Las cotizaciones ya guardadas no cambian — solo las nuevas de aquí en adelante.`);
}

function cancelarImpactoPrecios() {
  _impactoPreciosActual = [];
  cerrarModal('modal-impacto-precios');
}

// ── Lista principal ──
// Celdas comunes a una fila de Costeo de Producto, iguales en la tabla principal y en la de
// ocultos — solo cambia si trae o no la columna de arrastre (reordenar manual no aplica a un
// costeo oculto, ver renderCosteoProductos()).
function _celdasFilaCosteoProducto(c) {
  const k = calcularCosteoProducto(c);
  const tipo = TIPOS_ESTRUCTURA_COSTEO[c.tipoEstructura] || TIPOS_ESTRUCTURA_COSTEO.vibrocompactado;
  const nombreEsc = _escNombreOnclick(c.productoCodigo);
  // Precio/Unidad = precio de lista ACTUAL del catálogo (`producto.lista`), no el "precio
  // sugerido" del costeo (`k.precioSugeridoLista`) — son el mismo número la mayoría del
  // tiempo (ver "Impacto en precios" más abajo, que los mantiene sincronizados), pero el de
  // catálogo es el que de verdad se cotiza; si todavía no se ha aprobado el último impacto de
  // un cambio de costo, pueden estar temporalmente desalineados, y el de catálogo es el real.
  const productoCat = CATALOGO.find(p => p.codigo === c.productoCodigo);
  return `
    <td style="font-weight:600">${_esc(c.productoNombre)}</td>
    <td><span class="badge-tipo" style="display:inline-block;padding:2px 9px;border-radius:12px;font-size:11px;font-weight:600;background:${tipo.bg};color:${tipo.fg}">${tipo.label}</span></td>
    <td style="text-align:right;font-weight:700;color:var(--azul)">${_fmtCosteoProd(k.totalUnidad)}</td>
    <td style="text-align:right;font-weight:700;color:var(--verde)">${productoCat ? _fmtCosteoProd(productoCat.lista) : '<span style="color:var(--rojo);font-weight:600;font-size:11px">no encontrado</span>'}</td>
    <td style="font-size:12px;color:var(--gris-medio)">${_esc(c.disenoMezclaCodigo) || '—'}</td>
    <td style="font-size:12px;color:var(--gris-medio)">${c._modificado ? new Date(c._modificado).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
    <td>
      <div class="flex-gap">
        <button class="btn btn-secundario btn-xs" onclick="abrirDetalleCosteoProducto('${nombreEsc}')" title="Ver consolidado">➕</button>
        <button class="btn btn-primario btn-xs" onclick="editarCosteoProducto('${nombreEsc}')">✏️</button>
        <button class="btn btn-secundario btn-xs" onclick="duplicarCosteoProducto('${nombreEsc}')" title="Duplicar como base de un costeo nuevo">📋</button>
        <button class="btn btn-rojo btn-xs" onclick="eliminarCosteoProducto('${nombreEsc}')">🗑️</button>
      </div>
    </td>`;
}

function renderCosteoProductos() {
  const tbody = document.getElementById('costeo-producto-body');
  const tbodyOcultos = document.getElementById('costeo-producto-ocultos-body');
  if (!tbody) return;
  const q = (document.getElementById('costeo-producto-buscador')?.value || '').toLowerCase();
  const fTipo = document.getElementById('costeo-producto-filtro-tipo')?.value || '';
  let data = [...COSTEO_PRODUCTOS];
  if (q) data = data.filter(c => (c.productoCodigo + ' ' + c.productoNombre).toLowerCase().includes(q));
  if (fTipo) data = data.filter(c => c.tipoEstructura === fTipo);
  // Orden manual (2026-08-21, a pedido del usuario, reemplaza el alfabético de antes) — se
  // aplica DESPUÉS del filtro de búsqueda/tipo, así que buscar/filtrar sigue funcionando igual.
  // COSTEO_PRODUCTOS ya llega ordenado por `orden` (_normalizarOrdenLista(), ver
  // js/datos-realtime.js) — Productos (js/catalogo.js, _ordenCosteo) hereda este mismo orden
  // porque lee directo del arreglo global, sin volver a ordenar por su cuenta.
  data.sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  // Discriminar los costeos de productos OCULTOS (2026-10-11, a pedido del usuario) — el
  // producto asociado quedó inactivo en el Catálogo (`activo:false`, ya sea descontinuado u
  // "Oculto — No de línea") y se saca a su propia tabla al final de la pantalla, en vez de
  // mezclarlo con los costeos de productos que sí se siguen cotizando hoy. Un costeo cuyo
  // producto ya no existe en el Catálogo (caso raro, producto borrado) se queda en la tabla
  // principal tal como ya mostraba — acá solo se discrimina por estar OCULTO, no por faltar.
  const esOculto = (c) => CATALOGO.find(p => p.codigo === c.productoCodigo)?.activo === false;
  const visibles = data.filter(c => !esOculto(c));
  const ocultos = data.filter(esOculto);

  if (!visibles.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-state"><div class="icono">🏗️</div><div>No hay costeos de producto registrados.</div></td></tr>`;
  } else {
    tbody.innerHTML = visibles.map(c => {
      const nombreEsc = _escNombreOnclick(c.productoCodigo);
      return `<tr ondragover="permitirSoltarCosteoProducto(event)" ondragleave="quitarResaltadoSoltarCosteoProducto(event)" ondrop="soltarCosteoProductoSobreCosteoProducto(event,'${nombreEsc}')">
        <td style="text-align:center"><span class="drag-handle" draggable="true" ondragstart="iniciarArrastreCosteoProducto(event,'${nombreEsc}')" ondragend="terminarArrastreCosteoProducto(event)" title="Arrastra para reordenar">☰</span></td>
        ${_celdasFilaCosteoProducto(c)}
      </tr>`;
    }).join('');
  }

  if (tbodyOcultos) {
    tbodyOcultos.innerHTML = !ocultos.length
      ? `<tr><td colspan="7" class="empty-state"><div class="icono">🚫</div><div>No hay costeos de productos ocultos.</div></td></tr>`
      : ocultos.map(c => `<tr style="opacity:.7">${_celdasFilaCosteoProducto(c)}</tr>`).join('');
  }
}

function _filtrarCosteoProductos() { renderCosteoProductos(); }

// ── Reordenar por arrastre (mismo patrón que Logística, ver js/config.js) — opera sobre
// COSTEO_PRODUCTOS completo, no la vista filtrada `data`, así que sigue siendo consistente
// aunque haya un buscador/filtro de tipo activo en ese momento. ──
let _costeoProductoArrastradoCodigo = null;
function iniciarArrastreCosteoProducto(event, codigo) {
  _costeoProductoArrastradoCodigo = codigo;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', codigo);
  event.currentTarget.closest('tr')?.classList.add('fila-arrastrando');
}
function terminarArrastreCosteoProducto(event) {
  event.currentTarget.closest('tr')?.classList.remove('fila-arrastrando');
  _costeoProductoArrastradoCodigo = null;
}
function permitirSoltarCosteoProducto(event) {
  if (!_costeoProductoArrastradoCodigo) return;
  event.preventDefault();
  event.currentTarget.classList.add('fila-dragover');
}
function quitarResaltadoSoltarCosteoProducto(event) {
  event.currentTarget.classList.remove('fila-dragover');
}
function soltarCosteoProductoSobreCosteoProducto(event, codigoDestino) {
  event.preventDefault();
  event.currentTarget.classList.remove('fila-dragover');
  if (!_costeoProductoArrastradoCodigo) return;
  const origen = _costeoProductoArrastradoCodigo;
  _costeoProductoArrastradoCodigo = null;
  const resultado = _reordenarPorArrastre(COSTEO_PRODUCTOS, origen, codigoDestino, x => x.productoCodigo,
    c => sb.from('costeo_productos').upsert({ producto_codigo: c.productoCodigo, datos: c, modificado: new Date().toISOString() }, { onConflict: 'producto_codigo' })
      .then(({ error }) => { if (error) console.error('Error guardando orden de costeo de producto:', error.message); }));
  renderCosteoProductos();
  return resultado;
}

function abrirModalCosteoProducto() {
  document.getElementById('m-costeo-producto-codigo-anterior').value = '';
  document.getElementById('modal-costeo-producto-titulo').textContent = '🏗️ Nuevo Costeo de Producto';
  document.getElementById('m-costeo-producto').value = '';
  document.getElementById('m-costeo-iva-nuevo').value = 'NO';
  _actualizarChipsIvaCosteo();
  poblarSelectDisenos('m-costeo-diseno');
  document.getElementById('m-costeo-peso-unidad').value = '';
  document.getElementById('m-costeo-ciclos-dia').value = '';
  document.getElementById('m-costeo-unidades-ciclo').value = '';
  document.getElementById('m-costeo-unidades-bache').value = '';
  document.getElementById('m-costeo-unidades-estiba').value = '';
  document.getElementById('m-costeo-volumen-unidad').value = '';
  document.getElementById('m-costeo-unidades-dia-reforzado').value = '';
  document.getElementById('m-costeo-volumen-unidad-simple').value = '';
  document.getElementById('m-costeo-unidades-dia-simple').value = '';
  document.getElementById('m-costeo-acero-kg').value = '';
  document.getElementById('m-costeo-pct-alambre').value = 2;
  _despieceAceroActual = [];
  _sincronizarCampoAceroDespiece();
  document.getElementById('m-costeo-volumen-unidad-pretensado').value = '';
  document.getElementById('m-costeo-metros-banco').value = '';
  document.getElementById('m-costeo-hilos-banco').value = '';
  document.getElementById('m-costeo-longitud-hilo').value = '';
  document.getElementById('m-costeo-bancos-dia').value = '';
  document.getElementById('m-costeo-item-acero-pretensado').innerHTML = _opcionesAceroPretensadoCosteo('');
  document.getElementById('m-costeo-pct-desperdicio').value = 4;
  document.getElementById('m-costeo-pct-herramienta').value = 2;
  document.getElementById('m-costeo-margen-lista').value = 30;
  document.getElementById('m-costeo-margen-minimo').value = 15;
  _maquinasCosteoActual = [];
  _manoObraCosteoActual = [];
  _insumosCosteoActual = [];
  _materiaPrimaExtraCosteoActual = [];
  renderMaquinasCosteo();
  renderManoObraCosteo();
  renderInsumosCosteo();
  renderMateriaPrimaExtraCosteo();
  document.getElementById('costeo-producto-sugerencias').style.display = 'none';
  _elegirTipoEstructuraCosteo(''); // sin tipo elegido todavía — oculta las secciones 2-8
  document.getElementById('modal-costeo-producto').classList.add('abierto');
}

function editarCosteoProducto(codigo) {
  const c = COSTEO_PRODUCTOS.find(x => x.productoCodigo === codigo);
  if (!c) return;
  document.getElementById('m-costeo-producto-codigo-anterior').value = c.productoCodigo;
  document.getElementById('modal-costeo-producto-titulo').textContent = `✏️ Editar Costeo — ${c.productoNombre}`;
  document.getElementById('costeo-producto-sugerencias').style.display = 'none';
  document.getElementById('m-costeo-producto').value = c.productoCodigo + ' — ' + c.productoNombre;
  poblarSelectDisenos('m-costeo-diseno');
  agregarOpcionSiNoExiste('m-costeo-diseno', c.disenoMezclaCodigo);
  document.getElementById('m-costeo-diseno').value = c.disenoMezclaCodigo || '';
  const r = c.rendimiento || {};
  document.getElementById('m-costeo-peso-unidad').value = r.pesoUnidadKg || '';
  document.getElementById('m-costeo-ciclos-dia').value = r.ciclosDia || '';
  document.getElementById('m-costeo-unidades-ciclo').value = r.unidadesCiclo || '';
  document.getElementById('m-costeo-unidades-bache').value = r.unidadesBache || '';
  document.getElementById('m-costeo-unidades-estiba').value = r.unidadesEstiba || '';
  document.getElementById('m-costeo-volumen-unidad').value = r.volumenUnidadM3 || '';
  document.getElementById('m-costeo-unidades-dia-reforzado').value = r.unidadesDia || '';
  document.getElementById('m-costeo-volumen-unidad-simple').value = r.volumenUnidadM3 || '';
  document.getElementById('m-costeo-unidades-dia-simple').value = r.unidadesDia || '';
  document.getElementById('m-costeo-acero-kg').value = r.aceroKgUnidad || '';
  document.getElementById('m-costeo-pct-alambre').value = r.pctAlambre ?? 2;
  _despieceAceroActual = JSON.parse(JSON.stringify(r.despieceAcero || []));
  _sincronizarCampoAceroDespiece();
  document.getElementById('m-costeo-volumen-unidad-pretensado').value = r.volumenUnidadM3 || '';
  document.getElementById('m-costeo-metros-banco').value = r.metrosLinealesBanco || '';
  document.getElementById('m-costeo-hilos-banco').value = r.hilosBanco || '';
  document.getElementById('m-costeo-longitud-hilo').value = r.longitudBrutaHilo || '';
  document.getElementById('m-costeo-bancos-dia').value = _diasBancoTexto(r.bancosDiaLinea);
  document.getElementById('m-costeo-item-acero-pretensado').innerHTML = _opcionesAceroPretensadoCosteo(r.itemAceroPretensado || '');
  document.getElementById('m-costeo-pct-desperdicio').value = c.pctDesperdicio || 0;
  document.getElementById('m-costeo-pct-herramienta').value = c.pctHerramientaMenor || 0;
  document.getElementById('m-costeo-margen-lista').value = c.margenLista ?? 30;
  document.getElementById('m-costeo-margen-minimo').value = c.margenMinimo ?? 15;
  _maquinasCosteoActual = JSON.parse(JSON.stringify(c.maquinas || []));
  _manoObraCosteoActual = JSON.parse(JSON.stringify(c.manoObra || []));
  _insumosCosteoActual = JSON.parse(JSON.stringify(c.insumos || []));
  _materiaPrimaExtraCosteoActual = JSON.parse(JSON.stringify(c.materiaPrimaExtra || []));
  renderMaquinasCosteo();
  renderManoObraCosteo();
  renderInsumosCosteo();
  renderMateriaPrimaExtraCosteo();
  _elegirTipoEstructuraCosteo(c.tipoEstructura || 'vibrocompactado');
  document.getElementById('modal-costeo-producto').classList.add('abierto');
}

// Muchos productos comparten la misma estructura de costeo (mismas máquinas, misma mano de
// obra, mismos insumos) y solo cambian rendimiento/cantidades — "Duplicar" evita rearmar todo
// desde cero (2026-08-21, a pedido del usuario). Reutiliza TODO el prellenado de campos de
// editarCosteoProducto() (para no duplicar esa lógica) y solo corrige lo que lo distingue de
// una edición real: el producto de destino queda vacío (obligatorio elegir uno nuevo — el
// desplegable ya excluye productos con costeo, así que ni siquiera se puede duplicar encima
// del mismo producto de origen) y `codigo-anterior` queda vacío, para que guardarCosteoProducto()
// cree un registro NUEVO en vez de reemplazar el de origen (ver ese `if` más abajo).
function duplicarCosteoProducto(codigo) {
  const c = COSTEO_PRODUCTOS.find(x => x.productoCodigo === codigo);
  if (!c) return;
  editarCosteoProducto(codigo);
  // El producto de origen ya no queda resuelto (el campo se vacía abajo), así que el régimen de
  // IVA se precarga con el que tenía ese producto — punto de partida razonable para el producto
  // nuevo, igual que el resto de los datos generales que "Duplicar" ya copia.
  const productoOrigen = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto').value);
  document.getElementById('m-costeo-iva-nuevo').value = productoOrigen?.iva === 'SI' ? 'SI' : 'NO';
  document.getElementById('m-costeo-producto-codigo-anterior').value = '';
  document.getElementById('m-costeo-producto').value = '';
  document.getElementById('modal-costeo-producto-titulo').textContent = `🏗️ Nuevo Costeo de Producto (basado en ${c.productoNombre})`;
  document.getElementById('costeo-producto-sugerencias').style.display = 'none';
  // editarCosteoProducto() ya recalculó la vista en vivo con el producto de origen todavía
  // puesto — se vuelve a calcular ahora que el campo Producto quedó vacío, para que el aviso
  // de IVA y el resumen reflejen de una que falta elegir el producto nuevo.
  _actualizarResumenCosteo();
}

function guardarCosteoProducto() {
  const producto = _productoDesdeTextoCosteo(document.getElementById('m-costeo-producto').value);
  if (!producto) { alert('Selecciona un producto válido del catálogo (busca por código o nombre).'); return; }
  const tipoElegido = document.getElementById('m-costeo-tipo').value;
  if (!['vibrocompactado', 'reforzado', 'pretensado', 'elemento_simple'].includes(tipoElegido)) { alert('Elige el tipo de estructura (por ahora solo Vibrocompactado, Reforzado, Pretensado y Elemento Simple están disponibles).'); return; }
  if (!document.getElementById('m-costeo-diseno').value) { alert('Selecciona un Diseño de Mezcla.'); return; }
  const c = _leerFormularioCosteo();
  c.productoCodigo = producto.codigo;
  c.productoNombre = producto.nombre;
  const codigoAnterior = document.getElementById('m-costeo-producto-codigo-anterior').value;
  const guardarEnSupabase = () => {
    sb.from('costeo_productos').upsert({ producto_codigo: c.productoCodigo, datos: c, modificado: new Date().toISOString() }, { onConflict: 'producto_codigo' })
      .then(({ error }) => { if (error) console.error('Error guardando costeo de producto:', error.message); });
  };
  if (codigoAnterior && codigoAnterior !== c.productoCodigo) {
    // Cambió el producto: borrar el registro viejo e insertar el nuevo (mismo patrón que Maquinaria/Clases Salariales).
    const idx = COSTEO_PRODUCTOS.findIndex(x => x.productoCodigo === codigoAnterior);
    // Conservar el `orden` del registro que se reemplaza (2026-10-31, a pedido del usuario: "no
    // lo mandemos al final de la lista... dejemoslo en el orden que estaba") — _leerFormularioCosteo()
    // no trae `orden` (no es un campo del formulario), así que sin esto se perdía el orden
    // manual (arrastrado con el ☰) cada vez que se editaba un costeo.
    if (idx >= 0) { c.orden = COSTEO_PRODUCTOS[idx].orden; COSTEO_PRODUCTOS[idx] = c; } else COSTEO_PRODUCTOS.push(c);
    sb.from('costeo_productos').delete().eq('producto_codigo', codigoAnterior).then(guardarEnSupabase);
  } else {
    const idx = COSTEO_PRODUCTOS.findIndex(x => x.productoCodigo === c.productoCodigo);
    if (idx >= 0) { c.orden = COSTEO_PRODUCTOS[idx].orden; COSTEO_PRODUCTOS[idx] = c; } else COSTEO_PRODUCTOS.push(c);
    guardarEnSupabase();
  }
  cerrarModal('modal-costeo-producto');
  renderCosteoProductos();
}

// Compartido con el "Resolver duplicados" de Productos — borra un costeo sin pedir
// confirmación individual, porque ese flujo ya tiene su propia confirmación agregada.
function _borrarCosteoProductoDB(codigo) {
  COSTEO_PRODUCTOS = COSTEO_PRODUCTOS.filter(x => x.productoCodigo !== codigo);
  return sb.from('costeo_productos').delete().eq('producto_codigo', codigo);
}

function eliminarCosteoProducto(codigo) {
  const c = COSTEO_PRODUCTOS.find(x => x.productoCodigo === codigo);
  if (!c || !confirm(`¿Eliminar el costeo de "${c.productoNombre}"?`)) return;
  // No se usa _borrarCosteoProductoDB() acá a propósito — esa función borra local Y remoto de
  // una sola vez (la sigue usando "Resolver duplicados" tal cual, sin tocarla), pero acá hace
  // falta separar las dos cosas: quitarlo de la pantalla ya mismo, y solo mandar el DELETE real
  // a Supabase si nadie alcanza a deshacer.
  const idx = COSTEO_PRODUCTOS.findIndex(x => x.productoCodigo === codigo);
  COSTEO_PRODUCTOS = COSTEO_PRODUCTOS.filter(x => x.productoCodigo !== codigo);
  renderCosteoProductos();
  _ofrecerDeshacer(`🗑️ Costeo de "${c.productoNombre}" eliminado`,
    () => { sb.from('costeo_productos').delete().eq('producto_codigo', codigo).then(({ error }) => { if (error) console.error('Error eliminando costeo de producto:', error.message); }); },
    () => { COSTEO_PRODUCTOS.splice(Math.min(idx, COSTEO_PRODUCTOS.length), 0, c); renderCosteoProductos(); }
  );
}

// % que representa un costo frente al costo total por unidad del producto (2026-08-04, a
// pedido del usuario, para ver de un vistazo qué insumos pesan más en el costo).
function _pctCosteoProd(costo, totalUnidad) {
  if (!totalUnidad) return '—';
  return ((costo || 0) / totalUnidad * 100).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
}
// Valor en pesos + su % del costo total, en una sola celda — para el resumen "Costo por unidad"
// (sección 7, sin un `type="number"` de por medio: solo lectura) (2026-10-14, a pedido del
// usuario: "incluyamos el porcentaje del costo total de cada uno de los capítulos, tal como lo
// tienen detallados los capítulos como tal" — cada línea del resumen ya tiene su % calculado en
// la tabla de detalle de esa misma categoría más abajo; acá se muestra el mismo número, solo que
// de un vistazo, sin tener que bajar a buscarlo).
function _valorConPctCosteo(valor, totalUnidad) {
  return `${_fmtCosteoProd(valor)} <span style="color:var(--gris-medio);font-size:10.5px;font-weight:400">(${_pctCosteoProd(valor, totalUnidad)})</span>`;
}

// Fila de una tabla de detalle del consolidado: Nombre | Cantidad (con unidad) | Precio | Costo | % del costo total.
// La columna "Valor/Unidad" (antes "Precio", 2026-08-25 a pedido del usuario: "pon VALOR/UNIDAD
// como lo tienes en las filas editables") ahora muestra el precio CON su unidad al lado (ej.
// "$642,60/kg"), igual que ya lo hacía la fila editable de Insumos (`renderInsumosCosteo()`,
// `_fmtRef(...) + '/' + _labelUnidadInsumo(...)`)  — antes solo mostraba el número, sin decir
// de qué unidad, distinto de cómo ya se veía en la fila editable.
function _filaDetalleCosteo(nombre, cantidad, unidad, precio, costo, noEncontrado, totalUnidad) {
  const nombreHtml = noEncontrado ? `${_esc(nombre)} <span style="color:var(--rojo);font-size:11px">(ya no existe)</span>` : _esc(nombre);
  return `<tr>
    <td>${nombreHtml}</td>
    <td style="text-align:right;color:var(--gris-medio)">${cantidad != null ? cantidad.toLocaleString('es-CO', { maximumFractionDigits: 4 }) + (unidad ? ' ' + _esc(unidad) : '') : '—'}</td>
    <td style="text-align:right;color:var(--gris-medio)">${precio != null ? _fmtCosteoProd(precio) + (unidad ? '/' + _esc(unidad) : '') : '—'}</td>
    <td style="text-align:right;font-weight:700">${_fmtCosteoProd(costo)}</td>
    <td style="text-align:right;color:var(--gris-medio);font-size:12px">${_pctCosteoProd(costo, totalUnidad)}</td>
  </tr>`;
}

// Una sección con título + tabla de detalle (o un aviso si la lista viene vacía).
function _seccionDetalleCosteo(titulo, filasHtml, vacioTexto) {
  return `
    <div class="seccion-costeo">
      <div class="seccion-costeo-titulo">${titulo}</div>
      <table class="tabla-items" style="width:100%">
        <thead><tr><th>Insumo</th><th style="text-align:right;width:130px">Cantidad</th><th style="text-align:right;width:110px">Valor/Unidad</th><th style="text-align:right;width:110px">Costo/unidad</th><th style="text-align:right;width:70px">% Costo</th></tr></thead>
        <tbody>${filasHtml || `<tr><td colspan="5" style="text-align:center;color:var(--gris-medio);font-size:12px">${vacioTexto}</td></tr>`}</tbody>
      </table>
    </div>`;
}

// Arma las 5 secciones de detalle línea-por-línea (Materia Prima/Mano de Obra/Maquinaria/
// Empaque/Consumos) a partir de un costeo `c` y su cálculo `k` — se reutiliza tal cual en el
// consolidado de solo lectura (➕) y en el propio formulario de edición (2026-08-03, a pedido
// del usuario: "muéstrame también el resumen detallado... para no tener que salir de la
// ventana"), así ambos muestran exactamente el mismo desglose sin duplicar el HTML.
function _seccionesDetalleCosteo(c, k) {
  const productoDetalle = CATALOGO.find(p => p.codigo === c.productoCodigo);
  const notaIvaDetalle = productoDetalle
    ? (productoDetalle.iva === 'SI'
      ? '🧾 Producto <b>genera IVA</b> → insumos costeados <b>SIN IVA</b> (descontable)'
      : '🧾 Producto <b>excluido de IVA</b> → insumos costeados <b>CON IVA</b> (no descontable)')
    : '';
  const filasMP = k.materiaPrimaDetalle.map(f => _filaDetalleCosteo(f.nombre, f.cantidad, f.unidad, f.precio, f.costo, f.noEncontrado, k.totalUnidad)).join('')
    + `<tr style="border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right;color:var(--gris-medio)">+ Desperdicio (${c.pctDesperdicio}%)</td><td style="text-align:right;font-weight:700">${_fmtCosteoProd(k.desperdicio)}</td><td style="text-align:right;color:var(--gris-medio);font-size:12px">${_pctCosteoProd(k.desperdicio, k.totalUnidad)}</td></tr>
       <tr style="font-weight:700"><td colspan="3" style="text-align:right">Subtotal Materia Prima</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.materiaPrima + k.desperdicio)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.materiaPrima + k.desperdicio, k.totalUnidad)}</td></tr>`;
  const seccionMP = `<div style="font-size:11px;color:var(--gris-medio);margin:14px 0 -8px">${notaIvaDetalle}</div>` + _seccionDetalleCosteo('🧱 Materia Prima <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(por unidad de producto)</span>', filasMP, 'Sin Diseño de Mezcla o sin materiales con cantidad.');

  // Refuerzo — solo Reforzado/Pretensado (Vibrocompactado siempre trae refuerzoDetalle vacío).
  const seccionRef = k.refuerzoDetalle.length
    ? _seccionDetalleCosteo(`🔩 Refuerzo <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(${c.tipoEstructura === 'pretensado' ? 'Acero de Pretensionamiento' : 'Acero Figurado + Alambre Dulce'})</span>`,
        k.refuerzoDetalle.map(f => _filaDetalleCosteo(f.nombre, f.cantidad, f.unidad, f.precio, f.costo, f.noEncontrado, k.totalUnidad)).join('')
        + (k.desperdicioRefuerzo > 0 ? `<tr style="border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right;color:var(--gris-medio)">+ Desperdicio (${c.pctDesperdicio}%)</td><td style="text-align:right;font-weight:700">${_fmtCosteoProd(k.desperdicioRefuerzo)}</td><td style="text-align:right;color:var(--gris-medio);font-size:12px">${_pctCosteoProd(k.desperdicioRefuerzo, k.totalUnidad)}</td></tr>` : '')
        + `<tr style="font-weight:700;border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right">Subtotal Refuerzo</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.refuerzo + k.desperdicioRefuerzo)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.refuerzo + k.desperdicioRefuerzo, k.totalUnidad)}</td></tr>`,
        'Sin refuerzo agregado.')
    : '';

  const filasMO = k.manoObraDetalle.map(f => _filaDetalleCosteo(f.nombre, null, 'día', f.costoDia ? f.costoDia : null, f.costo, f.noEncontrado, k.totalUnidad)).join('')
    + (k.manoObraDetalle.length ? `<tr style="border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right;color:var(--gris-medio)">+ Herramienta Menor (${c.pctHerramientaMenor}%)</td><td style="text-align:right;font-weight:700">${_fmtCosteoProd(k.herramientaMenor)}</td><td style="text-align:right;color:var(--gris-medio);font-size:12px">${_pctCosteoProd(k.herramientaMenor, k.totalUnidad)}</td></tr>
       <tr style="font-weight:700"><td colspan="3" style="text-align:right">Subtotal Mano de Obra</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.manoObra + k.herramientaMenor)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.manoObra + k.herramientaMenor, k.totalUnidad)}</td></tr>` : '');
  const seccionMO = _seccionDetalleCosteo('👷 Mano de Obra <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(Precio = costo/día de la cuadrilla)</span>', filasMO, 'Sin cuadrillas agregadas.');

  const filasMaq = k.maquinariaDetalle.map(f => _filaDetalleCosteo(f.nombre, null, f.unidadUso, f.costoUnidad ? f.costoUnidad : null, f.costo, f.noEncontrado, k.totalUnidad)).join('')
    + (k.maquinariaDetalle.length ? `<tr style="font-weight:700;border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right">Subtotal Maquinaria</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.maquinaria)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.maquinaria, k.totalUnidad)}</td></tr>` : '');
  const seccionMaq = _seccionDetalleCosteo('🔧 Maquinaria <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(Precio = costo/ciclo o costo/día de la máquina)</span>', filasMaq, 'Sin máquinas agregadas.');

  const filasEmp = k.empaqueDetalle.map(f => _filaDetalleCosteo(f.nombre, f.cantidad, f.unidad, f.precio, f.costo, false, k.totalUnidad)).join('')
    + (k.empaqueDetalle.length ? `<tr style="font-weight:700;border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right">Subtotal Empaque</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.empaque)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.empaque, k.totalUnidad)}</td></tr>` : '');
  const seccionEmp = _seccionDetalleCosteo('📦 Insumos de empaque', filasEmp, 'Sin insumos de empaque.');

  const filasCons = k.consumosDetalle.map(f => _filaDetalleCosteo(f.nombre, f.cantidad, f.unidad, f.precio, f.costo, false, k.totalUnidad)).join('')
    + (k.consumosDetalle.length ? `<tr style="font-weight:700;border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right">Subtotal Consumos</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.consumos)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.consumos, k.totalUnidad)}</td></tr>` : '');
  const seccionCons = _seccionDetalleCosteo('⚡ Consumos <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(energía/agua/combustible)</span>', filasCons, 'Sin consumos agregados.');

  // Otros insumos — reparto "directo" (Desmoldante y similares); solo aparece si hay filas.
  const seccionOtros = k.otrosDetalle.length
    ? _seccionDetalleCosteo('📎 Otros insumos <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(cantidad directa por unidad)</span>',
        k.otrosDetalle.map(f => _filaDetalleCosteo(f.nombre, f.cantidad, f.unidad, f.precio, f.costo, false, k.totalUnidad)).join('')
        + `<tr style="font-weight:700;border-top:1px solid var(--gris-borde)"><td colspan="3" style="text-align:right">Subtotal Otros insumos</td><td style="text-align:right;color:var(--azul)">${_fmtCosteoProd(k.otros)}</td><td style="text-align:right;color:var(--azul);font-size:12px">${_pctCosteoProd(k.otros, k.totalUnidad)}</td></tr>`,
        '')
    : '';

  return seccionMP + seccionRef + seccionMO + seccionMaq + seccionEmp + seccionCons + seccionOtros;
}

// Consolidado de solo lectura (➕) — muestra CADA input que compone el costo (cada material,
// cada máquina, cada cuadrilla, cada insumo), no solo el total por categoría (2026-08-02, a
// pedido del usuario: "está muy resumido, quiero ver cada input").
function abrirDetalleCosteoProducto(codigo) {
  const c = COSTEO_PRODUCTOS.find(x => x.productoCodigo === codigo);
  if (!c) return;
  const k = calcularCosteoProducto(c);
  const tipo = TIPOS_ESTRUCTURA_COSTEO[c.tipoEstructura] || TIPOS_ESTRUCTURA_COSTEO.vibrocompactado;
  const diseno = DISENOS_MEZCLA.find(d => d.codigo === c.disenoMezclaCodigo);
  const r = c.rendimiento || {};

  const esReforzado = c.tipoEstructura === 'reforzado';
  const esPretensado = c.tipoEstructura === 'pretensado';
  const esElementoSimple = c.tipoEstructura === 'elemento_simple';

  document.getElementById('modal-detalle-costeo-titulo').textContent = `Consolidado — ${c.productoNombre}`;
  document.getElementById('detalle-costeo-resumen').innerHTML = esPretensado
    ? `<span>${tipo.label}</span>
       <span><strong>Diseño:</strong> ${diseno ? `${_esc(diseno.codigo)} — ${_esc(diseno.nombre)}` : (_esc(c.disenoMezclaCodigo) || '—')}</span>
       <span><strong>Metros lineales/banco:</strong> ${(r.metrosLinealesBanco || 0).toLocaleString('es-CO')}</span>
       <span><strong>Días/banco:</strong> ${_diasBancoTexto(r.bancosDiaLinea) || 0}</span>`
    : (esReforzado || esElementoSimple)
    ? `<span>${tipo.label}</span>
       <span><strong>Diseño:</strong> ${diseno ? `${_esc(diseno.codigo)} — ${_esc(diseno.nombre)}` : (_esc(c.disenoMezclaCodigo) || '—')}</span>
       <span><strong>Volumen/unidad:</strong> ${(k.volumenUnidadM3 || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} m³</span>
       <span><strong>Unidades/día:</strong> ${(k.unidadesDia || 0).toLocaleString('es-CO')}</span>`
    : `<span>${tipo.label}</span>
       <span><strong>Diseño:</strong> ${diseno ? `${_esc(diseno.codigo)} — ${_esc(diseno.nombre)}` : (_esc(c.disenoMezclaCodigo) || '—')}</span>
       <span><strong>Unidades/Bache:</strong> ${(r.unidadesBache || 0).toLocaleString('es-CO')}</span>
       <span><strong>Unidades/día:</strong> ${(k.unidadesDia || 0).toLocaleString('es-CO')}</span>`;

  const seccionRendimiento = `
    <div class="seccion-costeo">
      <div class="seccion-costeo-titulo">Rendimiento de producción</div>
      <div class="caja-costeo">
        ${esPretensado ? `
        <div class="fila"><span>Volumen de concreto / ml <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(del diseño de la pieza)</span></span><span>${(r.volumenUnidadM3 || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} m³</span></div>
        <div class="fila"><span>Metros lineales / banco</span><span>${(r.metrosLinealesBanco || 0).toLocaleString('es-CO')} ml</span></div>
        <div class="fila"><span>Hilos de pretensado / banco</span><span>${(r.hilosBanco || 0).toLocaleString('es-CO')}</span></div>
        <div class="fila"><span>Longitud bruta del hilo</span><span>${(r.longitudBrutaHilo || 0).toLocaleString('es-CO')} m</span></div>
        <div class="fila"><span>Días / banco <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(rendimiento por defecto de la línea)</span></span><span>${_diasBancoTexto(r.bancosDiaLinea) || 0}</span></div>` : esReforzado ? `
        <div class="fila"><span>Volumen de concreto / unidad <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(del diseño de la pieza)</span></span><span>${(r.volumenUnidadM3 || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} m³</span></div>
        <div class="fila sub"><span>≈ Peso equivalente (× 2450 kg/m³, solo de referencia)</span><span>${(k.pesoEstimadoKg || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })} kg</span></div>
        <div class="fila"><span>Unidades / día</span><span>${(r.unidadesDia || 0).toLocaleString('es-CO')}</span></div>
        <div class="fila"><span>Acero Figurado / unidad</span><span>${(r.aceroKgUnidad || 0).toLocaleString('es-CO')} kg</span></div>
        <div class="fila"><span>% Alambre Dulce</span><span>${(r.pctAlambre ?? 2).toLocaleString('es-CO')}%</span></div>` : esElementoSimple ? `
        <div class="fila"><span>Volumen de concreto / unidad <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(del diseño de la pieza)</span></span><span>${(r.volumenUnidadM3 || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} m³</span></div>
        <div class="fila sub"><span>≈ Peso equivalente (× 2450 kg/m³, solo de referencia)</span><span>${(k.pesoEstimadoKg || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })} kg</span></div>
        <div class="fila"><span>Unidades / día</span><span>${(r.unidadesDia || 0).toLocaleString('es-CO')}</span></div>` : `
        <div class="fila"><span>Peso / unidad <span style="font-weight:400;text-transform:none;color:var(--gris-medio)">(informativo)</span></span><span>${(r.pesoUnidadKg || 0).toLocaleString('es-CO')} kg</span></div>
        <div class="fila"><span>Ciclos / día</span><span>${(r.ciclosDia || 0).toLocaleString('es-CO')}</span></div>
        <div class="fila"><span>Unidades / Ciclo</span><span>${(r.unidadesCiclo || 0).toLocaleString('es-CO')}</span></div>
        <div class="fila"><span>Unidades / Bache</span><span>${(r.unidadesBache || 0).toLocaleString('es-CO')}</span></div>`}
        ${esPretensado ? '' : `<div class="fila"><span>Unidades / estiba</span><span>${(r.unidadesEstiba || 0).toLocaleString('es-CO')}</span></div>`}
      </div>
    </div>`;

  const seccionTotal = `
    <div class="seccion-costeo">
      <div class="seccion-costeo-titulo">Resumen — costo por unidad</div>
      <div class="caja-costeo caja-costeo-resumen">
        <div class="fila"><span>🧱 Materia Prima</span><span>${_valorConPctCosteo(k.materiaPrima, k.totalUnidad)}</span></div>
        <div class="fila sub"><span>+ Desperdicio (${c.pctDesperdicio}%)</span><span>${_valorConPctCosteo(k.desperdicio, k.totalUnidad)}</span></div>
        ${k.refuerzo > 0 ? `<div class="fila"><span>🔩 Refuerzo</span><span>${_valorConPctCosteo(k.refuerzo, k.totalUnidad)}</span></div>
        ${k.desperdicioRefuerzo > 0 ? `<div class="fila sub"><span>+ Desperdicio (${c.pctDesperdicio}%)</span><span>${_valorConPctCosteo(k.desperdicioRefuerzo, k.totalUnidad)}</span></div>` : ''}` : ''}
        <div class="fila"><span>👷 Mano de Obra</span><span>${_valorConPctCosteo(k.manoObra, k.totalUnidad)}</span></div>
        <div class="fila sub"><span>+ Herramienta Menor (${c.pctHerramientaMenor}%)</span><span>${_valorConPctCosteo(k.herramientaMenor, k.totalUnidad)}</span></div>
        <div class="fila"><span>🔧 Maquinaria</span><span>${_valorConPctCosteo(k.maquinaria, k.totalUnidad)}</span></div>
        <div class="fila"><span>📦 Insumos de empaque</span><span>${_valorConPctCosteo(k.empaque, k.totalUnidad)}</span></div>
        <div class="fila"><span>⚡ Consumos</span><span>${_valorConPctCosteo(k.consumos, k.totalUnidad)}</span></div>
        ${k.otros > 0 ? `<div class="fila"><span>📎 Otros insumos</span><span>${_valorConPctCosteo(k.otros, k.totalUnidad)}</span></div>` : ''}
        <div class="fila fila-total"><span>Costo total por unidad</span><span>${_fmtCosteoProd(k.totalUnidad)}</span></div>
      </div>
    </div>`;

  document.getElementById('detalle-costeo-contenido').innerHTML = seccionRendimiento + _seccionesDetalleCosteo(c, k) + seccionTotal;

  const producto = CATALOGO.find(p => p.codigo === c.productoCodigo);
  _pintarPrecioSugerido('detalle-costeo-precio', c, k, producto);
  document.getElementById('detalle-costeo-btn-aplicar').onclick = () => aplicarPreciosCatalogoDesdeDetalle(codigo);
  document.getElementById('modal-detalle-costeo').classList.add('abierto');
}

// Cemento teórico (kg) por unidad de un producto, según su Costeo de Producto guardado —
// usado por Producción Diaria para comparar el consumo real de cemento contra este teórico
// (control de consumo por producto, 2026-08-19). `null` si el producto no existe o no tiene
// Costeo de Producto guardado — no es un error, simplemente no hay con qué comparar todavía.
function _cementoTeoricoPorUnidad(productoNombre) {
  const prod = CATALOGO.find(p => p.nombre === productoNombre);
  if (!prod) return null;
  const costeo = COSTEO_PRODUCTOS.find(c => c.productoCodigo === prod.codigo);
  if (!costeo) return null;
  const k = calcularCosteoProducto(costeo);
  const filaCemento = k.materiaPrimaDetalle.find(f => f.esCemento);
  return filaCemento ? filaCemento.cantidad : null;
}

// Rendimiento TEÓRICO de unidades/día de un producto, según su Costeo de Producto guardado —
// usado por Producción Diaria para comparar la cantidad realmente producida en un día contra este
// teórico (2026-09-09, a pedido del usuario). `null` si el producto no existe, no tiene Costeo
// guardado, o el rendimiento diario no está diligenciado (0/vacío) — no hay con qué comparar
// todavía, no es un error.
// - Vibrocompactado/Reforzado: `k.unidadesDia` ya viene calculado (ver calcularCosteoProducto()).
// - Pretensado: ese tipo se costea por metro lineal, no por unidad, así que `k.unidadesDia` no
//   existe — se arma acá con bancosDiaLinea × metrosLinealesBanco (el rendimiento diario de la
//   línea aplicado al metraje que rinde un banco de ESE producto en particular).
function _unidadesTeoricasDiaPorProducto(productoNombre) {
  const prod = CATALOGO.find(p => p.nombre === productoNombre);
  if (!prod) return null;
  const costeo = COSTEO_PRODUCTOS.find(c => c.productoCodigo === prod.codigo);
  if (!costeo) return null;
  const k = calcularCosteoProducto(costeo);
  const teorico = costeo.tipoEstructura === 'pretensado'
    ? (k.bancosDiaLinea || 0) * (k.metrosLinealesBanco || 0)
    : (k.unidadesDia || 0);
  return teorico > 0 ? teorico : null;
}
