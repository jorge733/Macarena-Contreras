// ---------- Qué se puede editar ----------
// Cada pestaña corresponde a una parte de content.js; los campos se dibujan a partir de esta descripción.
const MD = "Usa **negrita**, deja una línea en blanco para separar párrafos y empieza una línea con «- » para hacer una lista.";
const head = [
  { k: "eyebrow", label: "Etiqueta pequeña" },
  { k: "title", label: "Título" },
];
const GROUPS = { catalogo: "Catálogo", ventas: "Ventas", paginas: "Páginas" };
const TABS = [
  { key: "resumen", title: "Resumen", dash: true, desc: "Cómo va tu tienda y qué te falta por hacer." },
  { group: "catalogo", key: "trabajos", title: "Trabajos", href: "#trabajos",
    desc: "Tu catálogo: cada trabajo con sus fotos, precio y colección.", fields: [
    { k: "items", label: "Trabajos", type: "list", noun: "trabajo", name: w => w.name, top: true, fold: true,
      thumb: w => w.imgs?.[0], meta: w => [content.trabajos.categories.find(c => c.id === w.category)?.name, w.availability === "inmediata" ? "Entrega inmediata" : "A pedido", money(w.price)].filter(Boolean).join(" · "),
      hint: "Se muestran en este orden. El primero de cada colección es la foto de esa colección en el inicio.",
      blank: () => ({ id: "t" + Date.now().toString(36), name: "Nuevo trabajo", category: content.trabajos.categories[0]?.id || "", availability: "pedido", price: null, fabricChoice: "optional", fabrics: [], imgs: [], desc: "" }),
      fields: [
        { k: "name", label: "Nombre" },
        { k: "category", label: "Colección", type: "select", options: () => content.trabajos.categories.map(c => [c.id, c.name || "(sin nombre)"]) },
        { k: "availability", label: "Disponibilidad", type: "select", options: [
            ["pedido", "A pedido (lo hago cuando me lo encargan)"],
            ["inmediata", "Entrega inmediata (ya está hecho)"]] },
        { k: "price", label: "Precio (CLP)", type: "price", hint: "Con precio, se puede comprar con el carrito (cuando la tienda esté activa). Vacío: muestra «Precio a consultar» y se pide por WhatsApp." },
        { k: "fabricChoice", label: "¿Se puede elegir tela en este producto?", type: "select", redraw: true, options: [
            ["optional", "Sí, la persona puede elegir (opcional)"],
            ["required", "Sí, y es obligatorio elegir una"],
            ["none", "No, este producto no lleva tela a elegir"]] },
        { k: "fabrics", label: "Telas que se pueden elegir", type: "multicheck", show: w => w.fabricChoice !== "none",
          options: () => content.telas.items.map(f => [f.id, f.name || "(sin nombre)"]),
          hint: "Si no marcas ninguna, se ofrecen todas las telas disponibles." },
        { k: "imgs", label: "Fotos", type: "gallery", hint: "La primera es la principal. Usa las flechas para ordenarlas." },
        { k: "desc", label: "Descripción", type: "textarea", hint: MD },
      ] },
    { k: "categories", label: "Colecciones", type: "list", noun: "colección", name: c => c.name, row: true,
      hint: "Los trabajos se agrupan en estas colecciones (son las secciones del inicio), en este orden. Una colección sin trabajos se muestra como «Próximamente».",
      blank: () => ({ id: "c" + Date.now().toString(36), name: "Nueva colección", desc: "" }),
      fields: [{ k: "name", label: "Nombre" }, { k: "desc", label: "Descripción corta" }] },
    ...head,
    { k: "intro", label: "Introducción", type: "textarea", hint: "Usa **negrita** para destacar." },
  ] },
  { group: "ventas", key: "pedidos", title: "Pedidos", live: true, href: "#carrito",
    desc: "Los pedidos que llegan por la tienda. Aquí los marcas como pagados o enviados; a quien compra le llega un correo." },
  { group: "ventas", key: "tienda", title: "Tienda", href: "#carrito", status: true,
    desc: "Carrito y pagos: activa la tienda, elige cómo se paga y define los envíos.", fields: [
    { k: "enabled", label: "Tienda activa (carrito y pagos en la página)", type: "check", hint: "Mientras esté apagada, la página funciona como hasta ahora (botón «Lo quiero» por WhatsApp). Enciéndela cuando la configuración de abajo esté lista." },
    { k: "flow", label: "Aceptar pago con tarjeta (Flow)", type: "check" },
    { k: "transfer", label: "Aceptar transferencia directa", type: "check" },
    { k: "notifyEmail", label: "Correo donde llegan los avisos de pedidos", hint: "Si lo dejas vacío, se usa el correo de «Datos de contacto»." },
    { k: "bank", type: "group", label: "Datos para transferencia", hint: "Se muestran al terminar la compra y en el correo. Sin número de cuenta no se ofrece la transferencia.", fields: [
      { k: "name", label: "Nombre del titular" }, { k: "rut", label: "RUT" }, { k: "bank", label: "Banco" },
      { k: "type", label: "Tipo de cuenta" }, { k: "number", label: "N.º de cuenta" }, { k: "email", label: "Correo del titular" }] },
    { k: "shipping", label: "Métodos de envío", type: "list", noun: "método de envío", name: m => m.name, fold: true,
      meta: m => [m.price == null ? "Por pagar al recibir" : m.price === 0 ? "Gratis" : money(m.price), m.regions?.length ? `Solo ${m.regions.length} ${m.regions.length === 1 ? "región" : "regiones"}` : "Todo Chile"].join(" · "),
      hint: "La persona elige uno al comprar y el costo se suma al total.",
      blank: () => ({ id: "e" + Date.now().toString(36), name: "Nuevo envío", desc: "", price: null, regions: [], pickup: false }),
      fields: [
        { k: "name", label: "Nombre", hint: "Ej.: Blue Express, Packet, Retiro en mi taller." },
        { k: "desc", label: "Descripción corta", hint: "Opcional. Se muestra bajo el nombre." },
        { k: "price", label: "Precio (CLP)", type: "price", placeholder: "Por pagar al recibir", hint: "Vacío = «Por pagar al recibir» (no se suma al total, como hoy con Blue Express). 0 = gratis." },
        { k: "regions", label: "Regiones donde está disponible", type: "multicheck", options: () => Shop.REGIONS, hint: "Si no marcas ninguna, llega a todo Chile. Ej.: Packet, solo Metropolitana." },
        { k: "pickup", label: "Es retiro en mi taller", type: "check" },
      ] },
    { k: "terms", label: "Términos y condiciones de venta", type: "textarea", rows: 8, hint: MD + " Si lo dejas vacío, no se muestra la página ni el casillero de aceptación." },
  ] },
  { group: "catalogo", key: "telas", title: "Telas", href: "#telas",
    desc: "Las telas que tienes ahora. Se ven en la página de Telas y al elegir un trabajo.", fields: [
    { k: "items", label: "Telas", type: "list", noun: "tela", name: f => f.name, row: true, top: true,
      thumb: f => f.img, meta: f => f.available ? "Disponible" : "Agotada",
      hint: "Las telas disponibles también se pueden elegir en la ficha de cada trabajo. Una tela agotada se ve en gris y no se puede elegir.",
      blank: () => ({ id: "f" + Date.now().toString(36), name: "Nueva tela", img: "", available: true }),
      fields: [
        { k: "img", label: "Foto de la tela", type: "image", hint: "Una foto de cerca: se muestra en un círculo." },
        { k: "name", label: "Nombre" },
        { k: "available", label: "Disponible", type: "check" },
      ] },
    ...head,
    { k: "intro", label: "Introducción", type: "textarea" },
  ] },
  { group: "paginas", key: "general", title: "Datos de contacto", href: "#contacto",
    desc: "Tu WhatsApp, redes y el plazo de los trabajos a pedido.", fields: [
    { k: "whatsapp", label: "Número de WhatsApp", hint: "Con el código de país, ej.: 56912345678. Es adonde llegan los botones «Lo quiero» y «Escríbeme»." },
    { k: "instagram", label: "Instagram (sin @)", hint: "Se muestra en Contacto. Déjalo vacío para no mostrarlo." },
    { k: "tiktok", label: "TikTok (sin @)", hint: "Se muestra en Contacto. Déjalo vacío para no mostrarlo." },
    { k: "email", label: "Correo", hint: "Se muestra en Contacto. Déjalo vacío para no mostrarlo." },
    { k: "production", label: "Plazo de los trabajos a pedido", hint: "Se muestra en cada trabajo a pedido, ej.: «A pedido · 5 a 7 días hábiles»." },
  ] },
  { group: "paginas", key: "hero", title: "Inicio", href: "#inicio",
    desc: "Lo primero que ve la gente al entrar a la página.", fields: [
    { k: "eyebrow", label: "Etiqueta pequeña" },
    { k: "title", label: "Título (primera línea)" },
    { k: "titleEm", label: "Título (segunda línea, en cursiva)" },
    { k: "lead", label: "Texto de bienvenida", type: "textarea" },
    { k: "button", label: "Texto del botón a los trabajos" },
    { k: "image", label: "Foto principal", type: "image" },
  ] },
  { group: "catalogo", key: "upcycling", title: "Upcycling", href: "#upcycling",
    desc: "Piezas únicas hechas con tela de prendas rescatadas, cada una con su foto y precio.", fields: [
    { k: "items", label: "Piezas únicas", type: "list", noun: "pieza", name: u => u.name, top: true, fold: true,
      thumb: u => u.img, meta: u => [money(u.price), u.sold ? "Vendida" : "Disponible"].join(" · "),
      hint: "Cada pieza es única: cuando la vendas, marca «Vendida» (se ve en gris y sin botón) o elimínala.",
      blank: () => ({ id: "u" + Date.now().toString(36), name: "Nueva pieza", price: null, img: "", desc: "", sold: false }),
      fields: [
        { k: "img", label: "Foto", type: "image" },
        { k: "name", label: "Nombre" },
        { k: "price", label: "Precio (CLP)", type: "price", hint: "Déjalo vacío para mostrar «Precio a consultar»." },
        { k: "desc", label: "Descripción", type: "textarea", rows: 3, hint: MD },
        { k: "sold", label: "Vendida", type: "check" },
      ] },
    ...head,
    { k: "intro", label: "Introducción", type: "textarea", hint: "Usa **negrita** para destacar." },
    { k: "homeEyebrow", label: "Inicio · etiqueta pequeña", hint: "El bloque de upcycling que aparece en el inicio, con foto y botones." },
    { k: "homeTitle", label: "Inicio · título" },
    { k: "homeText", label: "Inicio · texto", type: "textarea", rows: 5, hint: MD },
    { k: "homeButton", label: "Inicio · texto del botón a las piezas" },
    { k: "homeImage", label: "Inicio · foto", type: "image", hint: "Si la dejas vacía, se usa la foto de la primera pieza." },
  ] },
  { group: "paginas", key: "comprar", title: "Cómo comprar", href: "#como-comprar",
    desc: "Los pasos para comprarte, el plazo, el envío, el pago y las preguntas frecuentes.", fields: [...head,
    { k: "intro", label: "Introducción", type: "textarea" },
    { k: "steps", label: "Pasos", type: "list", noun: "paso", name: s => s.title, row: true,
      hint: "También se muestran en el inicio.",
      blank: () => ({ title: "Nuevo paso", text: "" }),
      fields: [{ k: "title", label: "Título" }, { k: "text", label: "Texto", type: "textarea", rows: 3 }] },
    { k: "facts", label: "Plazo, envío y pago", type: "list", noun: "dato", name: f => f.title, row: true,
      blank: () => ({ title: "", text: "" }),
      fields: [{ k: "title", label: "Título" }, { k: "text", label: "Texto", type: "textarea", rows: 3, hint: MD }] },
    { k: "faq", label: "Preguntas frecuentes", type: "list", noun: "pregunta", name: f => f.q, fold: true,
      blank: () => ({ q: "", a: "" }),
      fields: [{ k: "q", label: "Pregunta" }, { k: "a", label: "Respuesta", type: "textarea", rows: 3, hint: MD }] },
  ] },
  { group: "paginas", key: "sobre", title: "Sobre mí", href: "#sobre-mi",
    desc: "Tu historia y tu foto.", fields: [...head,
    { k: "text", label: "Texto", type: "textarea", rows: 8, hint: MD },
    { k: "image", label: "Foto", type: "image" },
  ] },
  { group: "paginas", key: "contacto", title: "Contacto", href: "#contacto",
    desc: "Los textos de la página de Contacto. Tus datos se cambian en «Datos de contacto».", fields: [...head,
    { k: "intro", label: "Texto", type: "textarea" },
    { k: "button", label: "Texto del botón de WhatsApp" },
  ] },
];

// ---------- Estado ----------
const $ = s => document.querySelector(s);
let password = "", content = null, baseSha = "", dirty = false, tab = TABS[0].key;
const uploads = {}; // ruta → { sha, preview } de fotos subidas que aún no se guardan
const opened = new WeakSet(); // fichas plegables que están abiertas
const money = n => n ? Number(n).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }) : "Precio a consultar";

const h = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};

async function api(action, args = {}) {
  const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, password, ...args }) });
  const data = await r.json().catch(() => ({ error: `Error ${r.status} del servidor.` }));
  if (!r.ok) throw Object.assign(new Error(data.error || `Error ${r.status}`), { status: r.status });
  return data;
}

function setStatus(msg, kind = "") { const s = $("#status"); s.textContent = msg; s.className = `status ${kind}`; }
function touch() { dirty = true; $("#save").disabled = false; setStatus("Cambios sin guardar", "pending"); }

// ---------- Fotos ----------
// Se guardan en el repositorio (img/) junto con content.js.
const srcOf = path => uploads[path]?.preview || `/${path}`;

// Achica la foto en el navegador (máx. 1600 px, WebP) para que cargue rápido en el sitio.
async function compress(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = h("canvas", { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise(res => canvas.toBlob(res, "image/webp", 0.82));
}

async function upload(file) {
  const blob = await compress(file);
  const data = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result.split(",")[1]); r.readAsDataURL(blob); });
  const { sha } = await api("upload", { data });
  const path = `img/subida-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.webp`;
  uploads[path] = { sha, preview: URL.createObjectURL(blob) };
  return path;
}

function picker(text, multiple, onPaths) {
  const input = h("input", { type: "file", accept: "image/*", multiple, hidden: true });
  const btn = h("button", { type: "button", className: "pick", textContent: text, onclick: () => input.click() });
  input.onchange = async () => {
    const files = [...input.files];
    if (!files.length) return;
    btn.classList.add("busy"); btn.textContent = "Subiendo…";
    try { onPaths(await Promise.all(files.map(upload))); }
    catch (e) { alert(`No se pudo subir: ${e.message}`); btn.classList.remove("busy"); btn.textContent = text; }
  };
  return [btn, input];
}

// ---------- Campos ----------
function field(f, obj, rerender) {
  let v = obj[f.k];
  const set = val => { obj[f.k] = val; touch(); };
  const hint = f.hint && h("span", { className: "hint", textContent: f.hint });

  switch (f.type) {
    case "textarea":
      return h("label", {}, f.label, h("textarea", { value: v ?? "", rows: f.rows || 4, oninput: e => set(e.target.value) }), hint);
    // Vacío = «Precio a consultar» (se guarda null).
    case "price":
      return h("label", {}, f.label, h("input", { type: "number", min: 0, step: 500, value: v ?? "", placeholder: f.placeholder || "A consultar",
        oninput: e => set(e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value)) || 0)) }), hint);
    case "check":
      return h("label", { className: "check" }, h("input", { type: "checkbox", checked: !!v, onchange: e => set(e.target.checked) }), f.label);
    case "select": {
      const options = typeof f.options === "function" ? f.options() : f.options;
      // Si el valor ya no existe (ej.: se borró la colección), queda elegida la primera opción, igual que en el sitio.
      const current = options.some(([value]) => value === v) ? v : options[0]?.[0];
      return h("label", {}, f.label, h("select", { onchange: e => { set(e.target.value); if (f.redraw) rerender(); } },
        ...options.map(([value, text]) => h("option", { value, textContent: text, selected: value === current }))), hint);
    }
    // Varias casillas (telas de un producto, regiones de un envío): se guarda la lista de las marcadas.
    case "multicheck": {
      const options = typeof f.options === "function" ? f.options() : f.options;
      const toggle = (val, on) => { const cur = new Set(Array.isArray(obj[f.k]) ? obj[f.k] : []); on ? cur.add(val) : cur.delete(val); set(options.map(o => o[0]).filter(x => cur.has(x))); };
      return h("div", { className: "list" }, h("span", { className: "list-title", textContent: f.label }), hint,
        h("div", { className: "checks" }, ...options.map(([val, text]) =>
          h("label", { className: "check" }, h("input", { type: "checkbox", checked: Array.isArray(v) && v.includes(val), onchange: e => toggle(val, e.target.checked) }), text))));
    }
    // Un grupo de campos que viven dentro de un objeto (ej.: los datos bancarios).
    case "group": {
      const sub = obj[f.k] ||= {};
      return h("div", { className: "list" }, h("h3", { className: "list-title", textContent: f.label }), hint,
        h("div", { className: "row" }, ...f.fields.map(x => field(x, sub, rerender))));
    }
    case "image":
      return h("div", { className: "list" }, h("span", { className: "list-title", textContent: f.label }), hint,
        h("div", { className: "photos" },
          v ? h("div", { className: "photo" }, h("img", { src: srcOf(v), alt: "" })) : null,
          picker(v ? "Cambiar foto" : "+ Subir foto", false, ([p]) => { set(p); rerender(); })));
    case "gallery": {
      const move = (i, d) => { v.splice(i + d, 0, v.splice(i, 1)[0]); touch(); rerender(); };
      return h("div", { className: "list" }, h("span", { className: "list-title", textContent: f.label }), hint,
        h("div", { className: "photos" },
          v.map((p, i) => h("div", { className: "photo" }, h("img", { src: srcOf(p), alt: `Foto ${i + 1}` }),
            h("div", { className: "tools" },
              h("button", { type: "button", className: "icon", textContent: "←", title: "Mover antes", disabled: i === 0, onclick: () => move(i, -1) }),
              h("button", { type: "button", className: "icon del", textContent: "✕", title: "Quitar", onclick: () => { if (confirm("¿Quitar esta foto?")) { v.splice(i, 1); touch(); rerender(); } } }),
              h("button", { type: "button", className: "icon", textContent: "→", title: "Mover después", disabled: i === v.length - 1, onclick: () => move(i, 1) })))),
          picker("+ Agregar fotos", true, ps => { v.push(...ps); touch(); rerender(); })));
    }
    // Las listas largas (trabajos, piezas, preguntas) se pliegan: cerradas muestran foto, nombre y un resumen.
    case "list": {
      if (!Array.isArray(obj[f.k])) obj[f.k] = [];
      const v = obj[f.k];
      const box = h("div", { className: "list" });
      const draw = () => box.replaceChildren(
        h("div", { className: "list-head" }, h("h3", { className: "list-title", textContent: f.label }), hint),
        ...(v.length ? [] : [h("p", { className: "empty", textContent: "Todavía no hay nada aquí." })]),
        ...v.map((item, i) => {
          const move = d => { v.splice(i + d, 0, v.splice(i, 1)[0]); touch(); draw(); };
          const open = !f.fold || opened.has(item);
          const title = h("strong", { textContent: f.name(item) || "(sin nombre)" });
          const meta = f.meta && h("span", { className: "meta", textContent: f.meta(item) });
          const src = f.thumb?.(item);
          const label = [f.thumb && h("span", { className: "thumb" }, src ? h("img", { src: srcOf(src), alt: "" }) : null),
            h("span", { className: "names" }, title, meta)];
          const toggle = () => { opened.has(item) ? opened.delete(item) : opened.add(item); draw(); };
          const body = h("div", { className: f.row ? "row" : "list" });
          if (open) body.replaceChildren(...f.fields.filter(sub => !sub.show || sub.show(item)).map(sub => field(sub, item, draw)));
          const refresh = () => { title.textContent = f.name(item) || "…"; if (meta) meta.textContent = f.meta(item); };
          body.addEventListener("input", refresh); body.addEventListener("change", refresh);
          return h("div", { className: `item${f.fold ? " fold" : ""}${open ? " open" : ""}` },
            h("div", { className: "item-head" },
              f.fold ? h("button", { type: "button", className: "summary", ariaExpanded: String(open), onclick: toggle }, label, h("span", { className: "chev", ariaHidden: "true" }))
                     : h("div", { className: "summary" }, label),
              h("button", { type: "button", className: "icon", textContent: "↑", title: "Subir", disabled: i === 0, onclick: () => move(-1) }),
              h("button", { type: "button", className: "icon", textContent: "↓", title: "Bajar", disabled: i === v.length - 1, onclick: () => move(1) }),
              h("button", { type: "button", className: "icon del", textContent: "✕", title: `Eliminar ${f.noun}`,
                onclick: () => { if (confirm(`¿Eliminar ${f.noun} «${f.name(item) || "sin nombre"}»?`)) { v.splice(i, 1); touch(); draw(); } } })),
            open ? body : null);
        }),
        h("button", { type: "button", className: "add", textContent: `+ Agregar ${f.noun}`, onclick: () => {
          const item = f.blank(); opened.add(item);
          f.top ? v.unshift(item) : v.push(item); touch(); draw();
          [...box.querySelectorAll(".item")].at(f.top ? 0 : -1)?.scrollIntoView({ behavior: "smooth", block: "center" });
        } }));
      draw();
      return box;
    }
    default:
      return h("label", {}, f.label, h("input", { value: v ?? "", oninput: e => set(e.target.value) }), hint);
  }
}

// ---------- Resumen ----------
async function dashboard(box) {
  const go = key => { tab = key; render(); scrollTo(0, 0); };
  const items = content.trabajos?.items || [];
  const noPrice = items.filter(w => w.price == null).length;
  const emptyCats = (content.trabajos?.categories || []).filter(c => !items.some(w => w.category === c.id));
  const stat = (n, label, key, tone = "") => h("button", { type: "button", className: `stat ${tone}`, onclick: () => go(key) },
    h("strong", { textContent: n }), h("span", { textContent: label }));
  const todo = h("ul", { className: "todo" });
  const addTodo = (ok, text, key) => todo.append(h("li", { className: ok ? "done" : "" }, h("span", { className: "tick", textContent: ok ? "✓" : "" }),
    h("span", { textContent: text }), !ok && key ? h("button", { type: "button", className: "ghost", textContent: "Ir →", onclick: () => go(key) }) : null));
  const t = content.tienda || {};
  addTodo(items.length > 0 && noPrice === 0, noPrice ? `${noPrice} de ${items.length} trabajos aún no tienen precio` : "Todos los trabajos tienen precio", "trabajos");
  addTodo(!!(t.bank?.number) || !t.transfer, "Datos de transferencia cargados", "tienda");
  addTodo(!!(t.notifyEmail || content.general?.email), "Correo para avisos de pedidos", "tienda");
  addTodo(!!t.terms, "Términos y condiciones de venta escritos", "tienda");
  addTodo(!!t.enabled, t.enabled ? "Tienda activa: la gente ya puede comprar" : "Tienda apagada: actívala cuando todo esté listo", "tienda");
  addTodo(emptyCats.length === 0, emptyCats.length ? `${emptyCats.length} secciones aún sin trabajos («Próximamente»): ${emptyCats.map(c => c.name).join(", ")}` : "Todas las secciones tienen trabajos", "trabajos");
  const stats = h("div", { className: "stats" }, h("p", { className: "empty", textContent: "Cargando…" }));
  const status = h("div", { className: "card" });
  box.replaceChildren(stats, h("div", { className: "card" }, h("h3", { className: "list-title", textContent: "Para dejar todo listo" }), todo), status);
  shopStatus(status);
  const money0 = n => Number(n).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
  try {
    const orders = (await api("orders")).orders;
    const n = st => orders.filter(o => o.s === st).length;
    const month = new Date().toISOString().slice(0, 7);
    const paid = orders.filter(o => o.s === "pagado" || o.s === "enviado");
    stats.replaceChildren(
      stat(n("pendiente"), "Pendientes de pago", "pedidos"),
      stat(n("pagado"), "Pagados por enviar", "pedidos", n("pagado") ? "hot" : ""),
      stat(n("enviado"), "Enviados", "pedidos"),
      stat(money0(paid.filter(o => (o.c || "").startsWith(month)).reduce((a, o) => a + o.t, 0)), "Vendido este mes", "pedidos"),
      stat(money0(paid.reduce((a, o) => a + o.t, 0)), "Vendido en total", "pedidos"));
  } catch (e) { stats.replaceChildren(h("p", { className: "empty", textContent: "Los pedidos aparecerán aquí cuando la tienda esté conectada." })); }
}

// ---------- Pedidos ----------
const STATUS = { pendiente: "Pendiente de pago", pagado: "Pagado", enviado: "Enviado", cancelado: "Cancelado" };
const when = iso => iso ? new Date(iso).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" }) : "";
const pill = st => h("span", { className: `pill ${st}`, textContent: STATUS[st] || st });

async function ordersView(box) {
  box.replaceChildren(h("p", { className: "empty", textContent: "Cargando pedidos…" }));
  let orders;
  try { orders = (await api("orders")).orders; }
  catch (e) { box.replaceChildren(h("p", { className: "error", textContent: e.message })); return; }

  let filter = "todos", q = "";
  const csv = () => {
    const rows = [["N.º", "Fecha", "Nombre", "Estado", "Pago", "Total"], ...orders.map(o => [o.id, o.c, o.n, STATUS[o.s] || o.s, o.p, o.t])];
    const text = rows.map(r => r.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = h("a", { href: URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv" })), download: "pedidos-pajarita.csv" });
    a.click();
  };
  const search = h("input", { type: "search", className: "search", placeholder: "Buscar por nombre o N.º de pedido…", oninput: e => { q = e.target.value.toLowerCase(); drawList(); } });
  const list = h("div", { className: "orders" });
  const drawList = () => {
    const shown = orders.filter(o => (filter === "todos" || o.s === filter) && (!q || `${o.id} ${o.n}`.toLowerCase().includes(q)));
    list.replaceChildren(
      ...(shown.length ? [] : [h("p", { className: "empty", textContent: orders.length ? "No hay pedidos con ese filtro." : "Todavía no hay pedidos." })]),
      ...shown.map(o => {
        const item = h("div", { className: "item fold" }), tag = pill(o.s);
        const head = h("button", { type: "button", className: "summary order-head" },
          h("span", { className: "names" }, h("strong", { textContent: `#${o.id} · ${o.n}` }),
            h("span", { className: "meta", textContent: `${when(o.c)} · ${money(o.t)} · ${o.p === "flow" ? "Flow" : "Transferencia"}` })),
          tag, h("span", { className: "chev", ariaHidden: "true" }));
        let body = null;
        head.onclick = async () => {
          if (body) { body.remove(); body = null; item.classList.remove("open"); return; }
          item.classList.add("open");
          body = h("div", { className: "order-body" }, h("p", { className: "empty", textContent: "Cargando…" }));
          item.append(body);
          try { orderDetail(body, (await api("order", { id: o.id })).order, o, () => { tag.className = `pill ${o.s}`; tag.textContent = STATUS[o.s]; }); }
          catch (e) { body.replaceChildren(h("p", { className: "error", textContent: e.message })); }
        };
        item.append(h("div", { className: "item-head" }, head));
        return item;
      }));
  };
  const draw = () => {
    box.replaceChildren(
      h("div", { className: "filters" }, ...["todos", ...Object.keys(STATUS)].map(k =>
        h("button", { type: "button", className: "chip", ariaPressed: String(k === filter), onclick: () => { filter = k; draw(); },
          textContent: `${k === "todos" ? "Todos" : STATUS[k]} (${orders.filter(o => k === "todos" || o.s === k).length})` })),
        h("button", { type: "button", className: "ghost", textContent: "Actualizar", onclick: () => ordersView(box) }),
        h("button", { type: "button", className: "ghost", textContent: "Descargar Excel (CSV)", onclick: csv })),
      search, list);
    drawList();
  };
  draw();
}

function orderDetail(box, o, row, redraw) {
  const c = o.customer;
  const kv = (k, v) => v ? [h("dt", { textContent: k }), h("dd", { textContent: v })] : [];
  const status = h("select", {}, ...Object.entries(STATUS).map(([v, t]) => h("option", { value: v, textContent: t, selected: v === o.status })));
  const tracking = h("input", { value: o.tracking || "", placeholder: "Ej.: N.º de seguimiento de Blue Express (opcional)" });
  const msg = h("span", { className: "status" });
  const save = h("button", { type: "button", className: "btn", textContent: "Guardar estado", onclick: async () => {
    save.disabled = true; msg.textContent = "Guardando…"; msg.className = "status";
    try {
      const r = (await api("orderStatus", { id: o.id, status: status.value, tracking: tracking.value })).order;
      row.s = r.status; o.tracking = r.tracking; o.status = r.status;
      msg.textContent = r.status === "enviado" || (r.status === "pagado" && o.payment === "transfer") ? "Guardado. Se le avisó por correo." : "Guardado."; msg.className = "status ok";
      redraw();
    } catch (e) { msg.textContent = e.message; msg.className = "status bad"; }
    save.disabled = false;
  } });
  box.replaceChildren(
    h("dl", { className: "kv" },
      ...kv("Nombre", c.name), ...kv("RUT", c.rut), ...kv("Correo", c.email), ...kv("Teléfono", c.phone),
      ...kv("Dirección", `${c.address}, ${c.city}`), ...kv("Región", Shop.REGIONS.find(r => r[0] === c.region)?.[1]),
      ...kv("Nota", c.note), ...kv("Envío", `${o.shipping.name}${o.shipping.pickup ? " (retiro)" : o.shipping.onDelivery ? " — por pagar al recibir" : ` — ${money(o.shipping.price)}`}`),
      ...kv("Pago", o.payment === "flow" ? "Flow (tarjeta)" : "Transferencia"),
      ...kv("Pagado el", when(o.paidAt))),
    h("table", { className: "lines" },
      ...o.items.map(i => h("tr", {}, h("td", { textContent: `${i.name}${i.fabric ? ` · tela: ${i.fabric}` : ""} × ${i.qty}` }), h("td", { textContent: money(i.price * i.qty) }))),
      h("tr", { className: "total" }, h("td", { textContent: "Total (sin envío por pagar)" }), h("td", { textContent: money(o.total) }))),
    h("div", { className: "order-actions" },
      h("label", {}, "Estado", status), h("label", {}, "Seguimiento", tracking), save, msg),
    h("p", { className: "hint", textContent: "Transferencia: cuando veas el pago en tu banco, márcalo como «Pagado». Al marcarlo «Enviado» se le avisa por correo con el seguimiento." }));
}

// ¿Qué falta configurar en Cloudflare? Solo dice sí/no, nunca muestra claves.
async function shopStatus(card) {
  try {
    const s = await api("shopStatus");
    const row = (ok, text, fix) => h("li", { className: ok ? "ok" : "bad" }, h("strong", { textContent: ok ? "✓ " : "✗ " }), text, !ok && fix ? h("span", { className: "hint", textContent: ` — ${fix}` }) : null);
    card.replaceChildren(h("h3", { className: "list-title", textContent: "Estado de la configuración" }),
      h("ul", { className: "checklist" },
        row(s.orders, "Almacén de pedidos conectado", "falta el KV «ORDERS» (ver README)"),
        row(s.flow, `Claves de Flow${s.flow ? (s.sandbox ? " (modo pruebas)" : " (cobra de verdad)") : ""}`, "faltan FLOW_API_KEY y FLOW_SECRET_KEY"),
        row(s.mail, "Correos de la tienda", "falta RESEND_API_KEY; sin él no se envían avisos, pero la tienda funciona")));
  } catch (e) { card.replaceChildren(h("p", { className: "error", textContent: e.message })); }
}

function render() {
  const tabBtn = t => h("button", { type: "button", role: "tab", textContent: t.title, ariaSelected: String(t.key === tab),
    onclick: () => { tab = t.key; render(); scrollTo(0, 0); } });
  $("#tabs").replaceChildren(tabBtn(TABS[0]), ...Object.entries(GROUPS).flatMap(([g, name]) =>
    [h("span", { className: "tabs-group", textContent: name }), ...TABS.filter(t => t.group === g).map(tabBtn)]));
  const t = TABS.find(t => t.key === tab);
  const headEl = () => h("div", { className: "tab-head" },
    h("h2", { textContent: t.title }),
    t.href && h("a", { className: "ghost view", href: "/" + t.href, target: "_blank", rel: "noopener", textContent: "Ver en el sitio ↗" }),
    t.desc && h("p", { className: "lead", textContent: t.desc }));
  if (t.dash) { const box = h("div", { className: "dash" }); $("#editor").replaceChildren(headEl(), box); return dashboard(box); }
  if (t.live) { // pestañas que no editan content.js
    const box = h("div", { className: "orders" });
    $("#editor").replaceChildren(headEl(), box);
    return ordersView(box);
  }
  const obj = content[t.key] ||= {};
  const hasLists = t.fields.some(f => f.type === "list");
  // Los campos sueltos (títulos, textos, fotos) van juntos en una tarjeta; cada lista va aparte.
  const draw = () => {
    const groups = [];
    for (const f of t.fields) {
      if (f.type === "list" || f.type === "group") { groups.push(field(f, obj, draw)); continue; }
      let card = groups.at(-1);
      if (!card?.classList.contains("card")) groups.push(card = h("div", { className: "card" }, hasLists && h("h3", { className: "list-title", textContent: "Ajustes" })));
      card.append(field(f, obj, draw));
    }
    const status = t.status && h("div", { className: "card" });
    $("#editor").replaceChildren(headEl(), status, ...groups);
    if (status) shopStatus(status);
  };
  draw();
}

// ---------- Entrar, guardar, salir ----------
async function open(pw) {
  password = pw;
  const data = await api("load");
  content = data.content; baseSha = data.sha;
  sessionStorage.setItem("adminPw", pw);
  $("#login").hidden = true; $("#app").hidden = false;
  render();
}

$("#login").onsubmit = async e => {
  e.preventDefault();
  const btn = $("#login button"); btn.disabled = true; $("#loginError").textContent = "";
  try { await open(e.target.password.value); }
  catch (err) { $("#loginError").textContent = err.message; }
  btn.disabled = false;
};

$("#save").onclick = async () => {
  const btn = $("#save"); btn.disabled = true; setStatus("Guardando…");
  const json = JSON.stringify(content);
  const images = Object.entries(uploads).filter(([p]) => json.includes(p)).map(([path, u]) => ({ path, sha: u.sha }));
  try {
    const r = await api("save", { content, baseSha, images });
    baseSha = r.sha;
    dirty = false;
    setStatus("Guardado. El sitio se actualiza en 1 o 2 minutos.", "ok");
  } catch (e) { setStatus(e.message, "bad"); btn.disabled = false; }
};

$("#logout").onclick = () => {
  if (dirty && !confirm("Tienes cambios sin guardar. ¿Salir igual?")) return;
  dirty = false; sessionStorage.removeItem("adminPw"); location.reload();
};

addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); if (!$("#save").disabled) $("#save").click(); } });
addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });

// Si ya entraste en esta pestaña, no vuelve a pedir la contraseña.
const saved = sessionStorage.getItem("adminPw");
if (saved) open(saved).catch(() => sessionStorage.removeItem("adminPw"));
