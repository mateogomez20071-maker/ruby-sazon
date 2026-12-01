import { useState } from 'react'
import { FiEye, FiEyeOff } from 'react-icons/fi'
import { Arrow, Field, Spinner, Toast } from '../components/ui'
import { loginUser } from '../services/auth'

export default function Login({ onLogin }) {
  const [f, setF] = useState({ email: '', pass: '' })
  const [err, setErr] = useState({})
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const er = {}
    if (!f.email.trim()) er.email = 'Escribe tu correo de administración.'
    else if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Revisa el formato del correo.'
    if (!f.pass) er.pass = 'Escribe tu contraseña.'
    setErr(er)
    if (Object.keys(er).length) return

    setLoading(true)
    try {
      await loginUser(f.email.trim(), f.pass)
      onLogin()
    } catch (error) {
      const codes = {
        'auth/invalid-credential': 'Correo o contraseña incorrectos. Inténtalo de nuevo.',
        'auth/user-not-found': 'Correo o contraseña incorrectos. Inténtalo de nuevo.',
        'auth/wrong-password': 'Correo o contraseña incorrectos. Inténtalo de nuevo.',
        'auth/invalid-email': 'Revisa el formato del correo.',
        'auth/too-many-requests': 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
      }
      setErr({ form: codes[error.code] || 'No se pudo ingresar. Inténtalo de nuevo.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto flex min-h-[70vh] max-w-6xl items-center justify-center px-5 py-14">
      <div className="w-full max-w-md">
        <p className="mb-6 text-center font-serif text-2xl leading-snug text-ruby">Detrás de cada gran sabor, hay una gran gestión.</p>
        <form onSubmit={submit} noValidate className="card p-7 md:p-8">
          <p className="eyebrow !text-[9px]">Bienvenida de nuevo</p>
          <h1 className="mt-3 font-serif text-3xl text-ruby">Ingresa a tu cocina.</h1>
          <p className="mt-2 text-xs text-muted">Accede para organizar el día de Ruby Sazón.</p>
          {err.form && <div className="mt-4"><Toast kind="error">{err.form}</Toast></div>}
          <div className="mt-5 space-y-4">
            <Field id="email" label="Correo electrónico" error={err.email}>
              <input id="email" type="email" autoFocus autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Tu correo de administración" className="input" aria-invalid={!!err.email} />
            </Field>
            <Field id="pass" label="Contraseña" error={err.pass}>
              <div className="relative">
                <input id="pass" type={show ? 'text' : 'password'} autoComplete="current-password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} placeholder="••••••••" className="input pr-10" aria-invalid={!!err.pass} />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ruby">{show ? <FiEyeOff /> : <FiEye />}</button>
              </div>
            </Field>
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary mt-5 w-full">
            {loading ? <><Spinner /> Ingresando…</> : <>Ingresar al panel <Arrow /></>}
          </button>
          <a href="#/" className="btn btn-outline mt-3 w-full">Volver al inicio</a>
          <p className="mt-4 text-[11px] text-muted">Espacio privado · Solo administración.</p>
        </form>
      </div>
    </section>
  )
}
