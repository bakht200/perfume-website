import { useOutletContext } from 'react-router-dom'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { useBackend } from '../../lib/backend'
import { resetAllData, seedDemoData } from '../../services/adminService'
import { PageHead } from '../ui'

export default function Settings() {
  useDocumentTitle('Settings · Admin')
  const { showToast } = useOutletContext()

  return (
    <>
      <PageHead title="Settings" sub={useBackend ? 'Connected to the store database.' : 'Developer tools while the store runs in demo mode (browser storage).'} />
      <div className="a-grid a-grid--2">
        {!useBackend && (
          <>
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
          </>
        )}
        <section className="a-card a-card--wide">
          <h2>{useBackend ? 'Data and security' : 'Going live with Supabase'}</h2>
          {useBackend ? (
            <p className="muted">Products, orders and admin sign-in run on Supabase. Customers only see live products and their own orders, and every order change goes through the order rules in the database. Admins are the accounts whose <code>profiles.role</code> is <code>admin</code>.</p>
          ) : (
            <p className="muted">Add the Supabase keys to connect the store. Until then, products, orders and admin sign-in run in this browser only.</p>
          )}
        </section>
      </div>
    </>
  )
}
