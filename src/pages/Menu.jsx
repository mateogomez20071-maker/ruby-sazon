import { useEffect, useState } from 'react'
import { FiFileText, FiRefreshCw } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import PublicGallery from '../components/PublicGallery'
import PublicMenuBuilder from '../components/PublicMenuBuilder'
import { OWNER_ID, waLink } from '../lib/data'
import { getOwnerMenu } from '../services/firestore'

/* Los pasos sí llevan número: es una secuencia que el cliente sigue. */
const steps = [
  ['Elige tus opciones', 'Marca lo que quieres de cada categoría.'],
  ['Envía tu pedido', 'Llena tus datos y se abre WhatsApp con el mensaje listo.'],
  ['Ruby te confirma', 'Revisa tu pedido y coordina la entrega contigo.']
]

/* Mientras carga: siluetas de las categorías en lugar de categorías vacías. */
function MenuSkeleton() {
  return (
    <div className="mt-8 grid gap-5 md:grid-cols-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card animate-pulse p-5">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-lg bg-blush" />
            <span className="h-5 w-28 rounded bg-blush" />
          </div>
          {[0, 1, 2].map((j) => <div key={j} className="mt-4 h-12 rounded-lg bg-cream" />)}
        </div>
      ))}
    </div>
  )
}

export default function Menu() {
  const [menu, setMenu] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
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
  }, [attempt])

  return <>
    <section className="mx-auto max-w-6xl px-5 pb-6 pt-14">
      <h1 className="h1">Hoy se cocina con amor.</h1>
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
          <FiFileText /> Ver la carta completa
        </a>
      )}

      <PublicGallery images={menu?.images} />

      {/* Cómo pedir: antes del armador, para saber qué va a pasar */}
      <ol className="mb-10 grid gap-4 rounded-lg bg-sage p-5 md:grid-cols-3 md:gap-6 md:p-6" aria-label="Cómo pedir">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ruby text-xs font-semibold text-white" aria-hidden>{i + 1}</span>
            <span>
              <span className="block font-semibold text-ink">{t}</span>
              <span className="mt-0.5 block text-sm text-muted">{d}</span>
            </span>
          </li>
        ))}
      </ol>

      {loading && <><p className="sr-only" role="status">Cargando el menú de hoy…</p><MenuSkeleton /></>}

      {!loading && error && (
        <div className="card mx-auto max-w-xl p-7 text-center" role="alert">
          <h2 className="font-serif text-2xl text-ruby">No pudimos cargar el menú de hoy</h2>
          <p className="mt-2 text-sm text-muted">Puede ser la conexión. Vuelve a intentarlo, o pídele el menú a Ruby directamente por WhatsApp.</p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-outline"><FiRefreshCw aria-hidden /> Reintentar</button>
            <a href={waLink('Hola Ruby, ¿me compartes el menú de hoy?')} target="_blank" rel="noreferrer" className="btn btn-primary"><FaWhatsapp aria-hidden /> Pedir el menú por WhatsApp</a>
          </div>
        </div>
      )}

      {!loading && !error && <PublicMenuBuilder menu={menu} />}
    </section>

    <section className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs text-muted">Precios referenciales. Confirma ingredientes, alérgenos y disponibilidad antes de pedir.</p>
      <p className="mt-3 text-xs">
        ¿Prefieres hablar directo? <a className="font-semibold text-ruby hover:underline" href={waLink('Hola Ruby, quiero información sobre el menú.')} target="_blank" rel="noreferrer">Escríbenos por WhatsApp</a>
      </p>
    </section>
  </>
}
