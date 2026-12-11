import { Reader } from './reader'
import { Link } from './Link'
import { useLocation } from './navigation'
import { Home, Results } from './search'

export default function App() {
  const location = useLocation()
  const { pathname: path, searchParams: params } = new URL(location, window.location.origin)
  if (path === '/') return <Home staff={false} signOut={() => {}} />
  if (path === '/search') return <Results location={location} staff={false} />
  const paper = path.match(/^\/paper\/([\w.-]+)$/)
  if (paper) return <Reader id={paper[1]} key={paper[1]} params={params} staff={false} />
  return <main className="empty"><h1>Page not found</h1><Link className="button" href="/">Back to search</Link></main>
}
