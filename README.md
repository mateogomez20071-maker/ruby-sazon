# Ruby Sazón — Frontend + Firebase

Cocina oculta, menú del día, pedidos por WhatsApp y reservas de eventos.

Diseño basado en los mockups de Figma (Ruby Sazón), integrado con **Firebase Auth + Cloud Firestore** y **Cloudinary** para la carta en PDF.

## Stack

- React 19 + Vite 7
- Tailwind CSS v4 (tema Ruby: `ruby`, `cream`, `sage`, `blush`)
- React Icons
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

> Si aún no configuras Firebase, la interfaz abre con datos de ejemplo y los módulos que consultan Firestore muestran un mensaje controlado. No queda en pantalla blanca.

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
    ui.jsx                Header, Footer, Field, Badge, Modal, Toast, Photo
    PedidoModal.jsx       Formulario de pedido (US-06)
  lib/data.js             WhatsApp, moneda, fechas, estados, router hash
  services/
    firebase.js           Configuración Firebase
    auth.js               Login / logout / observador de sesión
    firestore.js          dailyMenus, bookings, orders
    cloudinary.js         Subida de PDF e imágenes
```

## Rutas (hash router)

- `#/` inicio
- `#/menu` menú del día
- `#/reservas` reserva de eventos
- `#/admin` acceso / panel (protegido por Firebase Auth)

## Firestore

- `users/{uid}` — perfil de la emprendedora
- `dailyMenus/{ownerId}` — menú único (platos con `available`)
- `bookings/{id}` — reservas (`pendiente | aceptada | cancelada`)
- `orders/{id}` — pedidos (`nuevo | entregado | cancelado`)

Aplicar reglas:

```bash
firebase deploy --only firestore:rules
```

## Imágenes

Las fotos de la portada están en `public/img/`: `hero.png` (primera imagen) y `ruby.jpg` (segunda imagen), copiadas desde la carpeta `IMAGENES`. Si faltan, se muestra un marcador elegante.

Además, la emprendedora puede subir fotos del menú desde el panel (**Imágenes del menú**) con Cloudinary. Se guardan en `images[]` del documento `dailyMenus/{ownerId}` y se muestran en la vista pública.

## Categorías del menú

El panel permite administrar **Arroces**, **Ensaladas** y **Proteínas** con nombre, descripción, precio y disponibilidad. En `/#/menu` el cliente puede buscar, elegir varias opciones por categoría, ver el resumen “Así queda tu menú” y enviar todo por WhatsApp.

## Cloudinary

Si falta `VITE_CLOUDINARY_CLOUD_NAME` o `VITE_CLOUDINARY_UPLOAD_PRESET`, el panel muestra un aviso y desactiva las subidas. En local se leen de `.env.local`; en Netlify deben cargarse en **Site configuration → Environment variables** y hacer un nuevo deploy. Nunca agregar el API Secret.

## Netlify

Build: `npm run build` · Publish: `dist` · Variables de entorno desde `.env.example`.

`netlify.toml` fija el build/publish y declara `SECRETS_SCAN_OMIT_KEYS = "VITE_OWNER_ID"`: ese UID es público y viaja en el bundle a propósito, por lo que el escáner de secretos no debe bloquearlo. Las reglas de Firestore validan la sesión con `request.auth.uid`, sin UID escrito en el código.

## Módulos del panel

- **Eventos:** vista informativa («Implementación a futuro»). Requiere tabla nueva, pestañas de eventos y apartados.
- **Inventario:** vista con tres apartados — Insumos, Equipamiento y Mobiliario. Sin gestión de datos por ahora.
- **Métricas:** resumen de ingresos, pedidos, reservas y tasa de aceptación (+ GA4 si se configura).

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
