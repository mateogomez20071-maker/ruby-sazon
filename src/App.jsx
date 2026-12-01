import { useEffect, useState } from 'react'
import { useRoute, go, OWNER_ID } from './lib/data'
import { Header, Footer } from './components/ui'
import { observeAuth, getUserData } from './services/auth'
import Home from './pages/Home'
import Menu from './pages/Menu'
import Reservas from './pages/Reservas'
import Login from './pages/Login'
import Admin from './pages/admin/Admin'

export default function App() {
  const route = useRoute()
  const [user, setUser] = useState(null)
  const [userData, setUserData] = useState(null)
  const [loadingAuth, setLoadingAuth] = useState(true)

  useEffect(() => {
    const unsubscribe = observeAuth(async (firebaseUser) => {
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
    return () => unsubscribe()
  }, [])

  if (loadingAuth) {
    return <div className="grid min-h-screen place-items-center bg-cream text-sm text-muted">Cargando…</div>
  }

  const isAdmin = route.startsWith('/admin')

  if (isAdmin && !user) {
    return <Login onLogin={() => go('/admin')} />
  }

  if (isAdmin && user) {
    const ownerId = OWNER_ID || user.uid
    const ownerWarning = OWNER_ID && user.uid !== OWNER_ID
      ? 'La cuenta iniciada no coincide con VITE_OWNER_ID. Los cambios podrían no guardarse ni verse en el sitio público.'
      : ''
    return <Admin ownerId={ownerId} sessionUid={user.uid} userName={userData?.name || user.email} onLogout={() => go('/')} ownerWarning={ownerWarning} />
  }

  const page = {
    '/': <Home />,
    '/menu': <Menu />,
    '/reservas': <Reservas />,
    '/login': <Login onLogin={() => go('/admin')} />
  }[route] || <Home />

  return <>
    <Header route={route} />
    <main>{page}</main>
    <Footer />
  </>
}
