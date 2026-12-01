import { useState } from 'react'
import { FiCheck, FiArrowRight } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { Field, Modal, Spinner, Toast } from './ui'
import { money, PAYMENT_METHODS, waLink } from '../lib/data'
import { createOrder } from '../services/firestore'

const initial = {
  customerName: '', address: '', clientPhone: '', deliveryTime: '',
  paymentMethod: 'Efectivo', note: ''
}

export default function PedidoModal({ dish, ownerId, onClose, onDone }) {
  const [form, setForm] = useState(initial)
  const [quantity, setQuantity] = useState(1)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(null)
  const [formError, setFormError] = useState('')

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: '' }))
  }

  const items = [{ id: dish.id, name: dish.name, price: Number(dish.price || 0), quantity }]
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0)

  const message = (f, order) => [
    'Hola Ruby, quiero hacer un pedido:',
    '',
    `Código: ${order?.code || sent?.code || ''}`,
    `Nombre: ${f.customerName}`,
    `Dirección: ${f.address}`,
    f.clientPhone ? `Teléfono: ${f.clientPhone}` : '',
    '',
    'Pedido:',
    ...items.map((i) => `• ${i.quantity} x ${i.name} — ${money(i.price * i.quantity)}`),
    `Total: ${money(total)}`,
    `Hora de entrega: ${f.deliveryTime || 'A coordinar'}`,
    `Medio de pago: ${f.paymentMethod}`,
    f.note ? `Nota: ${f.note}` : ''
  ].filter(Boolean).join('\n')

  async function submit(e) {
    e.preventDefault()
    const er = {}
    if (!form.customerName.trim()) er.customerName = 'Escribe tu nombre.'
    if (!form.address.trim()) er.address = 'Escribe la dirección de entrega.'
    if (!form.deliveryTime) er.deliveryTime = 'Indica la hora de entrega.'
    setErrors(er)
    if (Object.keys(er).length) return

    setLoading(true)
    setFormError('')
    try {
      const order = await createOrder(ownerId, { ...form, items, total })
      setSent(order)
      window.open(waLink(message(form, order)), '_blank', 'noopener,noreferrer')
      onDone?.(order)
    } catch (error) {
      console.error(error)
      setFormError(error?.message || 'No se pudo enviar el pedido. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title={sent ? 'Pedido enviado' : 'Confirma tu pedido'} onClose={onClose}>
      {sent ? (
        <div className="py-4 text-center" role="status">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-sage text-ruby"><FiCheck size={24} /></div>
          <h3 className="mt-4 font-serif text-2xl text-ruby">¡Listo, {sent.customerName.split(' ')[0]}!</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
            Tu pedido <strong>{sent.code}</strong> quedó registrado. Abrimos WhatsApp con el mensaje listo; Ruby lo revisará y confirmará contigo.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={waLink(message(form))} target="_blank" rel="noreferrer" className="btn btn-primary">
              <FaWhatsapp /> Reenviar por WhatsApp
            </a>
            <button type="button" onClick={onClose} className="btn btn-outline">Cerrar</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="rounded-lg border border-line bg-cream p-4">
            <p className="eyebrow !text-[9px]">Tu selección</p>
            <div className="mt-2 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-serif text-xl text-ruby">{dish.name}</h3>
                <p className="mt-1 text-xs text-muted">{money(dish.price)} cada uno</p>
              </div>
              <label className="text-xs font-semibold">
                Cantidad
                <select className="input mt-1 !w-20" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
            <p className="mt-3 flex justify-between border-t border-line pt-3 text-sm font-semibold text-ruby">
              <span>Total</span><span>{money(total)}</span>
            </p>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field id="pname" label="Nombre" req error={errors.customerName}>
              <input id="pname" className="input" value={form.customerName} onChange={set('customerName')} placeholder="¿Cómo te llamas?" autoFocus />
            </Field>
            <Field id="pphone" label="WhatsApp / teléfono">
              <input id="pphone" type="tel" className="input" value={form.clientPhone} onChange={set('clientPhone')} placeholder="Para confirmar tu pedido" />
            </Field>
            <Field id="paddress" label="Dirección de entrega" req error={errors.address}>
              <input id="paddress" className="input sm:col-span-2" value={form.address} onChange={set('address')} placeholder="Calle, número, barrio o referencia" />
            </Field>
            <Field id="ptime" label="Hora de entrega" req error={errors.deliveryTime}>
              <input id="ptime" type="time" className="input" value={form.deliveryTime} onChange={set('deliveryTime')} />
            </Field>
            <Field id="ppay" label="Medio de pago" req>
              <select id="ppay" className="input" value={form.paymentMethod} onChange={set('paymentMethod')}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
          </div>

          <div className="mt-4">
            <Field id="pnote" label="Nota (opcional)">
              <textarea id="pnote" rows="2" className="input" value={form.note} onChange={set('note')} placeholder="Ej. Sin cebolla,llevar a la puerta 2…" />
            </Field>
          </div>

          {formError && <div className="mt-4"><Toast kind="error">{formError}</Toast></div>}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button type="submit" disabled={loading} className="btn btn-primary flex-1">
              {loading ? <><Spinner /> Enviando…</> : <>Enviar pedido por WhatsApp <FiArrowRight /></>}
            </button>
            <button type="button" onClick={onClose} className="btn btn-outline">Cancelar</button>
          </div>
        </form>
      )}
    </Modal>
  )
}
