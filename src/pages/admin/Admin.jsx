import { useEffect, useState } from 'react'
import { FiHome, FiCoffee, FiShoppingBag, FiCalendar, FiBarChart2, FiTrash2, FiLogOut, FiMessageCircle, FiUpload, FiFlag, FiPackage, FiSettings, FiLayout } from 'react-icons/fi'
import { Arrow, Badge, Spinner, Toast } from '../../components/ui'
import { RES_ST, PED_ST, money, fmtDate, waLinkTo } from '../../lib/data'
import { logoutUser } from '../../services/auth'
import {
  getBookings, updateBooking, deleteBooking,
  getOrders, updateOrder, deleteOrder,
  getOwnerMenu, saveOwnerMenu, clearMenuPdf
} from '../../services/firestore'
import { cloudinaryStatus, uploadPdf } from '../../services/cloudinary'
import { DEFAULT_CATEGORY_META, normalizeCategories } from '../../utils/menu'
import AdminCategories from '../../components/AdminCategories'
import AdminImages from '../../components/AdminImages'

const tabs = [
  ['inicio', 'Inicio', FiHome],
  ['menu', 'Menú del día', FiCoffee],
  ['pedidos', 'Pedidos', FiShoppingBag],
  ['reservas', 'Reservas', FiCalendar],
  ['eventos', 'Eventos', FiFlag],
  ['inventario', 'Inventario', FiPackage],
  ['metricas', 'Métricas', FiBarChart2]
]
const confirmDel = (t) => window.confirm(`¿Eliminar ${t}? Esta acción no se puede deshacer.`)

const Title = ({ children, sub, action }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h2 className="font-serif text-3xl text-ruby">{children}</h2>{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</div>{action}
  </div>
)
const Th = ({ children }) => <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-ruby">{children}</th>
const Stat = ({ label, value, sub }) => <div className="card p-5"><p className="text-xs text-muted">{label}</p><p className="mt-2 font-serif text-4xl text-ruby">{value}</p><p className="mt-1 text-[11px] text-muted">{sub}</p></div>
const StatusSelect = ({ value, options, onChange }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Cambiar estado" className="input !w-auto !py-1.5 !text-xs">
    {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
)

export default function Admin({ ownerId, onLogout, userName, ownerWarning }) {
  const [tab, setTab] = useState('inicio')
  const [dishes, setDishes] = useState([])
  const [reservas, setReservas] = useState([])
  const [pedidos, setPedidos] = useState([])
  const [menuMeta, setMenuMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState(null)
  const [ordersError, setOrdersError] = useState('')

  function notify(text, kind = 'ok') {
    setNotice({ text, kind })
  }

  async function load() {
    if (!ownerId) return
    setLoading(true)
    const [rb, ro, rm] = await Promise.allSettled([
      getBookings(ownerId), getOrders(ownerId), getOwnerMenu(ownerId)
    ])

    const failed = []
    if (rb.status === 'rejected') { console.error('Reservas:', rb.reason); failed.push('reservas') }
    if (ro.status === 'rejected') {
      console.error('Pedidos:', ro.reason)
      setOrdersError('No se pudieron cargar los pedidos. Inténtalo más tarde.')
    } else setOrdersError('')
    if (rm.status === 'rejected') { console.error('Menú:', rm.reason); failed.push('menú') }

    setReservas(rb.status === 'fulfilled' ? rb.value : [])
    setPedidos(ro.status === 'fulfilled' ? ro.value : [])
    const menu = rm.status === 'fulfilled' ? rm.value : null
    setMenuMeta(menu)
    setDishes((menu?.items || []).map((item, i) => ({
      id: item.id || `dish-${i}`,
      name: item.name || '',
      tag: item.tag || item.category || 'Del día',
      desc: item.description || item.desc || '',
      meta: item.meta || item.category || '',
      price: Number(item.price || 0),
      img: item.imageUrl || item.img || '',
      active: item.available !== false && item.active !== false
    })))

    if (failed.length) {
      notify('No se pudo cargar parte de la información. Inténtalo de nuevo más tarde.', 'error')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [ownerId])

  async function logout() {
    await logoutUser()
    onLogout()
  }

  async function changeBooking(id, estado) {
    const status = typeof estado === 'object' ? (estado.estado || estado.status) : estado
    try {
      await updateBooking(ownerId, id, { status })
      setReservas((l) => l.map((r) => r.id === id ? { ...r, status } : r))
      notify('Estado de la reserva actualizado.')
    } catch (e) { notify(e.message, 'error') }
  }

  async function removeBooking(id) {
    try {
      await deleteBooking(ownerId, id)
      setReservas((l) => l.filter((r) => r.id !== id))
      notify('Reserva eliminada.')
    } catch (e) { notify(e.message, 'error') }
  }

  async function changeOrder(id, estado) {
    try {
      await updateOrder(ownerId, id, { status: estado })
      setPedidos((l) => l.map((p) => p.id === id ? { ...p, status: estado } : p))
      notify('Estado del pedido actualizado.')
    } catch (e) { notify(e.message, 'error') }
  }

  async function removeOrder(id) {
    try {
      await deleteOrder(ownerId, id)
      setPedidos((l) => l.filter((p) => p.id !== id))
      notify('Pedido eliminado.')
    } catch (e) { notify(e.message, 'error') }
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
            <a href="#/" className="rounded border border-white/60 px-3 py-1.5 text-xs hover:bg-white/10"><span className="inline-flex items-center gap-1">Ver sitio <Arrow /></span></a>
            <button onClick={logout} className="inline-flex items-center gap-1 rounded border border-white/60 px-3 py-1.5 text-xs hover:bg-white/10"><FiLogOut /> Salir</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5" aria-label="Secciones del panel">
          {tabs.map(([k, t, Icon]) => (
            <button key={k} onClick={() => setTab(k)} aria-current={tab === k} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm ${tab === k ? 'border-white font-semibold' : 'border-transparent text-white/75 hover:text-white'}`}><Icon /> {t}</button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        {ownerWarning && <div className="mb-5"><Toast kind="error">{ownerWarning}</Toast></div>}
        {notice && <div className="mb-5" role="status"><Toast kind={notice.kind}>{notice.text}</Toast></div>}
        {loading ? <div className="card p-10 text-center text-muted">Cargando información…</div> : <>
          {tab === 'inicio' && <Inicio {...{ dishes, reservas, pedidos, setTab }} userName={userName} />}
          {tab === 'menu' && <MenuCrud {...{ menuMeta, setMenuMeta, ownerId, onNotice: notify }} />}
          {tab === 'pedidos' && <Pedidos pedidos={pedidos} setEstado={changeOrder} remove={removeOrder} error={ordersError} />}
          {tab === 'reservas' && <Reservas reservas={reservas} setEstado={changeBooking} remove={removeBooking} />}
          {tab === 'eventos' && <EventosModule />}
          {tab === 'inventario' && <InventarioModule />}
          {tab === 'metricas' && <Metricas {...{ reservas, pedidos }} />}
        </>}
      </main>
    </div>
  )
}

function Inicio({ dishes, reservas, pedidos, setTab, userName }) {
  const hoy = new Date().toISOString().slice(0, 10)
  const activos = dishes.filter((d) => d.active)
  const norm = (s) => s === 'pending' ? 'pendiente' : s === 'confirmada' || s === 'completada' ? 'aceptada' : s
  return <>
    <p className="eyebrow">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1 className="h1 mt-4">Buen día{userName ? `, ${userName.split(' ')[0]}` : ''}.</h1>
    <p className="mt-4 text-sm text-muted">Esto es lo que se está cocinando en tu emprendimiento.</p>
    <div className="mt-8 grid gap-4 md:grid-cols-4">
      <Stat label="Solicitudes pendientes" value={reservas.filter((r) => norm(r.status) === 'pendiente').length} sub="Por revisar y cotizar" />
      <Stat label="Platos en el menú" value={activos.length} sub="Disponibles en la vista de hoy" />
      <Stat label="Próximos eventos" value={reservas.filter((r) => norm(r.status) === 'aceptada' && r.date >= hoy).length} sub="Agendados" />
      <Stat label="Pedidos nuevos" value={pedidos.filter((p) => p.status === 'nuevo').length} sub="Por atender" />
    </div>

    <div className="mt-12"><Title sub="Últimas solicitudes recibidas." action={<button onClick={() => setTab('reservas')} className="btn btn-outline !py-2 !text-xs">Ver todas <Arrow /></button>}>Reservas recientes</Title>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Servicio</Th><Th>Fecha y cantidad</Th><Th>Estado</Th></tr></thead>
        <tbody>{reservas.slice(0, 3).map((r) => <tr key={r.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{r.clientName}</td><td className="px-4 py-3 text-muted">{r.service}</td><td className="px-4 py-3 text-muted">{fmtDate(r.date)} · {r.people || r.clientPhone || ''}</td><td className="px-4 py-3"><Badge tone={norm(r.status)}>{RES_ST[norm(r.status)] || 'Pendiente'}</Badge></td></tr>)}</tbody></table></div>
    </div>

    <div className="mt-12"><Title sub="Pedidos que llegaron por WhatsApp." action={<button onClick={() => setTab('pedidos')} className="btn btn-outline !py-2 !text-xs">Ver pedidos <Arrow /></button>}>Últimos pedidos</Title>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Pedido</Th><Th>Total</Th><Th>Estado</Th></tr></thead>
        <tbody>{pedidos.slice(0, 3).map((p) => <tr key={p.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{p.customerName}</td><td className="px-4 py-3 text-muted">{p.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td><td className="px-4 py-3">{money(p.total)}</td><td className="px-4 py-3"><Badge tone={p.status}>{PED_ST[p.status] || 'Nuevo'}</Badge></td></tr>)}</tbody></table></div>
    </div>
  </>
}

function MenuCrud({ menuMeta, setMenuMeta, ownerId, onNotice }) {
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
      const msg = 'No se pudo guardar el menú. Inténtalo de nuevo.'
      onNotice(msg, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function upload() {
    if (!pdfFile) return onNotice('Selecciona un archivo PDF.')
    setUploading(true)
    try {
      const r = await uploadPdf(pdfFile, { publicId: menuMeta?.pdfPublicId || undefined })
      setMenuMeta((m) => ({ ...(m || {}), pdfUrl: r.url, pdfName: r.name, pdfSource: 'cloudinary', pdfPublicId: r.publicId }))
      setDirty(true)
      setPdfFile(null)
      onNotice('Carta subida. Guarda el menú para publicarla.')
    } catch (e) {
      onNotice(e?.message || 'No se pudo subir la carta.')
    } finally {
      setUploading(false)
    }
  }

  async function removePdf() {
    if (!confirmDel('la carta en PDF')) return
    try {
      if (menuMeta?.id) await clearMenuPdf(ownerId, menuMeta.id)
      setMenuMeta((m) => ({ ...(m || {}), pdfUrl: '', pdfName: '', pdfSource: '', pdfPublicId: '' }))
      onNotice('Carta quitada del menú.')
    } catch (e) { onNotice(e.message) }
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
          {kitchenOpen ? 'La cocina está activa' : 'La cocina está cerrada'}
        </h2>
        <p className="mt-1 text-[11px] text-muted">
          {kitchenOpen
            ? 'El menú acepta pedidos normalmente.'
            : 'Los clientes no podrán realizar pedidos del menú del día.'}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={kitchenOpen}
        onClick={() => { setKitchenOpen((v) => !v); setDirty(true) }}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
          kitchenOpen
            ? 'border-ruby bg-ruby text-white'
            : 'border-line bg-cream text-muted'
        }`}
      >
        <span className={`h-2 w-2 rounded-full ${kitchenOpen ? 'bg-white' : 'bg-muted'}`} />
        {kitchenOpen ? 'Activada' : 'Desactivada'}
      </button>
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

function Pedidos({ pedidos, setEstado, remove, error }) {
  return <>
    <Title sub="Pedidos del menú del día enviados por WhatsApp.">Pedidos</Title>
    {error && <div className="mb-4"><Toast kind="error">{error}</Toast></div>}
    <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Pedido</Th><Th>Total</Th><Th>Entrega</Th><Th>Estado</Th><Th> </Th></tr></thead>
      <tbody>{pedidos.map((p) => <tr key={p.id} className="border-t border-line">
        <td className="px-4 py-3 font-semibold">
          {p.customerName}
          <span className="block text-[10px] font-normal text-muted">{p.code}</span>
          {p.clientPhone && <span className="block text-[10px] font-normal text-muted">{p.clientPhone}</span>}
        </td>
        <td className="px-4 py-3 text-muted">{p.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}<span className="block text-[10px]">{p.paymentMethod}</span></td>
        <td className="px-4 py-3">{money(p.total)}</td>
        <td className="px-4 py-3 text-muted">{p.deliveryTime || '-'}<span className="block text-[10px]">{p.address}</span></td>
        <td className="px-4 py-3"><StatusSelect value={p.status} options={PED_ST} onChange={(estado) => setEstado(p.id, estado)} /></td>
        <td className="whitespace-nowrap px-4 py-3">
          {p.clientPhone && <a
            aria-label={`Escribir por WhatsApp a ${p.clientPhone}`}
            title={`Escribir a ${p.clientPhone}`}
            href={waLinkTo(p.clientPhone, `Hola ${p.customerName}, te escribe Ruby Sazón sobre tu pedido ${p.code}.`)}
            target="_blank"
            rel="noreferrer"
            className="mr-3 inline-block text-ruby"
          ><FiMessageCircle /></a>}
          <button aria-label="Eliminar pedido" onClick={() => confirmDel('este pedido') && remove(p.id)} className="text-red-700"><FiTrash2 /></button>
        </td></tr>)}
        {!pedidos.length && <tr><td colSpan={6} className="p-8 text-center text-muted">Aún no hay pedidos.</td></tr>}</tbody></table></div>
  </>
}

function Reservas({ reservas, setEstado, remove }) {
  const norm = (s) => s === 'pending' ? 'pendiente' : s === 'confirmada' || s === 'completada' ? 'aceptada' : s
  return <>
    <Title sub="Cambia el estado: Aceptada (se realizará), Pendiente (solo cotizando) o Cancelada.">Reservas</Title>
    <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Servicio</Th><Th>Fecha y cantidad</Th><Th>Lugar</Th><Th>Estado</Th><Th> </Th></tr></thead>
      <tbody>{reservas.map((r) => {
        const estado = norm(r.status)
        return <tr key={r.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{r.clientName}</td><td className="px-4 py-3 text-muted">{r.service}</td><td className="px-4 py-3 text-muted">{fmtDate(r.date)} · {r.people || ''}</td><td className="px-4 py-3 text-muted">{r.place}</td>
          <td className="px-4 py-3"><div className="flex items-center gap-2"><Badge tone={estado}>{RES_ST[estado] || 'Pendiente'}</Badge><StatusSelect value={estado} options={RES_ST} onChange={(v) => setEstado(r.id, v)} /></div></td>
          <td className="whitespace-nowrap px-4 py-3"><a aria-label="Escribir por WhatsApp" href={`https://wa.me/${String(r.clientPhone || '').replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${r.clientName}, te escribe Ruby Sazón sobre tu solicitud.`)}`} target="_blank" rel="noreferrer" className="mr-3 inline-block text-ruby"><FiMessageCircle /></a>
            <button aria-label="Eliminar reserva" onClick={() => confirmDel('esta reserva') && remove(r.id)} className="text-red-700"><FiTrash2 /></button></td></tr>
      })}
        {!reservas.length && <tr><td colSpan={6} className="p-8 text-center text-muted">Aún no hay reservas.</td></tr>}</tbody></table></div>
  </>
}

function Metricas({ reservas, pedidos }) {
  const ingresos = pedidos.filter((p) => p.status !== 'cancelado').reduce((s, p) => s + Number(p.total || 0), 0)
  const total = reservas.length || 1
  const norm = (s) => s === 'pending' ? 'pendiente' : s === 'confirmada' || s === 'completada' ? 'aceptada' : s
  const aceptadas = reservas.filter((r) => norm(r.status) === 'aceptada').length
  const gaId = import.meta.env.VITE_GA_ID
  return <>
    <Title sub="Resumen de movimiento para medir qué tan rentable es el negocio.">Métricas</Title>
    <div className="grid gap-4 md:grid-cols-4">
      <Stat label="Ingresos por pedidos" value={money(ingresos)} sub="Sin contar cancelados" />
      <Stat label="Pedidos" value={pedidos.length} sub="Menú del día" />
      <Stat label="Reservas" value={reservas.length} sub="Solicitudes recibidas" />
      <Stat label="Tasa de aceptación" value={Math.round((aceptadas / total) * 100) + '%'} sub="Reservas aceptadas" />
    </div>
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

function EventosModule() {
  return <>
    <Title sub="Planificación y ejecución de eventos completos.">Eventos</Title>
    <div className="card p-8 md:p-10">
      <div className="mx-auto max-w-xl text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sage text-ruby"><FiFlag size={26} /></div>
        <h3 className="mt-5 font-serif text-2xl text-ruby">Implementación a futuro</h3>
        <p className="mt-3 text-sm text-muted">
          Este módulo permitirá crear eventos con pestañas y apartados propios. Requiere una tabla nueva en la base de datos,
          manejo de tareas por evento y seguimiento de ejecución.
        </p>
        <p className="mt-4 text-xs text-muted">
          Por el alcance de esta entrega se deja únicamente la vista, sin alta ni edición de datos.
        </p>
      </div>
    </div>
  </>
}

function InventarioModule() {
  const apartados = [
    { name: 'Insumos', icon: FiCoffee, text: 'Ingredientes y materias primas para la preparación diaria.' },
    { name: 'Equipamiento', icon: FiSettings, text: 'Herramientas, electrodomésticos y utensilios de cocina.' },
    { name: 'Mobiliario', icon: FiLayout, text: 'Mesas, sillas y elementos para vestir los eventos.' }
  ]
  return <>
    <Title sub="Vista general de los recursos del emprendimiento.">Inventario</Title>
    <div className="grid gap-5 md:grid-cols-3">
      {apartados.map(({ name, icon: Icon, text }) => (
        <section key={name} className="card flex flex-col p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-sage text-ruby"><Icon size={20} /></div>
            <h3 className="font-serif text-xl text-ruby">{name}</h3>
          </div>
          <p className="mt-4 text-sm text-muted">{text}</p>
          <div className="mt-6 flex-1 rounded-md border border-dashed border-line p-5 text-center">
            <p className="text-xs text-muted">Sin registros por ahora</p>
            <p className="mt-1 text-[11px] text-muted">Los elementos aparecerán aquí cuando se habilite la gestión.</p>
          </div>
        </section>
      ))}
    </div>
  </>
}
