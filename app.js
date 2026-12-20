// ---------- Datos ----------
// Todo el contenido vive en content.js y se edita desde el panel /admin.
const C = window.CONTENT;

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clp = n => Number(n).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const get = path => path.split(".").reduce((o, k) => o?.[k], C) ?? "";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Formato mínimo para los textos del panel: **negrita**, párrafos separados por una línea en blanco y listas con "- ".
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const md = s => String(s ?? "").trim().split(/\n\s*\n/).filter(Boolean).map(b => {
  const lines = b.split("\n").map(l => l.trim()).filter(Boolean);
  const items = lines.filter(l => l.startsWith("- "));
  if (items.length && items.length === lines.length) return `<ul>${items.map(l => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
  return `<p>${lines.map(inline).join("<br>")}</p>`;
}).join("");

// ---------- WhatsApp ----------
// wa.me solo acepta dígitos: si en el panel se escribió «+56 9 …», se limpian los espacios y el «+».
// Mientras no haya número, los botones llevan a Contacto.
const waNumber = String(C.general.whatsapp || "").replace(/\D/g, "");
const waLink = (text = "") => waNumber ? `https://wa.me/${waNumber}${text ? `?text=${encodeURIComponent(text)}` : ""}` : "/contacto";
const setWa = (a, text) => { a.href = waLink(text); if (waNumber) { a.target = "_blank"; a.rel = "noopener"; } else a.removeAttribute("target"); };
$$("a.wa").forEach(a => setWa(a, "Hola Maca! Vi tu página y quería hacerte una consulta."));

// ---------- Textos fijos de cada sección ----------
$$("[data-t]").forEach(el => (el.textContent = get(el.dataset.t)));
$$("[data-md]").forEach(el => (el.innerHTML = inline(get(el.dataset.md))));
$("#heroImg").src = C.hero.image;
$("#aboutImg").src = C.sobre.image;
$("#aboutText").innerHTML = md(C.sobre.text);
$("#year").textContent = new Date().getFullYear();
// El enlace a los términos de venta solo aparece si la tienda está activa y hay texto escrito.
{ const m = C.general?.email || "pedidospajarita@gmail.com", l = $("#legalMail"); l.textContent = m; l.href = `mailto:${m}`; }
$("#termsLink").hidden = !(C.tienda?.enabled && String(C.tienda?.terms || "").trim());

// ---------- Menú (celular) ----------
const nav = $("#nav"), menuBtn = $("#menuBtn");
const setMenu = open => { nav.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", open); menuBtn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú"); };
menuBtn.onclick = () => setMenu(!nav.classList.contains("open"));
$("#menu").addEventListener("click", e => e.target.closest("a") && setMenu(false));
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 8), { passive: true });

// ---------- Trabajos ----------
const cats = C.trabajos.categories?.length ? C.trabajos.categories : [{ id: "", name: "" }];
const catOf = w => cats.some(c => c.id === w.category) ? w.category : cats[0].id;
const items = C.trabajos.items;
const work = id => items.find(w => w.id === id);
// Una pieza upcycling se compra con el mismo carrito: se ve como un producto único (1 unidad, sin elegir tela).
// Las piezas upcycling pueden tener varias fotos (imgs); las antiguas con una sola (img) siguen funcionando.
const photosOf = u => Array.isArray(u.imgs) && u.imgs.length ? u.imgs : u.img ? [u.img] : [];
const piece = id => { const u = (C.upcycling?.items || []).find(x => x.id === id); return u && !u.sold ? { id: u.id, name: u.name, price: u.price, imgs: photosOf(u), availability: "inmediata", unique: true } : null; };
const item = id => work(id) || piece(id);
const coverOf = w => w.imgs?.[0] || "";
const priceText = w => w.price ? clp(w.price) : "Precio a consultar";
const badge = w => Shop.soldOut(w) ? `<span class="badge">Agotado</span>` : w.availability === "inmediata"
  ? `<span class="badge now">Entrega inmediata</span>`
  : `<span class="badge">A pedido · ${esc(C.general.production)}</span>`;
const wantText = (w, fabric) => `Hola Maca! Me interesa «${w.name}»${fabric ? ` en la tela «${fabric}»` : ""}, que vi en tu página.`;

const card = (w, i) => `
  <a class="card" href="/trabajo/${encodeURIComponent(w.id)}">
    <div class="card-img">${coverOf(w) ? `<img ${i > 3 ? 'loading="lazy" ' : ""}src="${esc(coverOf(w))}" alt="${esc(w.name)}">` : ""}</div>
    <div class="card-body">
      <h3>${esc(w.name)}</h3>
      <p class="price">${priceText(w)}</p>
      ${badge(w)}
    </div>
  </a>`;

// Colecciones en el inicio: la foto del primer trabajo de cada una. Las que aún no tienen trabajos se ven igual, como «Próximamente».
const groups = cats.map(c => ({ ...c, items: items.filter(w => catOf(w) === c.id) }));
$("#collections").innerHTML = groups.map(g => g.items.length ? `
  <a class="collection" href="/trabajos/${encodeURIComponent(g.id)}">
    <div class="card-img">${coverOf(g.items[0]) ? `<img loading="lazy" src="${esc(coverOf(g.items[0]))}" alt="">` : ""}</div>
    <h3>${esc(g.name)}</h3>
    <p class="muted">${esc(g.desc)}</p>
    <span class="link">Ver ${g.items.length} ${g.items.length === 1 ? "trabajo" : "trabajos"} →</span>
  </a>` : `
  <a class="collection soon" href="/trabajos/${encodeURIComponent(g.id)}">
    <div class="card-img"><span>Próximamente</span></div>
    <h3>${esc(g.name)}</h3>
    <p class="muted">${esc(g.desc)}</p>
    <span class="link">Ver sección →</span>
  </a>`).join("");

// Filtro por colección: vive en la URL (#trabajos/lectores) para que se pueda compartir.
function renderWorks(filter) {
  const shown = filter ? items.filter(w => catOf(w) === filter) : items;
  $("#chips").innerHTML = groups.length > 1 ? [{ id: "", name: "Todos" }, ...groups].map(g => `
    <a class="chip${g.items && !g.items.length ? " soon" : ""}" href="/trabajos${g.id ? "/" + encodeURIComponent(g.id) : ""}"${g.id === filter ? ' aria-current="true"' : ""}>${esc(g.name)}</a>`).join("") : "";
  const sec = groups.find(g => g.id === filter);
  $("#works").innerHTML = shown.length ? shown.map(card).join("")
    : sec ? `<div class="soon-box"><img class="deco-soon" src="img/deco/pajaro-rosa.webp" alt="" aria-hidden="true"><h2>${esc(sec.name)}</h2><p class="muted">Esta sección está en preparación: pronto subiré trabajos aquí.</p>
        <p class="muted">¿Buscas algo así? Cuéntame y lo hago a tu pedido.</p><a class="btn wa-soon">Escríbeme por WhatsApp</a></div>`
    : `<p class="muted">Pronto subiré trabajos aquí.</p>`;
  const soon = $(".wa-soon"); if (soon) setWa(soon, `Hola Maca! Vi la sección «${sec.name}» en tu página. ¿Me puedes hacer algo así?`);
}

// ---------- Ficha de un trabajo ----------
const fabrics = C.telas.items;
function renderWork(w) {
  const n = w.imgs.length, avail = Shop.fabricsFor(w), mode = w.fabricChoice || "optional", sell = Shop.sellable(w);
  $("#workView").innerHTML = `
  <article class="work" data-id="${esc(w.id)}">
    <div class="gallery">
      <figure class="viewer">${n ? `<img src="${esc(w.imgs[0])}" alt="${esc(w.name)}">` : ""}
        ${n > 1 ? `<button type="button" class="arrow prev" data-step="-1" aria-label="Foto anterior">‹</button>
        <button type="button" class="arrow next" data-step="1" aria-label="Foto siguiente">›</button>` : ""}
      </figure>
      ${n > 1 ? `<div class="thumbs">${w.imgs.map((src, i) => `<button type="button" data-i="${i}" aria-label="Ver foto ${i + 1} de ${n}"${i ? "" : ' aria-current="true"'}><img loading="lazy" src="${esc(src)}" alt=""></button>`).join("")}</div>` : ""}
    </div>
    <div class="info">
      <p class="eyebrow">${esc(cats.find(c => c.id === catOf(w))?.name)}</p>
      <h1>${esc(w.name)}</h1>
      <p class="price">${priceText(w)}${w.price && !sell ? ` <span class="small muted">precio de referencia</span>` : ""}</p>
      ${badge(w)}
      ${String(w.desc || "").trim() ? `<div class="prose">${md(w.desc)}</div>` : ""}
      ${avail.length ? `<fieldset class="pick-fabric" data-mode="${mode}"><legend>¿En qué tela lo quieres? <span class="muted">(${mode === "required" ? "obligatoria" : "opcional"})</span></legend>
        ${avail.map(f => `<label title="${esc(f.name)}"><input type="radio" name="fabric" value="${esc(f.name)}"><img src="${esc(f.img)}" alt=""><span>${esc(f.name)}</span></label>`).join("")}
      </fieldset>` : ""}
      ${sell && Shop.hasStock(w) ? `<p class="small muted">Máximo ${Shop.maxQty(w)} por pedido.</p>` : ""}
      ${sell ? `<div class="buy">
          <div class="qty" role="group" aria-label="Cantidad">
            <button type="button" data-qty="-1" aria-label="Menos">−</button><output>1</output><button type="button" data-qty="1" aria-label="Más">+</button>
          </div>
          <button type="button" class="btn add-cart">Agregar al carrito</button>
        </div>
        <p class="form-msg" role="status" aria-live="polite"></p>
        <a class="link wa-want">¿Dudas? Escríbeme por WhatsApp</a>`
      : `<a class="btn full wa-want">${Shop.enabled() ? "Consultar por WhatsApp" : "Lo quiero"}</a>
        <p class="small muted">${Shop.soldOut(w) ? "Está agotado por ahora. Escríbeme y te aviso cuando vuelva a haber." : Shop.enabled() ? "Este producto todavía no está disponible en la tienda. Escríbeme y te cuento." : "Te abre WhatsApp con el mensaje listo. Ahí te confirmo precio y plazo."}</p>`}
    </div>
  </article>`;
  setWa($(".wa-want"), wantText(w));
}
const wv = $("#workView");
// Elegir una tela cambia el mensaje de WhatsApp; volver a tocarla la quita.
wv.addEventListener("click", e => {
  if (Shop.workClick(e, wv)) return;
  const r = e.target.closest(".pick-fabric input");
  if (r && r.dataset.was === "1" && r.closest(".pick-fabric").dataset.mode !== "required") { r.checked = false; }
  $$(".pick-fabric input", wv).forEach(x => (x.dataset.was = x.checked ? "1" : ""));
  if (r) setWa($(".wa-want", wv), wantText(work($(".work").dataset.id), $(".pick-fabric input:checked", wv)?.value));
  const t = e.target.closest(".thumbs [data-i]"), s = e.target.closest("[data-step]");
  if (t) showPhoto(Number(t.dataset.i));
  if (s) showPhoto(Number($(".work").dataset.i || 0) + Number(s.dataset.step));
});
function showPhoto(i) {
  const el = $(".work"), w = work(el.dataset.id), n = w.imgs.length;
  i = (i + n) % n; el.dataset.i = i;
  const img = $(".viewer img", el);
  img.src = w.imgs[i];
  if (!calm) img.animate([{ opacity: .2, transform: "scale(1.03)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "ease-out" });
  $$(".thumbs button", el).forEach((b, j) => j === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"));
}
let touchX = null;
wv.addEventListener("touchstart", e => { if (e.target.closest(".viewer")) touchX = e.touches[0].clientX; }, { passive: true });
wv.addEventListener("touchend", e => {
  if (touchX == null || !$(".work .thumbs")) return;
  const dx = e.changedTouches[0].clientX - touchX; touchX = null;
  if (Math.abs(dx) > 40) showPhoto(Number($(".work").dataset.i || 0) + (dx < 0 ? 1 : -1));
});

// ---------- Telas ----------
$("#fabrics").innerHTML = fabrics.length ? fabrics.map(f => `
  <div class="fabric${f.available ? "" : " out"}">
    <div class="swatch">${f.img ? `<img loading="lazy" src="${esc(f.img)}" alt="Tela ${esc(f.name)}">` : ""}${f.available ? "" : `<span class="badge">Agotada</span>`}</div>
    <h3>${esc(f.name)}</h3>
    ${f.available ? `<a class="link wa-fabric" data-name="${esc(f.name)}">Consultar por esta tela →</a>` : ""}
  </div>`).join("") : `<p class="muted">Pronto subiré las telas disponibles.</p>`;
$$(".wa-fabric").forEach(a => setWa(a, `Hola Maca! Me gusta la tela «${a.dataset.name}». ¿Qué me puedes hacer con ella?`));

// ---------- Upcycling ----------
// Piezas únicas hechas con tela de prendas rescatadas: una foto, precio y un «Lo quiero»; las vendidas quedan en gris.
const upItems = C.upcycling?.items || [];
$("#upcyclingItems").innerHTML = upItems.length ? upItems.map((u, i) => `
  <div class="card up${u.sold ? " out" : ""}">
    <div class="card-img" data-id="${esc(u.id)}" data-i="0">${photosOf(u)[0] ? `<img ${i > 3 ? 'loading="lazy" ' : ""}src="${esc(photosOf(u)[0])}" alt="${esc(u.name)}">` : ""}
      ${photosOf(u).length > 1 ? `<button type="button" class="arrow prev" data-ph="-1" aria-label="Foto anterior">‹</button><button type="button" class="arrow next" data-ph="1" aria-label="Foto siguiente">›</button><span class="count">1 / ${photosOf(u).length}</span>` : ""}
    </div>
    <div class="card-body">
      <h3>${esc(u.name)}</h3>
      <p class="price">${priceText(u)}</p>
      ${u.sold ? `<span class="badge">Vendida</span>` : `<span class="badge now">Pieza única</span>`}
      ${String(u.desc || "").trim() ? `<div class="prose small muted">${md(u.desc)}</div>` : ""}
      ${u.sold ? "" : Shop.sellable(u) ? `<button type="button" class="btn add-up" data-id="${esc(u.id)}">Agregar al carrito</button><p class="form-msg small" role="status" aria-live="polite"></p>`
        : `<a class="link wa-up" data-name="${esc(u.name)}">${Shop.enabled() ? "Consultar por esta pieza →" : "Lo quiero →"}</a>`}
    </div>
  </div>`).join("") : `<p class="muted">Pronto subiré piezas únicas aquí.</p>`;
// Bloque de upcycling en el inicio (foto + texto). Sin foto propia usa la de la primera pieza; sin ninguna, queda solo el texto.
const upHomeImg = C.upcycling?.homeImage || photosOf(upItems[0] || {})[0];
upHomeImg ? ($("#upHomeImg").src = upHomeImg) : $(".feature").classList.add("no-img");
$("#upHomeText").innerHTML = md(C.upcycling?.homeText);
setWa($(".wa-uphome"), "Hola Maca! Vi tus piezas upcycling en tu página y quería hacerte una consulta.");
$("#upcyclingItems").addEventListener("click", e => {
  const a = e.target.closest("[data-ph]");
  if (a) { // pasar de foto en una pieza con varias
    const box = a.closest(".card-img"), u = upItems.find(x => x.id === box.dataset.id), ph = photosOf(u), i = (Number(box.dataset.i) + Number(a.dataset.ph) + ph.length) % ph.length;
    box.dataset.i = i; $("img", box).src = ph[i]; $(".count", box).textContent = `${i + 1} / ${ph.length}`;
    return;
  }
  const b = e.target.closest(".add-up"); if (!b) return;
  Shop.addFrom(b, b.dataset.id, "", 1);
  const msg = b.nextElementSibling; msg.className = "form-msg ok small"; msg.innerHTML = `Agregada al carrito ✓ <a href="#carrito">Ver carrito</a>`;
});
$$(".wa-up").forEach(a => setWa(a, `Hola Maca! Me interesa la pieza upcycling «${a.dataset.name}», que vi en tu página. ¿Todavía está disponible?`));

// ---------- Cómo comprar ----------
const stepsHtml = C.comprar.steps.map((s, i) => `<li><span>${i + 1}</span><h3>${esc(s.title)}</h3><p>${inline(s.text)}</p></li>`).join("");
$("#steps").innerHTML = stepsHtml;
$("#homeSteps").innerHTML = stepsHtml;
$("#facts").innerHTML = C.comprar.facts.map(f => `<div class="fact"><h3>${esc(f.title)}</h3>${md(f.text)}</div>`).join("");
$("#faq").innerHTML = C.comprar.faq.map(f => `<details><summary>${esc(f.q)}</summary>${md(f.a)}</details>`).join("");

// ---------- Contacto ----------
const ig = String(C.general.instagram || "").replace(/^@/, "").trim();
const tt = String(C.general.tiktok || "").replace(/^@/, "").trim();
$("#contactList").innerHTML = [
  waNumber && `<li><span>WhatsApp</span><a href="${waLink()}" target="_blank" rel="noopener">+${esc(waNumber.replace(/^(56)(9)(\d{4})(\d{4})$/, "$1 $2 $3 $4"))}</a></li>`,
  ig && `<li><span>Instagram</span><a href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">@${esc(ig)}</a></li>`,
  tt && `<li><span>TikTok</span><a href="https://www.tiktok.com/@${encodeURIComponent(tt)}" target="_blank" rel="noopener">@${esc(tt)}</a></li>`,
  C.general.email && `<li><span>Correo</span><a href="mailto:${esc(C.general.email)}">${esc(C.general.email)}</a></li>`,
].filter(Boolean).join("");
// Sin número, el botón flotante no tiene adónde llevar.
$(".wa-float").hidden = !waNumber;

// ---------- Animaciones ----------
// Los bloques aparecen suavemente al entrar en pantalla; los que entran juntos (tarjetas, pasos, telas…) van en cascada.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = !calm && "IntersectionObserver" in window && new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => {
  e.target.style.setProperty("--d", `${Math.min(i, 8) * 80}ms`);
  e.target.classList.add("in");
  seen.unobserve(e.target);
}), { rootMargin: "0px 0px -6% 0px" });
const revealSel = ".block-head, .collection, .steps li, .card, .fabric, .fact, .faq-title, .faq details, .about > *, .feature > *, .contact-list li, .chips, .center, .gallery, .info";
const reveal = root => seen && $$(revealSel, root).filter(el => !("reveal" in el.dataset)).forEach(el => { el.dataset.reveal = ""; seen.observe(el); });

// ---------- Secciones: una a la vez, según el #ancla de la URL ----------
// La ficha de cada trabajo vive en #trabajo/<id> y el filtro en #trabajos/<colección>; en el menú queda marcado «Trabajos».
const sections = $$("#main > section");
const baseTitle = document.title;
function route() {
  // Los trabajos y colecciones tienen URL propia (/trabajo/<id>, /trabajos/<colección>) para que Google las indexe;
  // el resto de las secciones y la tienda siguen con #ancla. Si hay #ancla, manda ella.
  const pm = location.hash.length < 2 && location.pathname.match(/^\/(trabajos?|telas|patrones|como-comprar|sobre-mi|contacto)(?:\/([^/]+))?\/?$/);
  let [id, sub = ""] = pm ? [pm[1], pm[2] || ""] : location.hash.slice(1).split("/");
  if (id === "upcycling") return history.replaceState(null, "", "/patrones"), route(); // nombre antiguo de la sección
  const key = decodeURIComponent(sub);
  // Carrito, compra y pedido existen solo con la tienda activa (y los términos, solo si hay texto).
  if (Shop.PAGES.includes(id) && !(Shop.enabled() && (id !== "terminos" || String(C.tienda?.terms || "").trim()))) return history.replaceState(null, "", "#inicio"), route();
  const w = id === "trabajo" && work(key);
  if (id === "trabajo" && !w) return history.replaceState(null, "", "/trabajos"), route();
  const page = sections.find(s => s.id === id) || sections[0];
  if (w) renderWork(w);
  if (page.id === "trabajos") renderWorks(groups.some(g => g.id === key) ? key : "");
  Shop.render(page.id, key);
  const menuId = w ? "trabajos" : page.id;
  sections.forEach(s => (s.hidden = s !== page));
  $$("#menu a").forEach(a => {
    const on = (a.getAttribute("href").replace(/^[#/]/, "") || "inicio") === menuId;
    a.classList.toggle("active", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  document.title = page === sections[0] ? baseTitle : `${w ? w.name : page.dataset.title || $(`#menu a[href$="${page.id}"]`).textContent} · Pajarita`;
  // Cambiar de filtro no salta arriba: la persona sigue viendo los botones.
  if (!(page.id === "trabajos" && document.body.dataset.page === "trabajos")) {
    scrollTo({ top: 0, behavior: "instant" });
    if (!calm) page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-out" });
  }
  reveal(page);
  document.body.dataset.page = page.id;
}
addEventListener("hashchange", route);
addEventListener("popstate", route);
// Los enlaces a las páginas con URL propia (/trabajo…, /trabajos…, /telas, /patrones, /como-comprar) cambian de vista
// sin recargar; los #ancla (tienda…) desde una de esas páginas vuelven a la portada con su ancla.
// «Inicio» apunta a «/» (no a #inicio) para que Google lo lea como enlace a la portada desde cada página.
document.addEventListener("click", e => {
  const a = e.target.closest?.("a[href]");
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  const href = a.getAttribute("href");
  if (!/^\/((trabajos?|telas|patrones|como-comprar|sobre-mi|contacto)(\/|$)|$)/.test(href) && !(href.length > 1 && href[0] === "#" && location.pathname !== "/")) return;
  e.preventDefault();
  history.pushState(null, "", href[0] === "#" ? "/" + href : href);
  route();
});
Shop.init();
route();
