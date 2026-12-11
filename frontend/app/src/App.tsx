import { Link } from './Link'
import { useLocation } from './navigation'
import { Home, Results } from './search'

export default function App() {
  const location = useLocation()
  const { pathname: path } = new URL(location, window.location.origin)
  if (path === '/') return <Home staff={false} signOut={() => {}} />
  if (path === '/search') return <Results location={location} staff={false} />
  return <main className="empty"><h1>Page not found</h1><Link className="button" href="/">Back to search</Link></main>
}
