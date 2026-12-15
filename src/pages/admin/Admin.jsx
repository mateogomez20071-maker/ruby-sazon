import { useEffect, useRef, useState } from 'react'
import { FiHome, FiCoffee, FiShoppingBag, FiCalendar, FiBarChart2, FiTrash2, FiLogOut, FiUpload, FiFlag, FiPackage } from 'react-icons/fi'
import { Arrow, Badge, Spinner, Toast, useConfirm } from '../../components/ui'
import { RES_ST, PED_ST, money, relativeDay, normBookingStatus as norm, todayLocal } from '../../lib/data'
import { logoutUser } from '../../services/auth'
import {
  watchBookings, updateBooking, deleteBooking,
  watchOrders, updateOrder, deleteOrder,
  getOwnerMenu, saveOwnerMenu, clearMenuPdf
} from '../../services/firestore'
import { cloudinaryStatus, uploadPdf } from '../../services/cloudinary'
import { DEFAULT_CATEGORY_META, normalizeCategories } from '../../utils/menu'
import AdminCategories from '../../components/AdminCategories'
import AdminImages from '../../components/AdminImages'
import AdminOrders from '../../components/AdminOrders'
import AdminBookings from '../../components/AdminBookings'
import AdminEvents, { eventIncome, eventFromBooking } from '../../components/AdminEvents'
import AdminInventory from '../../components/AdminInventory'
import { EVENTS, INVENTORY, createOwned, deleteOwned, listOwned, saveErrorMessage } from '../../services/ownerData'

const tabs = [
  ['inicio', 'Inicio', FiHome],
  ['menu', 'Menú del día', FiCoffee],
  ['pedidos', 'Pedidos', FiShoppingBag],
  ['reservas', 'Reservas', FiCalendar],
  ['eventos', 'Eventos', FiFlag],
  ['inventario', 'Inventario', FiPackage],
  ['metricas', 'Métricas', FiBarChart2]
]

const Title = ({ children, sub, action }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h2 className="font-serif text-3xl text-ruby">{children}</h2>{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</div>{action}
  </div>
)
const Th = ({ children }) => <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-ruby">{children}</th>
const Stat = ({ label, value, sub }) => <div className="card p-5"><p className="text-xs text-muted">{label}</p><p className="mt-2 font-serif text-4xl text-ruby">{value}</p><p className="mt-1 text-[11px] text-muted">{sub}</p></div>
export default function Admin({ ownerId, onLogout, userName, ownerWarning }) {
  const [tab, setTab] = useState('inicio')
  const [reservas, setReservas] = useState([])
  const [events, setEvents] = useState([])
  const [inventory, setInventory] = useState([])
  const [bookingsError, setBookingsError] = useState('')
  const [eventsReady, setEventsReady] = useState(false)
  const creatingFor = useRef(new Set())
  const [pedidos, setPedidos] = useState([])
  const [menuMeta, setMenuMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState(null)
  const [ordersError, setOrdersError] = useState('')
  const [menuDirty, setMenuDirty] = useState(false)
  const [confirm, confirmUI] = useConfirm()

  function notify(text, kind = 'ok') {
    setNotice({ text, kind, at: Date.now() })
  }

  /* Los avisos se cierran solos. */
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), notice.kind === 'error' ? 7000 : 4000)
    return () => clearTimeout(t)
  }, [notice])

  async function load() {
    if (!ownerId) return
    setLoading(true)
    const [rm, re, ri] = await Promise.allSettled([
      getOwnerMenu(ownerId),
      listOwned(EVENTS, ownerId),
      listOwned(INVENTORY, ownerId)
    ])

    const failed = []
    if (rm.status === 'rejected') { console.error('Menú:', rm.reason); failed.push('menú') }
    if (re.status === 'rejected') { console.error('Eventos:', re.reason); failed.push('eventos') }
    if (ri.status === 'rejected') { console.error('Inventario:', ri.reason); failed.push('inventario') }

    setMenuMeta(rm.status === 'fulfilled' ? rm.value : null)
    setEvents(re.status === 'fulfilled' ? re.value : [])
    setEventsReady(re.status === 'fulfilled')
    setInventory(ri.status === 'fulfilled' ? ri.value : [])

    if (failed.length) {
      notify(`No se pudo cargar: ${failed.join(', ')}. Inténtalo de nuevo más tarde.`, 'error')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [ownerId])

  /* Reservas en tiempo real. */
  useEffect(() => {
    if (!ownerId) return
    try {
      return watchBookings(ownerId, (list) => { setReservas(list); setBookingsError('') }, (e) => {
        console.error('Reservas:', e)
        setBookingsError('No se pudieron cargar las reservas. Inténtalo más tarde.')
      })
    } catch (e) {
      console.error(e)
    }
  }, [ownerId])

  /* Pedidos en tiempo real. */
  useEffect(() => {
    if (!ownerId) return
    try {
      return watchOrders(ownerId, (list) => { setPedidos(list); setOrdersError('') }, (e) => {
        console.error('Pedidos:', e)
        setOrdersError('No se pudieron cargar los pedidos. Inténtalo más tarde.')
      })
    } catch (e) {
      console.error(e)
    }
  }, [ownerId])

  /* Evita perder cambios del menú al salir del panel. */
  async function leave(action) {
    if (menuDirty && !(await confirm('Tienes cambios sin guardar en el menú. ¿Salir sin guardar?', { title: 'Cambios sin guardar', okLabel: 'Salir sin guardar' }))) return
    action()
  }

  function logout() {
    leave(async () => {
      await logoutUser()
      onLogout()
    })
  }

  /*
   * Crea el evento de una reserva aceptada (una sola vez por reserva).
   * La reserva guarda eventId para no volver a crearlo si luego se
   * elimina el evento a mano. force: se pidió aceptar de nuevo, así que
   * se crea otra vez si el evento anterior ya no existe.
   */
  async function ensureEventFor(booking, { force = false } = {}) {
    if (!eventsReady || creatingFor.current.has(booking.id)) return
    const linked = events.find((e) => e.bookingId === booking.id || e.id === booking.eventId)
    if (linked) return
    if (booking.eventId && !force) return
    creatingFor.current.add(booking.id)
    try {
      const created = await createOwned(EVENTS, ownerId, eventFromBooking(booking, userName))
      setEvents((l) => [...l, created])
      await updateBooking(ownerId, booking.id, { eventId: created.id })
      notify(`La reserva de ${booking.clientName} se agregó a Eventos.`)
    } catch (e) {
      console.error(e)
      creatingFor.current.delete(booking.id)
      notify(saveErrorMessage(e, 'crear el evento de la reserva'), 'error')
    }
  }

  /* Reservas aceptadas que todavía no tienen evento (por ejemplo, las de antes de este cambio). */
  useEffect(() => {
    if (loading || !eventsReady) return
    reservas
      .filter((r) => norm(r.status) === 'aceptada' && !r.eventId)
      .forEach((r) => ensureEventFor(r))
  }, [loading, eventsReady, reservas, events])

  async function changeBooking(id, status) {
    const before = reservas
    const booking = reservas.find((r) => r.id === id)
    const wasAccepted = norm(booking?.status) === 'aceptada'
    setReservas((l) => l.map((r) => r.id === id ? { ...r, status } : r))
    try {
      await updateBooking(ownerId, id, { status })
    } catch (e) {
      setReservas(before)
      notify(e.message, 'error')
      return
    }

    if (status === 'aceptada') {
      ensureEventFor({ ...booking, status }, { force: true })
      return
    }

    /* Deja de estar aceptada: se pregunta si también se quita el evento. */
    const linked = wasAccepted && events.find((e) => e.bookingId === id || e.id === booking?.eventId)
    if (linked && await confirm(
      `La reserva ya no está aceptada. ¿Eliminar también el evento "${linked.title}" de Eventos?`,
      { title: 'Evento de la reserva', okLabel: 'Eliminar evento' }
    )) {
      try {
        await deleteOwned(EVENTS, linked.id)
        setEvents((l) => l.filter((e) => e.id !== linked.id))
        notify('Evento eliminado.')
      } catch (e) {
        notify(saveErrorMessage(e, 'eliminar el evento'), 'error')
      }
    }
  }

  async function removeBooking(id) {
    try {
      await deleteBooking(ownerId, id)
      setReservas((l) => l.filter((r) => r.id !== id))
      notify('Reserva eliminada.')
      return true
    } catch (e) {
      notify(e.message, 'error')
      return false
    }
  }

  async function changeOrder(id, estado) {
    const before = pedidos
    setPedidos((l) => l.map((p) => p.id === id ? { ...p, status: estado } : p))
    try {
      await updateOrder(ownerId, id, { status: estado })
    } catch (e) {
      setPedidos(before)
      notify(e.message, 'error')
    }
  }

  async function removeOrder(id) {
    try {
      await deleteOrder(ownerId, id)
      setPedidos((l) => l.filter((p) => p.id !== id))
      notify('Pedido eliminado.')
      return true
    } catch (e) {
      notify(e.message, 'error')
      return false
    }
  }

  return (
    <div className="min-h-screen">
      <header className="bg-ruby text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div className="leading-none">
            <p className="font-serif text-2xl">Ruby Sazón</p>
            <p className="mt-1 text-[9px] uppercase tracking-[.2em]">Administración</p>
          </div>
          <div className="flex gap-2">
            <a href="#/" onClick={(e) => { if (menuDirty) { e.preventDefault(); leave(() => { location.hash = '/' }) } }} className="rounded border border-white/60 px-3 py-1.5 text-xs hover:bg-white/10"><span className="inline-flex items-center gap-1"><span className="hidden sm:inline">Ver sitio</span><span className="sm:hidden">Sitio</span> <Arrow /></span></a>
            <button onClick={logout} className="inline-flex items-center gap-1 rounded border border-white/60 px-3 py-1.5 text-xs hover:bg-white/10"><FiLogOut /> Salir</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Secciones del panel">
          {tabs.map(([k, t, Icon]) => (
            <button
              key={k}
              onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }}
              aria-current={tab === k ? 'page' : undefined} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm ${tab === k ? 'border-white font-semibold' : 'border-transparent text-white/75 hover:text-white'}`}><Icon /> {t}</button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        {ownerWarning && <div className="mb-5"><Toast kind="error">{ownerWarning}</Toast></div>}
        {notice && <div className="mb-5" role="status"><Toast kind={notice.kind}>{notice.text}</Toast></div>}
        {loading ? <div className="card p-10 text-center text-muted">Cargando información…</div> : <>
          {tab === 'inicio' && <Inicio {...{ menuMeta, reservas, pedidos, events, setTab }} userName={userName} />}
          {/* El editor del menú se mantiene montado para no perder cambios al cambiar de pestaña. */}
          <div hidden={tab !== 'menu'}>
            <MenuCrud {...{ menuMeta, setMenuMeta, ownerId, confirm, onNotice: notify, onDirtyChange: setMenuDirty }} />
          </div>
          {tab === 'pedidos' && <AdminOrders pedidos={pedidos} setEstado={changeOrder} remove={removeOrder} error={ordersError} />}
          {tab === 'reservas' && <AdminBookings reservas={reservas} events={events} setEstado={changeBooking} remove={removeBooking} error={bookingsError} goEvents={() => setTab('eventos')} />}
          {tab === 'eventos' && (
            <AdminEvents
              {...{ events, setEvents, inventory, ownerId, userName, notify }}
              goInventory={() => setTab('inventario')}
            />
          )}
          {tab === 'inventario' && <AdminInventory items={inventory} setItems={setInventory} {...{ events, ownerId, notify, confirm }} />}
          {tab === 'metricas' && <Metricas {...{ reservas, pedidos, events }} />}
        </>}
      </main>
      {confirmUI}
    </div>
  )
}

function Inicio({ menuMeta, reservas, pedidos, events, setTab, userName }) {
  const hoy = todayLocal()
  const opciones = Object.values(normalizeCategories(menuMeta?.categories, menuMeta?.items, menuMeta?.categoryMeta)).flat()
  const activos = opciones.filter((o) => o.available !== false)
  return <>
    <p className="eyebrow">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1 className="h1 mt-4">Buen día{userName ? `, ${userName.split(' ')[0]}` : ''}.</h1>
    <p className="mt-4 text-sm text-muted">Esto es lo que se está cocinando en tu emprendimiento.</p>
    <div className="mt-8 grid gap-4 md:grid-cols-4">
      <Stat label="Solicitudes pendientes" value={reservas.filter((r) => norm(r.status) === 'pendiente').length} sub="Por revisar y cotizar" />
      <Stat label="Opciones en el menú" value={activos.length} sub="Disponibles en la vista de hoy" />
      <Stat label="Próximos eventos" value={events.filter((e) => e.date >= hoy).length} sub="Programados en Eventos" />
      <Stat label="Pedidos por atender" value={pedidos.filter((p) => p.status === 'nuevo' || p.status === 'preparando').length} sub="Nuevos y en preparación" />
    </div>

    <div className="mt-12"><Title sub="Últimas solicitudes recibidas." action={<button onClick={() => setTab('reservas')} className="btn btn-outline !py-2 !text-xs">Ver todas <Arrow /></button>}>Reservas recientes</Title>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Servicio</Th><Th>Fecha y cantidad</Th><Th>Estado</Th></tr></thead>
        <tbody>{reservas.slice(0, 3).map((r) => <tr key={r.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{r.clientName}</td><td className="px-4 py-3 text-muted">{r.service}</td><td className="px-4 py-3 text-muted">{relativeDay(r.date)} · {r.people || r.clientPhone || ''}</td><td className="px-4 py-3"><Badge tone={norm(r.status)}>{RES_ST[norm(r.status)] || 'Pendiente'}</Badge></td></tr>)}</tbody></table></div>
    </div>

    <div className="mt-12"><Title sub="Se actualizan solos cuando llega un pedido." action={<button onClick={() => setTab('pedidos')} className="btn btn-outline !py-2 !text-xs">Ver pedidos <Arrow /></button>}>Últimos pedidos</Title>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Pedido</Th><Th>Total</Th><Th>Estado</Th></tr></thead>
        <tbody>{pedidos.slice(0, 3).map((p) => <tr key={p.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{p.customerName}</td><td className="px-4 py-3 text-muted">{p.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td><td className="px-4 py-3">{money(p.total)}</td><td className="px-4 py-3"><Badge tone={p.status}>{PED_ST[p.status] || 'Nuevo'}</Badge></td></tr>)}</tbody></table></div>
    </div>
  </>
}

function MenuCrud({ menuMeta, setMenuMeta, ownerId, confirm, onNotice, onDirtyChange }) {
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pdfFile, setPdfFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [cats, setCats] = useState(() => normalizeCategories(menuMeta?.categories, menuMeta?.items, menuMeta?.categoryMeta))
  const [categoryMeta, setCategoryMeta] = useState(() => menuMeta?.categoryMeta || DEFAULT_CATEGORY_META)
  const [kitchenOpen, setKitchenOpen] = useState(() => menuMeta?.kitchenOpen !== false)
  const cloud = cloudinaryStatus()

  useEffect(() => {
    setCats(normalizeCategories(menuMeta?.categories, menuMeta?.items, menuMeta?.categoryMeta))
    setCategoryMeta(menuMeta?.categoryMeta || DEFAULT_CATEGORY_META)
    setKitchenOpen(menuMeta?.kitchenOpen !== false)
  }, [menuMeta?.id])

  useEffect(() => { onDirtyChange?.(dirty) }, [dirty])

  /* Aviso del navegador si se cierra o recarga la página con cambios pendientes. */
  useEffect(() => {
    if (!dirty) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    addEventListener('beforeunload', h)
    return () => removeEventListener('beforeunload', h)
  }, [dirty])

  async function saveAll() {
    setSaving(true)
    try {
      const saved = await saveOwnerMenu(ownerId, {
        id: menuMeta?.id,
        title: menuMeta?.title || 'Menú del día',
        subtitle: menuMeta?.subtitle || '',
        availableUntil: menuMeta?.availableUntil || '15:00',
        pdfUrl: menuMeta?.pdfUrl || '', pdfName: menuMeta?.pdfName || '',
        pdfSource: menuMeta?.pdfSource || '', pdfPublicId: menuMeta?.pdfPublicId || '',
        images: menuMeta?.images || [], categories: cats, categoryMeta,
        kitchenOpen,
        items: menuMeta?.items || []
      })
      setMenuMeta(saved)
      setCats(normalizeCategories(saved.categories, saved.items, saved.categoryMeta))
      setKitchenOpen(saved.kitchenOpen !== false)
      setDirty(false)
      onNotice('Menú guardado correctamente.')
    } catch (e) {
      console.error(e)
      onNotice('No se pudo guardar el menú. Inténtalo de nuevo.', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function upload() {
    if (!pdfFile) return onNotice('Selecciona un archivo PDF.', 'error')
    setUploading(true)
    try {
      const r = await uploadPdf(pdfFile, { publicId: menuMeta?.pdfPublicId || undefined })
      setMenuMeta((m) => ({ ...(m || {}), pdfUrl: r.url, pdfName: r.name, pdfSource: 'cloudinary', pdfPublicId: r.publicId }))
      setDirty(true)
      setPdfFile(null)
      onNotice('Carta subida. Guarda el menú para publicarla.')
    } catch (e) {
      onNotice(e?.message || 'No se pudo subir la carta.', 'error')
    } finally {
      setUploading(false)
    }
  }

  async function removePdf() {
    if (!(await confirm('¿Quitar la carta en PDF del menú?', { title: 'Quitar carta', okLabel: 'Quitar' }))) return
    try {
      if (menuMeta?.id) await clearMenuPdf(ownerId, menuMeta.id)
      setMenuMeta((m) => ({ ...(m || {}), pdfUrl: '', pdfName: '', pdfSource: '', pdfPublicId: '' }))
      onNotice('Carta quitada del menú.')
    } catch (e) { onNotice(e.message, 'error') }
  }

  return <>
    <Title sub="Activa o desactiva los platos que se muestran hoy en el sitio."
      action={dirty ? <button onClick={saveAll} disabled={saving} className="btn btn-primary !py-2 !text-xs">{saving ? <Spinner /> : null} Guardar menú</button> : <span className="text-[11px] text-muted">Cambios guardados</span>}>
      Menú del día
    </Title>

    {dirty && <div className="mb-4"><Toast>Tienes cambios sin guardar. Presiona «Guardar menú» para publicarlos.</Toast></div>}

    {!cloud.configured && (
      <div className="mb-4">
        <Toast kind="error">
          Faltan variables de Cloudinary en el entorno: {cloud.missing.join(', ')}.
          Configúralas en Netlify y vuelve a desplegar.
        </Toast>
      </div>
    )}

    <div className="card mb-6 flex flex-wrap items-end gap-3 p-5">
      <div className="flex-1 min-w-[220px]">
        <p className="eyebrow !text-[9px]">Carta en PDF (opcional)</p>
        {menuMeta?.pdfUrl
          ? <p className="mt-2 text-xs"><a className="font-semibold text-ruby underline" href={menuMeta.pdfUrl} target="_blank" rel="noreferrer">Ver carta actual</a></p>
          : <p className="mt-2 text-[11px] text-muted">Sube el flyer o la carta del día.</p>}
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-ruby bg-white px-4 py-2 text-xs font-semibold text-ruby transition hover:bg-blush">
        <FiUpload />
        <span className="max-w-[180px] truncate">{pdfFile ? pdfFile.name : 'Seleccionar PDF'}</span>
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
          className="sr-only"
          aria-label="Seleccionar PDF"
        />
      </label>
      <button type="button" onClick={upload} disabled={uploading || !cloud.configured} className="btn btn-primary !py-2 !text-xs"><FiUpload /> {uploading ? 'Subiendo…' : menuMeta?.pdfUrl ? 'Reemplazar carta' : 'Subir carta'}</button>
      {menuMeta?.pdfUrl && <button type="button" onClick={removePdf} className="btn btn-danger !py-2 !text-xs"><FiTrash2 /> Quitar</button>}
    </div>

    <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <p className="eyebrow !text-[9px]">Estado de la cocina</p>
        <h2 className="mt-1 font-serif text-2xl text-ruby">
          {kitchenOpen ? 'La cocina está abierta' : 'La cocina está cerrada'}
        </h2>
        <p className="mt-1 text-[11px] text-muted">
          {kitchenOpen
            ? 'El menú acepta pedidos normalmente.'
            : 'Los clientes verán: «¡Lo sentimos! Hoy nuestra cocina está cerrada, abrimos mañana nuevamente».'}
        </p>
      </div>
      <div role="radiogroup" aria-label="Estado de la cocina" className="inline-flex rounded-full border border-line bg-cream p-1">
        {[[true, 'Abierto'], [false, 'Cerrado']].map(([value, label]) => {
          const selected = kitchenOpen === value
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => { if (!selected) { setKitchenOpen(value); setDirty(true) } }}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition ${
                selected
                  ? value ? 'bg-ruby text-white shadow-sm' : 'bg-ink text-white shadow-sm'
                  : 'text-muted hover:text-ruby'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${selected ? 'bg-white' : value ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              {label}
            </button>
          )
        })}
      </div>
    </div>

    <AdminCategories
      categories={cats}
      categoryMeta={categoryMeta}
      onChange={setCats}
      onMetaChange={setCategoryMeta}
      onDirty={() => setDirty(true)}
      onNotice={onNotice}
    />

    <AdminImages
      ownerId={ownerId}
      menuMeta={menuMeta}
      setMenuMeta={setMenuMeta}
      onDirty={() => setDirty(true)}
      onNotice={onNotice}
    />
  </>
}

function Metricas({ reservas, pedidos, events }) {
  const ingresos = pedidos.filter((p) => p.status === 'entregado').reduce((s, p) => s + Number(p.total || 0), 0)
  const ingresosEventos = events.reduce((s, e) => s + eventIncome(e), 0)
  const hoy = todayLocal()
  const realizados = events.filter((e) => e.date <= hoy).length
  /* Ingresos de eventos por mes (últimos 6 meses con movimiento). */
  const porMes = Object.entries(events.reduce((m, e) => {
    if (!eventIncome(e) || !e.date) return m
    const k = e.date.slice(0, 7)
    m[k] = (m[k] || 0) + eventIncome(e)
    return m
  }, {})).sort(([a], [b]) => a.localeCompare(b)).slice(-6)
  const maxMes = Math.max(1, ...porMes.map(([, v]) => v))
  const total = reservas.length || 1
  const aceptadas = reservas.filter((r) => norm(r.status) === 'aceptada').length
  const gaId = import.meta.env.VITE_GA_ID
  return <>
    <Title sub="Resumen de movimiento para medir qué tan rentable es el negocio.">Métricas</Title>
    <div className="grid gap-4 md:grid-cols-3">
      <Stat label="Ingresos totales" value={money(ingresos + ingresosEventos)} sub="Pedidos entregados + eventos" />
      <Stat label="Ingresos por eventos" value={money(ingresosEventos)} sub={`${events.length} eventos · ${realizados} realizados`} />
      <Stat label="Ingresos por pedidos" value={money(ingresos)} sub="Solo pedidos entregados" />
    </div>
    <div className="mt-4 grid gap-4 md:grid-cols-3">
      <Stat label="Pedidos" value={pedidos.length} sub="Menú del día" />
      <Stat label="Reservas" value={reservas.length} sub="Solicitudes recibidas" />
      <Stat label="Tasa de aceptación" value={Math.round((aceptadas / total) * 100) + '%'} sub="Reservas aceptadas" />
    </div>
    {porMes.length > 0 && (
      <div className="card mt-6 p-5">
        <h3 className="font-serif text-xl text-ruby">Ingresos por eventos, por mes</h3>
        <div className="mt-4 space-y-3">{porMes.map(([k, v]) => (
          <div key={k} className="text-xs">
            <div className="mb-1 flex justify-between"><span className="capitalize">{new Date(k + '-15').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}</span><span className="font-semibold">{money(v)}</span></div>
            <div className="h-2 rounded bg-blush"><div className="h-2 rounded bg-ruby" style={{ width: `${(v / maxMes) * 100}%` }} /></div>
          </div>
        ))}</div>
      </div>
    )}
    <div className="card mt-6 p-5">
      <h3 className="font-serif text-xl text-ruby">Reservas por estado</h3>
      <div className="mt-4 space-y-3">{Object.entries(RES_ST).map(([k, v]) => { const n = reservas.filter((r) => norm(r.status) === k).length; return <div key={k} className="text-xs"><div className="mb-1 flex justify-between"><span>{v}</span><span>{n}</span></div><div className="h-2 rounded bg-blush"><div className="h-2 rounded bg-ruby" style={{ width: `${(n / total) * 100}%` }} /></div></div> })}</div>
    </div>
    {gaId && (
      <div className="mt-6 rounded-lg bg-sage p-5 text-sm">
        <h3 className="font-serif text-xl text-ruby">Google Analytics</h3>
        <p className="mt-2 text-muted">Conectado con {gaId}. Consulta visitas, clics a WhatsApp y comportamiento en analytics.google.com.</p>
      </div>
    )}
  </>
}
