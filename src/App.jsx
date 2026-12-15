import { lazy, Suspense, useEffect, useState } from 'react'
import { useRoute, go, OWNER_ID } from './lib/data'
import { Header, Footer, BottomNav } from './components/ui'
import Home from './pages/Home'

/*
 * Cada página se descarga solo cuando se visita. Así el Inicio abre
 * rápido sin cargar Firebase, que solo usan Menú, Reservas y el panel.
 */
const Menu = lazy(() => import('./pages/Menu'))
const Reservas = lazy(() => import('./pages/Reservas'))
const Login = lazy(() => import('./pages/Login'))
const Admin = lazy(() => import('./pages/admin/Admin'))

const Loading = () => (
  <div className="grid min-h-screen place-items-center bg-cream text-sm text-muted">Cargando…</div>
)

export default function App() {
  const route = useRoute()
  const [user, setUser] = useState(null)
  const [userData, setUserData] = useState(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const isAdmin = route.startsWith('/admin')

  /* La sesión solo se consulta al entrar al panel. */
  useEffect(() => {
    if (!isAdmin) return
    let unsubscribe = () => {}
    let cancelled = false
    import('./services/auth').then(({ observeAuth, getUserData }) => {
      if (cancelled) return
      unsubscribe = observeAuth(async (firebaseUser) => {
        setUser(firebaseUser)
        if (firebaseUser) {
          try {
            setUserData(await getUserData(firebaseUser.uid))
          } catch (e) {
            console.error(e)
            setUserData(null)
          }
        } else {
          setUserData(null)
        }
        setLoadingAuth(false)
      }, () => setLoadingAuth(false))
    }).catch((e) => {
      console.error(e)
      setLoadingAuth(false)
    })
    return () => { cancelled = true; unsubscribe() }
  }, [isAdmin])

  if (isAdmin) {
    if (loadingAuth) return <Loading />
    if (!user) {
      return <Suspense fallback={<Loading />}><Login onLogin={() => go('/admin')} /></Suspense>
    }
    const ownerId = OWNER_ID || user.uid
    const ownerWarning = OWNER_ID && user.uid !== OWNER_ID
      ? 'No se pudo verificar la configuración de la cuenta. Algunos cambios podrían no guardarse.'
      : ''
    return (
      <Suspense fallback={<Loading />}>
        <Admin ownerId={ownerId} userName={userData?.name || user.email} onLogout={() => go('/')} ownerWarning={ownerWarning} />
      </Suspense>
    )
  }

  /* El sitio público no espera a Firebase Auth para mostrarse. */
  const page = {
    '/': <Home />,
    '/menu': <Menu />,
    '/reservas': <Reservas />,
    '/login': <Login onLogin={() => go('/admin')} />
  }[route] || <Home />

  /* En el celular se deja espacio abajo para la barra de navegación fija. */
  return <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
    <Header route={route} />
    <main><Suspense fallback={<p className="p-10 text-center text-sm text-muted">Cargando…</p>}>{page}</Suspense></main>
    <Footer />
    <BottomNav route={route} />
  </div>
}
