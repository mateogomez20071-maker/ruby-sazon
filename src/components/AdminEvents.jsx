import { useMemo, useState } from 'react'
import { FiCheck, FiCoffee, FiLayout, FiMinus, FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi'
import { Drawer, useConfirm } from './ui'
import { FilterChips, HeadRow, MobileCard, RowButton, SectionLabel } from './adminShared'
import { fmtDate, formatThousands, money, onlyDecimal, onlyDigits, onlyName, relativeDay, todayLocal } from '../lib/data'
import { EVENTS, createOwned, deleteOwned, saveErrorMessage, updateOwned } from '../services/ownerData'

const KITCHEN_FIELDS = [
  ['arroz', 'Arroz'],
  ['proteina', 'Proteína'],
  ['ensalada', 'Ensalada'],
  ['postre', 'Postre']
]

const SERVICES = [
  ['mobiliario', 'Mobiliario', FiLayout, 'Mesas, sillas y demás elementos del inventario.'],
  ['cocina', 'Cocina', FiCoffee, 'Arroz, proteína, ensalada y postre.']
]

const FILTERS = [
  ['proximos', 'Próximos'],
  ['pasados', 'Pasados'],
  ['todos', 'Todos']
]

/* Duración: solo horas (número). Se guarda el número y el texto para mostrar. */
const MAX_HOURS = 48
export const hoursText = (h) => {
  const n = Number(h)
  if (!n) return ''
  return `${String(n).replace('.', ',')} ${n === 1 ? 'hora' : 'horas'}`
}
/* Eventos guardados antes con texto libre ("5 horas") → 5. */
const hoursFrom = (e) => {
  if (e.durationHours) return String(e.durationHours)
  const n = parseFloat(String(e.duration || '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? String(n) : ''
}

function matches(filter, e) {
  const hoy = todayLocal()
  if (filter === 'proximos') return e.date >= hoy
  if (filter === 'pasados') return e.date < hoy
  return true
}

const emptyEvent = (responsible) => ({
  title: '',
  date: todayLocal(),
  duration: '',
  responsible: responsible || '',
  services: { mobiliario: false, cocina: false },
  kitchen: { arroz: '', proteina: '', ensalada: '', postre: '', nota: '' },
  furniture: [],
  description: '',
  income: ''
})

/*
 * Unidades disponibles de cada mueble para una fecha: lo que hay en
 * inventario menos lo asignado a otros eventos del mismo día.
 */
function availabilityFor(date, inventory, events, currentId) {
  const used = {}
  for (const e of events) {
    if (e.id === currentId || e.date !== date || !e.services?.mobiliario) continue
    for (const f of e.furniture || []) used[f.itemId] = (used[f.itemId] || 0) + Number(f.quantity || 0)
  }
  const map = {}
  for (const item of inventory) {
    const total = Number(item.quantity || 0)
    map[item.id] = { total, used: used[item.id] || 0, free: Math.max(0, total - (used[item.id] || 0)) }
  }
  return map
}

export const eventIncome = (e) => Number(e.income || 0)

/* Evento inicial a partir de una reserva aceptada. */
export function eventFromBooking(b, responsible) {
  const people = /^\d+$/.test(String(b.people || '').trim()) ? `${b.people} personas` : b.people
  const description = [
    `Reserva de ${b.clientName}${b.clientPhone ? ` · WhatsApp ${b.clientPhone}` : ''}`,
    [people, b.place].filter(Boolean).join(' · '),
    b.time ? `Hora: ${b.time}` : '',
    b.note ? `Lo que tiene en mente: ${String(b.note).slice(0, 2000)}` : ''
  ].filter(Boolean).join('\n')
  return {
    title: `${b.service || 'Evento'} – ${b.clientName || 'Cliente'}`.slice(0, 150),
    date: b.date || todayLocal(),
    duration: '',
    responsible: responsible || '',
    services: { mobiliario: false, cocina: false },
    kitchen: {},
    furniture: [],
    description,
    income: 0,
    bookingId: b.id
  }
}

export default function AdminEvents({ events, setEvents, inventory, ownerId, userName, notify, goInventory }) {
  const [filter, setFilter] = useState('proximos')
  const [editing, setEditing] = useState(null) // null | 'new' | id
  const [confirm, confirmUI] = useConfirm()

  const sorted = useMemo(() => {
    const list = [...events]
    return filter === 'proximos'
      ? list.sort((a, b) => String(a.date).localeCompare(String(b.date)))
      : list.sort((a, b) => String(b.date).localeCompare(String(a.date)))
  }, [events, filter])
  const counts = Object.fromEntries(FILTERS.map(([k]) => [k, events.filter((e) => matches(k, e)).length]))
  const visible = sorted.filter((e) => matches(filter, e))
  const furniture = useMemo(() => inventory.filter((i) => i.type === 'mobiliario'), [inventory])
  const current = editing === 'new' ? null : events.find((e) => e.id === editing)

  async function save(data) {
    try {
      if (current) {
        await updateOwned(EVENTS, current.id, data)
        setEvents((l) => l.map((e) => e.id === current.id ? { ...e, ...data } : e))
        notify('Evento actualizado.')
      } else {
        const created = await createOwned(EVENTS, ownerId, data)
        setEvents((l) => [...l, created])
        notify('Evento creado.')
      }
      setEditing(null)
    } catch (e) {
      console.error(e)
      return saveErrorMessage(e, 'guardar el evento')
    }
  }

  async function remove() {
    if (!(await confirm(`¿Eliminar el evento "${current.title}"? Esta acción no se puede deshacer.`, { title: 'Eliminar evento' }))) return
    try {
      await deleteOwned(EVENTS, current.id)
      setEvents((l) => l.filter((e) => e.id !== current.id))
      setEditing(null)
      notify('Evento eliminado.')
    } catch (e) {
      console.error(e)
      notify(saveErrorMessage(e, 'eliminar el evento'), 'error')
    }
  }

  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-serif text-3xl text-ruby">Eventos</h2>
        <p className="mt-1 text-xs text-muted">Eventos programados con su mobiliario, cocina e ingresos. Haz clic en un evento para verlo o editarlo.</p>
      </div>
      <button type="button" onClick={() => setEditing('new')} className="btn btn-primary"><FiPlus /> Nuevo evento</button>
    </div>

    <FilterChips label="Filtrar eventos" value={filter} onChange={setFilter} options={FILTERS.map(([k, l]) => [k, l, counts[k]])} />

    {/* Celular: tarjetas */}
    <ul className="space-y-3 md:hidden">
      {visible.map((e) => {
        const past = e.date < todayLocal()
        const services = [e.services?.mobiliario && 'Mobiliario', e.services?.cocina && 'Cocina'].filter(Boolean).join(' + ')
        return (
          <MobileCard
            key={e.id}
            onOpen={() => setEditing(e.id)}
            label={`Ver evento ${e.title}`}
            muted={past}
            side={<span className="text-sm font-semibold tabular-nums text-ink">{eventIncome(e) ? money(eventIncome(e)) : '—'}</span>}
          >
            <span className={`block text-sm font-semibold ${e.date === todayLocal() ? 'text-ruby' : 'text-ink'}`}>{relativeDay(e.date)}{e.duration ? ` · ${e.duration}` : ''}</span>
            <span className="mt-1 block truncate font-semibold text-ink">{e.title}</span>
            <span className="mt-1 block truncate text-[11px] text-muted">{[e.responsible, services || 'Sin servicios', e.bookingId && 'Desde reserva'].filter(Boolean).join(' · ')}</span>
          </MobileCard>
        )
      })}
      {!visible.length && <li className="card p-6 text-center text-sm text-muted">{events.length ? 'No hay eventos para este filtro.' : 'Aún no hay eventos. Crea el primero con «Nuevo evento».'}</li>}
    </ul>

    <div className="card hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <HeadRow columns={[['Fecha'], ['Evento'], ['Responsable'], ['Servicios'], ['Ingresos', 'right']]} />
        <tbody>
          {visible.map((e) => {
            const past = e.date < todayLocal()
            return (
              <RowButton key={e.id} onOpen={() => setEditing(e.id)} label={`Ver evento ${e.title}`} muted={past}>
                <td className="whitespace-nowrap px-4 py-4">
                  <span className={`block font-semibold ${e.date === todayLocal() ? 'text-ruby' : ''}`}>{relativeDay(e.date)}</span>
                  <span className="block text-[11px] text-muted">{e.duration}</span>
                </td>
                <td className="max-w-[320px] px-4 py-4">
                  <span className={`block truncate font-semibold ${past ? '' : 'text-ink'}`}>
                    {e.title}
                    {e.bookingId && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-amber-800">Desde reserva</span>}
                  </span>
                  <span className="block truncate text-[11px] text-muted">{e.description}</span>
                </td>
                <td className="px-4 py-4">{e.responsible}</td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-1.5">
                    {e.services?.mobiliario && <span className="rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-green-900">Mobiliario</span>}
                    {e.services?.cocina && <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-semibold text-ruby">Cocina</span>}
                    {!e.services?.mobiliario && !e.services?.cocina && <span className="text-[11px] text-muted">—</span>}
                  </div>
                </td>
                <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${past ? '' : 'text-ink'}`}>{eventIncome(e) ? money(eventIncome(e)) : <span className="font-normal text-muted">—</span>}</td>
              </RowButton>
            )
          })}
          {!visible.length && (
            <tr><td colSpan={5} className="p-8 text-center text-muted">
              {events.length ? 'No hay eventos para este filtro.' : 'Aún no hay eventos. Crea el primero con «Nuevo evento».'}
            </td></tr>
          )}
        </tbody>
      </table>
    </div>

    {editing && (
      <EventForm
        key={editing}
        initial={current || emptyEvent(userName)}
        isNew={!current}
        events={events}
        currentId={current?.id}
        furniture={furniture}
        onSave={save}
        onDelete={remove}
        onClose={() => setEditing(null)}
        confirm={confirm}
        goInventory={goInventory}
      />
    )}
    {confirmUI}
  </>
}

function EventForm({ initial, isNew, events, currentId, furniture, onSave, onDelete, onClose, confirm, goInventory }) {
  const [form, setForm] = useState(() => ({
    ...emptyEvent(),
    ...initial,
    services: { ...emptyEvent().services, ...initial.services },
    kitchen: { ...emptyEvent().kitchen, ...initial.kitchen },
    hours: hoursFrom(initial),
    income: initial.income ? String(Math.round(Number(initial.income))) : ''
  }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [search, setSearch] = useState('')

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true) }
  const setKitchen = (k, v) => set({ kitchen: { ...form.kitchen, [k]: v } })
  const toggleService = (k) => set({ services: { ...form.services, [k]: !form.services[k] } })

  const avail = useMemo(() => availabilityFor(form.date, furniture, events, currentId), [form.date, furniture, events, currentId])
  const qtyOf = (itemId) => Number(form.furniture.find((f) => f.itemId === itemId)?.quantity || 0)

  function setQty(item, value) {
    const quantity = Math.max(0, Math.floor(Number(value) || 0))
    const rest = form.furniture.filter((f) => f.itemId !== item.id)
    set({ furniture: quantity ? [...rest, { itemId: item.id, code: item.code || '', name: item.name, quantity }] : rest })
  }

  /* Muebles que el evento tenía pero ya no están en el inventario. */
  const orphan = form.furniture.filter((f) => !furniture.some((i) => i.id === f.itemId))
  const over = furniture.filter((i) => qtyOf(i.id) > (avail[i.id]?.free ?? 0))
  const q = search.trim().toLowerCase()
  const listed = q ? furniture.filter((i) => `${i.code || ''} ${i.name}`.toLowerCase().includes(q)) : furniture
  const totalUnits = form.furniture.reduce((s, f) => s + Number(f.quantity || 0), 0)

  async function close() {
    if (dirty && !(await confirm('Tienes cambios sin guardar en este evento. ¿Cerrar sin guardar?', { title: 'Cambios sin guardar', okLabel: 'Cerrar sin guardar' }))) return
    onClose()
  }

  async function submit(e) {
    e.preventDefault()
    const errs = {}
    if (!form.title.trim()) errs.title = 'Escribe el título del evento.'
    if (!form.date) errs.date = 'Elige la fecha.'
    if (form.title.trim() && form.title.trim().length < 3) errs.title = 'El título debe tener al menos 3 caracteres.'
    if (form.hours !== '' && (Number(form.hours) < 0.5 || Number(form.hours) > MAX_HOURS)) errs.hours = `Escribe entre 0,5 y ${MAX_HOURS} horas.`
    if (form.income.length > 11) errs.income = 'El valor es demasiado alto.'
    if (form.services.mobiliario && over.length) errs.furniture = `No hay suficientes unidades de: ${over.map((i) => i.name).join(', ')}.`
    setErrors(errs)
    if (Object.keys(errs).length) {
      /* Lleva la vista al primer error. */
      requestAnimationFrame(() => document.querySelector('#event-form [role="alert"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }

    setSaving(true)
    setSubmitError('')
    const kitchen = Object.fromEntries(Object.entries(form.kitchen).map(([k, v]) => [k, String(v || '').trim()]))
    const failure = await onSave({
      title: form.title.trim(),
      date: form.date,
      duration: hoursText(form.hours),
      durationHours: form.hours === '' ? 0 : Number(form.hours),
      responsible: form.responsible.trim(),
      services: { mobiliario: !!form.services.mobiliario, cocina: !!form.services.cocina },
      kitchen: form.services.cocina ? kitchen : {},
      furniture: form.services.mobiliario ? form.furniture.filter((f) => f.quantity > 0) : [],
      description: form.description.trim(),
      income: form.income === '' ? 0 : Number(form.income)
    })
    if (failure) setSubmitError(failure)
    setSaving(false)
  }

  const err = (k) => errors[k] && <p role="alert" className="mt-1 text-xs text-red-700">{errors[k]}</p>

  return (
    <Drawer
      title={isNew ? 'Nuevo evento' : initial.title}
      subtitle={isNew ? 'Completa los datos del evento programado.' : [fmtDate(initial.date), initial.duration, initial.bookingId && 'Creado desde una reserva'].filter(Boolean).join(' · ')}
      onClose={close}
      center
      footer={<>
        {submitError && <p role="alert" className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-xs text-red-800">{submitError}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" form="event-form" disabled={saving} className="btn btn-primary flex-1"><FiCheck /> {saving ? 'Guardando…' : isNew ? 'Crear evento' : 'Guardar cambios'}</button>
          {!isNew && <button type="button" onClick={onDelete} className="btn btn-danger"><FiTrash2 /> Eliminar</button>}
        </div>
      </>}
    >
      <form id="event-form" onSubmit={submit} noValidate className="space-y-7">
        <section className="space-y-4">
          <SectionLabel>Datos del evento</SectionLabel>
          <div>
            <label htmlFor="ev-title" className="mb-1.5 block text-xs font-semibold">Título del evento *</label>
            <input id="ev-title" autoFocus={isNew} className="input" maxLength={150} value={form.title} onChange={(e) => set({ title: e.target.value.slice(0, 150) })} placeholder="Ej. Matrimonio Gómez – Salón Las Palmas" />
            {err('title')}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-date" className="mb-1.5 block text-xs font-semibold">Fecha *</label>
              <input id="ev-date" type="date" className="input" min="2020-01-01" max={todayLocal(365 * 5)} value={form.date} onChange={(e) => set({ date: e.target.value })} />
              {err('date')}
            </div>
            <div>
              <label htmlFor="ev-hours" className="mb-1.5 block text-xs font-semibold">Duración estimada</label>
              <div className="relative">
                <input id="ev-hours" type="text" inputMode="decimal" className="input !pr-14" value={form.hours} onChange={(e) => set({ hours: onlyDecimal(e.target.value, 4) })} placeholder="Ej. 5" maxLength={4} aria-invalid={!!errors.hours} />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted">horas</span>
              </div>
              {err('hours')}
            </div>
          </div>
          <div>
            <label htmlFor="ev-resp" className="mb-1.5 block text-xs font-semibold">Usuario responsable</label>
            <input id="ev-resp" className="input" maxLength={80} value={form.responsible} onChange={(e) => set({ responsible: onlyName(e.target.value, 80) })} placeholder="¿Quién está a cargo?" />
          </div>
        </section>

        <section>
          <SectionLabel>Servicios</SectionLabel>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {SERVICES.map(([k, label, Icon, help]) => {
              const on = form.services[k]
              return (
                <button
                  key={k}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggleService(k)}
                  className={`rounded-lg border p-3 text-left transition ${on ? 'border-ruby bg-blush/60 ring-1 ring-ruby' : 'border-line bg-white hover:border-ruby/40'}`}
                >
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Icon className="text-ruby" /> {label}</span>
                    <span className={`grid h-5 w-5 place-items-center rounded border ${on ? 'border-ruby bg-ruby text-white' : 'border-line bg-white'}`}>{on && <FiCheck size={13} />}</span>
                  </span>
                  <span className="mt-1 block text-[11px] text-muted">{help}</span>
                </button>
              )
            })}
          </div>
        </section>

        {form.services.cocina && (
          <section className="rounded-lg border border-line bg-cream/60 p-4">
            <div className="flex items-baseline justify-between">
              <SectionLabel>Cocina</SectionLabel>
              <span className="text-[11px] text-muted">Opcional</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {KITCHEN_FIELDS.map(([k, label]) => (
                <div key={k}>
                  <label htmlFor={`ev-k-${k}`} className="mb-1 block text-[11px] font-semibold">{label}</label>
                  <input id={`ev-k-${k}`} className="input !bg-white !py-2" maxLength={100} value={form.kitchen[k]} onChange={(e) => setKitchen(k, e.target.value.slice(0, 100))} placeholder={`¿Qué ${label.toLowerCase()}?`} />
                </div>
              ))}
            </div>
            <div className="mt-3">
              <label htmlFor="ev-k-nota" className="mb-1 block text-[11px] font-semibold">Nota (otro tipo de plato)</label>
              <textarea id="ev-k-nota" rows={2} className="input !bg-white !py-2" maxLength={500} value={form.kitchen.nota} onChange={(e) => setKitchen('nota', e.target.value.slice(0, 500))} placeholder="Ej. Pasabocas, sopa, bebidas, opción vegetariana…" />
            </div>
          </section>
        )}

        {form.services.mobiliario && (
          <section className="rounded-lg border border-line bg-cream/60 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <SectionLabel>Mobiliario a alquilar</SectionLabel>
              <span className="text-[11px] text-muted">{totalUnits} unidades</span>
            </div>
            <p className="mt-1 text-[11px] text-muted">Disponibles para el {fmtDate(form.date)}, descontando otros eventos del mismo día.</p>

            {!furniture.length ? (
              <div className="mt-3 rounded-md border border-dashed border-line bg-white p-4 text-center text-xs text-muted">
                Aún no tienes mobiliario en el inventario.
                <button type="button" onClick={goInventory} className="mt-2 block w-full font-semibold text-ruby underline">Ir al inventario</button>
              </div>
            ) : <>
              {furniture.length > 6 && (
                <label className="relative mt-3 block">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar mobiliario…" aria-label="Buscar mobiliario" className="input !bg-white !py-2 !pl-9" />
                </label>
              )}
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
                {listed.map((item) => {
                  const a = avail[item.id] || { total: 0, used: 0, free: 0 }
                  const qty = qtyOf(item.id)
                  const exceeded = qty > a.free
                  return (
                    <li key={item.id} className={`flex items-center gap-3 px-3 py-2.5 ${qty ? 'bg-blush/30' : ''}`}>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">{item.name}</p>
                        <p className={`text-[11px] ${exceeded ? 'font-semibold text-red-700' : a.free ? 'text-muted' : 'text-red-700'}`}>
                          {item.code && <span className="font-mono">{item.code} · </span>}
                          Disponibles: {a.free} de {a.total}{a.used ? ` (${a.used} ya asignadas ese día)` : ''}
                        </p>
                      </div>
                      <div className="flex items-center rounded-md border border-line">
                        <button type="button" onClick={() => setQty(item, qty - 1)} disabled={!qty} aria-label={`Quitar una unidad de ${item.name}`} className="p-2 text-muted hover:text-ruby disabled:opacity-30"><FiMinus size={13} /></button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={qty || ''}
                          placeholder="0"
                          onChange={(e) => setQty(item, onlyDigits(e.target.value, 4))}
                          aria-label={`Cantidad de ${item.name}`}
                          className={`w-12 bg-transparent py-1.5 text-center text-sm outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${exceeded ? 'font-semibold text-red-700' : ''}`}
                        />
                        <button type="button" onClick={() => setQty(item, qty + 1)} disabled={qty >= a.free} aria-label={`Agregar una unidad de ${item.name}`} className="p-2 text-muted hover:text-ruby disabled:opacity-30"><FiPlus size={13} /></button>
                      </div>
                    </li>
                  )
                })}
                {!listed.length && <li className="p-3 text-center text-xs text-muted">Nada coincide con "{search}".</li>}
              </ul>
            </>}

            {orphan.length > 0 && (
              <div className="mt-3 rounded-md bg-amber-50 p-3 text-[11px] text-amber-900">
                Ya no están en el inventario: {orphan.map((f) => `${f.quantity}× ${f.name}`).join(', ')}.
                <button type="button" onClick={() => set({ furniture: form.furniture.filter((f) => !orphan.includes(f)) })} className="ml-1 font-semibold underline">Quitarlos</button>
              </div>
            )}
            {err('furniture')}
          </section>
        )}

        <section className="space-y-4">
          <SectionLabel>Detalles</SectionLabel>
          <div>
            <label htmlFor="ev-desc" className="mb-1.5 block text-xs font-semibold">Descripción</label>
            <textarea id="ev-desc" rows={3} className="input" maxLength={3000} value={form.description} onChange={(e) => set({ description: e.target.value.slice(0, 3000) })} placeholder="Cliente, lugar, número de invitados, detalles importantes…" />
            <span className="mt-1 block text-right text-[11px] text-muted">{form.description.length}/3000</span>
          </div>
          <div>
            <label htmlFor="ev-income" className="mb-1.5 block text-xs font-semibold">Ingresos totales del evento</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">$</span>
              <input id="ev-income" type="text" inputMode="numeric" className="input !pl-7" value={formatThousands(form.income)} onChange={(e) => set({ income: onlyDigits(e.target.value, 11).replace(/^0+(?=\d)/, '') })} placeholder="0" aria-invalid={!!errors.income} />
            </div>
            <p className="mt-1 text-[11px] text-muted">
              Se suma a los ingresos en Métricas.
            </p>
            {err('income')}
          </div>
        </section>
      </form>
    </Drawer>
  )
}
