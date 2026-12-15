// SEO: URLs reales para cada trabajo (/trabajo/<id>) y colección (/trabajos/<id>), y el sitemap.
// Google no distingue las páginas que cambian solo el #ancla, así que estas rutas devuelven el mismo index.html
// con título, descripción, canonical y datos de producto propios; app.js muestra la sección que corresponde.
// Todo sale de content.js (el que edita el panel), así que no hay nada que regenerar al guardar.
// Además, worker/prerender.js pone en el HTML el contenido de la sección (nombre, precio, descripción, catálogo…),
// para que Google lo lea sin ejecutar JavaScript y no confunda unas páginas con otras.
import { prerender } from "./prerender.js";

const SITE = "https://www.pajarita.cl";
const abs = p => (/^https?:/.test(p) ? p : `${SITE}/${String(p || "").replace(/^\//, "")}`);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clean = s => String(s ?? "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);

async function content(bindings, origin) {
  const text = await (await bindings.ASSETS.fetch(new Request(`${origin}/content.js`))).text();
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}

const catOf = (C, w) => (C.trabajos.categories || []).find(c => c.id === w.category) || C.trabajos.categories?.[0];

function setMeta(html, { title, desc, url, image }) {
  const rep = (re, to) => { html = html.replace(re, () => to); };
  rep(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`);
  rep(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  rep(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  rep(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  rep(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`);
  rep(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  rep(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`);
  rep(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
  if (image) {
    rep(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${image}">`);
    rep(/<meta property="og:image:secure_url" content="[^"]*">/, `<meta property="og:image:secure_url" content="${image}">`);
    rep(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${image}">`);
    // El tipo, tamaño y texto alternativo del og:image son los de la imagen de la portada: no aplican a esta foto.
    html = html.replace(/<meta property="og:image:(type|width|height|alt)"[^>]*>\n?/g, "").replace(/<meta name="twitter:image:alt"[^>]*>\n?/, "");
  }
  return html;
}

const jsonLd = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>\n`;

async function page(request, bindings, build) {
  const origin = new URL(request.url).origin;
  const C = await content(bindings, origin);
  const made = build(C);
  if (!made) return Response.redirect(`${SITE}/trabajos`, 301);
  const shell = await bindings.ASSETS.fetch(new Request(`${origin}/`));
  let html = made.meta ? setMeta(await shell.text(), made.meta) : await shell.text();
  if (made.view) html = prerender(html, C, made.view);
  if (made.ld) html = html.replace("</head>", () => `${jsonLd(made.ld)}</head>`);
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}

// Páginas con URL propia que no dependen de un id: telas, patrones, cómo comprar, sobre mí y contacto.
const FIXED = {
  telas: C => {
    const names = (C.telas.items || []).filter(f => f.available).map(f => String(f.name).split("|")[0].trim()).filter((n, i, a) => n && a.indexOf(n) === i).slice(0, 6);
    return { meta: { title: "Telas para fundas, neceseres y estuches · Pajarita", url: `${SITE}/telas`,
      desc: cut(`Telas disponibles en Pajarita para tus fundas, neceseres y estuches hechos a mano${names.length ? `: ${names.join(", ")}` : ""}. Elige tu estampado y pide por WhatsApp.`, 160),
      image: (C.telas.items || []).find(f => f.available && f.img)?.img && abs(C.telas.items.find(f => f.available && f.img).img) } };
  },
  patrones: C => ({ meta: { title: "Patrones · Pajarita", url: `${SITE}/patrones`,
    desc: "Patrones de tejido de Pajarita, para tejer a palillo o crochet. Pide por WhatsApp.",
    image: (() => { const f = (C.upcycling.items || []).map(u => (Array.isArray(u.imgs) && u.imgs[0]) || u.img).find(Boolean); return f && abs(f); })() } }),
  "sobre-mi": C => ({ meta: { title: "Sobre mí · Maca, la creadora de Pajarita", url: `${SITE}/sobre-mi`,
    desc: cut(clean(C.sobre.text) || "Conoce a Maca, quien diseña y confecciona a mano todas las piezas de Pajarita en Chile.", 160),
    image: C.sobre.image && abs(C.sobre.image) },
    ld: { "@context": "https://schema.org", "@type": "AboutPage", url: `${SITE}/sobre-mi`, name: "Sobre mí", mainEntity: { "@type": "Person", name: "Macarena Contreras", alternateName: "Maca", worksFor: { "@id": `${SITE}/#store` }, image: C.sobre.image && abs(C.sobre.image) } } }),
  contacto: C => ({ meta: { title: "Contacto · Pedidos y consultas por WhatsApp · Pajarita", url: `${SITE}/contacto`,
    desc: cut(`${clean(C.contacto.intro)} Pajarita, hecho a mano en Chile.`.trim(), 160) },
    ld: { "@context": "https://schema.org", "@type": "ContactPage", url: `${SITE}/contacto`, name: "Contacto", mainEntity: { "@id": `${SITE}/#store` } } }),
  "como-comprar": C => ({ meta: { title: "Cómo comprar, envíos, pagos y preguntas frecuentes · Pajarita", url: `${SITE}/como-comprar`,
    desc: "Cómo comprar en Pajarita: pasos, envíos a todo Chile, medios de pago, plazos de producción y respuestas a las preguntas más frecuentes." },
    ld: (C.comprar.faq || []).length ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: C.comprar.faq.filter(f => clean(f.q) && clean(f.a)).map(f => ({ "@type": "Question", name: clean(f.q), acceptedAnswer: { "@type": "Answer", text: clean(f.a) } })) } : undefined }),
};

export function route(pathname, request, bindings) {
  // Portada: mismo título y canonical de index.html, con el contenido del inicio ya escrito.
  if (pathname === "/") return page(request, bindings, () => ({ meta: null, view: { section: "inicio" } }));
  // /upcycling era el nombre antiguo de la sección de patrones: redirige para no romper enlaces ni lo que Google ya tiene.
  if (/^\/upcycling(\/.*)?$/.test(pathname)) return Response.redirect(`${SITE}/patrones`, 301);
  const m = pathname.match(/^\/(trabajos?|telas|patrones|como-comprar|sobre-mi|contacto)(?:\/([^/]+))?\/?$/);
  if (!m) return null;
  if (m[1] !== "trabajo" && m[1] !== "trabajos") {
    if (m[2]) return Response.redirect(`${SITE}/${m[1]}`, 301);
    return page(request, bindings, C => ({ ...FIXED[m[1]](C), view: { section: m[1] } }));
  }
  let id = m[2];
  try { id = id && decodeURIComponent(id); } catch { return null; }
  if (m[1] === "trabajo") {
    if (!id) return Response.redirect(`${SITE}/trabajos`, 301);
    return page(request, bindings, C => {
      const w = C.trabajos.items.find(x => x.id === id); if (!w) return null;
      const cat = catOf(C, w), url = `${SITE}/trabajo/${encodeURIComponent(w.id)}`, imgs = (w.imgs || []).map(abs);
      const text = clean(w.desc) || `${w.name}${cat?.name ? ` (${cat.name.toLowerCase()})` : ""}, hecho a mano en Chile por Pajarita. Elige tu tela y pide por WhatsApp.`;
      const ld = { "@context": "https://schema.org", "@type": "Product", name: w.name, description: cut(text, 500), image: imgs, category: cat?.name, brand: { "@type": "Brand", name: "Pajarita" } };
      if (w.price) ld.offers = { "@type": "Offer", url, priceCurrency: "CLP", price: String(w.price), availability: w.availability === "inmediata" ? "https://schema.org/InStock" : "https://schema.org/PreOrder", seller: { "@type": "Organization", name: "Pajarita" } };
      return { meta: { title: `${w.name} hecho a mano · Pajarita`, desc: cut(`${w.name}${w.price ? ` desde $${Number(w.price).toLocaleString("es-CL")}` : ""}. ${text}`, 160), url, image: imgs[0] }, ld, view: { section: "trabajo", work: w } };
    });
  }
  if (!id) return page(request, bindings, () => ({ meta: {
    title: "Mis trabajos · Fundas, neceseres y estuches hechos a mano · Pajarita",
    desc: "Catálogo de Pajarita: fundas para libros y tablets, neceseres, estuches y nombres decorativos de tela hechos a mano en Chile.", url: `${SITE}/trabajos` },
    view: { section: "trabajos" } }));
  return page(request, bindings, C => {
    const cat = (C.trabajos.categories || []).find(c => c.id === id); if (!cat) return null;
    return { meta: { title: `${cat.name} · Hecho a mano · Pajarita`, url: `${SITE}/trabajos/${encodeURIComponent(cat.id)}`,
      desc: cut(clean(cat.desc) || `${cat.name}: trabajos de tela hechos a mano en Chile por Pajarita. Elige tu tela y pide por WhatsApp.`, 160) },
      view: { section: "trabajos", filter: cat.id } };
  });
}

export async function sitemap(request, bindings) {
  const C = await content(bindings, new URL(request.url).origin);
  const items = C.trabajos.items, cats = C.trabajos.categories || [];
  const url = (loc, pri, imgs = []) => `  <url><loc>${esc(loc)}</loc><priority>${pri}</priority>${imgs.map(i => `<image:image><image:loc>${esc(abs(i))}</image:loc></image:image>`).join("")}</url>`;
  const body = [
    url(`${SITE}/`, "1.0", ["og-image.jpg?v=3"]),
    url(`${SITE}/trabajos`, "0.9"),
    url(`${SITE}/telas`, "0.6"),
    url(`${SITE}/patrones`, "0.6"),
    url(`${SITE}/como-comprar`, "0.6"),
    url(`${SITE}/sobre-mi`, "0.5"),
    url(`${SITE}/contacto`, "0.5"),
    ...cats.filter(c => items.some(w => catOf(C, w)?.id === c.id)).map(c => url(`${SITE}/trabajos/${encodeURIComponent(c.id)}`, "0.7")),
    ...items.map(w => url(`${SITE}/trabajo/${encodeURIComponent(w.id)}`, "0.8", (w.imgs || []).slice(0, 5))),
  ].join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
