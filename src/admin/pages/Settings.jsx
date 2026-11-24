import { useOutletContext } from 'react-router-dom'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { resetAllData, seedDemoData } from '../../services/adminService'
import { PageHead } from '../ui'

export default function Settings() {
  useDocumentTitle('Settings · Admin')
  const { showToast } = useOutletContext()

  return (
    <>
      <PageHead title="Settings" sub="Developer tools while the store runs on browser storage." />
      <div className="a-grid a-grid--2">
        <section className="a-card">
          <h2>Demo data</h2>
          <p className="muted">Adds sample orders and custom perfume requests so you can explore the dashboard. Existing data is kept.</p>
          <button type="button" className="btn btn--small" onClick={async () => { await seedDemoData(); showToast('Demo data added') }}>Load demo data</button>
        </section>
        <section className="a-card">
          <h2>Reset store</h2>
          <p className="muted">Deletes all orders and custom requests and restores the original product catalogue. This only affects this browser.</p>
          <button type="button" className="btn btn--outline btn--danger btn--small" onClick={async () => {
            if (!window.confirm('Reset all store data in this browser?')) return
            await resetAllData()
            showToast('Store data reset')
          }}>Reset all data</button>
        </section>
        <section className="a-card a-card--wide">
          <h2>Going live with Supabase</h2>
          <p className="muted">Products, orders, custom requests and admin sign-in all go through <code>src/services/*</code>. When Supabase is connected, only those files change — add Row Level Security so only users with the admin role can read orders and edit products, and move image uploads to Supabase Storage.</p>
        </section>
      </div>
    </>
  )
}
