// =========================================================================
// CONEXIÓN A SUPABASE
// =========================================================================
const SUPABASE_URL = "https://weuzgnpuhiaakgarktrp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_mCbypt-gplRKZRsg23sARQ_v0oOOIlr"; // Settings > API > anon public

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const contenedorCatalogo = document.getElementById("catalogo");
const vistaDetalle = document.getElementById("vista-detalle");

// Elementos de los filtros
const inputBuscador = document.getElementById("buscador");
const selectMarca = document.getElementById("filtro-marca");
const selectAnio = document.getElementById("filtro-anio");
const selectCombustible = document.getElementById("filtro-combustible");
const selectTransmision = document.getElementById("filtro-transmision");
const btnLimpiar = document.getElementById("btn-limpiar");

let autos = [];

function parsearFotosAdicionales(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === "string") {
    const limpio = raw.trim();
    if (!limpio) return [];
    try {
      const parsed = JSON.parse(limpio);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [limpio];
    } catch {
      return limpio.split(",").map(s => s.trim()).filter(Boolean);
    }
  }
  return [];
}

function normalizarAuto(fila) {
  const extras = parsearFotosAdicionales(fila.fotos_adicionales);
  const fotos = [];
  if (fila.foto_principal) fotos.push(fila.foto_principal);
  extras.forEach(url => {
    if (!fotos.includes(url)) fotos.push(url);
  });

  const kmNum = Number(fila.kilometraje);
  const kilometrosTexto = Number.isFinite(kmNum)
    ? `${kmNum.toLocaleString("es-AR")} km`
    : (fila.kilometraje || "Consultar");

  return {
    id: fila.id,
    titulo: (fila.titulo || "").trim(),
    marca: (fila.marca || "").trim(),
    modelo: (fila.modelo || "").trim(),
    anio: fila.anio ?? "",
    precio: fila.precio ?? null,
    moneda: (fila.moneda || "").trim(),
    kilometraje: kilometrosTexto,
    combustible: (fila.combustible || "").trim(),
    transmision: (fila.transmision || "").trim(),
    tipo: (fila.tipo || "").trim(),
    color: (fila.color || "").trim(),
    estado: (fila.estado || "").trim(),
    descripcion: (fila.descripcion || "").trim(),
    fotos: fotos.length ? fotos : ["https://via.placeholder.com/600x400?text=Sin+foto"],
    creado_en: fila.creado_en
  };
}

async function cargarAutosDesdeSupabase() {
  contenedorCatalogo.innerHTML = '<div class="sin-resultados">Cargando autos...</div>';

  const { data, error } = await supabaseClient
    .from("autos")
    .select(
      "id, titulo, marca, modelo, anio, precio, moneda, kilometraje, combustible, transmision, tipo, color, estado, descripcion, foto_principal, fotos_adicionales, creado_en"
    )
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar autos desde Supabase:", error);
    contenedorCatalogo.innerHTML = '<div class="sin-resultados">No se pudieron cargar los autos.</div>';
    return;
  }

  autos = (data || []).map(normalizarAuto);
  cargarOpcionesFiltros();
  mostrarCatalogo(autos);
}

// Función auxiliar para evitar duplicados por mayúsculas o espacios
function obtenerUnicos(listaAutos, propiedad) {
  const mapaUnicos = new Map();

  listaAutos.forEach(auto => {
    const raw = auto[propiedad];
    if (raw === null || raw === undefined) return;
    const valorOriginal = raw.toString().trim();
    if (!valorOriginal) return;
    const claveNormalizada = valorOriginal.toLowerCase();

    if (!mapaUnicos.has(claveNormalizada)) {
      mapaUnicos.set(claveNormalizada, valorOriginal);
    }
  });

  return Array.from(mapaUnicos.values());
}

function resetearSelect(selectEl, textoPrimeraOpcion) {
  if (!selectEl) return;
  selectEl.innerHTML = `<option value="">${textoPrimeraOpcion}</option>`;
}

// Carga automáticamente Marca, Año, Combustible y Transmisión sin repetir
function cargarOpcionesFiltros() {
  resetearSelect(selectMarca, "Todas las marcas");
  resetearSelect(selectAnio, "Todos los años");
  resetearSelect(selectCombustible, "Todos los combustibles");
  resetearSelect(selectTransmision, "Todas las transmisiones");

  const marcas = obtenerUnicos(autos, "marca").sort((a, b) => a.localeCompare(b, "es"));
  marcas.forEach(marca => {
    const opcion = document.createElement("option");
    opcion.value = marca.toLowerCase();
    opcion.textContent = marca;
    selectMarca.appendChild(opcion);
  });

  const anios = obtenerUnicos(autos, "anio").sort((a, b) => Number(b) - Number(a));
  anios.forEach(anio => {
    const opcion = document.createElement("option");
    opcion.value = anio;
    opcion.textContent = anio;
    selectAnio.appendChild(opcion);
  });

  const combustibles = obtenerUnicos(autos, "combustible").sort((a, b) => a.localeCompare(b, "es"));
  combustibles.forEach(comb => {
    const opcion = document.createElement("option");
    opcion.value = comb.toLowerCase();
    opcion.textContent = comb;
    selectCombustible.appendChild(opcion);
  });

  const transmisiones = obtenerUnicos(autos, "transmision").sort((a, b) => a.localeCompare(b, "es"));
  transmisiones.forEach(trans => {
    const opcion = document.createElement("option");
    opcion.value = trans.toLowerCase();
    opcion.textContent = trans;
    selectTransmision.appendChild(opcion);
  });
}

function formatearPrecio(auto) {
  if (auto.precio === null || auto.precio === undefined || auto.precio === "") return "";
  const num = Number(auto.precio);
  const monto = Number.isFinite(num) ? num.toLocaleString("es-AR") : auto.precio;
  return auto.moneda ? `${auto.moneda} ${monto}` : `${monto}`;
}

// Muestra las tarjetas en la pantalla principal
function mostrarCatalogo(lista) {
  contenedorCatalogo.innerHTML = "";
  if (lista.length === 0) {
    contenedorCatalogo.innerHTML = '<div class="sin-resultados">No se encontraron autos con esa búsqueda.</div>';
    return;
  }

  lista.forEach(auto => {
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta-auto";
    tarjeta.onclick = () => abrirDetalle(auto.id);

    const nombreTarjeta = auto.titulo || `${auto.marca} ${auto.modelo}`.trim();
    const precioTexto = formatearPrecio(auto);

    tarjeta.innerHTML = `
      <img src="${auto.fotos[0]}" alt="${nombreTarjeta}">
      <div class="tarjeta-info">
        <h3>${nombreTarjeta}</h3>
        <div class="subtitulo">${auto.anio} • ${auto.kilometraje} • ${auto.combustible}</div>
        ${precioTexto ? `<div class="precio">${precioTexto}</div>` : ""}
        <button type="button" class="botonTarjeta">ver descripcion del auto</button>
      </div>
    `;
    contenedorCatalogo.appendChild(tarjeta);
  });
}

// Abre la vista dividida (Izquierda fotos, Derecha datos)
function abrirDetalle(id) {
  const auto = autos.find(item => item.id === id);
  if (!auto) return;

  const buscadorEl = document.getElementById("buscadorCatalogo");
  if (buscadorEl) buscadorEl.style.display = "none";

  const encabezado = auto.titulo || `${auto.marca} ${auto.modelo}`.trim();
  const tituloDetalle = `${encabezado}${auto.anio ? ` (${auto.anio})` : ""}`;
  const precioTexto = formatearPrecio(auto);

  document.getElementById("detalle-titulo").textContent = tituloDetalle;

  const elPrecio = document.getElementById("detalle-precio");
  if (elPrecio) elPrecio.textContent = precioTexto;

  document.getElementById("detalle-descripcion").textContent = auto.descripcion || "Sin descripción.";
  document.getElementById("detalle-specs").innerHTML = `
    <li><span>Marca:</span> <span>${auto.marca || "-"}</span></li>
    <li><span>Modelo:</span> <span>${auto.modelo || "-"}</span></li>
    <li><span>Año:</span> <span>${auto.anio || "-"}</span></li>
    <li><span>Kilometraje:</span> <span>${auto.kilometraje}</span></li>
    <li><span>Combustible:</span> <span>${auto.combustible || "-"}</span></li>
    <li><span>Transmisión:</span> <span>${auto.transmision || "-"}</span></li>
    <li><span>Tipo:</span> <span>${auto.tipo || "-"}</span></li>
    <li><span>Color:</span> <span>${auto.color || "-"}</span></li>
    <li><span>Estado:</span> <span>${auto.estado || "-"}</span></li>
  `;

  const numero = "5492494000000";
  const mensaje = `Hola! Quería consultar por ${tituloDetalle}${precioTexto ? ` (${precioTexto})` : ""}.`;
  const btnWsp = document.getElementById("btn-wsp");
  if (btnWsp) {
    btnWsp.href = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
  }

  const fotoGrande = document.getElementById("detalle-foto-grande");
  const contenedorMiniaturas = document.getElementById("detalle-miniaturas");
  fotoGrande.src = auto.fotos[0];
  contenedorMiniaturas.innerHTML = "";

  auto.fotos.forEach((urlFoto, idx) => {
    const mini = document.createElement("img");
    mini.src = urlFoto;
    if (idx === 0) mini.classList.add("activa");
    mini.onclick = () => {
      fotoGrande.src = urlFoto;
      document.querySelectorAll(".miniaturas img").forEach(img => img.classList.remove("activa"));
      mini.classList.add("activa");
    };
    contenedorMiniaturas.appendChild(mini);
  });

  contenedorCatalogo.style.display = "none";
  vistaDetalle.style.display = "block";
  window.scrollTo(0, 0);
}

// Vuelve al catálogo
function cerrarDetalle() {
  const buscadorEl = document.getElementById("buscadorCatalogo");
  if (buscadorEl) buscadorEl.style.display = "";
  vistaDetalle.style.display = "none";
  contenedorCatalogo.style.display = "grid";
}

// Filtro combinado en tiempo real
function filtrarAutos() {
  const texto = inputBuscador.value.toLowerCase().trim();
  const marca = selectMarca.value;
  const anio = selectAnio.value;
  const combustible = selectCombustible.value;
  const transmision = selectTransmision.value;

  cerrarDetalle();

  const filtrados = autos.filter(auto => {
    const coincideTexto =
      auto.titulo.toLowerCase().includes(texto) ||
      auto.marca.toLowerCase().includes(texto) ||
      auto.modelo.toLowerCase().includes(texto) ||
      auto.color.toLowerCase().includes(texto);

    const coincideMarca = marca === "" || auto.marca.toLowerCase() === marca;
    const coincideAnio = anio === "" || auto.anio.toString().trim() === anio;
    const coincideCombustible = combustible === "" || auto.combustible.toLowerCase() === combustible;
    const coincideTransmision = transmision === "" || auto.transmision.toLowerCase() === transmision;

    return coincideTexto && coincideMarca && coincideAnio && coincideCombustible && coincideTransmision;
  });

  mostrarCatalogo(filtrados);
}

// Eventos de escucha para todos los filtros
inputBuscador.addEventListener("input", filtrarAutos);
selectMarca.addEventListener("change", filtrarAutos);
selectAnio.addEventListener("change", filtrarAutos);
selectCombustible.addEventListener("change", filtrarAutos);
selectTransmision.addEventListener("change", filtrarAutos);

// Botón limpiar
btnLimpiar.addEventListener("click", () => {
  inputBuscador.value = "";
  selectMarca.value = "";
  selectAnio.value = "";
  selectCombustible.value = "";
  selectTransmision.value = "";
  filtrarAutos();
});

// Botón WhatsApp general
document.addEventListener("DOMContentLoaded", () => {
  const telefono = "5491112345678";
  const mensaje = "Hola, vengo desde la página web y quiero hacer una consulta.";
  const btnWhatsapp = document.getElementById("btn-whatsapp");
  if (btnWhatsapp) {
    btnWhatsapp.href = `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
  }

  cargarAutosDesdeSupabase();
});
