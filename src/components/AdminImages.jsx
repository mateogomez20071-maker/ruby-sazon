import { useState } from 'react'
import { FiImage, FiTrash2, FiUpload } from 'react-icons/fi'
import { Modal, Spinner } from './ui'
import { canDeleteAssets, cloudinaryStatus, deleteAsset, uploadImage } from '../services/cloudinary'
import { addMenuImage, removeMenuImage } from '../services/firestore'
import { makeId } from '../utils/menu'
import { cdnImage } from '../lib/data'

export default function AdminImages({ ownerId, menuMeta, setMenuMeta, onDirty, onNotice }) {
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState(null)
  const status = cloudinaryStatus()
  const images = Array.isArray(menuMeta?.images) ? menuMeta.images : []

  /* Se sube apenas se elige la imagen. */
  async function upload(file) {
    if (!file) return
    setUploading(true)
    try {
      const r = await uploadImage(file)
      const image = { id: makeId(), url: r.url, publicId: r.publicId, name: r.name, type: 'image' }
      if (menuMeta?.id) await addMenuImage(ownerId, menuMeta.id, image)
      setMenuMeta((m) => ({ ...(m || {}), images: [...images, image] }))
      onDirty()
      onNotice('Imagen subida correctamente.')
    } catch (e) {
      onNotice(e?.message || 'No se pudo subir la imagen.', 'error')
    } finally {
      setUploading(false)
    }
  }

  async function remove() {
    if (!pending) return
    const image = pending
    setPending(null)
    try {
      if (image.publicId && canDeleteAssets()) {
        try { await deleteAsset(image.publicId, 'image') } catch { /* solo referencia */ }
      }
      if (menuMeta?.id) await removeMenuImage(ownerId, menuMeta.id, image)
      setMenuMeta((m) => ({ ...(m || {}), images: images.filter((i) => i.id !== image.id) }))
      onDirty()
      onNotice('Imagen eliminada.')
    } catch (e) {
      onNotice(e?.message || 'No se pudo eliminar la imagen.', 'error')
    }
  }

  return (
    <section className="card mt-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-ruby">Imágenes del menú</h2>
          <p className="mt-1 text-[11px] text-muted">JPG, JPEG, PNG o WEBP · máx. 5 MB.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md bg-ruby px-4 py-2 text-xs font-semibold text-white transition hover:bg-ruby-dark focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ruby ${uploading || !status.configured ? 'pointer-events-none opacity-60' : ''}`}>
            {uploading ? <Spinner /> : <FiUpload aria-hidden />}
            {uploading ? 'Subiendo imagen…' : 'Agregar imagen'}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              disabled={uploading || !status.configured}
              onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }}
              className="sr-only"
            />
          </label>
        </div>
      </div>


      {images.length === 0 ? (
        <p className="mt-4 rounded-md bg-cream p-5 text-center text-xs text-muted">Todavía no hay imágenes en el menú.</p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-3 md:grid-cols-4">
          {images.map((image) => (
            <div key={image.id} className="card overflow-hidden">
              <img src={cdnImage(image.url, 500)} loading="lazy" alt={image.name || 'Imagen del menú'} className="aspect-[4/3] w-full object-cover" />
              <div className="flex items-center justify-between gap-2 p-3">
                <span className="min-w-0 truncate text-[11px] text-muted">{image.name}</span>
                <button type="button" aria-label="Eliminar imagen" onClick={() => setPending(image)} className="text-red-700"><FiTrash2 /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pending && (
        <Modal title="Eliminar imagen" onClose={() => setPending(null)}>
          <p className="text-sm text-muted">¿Seguro que quieres eliminar esta imagen?</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setPending(null)}>Cancelar</button>
            <button type="button" className="btn btn-danger" onClick={remove}><FiTrash2 /> Eliminar</button>
          </div>
        </Modal>
      )}
    </section>
  )
}
