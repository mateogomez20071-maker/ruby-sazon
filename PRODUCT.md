# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Public customers (primary):** people in a single Colombian city (the city is not recorded yet) who want a homemade criollo lunch or a caterer for a celebration. Most of them arrive on their phone, often from a WhatsApp link. They have one of three jobs: look at today's menu and order, ask for a quote on cooking or furniture for an event, or contact Ruby.
- **Operators (secondary):** Ruby, the owner and chef, and her helpers. They use the private panel (`#/admin`) to run the business day to day: confirm and move orders through their statuses, accept or cancel bookings, plan events with their kitchen and furniture, keep the inventory current, and check the month's income.
- A few event clients may book from Ecuador, Venezuela or Panama, so the booking form has country codes for those countries. The main market is still local.

## Product Purpose

Ruby Sazón is the online home of a ghost kitchen (cocina oculta), and it has three lines of business:

1. **Cocina oculta:** a daily menu of arroces, proteínas and ensaladas. The customer builds a plate ("Arma tu menú") and sends the order by WhatsApp.
2. **Cocina para eventos:** gourmet criollo catering for celebrations and corporate events.
3. **Alquiler de mobiliario:** rental of tables, chairs and décor, alone or bundled with the catering ("Evento completo").

On the public side, success means a visitor goes from interest to a WhatsApp conversation (an order or a booking) with as little friction as possible. On the admin side, success means Ruby's team can run orders, bookings, events, inventory and metrics from one place, without errors such as double-booking furniture.

## Positioning

- **One provider for everything:** the daily menu, event catering and furniture rental come from the same kitchen and the same person. A single contact covers the whole event.
- **Criollo made gourmet:** traditional home recipes, presented at a gourmet level. The brand line is "El sabor de casa, hecho extraordinario."
- **WhatsApp with no friction:** customers order and book straight into a WhatsApp chat. There is no app to install and no account to create. Every order and booking is also saved to the panel, so nothing gets lost.
- Ruby's personal story ("Soy Ruby. El sazón es mi historia.") is part of the brand voice. The three points above are what sets the business apart.

## Operating Context

- Customers mostly use phones. On mobile, the public navigation sits at the top as tabs, because the bottom of the screen gets covered by browser and Netlify notices. A bottom bar is a known failure, so do not use one.
- Every customer flow ends in WhatsApp (`VITE_WHATSAPP_NUMBER`). The order of fields in the booking message is fixed (see README).
- Operators handle real-time orders and bookings while they cook and run events. Status changes take one click (Nuevo → Preparando → Entregado; Pendiente → Aceptada → Cancelada), and clicking a row opens its full detail.
- Prices are in Colombian pesos, with a dot as the thousands separator. Dates follow local time.

## Capabilities and Constraints

- **Stack (existing):** React 19, Vite 7, Tailwind CSS v4, React Icons, Firebase Auth and Firestore, Cloudinary (menu PDF and images), optional GA4, and Netlify hosting. Routing uses hash routes: `#/`, `#/menu`, `#/reservas`, `#/admin`.
- **Public:** Home; Menú del día (search, choose several options per category, a "Así queda tu menú" summary, send by WhatsApp, menu gallery); Reservas (a validated form with a country code, saved as `pendiente` and sent by WhatsApp). Contact is a WhatsApp link, not a separate module. Admin access lives in the footer, kept out of the way.
- **Admin:** Dashboard, Menu CRUD (categories, options, availability, images), Orders, Bookings, Events (kitchen and furniture services, income, furniture capped by the units still available on that date), Inventory (a spreadsheet-style sheet with insumos, herramientas and mobiliario), and Metrics (by month, with weekly detail, top dishes and bookings by status).
- **Forms:** fields are cleaned while the user types (digits only, letters only, decimals, thousands separators). Field length limits match `firestore.rules`.
- **Resilience:** without Firebase or Cloudinary configured, the UI still loads and shows controlled messages instead of a blank screen.
- **Terminology:** use everyday Spanish ("Carta", "Platos", "Guardar menú", "Enviar pedido por WhatsApp") and avoid technical terms (PDF, public_id, Cloudinary) in the interface.
- **Undecided:** which city Ruby Sazón serves; whether helpers need separate accounts or roles (today the panel is tied to the owner's UID).

## Brand Commitments

- **Name:** Ruby Sazón. Tagline: "Cocina con alma".
- **Voice:** warm, close and in the first person from Ruby, using tú ("Tú pones la ocasión. Yo pongo el sazón.", "Con cariño, Ruby"). The tone is home-like with gourmet aspirations.
- **Original source:** the original Figma mockups for Ruby Sazón (not exported to the repo).

## Evidence on Hand

- Real images: `public/img/logo-eventos.webp` (the Ruby Sazón Eventos logo with a transparent background, used in the Home hero; generated from `public/img/hero.webp`, which is the same logo on black) and `public/img/ruby.webp` (Ruby cooking). The originals are in `IMAGENES/`. No dish photo is on hand yet.
- Real copy: Home, services and Ruby's story in `src/pages/Home.jsx`.
- UX requirements: `docs/ux-nielsen-plan.md`, based on the client's `ux_prpyectoRuby.docx` and Nielsen's heuristics.
- Not on hand (do not invent): testimonials, reviews, customer counts, published prices, press, address or opening hours.

## Product Principles

1. **Every path ends in a conversation.** Each public flow leads to a clear WhatsApp message that is ready to send.
2. **The primary action wins.** When two blocks compete, the one where the user has to type or act gets more visual weight (Nielsen 6/8, an explicit request from the client).
3. **Run the business without errors.** The panel prevents mistakes (validation, confirmation before deleting, furniture availability) and always shows the current state.
4. **Ruby in front, technology out of sight.** The interface speaks like Ruby and like the kitchen, never like the system.
5. **Mobile first, for real.** Big touch targets, the primary action on top, and nothing important at the bottom edge of the screen.

## Accessibility & Inclusion

- Touch targets of at least 44px. Two-column grids collapse to one column on mobile, with the primary action first. On mobile, admin lists and tables become cards (see `docs/ux-nielsen-plan.md`).
- Errors appear next to the field that caused them, in plain language, with a suggested fix. No native `alert()` or `confirm()`.
- No formal standard (WCAG level) has been confirmed yet.
