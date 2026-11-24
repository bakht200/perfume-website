import { useState } from 'react'

// Phase 5: save to a Supabase `contact_messages` table (admin can read them).
export default function Contact() {
  const [sent, setSent] = useState(false)

  return (
    <div className="container page split split--top">
      <div>
        <h1>Contact us</h1>
        <p className="muted">We'd love to hear from you.</p>
        <p>Email: hello@shahlegacy.com<br />Phone: +00 000 0000000<br />Address: Your store address here</p>
      </div>
      {sent ? (
        <div className="card"><h3>Message sent</h3><p className="muted">Thank you — we'll reply soon.</p></div>
      ) : (
        <form className="form" onSubmit={(e) => { e.preventDefault(); setSent(true) }}>
          <input placeholder="Your name" required />
          <input type="email" placeholder="Email" required />
          <textarea placeholder="Message" rows="5" required />
          <button className="btn" type="submit">Send message</button>
        </form>
      )}
    </div>
  )
}
