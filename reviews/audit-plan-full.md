# Full Spectrum Audit: Ruby Sazón (sitio público + panel admin)

**Fecha**: 2026-12-17
**Modo**: Repo Health (salud general del repositorio)
**Fuente**: carpeta de trabajo `ruby-sazon` (sin control de cambios activo; se auditó el estado actual completo)
**Enfoques ejecutados**: 8/10
**Enfoques omitidos**: Backend Engineer (es específico de Rust/Tauri; el backend aquí es Firebase y se revisa en Producción), DX Engineer (es para herramientas de desarrolladores; este producto no lo es)

**Evidencia usada**: lectura del código (`src/`, `firestore.rules`, `index.html`, `netlify.toml`, `PRODUCT.md`, `docs/ux-nielsen-plan.md`), capturas en navegador a 390×844 (celular) y 1280×800 (escritorio) de Inicio, Menú (sin conexión a Firebase y con datos de prueba), Reservas, Login y las pestañas del panel con datos de prueba, cálculo de contrastes WCAG.

**Limitaciones**: el motor de Impeccable (`impeccable detect`, superposición en navegador y guardado de historial) no puede ejecutarse en este espacio; la revisión de Impeccable se hizo en modo degradado (una sola sesión, sin subagentes, sin detector). No se probó contra el Firebase real.

---

## Master Verdict: APPROVE WITH CHANGES

La base es sólida: flujo público claro que termina en WhatsApp, validaciones en los formularios, panel completo con estados en un clic y reglas de Firestore restrictivas. Lo que más pesa está en tres puntos: la imagen principal del Inicio es el logo (con esquinas negras) y no un plato, en el celular las tablas del panel esconden la columna de estado (la acción principal de Ruby), y si Firebase falla al guardar un pedido o una reserva el cliente queda bloqueado y no llega a WhatsApp. Además faltan el manejo de foco en las ventanas y algunos ajustes de contraste y tamaño de texto.

## Verdict by Lens

| # | Enfoque | Veredicto | Críticos | Recomendaciones |
|---|---------|-----------|----------|-----------------|
| 1 | Design Engineer | APPROVE WITH CHANGES | 2 | 5 |
| 2 | UX Engineer | APPROVE WITH CHANGES | 3 | 6 |
| 3 | Frontend Engineer | APPROVE WITH CHANGES | 1 | 5 |
| 4 | Backend Engineer | Omitido | – | – |
| 5 | Structural Engineer | APPROVE WITH CHANGES | 0 | 3 |
| 6 | Repo Maintainer | APPROVE WITH CHANGES | 0 | 4 |
| 7 | Production Readiness | APPROVE WITH CHANGES | 1 | 5 |
| 8 | DX Engineer | Omitido | – | – |
| 9 | Performance Engineer | APPROVE WITH CHANGES | 0 | 4 |
| 10 | Accessibility Engineer | APPROVE WITH CHANGES | 2 | 6 |

## All Critical Issues (Must Fix)

| # | Problema | Enfoque(s) | Archivo(s) | Impacto | Arreglo |
|---|----------|-----------|------------|---------|---------|
| C1 | En el celular, las tablas de Pedidos, Reservas y Eventos se desplazan de lado y la columna **Estado** queda fuera de la pantalla | UX, Design, A11y | `AdminOrders.jsx`, `AdminBookings.jsx`, `AdminEvents.jsx` | Ruby no ve ni cambia el estado desde el teléfono mientras cocina; contradice `docs/ux-nielsen-plan.md` (listas como tarjetas en celular) | Vista de tarjetas por debajo de `md`: cliente + total arriba, pedido debajo, pastilla de estado visible a la derecha |
| C2 | Si Firestore falla al guardar, el pedido o la reserva no se envía por WhatsApp | Producción, UX | `PublicMenuBuilder.jsx` (submitOrder), `Reservas.jsx` (submit) | Se pierde la venta: el cliente ve "No se pudo registrar" y no tiene salida | Si el guardado falla, abrir igual WhatsApp con el mensaje (marcando "sin código") y mostrar aviso; la venta no depende del panel |
| C3 | La imagen principal del Inicio es el logo "Ruby Sazón Eventos" recortado con esquinas negras, y su texto alternativo dice "Plato de res en salsa con arroz" | Design, UX, A11y | `Home.jsx`, `public/img/hero.webp` | Primera impresión débil para un negocio de comida (no se ve comida) y texto alternativo falso para lectores de pantalla | Usar una foto real de un plato (la debe entregar Ruby/David) y mostrar el logo como logo (fondo transparente o recorte circular), con alt correcto |
| C4 | Las ventanas (detalle, formulario de evento, confirmaciones) no mueven el foco al abrir, no lo encierran y no lo devuelven al cerrar | A11y, Frontend | `ui.jsx` (Modal, Drawer) | Con teclado o lector de pantalla se sigue navegando la página de atrás (WCAG 2.4.3) | Enfocar el primer control al abrir, encerrar Tab dentro de la ventana, devolver el foco al elemento que la abrió |
| C5 | Si el menú no carga, aparece el error **y además** las tres categorías vacías ("0 opciones disponibles") y el formulario de pedido completo; mientras carga pasa lo mismo | UX, Design | `Menu.jsx`, `PublicMenuBuilder.jsx` | El cliente cree que hoy no hay comida o intenta llenar un formulario que no sirve | Un solo estado por caso: cargando (esqueleto), error (mensaje + "Reintentar" + "Pedir por WhatsApp"), y solo con datos mostrar el armador |

## Cross-Cutting Concerns

| Preocupación | Señalada por | Causa raíz | Arreglo unificado |
|--------------|--------------|-----------|-------------------|
| Texto demasiado pequeño (9–11 px en 93 lugares) | Design, A11y, UX | Etiquetas `eyebrow` y textos de ayuda con tamaños arbitrarios | Escala mínima: 12 px para texto de apoyo, 11 px solo para etiquetas en mayúsculas; quitar `text-[9px]` |
| Patrón repetido "etiqueta en mayúsculas + título serif" y tarjetas numeradas 01/02/03 en casi todas las secciones | Design, Impeccable | Plantilla repetida sin jerarquía propia | Reservar la etiqueta para 1–2 secciones; reemplazar numeraciones por contenido real (fotos de platos, íconos propios) |
| Mensajes técnicos visibles para Ruby ("VITE_CLOUDINARY_CLOUD_NAME", "PDF") | UX, Producción, Repo | Errores de configuración se muestran tal cual en la interfaz | Mensaje en lenguaje de cocina ("No se pueden subir imágenes todavía. Avísale a David.") y detalle técnico solo en la consola |
| Bordes de campos casi invisibles (contraste 1.2:1) y textos guía en el placeholder con 2.9:1 | A11y, Design | Token `line` muy claro sobre `cream` | Borde de campo con al menos 3:1 y ayudas importantes fuera del placeholder |
| Pedidos y reservas escuchan **toda** la historia en tiempo real | Performance, Producción | `watchOrders`/`watchBookings` sin límite | Escuchar solo los últimos 60–90 días y cargar el resto a pedido |

## All Recommendations

| # | Recomendación | Enfoque | Archivo(s) | Arreglo |
|---|---------------|---------|------------|---------|
| R1 | Recordar en el teléfono nombre, WhatsApp y dirección del cliente | UX | `PublicMenuBuilder.jsx`, `Reservas.jsx` | Guardar en `localStorage` (con try/catch) y precargar; botón "No soy yo" |
| R2 | Pasos "Elige / Confirma / Recibe" aparecen después del formulario | UX | `Menu.jsx` | Moverlos arriba como guía corta (o integrarlos en el título del armador) |
| R3 | El ícono ✓ en cada categoría parece "ya elegido" | Design, UX | `PublicMenuBuilder.jsx` | Ícono propio por categoría (arroz, proteína, ensalada) y ✓ solo cuando hay selección |
| R4 | Aviso de pedido nuevo cuando Ruby está en otra pestaña | UX | `Admin.jsx` | Contador en la pestaña "Pedidos" y en el título del navegador ("(2) Ruby Sazón") |
| R5 | Subir carta e imágenes en dos pasos (Seleccionar + Subir) | UX | `Admin.jsx`, `AdminImages.jsx` | Subir al elegir el archivo, con barra de progreso |
| R6 | Filtros con `role="tab"` sin panel ni flechas | A11y | `adminShared.jsx` | Usar botones con `aria-pressed` |
| R7 | Filas clicables (`<tr tabIndex>`) con un botón adentro | A11y, Frontend | `adminShared.jsx` | Botón explícito "Ver" o enlace en la celda principal; la fila sigue siendo clicable con el mouse |
| R8 | Botón cerrar de ventanas de ~24 px | A11y, Design | `ui.jsx` | Área táctil de 40–44 px |
| R9 | Sin `prefers-reduced-motion` (scroll suave, transiciones) | A11y | `index.css` | Desactivar `scroll-behavior: smooth` y transiciones largas con la preferencia |
| R10 | Placeholder de contraseña "••••••••" parece contraseña ya escrita | UX | `Login.jsx` | Placeholder "Tu contraseña" |
| R11 | Google Fonts bloquea el primer pintado | Performance | `index.html` | `preconnect` + `display=swap` ya está; agregar `preload` de la fuente del título o servirla localmente |
| R12 | `firestore.js` de 617 líneas mezcla menú, reservas y pedidos | Structural, Repo | `services/firestore.js` | Dividir en `menuService`, `bookingService`, `orderService` |
| R13 | Helpers de negocio exportados desde componentes (`eventIncome`, `eventFromBooking`, `INVENTORY_TYPES`) | Structural | `AdminEvents.jsx`, `AdminInventory.jsx`, `AdminMetrics.jsx` | Moverlos a `lib/events.js` y `lib/inventory.js` |
| R14 | No hay ESLint en `package.json` | Repo | `package.json` | Agregar `eslint` + `eslint-plugin-react-hooks` y script `lint` |
| R15 | Errores sin monitoreo en producción | Producción | – | Registrar errores de guardado (por ejemplo en una colección `errors` o un servicio gratuito) |
| R16 | Google Analytics se carga sin aviso de cookies | Producción | `main.jsx` | Cargar GA solo tras aceptar un aviso breve (Ley 1581 de protección de datos) |

---

# Lens Reports

---

## 1. Design Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Auditoría del sistema visual completo: tokens de color y tipografía, jerarquía de Inicio, Menú y Reservas, y consistencia del panel.

### Files Reviewed
| Archivo | Rol visual | Riesgo |
|---------|-----------|--------|
| `src/index.css` | Tokens (`ruby`, `cream`, `sage`, `blush`, `ink`, `muted`, `line`), botones, campos, tarjetas | Medio |
| `src/components/ui.jsx` | Header, Footer, Modal, Drawer, Badge, Toast | Medio |
| `src/pages/Home.jsx` | Hero, historia, servicios, CTA | Alto |
| `src/pages/Menu.jsx`, `PublicMenuBuilder.jsx` | Armador de menú | Alto |
| `src/pages/Reservas.jsx` | Formulario largo | Medio |
| `src/components/adminShared.jsx`, `Admin*.jsx` | Tablas, pastillas, filtros | Medio |

### Critical Issues (Must Fix)
| # | Problema | Archivo(s) | Impacto | Arreglo |
|---|----------|-----------|---------|---------|
| 1 | Hero con el logo (esquinas negras al recortar el círculo con `object-cover` y bordes asimétricos) en vez de comida | `Home.jsx`, `hero.webp` | La pieza visual más grande de la marca se ve defectuosa | Foto real de plato; logo como logo |
| 2 | Tablas del panel en celular esconden la columna de estado | `AdminOrders.jsx`, `AdminBookings.jsx`, `AdminEvents.jsx` | Rompe la acción principal en el dispositivo donde más se usa | Tarjetas en celular |

### Recommendations
| # | Problema | Archivo(s) | Por qué | Arreglo |
|---|----------|-----------|---------|---------|
| 1 | 93 usos de 9–11 px | varios | Ilegible en celular, sobre todo 9 px | Mínimo 12 px en apoyo, 11 px en etiquetas |
| 2 | "Eyebrow + serif" en todas las secciones; tarjetas 01/02/03 en Inicio, Menú y Reservas | `Home.jsx`, `Menu.jsx`, `Reservas.jsx` | Se siente plantilla; todo pesa igual | Usar la etiqueta solo donde aporta; cambiar numeraciones por contenido propio |
| 3 | Tarjeta 02 de servicios en verde sin razón | `Home.jsx` | Énfasis arbitrario | Mismo fondo para las tres, o destacar la de mayor venta a propósito |
| 4 | Borde de campos `line` sobre `cream` (1.2:1) | `index.css` | Campos difíciles de distinguir | Token `line-strong` (~#bfb3a6) para bordes de campos |
| 5 | Colores de estado con paleta de Tailwind (amber, indigo, emerald, rose) fuera de los tokens | `adminShared.jsx`, `ui.jsx` | Funciona, pero no está en el sistema | Definir tokens `status-new`, `status-progress`, `status-done`, `status-cancel` |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | Íconos propios por categoría del menú | Reemplaza el ✓ engañoso y suma identidad |
| 2 | Números tabulares en totales y métricas (`tabular-nums`) | Columnas de dinero alineadas |

### Design System Compliance
Los tokens de marca existen y se usan en casi todo. Las desviaciones son los colores de estado (paleta de Tailwind), dos colores de gráfica escritos a mano en `AdminMetrics.jsx` (validados) y el verde de WhatsApp (correcto por marca). No hay modo oscuro y no se pidió.

### Visual State Coverage
| Componente | Hover | Focus | Active | Disabled | Loading | Empty | Error | Dark Mode |
|-----------|-------|-------|--------|----------|---------|-------|-------|-----------|
| Botones `.btn` | Sí | Sí (outline) | No | Sí | Parcial (texto) | – | – | N/A |
| Campos `.input` | No | Sí (ring) | – | No | – | – | Sí (aria-invalid en varios) | N/A |
| Opción del menú | Sí | Navegador | Sí (scale) | Sí (cocina cerrada) | No | Sí | No | N/A |
| Pastilla de estado | Sí | Navegador | No | – | No | – | Revierte | N/A |
| Tablas del panel | Sí | Sí (bg) | – | – | No (sin esqueleto) | Sí | Sí | N/A |
| Menú público | – | – | – | – | Texto | Sí | **Se mezcla con vacío** | N/A |

### Verdict Details
- Design Token Fidelity: CONCERNS (colores de estado)
- Visual State Coverage: CONCERNS (cargando/error del menú)
- Dark Mode Parity: N/A (no requerido)
- Animation Quality: PASS (transiciones cortas, sin animaciones de carga)
- Visual Consistency: CONCERNS (patrón repetido, tamaños pequeños)

---

## 2. UX Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Recorridos del cliente (pedir el menú, pedir una reserva) y de Ruby (atender pedidos y reservas, programar eventos).

### User Journey Map
**Cliente pide almuerzo (celular)**
1. Llega desde WhatsApp → Inicio: OK
2. Toca "Pedir ahora" → Menú: OK
3. Ve el menú del día: WARN (si carga lento o falla, ve categorías vacías + error a la vez)
4. Elige opciones → barra fija con total: OK
5. Llena nombre, WhatsApp, dirección: WARN (cada vez desde cero)
6. Toca "Pedir por WhatsApp": FAIL si Firestore falla (no sale a WhatsApp)
7. Llega a WhatsApp con el mensaje: OK

**Cliente pide cotización de evento**
1. Reservas → formulario de 10 campos: WARN (largo, sin agrupar)
2. Envía → WhatsApp: FAIL si Firestore falla
3. Sabe qué sigue ("Ruby te enviará disponibilidad"): OK

**Ruby atiende un pedido desde el teléfono**
1. Abre el panel → Pedidos: OK
2. Ve el pedido nuevo: WARN (no hay aviso si está en otra pestaña)
3. Cambia el estado: FAIL en celular (columna oculta, hay que desplazar la tabla)
4. Abre el detalle → WhatsApp: OK

### Critical Issues (Must Fix)
| # | Problema | Paso | Impacto | Arreglo |
|---|----------|------|---------|---------|
| 1 | Fallo de guardado bloquea WhatsApp | Cliente 6, Reserva 2 | Venta perdida | Abrir WhatsApp igual |
| 2 | Estado del menú mezclado (error/cargando + vacío) | Cliente 3 | Confusión, abandono | Estados separados con salida |
| 3 | Estado oculto en celular | Ruby 3 | No puede operar | Tarjetas en celular |

### Recommendations
| # | Problema | Impacto | Arreglo |
|---|----------|---------|---------|
| 1 | Datos del cliente no se recuerdan | Fricción en cada pedido | `localStorage` |
| 2 | Reservas sin agrupar | Formulario se siente largo | Dos bloques: "Tus datos" y "Tu evento" |
| 3 | Pasos de ayuda después del formulario | Ayuda llega tarde | Mover arriba |
| 4 | Sin aviso de pedido nuevo | Pedidos sin atender | Contador en pestaña y título |
| 5 | Subidas en dos pasos | Paso extra | Subir al elegir |
| 6 | Mensajes técnicos en el panel | Ruby no entiende qué hacer | Lenguaje de cocina |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | "Deshacer" de 5 s tras cambiar un estado | Recuperar un toque accidental en la pastilla |
| 2 | Precio total visible junto al botón final | Confirmación antes de enviar |

### Interaction Consistency Check
Pedidos, Reservas y Eventos comparten pastilla, filtros, fila clicable y ventana centrada: consistente. La subida de carta e imágenes usa un patrón distinto (dos botones). Confirmaciones unificadas con el modal propio.

### Verdict Details
- Discoverability: PASS
- Flow Completeness: CONCERNS (salida cuando falla Firestore)
- Error Recovery: CONCERNS
- Feedback & Status: CONCERNS (pedido nuevo, carga del menú)
- Consistency: PASS

---

## 3. Frontend Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
React 19 + Vite + Tailwind v4 en JavaScript (sin TypeScript), estado local con `useState`, servicios Firebase.

### Files Reviewed
| Archivo | Rol | Riesgo |
|---------|-----|--------|
| `App.jsx` | Rutas por hash, carga diferida | Bajo |
| `pages/admin/Admin.jsx` (480 líneas) | Orquestador del panel | Medio |
| `components/ui.jsx` | Primitivas | Medio |
| `PublicMenuBuilder.jsx` | Armador | Medio |
| `AdminEvents.jsx` (471), `AdminMetrics.jsx` (352) | Módulos grandes | Bajo |

### Critical Issues (Must Fix)
| # | Problema | Archivo(s) | Por qué falla | Arreglo |
|---|----------|-----------|---------------|---------|
| 1 | `PublicMenuBuilder` se renderiza con `menu = null` mientras carga o tras error | `Menu.jsx` | Muestra "0 opciones" como si fuera real | Renderizar solo con datos; estados propios para carga y error |

### Recommendations
| # | Problema | Archivo(s) | Por qué | Arreglo |
|---|----------|-----------|---------|---------|
| 1 | `useEscape` asigna `ref.current` durante el render | `ui.jsx` | Patrón desaconsejado en React 19 | Asignar en `useLayoutEffect` |
| 2 | Efectos con dependencias incompletas (`ensureEventFor`, `onDirtyChange`) | `Admin.jsx` | Cierres obsoletos posibles | `useCallback` o lógica dentro del efecto |
| 3 | `byNewest` usa `Date.now()` para fechas pendientes | `firestore.js` | Orden inestable por un instante | Tratar `null` como "ahora" fijo por lote |
| 4 | Sin TypeScript ni validación de datos externos | todo | Documentos viejos con formas distintas | Al menos JSDoc en servicios, o migrar a TS gradualmente |
| 5 | `Admin.jsx` mantiene estado de 5 módulos | `Admin.jsx` | Cada cambio re-renderiza el panel completo | Aceptable hoy; separar en contexto si crece |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | Esqueletos en tablas al cargar | Percepción de velocidad |

### Render Path Analysis
`Admin` recibe instantáneas en tiempo real de pedidos y reservas; cada documento nuevo re-renderiza `Admin` y la pestaña visible. `MenuCrud` está montado aunque esté oculto (decisión deliberada para no perder cambios) y se re-renderiza con cada instantánea. `AdminOrders` y `AdminBookings` re-calculan filas con `useMemo`. `useMinuteTick` re-renderiza cada minuto solo la pestaña visible. Sin problemas reales a este volumen.

### Type Safety Assessment
JavaScript sin tipos. Los servicios normalizan datos (`normalizeCategories`, `normBookingStatus`, `orderDateOf`), lo que compensa en parte. Riesgo bajo para el tamaño actual.

### Verdict Details
- Component Architecture: PASS
- State Management: PASS
- Type Safety: CONCERNS
- Rendering Performance: PASS
- Bundle Impact: PASS (rutas diferidas; Firebase solo fuera del Inicio)

---

## 4. Backend Engineer

**Skipped** — el enfoque es específico de Rust/Tauri. El "backend" de este proyecto es Firebase (Auth + Firestore + reglas) y Cloudinary; se revisa en Producción y Estructura.

---

## 5. Structural Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Capas: `pages` → `components` → `lib` (utilidades) → `services` (Firebase/Cloudinary).

### Files Reviewed
| Archivo | Rol | Capa | Riesgo |
|---------|-----|------|--------|
| `services/firestore.js` | Acceso a datos de menú, reservas, pedidos | Servicios | Medio (617 líneas) |
| `services/ownerData.js` | CRUD genérico de eventos e inventario | Servicios | Bajo |
| `lib/data.js` | Formatos, fechas, validaciones, WhatsApp | Utilidades | Bajo |
| `components/Admin*.jsx` | Módulos del panel | UI | Bajo |

### Critical Issues
Ninguno.

### Recommendations
| # | Problema | Por qué | Arreglo |
|---|----------|---------|---------|
| 1 | `firestore.js` concentra tres dominios | Módulo "dios" en crecimiento | Dividir por dominio |
| 2 | Lógica de negocio exportada desde componentes (`eventIncome`, `eventFromBooking`, `hoursText`, `INVENTORY_TYPES`, `reservedUpcoming`) | `AdminMetrics` y `Admin` dependen de otros componentes | Moverla a `lib/` |
| 3 | `lib/data.js` mezcla hooks de React (`useRoute`) con utilidades puras | Los servicios importan un archivo que importa React | Separar `lib/router.js` |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | Constantes de estados en un solo módulo `lib/status.js` | Pedidos y reservas ya comparten flujo |

### Dependency Map
```
App ─┬─> pages/Home (sin Firebase)
     ├─> pages/Menu ──> PublicMenuBuilder ──> services/firestore ──> firebase
     ├─> pages/Reservas ──────────────────────> services/firestore
     └─> pages/admin/Admin ─┬─> AdminOrders ─> services/firestore (orderDateOf)
                            ├─> AdminEvents ─> services/ownerData
                            ├─> AdminInventory ─> services/ownerData
                            └─> AdminMetrics ─> AdminEvents (eventIncome)  ← componente → componente
services/firestore ─> lib/data (importa React)  ← servicio → archivo con hooks
```

### Boundary Crossing Analysis
| Cruce | De → A | ¿Limpio? | Notas |
|-------|--------|---------|-------|
| UI → datos | components → services | Sí | Siempre por funciones de servicio |
| Métricas → Eventos | AdminMetrics → AdminEvents | No | Helper de negocio en un componente |
| Servicios → utilidades | firestore.js → lib/data.js | Parcial | Arrastra React |

### Verdict Details
- Dependency Direction: CONCERNS (menor)
- Module Coupling: PASS
- Cohesion: CONCERNS (`firestore.js`)
- Layer Boundaries: PASS
- Change Propagation: PASS

---

## 6. Repo Maintainer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Salud del repositorio: estructura, convenciones, documentación y herramientas.

### Files Reviewed
| Archivo | Estado | Riesgo |
|---------|--------|--------|
| `package.json` | Sin ESLint ni script `lint` | Medio |
| `README.md`, `PRODUCT.md`, `docs/ux-nielsen-plan.md` | Actualizados y útiles | Bajo |
| `src/**` | Nombres PascalCase en componentes, camelCase en servicios | Bajo |
| `IMAGENES/` | Originales de las fotos (correcto mantenerlos) | Bajo |

### Critical Issues
Ninguno.

### Recommendations
| # | Problema | Por qué | Arreglo |
|---|----------|---------|---------|
| 1 | Sin linter configurado | Errores de hooks pasan sin aviso | ESLint + `react-hooks` |
| 2 | 18 `console.error` sueltos | Sin contexto común | Pequeño `lib/log.js` con prefijo de módulo |
| 3 | `.impeccable/config.local.json` nuevo | Configuración local | Agregar `.impeccable/*.local.json` a `.gitignore` |
| 4 | Comentarios mezclan español e inglés en servicios | Lectura | Unificar en español |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | `npm run check` (lint + build) antes de cada deploy | Evita subir builds rotos |

### Convention Compliance Checklist
| Convención | Estado | Notas |
|-----------|--------|-------|
| Ubicación de archivos | OK | pages / components / services / lib / utils |
| Nombres | OK | |
| Barrel exports | N/A | Proyecto pequeño, imports directos |
| Orden de imports | OK | |
| Imports de tipos separados | N/A | JavaScript |
| Alias de rutas | No | Rutas relativas (aceptable) |
| Sin código muerto | OK | Limpiado en la revisión anterior |
| Logging estructurado | Parcial | `console.error` |
| Sin supresiones de lint | OK | No hay lint |
| Documentación | OK | README + PRODUCT.md |

### Reuse Opportunities
`StatusPill`, `FilterChips`, `RowButton` ya se comparten entre Pedidos, Reservas y Eventos. La lógica de "tarjeta en celular" que falta debería vivir en `adminShared.jsx` para servir a los tres.

### Verdict Details
- File Organization: PASS
- Naming Consistency: PASS
- Import Hygiene: PASS
- Code Reuse: PASS
- Lint Compliance: CONCERNS (no hay linter)

---

## 7. Production Readiness

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Lo que se publica en Netlify y depende de Firebase, Cloudinary, WhatsApp y Google Fonts.

### Files Reviewed
| Archivo | Rol | Riesgo |
|---------|-----|--------|
| `PublicMenuBuilder.jsx`, `Reservas.jsx` | Escritura de pedidos y reservas | Alto |
| `firestore.rules` | Seguridad | Bajo (restrictivas) |
| `netlify.toml` | Build | Bajo |
| `main.jsx` | GA4 | Medio |

### Critical Issues (Must Fix)
| # | Problema | Archivo(s) | Falla en producción | Arreglo |
|---|----------|-----------|---------------------|---------|
| 1 | Pedido/reserva depende del guardado en Firestore para abrir WhatsApp | `PublicMenuBuilder.jsx`, `Reservas.jsx` | Reglas sin publicar, cuota agotada o sin red → cero ventas | WhatsApp como salida garantizada |

### Recommendations
| # | Problema | Por qué | Arreglo |
|---|----------|---------|---------|
| 1 | Reglas se publican aparte del deploy | Ya pasó una vez | `firebase.json` + `.firebaserc` y script `deploy:rules` |
| 2 | Sin registro de errores | No se sabe cuándo falla | Colección `errors` o servicio externo |
| 3 | GA sin consentimiento | Ley 1581 (Colombia) | Aviso breve antes de cargar GA |
| 4 | Variables `VITE_` mal configuradas muestran textos técnicos | Ruby no puede actuar | Mensajes de cocina + aviso a David |
| 5 | Escucha en tiempo real de toda la historia | Lecturas de Firestore crecen cada mes (costo) | Limitar por fecha |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | Encabezados de seguridad en `netlify.toml` (`X-Content-Type-Options`, `Referrer-Policy`) | Endurecimiento básico |

### Failure Mode Analysis
| Escenario | Qué falla | Impacto | Recuperación | ¿Cubierto? |
|-----------|-----------|---------|--------------|------------|
| Reglas sin publicar | Escritura de pedidos/eventos | Sin ventas / sin panel | Publicar reglas | Parcial (mensaje claro en panel, no en público) |
| Sin red al enviar | Guardado | Cliente bloqueado | Reintentar | No |
| `VITE_OWNER_ID` vacío | Menú público | Error de menú | Configurar | Sí (mensaje) |
| Cloudinary sin configurar | Subidas | Panel con texto técnico | Configurar | Parcial |
| WhatsApp bloquea ventana | Apertura | – | Navegación directa | Sí (`openWhatsApp`) |
| Firestore lento | Menú | Formulario vacío visible | – | No |

### Environment Checklist
| Concern | Dev | Prod | ¿Brecha? |
|---------|-----|------|----------|
| Rutas de archivos | `/img/*.webp` | Igual | No |
| Red | Local | Netlify + Firebase | Sí (fallos de red) |
| Permisos | Reglas locales | Reglas publicadas aparte | Sí |
| Configuración | `.env.local` | Variables de Netlify | Sí (duplicadas a mano) |
| Build | Vite | `npm run build` | No |

### Verdict Details
- E2E Flow: CONCERNS
- Error Recovery: CONCERNS
- Data Integrity: PASS (reglas validan campos y dueño)
- Environment Parity: CONCERNS
- Observability: CONCERNS

---

## 8. DX Engineer

**Skipped** — el enfoque evalúa herramientas para desarrolladores (CLI, configuración, atajos de desarrollador). Ruby Sazón es un producto para clientes y para una emprendedora.

---

## 9. Performance Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Sitio público liviano y panel que corre todo el día en el teléfono de Ruby.

### Files Reviewed
| Archivo | Rol | Riesgo |
|---------|-----|--------|
| `App.jsx` | Rutas diferidas | Bajo |
| `services/firestore.js` (`watchOrders`, `watchBookings`) | Escuchas en tiempo real | Medio |
| `index.html` | Fuentes | Bajo |
| `AdminMetrics.jsx` | Cálculos por mes | Bajo |

### Critical Issues
Ninguno.

### Recommendations
| # | Problema | Archivo(s) | Por qué | Arreglo |
|---|----------|-----------|---------|---------|
| 1 | Escuchas sin límite | `firestore.js` | Memoria y lecturas crecen con la historia | Últimos 90 días |
| 2 | `MenuCrud` oculto se re-renderiza con cada pedido | `Admin.jsx` | Trabajo innecesario | `memo` en `MenuCrud` |
| 3 | Fuentes de Google bloquean el primer pintado | `index.html` | 2 hojas externas | Servir fuentes localmente (`@fontsource`) |
| 4 | Imágenes del menú sin tamaño reservado | `PublicGallery.jsx` | Saltos de diseño al cargar | `width`/`height` o `aspect-ratio` (ya tiene aspect en miniaturas; revisar lightbox) |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | Precargar la ruta `/menu` al pasar por "Pedir ahora" | Navegación instantánea |

### Resource Budget
| Recurso | Actual | Concern? |
|---------|--------|----------|
| Escuchas en tiempo real | 2 (pedidos, reservas) sin límite | Sí, a largo plazo |
| Listeners de ventana | `keydown` por ventana abierta, `beforeunload` con cambios | No |
| Memoria por hora | Crece con pedidos nuevos (pequeño) | No |
| Inicio (Home) | Sin Firebase; React + íconos | No |
| Bundle | Firebase en chunk aparte | No |

### Hot Path Analysis
Lo que más corre: instantáneas de Firestore (cada pedido nuevo) y el reloj de "hace X min" (cada minuto). Ambos baratos al volumen de un negocio pequeño. En el público, el filtrado de opciones del menú es lineal sobre pocas opciones.

### Verdict Details
- Memory Management: CONCERNS (a largo plazo)
- IPC Efficiency: N/A (web)
- I/O Patterns: PASS
- Startup Impact: PASS
- Long-Session Stability: PASS

---

## 10. Accessibility Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Recorridos con teclado y lector de pantalla del sitio público y del panel; contraste.

### Files Reviewed
| Archivo | Rol | Riesgo |
|---------|-----|--------|
| `ui.jsx` | Modal, Drawer, Field, Toast | Alto |
| `adminShared.jsx` | Filtros, filas, pastillas | Medio |
| `index.css` | Contraste de tokens | Medio |
| `Reservas.jsx`, `PublicMenuBuilder.jsx` | Formularios | Bajo |

### Critical Issues (Must Fix)
| # | Problema | WCAG | Archivo(s) | Impacto | Arreglo |
|---|----------|------|-----------|---------|---------|
| 1 | Ventanas sin gestión de foco | 2.4.3, 2.1.2 | `ui.jsx` | El teclado sale de la ventana | Foco inicial, encierro, retorno |
| 2 | Texto alternativo falso en el hero | 1.1.1 | `Home.jsx` | Lector anuncia un plato que no existe | Alt correcto |

### Recommendations
| # | Problema | WCAG | Arreglo |
|---|----------|------|---------|
| 1 | Placeholders con información (2.9:1) | 1.4.3 | Ayudas como texto visible bajo el campo |
| 2 | Bordes de campos 1.2:1 | 1.4.11 | Borde ≥ 3:1 |
| 3 | Texto de 9 px | 1.4.4 / legibilidad | Mínimo 11–12 px |
| 4 | `role="tab"` sin tabpanel | 4.1.2 | `aria-pressed` |
| 5 | Errores de campo sin `aria-describedby` en la mayoría | 3.3.1 | Vincular `id` del error al campo |
| 6 | Avisos de error con `role="status"` | 4.1.3 | `role="alert"` para errores |

### Nice-to-Haves
| # | Sugerencia | Razón |
|---|-----------|-------|
| 1 | Enlace "Saltar al contenido" | Encabezado con 5 enlaces antes del contenido |
| 2 | `prefers-reduced-motion` | Desplazamiento suave y transiciones |

### Keyboard Navigation Walkthrough
| Paso | Acción | Foco esperado | Anuncio esperado | ¿Cubierto? |
|------|--------|---------------|------------------|------------|
| 1 | Tab desde el inicio | Logo → enlaces → Pedir ahora | Nombres de enlace | Sí |
| 2 | Elegir opción del menú | Botón de opción | "Arroz especial, presionado" | Sí (`aria-pressed`) |
| 3 | Enviar con error | Primer campo con error | Mensaje de error | Sí (foco) / Parcial (anuncio) |
| 4 | Panel: Enter en una fila | Abre detalle | Título del pedido | Sí |
| 5 | Dentro del detalle: Tab | Controles del detalle | – | **No** (foco queda atrás) |
| 6 | Escape | Cierra | – | Sí |
| 7 | Tras cerrar | Vuelve a la fila | – | **No** |

### ARIA Checklist
| Elemento | Rol | Etiqueta | Estados | Teclado | Notas |
|---------|-----|---------|---------|---------|-------|
| Modal/Drawer | dialog | aria-label | aria-modal | Escape | Falta foco |
| Botón cerrar | button | "Cerrar" | – | Sí | Área ~24 px |
| Filtros | tab | Texto | aria-selected | Tab | Sin tabpanel |
| Pastilla de estado | button | Completa | – | Sí | Bien |
| Opción del menú | button | Texto | aria-pressed | Sí | Bien |
| Selector Abierto/Cerrado | radiogroup/radio | Sí | aria-checked | Tab | Sin flechas |

### Verdict Details
- Screen Reader Compatibility: CONCERNS
- Keyboard Navigation: CONCERNS
- Focus Management: CONCERNS
- Color Contrast: CONCERNS (campos y placeholders)
- Motion Sensitivity: CONCERNS (menor)
