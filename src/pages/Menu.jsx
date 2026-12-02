import { useEffect, useState } from 'react'
import { FiFileText } from 'react-icons/fi'
import { Toast } from '../components/ui'
import PublicGallery from '../components/PublicGallery'
import PublicMenuBuilder from '../components/PublicMenuBuilder'
import { OWNER_ID, waLink } from '../lib/data'
import { getOwnerMenu } from '../services/firestore'

const steps = [
  ['01', 'Elige tus opciones', 'Encuentra tu combinación en el menú de hoy.'],
  ['02', 'Confirma tu pedido', 'Envíanos tu selección por WhatsApp.'],
  ['03', 'Recibe la confirmación', 'Ruby revisa tu pedido y coordina la entrega.']
]

export default function Menu() {
  const [menu, setMenu] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      if (!OWNER_ID) {
        setError('No se pudo cargar el menú. Inténtalo más tarde.')
        setLoading(false)
        return
      }
      try {
        const data = await getOwnerMenu(OWNER_ID)
        if (active) setMenu(data)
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
      {menu?.pdfUrl && (
        <a
          href={menu.pdfUrl}
          target="_blank"
          rel="noreferrer"
          className="btn btn-outline mb-8 !text-xs"
        >
          <FiFileText /> Ver menú completo en PDF
        </a>
      )}

      <PublicGallery images={menu?.images} />

      {loading && <p className="card p-8 text-center text-muted">Cargando el menú…</p>}
      {error && <div className="max-w-xl"><Toast kind="error">{error}</Toast></div>}

      <PublicMenuBuilder menu={menu} />
    </section>

    <section className="bg-sage">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
        {steps.map(([n, t, d]) => <div key={n}><p className="text-[10px] font-semibold text-ruby">{n}</p><h3 className="mt-2 font-serif text-2xl text-ruby">{t}</h3><p className="mt-2 text-xs text-muted">{d}</p></div>)}
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-[11px] text-muted">Precios referenciales. Confirma ingredientes, alérgenos y disponibilidad antes de pedir.</p>
      <p className="mt-3 text-[11px]">
        ¿Prefieres hablar directo? <a className="font-semibold text-ruby hover:underline" href={waLink('Hola Ruby, quiero información sobre el menú.')} target="_blank" rel="noreferrer">Escríbenos por WhatsApp</a>
      </p>
    </section>
  </>
}
