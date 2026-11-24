import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function NotFound() {
  useDocumentTitle('Page not found')
  return (
    <div className="container page confirm">
      <p className="notfound__num">404</p>
      <h1>This page has faded away</h1>
      <p className="muted">The page you&apos;re looking for could not be found.</p>
      <Link to="/" className="btn">Back home</Link>
    </div>
  )
}
