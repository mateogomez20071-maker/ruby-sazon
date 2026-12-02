import { useEffect, useState } from 'react'

const WA = import.meta.env.VITE_WHATSAPP_NUMBER || '573000000000'
export const OWNER_ID = import.meta.env.VITE_OWNER_ID || ''

/* wa.me espera dígitos con código de país, sin "+" ni espacios. */
export function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '').replace(/^00/, '')
  if (!digits) return ''
  // Ya viene con indicativo (ej. 573001112233)
  if (digits.startsWith('57') && digits.length >= 12) return digits
  // Número colombiano de 10 dígitos (ej. 3001112233)
  if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`
  return digits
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

export const RES_ST = { pendiente: 'Pendiente', aceptada: 'Aceptada', cancelada: 'Cancelada' }
export const PED_ST = { nuevo: 'Nuevo', entregado: 'Entregado', cancelado: 'Cancelado' }
export const PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'Pago al recibir']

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
