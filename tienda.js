// Carrito, compra y pedido. Se carga antes que app.js y recién usa sus utilidades ($, esc, clp, md, work, C…)
// cuando app.js ya las definió. El panel (/admin) también lo carga, solo para las regiones.
window.Shop = (() => {
  const REGIONS = [["XV", "Arica y Parinacota"], ["I", "Tarapacá"], ["II", "Antofagasta"], ["III", "Atacama"], ["IV", "Coquimbo"], ["V", "Valparaíso"],
    ["RM", "Metropolitana de Santiago"], ["VI", "O'Higgins"], ["VII", "Maule"], ["XVI", "Ñuble"], ["VIII", "Biobío"], ["IX", "La Araucanía"],
    ["XIV", "Los Ríos"], ["X", "Los Lagos"], ["XI", "Aysén"], ["XII", "Magallanes"]];
  const KEY = "pajarita-cart-v1", MAX_QTY = 20;
  const T = () => window.CONTENT?.tienda || {};
  const enabled = () => !!T().enabled;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  // ---------- RUT ----------
  const rutClean = s => String(s || "").replace(/[.\s-]/g, "").toUpperCase();
  const rutOk = raw => {
    const s = rutClean(raw);
    if (!/^\d{7,8}[\dK]$/.test(s)) return false;
    let sum = 0, mul = 2;
    for (let i = s.length - 2; i >= 0; i--) { sum += Number(s[i]) * mul; mul = mul === 7 ? 2 : mul + 1; }
    const r = 11 - (sum % 11);
    return s.at(-1) === (r === 11 ? "0" : r === 10 ? "K" : String(r));
  };
  const rutFormat = raw => {
    const s = rutClean(raw);
    return s.length < 2 ? s : s.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + s.at(-1);
  };

  // ---------- Carrito (guardado en el navegador) ----------
  const read = () => {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(c) ? c.filter(l => l && typeof l.id === "string").map(l => ({ id: l.id, fabric: String(l.fabric || ""), qty: clamp(Math.round(Number(l.qty)) || 1, 1, MAX_QTY) })) : [];
    } catch { return []; }
  };
  const write = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* modo privado: el carrito dura mientras la página esté abierta */ } refresh(); };

  // Líneas con su producto actual; las que ya no se pueden comprar (borradas o sin precio) se descartan.
  const lines = () => read().map(l => ({ ...l, w: item(l.id) })).filter(l => l.w && l.w.price > 0 && maxQty(l.w) > 0).map(l => l.w.unique ? { ...l, qty: 1 } : { ...l, qty: Math.min(l.qty, maxQty(l.w)) });
  const subtotal = ls => ls.reduce((s, l) => s + l.w.price * l.qty, 0);
  const count = () => lines().reduce((s, l) => s + l.qty, 0);
  // Stock máximo por pedido (campo «stock» del trabajo): vacío = hasta MAX_QTY; 0 = agotado.
  const hasStock = w => w.stock !== null && w.stock !== undefined && w.stock !== "" && Number.isFinite(Number(w.stock));
  const maxQty = w => w.unique ? 1 : hasStock(w) ? clamp(Math.floor(Number(w.stock)), 0, MAX_QTY) : MAX_QTY;
  const soldOut = w => !w.unique && hasStock(w) && maxQty(w) === 0;
  const sellable = w => enabled() && w.price > 0 && !w.sold && maxQty(w) > 0;
  const fabricsFor = w => (w.fabricChoice || "optional") === "none" ? []
    : fabrics.filter(f => f.available && f.img && (!w.fabrics?.length || w.fabrics.includes(f.id)));

  let flying = 0;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function refresh() {
    const btn = $("#cartBtn"), n = count();
    if (!btn) return;
    btn.hidden = !enabled();
    const badge = $("#cartCount");
    // Mientras una bolita va volando, el contador espera a que llegue (ver fly).
    if (!flying) { badge.textContent = n; badge.hidden = !n; }
    btn.setAttribute("aria-label", n ? `Carrito, ${n} ${n === 1 ? "producto" : "productos"}` : "Carrito");
  }

  function add(id, fabric, qty) {
    const c = read(), hit = c.find(l => l.id === id && l.fabric === fabric), w = item(id);
    if (!w) return false;
    // El tope vale por producto, sumando todas sus telas.
    const room = maxQty(w) - c.filter(l => l.id === id && l.fabric !== fabric).reduce((s, l) => s + l.qty, 0) - (hit ? hit.qty : 0);
    if (room < 1) return false;
    const add = Math.min(qty, room);
    hit ? (hit.qty += add) : c.push({ id, fabric, qty: clamp(add, 1, MAX_QTY) });
    write(c);
    return add < qty ? "capped" : true;
  }

  // Agrega y anima: una bolita vuela desde el botón hasta el carrito; al llegar, el contador cambia y el carrito da un saltito.
  function addFrom(btn, id, fabric, qty) {
    const before = count(), done = add(id, fabric, qty);
    if (done) fly(btn, before);
    return done;
  }
  function fly(from, before) {
    const cart = $("#cartBtn");
    if (!cart || cart.hidden) return;
    const bump = () => { cart.classList.remove("bump", "shrink"); void cart.offsetWidth; cart.classList.add("bump"); };
    if (!from || calm()) return bump();
    // El contador sigue mostrando lo de antes hasta que la bolita llega.
    flying++;
    if (before != null) { const badge = $("#cartCount"); badge.textContent = before; badge.hidden = !before; }
    const a = from.getBoundingClientRect(), b = cart.getBoundingClientRect();
    const dot = document.createElement("span");
    dot.className = "cart-fly";
    dot.style.left = `${a.left + a.width / 2}px`; dot.style.top = `${a.top + a.height / 2}px`;
    document.body.append(dot);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = dot.animate([
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% + ${dy * .5 - 60}px)) scale(1.15)`, opacity: 1, offset: .5 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.4)`, opacity: .6 }
    ], { duration: 650, easing: "cubic-bezier(.5,0,.5,1)" });
    const land = () => { dot.remove(); flying = Math.max(0, flying - 1); refresh(); bump(); };
    anim.onfinish = land; anim.oncancel = land;
  }

  // Clics dentro de la ficha de un trabajo: cantidad y «Agregar al carrito». Devuelve true si lo atendió.
  function workClick(e, root) {
    const step = e.target.closest("[data-qty]");
    if (step) {
      const out = $(".buy output", root);
      out.textContent = clamp(Number(out.textContent) + Number(step.dataset.qty), 1, maxQty(work($(".work", root).dataset.id)));
      return true;
    }
    if (!e.target.closest(".add-cart")) return false;
    const w = work($(".work", root).dataset.id), msg = $(".form-msg", root), pick = $(".pick-fabric", root);
    const fabric = $(".pick-fabric input:checked", root)?.value || "";
    if (pick?.dataset.mode === "required" && !fabric) {
      msg.className = "form-msg bad"; msg.textContent = "Elige una tela para poder agregarlo.";
      pick.scrollIntoView({ block: "center", behavior: "smooth" });
      return true;
    }
    const done = addFrom(e.target.closest(".add-cart"), w.id, fabric, Number($(".buy output", root).textContent) || 1);
    if (!done) { msg.className = "form-msg bad"; msg.innerHTML = `Ya tienes en el carrito el máximo de este producto (${maxQty(w)}). <a href="#carrito">Ver carrito</a>`; return true; }
    msg.className = "form-msg ok"; msg.innerHTML = `${done === "capped" ? `Agregué solo lo que queda (máximo ${maxQty(w)} por pedido)` : "Agregado al carrito"} ✓ <a href="#carrito">Ver carrito</a>`;
    return true;
  }

  // ---------- Textos ----------
  const shipPrice = s => s.price == null || s.price === "" ? "Por pagar al recibir" : Number(s.price) > 0 ? clp(s.price) : "Gratis";
  const production = () => lines().some(l => l.w.availability !== "inmediata") ? `Los trabajos a pedido demoran ${esc(C.general.production)}.` : "";
  const money = n => clp(n);

  // ---------- Carrito ----------
  function renderCart() {
    const view = $("#cartView"), ls = lines();
    if (!ls.length) {
      view.innerHTML = `<div class="center"><p class="muted">Tu carrito está vacío.</p><p><a class="btn" href="/trabajos">Ver mis trabajos</a></p></div>`;
      return;
    }
    view.innerHTML = `<div class="cart">
      <div class="cart-main"><ul class="cart-lines">${ls.map((l, i) => `
        <li>
          <a class="cart-img" href="${l.w.unique ? "/upcycling" : "/trabajo/" + encodeURIComponent(l.w.id)}">${coverOf(l.w) ? `<img src="${esc(coverOf(l.w))}" alt="">` : ""}</a>
          <div class="cart-info">
            <a href="${l.w.unique ? "/upcycling" : "/trabajo/" + encodeURIComponent(l.w.id)}"><h3>${esc(l.w.name)}</h3></a>
            ${l.fabric ? `<p class="small muted">Tela: ${esc(l.fabric)}</p>` : ""}
            <p class="small muted">${money(l.w.price)} c/u</p>
            ${l.w.unique ? `<p class="small muted">Pieza única</p>` : `<div class="qty" role="group" aria-label="Cantidad de ${esc(l.w.name)}">
              <button type="button" data-i="${i}" data-step="-1" aria-label="Menos">−</button>
              <output>${l.qty}</output>
              <button type="button" data-i="${i}" data-step="1" aria-label="Más">+</button>
            </div>`}
          </div>
          <div class="cart-end"><strong>${money(l.w.price * l.qty)}</strong><button type="button" class="link" data-del="${i}">Quitar</button></div>
        </li>`).join("")}
      </ul>
      <button type="button" class="link cart-clear" data-clear>Vaciar carrito</button></div>
      <aside class="summary">
        <h3>Resumen</h3>
        <p class="sum-row"><span>Subtotal</span><strong>${money(subtotal(ls))}</strong></p>
        <p class="small muted">El envío se elige en el siguiente paso.</p>
        ${production() ? `<p class="small muted">${production()}</p>` : ""}
        <a class="btn full" href="#compra">Continuar con la compra</a>
        <a class="link center-link" href="/trabajos">Seguir viendo trabajos</a>
      </aside>
    </div>`;
  }

  // ---------- Compra ----------
  const FIELDS = [
    { k: "name", label: "Nombre completo", auto: "name", req: true, ok: v => v.trim().length >= 3, msg: "Escribe tu nombre completo." },
    { k: "rut", label: "RUT", auto: "off", req: true, ok: rutOk, msg: "Revisa tu RUT (ej.: 12.345.678-5).", ph: "12.345.678-5" },
    { k: "email", label: "Correo", type: "email", auto: "email", req: true, ok: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), msg: "Escribe un correo válido." },
    { k: "phone", label: "Teléfono", type: "tel", auto: "tel", opt: true, ok: v => !v.trim() || /^\+?[\d\s()-]{8,20}$/.test(v.trim()), msg: "Revisa el teléfono.", ph: "+56 9 1234 5678" },
  ];

  function renderCheckout() {
    const view = $("#checkoutView"), ls = lines();
    if (!ls.length) { location.hash = "#carrito"; return; }
    const t = T(), pays = [];
    if (t.flow) pays.push(["flow", "Tarjeta de débito o crédito (Flow)", "Te llevamos a Flow para pagar de forma segura."]);
    const input = f => `<label class="fld"><span>${esc(f.label)}${f.opt ? ` <span class="muted">(opcional)</span>` : ""}</span>
      <input name="${f.k}" type="${f.type || "text"}" autocomplete="${f.auto}"${f.ph ? ` placeholder="${esc(f.ph)}"` : ""}${f.req ? " required" : ""}${f.k === "rut" ? ' inputmode="text" maxlength="12"' : ""}>
      <span class="err" role="alert"></span></label>`;
    view.innerHTML = `
    <form class="checkout" novalidate>
      <div class="co-main">
        <fieldset><legend>Tus datos</legend>
          ${FIELDS.map(input).join("")}
        </fieldset>
        <fieldset><legend>Dirección</legend>
          <label class="fld">Región<select name="region" required autocomplete="address-level1"><option value="">Elige tu región</option>${REGIONS.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join("")}</select><span class="err" role="alert"></span></label>
          <label class="fld">Ciudad o comuna<input name="city" autocomplete="address-level2" required><span class="err" role="alert"></span></label>
          <label class="fld">Dirección<input name="address" autocomplete="street-address" required placeholder="Calle, número, depto."><span class="err" role="alert"></span></label>
          <label class="fld"><span>Nota para Maca <span class="muted">(opcional)</span></span><textarea name="note" rows="3" maxlength="500" placeholder="Algo que quieras contarme sobre tu pedido"></textarea></label>
        </fieldset>
        <fieldset id="shipBox"><legend>Envío</legend><div id="shipOpts"></div><span class="err" role="alert"></span></fieldset>
        <fieldset><legend>Forma de pago</legend>
          ${pays.length ? pays.map(([v, name, d], i) => `<label class="opt"><input type="radio" name="payment" value="${v}"${pays.length === 1 ? " checked" : ""}><span><strong>${esc(name)}</strong><small>${esc(d)}</small></span></label>`).join("")
            : `<p class="muted">Por ahora no hay formas de pago activas. <a class="link wa-pay">Escríbeme por WhatsApp</a>.</p>`}
          <span class="err" role="alert"></span>
        </fieldset>
        <input class="trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        ${String(t.terms || "").trim() ? `<label class="opt terms"><input type="checkbox" name="terms"><span>Acepto los <a href="#terminos" target="_blank">términos de venta</a></span></label><span class="err" role="alert"></span>` : ""}
      </div>
      <aside class="summary">
        <h3>Tu pedido</h3>
        <ul class="mini">${ls.map(l => `<li><span>${esc(l.w.name)}${l.fabric ? ` <small class="muted">· ${esc(l.fabric)}</small>` : ""} × ${l.qty}</span><span>${money(l.w.price * l.qty)}</span></li>`).join("")}</ul>
        <p class="sum-row"><span>Subtotal</span><strong>${money(subtotal(ls))}</strong></p>
        <p class="sum-row"><span>Envío</span><strong id="shipTotal">—</strong></p>
        <p class="sum-row total"><span>Total a pagar ahora</span><strong id="grand">${money(subtotal(ls))}</strong></p>
        <p class="small muted" id="shipNote"></p>
        ${production() ? `<p class="small muted">${production()}</p>` : ""}
        <p class="form-msg" role="alert"></p>
        <button class="btn full" type="submit"${pays.length ? "" : " disabled"}>Confirmar pedido</button>
        <a class="link center-link" href="#carrito">← Volver al carrito</a>
      </aside>
    </form>`;
    const wa = $(".wa-pay", view); if (wa) setWa(wa, "Hola Maca! Quiero hacer un pedido y no pude pagar en la página.");
    const form = $("form", view);

    const ships = region => (t.shipping || []).filter(s => !s.regions?.length || s.regions.includes(region));
    const chosenShip = () => (t.shipping || []).find(s => s.id === form.shipping?.value);
    function totals() {
      const s = chosenShip(), base = subtotal(lines());
      $("#shipTotal", view).textContent = s ? shipPrice(s) : "—";
      $("#grand", view).textContent = money(base + (s && s.price > 0 ? Number(s.price) : 0));
      $("#shipNote", view).textContent = s && (s.price == null || s.price === "") ? "El envío lo pagas directo al courier cuando recibes tu pedido." : "";
    }
    function drawShip() {
      const list = ships(form.region.value), box = $("#shipOpts", view);
      box.innerHTML = !form.region.value ? `<p class="muted small">Elige tu región para ver las opciones de envío.</p>`
        : list.length ? list.map(s => `<label class="opt"><input type="radio" name="shipping" value="${esc(s.id)}"${list.length === 1 ? " checked" : ""}><span><strong>${esc(s.name)}</strong><small>${esc([shipPrice(s), s.desc].filter(Boolean).join(" · "))}</small></span></label>`).join("")
        : `<p class="muted small">No tenemos envíos a esa región por la página. <a class="link wa-ship">Escríbeme por WhatsApp</a> y lo vemos.</p>`;
      const w2 = $(".wa-ship", box); if (w2) setWa(w2, "Hola Maca! Quiero hacer un pedido y no encontré envío para mi región.");
      totals();
    }
    drawShip();
    form.region.addEventListener("change", drawShip);
    form.addEventListener("change", e => {
      const n = e.target.name;
      if (n === "shipping") totals();
      // Al elegir una opción, se borra el aviso de «falta elegir» de su grupo.
      if (n === "shipping" || n === "payment") e.target.closest("fieldset").querySelector(".err").textContent = "";
      if (n === "terms") setErr(e.target, "");
    });
    form.rut.addEventListener("blur", () => { form.rut.value = rutFormat(form.rut.value); });

    const setErr = (el, msg) => {
      const holder = el.closest(".fld, fieldset, .terms") || el;
      const span = holder.querySelector(".err") || holder.nextElementSibling;
      if (span?.classList.contains("err")) span.textContent = msg || "";
      el.toggleAttribute("aria-invalid", !!msg);
    };
    form.addEventListener("input", e => { if (e.target.closest(".fld")) setErr(e.target, ""); });

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const msg = $(".form-msg", view), btn = $("button[type=submit]", form);
      msg.textContent = ""; msg.className = "form-msg";
      let first = null;
      const bad = (el, m) => { setErr(el, m); first ||= el; };
      for (const f of FIELDS) { const el = form[f.k]; f.ok(el.value) ? setErr(el, "") : bad(el, f.msg); }
      form.region.value ? setErr(form.region, "") : bad(form.region, "Elige tu región.");
      form.city.value.trim().length >= 2 ? setErr(form.city, "") : bad(form.city, "Escribe tu ciudad o comuna.");
      form.address.value.trim().length >= 5 ? setErr(form.address, "") : bad(form.address, "Escribe tu dirección.");
      const shipSet = $("#shipBox", view), payEl = form.querySelector("[name=payment]")?.closest("fieldset");
      if (!form.shipping?.value) { shipSet.querySelector(".err").textContent = "Elige cómo quieres recibirlo."; first ||= shipSet; } else shipSet.querySelector(".err").textContent = "";
      if (!form.payment?.value && payEl) { payEl.querySelector(".err").textContent = "Elige cómo quieres pagar."; first ||= payEl; } else if (payEl) payEl.querySelector(".err").textContent = "";
      if (form.terms) form.terms.checked ? setErr(form.terms, "") : bad(form.terms, "Para continuar, acepta los términos de venta.");
      if (first) { first.scrollIntoView({ block: "center", behavior: "smooth" }); first.focus?.({ preventScroll: true }); return; }

      btn.disabled = true; btn.textContent = "Procesando…";
      try {
        const r = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          items: read(), shipping: form.shipping.value, payment: form.payment.value, website: form.website.value,
          customer: Object.fromEntries(["name", "rut", "email", "phone", "region", "city", "address", "note"].map(k => [k, form[k].value])),
        }) });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || "No se pudo crear tu pedido. Intenta de nuevo.");
        if (data.redirect) { location.href = data.redirect; return; } // Flow: el carrito se vacía cuando se confirme el pedido
        write([]);
        location.hash = `#pedido/${data.id}`;
      } catch (err) {
        msg.className = "form-msg bad"; msg.textContent = err.message;
        btn.disabled = false; btn.textContent = "Confirmar pedido";
      }
    });
  }

  // ---------- Pedido ----------
  let poll;
  async function renderOrder(id) {
    const view = $("#orderView");
    view.innerHTML = `<p class="muted center">Buscando tu pedido…</p>`;
    let o;
    try {
      const r = await fetch(`/api/order?id=${encodeURIComponent(id)}`);
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "No encontramos ese pedido.");
      o = data;
    } catch (e) {
      view.innerHTML = `<div class="center"><p class="muted">${esc(e.message)}</p><p><a class="btn" href="/trabajos">Ver mis trabajos</a></p></div>`;
      return;
    }
    if (o.status === "pagado" || o.status === "enviado") write([]);
    const waText = `Hola Maca! Te escribo por mi pedido #${o.id}.`;
    const state = {
      pagado: `<div class="note ok"><strong>Pago confirmado ✓</strong><p>Estamos preparando tu pedido. Te avisamos por correo cuando salga.</p></div>`,
      enviado: `<div class="note ok"><strong>Tu pedido ya fue despachado</strong>${o.tracking ? `<p>Seguimiento: ${esc(o.tracking)}</p>` : ""}</div>`,
      cancelado: `<div class="note bad"><strong>Este pedido fue cancelado</strong><p>Si crees que es un error, escríbeme por WhatsApp.</p></div>`,
    }[o.status] || (o.flowFailed ? `<div class="note bad"><strong>El pago no se completó</strong><p>No se hizo ningún cobro. Puedes volver al carrito e intentarlo de nuevo, o escribirme por WhatsApp.</p></div>`
        : `<div class="note"><strong>Estamos esperando la confirmación del pago…</strong><p>Puede tardar unos segundos. Esta página se actualiza sola.</p></div>`);
    view.innerHTML = `<div class="order">
      <p class="eyebrow">Pedido #${esc(o.id)}</p>
      <h2>${o.status === "cancelado" ? "Pedido cancelado" : `¡Gracias, ${esc(o.name)}!`}</h2>
      ${state}
      <div class="summary">
        <ul class="mini">${o.items.map(l => `<li><span>${esc(l.name)}${l.fabric ? ` <small class="muted">· ${esc(l.fabric)}</small>` : ""} × ${l.qty}</span><span>${money(l.price * l.qty)}</span></li>`).join("")}</ul>
        <p class="sum-row"><span>Envío (${esc(o.shipping.name)})</span><strong>${o.shipping.pickup ? "Retiro en taller" : o.shipping.onDelivery ? "Por pagar al recibir" : o.shipping.price ? money(o.shipping.price) : "Gratis"}</strong></p>
        <p class="sum-row total"><span>Total a pagar ahora</span><strong>${money(o.total)}</strong></p>
      </div>
      <div class="btns center"><a class="btn ghost wa-order" target="_blank" rel="noopener">Consultar por WhatsApp</a><a class="btn" href="/trabajos">Seguir viendo trabajos</a></div>
    </div>`;
    setWa($(".wa-order", view), waText);
    clearTimeout(poll);
    if (o.status === "pendiente" && o.payment === "flow" && !o.flowFailed && (renderOrder.tries = (renderOrder.tries || 0) + 1) <= 8) poll = setTimeout(() => location.hash.startsWith("#pedido/") && renderOrder(id), 4000);
  }

  // ---------- Entrada desde app.js ----------
  function render(page, key) {
    clearTimeout(poll);
    if (page !== "pedido") renderOrder.tries = 0;
    if (page === "carrito") renderCart();
    else if (page === "compra") renderCheckout();
    else if (page === "pedido") renderOrder(key);
    else if (page === "terminos") $("#termsText").innerHTML = md(T().terms);
  }
  const PAGES = ["carrito", "compra", "pedido", "terminos"];

  function init() {
    refresh();
    // Carrito y pedido se atienden con clics delegados (la vista se vuelve a dibujar a cada cambio).
    $("#cartView").addEventListener("click", e => {
      const s = e.target.closest("[data-step]"), d = e.target.closest("[data-del]"), all = e.target.closest("[data-clear]");
      if (busy) return;
      if (all) {
        if (!confirm("¿Quieres quitar todos los productos del carrito?")) return;
        return leave($$(".cart-lines li"), () => { write([]); renderCart(); bumpOut(); });
      }
      if (!s && !d) return;
      if (d) {
        const c = lines().map(({ id, fabric, qty }) => ({ id, fabric, qty }));
        c.splice(Number(d.dataset.del), 1);
        return leave([d.closest("li")], () => { write(c); renderCart(); bumpOut(); });
      }
      const c = lines().map(({ id, fabric, qty }) => ({ id, fabric, qty }));
      if (s) { const l = c[Number(s.dataset.i)]; if (l) { const others = c.filter((x, j) => j !== Number(s.dataset.i) && x.id === l.id).reduce((n, x) => n + x.qty, 0); l.qty = clamp(l.qty + Number(s.dataset.step), 1, Math.max(1, maxQty(item(l.id)) - others)); } }
      write(c); renderCart();
    });
    addEventListener("storage", e => { if (e.key === KEY) refresh(); });
  }

  // Animación al quitar: la línea se desliza hacia el lado, se desvanece y el hueco se cierra; luego se vuelve a dibujar.
  let busy = false;
  function leave(els, done) {
    if (!els.length || calm()) return done();
    busy = true;
    const gap = parseFloat(getComputedStyle(els[0].parentElement).rowGap) || 0;
    const anims = els.map((li, i) => {
      li.style.overflow = "hidden"; li.style.pointerEvents = "none";
      const h = li.getBoundingClientRect().height;
      return li.animate([
        { opacity: 1, transform: "none", height: `${h}px` },
        { opacity: 0, transform: "translateX(40px)", height: `${h}px`, offset: .55 },
        { opacity: 0, transform: "translateX(40px)", height: "0px", paddingTop: "0px", paddingBottom: "0px", borderWidth: "0px", marginBottom: `${-gap}px` }
      ], { duration: 480, delay: i * 70, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).finished;
    });
    Promise.all(anims).catch(() => {}).then(() => { busy = false; done(); });
  }
  // Al quitar, el carrito de arriba da un pequeño sacudón.
  function bumpOut() {
    const cart = $("#cartBtn");
    if (!cart || cart.hidden || calm()) return;
    cart.classList.remove("shrink", "bump"); void cart.offsetWidth; cart.classList.add("shrink");
  }

  return { REGIONS, enabled, add, addFrom, fly, sellable, maxQty, soldOut, hasStock, fabricsFor, workClick, render, init, refresh, PAGES, rutOk, rutFormat };
})();
