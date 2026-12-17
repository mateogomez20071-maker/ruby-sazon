import { useState } from 'react'
import { FaWhatsapp } from 'react-icons/fa'
import { FiCheck } from 'react-icons/fi'
import { Arrow, Field, Spinner, Toast } from '../components/ui'
import { OWNER_ID, waLink, normalizePhone, COUNTRY_CODES, todayLocal, onlyDigits, onlyName, openWhatsApp, loadCustomer, saveCustomer, forgetCustomer } from '../lib/data'
import { createBooking } from '../services/firestore'

const init = {
  nombre: '', countryCode: '57', whatsapp: '', correo: '', servicio: 'Cocina para eventos',
  fecha: '', hora: '', personas: '', lugar: '', idea: ''
}
/* Precarga nombre, país, WhatsApp y correo usados antes en este teléfono. */
function savedForm() {
  const c = loadCustomer()
  if (!c) return init
  const countryCode = COUNTRY_CODES.some((x) => x.code === c.countryCode) ? c.countryCode : '57'
  return { ...init, nombre: c.name || '', countryCode, whatsapp: c.phone || '', correo: c.email || '' }
}

const required = ['nombre', 'whatsapp', 'servicio', 'fecha', 'hora', 'personas', 'lugar']
const horas = ['8:00 a. m.', '10:00 a. m.', '12:00 m.', '2:00 p. m.', '4:00 p. m.', '6:00 p. m.', '8:00 p. m.']
const servicios = ['Cocina para eventos', 'Alquiler de mobiliario', 'Evento completo (cocina + mobiliario)']

const mensaje = (f, code = '') => [
  'Hola Ruby, quiero reservar:',
  `• Código: ${code || ''}`,
  `• Nombre: ${f.nombre}`,
  `• Número: ${f.whatsapp}`,
  `• Correo: ${f.correo || 'No indicado'}`,
  `• Servicio: ${f.servicio}`,
  `• Fecha: ${f.fecha}`,
  `• Hora: ${f.hora}`,
  `• Personas: ${f.personas}`,
  `• Lugar: ${f.lugar}`,
  ...(f.idea ? [`• Nota: ${f.idea}`] : [])
].join('\n')

export default function Reservas() {
  const [form, setForm] = useState(savedForm)
  const [remembered, setRemembered] = useState(() => !!loadCustomer()?.name)
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')

  /* Limpia lo que no corresponde a cada campo mientras se escribe. */
  const digitsFor = (code) => COUNTRY_CODES.find((c) => c.code === code)?.digits || 12
  const clean = {
    nombre: (v) => onlyName(v, 100),
    whatsapp: (v) => onlyDigits(v, digitsFor(form.countryCode)),
    personas: (v) => onlyDigits(v, 4).replace(/^0+/, ''),
    correo: (v) => v.replace(/\s/g, '').slice(0, 120),
    lugar: (v) => v.slice(0, 150),
    idea: (v) => v.slice(0, 1000)
  }
  const set = (k) => (e) => {
    const value = clean[k] ? clean[k](e.target.value) : e.target.value
    setForm((f) => ({
      ...f,
      [k]: value,
      /* Al cambiar de país se recorta el número a sus dígitos. */
      ...(k === 'countryCode' ? { whatsapp: onlyDigits(f.whatsapp, digitsFor(value)) } : {})
    }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: '' }))
  }
  const p = (k) => ({
    id: k, name: k, value: form[k], onChange: set(k),
    className: 'input' + (errors[k] ? ' !border-red-600' : ''),
    'aria-invalid': !!errors[k], 'aria-describedby': errors[k] ? k + '-e' : undefined
  })

  async function submit(e) {
    e.preventDefault()
    const er = {}
    required.forEach((k) => { if (!String(form[k]).trim()) er[k] = 'Este campo es obligatorio.' })
    if (!er.nombre && form.nombre.trim().length < 3) er.nombre = 'Escribe tu nombre completo.'
    if (!er.fecha && form.fecha < todayLocal()) er.fecha = 'La fecha no puede ser anterior a hoy.'
    if (!er.lugar && form.lugar.trim().length < 3) er.lugar = 'Escribe la ciudad o dirección.'
    const country = COUNTRY_CODES.find((c) => c.code === form.countryCode)
    const fullPhone = normalizePhone(form.whatsapp, form.countryCode)
    if (!er.whatsapp && (!country || fullPhone.length !== country.code.length + country.digits)) {
      er.whatsapp = 'Revisa el número: debe tener la cantidad de dígitos del país seleccionado.'
    }
    if (form.correo && !/^\S+@\S+\.\S+$/.test(form.correo)) er.correo = 'Revisa el formato: nombre@correo.com'
    if (!er.personas && (Number(form.personas) < 1 || Number(form.personas) > 2000)) er.personas = 'Indica entre 1 y 2000 personas.'
    setErrors(er)
    if (Object.keys(er).length) { document.getElementById(Object.keys(er)[0])?.focus(); return }

    setLoading(true)
    setFormError('')
    saveCustomer({ name: form.nombre.trim(), phone: form.whatsapp, countryCode: form.countryCode, email: form.correo })
    setRemembered(true)
    const cleanForm = { ...form, whatsapp: normalizePhone(form.whatsapp, form.countryCode) }
    try {
      if (!OWNER_ID) throw new Error('Sin configuración de reservas')
      const booking = await createBooking(OWNER_ID, cleanForm)
      const withCode = { ...cleanForm, code: booking.id.slice(-6) }
      setSent(withCode)
      openWhatsApp(waLink(mensaje(withCode, booking.id.slice(-6))))
    } catch (error) {
      /* Si no se pudo guardar, la solicitud sale igual por WhatsApp: Ruby no la pierde. */
      console.error('No se pudo guardar la reserva:', error)
      const offline = { ...cleanForm, code: '', offline: true }
      setSent(offline)
      openWhatsApp(waLink(mensaje(offline)))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-5 py-14">
      <h1 className="h1 mt-5">Tu ocasión merece<br />un sazón especial.</h1>
      <p className="mt-6 text-muted">Cuéntanos qué necesitas. Diseñaremos una propuesta a la medida de tu celebración.</p>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1fr_300px]">
        <form onSubmit={submit} noValidate className="card p-6 md:p-8">
          <ol className="flex gap-4 bg-sage px-4 py-2.5 text-xs font-semibold">
            <li className={sent ? 'text-muted' : 'text-ruby'}>01 Tu solicitud</li><li aria-hidden>/</li>
            <li className={sent ? 'text-ruby' : 'text-muted'}>02 Confirmación con Ruby</li>
          </ol>
          {sent ? (
            <div className="py-10 text-center" role="status">
              <h2 className="font-serif text-3xl text-ruby">¡Gracias, {sent.nombre.split(' ')[0]}!</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
                {sent.offline
                  ? <>Abrimos WhatsApp con tu solicitud. No pudimos guardarla en nuestro sistema, pero Ruby la recibe igual por WhatsApp: solo envía el mensaje.</>
                  : <>Abrimos WhatsApp con tu solicitud <strong>#{sent.code}</strong>. Si no se abrió, puedes reenviarla. Ruby te confirmará disponibilidad y cotización.</>}
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <a href={waLink(mensaje(sent, sent.code))} target="_blank" rel="noreferrer" className="btn btn-primary"><FaWhatsapp /> Reenviar por WhatsApp</a>
                <button type="button" onClick={() => { setSent(null); setForm(savedForm()) }} className="btn btn-outline">Hacer otra solicitud</button>
              </div>
            </div>
          ) : <>
            <h2 className="mt-6 font-serif text-3xl text-ruby">Cuéntanos tu idea</h2>
            <p className="mt-2 text-xs text-muted">Los campos con * son obligatorios.</p>
            {formError && <div className="mt-4"><Toast kind="error">{formError}</Toast></div>}
            <fieldset className="mt-6">
              <legend className="flex w-full flex-wrap items-baseline justify-between gap-2 font-serif text-xl text-ruby">
                Tus datos
                {remembered && (
                  <button type="button" onClick={() => { forgetCustomer(); setRemembered(false); setForm((f) => ({ ...f, nombre: '', whatsapp: '', correo: '', countryCode: '57' })) }} className="font-sans text-xs font-semibold text-muted underline underline-offset-2 hover:text-ruby">
                    ¿No eres {form.nombre.split(' ')[0] || 'tú'}? Borrar mis datos
                  </button>
                )}
              </legend>
              {remembered && <p className="mt-1 text-xs text-muted">Usamos los datos de tu última solicitud en este teléfono.</p>}
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Field id="nombre" label="Nombre completo" req error={errors.nombre}><input {...p('nombre')} placeholder="¿Cómo te llamas?" autoComplete="name" maxLength={100} /></Field>
              <Field id="countryCode" label="País / indicativo" req>
                <select {...p('countryCode')}>
                  {COUNTRY_CODES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </Field>
              <Field id="whatsapp" label="WhatsApp" req error={errors.whatsapp}><input {...p('whatsapp')} type="tel" inputMode="numeric" placeholder="Sin indicativo, ej. 3001234567" autoComplete="tel-national" maxLength={digitsFor(form.countryCode)} /></Field>
              <Field id="correo" label="Correo electrónico (opcional)" error={errors.correo}><input {...p('correo')} type="email" inputMode="email" placeholder="tu@correo.com" autoComplete="email" maxLength={120} /></Field>
            </div>
            <p className="mt-3 text-xs text-muted">El indicativo del país se agrega automáticamente a tu número.</p>
            </fieldset>

            <fieldset className="mt-8 border-t border-line pt-6">
              <legend className="float-left mb-4 w-full font-serif text-xl text-ruby">Tu evento</legend>
            <div className="clear-left grid gap-5 sm:grid-cols-2">
              <Field id="servicio" label="Servicio" req error={errors.servicio}><select {...p('servicio')}>{servicios.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field id="fecha" label="Fecha del evento" req error={errors.fecha}><input {...p('fecha')} type="date" min={todayLocal()} /></Field>
              <Field id="hora" label="Horario aproximado" req error={errors.hora}><select {...p('hora')}><option value="">Selecciona una hora</option>{horas.map((h) => <option key={h}>{h}</option>)}</select></Field>
              <Field id="personas" label="Número de personas" req error={errors.personas}><input {...p('personas')} type="text" inputMode="numeric" placeholder="Ej. 50" maxLength={4} /></Field>
              <Field id="lugar" label="Lugar del evento" req error={errors.lugar}><input {...p('lugar')} placeholder="Ciudad o dirección" maxLength={150} autoComplete="street-address" /></Field>
            </div>
            <div className="mt-5"><Field id="idea" label="¿Qué tienes en mente?"><textarea {...p('idea')} rows={3} maxLength={1000} placeholder="Tipo de celebración, platos favoritos, mobiliario o necesidades alimentarias…" /><span className="mt-1 block text-right text-xs text-muted">{form.idea.length}/1000</span></Field></div>
            </fieldset>
            <p className="mt-5 text-xs text-muted">Al continuar, autorizas que Ruby Sazón te contacte para atender esta solicitud.</p>
            <button type="submit" disabled={loading} className="btn btn-primary mt-3 w-full">
              {loading ? <><Spinner /> Enviando…</> : <>Continuar por WhatsApp <Arrow /></>}
            </button>
            <p className="mt-3 text-xs text-muted">Esta solicitud no confirma la reserva. Ruby te enviará disponibilidad y cotización.</p>
          </>}
        </form>

        <aside className="bg-sage p-6">
          <h2 className="font-serif text-3xl text-ruby">Cada detalle cuenta.</h2>
          <p className="mt-4 text-sm">Desde un almuerzo especial hasta un gran evento. Te acompaño a elegir el menú y a organizar la mesa.</p>
          <ul className="mt-5 space-y-3 text-sm">{['Cocina criolla para eventos', 'Opciones para grandes grupos', 'Mesas, sillas y mobiliario'].map((t) => <li key={t} className="flex items-center gap-3"><FiCheck className="shrink-0 text-ruby" aria-hidden />{t}</li>)}</ul>
          <p className="mt-6 text-sm font-semibold text-ruby">¿Prefieres conversar primero?</p>
          <a href={waLink('Hola Ruby, quiero conversar sobre mi evento.')} target="_blank" rel="noreferrer" className="btn btn-outline mt-3 w-full">Escríbenos por WhatsApp</a>
          <p className="mt-4 text-xs text-muted">Revisaremos contigo fecha, ubicación y número de invitados antes de confirmar.</p>
        </aside>
      </div>
    </section>
  )
}
