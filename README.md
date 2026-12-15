# Pajarita

Vitrina de los trabajos hechos a mano de Maca (Macarena Contreras). Sitio estático (HTML/CSS/JS) publicado en Cloudflare Workers, en https://www.pajarita.cl (antes «Es de Tela»).

Hasta ahora no era una tienda: cada trabajo tiene un botón **«Lo quiero»** que abre WhatsApp con el nombre del trabajo (y la tela, si se eligió una) ya escrito. Ahora la página puede ser una tienda (carrito, pago con Flow, envío elegible); viene **apagada** y mientras lo esté todo funciona como antes. Ver *Tienda (carrito y pagos)*, más abajo.

Todos los textos, trabajos, telas, fotos y datos de contacto están en `content.js`.

## Secciones

Se muestra una a la vez según el `#` de la dirección:

- `#inicio`: bienvenida, colecciones, bloque de upcycling (foto + texto, lleva a `/patrones`) y pasos para comprar.
- `#trabajos` (y `#trabajos/<colección>` para filtrar): catálogo, dividido en las colecciones del panel (Para lectores, Para belleza y accesorios, Para el trabajo, Para el estudio, Para el paseo, Para mamás, Para niños, Para mascotas, Patrones y Para tus hobbies). Las colecciones que aún no tienen trabajos se muestran como «Próximamente».
- `#trabajo/<id>`: ficha de un trabajo, con selector de tela y botón «Lo quiero».
- `/patrones` (antes `/upcycling`, que ahora redirige aquí): piezas únicas hechas con tela de prendas rescatadas (foto, precio y «Lo quiero»; las vendidas quedan en gris).
- `#telas`, `#como-comprar`, `#sobre-mi`, `#contacto`.

Mientras no haya número de WhatsApp en *Datos de contacto*, los botones de WhatsApp llevan a Contacto y el botón flotante no aparece.

## Tienda (carrito y pagos)

Con la tienda **activa** (pestaña *Tienda* del panel → «Tienda activa»), los trabajos que tienen **precio** se compran con carrito; los que no, siguen por WhatsApp («Precio a consultar»).

- **Carrito** (`#carrito`): se guarda en el navegador de quien compra.
- **Compra** (`#compra`): nombre, RUT (validado con su dígito verificador), correo, teléfono (opcional), región, ciudad, dirección y una nota opcional. Luego elige envío y forma de pago, y acepta los términos de venta (solo si hay texto en *Términos y condiciones*).
- **Envío**: cada método tiene nombre, precio y las regiones donde llega. Precio **vacío = «Por pagar al recibir»** (no se suma al total, como hoy con Blue Express); `0` = gratis. «Packet» se limita a la Región Metropolitana marcando solo esa región; «Retiro en mi taller» va con precio 0.
- **Pago**: solo con *Flow* (tarjeta de débito o crédito). Flow avisa el pago al Worker y el pedido pasa a «Pagado» solo.
- **Stock máximo por pedido** (pestaña *Trabajos*, campo «Stock máximo por pedido»): cuántas unidades se pueden comprar como máximo en un mismo pedido (vale sumando todas las telas del producto). Vacío = hasta 20; `0` = «Agotado» (no se puede comprar). El Worker lo vuelve a validar.
- **Varias fotos por producto**: los trabajos y las piezas upcycling aceptan varias fotos (la primera es la principal; se ordenan con las flechas). En upcycling, la tarjeta muestra flechas para pasar de foto.
- **Telas por producto** (pestaña *Trabajos*): cada trabajo puede tener la tela *opcional*, *obligatoria* o *sin elección*, y se puede limitar a algunas telas.
- **Pedidos** (pestaña del panel): lista, detalle del comprador, estado (pendiente, pagado, enviado, cancelado) y número de seguimiento. Al marcar «Enviado», a quien compró le llega un correo con el seguimiento.
- Nada de lo que manda el navegador se toma como verdad: el Worker (`worker/tienda.js`) vuelve a leer precios, telas y envíos de `content.js` y calcula el total.

Los pedidos viven en un **KV de Cloudflare** (binding `ORDERS`), no en el repositorio. Las claves son secretos de Cloudflare, no van en el código.

### Configuración (una sola vez)

1. **Almacén de pedidos**: `wrangler.jsonc` declara el KV `ORDERS` sin `id`; Cloudflare lo crea solo en el primer deploy. Si tu versión de wrangler no lo hace, crea un KV en *Storage & Databases → KV* y pega su `id` en `wrangler.jsonc`.
2. **Flow**: crea la cuenta en [flow.cl](https://www.flow.cl), vincula la cuenta bancaria donde quiere recibir el dinero y copia la `apiKey` y la `secretKey`. En el proyecto (*Settings → Variables and Secrets*) agrega como **Secret** `FLOW_API_KEY` y `FLOW_SECRET_KEY`. Para probar sin cobrar, usa las claves de [sandbox.flow.cl](https://sandbox.flow.cl) y agrega la variable `FLOW_ENV` = `sandbox`; para cobrar de verdad, bórrala (o déjala vacía) y usa las claves reales.
3. **Correos** (opcional, pero recomendado): cuenta en [resend.com](https://resend.com), verifica el dominio `pajarita.cl` y agrega el secreto `RESEND_API_KEY`. Opcional: la variable `MAIL_FROM` (por defecto `Pajarita <pedidos@pajarita.cl>`). Sin `RESEND_API_KEY` la tienda funciona igual, pero no manda avisos.
4. **Panel → Tienda**: la sección «Estado de la configuración» confirma con ✓ qué está conectado. Revisa los envíos y el correo de avisos.
5. **Precios**: cada trabajo que se venda con carrito necesita su precio (pestaña *Trabajos*).
6. **Probar antes de abrir**: con Flow en `sandbox`, enciende la tienda, haz una compra por Flow y mira que lleguen a *Pedidos* y los correos.
7. **Abrir**: pasa Flow a producción y revisa los textos de *Cómo comprar* (hoy dicen «No hay carrito: me escribes…»).

Para probar en el computador: agrega a `.dev.vars` las claves de Flow sandbox (`FLOW_API_KEY`, `FLOW_SECRET_KEY`, `FLOW_ENV=sandbox`) y corre `npx wrangler dev`. Flow necesita poder llamar al Worker para avisar el pago (`/api/flow/confirm`), así que el pago completo solo se confirma con el Worker publicado; el resto se prueba en local.

## Panel de edición (`/admin`)

En `/admin` Maca entra con una contraseña y edita el contenido sin tocar código: trabajos y colecciones, telas (disponible o agotada), piezas upcycling (vendida o no), datos de contacto, inicio, cómo comprar, sobre mí y contacto; además, la tienda (pagos, envíos, términos) y los pedidos. Al apretar **Guardar y publicar**, el Worker (`worker/index.js`, en la ruta `/api/admin`) guarda `content.js` (y las fotos nuevas, en `img/`) como un commit en GitHub, y Cloudflare vuelve a publicar el sitio en 1 o 2 minutos. Las fotos se achican en el navegador (WebP, máx. 1600 px) antes de subirse.

Configuración (una sola vez): ver *Publicación en Cloudflare*, más abajo.

## Publicación en Cloudflare

El sitio es un Worker de Cloudflare con archivos estáticos (`wrangler.jsonc`). Cloudflare publica los archivos de la raíz del repositorio (menos los que lista `.assetsignore`) y `worker/index.js` atiende `/api/*`: el panel (`/api/admin`) y la tienda (`/api/checkout`, `/api/order`, `/api/flow/*`, en `worker/tienda.js`). Las cabeceras `noindex` del panel están en `_headers`.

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
- Precios de los trabajos (hoy todos dicen «Precio a consultar»: sin precio no se puede vender con carrito).
- Para abrir la tienda: cuenta de Flow, valores de envío y, si quiere, los términos de venta (ver *Configuración*).
- Fotos reales de sus telas: las de ahora son recortes de las fotos de sus trabajos.

## SEO y Google Search Console

- Cada trabajo tiene URL propia (`/trabajo/<id>`) y cada colección también (`/trabajos/<id>`); `worker/seo.js` las sirve con título, descripción, canonical y datos de producto (JSON-LD) sacados de `content.js`. No hay que regenerar nada al guardar desde `/admin`.
- Esas páginas y la portada (`/`) también llegan con su contenido ya escrito en el HTML (nombre, precio, descripción y foto de cada trabajo; catálogo y colecciones; telas, patrones, cómo comprar y sobre mí), con `worker/prerender.js`. Así Google las lee sin ejecutar JavaScript y no las marca como duplicadas. Solo queda visible la sección de esa URL; `app.js` vuelve a dibujar todo al cargar.
- `pajarita.cl` (sin www) redirige con 301 a `www.pajarita.cl` desde el Worker, para todas las páginas (no para `/api/*`). La regla de Cloudflare del paso 5 de *Publicación* sigue siendo útil para que también las fotos y archivos estáticos redirijan.
- `/sitemap.xml` se genera solo con la portada, el catálogo, las colecciones con trabajos y cada trabajo (con sus fotos), telas, patrones, cómo comprar, sobre mí y contacto.
- Telas (`/telas`), patrones (`/patrones`; `/upcycling` redirige con 301) y cómo comprar (`/como-comprar`, con datos de preguntas frecuentes), sobre mí (`/sobre-mi`) y contacto (`/contacto`) también tienen URL propia. Solo la tienda (carrito, compra, pedido, términos) sigue con `#ancla` dentro de la portada (no se indexa a propósito); los enlaces antiguos `#trabajo/<id>` siguen funcionando.
- Search Console: agrega la propiedad de dominio `pajarita.cl`, verifícala con el registro TXT en Cloudflare y envía `https://www.pajarita.cl/sitemap.xml`.
