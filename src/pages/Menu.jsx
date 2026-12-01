import { useEffect, useState } from 'react'
import { Arrow, Photo, Toast } from '../components/ui'
import PedidoModal from '../components/PedidoModal'
import { money, OWNER_ID, waLink } from '../lib/data'
import { getOwnerMenu } from '../services/firestore'

const steps = [
  ['01', 'Elige tu plato', 'Encuentra tu antojo en el menú de hoy.'],
  ['02', 'Confirma tus datos', 'Nombre, dirección, hora y medio de pago.'],
  ['03', 'Recibe la confirmación', 'Ruby revisa tu pedido por WhatsApp y coordina la entrega.']
]

function toDish(item, index) {
  return {
    id: item.id || `dish-${index}`,
    tag: item.tag || item.category || 'Del día',
    name: item.name || 'Plato',
    desc: item.description || item.desc || '',
    meta: item.category || item.meta || '',
    price: Number(item.price || 0),
    active: item.available !== false && item.active !== false,
    img: item.imageUrl || item.img || ''
  }
}

export default function Menu() {
  const [dishes, setDishes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pedir, setPedir] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      if (!OWNER_ID) {
        setError('Falta configurar VITE_OWNER_ID en el entorno.')
        setLoading(false)
        return
      }
      try {
        const menu = await getOwnerMenu(OWNER_ID)
        if (active) setDishes((menu?.items || []).map(toDish).filter((d) => d.active))
      } catch (e) {
        console.error(e)
        if (active) setError('No pudimos cargar el menú. Inténtalo de nuevo más tarde.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  return <>
    <section className="mx-auto max-w-6xl px-5 pb-6 pt-14">
      <p className="eyebrow">De nuestra cocina oculta a tu mesa</p>
      <h1 className="h1 mt-5">Hoy se cocina con amor.</h1>
      <p className="mt-6 text-muted">Recetas criollas, ingredientes frescos y ese sazón que te hace volver.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3 text-xs">
        <span className="rounded-full bg-sage px-3 py-1.5 font-semibold">Recién preparado · Bajo pedido</span>
        <span className="text-muted">Consulta disponibilidad y horario de entrega por WhatsApp.</span>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 pb-14 pt-6">
      {loading && <p className="card p-8 text-center text-muted">Cargando el menú…</p>}
      {error && <div className="max-w-xl"><Toast kind="error">{error}</Toast></div>}
      {!loading && !error && dishes.length === 0 && (
        <p className="card p-8 text-center text-muted">Hoy aún no hay platos publicados. ¡Escríbenos por WhatsApp!</p>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        {dishes.map((d) => (
          <article key={d.id} className="card flex flex-col overflow-hidden">
            <Photo src={d.img} alt={d.name} className="aspect-[4/3] w-full" />
            <div className="flex flex-1 flex-col p-5">
              <p className="eyebrow !text-[9px]">{d.tag}</p>
              <h2 className="mt-3 font-serif text-2xl text-ruby">{d.name}</h2>
              <p className="mt-2 text-sm text-muted">{d.desc}</p>
              <p className="mt-3 text-[11px] text-muted">{d.meta}</p>
              <div className="mt-auto flex items-center justify-between pt-5">
                <span className="font-serif text-xl text-ruby">{money(d.price)}</span>
                <button onClick={() => setPedir(d)} className="btn btn-primary !px-4 !py-2 !text-xs">Pedir <Arrow /></button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-4 text-[11px] text-muted">Precios referenciales. Confirma ingredientes, alérgenos y disponibilidad antes de pedir.</p>
      <p className="mt-3 text-[11px]">
        ¿Prefieres hablar directo? <a className="font-semibold text-ruby hover:underline" href={waLink('Hola Ruby, quiero información sobre el menú.')} target="_blank" rel="noreferrer">Escríbenos por WhatsApp</a>
      </p>
    </section>

    <section className="bg-sage">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
        {steps.map(([n, t, d]) => <div key={n}><p className="text-[10px] font-semibold text-ruby">{n}</p><h3 className="mt-2 font-serif text-2xl text-ruby">{t}</h3><p className="mt-2 text-xs text-muted">{d}</p></div>)}
      </div>
    </section>

    {pedir && <PedidoModal dish={pedir} ownerId={OWNER_ID} onClose={() => setPedir(null)} />}
  </>
}
