# Plan UX — Cocina oculta Ruby (Nielsen + Responsive + Docx)

## Fuente
- Requisitos UX del documento `ux_prpyectoRuby.docx`.
- Heurísticas de usabilidad de Nielsen (10 reglas).
- Contexto del proyecto: React + Vite + Firebase + Cloudinary + Netlify + WhatsApp.
- Mockups Figma: enlace compartido, pero las pantallas no pudieron leerse programáticamente (canvas). Este plan debe ajustarse cuando se exporten los PNG a `docs/figma/`.

## Requisitos del docx (normalizados)

1. **Página principal / Inicio**: landing clara, CTA a menú y reserva.
2. **Módulo Menú del día**: tener en cuenta documentación UX; flujo claro para ver menú y pedir.
3. **Módulo Reserva**: enviar mensaje con info de reserva a WhatsApp como pedidos; guardar en panel admin con estados **Aceptada** (se realizará), **Pendiente** (solo cotizaba / no seguro), **Cancelada** (decidieron no hacerla) y acción **Eliminar**. Estados editables por admin.
4. **Módulo Contacto**: eliminar módulo dedicado; dejar solo palabra "Contacto" interactiva que redirija al WhatsApp corporativo.
5. **Ingreso admin**: aplicar Nielsen; login como acceso principal pero sin robar protagonismo al contenido público; ubicar con jerarquía clara.
6. **Panel admin**: módulos Inicio (dashboard), Menú del día (CRUD, activar/desactivar platos), Pedidos, Reservas, Métricas (posible Google Analytics; ver movimientos/rentabilidad).

## Heurísticas de Nielsen — mapa de correcciones

| Heurística | Problema actual | Corrección |
|---|---|---|
| 1. Visibilidad del estado | `alert()/confirm()` nativos; sin feedback de progreso real. | Toasts/modales propios, estados de carga por acción, mensajes de éxito/error persistentes, badges de estado. |
| 2. Coincidencia con el mundo real | Términos técnicos (PDF, Cloudinary, public_id). | Lenguaje cotidiano: "Carta/flyer", "Platos", "Guardar menú", "Enviar pedido por WhatsApp". |
| 3. Control y libertad | Cambiar fecha limpia selección sin aviso; eliminaciones abruptas. | Confirmaciones claras, opción cancelar, no perder datos sin advertencia. |
| 4. Consistencia y estándares | Modales duplicados, botones/inputs inconsistentes. | Sistema de componentes UI compartidos; mismas etiquetas para mismas acciones. |
| 5. Prevención de errores | Formularios permiten enviar datos incompletos; fechas pasadas; selección vacía. | Validación inline, botón deshabilitado con motivo, confirmación antes de acciones destructivas. |
| 6. Reconocimiento antes que recuerdo | Dos recuadros del mismo tamaño compiten; usuario no sabe dónde actuar. | Jerarquía visual: área principal de entrada más grande/destacada, secundaria de apoyo más pequeña. |
| 7. Flexibilidad y eficiencia | Clienta frecuente repite datos; admin hace muchos clics. | Valores por defecto, "Ver el de hoy", resumen visible, atajos claros. |
| 8. Estética y diseño minimalista | Tarjetas con mucho peso visual igual. | Reducir ruido, priorizar acción primaria, espaciado y tipografía jerárquica. |
| 9. Ayuda ante errores | Mensajes genéricos o `alert`. | Errores específicos junto al campo, lenguaje claro, sugerencia de corrección. |
| 10. Ayuda y documentación | No hay guía rápida. | Microcopys, placeholders útiles, textos de ayuda cortos, estado vacío con siguiente paso. |

## Corrección explícita solicitada (Heurística 6/8)

> "Cuando en un modulo aparecen dos recuadros del mismo tamaño hacen que se pierda visibilidad el recuadro donde se debe infresar la informacion".

### Aplicar en:
- **AdminMenuExtras / upload-grid**: la carga de PDF e imagen no deben competir con el mismo peso. Dar prioridad a la acción principal (subir flyer/carta del día) con tarjeta más grande; imagen como acción secundaria.
- **Formularios con panel lateral**: mantener layout asimétrico (contenido principal > apoyo). Ya existe en booking (`1.55fr/0.75fr`) — conservar.
- **Admin dashboard**: tarjetas de métricas iguales OK; tarjetas de acción/formulario no deben ser iguales cuando una es entrada primaria.
- **Responsive**: en móvil apilar con la acción primaria primero.

## IA / Navegación objetivo

### Pública
- `Inicio` — hero + CTA menú/reserva + contacto WhatsApp.
- `Menú del día` — ver menú, armar pedido, enviar por WhatsApp.
- `Reservar` — formulario + envío WhatsApp + guardado.
- `Contacto` — no ruta separada; enlace/botón a WhatsApp corporativo en header/footer.
- `Panel` — acceso admin discreto pero visible.

### Admin
- `/admin` — Inicio/Dashboard (resumen pedidos, reservas, menú de hoy, métricas básicas).
- `/admin/menu` — CRUD menú del día, activar/desactivar platos.
- `/admin/pedidos` — verificación de pedidos (pendiente/confirmado/entregado/cancelado).
- `/admin/reservas` — Aceptada / Pendiente / Cancelada / Eliminar.
- `/admin/metricas` — placeholder preparado para Google Analytics / métricas internas.

## Responsive

- Mobile-first para formularios y cards de pedido.
- Breakpoints: <=640, <=768, <=1024, >1024.
- Inputs y botones táctiles mínimo 44px.
- Grids de dos columnas pasan a una columna; la acción primaria va arriba.
- Sidebar admin se convierte en drawer/menú superior.
- Tablas/listas de pedidos y reservas como tarjetas en móvil.

## Estados de reserva (docx)

- **Pendiente**: cliente solo cotizaba / no está seguro.
- **Aceptada**: se realizará.
- **Cancelada**: decidieron no hacerla.
- **Eliminar**: acción destructiva con confirmación.

## Siguientes cambios de código

1. Actualizar navegación pública: quitar contacto como módulo, agregar enlace WhatsApp.
2. Reestructurar login: mantener acceso claro, frase secundaria, jerarquía visual correcta.
3. Ajustar reservas: nuevos estados + WhatsApp + guardado.
4. Agregar rutas/módulos admin: pedidos y métricas (aunque sea base funcional).
5. Corregir grids iguales en áreas de entrada.
6. Reemplazar `alert/confirm` por feedback UI consistente.
