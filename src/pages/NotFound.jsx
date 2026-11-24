import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="container page center">
      <h1>404</h1>
      <p className="muted">This page could not be found.</p>
      <Link to="/" className="btn">Back home</Link>
    </div>
  )
}
