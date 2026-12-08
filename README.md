# Pajarita

Vitrina de los trabajos hechos a mano de Maca (Macarena Contreras). Sitio estático (HTML/CSS/JS) publicado en Cloudflare Workers, en https://www.pajarita.cl (antes «Es de Tela»).

No es una tienda: no hay carrito ni pago en la página. Cada trabajo tiene un botón **«Lo quiero»** que abre WhatsApp con el nombre del trabajo (y la tela, si se eligió una) ya escrito. El pago se hace por transferencia o link de pago y el envío por Blue Express, como se explica en *Cómo comprar*.

Todos los textos, trabajos, telas, fotos y datos de contacto están en `content.js`.

## Secciones

Se muestra una a la vez según el `#` de la dirección:

- `#inicio`: bienvenida, colecciones, bloque de upcycling (foto + texto, lleva a `#upcycling`) y pasos para comprar.
- `#trabajos` (y `#trabajos/<colección>` para filtrar): catálogo.
- `#trabajo/<id>`: ficha de un trabajo, con selector de tela y botón «Lo quiero».
- `#upcycling`: piezas únicas hechas con tela de prendas rescatadas (foto, precio y «Lo quiero»; las vendidas quedan en gris).
- `#telas`, `#como-comprar`, `#sobre-mi`, `#contacto`.

Mientras no haya número de WhatsApp en *Datos de contacto*, los botones de WhatsApp llevan a Contacto y el botón flotante no aparece.

## Panel de edición (`/admin`)

En `/admin` Maca entra con una contraseña y edita el contenido sin tocar código: trabajos y colecciones, telas (disponible o agotada), piezas upcycling (vendida o no), datos de contacto, inicio, cómo comprar, sobre mí y contacto. Al apretar **Guardar y publicar**, el Worker (`worker/index.js`, en la ruta `/api/admin`) guarda `content.js` (y las fotos nuevas, en `img/`) como un commit en GitHub, y Cloudflare vuelve a publicar el sitio en 1 o 2 minutos. Las fotos se achican en el navegador (WebP, máx. 1600 px) antes de subirse.

Configuración (una sola vez): ver *Publicación en Cloudflare*, más abajo.

## Publicación en Cloudflare

El sitio es un Worker de Cloudflare con archivos estáticos (`wrangler.jsonc`). Cloudflare publica los archivos de la raíz del repositorio (menos los que lista `.assetsignore`) y `worker/index.js` atiende solo `/api/admin`. Las cabeceras `noindex` del panel están en `_headers`.

1. **Token de GitHub** (si no existe ya): en GitHub, *Settings → Developer settings → Personal access tokens → Fine-grained tokens*, con acceso solo al repositorio `Macarena-Contreras` y el permiso **Contents: Read and write**.
2. **Crear el proyecto**: en Cloudflare, *Workers & Pages → Create → Import a repository*, elige `jorge733/Macarena-Contreras` y la rama `main`. Deja vacío el comando de build; el de deploy es `npx wrangler deploy` (el que viene por defecto). Desde ahí, cada commit en `main` (incluidos los del panel) se publica solo.
3. **Secretos**: en el proyecto, *Settings → Variables and Secrets*, agrega como **Secret**:
   - `ADMIN_PASSWORD`: la contraseña del panel (usa una larga).
   - `GITHUB_TOKEN`: el token del paso 1.
   `GITHUB_REPO` y `GITHUB_BRANCH` ya vienen en `wrangler.jsonc`.
4. **Probar** en la dirección `*.workers.dev` que da Cloudflare: el sitio, `/admin` y un guardado desde el panel.
5. **Dominio**: agrega `pajarita.cl` a Cloudflare (*Add a domain*) y cambia los nameservers donde está registrado (NIC Chile) por los que indica Cloudflare. Revisa que se copien los registros DNS que no son del sitio (por ejemplo, los de correo). Luego, en el Worker, *Settings → Domains & Routes → Add → Custom domain*: `www.pajarita.cl` y `pajarita.cl`. Para que `pajarita.cl` lleve a `www`, crea una regla en *Rules → Redirect Rules* (plantilla «Redirect from root to WWW»).
6. Cuando todo funcione en el dominio, borra el proyecto de Vercel.

Para probar en el computador: crea un archivo `.dev.vars` con `ADMIN_PASSWORD=...` y `GITHUB_TOKEN=...` (no se sube a GitHub) y corre `npx wrangler dev`.

## Pendiente de Macarena

- Instagram y correo (*Datos de contacto*).
- Precios de referencia (hoy todos dicen «Precio a consultar»).
- Fotos reales de sus telas: las de ahora son recortes de las fotos de sus trabajos.
