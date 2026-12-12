import { useState } from 'react'
import { FiImage, FiTrash2, FiUpload } from 'react-icons/fi'
import { Modal } from './ui'
import { canDeleteAssets, cloudinaryStatus, deleteAsset, uploadImage } from '../services/cloudinary'
import { addMenuImage, removeMenuImage } from '../services/firestore'
import { makeId } from '../utils/menu'
import { cdnImage } from '../lib/data'

export default function AdminImages({ ownerId, menuMeta, setMenuMeta, onDirty, onNotice }) {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState(null)
  const status = cloudinaryStatus()
  const images = Array.isArray(menuMeta?.images) ? menuMeta.images : []

  async function upload() {
    if (!file) return onNotice('Selecciona una imagen.', 'error')
    setUploading(true)
    try {
      const r = await uploadImage(file)
      const image = { id: makeId(), url: r.url, publicId: r.publicId, name: r.name, type: 'image' }
      if (menuMeta?.id) await addMenuImage(ownerId, menuMeta.id, image)
      setMenuMeta((m) => ({ ...(m || {}), images: [...images, image] }))
      setFile(null)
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
          <p className="eyebrow !text-[9px]">Galería</p>
          <h2 className="mt-1 font-serif text-2xl text-ruby">Imágenes del menú</h2>
          <p className="mt-1 text-[11px] text-muted">JPG, JPEG, PNG o WEBP · máx. 5 MB.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-ruby bg-white px-4 py-2 text-xs font-semibold text-ruby transition hover:bg-blush">
            <FiUpload />
            <span className="max-w-[180px] truncate">{file ? file.name : 'Seleccionar imagen'}</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="sr-only"
              aria-label="Seleccionar imagen"
            />
          </label>
          <button type="button" className="btn btn-primary !py-2 !text-xs" onClick={upload} disabled={uploading || !status.configured}>
            <FiUpload /> {uploading ? 'Subiendo…' : 'Subir imagen'}
          </button>
        </div>
      </div>

      {!status.configured && (
        <p className="mt-3 rounded-md bg-rose-100 p-3 text-xs text-red-700">
          Faltan variables de Cloudinary: {status.missing.join(', ')}. Configúralas en Netlify y vuelve a desplegar.
        </p>
      )}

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
