// Worker de Cloudflare. Los archivos del sitio los sirve Cloudflare directo (ver wrangler.jsonc);
// este código solo atiende /api/admin, que usa el panel /admin para leer y guardar content.js
// (y fotos nuevas) directo en el repositorio de GitHub. Cada guardado es un commit en la rama
// y Cloudflare vuelve a publicar el sitio solo.
//
// Variables (Cloudflare → Workers & Pages → el proyecto → Settings → Variables and Secrets):
//   ADMIN_PASSWORD  (secreto) contraseña del panel
//   GITHUB_TOKEN    (secreto) token "fine-grained" con permiso Contents: Read and write sobre el repositorio
//   GITHUB_REPO     opcional, por defecto jorge733/Macarena-Contreras
//   GITHUB_BRANCH   opcional, por defecto main
import crypto from "node:crypto";
import { Buffer } from "node:buffer";

let env = {};
const REPO = () => env.GITHUB_REPO || "jorge733/Macarena-Contreras";
const BRANCH = () => env.GITHUB_BRANCH || "main";
const FILE = "content.js";
const HEADER = "// Contenido del sitio. Se edita desde /admin (o a mano: lo que sigue al signo igual debe ser JSON válido).\nwindow.CONTENT = ";
const IMG_PATH = /^img\/[a-z0-9-]+\.webp$/;

const fail = (status, msg) => Object.assign(new Error(msg), { status });
const hash = s => crypto.createHash("sha256").update(String(s)).digest();
const passwordOk = p => !!env.ADMIN_PASSWORD && crypto.timingSafeEqual(hash(p), hash(env.ADMIN_PASSWORD));
// sha que git le asigna a un archivo, para saber cuál quedó guardado sin volver a consultarlo.
const blobSha = text => { const b = Buffer.from(text, "utf8"); return crypto.createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex"); };

async function gh(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, "User-Agent": "pajarita-admin", Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
    body: init.body && JSON.stringify(init.body),
  });
  if (!r.ok) throw fail(502, `GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// Se usa la API de objetos de git (no /contents) porque responde al instante después de un commit.
async function head() {
  const ref = await gh(`/git/ref/heads/${BRANCH()}`);
  const commit = await gh(`/git/commits/${ref.object.sha}`);
  const tree = await gh(`/git/trees/${commit.tree.sha}`);
  return { commit: ref.object.sha, tree: commit.tree.sha, file: tree.tree.find(e => e.path === FILE)?.sha };
}

async function readContent(sha) {
  const text = Buffer.from((await gh(`/git/blobs/${sha}`)).content, "base64").toString("utf8");
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}

const actions = {
  async load() {
    const { file } = await head();
    return { sha: file, content: await readContent(file) };
  },

  // Sube una foto como blob suelto (no crea commit); queda incluida en el próximo guardado.
  async upload({ data }) {
    const bytes = Buffer.from(String(data || ""), "base64");
    if (!bytes.length || bytes.length > 3e6) throw fail(400, "La foto está vacía o pesa más de 3 MB.");
    const { sha } = await gh("/git/blobs", { method: "POST", body: { content: bytes.toString("base64"), encoding: "base64" } });
    return { sha };
  },

  // Crea un único commit con content.js y las fotos nuevas.
  async save({ content, baseSha, images = [] }) {
    if (!content || typeof content !== "object" || !content.general) throw fail(400, "Contenido inválido.");
    if (!Array.isArray(images) || !images.every(i => IMG_PATH.test(i.path) && /^[0-9a-f]{40}$/.test(i.sha))) throw fail(400, "Foto inválida.");
    const current = await head();
    if (current.file !== baseSha) throw fail(409, "El contenido cambió desde que abriste el panel. Recarga la página y vuelve a hacer tus cambios.");
    const text = HEADER + JSON.stringify(content, null, 2) + ";\n";
    const tree = await gh("/git/trees", { method: "POST", body: {
      base_tree: current.tree,
      tree: [
        { path: FILE, mode: "100644", type: "blob", content: text },
        ...images.map(i => ({ path: i.path, mode: "100644", type: "blob", sha: i.sha })),
      ],
    } });
    const commit = await gh("/git/commits", { method: "POST", body: { message: "Actualizar contenido desde el panel", tree: tree.sha, parents: [current.commit] } });
    await gh(`/git/refs/heads/${BRANCH()}`, { method: "PATCH", body: { sha: commit.sha } });
    return { sha: blobSha(text) };
  },
};

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

async function admin(request) {
  if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
  if (!env.ADMIN_PASSWORD || !env.GITHUB_TOKEN) return json({ error: "Falta configurar ADMIN_PASSWORD o GITHUB_TOKEN en Cloudflare." }, 500);
  const { action, password, ...args } = await request.json().catch(() => ({}));
  if (!passwordOk(password || "")) {
    await new Promise(r => setTimeout(r, 1000)); // frena los intentos de adivinar la contraseña
    return json({ error: "Contraseña incorrecta." }, 401);
  }
  if (!Object.hasOwn(actions, action)) return json({ error: "Acción desconocida." }, 400);
  try { return json(await actions[action](args)); }
  catch (e) { return json({ error: e.message }, e.status || 500); }
}

export default {
  async fetch(request, bindings) {
    env = bindings;
    const { pathname } = new URL(request.url);
    if (pathname === "/api/admin") return admin(request);
    if (pathname.startsWith("/api/")) return json({ error: "No encontrado." }, 404);
    return bindings.ASSETS.fetch(request);
  },
};
