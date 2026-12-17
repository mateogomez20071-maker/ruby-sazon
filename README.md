# Ruby Sazón — Frontend + Firebase

Cocina oculta, menú del día, pedidos por WhatsApp y reservas de eventos.

Diseño basado en los mockups de Figma (Ruby Sazón), integrado con **Firebase Auth + Cloud Firestore** y **Cloudinary** para la carta en PDF.

## Stack

- React 19 + Vite 7
- Tailwind CSS v4 (tema Ruby: `ruby`, `cream`, `sage`, `blush`)
- React Icons
- Tipografía: Lora (títulos) + Nunito Sans (texto), desde Google Fonts
- Firebase Authentication + Cloud Firestore
- Cloudinary (upload preset unsigned)
- Google Analytics 4 (opcional)
- Netlify (hosting)

## Ejecutar en local

```bash
npm install
cp .env.example .env.local   # en Windows: Copy-Item .env.example .env.local
npm run dev
```

Abre `http://localhost:5173`. Para revisar el build:

```bash
npm run build
npm run preview
```

## Variables de entorno

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_OWNER_ID=                # UID de la emprendedora
VITE_WHATSAPP_NUMBER=573000000000
VITE_CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_UPLOAD_PRESET=
VITE_CLOUDINARY_IMAGE_UPLOAD_PRESET=
VITE_CLOUDINARY_DELETE_URL=
VITE_GA_ID=                   # opcional, G-XXXXXXXXXX
```

> Si aún no configuras Firebase, la interfaz abre igual y los módulos que consultan Firestore muestran un mensaje controlado. No queda en pantalla blanca.

## Estructura

```
src/
  pages/
    Home.jsx              Inicio (diseño mockup)
    Menu.jsx              Menú del día desde Firestore + botón Pedir
    Reservas.jsx          Formulario de reserva validado + WhatsApp
    Login.jsx             Acceso al panel con Firebase Auth
    admin/Admin.jsx       Dashboard, Menú CRUD, Pedidos, Reservas, Eventos, Inventario, Métricas
  components/
    ui.jsx                Header, Footer, Field, Badge, Modal, Drawer, Toast, Photo, useConfirm
    AdminOrders.jsx       Pedidos del panel: filtro por fecha, estado con un clic y detalle lateral
    AdminBookings.jsx     Reservas: mismo formato que pedidos (estado con un clic + detalle lateral)
    AdminEvents.jsx       CRUD de eventos: servicios de cocina y mobiliario, ingresos
    AdminInventory.jsx    CRUD de inventario tipo hoja de cálculo (insumos, herramientas, mobiliario)
    adminShared.jsx       Piezas comunes del panel: pastilla de estado, filtros, filas, detalle
    AdminCategories.jsx   Categorías y opciones del menú
    AdminImages.jsx       Galería del menú (Cloudinary)
    PublicMenuBuilder.jsx «Arma tu menú» y envío del pedido
    PublicGallery.jsx     Imágenes del menú en la vista pública
  utils/menu.js           Normalización de categorías y opciones
  lib/data.js             WhatsApp, moneda, fechas, estados, router hash
  services/
    firebase.js           Configuración Firebase
    auth.js               Login / logout / observador de sesión
    firestore.js          dailyMenus, bookings, orders
    ownerData.js          CRUD privado de events e inventory
    cloudinary.js         Subida de PDF e imágenes
```

## Rutas (hash router)

- `#/` inicio
- `#/menu` menú del día
- `#/reservas` reserva de eventos
- `#/admin` acceso / panel (protegido por Firebase Auth)

En el celular la navegación pública va arriba, debajo del logo, como pestañas (Inicio, Menú, Reservas, WhatsApp), junto al botón «Pedir ahora». No se usa una barra inferior porque los avisos del navegador o de Netlify en la parte de abajo de la pantalla la tapaban. El acceso al panel está en el pie de página («Acceso administrador»).

## Revisión de UX (diciembre 2026)

Hecha con las heurísticas de Nielsen, Impeccable y audit-suite; el informe completo está en `reviews/audit-plan-full.md`. Cambios principales:

- Panel en celular: Pedidos, Reservas y Eventos se muestran como tarjetas con el estado siempre visible.
- Si Firebase no guarda un pedido o una reserva, el mensaje sale igual por WhatsApp (la venta no se pierde).
- Ventanas con foco correcto (entra, se mantiene dentro y vuelve al cerrar) y «Deshacer» de 5 s al cambiar un estado.
- El menú muestra un solo estado: cargando, error con «Reintentar» / WhatsApp, o el menú.
- Datos del cliente recordados en su teléfono (`localStorage`, clave `rs-cliente`), con opción «Borrar mis datos».
- Íconos propios por categoría (`src/components/CategoryIcon.jsx`), tokens de estado en `index.css`, texto mínimo de 11–12 px y bordes de campos con contraste 3:1.

## Validación de formularios

Los campos se limpian mientras se escribe (`src/lib/data.js`: `onlyDigits`, `onlyName`, `onlyDecimal`, `formatThousands`): teléfonos y cantidades solo aceptan números, los nombres solo letras, la duración de un evento solo horas (0,5 a 48) y los montos se muestran con puntos de miles. Cada campo de texto tiene un largo máximo acorde a `firestore.rules`.

## Firestore

- `users/{uid}` — perfil de la emprendedora
- `dailyMenus/{ownerId}` — menú único (platos con `available`)
- `bookings/{id}` — reservas (`pendiente | aceptada | cancelada`). Siempre se crean como `pendiente`.
- `events/{id}` — eventos programados (privado): `title`, `date`, `duration`, `responsible`, `services { mobiliario, cocina }`, `kitchen { arroz, proteina, ensalada, postre, nota }`, `furniture [{ itemId, code, name, quantity }]`, `description`, `income`.
- `inventory/{id}` — inventario (privado): `type` (`insumos | herramientas | mobiliario`), `name`, y en herramientas y mobiliario `code` y `quantity`.
- `orders/{id}` — pedidos (`nuevo | preparando | entregado | cancelado`) con `orderDate` (YYYY-MM-DD, hora local) para filtrar hoy / ayer / mañana. Los pedidos antiguos sin `orderDate` usan el día de `createdAt`.

Aplicar reglas:

```bash
firebase deploy --only firestore:rules
```

## Imágenes

Las fotos de la portada están en `public/img/` en formato WebP optimizado: `hero.webp` (primera imagen) y `ruby.webp` (segunda imagen). Los originales siguen en la carpeta `IMAGENES`. Si faltan, se muestra un marcador elegante.

Las imágenes subidas a Cloudinary se muestran con `f_auto,q_auto` y un ancho máximo, así pesan mucho menos.

Además, la emprendedora puede subir fotos del menú desde el panel (**Imágenes del menú**) con Cloudinary. Se guardan en `images[]` del documento `dailyMenus/{ownerId}` y se muestran en la vista pública.

## Categorías del menú

El panel permite administrar **Arroces**, **Ensaladas** y **Proteínas** con nombre, descripción, precio y disponibilidad. En `/#/menu` el cliente puede buscar, elegir varias opciones por categoría, ver el resumen “Así queda tu menú” y enviar todo por WhatsApp.

## Cloudinary

Si falta `VITE_CLOUDINARY_CLOUD_NAME` o `VITE_CLOUDINARY_UPLOAD_PRESET`, el panel muestra un aviso y desactiva las subidas. En local se leen de `.env.local`; en Netlify deben cargarse en **Site configuration → Environment variables** y hacer un nuevo deploy. Nunca agregar el API Secret.

## Netlify

Build: `npm run build` · Publish: `dist` · Variables de entorno desde `.env.example`.

`netlify.toml` fija el build/publish y declara `SECRETS_SCAN_OMIT_KEYS = "VITE_OWNER_ID"`: ese UID es público y viaja en el bundle a propósito, por lo que el escáner de secretos no debe bloquearlo. Las reglas de Firestore validan la sesión con `request.auth.uid`, sin UID escrito en el código.

## Módulos del panel

- **Reservas:** en tiempo real. Clic en el estado: Pendiente → Aceptada → Cancelada. Clic en la fila: detalle completo con WhatsApp, cambio de estado y eliminar.
- **Eventos:** crear, editar y eliminar eventos con título, fecha, duración, responsable, descripción e ingresos. Servicio de cocina (arroz, proteína, ensalada, postre y nota, todos opcionales) y de mobiliario (se elige del inventario; no deja asignar más unidades de las disponibles ese día, descontando otros eventos de la misma fecha).
- **Inventario:** hoja de cálculo editable con tres apartados. Insumos: solo nombre. Herramientas y mobiliario: ID (automático y editable), producto y cantidad. El mobiliario muestra cuántas unidades están asignadas a eventos próximos.
- **Pedidos:** se actualizan en tiempo real. Clic en el estado: Nuevo → Preparando → Entregado. Clic en la fila: detalle con WhatsApp, cambio de estado y eliminar.
- **Métricas:** por mes, con flechas para ir al mes anterior o siguiente (los meses futuros muestran los eventos ya programados). Ingresos del mes (pedidos entregados + eventos) con comparación contra el mes anterior, conteos de pedidos, eventos y reservas, gráfica y detalle por semana (lunes a domingo), platos más pedidos y reservas por estado (+ GA4 si se configura).

## Orden del mensaje de reserva (WhatsApp)

`Código → Nombre → Número → Correo → Servicio → Fecha → Hora → Personas → Lugar → Nota`

Sigue el orden del formulario de Reservas. La nota solo aparece si el cliente la escribió.

## Indicativos en reservas

El formulario permite elegir el país y agrega el indicativo automáticamente al número de WhatsApp:

- Colombia **+57** (10 dígitos)
- Ecuador **+593** (9 dígitos)
- Venezuela **+58** (10 dígitos)
- Panamá **+507** (8 dígitos)

El número se guarda normalizado en `bookings.clientPhone`, por lo que el panel admin abre directamente el chat correcto.
