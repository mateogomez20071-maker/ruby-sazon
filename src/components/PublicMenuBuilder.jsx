import { useEffect, useMemo, useRef, useState } from 'react'
import { FiCheck, FiChevronDown, FiSearch } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { filterOptions, getCategoryList, normalizeCategories } from '../utils/menu'
import { forgetCustomer, loadCustomer, money, normalizePhone, onlyDigits, onlyName, openWhatsApp, OWNER_ID, PAYMENT_METHODS, saveCustomer, waLink } from '../lib/data'
import { createOrder } from '../services/firestore'
import { Field, Spinner, Toast } from './ui'
import CategoryIcon from './CategoryIcon'

const empty = () => ({ arroces: [], ensaladas: [], proteinas: [] })
const emptyQuery = () => ({ arroces: '', ensaladas: '', proteinas: '' })
/* Con pocas opciones el buscador sobra. */
const SEARCH_FROM = 7
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

const blankCustomer = { customerName: '', clientPhone: '', address: '', paymentMethod: 'Efectivo' }

/* Precarga lo que el cliente usó la última vez en este teléfono. */
function savedCustomer() {
  const c = loadCustomer()
  if (!c) return blankCustomer
  return {
    customerName: c.name || '',
    clientPhone: c.countryCode && c.countryCode !== '57' ? '' : (c.phone || ''),
    address: c.address || '',
    paymentMethod: PAYMENT_METHODS.includes(c.paymentMethod) ? c.paymentMethod : 'Efectivo'
  }
}

export default function PublicMenuBuilder({ menu }) {
  const kitchenOpen = menu?.kitchenOpen !== false
  const categories = useMemo(
    () => normalizeCategories(menu?.categories, menu?.items, menu?.categoryMeta),
    [menu]
  )
  const categoryList = useMemo(
    () => getCategoryList(menu?.categoryMeta, menu?.categories, menu?.items),
    [menu]
  )
  const [picks, setPicks] = useState(empty)
  const [queries, setQueries] = useState(emptyQuery)
  const [note, setNote] = useState('')
  const [customer, setCustomer] = useState(savedCustomer)
  const [remembered, setRemembered] = useState(() => !!loadCustomer()?.name)
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')
  /* { code, offline }: offline = no se pudo guardar, pero se envió por WhatsApp */
  const [sent, setSent] = useState(null)
  const formRef = useRef(null)
  const [formVisible, setFormVisible] = useState(false)

  /* La barra fija del celular se esconde cuando ya se ve el formulario. */
  useEffect(() => {
    const el = formRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setFormVisible(entry.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [kitchenOpen])

  const setField = (k, clean) => (e) => {
    const value = clean ? clean(e.target.value) : e.target.value
    setCustomer((c) => ({ ...c, [k]: value }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: '' }))
  }
  const key = menu?.id || menu?.date || ''

  useEffect(() => {
    setPicks(empty()); setQueries(emptyQuery()); setNote('')
    setSent(null); setCustomer(savedCustomer()); setErrors({})
  }, [key])

  function toggle(categoryKey, option) {
    if (!kitchenOpen) return
    setPicks((prev) => {
      const current = Array.isArray(prev[categoryKey]) ? prev[categoryKey] : []
      const exists = current.some((o) => o.id === option.id)
      return {
        ...prev,
        [categoryKey]: exists
          ? current.filter((o) => o.id !== option.id)
          : [...current, option]
      }
    })
  }

  const groups = categoryList.map((c) => ({
    ...c,
    options: (Array.isArray(picks[c.key]) ? picks[c.key] : []).filter((o) => o.available !== false)
  })).filter((g) => g.options.length)
  const total = groups.reduce((n, g) => n + g.options.length, 0)
  const orderItems = groups.flatMap((g) => g.options.map((o) => ({ id: o.id, name: o.name, price: Number(o.price || 0), quantity: 1 })))
  const totalPrice = orderItems.reduce((s, i) => s + i.price * i.quantity, 0)

  const message = (code = '') => [
    'Hola Ruby, quiero armar mi menú:',
    '',
    `Fecha: ${menu?.date || ''}`,
    code ? `Código: ${code}` : '',
    `Nombre: ${customer.customerName}`,
    customer.clientPhone ? `Teléfono: ${customer.clientPhone}` : '',
    customer.address ? `Dirección: ${customer.address}` : '',
    '',
    ...groups.flatMap((g) => [
      `${g.label}:`,
      ...g.options.map((o) => `- ${o.name}`),
      ''
    ]),
    `Total: ${money(totalPrice)}`,
    `Medio de pago: ${customer.paymentMethod}`,
    note.trim() ? `Nota: ${note.trim()}` : ''
  ].filter(Boolean).join('\n')

  async function submitOrder(e) {
    e.preventDefault()
    const er = {}
    if (customer.customerName.trim().length < 2) er.customerName = 'Escribe tu nombre.'
    if (customer.clientPhone.length !== 10) er.clientPhone = 'Escribe tu número de 10 dígitos para confirmarte el pedido.'
    if (customer.address.trim().length < 5) er.address = 'Escribe la dirección completa de entrega.'
    setErrors(er)
    if (Object.keys(er).length) {
      document.getElementById({ customerName: 'pm-name', clientPhone: 'pm-phone', address: 'pm-address' }[Object.keys(er)[0]])?.focus()
      return
    }

    if (!kitchenOpen) return
    setSending(true)
    setFormError('')
    saveCustomer({ name: customer.customerName.trim(), phone: customer.clientPhone, countryCode: '57', address: customer.address.trim(), paymentMethod: customer.paymentMethod })
    setRemembered(true)
    try {
      if (!OWNER_ID) throw new Error('Sin configuración del menú')
      const order = await createOrder(OWNER_ID, {
        ...customer,
        customerName: customer.customerName.trim(),
        address: customer.address.trim(),
        clientPhone: normalizePhone(customer.clientPhone),
        items: orderItems,
        total: totalPrice,
        note: note.trim()
      })
      setSent({ code: order.code, offline: false })
      openWhatsApp(waLink(message(order.code)))
    } catch (err) {
      /* La venta no depende del panel: si no se pudo guardar, el pedido sale igual por WhatsApp. */
      console.error('No se pudo guardar el pedido:', err)
      setSent({ code: '', offline: true })
      openWhatsApp(waLink(message()))
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="mb-14" aria-label="Arma tu menú">
      <h2 className="h2 mt-3">Arma tu menú</h2>
      <p className="mt-3 text-sm text-muted">Elige tus opciones de cada categoría y envíanos tu combinación por WhatsApp.</p>

      {!kitchenOpen && (
        <div className="card mt-6 border-ruby p-6 text-center">
          <h3 className="font-serif text-2xl text-ruby">¡Lo sentimos!</h3>
          <p className="mt-2 text-sm text-muted">Hoy nuestra cocina está cerrada, abrimos mañana nuevamente.</p>
        </div>
      )}

      {/* Barra fija en el celular, justo debajo del encabezado: total y acceso al formulario. */}
      {kitchenOpen && total > 0 && !formVisible && (
        <div className="sticky top-[7.125rem] z-20 h-0 md:hidden">
          <div className="pt-2">
          <button
            type="button"
            onClick={() => document.getElementById('pm-resumen')?.scrollIntoView({ behavior: 'smooth' })}
            className="flex w-full items-center justify-between rounded-xl bg-ruby px-4 py-2.5 text-left text-white shadow-lg shadow-ruby/30"
          >
            <span>
              <span className="block text-xs text-white/80">{plural(total, 'plato elegido', 'platos elegidos')}</span>
              <span className="block font-semibold">{money(totalPrice)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold">Hacer pedido <FiChevronDown /></span>
          </button>
          </div>
        </div>
      )}
      <div className={`mt-8 grid gap-5 md:grid-cols-3 ${kitchenOpen ? '' : 'pointer-events-none opacity-60'}`}>
        {categoryList.map((c) => {
          const all = categories[c.key] || []
          const options = all.filter((o) => o.available !== false)
          const visible = filterOptions(options, queries[c.key])
          const selected = (picks[c.key] || []).map((o) => o.id)

          return (
            <article key={c.key} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blush text-ruby">
                  <CategoryIcon meta={c} size={20} />
                  {/* El ✓ solo aparece cuando ya elegiste algo de esta categoría */}
                  {selected.length > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ruby px-1 text-[11px] font-semibold text-white" aria-label={`${selected.length} elegidas`}>{selected.length}</span>
                  )}
                </span>
                <div>
                  <h3 className="font-serif text-xl text-ruby">{c.label}</h3>
                  <p className="text-xs text-muted">{plural(options.length, 'opción disponible', 'opciones disponibles')}</p>
                </div>
              </div>

              {options.length >= SEARCH_FROM && (
              <label className="mt-4 flex items-center gap-2 rounded-md border border-line bg-cream px-3">
                <FiSearch className="text-muted" />
                <input
                  type="search"
                  value={queries[c.key] || ''}
                  onChange={(e) => setQueries((q) => ({ ...q, [c.key]: e.target.value }))}
                  placeholder={c.placeholder}
                  aria-label={`Buscar en ${c.label}`}
                  className="w-full bg-transparent py-2.5 text-sm outline-none"
                />
              </label>
              )}

              <div className="mt-4 space-y-2 md:max-h-72 md:overflow-y-auto md:pr-1">
                {options.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">Todavía no hay opciones disponibles en esta categoría.</p>
                ) : visible.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">No encontramos opciones con ese nombre.</p>
                ) : visible.map((o) => {
                  const active = selected.includes(o.id)
                  return (
                    <button
                      type="button"
                      key={o.id}
                      onClick={() => toggle(c.key, o)}
                      aria-pressed={active}
                      className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left text-sm transition active:scale-[.99] ${
                        active ? 'border-ruby bg-blush' : 'border-line bg-white hover:border-ruby/40'
                      }`}
                    >
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${active ? 'border-ruby bg-ruby text-white' : 'border-ruby/40'}`}>
                        {active && <FiCheck size={11} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink">{o.name}</span>
                        {o.description && <span className="mt-0.5 block text-xs text-muted">{o.description}</span>}
                        {Number(o.price) > 0 && <span className="mt-1 block text-xs font-semibold text-ruby">{money(o.price)}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
              {queries[c.key] && <p className="mt-3 text-xs text-muted">{visible.length} de {options.length}</p>}
            </article>
          )
        })}
      </div>

      <div className="card mt-6 scroll-mt-20 p-6" id="pm-resumen">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-sage text-ruby"><FiCheck /></span>
          <div>
            <h3 className="font-serif text-2xl text-ruby">Así queda tu menú</h3>
          </div>
        </div>

        {total === 0 ? (
          <p className="mt-4 text-sm text-muted">Todavía no elegiste ninguna opción.</p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {groups.map((g) => (
              <div key={g.key} className="rounded-lg bg-cream p-4">
                <p className="eyebrow">{g.label}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {g.options.map((o) => <li key={o.id}>• {o.name}{Number(o.price) > 0 ? ` — ${money(o.price)}` : ''}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}

        {kitchenOpen ? (
        <form ref={formRef} onSubmit={submitOrder} noValidate className="mt-6 border-t border-line pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="eyebrow">Datos de entrega</p>
            {remembered && (
              <button type="button" onClick={() => { forgetCustomer(); setRemembered(false); setCustomer(blankCustomer) }} className="text-xs font-semibold text-muted underline underline-offset-2 hover:text-ruby">
                ¿No eres {customer.customerName.split(' ')[0] || 'tú'}? Borrar mis datos
              </button>
            )}
          </div>
          {remembered && <p className="mt-1 text-xs text-muted">Usamos los datos de tu último pedido en este teléfono. Puedes cambiarlos.</p>}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="pm-name" label="Nombre" req error={errors.customerName}>
              <input id="pm-name" className="input" value={customer.customerName} onChange={setField('customerName', (v) => onlyName(v, 80))} placeholder="¿Cómo te llamas?" autoComplete="name" maxLength={80} aria-invalid={!!errors.customerName} />
            </Field>
            <Field id="pm-phone" label="WhatsApp" req error={errors.clientPhone}>
              <input id="pm-phone" type="tel" inputMode="numeric" className="input" value={customer.clientPhone} onChange={setField('clientPhone', (v) => onlyDigits(v, 10))} placeholder="Ej. 3001234567" autoComplete="tel-national" maxLength={10} aria-invalid={!!errors.clientPhone} />
            </Field>
            <Field id="pm-address" label="Dirección de entrega" req error={errors.address}>
              <input id="pm-address" className="input" value={customer.address} onChange={setField('address', (v) => v.slice(0, 150))} placeholder="Calle, número, barrio o referencia" autoComplete="street-address" maxLength={150} aria-invalid={!!errors.address} />
            </Field>
            <Field id="pm-pay" label="Medio de pago">
              <select id="pm-pay" className="input" value={customer.paymentMethod} onChange={(e) => setCustomer({ ...customer, paymentMethod: e.target.value })}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-xs font-semibold">Nota opcional</span>
            <textarea rows="2" className="input" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} maxLength={300} placeholder="Ej. Sin cebolla" />
            <span className="mt-1 block text-right text-xs text-muted">{note.length}/300</span>
          </label>

          {formError && <div className="mt-4"><Toast kind="error">{formError}</Toast></div>}

          {sent && (
            <div className="mt-4 rounded-md bg-sage px-4 py-3 text-sm text-ink" role="status">
              <p className="font-semibold">
                {sent.offline ? 'Te abrimos WhatsApp con tu pedido.' : `Pedido ${sent.code} recibido. Te abrimos WhatsApp con el mensaje listo.`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {sent.offline
                  ? 'No pudimos guardarlo en nuestro sistema, pero Ruby lo recibe igual por WhatsApp. Solo envía el mensaje.'
                  : 'Envía el mensaje para que Ruby lo confirme.'}{' '}
                <a href={waLink(message(sent.code))} target="_blank" rel="noreferrer" className="font-semibold text-ruby underline underline-offset-2">¿No se abrió? Ábrelo aquí</a>
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={sending || total === 0} className="btn btn-primary w-full sm:w-auto">
              {sending ? <Spinner /> : <FaWhatsapp />}
              {sending ? 'Enviando…' : 'Pedir por WhatsApp'}
            </button>
            {total === 0 && <span className="text-xs text-muted">Elige al menos una opción para pedir.</span>}
          </div>
        </form>
        ) : (
          <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
            Hoy no estamos tomando pedidos. Puedes seguir consultando el menú y pedir mañana.
          </p>
        )}
      </div>

    </section>
  )
}
