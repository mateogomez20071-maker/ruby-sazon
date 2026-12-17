import { useEffect, useState } from 'react'

const WA = import.meta.env.VITE_WHATSAPP_NUMBER || '573000000000'
export const OWNER_ID = import.meta.env.VITE_OWNER_ID || ''

/* Indicativos permitidos en el formulario de reservas. */
export const COUNTRY_CODES = [
  { code: '57', label: 'Colombia (+57)', digits: 10 },
  { code: '593', label: 'Ecuador (+593)', digits: 9 },
  { code: '58', label: 'Venezuela (+58)', digits: 10 },
  { code: '507', label: 'Panamá (+507)', digits: 8 }
]

/*
 * wa.me espera dígitos con indicativo, sin "+" ni espacios.
 * Si se pasa `countryCode`, se quita cualquier indicativo conocido
 * y se antepone el elegido. Si no, se respeta un número internacional
 * ya guardado (uso del panel de administración).
 */
export function normalizePhone(value, countryCode) {
  let digits = String(value || '').replace(/\D/g, '').replace(/^00/, '')
  if (!digits) return ''
  const known = COUNTRY_CODES.find((c) => digits.startsWith(c.code))

  if (!countryCode) {
    if (known) return digits
    if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`
    return digits
  }

  if (known) digits = digits.slice(known.code.length)
  return `${countryCode}${digits}`
}

export const waLink = (t = '') => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`
export const waLinkTo = (phone, t = '') =>
  `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(t)}`
export const money = (n) => '$ ' + Number(n || 0).toLocaleString('es-CO')
export const fmtDate = (d) => {
  if (!d) return ''
  const date = String(d).length === 10 ? new Date(d + 'T00:00') : new Date(d)
  return date.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })
}

/* Fecha local (Colombia) en formato YYYY-MM-DD. toISOString usa UTC y
 * después de las 7 p. m. devolvería el día siguiente. */
export function todayLocal(offsetDays = 0, base = new Date()) {
  const d = new Date(base)
  d.setDate(d.getDate() + offsetDays)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/* Convierte un Timestamp de Firestore, Date o número a Date. */
export function toDate(value) {
  if (!value) return null
  if (typeof value.toDate === 'function') return value.toDate()
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/* "Hoy", "Ayer", "Mañana" o la fecha corta. */
export function relativeDay(ymd) {
  if (!ymd) return ''
  if (ymd === todayLocal()) return 'Hoy'
  if (ymd === todayLocal(-1)) return 'Ayer'
  if (ymd === todayLocal(1)) return 'Mañana'
  return fmtDate(ymd)
}

/* "hace 3 min", "hace 2 h", "hace 4 días". */
export function timeAgo(value) {
  const d = toDate(value)
  if (!d) return 'hace un momento'
  const min = Math.floor((Date.now() - d.getTime()) / 60000)
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  const days = Math.floor(h / 24)
  return `hace ${days} ${days === 1 ? 'día' : 'días'}`
}

export const RES_ST = { pendiente: 'Pendiente', aceptada: 'Aceptada', cancelada: 'Cancelada' }
/* Flujo de la reserva al hacer clic en el estado. */
export const RES_NEXT = { pendiente: 'aceptada', aceptada: 'cancelada', cancelada: 'pendiente' }
export const RES_HINTS = { pendiente: 'Clic para aceptar', aceptada: 'Clic para cancelar', cancelada: 'Clic para reabrir' }
/* Estados antiguos guardados con otros nombres. */
export const normBookingStatus = (s) =>
  s === 'pending' ? 'pendiente' : s === 'confirmada' || s === 'completada' ? 'aceptada' : s || 'pendiente'

export const PED_ST = { nuevo: 'Nuevo', preparando: 'Preparando', entregado: 'Entregado', cancelado: 'Cancelado' }
/* Flujo del pedido al hacer clic en el estado. */
export const PED_NEXT = { nuevo: 'preparando', preparando: 'entregado', entregado: 'nuevo', cancelado: 'nuevo' }
export const PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'Pago al recibir']

/* Imágenes de Cloudinary optimizadas (formato y calidad automáticos). */
export function cdnImage(url, width = 800) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url
  if (/\/image\/upload\/[^/]*(f_auto|q_auto)/.test(url)) return url
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`)
}

// Router mínimo basado en hash (compatible con Netlify sin _redirects)
export const go = (p) => { location.hash = p }
export function useRoute() {
  const get = () => location.hash.slice(1) || '/'
  const [r, setR] = useState(get)
  useEffect(() => {
    const h = () => { setR(get()); window.scrollTo(0, 0) }
    addEventListener('hashchange', h)
    return () => removeEventListener('hashchange', h)
  }, [])
  return r
}


/* ---------- Restricciones de campos ----------
 * Se aplican en cada onChange: lo que no corresponde ni siquiera
 * alcanza a escribirse (letras en un teléfono, números en un nombre…).
 */

/* Solo dígitos, con un máximo de caracteres. */
export const onlyDigits = (value, max = 15) => String(value ?? '').replace(/\D/g, '').slice(0, max)

/* Nombres de personas: letras (con tildes y ñ), espacios, punto, apóstrofo y guion. */
export const onlyName = (value, max = 80) =>
  String(value ?? '').replace(/[^\p{L}\s'.-]/gu, '').replace(/\s{2,}/g, ' ').slice(0, max)

/* Número decimal positivo (acepta coma o punto), ej. horas: "2,5" → "2.5". */
export const onlyDecimal = (value, maxLength = 5) =>
  String(value ?? '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '')
    .replace(/(\..*)\./g, '$1')
    .replace(/^(\d*\.\d).*$/, '$1')
    .slice(0, maxLength)

/* Pesos con puntos de miles mientras se escribe: "2000000" → "2.000.000". */
export const formatThousands = (digits) =>
  String(digits ?? '').replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/*
 * Abre WhatsApp. En celulares window.open después de guardar en
 * Firebase suele bloquearse; en ese caso se navega directamente.
 */
export function openWhatsApp(url) {
  /* Sin 'noopener' en las opciones: con él window.open siempre devuelve null
     y se abriría WhatsApp dos veces. Se corta el vínculo a mano. */
  const win = window.open(url, '_blank')
  if (win) win.opener = null
  else window.location.href = url
}


/*
 * Datos del cliente recordados en su propio teléfono (no se envían a
 * ningún lado). Así no los escribe en cada pedido o reserva.
 * localStorage puede fallar (modo privado), por eso el try/catch.
 */
const CUSTOMER_KEY = 'rs-cliente'
export function loadCustomer() {
  try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || 'null') || null } catch { return null }
}
export function saveCustomer(data) {
  try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ ...(loadCustomer() || {}), ...data })) } catch { /* sin almacenamiento */ }
}
export function forgetCustomer() {
  try { localStorage.removeItem(CUSTOMER_KEY) } catch { /* sin almacenamiento */ }
}
