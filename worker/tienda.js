// Tienda: pedidos, pago con Flow y avisos por correo.
//
// Lo que el cliente manda (carrito, tela, envío) nunca se toma como verdad: los precios, las telas y los
// envíos se vuelven a leer de content.js (el que está publicado) y el total lo calcula este código.
//
// Variables (Cloudflare → el proyecto → Settings → Variables and Secrets), ver README:
//   ORDERS            (KV namespace) donde se guardan los pedidos
//   FLOW_API_KEY      (secreto) apiKey de Flow
//   FLOW_SECRET_KEY   (secreto) secretKey de Flow
//   FLOW_ENV          "sandbox" para pruebas; vacío o "production" para cobrar de verdad
//   RESEND_API_KEY    (secreto) para los correos; sin él la tienda funciona, pero no manda correos
//   MAIL_FROM         opcional, ej.: "Pajarita <pedidos@pajarita.cl>" (el dominio debe estar verificado en Resend)

const KEY = id => `o:${id}`;
const ID_RE = /^[A-Z0-9]{8}$/;
const ID_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const STATUSES = ["pendiente", "pagado", "enviado", "cancelado"];
const REGIONS = ["XV", "I", "II", "III", "IV", "V", "RM", "VI", "VII", "XVI", "VIII", "IX", "XIV", "X", "XI", "XII"];
const MAX_QTY = 20, MAX_LINES = 30;

const fail = (status, msg) => Object.assign(new Error(msg), { status });
const enc = s => new TextEncoder().encode(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clp = n => "$" + Math.round(n).toLocaleString("es-CL");
const clean = (v, max) => String(v ?? "").replace(/[^\S\n]+/g, " ").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max);

// ---------- RUT ----------
export function rutOk(raw) {
  const s = String(raw ?? "").replace(/[.\s-]/g, "").toUpperCase();
  if (!/^\d{7,8}[\dK]$/.test(s)) return false;
  let sum = 0, mul = 2;
  for (let i = s.length - 2; i >= 0; i--) { sum += Number(s[i]) * mul; mul = mul === 7 ? 2 : mul + 1; }
  const r = 11 - (sum % 11);
  return s.at(-1) === (r === 11 ? "0" : r === 10 ? "K" : String(r));
}
const rutFormat = raw => {
  const s = String(raw).replace(/[.\s-]/g, "").toUpperCase();
  return s.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + s.at(-1);
};

// ---------- Almacén de pedidos (KV) ----------
function store(env) {
  if (!env.ORDERS) throw fail(500, "Falta conectar el almacén de pedidos (ORDERS) en Cloudflare. Mira el README.");
  return env.ORDERS;
}
const meta = o => ({ c: o.createdAt, s: o.status, t: o.total, n: o.customer.name.slice(0, 60), p: o.payment });
async function saveOrder(env, o) { await store(env).put(KEY(o.id), JSON.stringify(o), { metadata: meta(o) }); }
async function readOrder(env, id) {
  if (!ID_RE.test(String(id))) return null;
  return store(env).get(KEY(id), "json");
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ID_CHARS[b % ID_CHARS.length]).join("");

// content.js publicado: de ahí salen los precios, telas, envíos y datos bancarios.
async function loadContent(env, url) {
  const text = await (await env.ASSETS.fetch(new Request(new URL("/content.js", url)))).text();
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}

// ---------- Flow ----------
async function flowSign(params, secret) {
  const data = Object.keys(params).sort().map(k => k + params[k]).join("");
  const key = await crypto.subtle.importKey("raw", enc(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc(data)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
export const flowReady = env => !!(env.FLOW_API_KEY && env.FLOW_SECRET_KEY);
async function flow(env, path, params, method = "POST") {
  if (!flowReady(env)) throw fail(500, "Falta configurar FLOW_API_KEY y FLOW_SECRET_KEY en Cloudflare.");
  const base = env.FLOW_URL || (env.FLOW_ENV === "sandbox" ? "https://sandbox.flow.cl/api" : "https://www.flow.cl/api"); // FLOW_URL: solo para pruebas locales
  const all = { apiKey: env.FLOW_API_KEY, ...params };
  all.s = await flowSign(all, env.FLOW_SECRET_KEY);
  const qs = new URLSearchParams(all);
  const r = method === "GET"
    ? await fetch(`${base}${path}?${qs}`)
    : await fetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: qs });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw fail(502, `Flow respondió con error: ${data.message || r.status}`);
  return data;
}

// ---------- Correos (Resend) ----------
async function mail(env, { to, subject, html, replyTo }) {
  if (!env.RESEND_API_KEY || !to) return;
  try {
    const r = await fetch(`${env.RESEND_URL || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM || "Pajarita <pedidos@pajarita.cl>", to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!r.ok) console.error("Resend", r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error("Resend", e.message); }
}

const shipText = s => s.pickup ? "Retiro en taller" : s.onDelivery ? `${s.name} (por pagar al recibir)` : s.price ? `${s.name} · ${clp(s.price)}` : `${s.name} · gratis`;

// Correos: HTML con tablas y estilos en línea (así se ven igual en Gmail, Outlook y el celular).
const INK = "#25504d", MUTED = "#557572", LINE = "#dcdcc4", ACCENT = "#bf4f41", SOFT = "#f2f3e1";
const FONT = "Helvetica,Arial,sans-serif";
const siteOf = env => (env.SITE_URL || "https://www.pajarita.cl").replace(/\/$/, "");

function table(o) {
  const rows = o.items.map(i => `<tr>
    <td style="padding:12px 0;border-bottom:1px solid ${LINE};font-size:15px;color:${INK}">${esc(i.name)}${i.fabric ? `<br><span style="font-size:13px;color:${MUTED}">Tela: ${esc(i.fabric)}</span>` : ""}${i.unique ? `<br><span style="font-size:13px;color:${MUTED}">Pieza única</span>` : ""}
      <br><span style="font-size:13px;color:${MUTED}">Cantidad: ${i.qty}</span></td>
    <td style="padding:12px 0;border-bottom:1px solid ${LINE};font-size:15px;color:${INK};text-align:right;vertical-align:top;white-space:nowrap">${clp(i.price * i.qty)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}
    <tr><td style="padding:12px 0;font-size:14px;color:${MUTED}">Envío · ${esc(shipText(o.shipping))}</td>
        <td style="padding:12px 0;font-size:14px;color:${MUTED};text-align:right;white-space:nowrap">${o.shipping.price ? clp(o.shipping.price) : o.shipping.onDelivery ? "Por pagar" : "$0"}</td></tr>
    <tr><td style="padding:14px 0 0;border-top:2px solid ${INK};font-size:16px;font-weight:bold;color:${INK}">Total pagado</td>
        <td style="padding:14px 0 0;border-top:2px solid ${INK};font-size:18px;font-weight:bold;color:${INK};text-align:right;white-space:nowrap">${clp(o.total)}</td></tr></table>`;
}

const button = (href, text) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 4px"><tr><td style="background:${INK};border-radius:6px"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:14px;font-weight:bold;letter-spacing:.03em;color:#ffffff;text-decoration:none">${esc(text)}</a></td></tr></table>`;
const h1 = t => `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:30px;line-height:1.15;color:${INK}">${esc(t)}</h1>`;
const p = t => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${INK}">${t}</p>`;
const box = (title, inner) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 0"><tr><td style="background:${SOFT};border-radius:8px;padding:16px 18px;font-size:14px;line-height:1.6;color:${INK}"><b style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:${MUTED}">${title}</b><br>${inner}</td></tr></table>`;
const orderTag = o => `<p style="margin:0 0 6px;font-size:12px;font-weight:bold;letter-spacing:.14em;text-transform:uppercase;color:${ACCENT}">Pedido #${esc(o.id)}</p>`;

function shell(env, preheader, body, c) {
  const site = siteOf(env), wa = String(c?.general?.whatsapp || "").replace(/\D/g, "");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${SOFT};font-family:${FONT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SOFT}"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
    <tr><td align="center" style="padding:8px 0 20px"><a href="${site}"><img src="${site}/logo.png" alt="Pajarita" width="150" style="display:block;border:0;height:auto"></a></td></tr>
    <tr><td style="background:#ffffff;border-radius:10px;padding:32px 28px;font-family:${FONT}">
      ${body}
    </td></tr>
    <tr><td align="center" style="padding:22px 12px 8px"><img src="${site}/img/mail-pajaro.png" alt="" width="64" style="display:block;border:0;height:auto"></td></tr>
    <tr><td align="center" style="padding:0 12px 24px;font-size:13px;line-height:1.6;color:${MUTED}">
      Pajarita · Hecho a mano en Chile<br>${wa ? `¿Dudas? Escríbeme por <a href="https://wa.me/${wa}" style="color:${ACCENT}">WhatsApp</a> o responde este correo.<br>` : "¿Dudas? Responde este correo.<br>"}<a href="${site}" style="color:${MUTED}">www.pajarita.cl</a>
    </td></tr>
  </table></td></tr></table></body></html>`;
}

const customerBlock = o => box("Datos del comprador",
  `${esc(o.customer.name)} · ${esc(o.customer.rut)}<br>${esc(o.customer.email)}${o.customer.phone ? ` · ${esc(o.customer.phone)}` : ""}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}${o.customer.note ? `<br><i>Nota: ${esc(o.customer.note)}</i>` : ""}`);
const shipBlock = o => o.shipping.pickup ? box("Retiro", "Retiras en mi taller. Te aviso cuando esté listo.")
  : box("Envío a", `${esc(o.customer.name)}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}<br>${esc(shipText(o.shipping))}`);

const notifyTo = c => c.tienda?.notifyEmail || c.general?.email || "";
const first = o => o.customer.name.split(" ")[0];

// Los tres correos como funciones puras (el panel y las pruebas pueden mostrarlas sin enviar nada).
export const emails = {
  admin: (env, c, o, subject) => ({ subject, html: shell(env, `${o.customer.name} pagó ${clp(o.total)}`,
    `${orderTag(o)}${h1("Nueva venta 🎉")}${p(`<b>${esc(o.customer.name)}</b> pagó <b>${clp(o.total)}</b> con Flow.`)}${table(o)}${customerBlock(o)}
     ${o.items.some(i => i.unique) ? box("Ojo", "Incluye piezas upcycling (únicas): recuerda marcarlas como «Vendida» en el panel.") : ""}${button(`${siteOf(env)}/admin`, "Ver en el panel")}`, c) }),
  paid: (env, c, o) => ({ subject: `Pago confirmado · pedido #${o.id}`, html: shell(env, "Recibimos tu pago. Ya estamos preparando tu pedido.",
    `${orderTag(o)}${h1(`¡Gracias, ${first(o)}!`)}${p(`Ya tenemos tu pago. Estamos preparando tu pedido con mucho cariño${c.general?.production && o.items.some(i => !i.unique) ? ` (los trabajos a pedido demoran ${esc(c.general.production)})` : ""}. Cuando salga, te aviso por aquí.`)}${table(o)}${shipBlock(o)}${button(`${siteOf(env)}/#pedido/${o.id}`, "Ver mi pedido")}`, c) }),
  shipped: (env, c, o) => ({ subject: `Tu pedido #${o.id} va en camino`, html: shell(env, o.shipping.pickup ? "Tu pedido ya está listo para retirar." : "Despachamos tu pedido.",
    `${orderTag(o)}${h1(o.shipping.pickup ? "¡Tu pedido está listo!" : "¡Tu pedido va en camino!")}${p(o.shipping.pickup ? "Ya puedes retirarlo en mi taller. Escríbeme para coordinar el día y la hora." : "Lo despaché y va rumbo a tu casa.")}
     ${o.tracking ? box("Seguimiento", `<span style="font-size:16px;font-weight:bold">${esc(o.tracking)}</span>`) : ""}<div style="height:18px"></div>${table(o)}${button(`${siteOf(env)}/#pedido/${o.id}`, "Ver mi pedido")}`, c) }),
};
const mailAdmin = (env, c, o, subject) => mail(env, { to: notifyTo(c), replyTo: o.customer.email, ...emails.admin(env, c, o, subject) });
const mailPaid = (env, c, o) => mail(env, { to: o.customer.email, replyTo: notifyTo(c), ...emails.paid(env, c, o) });
const mailShipped = (env, c, o) => mail(env, { to: o.customer.email, replyTo: notifyTo(c), ...emails.shipped(env, c, o) });

// ---------- Validación y creación del pedido ----------
const fabricsFor = (c, w) => {
  if ((w.fabricChoice || "optional") === "none") return [];
  const all = (c.telas?.items || []).filter(f => f.available);
  return Array.isArray(w.fabrics) && w.fabrics.length ? all.filter(f => w.fabrics.includes(f.id)) : all;
};

function buildItems(c, raw) {
  if (!Array.isArray(raw) || !raw.length) throw fail(400, "Tu carrito está vacío.");
  if (raw.length > MAX_LINES) throw fail(400, "Demasiados productos en el carrito.");
  const lines = raw.map(l => {
    const up = (c.upcycling?.items || []).find(x => x.id === l?.id); // pieza única: 1 unidad, sin tela
    if (up) {
      if (up.sold || !(up.price > 0)) throw fail(409, `«${up.name}» ya no está disponible. Revisa tu carrito.`);
      return { id: up.id, name: up.name, fabric: "", qty: 1, price: Math.round(up.price), unique: true };
    }
    const w = (c.trabajos?.items || []).find(x => x.id === l?.id);
    if (!w || !(w.price > 0)) throw fail(409, "Un producto de tu carrito ya no está disponible. Revisa tu carrito.");
    const qty = Math.round(Number(l.qty));
    if (!(qty >= 1 && qty <= MAX_QTY)) throw fail(400, "Cantidad inválida.");
    const allowed = fabricsFor(c, w), fabric = clean(l.fabric, 120);
    if (fabric && !allowed.some(f => f.name === fabric)) throw fail(409, `La tela «${fabric}» ya no está disponible para «${w.name}». Revisa tu carrito.`);
    if (!fabric && allowed.length && w.fabricChoice === "required") throw fail(400, `Elige una tela para «${w.name}».`);
    return { id: w.id, name: w.name, fabric, qty, price: Math.round(w.price) };
  });
  // Stock máximo por pedido (campo «stock» del trabajo; vacío = sin tope propio): vale sumando todas las telas del producto.
  const total = {};
  for (const i of lines) {
    if (i.unique) continue;
    const w = (c.trabajos?.items || []).find(x => x.id === i.id);
    const raw = w.stock, max = raw === null || raw === undefined || raw === "" || !Number.isFinite(Number(raw)) ? MAX_QTY : Math.max(0, Math.floor(Number(raw)));
    total[i.id] = (total[i.id] || 0) + i.qty;
    if (max === 0) throw fail(409, `«${i.name}» está agotado. Revisa tu carrito.`);
    if (total[i.id] > max) throw fail(409, `De «${i.name}» puedes llevar como máximo ${max} por pedido. Revisa tu carrito.`);
  }
  return lines;
}

function buildShipping(t, id, region) {
  const m = (t.shipping || []).find(s => s.id === id);
  if (!m) throw fail(400, "Elige un método de envío.");
  if (m.regions?.length && !m.regions.includes(region)) throw fail(400, `«${m.name}» no llega a la región que elegiste.`);
  const onDelivery = m.price == null || m.price === "";
  return { id: m.id, name: m.name, pickup: !!m.pickup, onDelivery, price: onDelivery ? 0 : Math.max(0, Math.round(Number(m.price)) || 0) };
}

function buildCustomer(b) {
  const c = {
    name: clean(b.name, 80), rut: clean(b.rut, 14), email: clean(b.email, 120).toLowerCase(), phone: clean(b.phone, 20),
    address: clean(b.address, 150), city: clean(b.city, 60), region: clean(b.region, 4), note: clean(b.note, 500),
  };
  if (c.name.length < 3) throw fail(400, "Escribe tu nombre completo.");
  if (!rutOk(c.rut)) throw fail(400, "El RUT no es válido.");
  c.rut = rutFormat(c.rut);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) throw fail(400, "El correo no es válido.");
  if (c.address.length < 5) throw fail(400, "Escribe tu dirección.");
  if (c.city.length < 2) throw fail(400, "Escribe tu ciudad.");
  if (!REGIONS.includes(c.region)) throw fail(400, "Elige tu región.");
  if (c.phone && !/^\+?[\d\s()-]{8,20}$/.test(c.phone)) throw fail(400, "El teléfono no es válido.");
  return c;
}

export async function checkout(request, env, later) {
  store(env);
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== "object") throw fail(400, "Solicitud inválida.");
  if (b.website) throw fail(400, "Solicitud inválida."); // campo trampa para robots
  const content = await loadContent(env, request.url), t = content.tienda || {};
  if (!t.enabled) throw fail(403, "La tienda no está activa en este momento.");

  if (!t.flow) throw fail(400, "Ese medio de pago no está disponible.");
  if (!flowReady(env)) throw fail(500, "El pago con Flow aún no está configurado. Escríbenos por WhatsApp.");
  const payment = "flow";

  const customer = buildCustomer(b.customer || {});
  const items = buildItems(content, b.items);
  const shipping = buildShipping(t, b.shipping, customer.region);
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const order = { id: newId(), createdAt: new Date().toISOString(), status: "pendiente", payment, customer, items, shipping, subtotal, total: subtotal + shipping.price, tracking: "" };
  await saveOrder(env, order);

  const origin = new URL(request.url).origin;
  try {
    const f = await flow(env, "/payment/create", {
      commerceOrder: order.id, subject: `Pedido Pajarita #${order.id}`, currency: "CLP", amount: order.total, email: customer.email,
      urlConfirmation: `${origin}/api/flow/confirm`, urlReturn: `${origin}/api/flow/return`,
    });
    order.flow = { token: f.token, flowOrder: f.flowOrder };
    await saveOrder(env, order);
    return { id: order.id, redirect: `${f.url}?token=${f.token}` };
  } catch (e) {
    await store(env).delete(KEY(order.id)); // no queda un pedido fantasma si Flow no respondió
    throw e;
  }
}

// Flow avisa el pago (confirmación, de servidor a servidor) y también devuelve a la persona (return). Ambos pasan por aquí.
async function applyFlow(env, request, token, later) {
  const st = await flow(env, "/payment/getStatus", { token: String(token) }, "GET");
  const order = await readOrder(env, st.commerceOrder);
  if (!order || order.payment !== "flow") throw fail(404, "Pedido no encontrado.");
  if (Number(st.amount) !== order.total) throw fail(409, "El monto pagado no coincide con el pedido.");
  if (st.status === 2 && order.status === "pendiente") {
    order.status = "pagado"; order.paidAt = new Date().toISOString(); delete order.flowFailed;
    await saveOrder(env, order);
    const content = await loadContent(env, request.url);
    later(Promise.all([mailPaid(env, content, order), mailAdmin(env, content, order, `Pedido #${order.id} pagado con Flow`)]));
  } else if ((st.status === 3 || st.status === 4) && order.status === "pendiente" && !order.flowFailed) {
    order.flowFailed = true; await saveOrder(env, order);
  }
  return order;
}

export async function flowConfirm(request, env, later) {
  const token = (await request.formData().catch(() => null))?.get("token");
  if (!token) throw fail(400, "Falta el token.");
  await applyFlow(env, request, token, later);
  return new Response("ok");
}

export async function flowReturn(request, env, later) {
  const url = new URL(request.url);
  const token = request.method === "POST" ? (await request.formData().catch(() => null))?.get("token") : url.searchParams.get("token");
  let target = "/#carrito";
  try { if (token) target = `/#pedido/${(await applyFlow(env, request, token, later)).id}`; } catch (e) { console.error("flow return", e.message); }
  return new Response(null, { status: 303, headers: { Location: new URL(target, url).href, "Cache-Control": "no-store" } });
}

// Lo que ve quien compra: sin RUT, correo ni dirección.
export async function publicOrder(request, env) {
  const id = new URL(request.url).searchParams.get("id") || "";
  const o = await readOrder(env, id);
  if (!o) throw fail(404, "No encontramos ese pedido.");
  return {
    id: o.id, status: o.status, payment: o.payment, createdAt: o.createdAt, name: o.customer.name.split(" ")[0],
    items: o.items, shipping: o.shipping, subtotal: o.subtotal, total: o.total, flowFailed: !!o.flowFailed, tracking: o.tracking || "",
  };
}

// ---------- Panel: pedidos ----------
export async function listOrders(env) {
  const kv = store(env), out = [];
  let cursor;
  do {
    const page = await kv.list({ prefix: "o:", cursor });
    for (const k of page.keys) out.push({ id: k.name.slice(2), ...(k.metadata || {}) });
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && out.length < 2000);
  return { orders: out.sort((a, b) => String(b.c).localeCompare(String(a.c))).slice(0, 300) };
}

export async function getOrder(env, { id }) {
  const o = await readOrder(env, id);
  if (!o) throw fail(404, "Pedido no encontrado.");
  return { order: o };
}

export async function setOrderStatus(env, { id, status, tracking }, request, later) {
  const o = await readOrder(env, id);
  if (!o) throw fail(404, "Pedido no encontrado.");
  if (!STATUSES.includes(status)) throw fail(400, "Estado inválido.");
  const before = o.status;
  o.status = status; o.tracking = clean(tracking, 200);
  if (status === "pagado" && before === "pendiente") o.paidAt = new Date().toISOString();
  if (status !== "pendiente") delete o.flowFailed;
  await saveOrder(env, o);
  const content = status !== before ? await loadContent(env, request.url) : null;
  if (content && status === "pagado" && before === "pendiente") later(mailPaid(env, content, o));
  if (content && status === "enviado") later(mailShipped(env, content, o));
  return { order: o };
}

// Para que el panel muestre qué falta configurar (sin revelar ningún valor).
export const shopStatus = env => ({ orders: !!env.ORDERS, flow: flowReady(env), sandbox: env.FLOW_ENV === "sandbox", mail: !!env.RESEND_API_KEY });
