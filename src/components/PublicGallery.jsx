import { useRef, useState } from 'react'
import { FiImage, FiX } from 'react-icons/fi'
import { useEscape, useFocusTrap } from './ui'
import { cdnImage } from '../lib/data'

const urlOf = (image) => {
  if (typeof image === 'string') return image
  return image?.url || image?.secure_url || image?.src || ''
}

const nameOf = (image, i) =>
  typeof image === 'string' ? `Imagen ${i + 1}` : image?.name || `Imagen ${i + 1}`

export default function PublicGallery({ images }) {
  const [selected, setSelected] = useState(null)
  const list = (Array.isArray(images) ? images : [])
    .map((image, i) => ({ url: urlOf(image), name: nameOf(image, i) }))
    .filter((image) => image.url)

  if (!list.length) return null

  return (
    <section className="mb-12" aria-label="Imágenes del menú">
      <div className="mb-4 flex items-center gap-2 text-ruby">
        <FiImage />
        <h2 className="font-serif text-2xl">Imágenes del menú</h2>
      </div>
      <div className={`grid gap-4 ${list.length === 1 ? 'max-w-xl' : 'md:grid-cols-3'}`}>
        {list.map((image, i) => (
          <button
            key={`${image.url}-${i}`}
            type="button"
            onClick={() => setSelected(image)}
            className="card overflow-hidden text-left transition hover:shadow-lg"
            aria-label={`Ampliar ${image.name}`}
          >
            <img src={cdnImage(image.url, 800)} alt={image.name} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
          </button>
        ))}
      </div>

      {selected && <Lightbox image={selected} onClose={() => setSelected(null)} />}
    </section>
  )
}

function Lightbox({ image, onClose }) {
  useEscape(onClose)
  const ref = useRef(null)
  useFocusTrap(ref)
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4 outline-none"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={image.name}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar"
        className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
      ><FiX size={22} /></button>
      <img src={cdnImage(image.url, 1600)} alt={image.name} className="max-h-[80vh] max-w-full rounded-lg object-contain" />
      <p className="mt-3 text-xs text-white/80">{image.name}</p>
    </div>
  )
}
