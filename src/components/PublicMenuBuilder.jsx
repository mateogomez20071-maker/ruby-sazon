import { useEffect, useMemo, useState } from 'react'
import { FiCheck, FiSearch } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { filterOptions, getCategoryList, normalizeCategories } from '../utils/menu'
import { money, OWNER_ID, PAYMENT_METHODS, waLink } from '../lib/data'
import { createOrder } from '../services/firestore'
import { Field, Spinner, Toast } from './ui'

const empty = () => ({ arroces: [], ensaladas: [], proteinas: [] })
const emptyQuery = () => ({ arroces: '', ensaladas: '', proteinas: '' })
const blankCustomer = { customerName: '', clientPhone: '', address: '', paymentMethod: 'Efectivo' }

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
  const [customer, setCustomer] = useState(blankCustomer)
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')
  const [sentCode, setSentCode] = useState('')
  const key = menu?.id || menu?.date || ''

  useEffect(() => {
    setPicks(empty()); setQueries(emptyQuery()); setNote('')
    setSentCode(''); setCustomer(blankCustomer); setErrors({})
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
    if (!customer.customerName.trim()) er.customerName = 'Escribe tu nombre.'
    if (!customer.address.trim()) er.address = 'Escribe la dirección de entrega.'
    setErrors(er)
    if (Object.keys(er).length) return

    if (!kitchenOpen) return
    setSending(true)
    setFormError('')
    try {
      const order = await createOrder(OWNER_ID, {
        ...customer,
        customerName: customer.customerName.trim(),
        items: orderItems,
        total: totalPrice,
        note: note.trim()
      })
      setSentCode(order.code)
      window.open(waLink(message(order.code)), '_blank', 'noopener,noreferrer')
    } catch (err) {
      const denied = err?.code === 'permission-denied'
      setFormError(denied
        ? 'Firestore rechazó el pedido. Falta publicar la regla de orders en firestore.rules (ver panel → Pedidos).'
        : err?.message || 'No se pudo registrar el pedido. Inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="mb-14" aria-label="Arma tu menú">
      <p className="eyebrow">Personaliza tu pedido</p>
      <h2 className="h2 mt-3">Arma tu menú</h2>
      <p className="mt-3 text-sm text-muted">Elige tus opciones de cada categoría y envíanos tu combinación por WhatsApp.</p>

      {!kitchenOpen && (
        <div className="card mt-6 border-ruby p-6 text-center">
          <h3 className="font-serif text-2xl text-ruby">Cocina cerrada temporalmente</h3>
          <p className="mt-2 text-sm text-muted">En este momento no estamos tomando pedidos. Vuelve más tarde.</p>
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
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-blush text-ruby">
                  <FiCheck size={18} />
                </span>
                <div>
                  <h3 className="font-serif text-xl text-ruby">{c.label}</h3>
                  <p className="text-[11px] text-muted">{options.length} opciones disponibles</p>
                </div>
              </div>

              <label className="mt-4 flex items-center gap-2 rounded-md border border-line bg-cream px-3">
                <FiSearch className="text-muted" />
                <input
                  type="search"
                  value={queries[c.key]}
                  onChange={(e) => setQueries((q) => ({ ...q, [c.key]: e.target.value }))}
                  placeholder={c.placeholder}
                  aria-label={`Buscar en ${c.label}`}
                  className="w-full bg-transparent py-2.5 text-sm outline-none"
                />
              </label>

              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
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
                      className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition ${
                        active ? 'border-ruby bg-blush' : 'border-line bg-white hover:border-ruby/40'
                      }`}
                    >
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${active ? 'border-ruby bg-ruby text-white' : 'border-ruby/40'}`}>
                        {active && <FiCheck size={11} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink">{o.name}</span>
                        {o.description && <span className="mt-0.5 block text-[11px] text-muted">{o.description}</span>}
                        {Number(o.price) > 0 && <span className="mt-1 block text-[11px] font-semibold text-ruby">{money(o.price)}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-3 text-[10px] text-muted">{visible.length} de {options.length} opciones disponibles</p>
            </article>
          )
        })}
      </div>

      <div className="card mt-6 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-sage text-ruby"><FiCheck /></span>
          <div>
            <p className="eyebrow !text-[9px]">Tu selección</p>
            <h3 className="font-serif text-2xl text-ruby">Así queda tu menú</h3>
          </div>
        </div>

        {total === 0 ? (
          <p className="mt-4 text-sm text-muted">Todavía no elegiste ninguna opción.</p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {groups.map((g) => (
              <div key={g.key} className="rounded-lg bg-cream p-4">
                <p className="eyebrow !text-[9px]">{g.label}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {g.options.map((o) => <li key={o.id}>• {o.name}{Number(o.price) > 0 ? ` — ${money(o.price)}` : ''}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}

        {kitchenOpen ? (
        <form onSubmit={submitOrder} noValidate className="mt-6 border-t border-line pt-5">
          <p className="eyebrow !text-[9px]">Datos de entrega</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="pm-name" label="Nombre" req error={errors.customerName}>
              <input id="pm-name" className="input" value={customer.customerName} onChange={(e) => setCustomer({ ...customer, customerName: e.target.value })} placeholder="¿Cómo te llamas?" />
            </Field>
            <Field id="pm-phone" label="WhatsApp / teléfono">
              <input id="pm-phone" type="tel" className="input" value={customer.clientPhone} onChange={(e) => setCustomer({ ...customer, clientPhone: e.target.value })} placeholder="Para confirmar tu pedido" />
            </Field>
            <Field id="pm-address" label="Dirección de entrega" req error={errors.address}>
              <input id="pm-address" className="input" value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} placeholder="Calle, número, barrio o referencia" />
            </Field>
            <Field id="pm-pay" label="Medio de pago">
              <select id="pm-pay" className="input" value={customer.paymentMethod} onChange={(e) => setCustomer({ ...customer, paymentMethod: e.target.value })}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-xs font-semibold">Nota opcional</span>
            <textarea rows="2" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. Sin cebolla" />
          </label>

          {formError && <div className="mt-4"><Toast kind="error">{formError}</Toast></div>}

          {sentCode && (
            <div className="mt-4"><Toast>Pedido {sentCode} registrado. Se abrió WhatsApp con tu pedido.</Toast></div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={sending || total === 0} className="btn btn-primary">
              {sending ? <Spinner /> : <FaWhatsapp />}
              {sending ? 'Enviando…' : 'Pedir por WhatsApp'}
            </button>
            {total === 0 && <span className="text-xs text-muted">Elige al menos una opción para pedir.</span>}
          </div>
        </form>
        ) : (
          <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
            No estamos tomando pedidos en este momento. Puedes seguir consultando el menú.
          </p>
        )}
      </div>
    </section>
  )
}
