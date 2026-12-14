// Contenido visible en el HTML que entrega el Worker, para que Google lo lea sin ejecutar JavaScript.
// index.html trae las secciones vacías y app.js las llena en el navegador; sin esto, Google veía casi la misma
// página en cada /trabajo/<id> y /trabajos/<colección> y las marcaba como duplicadas.
// app.js vuelve a dibujar todo al cargar (con carrito, telas y botones), así que este HTML solo tiene que
// mostrar lo mismo que verá la persona: usa las mismas clases y los mismos textos de content.js.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const md = s => String(s ?? "").trim().split(/\n\s*\n/).filter(Boolean).map(b => {
  const lines = b.split("\n").map(l => l.trim()).filter(Boolean);
  const items = lines.filter(l => l.startsWith("- "));
  if (items.length && items.length === lines.length) return `<ul>${items.map(l => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
  return `<p>${lines.map(inline).join("<br>")}</p>`;
}).join("");
const get = (C, path) => path.split(".").reduce((o, k) => o?.[k], C) ?? "";
const clp = n => Number(n).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const priceText = w => (w.price ? clp(w.price) : "Precio a consultar");
const photosOf = u => (Array.isArray(u.imgs) && u.imgs.length ? u.imgs : u.img ? [u.img] : []);
const hasStock = w => w.stock !== null && w.stock !== undefined && w.stock !== "" && Number.isFinite(Number(w.stock));
const soldOut = w => hasStock(w) && Math.floor(Number(w.stock)) <= 0;

function setup(C) {
  const cats = C.trabajos.categories?.length ? C.trabajos.categories : [{ id: "", name: "" }];
  const catOf = w => (cats.some(c => c.id === w.category) ? w.category : cats[0].id);
  const items = C.trabajos.items || [];
  const groups = cats.map(c => ({ ...c, items: items.filter(w => catOf(w) === c.id) }));
  const badge = w => soldOut(w) ? `<span class="badge">Agotado</span>` : w.availability === "inmediata"
    ? `<span class="badge now">Entrega inmediata</span>`
    : `<span class="badge">A pedido · ${esc(C.general.production)}</span>`;
  const card = (w, i) => `
  <a class="card" href="/trabajo/${encodeURIComponent(w.id)}">
    <div class="card-img">${w.imgs?.[0] ? `<img ${i > 3 ? 'loading="lazy" ' : ""}src="${esc(w.imgs[0])}" alt="${esc(w.name)}">` : ""}</div>
    <div class="card-body">
      <h3>${esc(w.name)}</h3>
      <p class="price">${priceText(w)}</p>
      ${badge(w)}
    </div>
  </a>`;
  return { cats, catOf, items, groups, badge, card };
}

// Llena el contenido de cada sección (lo mismo que hace app.js en el navegador).
const FILL = {
  inicio: (C, { groups }) => ({
    heroImg: C.hero.image,
    collections: groups.filter(g => g.items.length).map(g => `
  <a class="collection" href="/trabajos/${encodeURIComponent(g.id)}">
    <div class="card-img">${g.items[0].imgs?.[0] ? `<img loading="lazy" src="${esc(g.items[0].imgs[0])}" alt="">` : ""}</div>
    <h3>${esc(g.name)}</h3>
    <p class="muted">${esc(g.desc)}</p>
    <span class="link">Ver ${g.items.length} ${g.items.length === 1 ? "trabajo" : "trabajos"} →</span>
  </a>`).join(""),
    upHomeText: md(C.upcycling?.homeText),
    homeSteps: steps(C),
  }),
  trabajos: (C, { groups, items, catOf, card }, view) => {
    const filter = view.filter || "";
    const shown = filter ? items.filter(w => catOf(w) === filter) : items;
    return {
      chips: groups.length > 1 ? [{ id: "", name: "Todos" }, ...groups].map(g => `
    <a class="chip${g.items && !g.items.length ? " soon" : ""}" href="/trabajos${g.id ? "/" + encodeURIComponent(g.id) : ""}"${g.id === filter ? ' aria-current="true"' : ""}>${esc(g.name)}</a>`).join("") : "",
      works: shown.map(card).join(""),
    };
  },
  trabajo: (C, { cats, catOf, badge }, { work: w }) => ({
    workView: `
  <article class="work" data-id="${esc(w.id)}">
    <div class="gallery">
      <figure class="viewer">${w.imgs?.[0] ? `<img src="${esc(w.imgs[0])}" alt="${esc(w.name)}">` : ""}</figure>
    </div>
    <div class="info">
      <p class="eyebrow">${esc(cats.find(c => c.id === catOf(w))?.name)}</p>
      <h1>${esc(w.name)}</h1>
      <p class="price">${priceText(w)}</p>
      ${badge(w)}
      ${String(w.desc || "").trim() ? `<div class="prose">${md(w.desc)}</div>` : ""}
    </div>
  </article>`,
  }),
  telas: C => ({
    fabrics: (C.telas.items || []).map(f => `
  <div class="fabric${f.available ? "" : " out"}">
    <div class="swatch">${f.img ? `<img loading="lazy" src="${esc(f.img)}" alt="Tela ${esc(f.name)}">` : ""}${f.available ? "" : `<span class="badge">Agotada</span>`}</div>
    <h3>${esc(f.name)}</h3>
  </div>`).join(""),
  }),
  upcycling: C => ({
    upcyclingItems: (C.upcycling?.items || []).map((u, i) => `
  <div class="card up${u.sold ? " out" : ""}">
    <div class="card-img">${photosOf(u)[0] ? `<img ${i > 3 ? 'loading="lazy" ' : ""}src="${esc(photosOf(u)[0])}" alt="${esc(u.name)}">` : ""}</div>
    <div class="card-body">
      <h3>${esc(u.name)}</h3>
      <p class="price">${priceText(u)}</p>
      ${u.sold ? `<span class="badge">Vendida</span>` : `<span class="badge now">Pieza única</span>`}
      ${String(u.desc || "").trim() ? `<div class="prose small muted">${md(u.desc)}</div>` : ""}
    </div>
  </div>`).join(""),
  }),
  "como-comprar": C => ({
    steps: steps(C),
    facts: (C.comprar.facts || []).map(f => `<div class="fact"><h3>${esc(f.title)}</h3>${md(f.text)}</div>`).join(""),
    faq: (C.comprar.faq || []).map(f => `<details><summary>${esc(f.q)}</summary>${md(f.a)}</details>`).join(""),
  }),
  "sobre-mi": C => ({ aboutImg: C.sobre.image, aboutText: md(C.sobre.text) }),
  contacto: () => ({}),
};
function steps(C) {
  return (C.comprar.steps || []).map((s, i) => `<li><span>${i + 1}</span><h3>${esc(s.title)}</h3><p>${inline(s.text)}</p></li>`).join("");
}

// view = { section: "trabajo" | "trabajos" | "telas" | …, work?, filter? }
export function prerender(html, C, view) {
  const fill = FILL[view.section];
  if (!fill) return html;
  const S = setup(C);
  const parts = fill(C, S, view);
  return html.replace(/<section id="([\w-]+)"([^>]*)>([\s\S]*?)<\/section>/g, (all, id, attrs, body) => {
    // Solo la sección de esta URL queda visible (app.js hace lo mismo al cargar), así hay un solo h1 a la vista.
    if (id !== view.section) return /\shidden\b/.test(attrs) ? all : `<section id="${id}"${attrs} hidden>${body}</section>`;
    body = body
      .replace(/(<(\w+)[^>]*\sdata-t="([\w.]+)"[^>]*>)(<\/\2>)/g, (m, open, tag, path, close) => open + esc(get(C, path)) + close)
      .replace(/(<(\w+)[^>]*\sdata-md="([\w.]+)"[^>]*>)(<\/\2>)/g, (m, open, tag, path, close) => open + inline(get(C, path)) + close);
    for (const [elId, value] of Object.entries(parts)) {
      if (!value) continue;
      // Imágenes: se completa el src; contenedores vacíos: se llena el interior.
      body = body
        .replace(new RegExp(`<img id="${elId}"`), () => `<img id="${elId}" src="${esc(value)}"`)
        .replace(new RegExp(`(<(\\w+)[^>]*\\sid="${elId}"[^>]*>)(</\\2>)`), (m, open, tag, close) => open + value + close);
    }
    return `<section id="${id}"${attrs}>${body}</section>`;
  });
}
