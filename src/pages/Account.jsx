import { Link } from 'react-router-dom'

// Placeholder customer dashboard. Phase 5: profile, order history, addresses from Supabase.
export default function Account() {
  return (
    <div className="container page">
      <h1>My account</h1>
      <div className="grid grid--cards">
        <div className="card"><h3>Profile</h3><p className="muted">Name, email and password (coming with Supabase Auth).</p></div>
        <div className="card"><h3>Orders</h3><p className="muted">Your order history will appear here.</p></div>
        <div className="card"><h3>Addresses</h3><p className="muted">Saved shipping addresses.</p></div>
        <div className="card"><h3>Wishlist</h3><Link to="/wishlist" className="btn btn--small">View wishlist</Link></div>
      </div>
      <p><Link to="/sign-in" className="link-btn">Sign in / switch account</Link></p>
    </div>
  )
}
