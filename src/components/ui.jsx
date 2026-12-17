import { useEffect, useRef, useState } from 'react'
import { FiArrowUpRight, FiBookOpen, FiCalendar, FiHome, FiX, FiImage, FiLock } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { waLink } from '../lib/data'

export const Arrow = () => <FiArrowUpRight aria-hidden className="shrink-0" />

export function Photo({ src, alt, className = '', priority = false, width, height }) {
  const [ok, setOk] = useState(true)
  return ok
    ? <img src={src} alt={alt} width={width} height={height} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" onError={() => setOk(false)} className={'object-cover ' + className} />
    : <div role="img" aria-label={alt} className={'grid place-items-center bg-blush text-ruby/40 ' + className}><FiImage size={36} /></div>
}

const NAV = [['Inicio', '/', FiHome], ['Menú del día', '/menu', FiBookOpen], ['Reservas', '/reservas', FiCalendar]]
const CONTACT_URL = () => waLink('Hola Ruby, quiero más información.')

/*
 * Encabezado. En computador muestra el menú completo en una fila.
 * En el celular: logo + «Pedir ahora» y, debajo, las secciones como
 * pestañas. Va arriba (y no en una barra inferior) para que avisos
 * del navegador o de Netlify en la parte de abajo no tapen nada.
 */
export function Header({ route }) {
  const link = (p) => `py-1 text-sm border-b-2 transition ${route === p ? 'border-ruby font-semibold text-ruby' : 'border-transparent hover:text-ruby'}`
  const tab = 'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition'
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 md:h-16">
        <a href="#/" className="leading-none">
          <span className="block font-serif text-xl text-ruby md:text-2xl">Ruby Sazón</span>
          <span className="text-[11px] uppercase tracking-[.2em] text-muted">Cocina con alma</span>
        </a>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Principal">
          {NAV.map(([t, p]) => <a key={p} href={'#' + p} className={link(p)} aria-current={route === p ? 'page' : undefined}>{t}</a>)}
          <a href={CONTACT_URL()} target="_blank" rel="noreferrer" className={link('x')}>Contacto</a>
          <a href="#/menu" className="btn btn-primary !py-2 !text-[13px]">Pedir ahora</a>
        </nav>
        {route !== '/menu' && (
          <a href="#/menu" className="btn btn-primary !px-4 !py-2 !text-[13px] md:hidden">Pedir ahora</a>
        )}
      </div>

      {/* Pestañas del celular */}
      <nav aria-label="Secciones" className="flex gap-1 px-3 pb-2 md:hidden">
        {NAV.map(([t, p, Icon]) => {
          const active = route === p
          return (
            <a key={p} href={'#' + p} aria-current={active ? 'page' : undefined} className={`${tab} ${active ? 'bg-blush text-ruby' : 'text-muted'}`}>
              <Icon size={18} />
              {t === 'Menú del día' ? 'Menú' : t}
            </a>
          )
        })}
        <a href={CONTACT_URL()} target="_blank" rel="noreferrer" className={`${tab} text-muted`}>
          <FaWhatsapp size={18} className="text-[#25D366]" />
          WhatsApp
        </a>
      </nav>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="bg-ruby text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-2">
        <div>
          <p className="font-serif text-3xl">Ruby Sazón</p>
          <p className="mt-1 text-xs text-white/80">Raíces criollas. Momentos para compartir.</p>
        </div>
        <div className="flex flex-col gap-2 text-sm md:items-end">
          <p className="text-[11px] font-semibold uppercase tracking-[.18em]">Hecho con cariño</p>
          <a href="#/menu" className="text-white/85 hover:text-white">Ver el menú del día</a>
          <a href="#/reservas" className="text-white/85 hover:text-white">Planea tu evento</a>
          <a href={waLink('Hola Ruby, quiero conversar.')} target="_blank" rel="noreferrer" className="text-white/85 hover:text-white">Conversemos</a>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/20 px-5 py-5 text-[11px] text-white/80">
        <p>© 2026 Ruby Sazón. Cocina criolla &amp; eventos.</p>
        <a href="#/admin" className="inline-flex items-center gap-1.5 text-white/70 hover:text-white"><FiLock size={11} /> Acceso administrador</a>
      </div>
    </footer>
  )
}

export function Field({ id, label, req, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold">{label}{req && ' *'}</label>
      {children}
      {error && <p id={id + '-e'} role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}

export function Badge({ tone, children }) {
  const t = { pendiente: 'bg-st-new-bg text-st-new', nuevo: 'bg-st-new-bg text-st-new', preparando: 'bg-st-progress-bg text-st-progress', aceptada: 'bg-st-done-bg text-st-done', entregado: 'bg-st-done-bg text-st-done', cancelada: 'bg-st-cancel-bg text-st-cancel', cancelado: 'bg-st-cancel-bg text-st-cancel' }
  return <span className={`inline-block rounded-full px-3 py-1 text-[11px] font-semibold ${t[tone] || 'bg-blush'}`}>{children}</span>
}

/* Cierra con Escape. Si hay varias ventanas abiertas, solo la de arriba. */
const escapeStack = []
export function useEscape(onClose) {
  const ref = useRef(onClose)
  useEffect(() => { ref.current = onClose })
  useEffect(() => {
    const entry = ref
    escapeStack.push(entry)
    const h = (e) => {
      if (e.key === 'Escape' && escapeStack[escapeStack.length - 1] === entry) entry.current?.()
    }
    document.addEventListener('keydown', h)
    return () => {
      document.removeEventListener('keydown', h)
      escapeStack.splice(escapeStack.indexOf(entry), 1)
    }
  }, [])
}

/*
 * Foco dentro de una ventana: al abrir entra a la ventana (o al control
 * con autoFocus), Tab y Shift+Tab no salen de ella, y al cerrar vuelve
 * al elemento que la abrió.
 */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
export function useFocusTrap(ref) {
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const opener = document.activeElement
    if (!box.contains(document.activeElement)) box.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key !== 'Tab') return
      const items = [...box.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) { e.preventDefault(); return }
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    box.addEventListener('keydown', onKey)
    return () => {
      box.removeEventListener('keydown', onKey)
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true })
    }
  }, [ref])
}

export function Modal({ title, children, onClose }) {
  const ref = useRef(null)
  useFocusTrap(ref)
  useEscape(onClose)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} tabIndex={-1} className="card max-h-[90vh] w-full max-w-lg overflow-auto p-6 outline-none md:p-7" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-serif text-2xl text-ruby">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-blush hover:text-ruby"><FiX /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* Panel lateral (se usa para el detalle de un pedido). */
export function Drawer({ title, subtitle, children, footer, onClose, center = false }) {
  useEscape(onClose)
  const ref = useRef(null)
  useFocusTrap(ref)
  return (
    <div
      className={`fixed inset-0 z-50 flex bg-black/40 ${center ? 'items-center justify-center p-4' : 'justify-end'}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <aside
        ref={ref}
        tabIndex={-1}
        className={`flex w-full flex-col bg-white shadow-2xl outline-none ${center ? 'max-h-[90vh] max-w-2xl rounded-xl' : 'h-full max-w-md'}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl text-ruby">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-blush hover:text-ruby"><FiX size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
      </aside>
    </div>
  )
}

/*
 * Confirmación con el Modal propio en lugar de window.confirm.
 *   const [confirm, confirmUI] = useConfirm()
 *   if (!(await confirm('¿Eliminar?'))) return
 *   ...y renderizar {confirmUI}
 */
export function useConfirm() {
  const [state, setState] = useState(null)
  const confirm = (message, { title = 'Confirmar', okLabel = 'Eliminar' } = {}) =>
    new Promise((resolve) => setState({ message, title, okLabel, resolve }))
  const close = (value) => { state?.resolve(value); setState(null) }
  const ui = state && (
    <Modal title={state.title} onClose={() => close(false)}>
      <p className="text-sm text-muted">{state.message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-outline" onClick={() => close(false)}>Cancelar</button>
        <button type="button" className="btn btn-danger" onClick={() => close(true)} autoFocus>{state.okLabel}</button>
      </div>
    </Modal>
  )
  return [confirm, ui]
}

export function Toast({ kind = 'ok', children }) {
  const tones = { ok: 'bg-st-done-bg text-st-done', error: 'bg-st-cancel-bg text-st-cancel' }
  return <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-md px-4 py-3 text-sm font-semibold ${tones[kind] || tones.ok}`}>{children}</div>
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
}
