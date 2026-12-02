import { Fragment, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import Receipt from '../../components/receipt/Receipt'
import { useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { getOrders, markReceiptsPrinted } from '../../services/orderService'
import { Empty, Filters, PageHead, Skeleton } from '../ui'

// /admin/receipts?ids=SL-1,SL-2&type=receipt|slip&layout=pages|compact
// Print one receipt, or a whole dispatch batch. "Save as PDF" works from the print dialog too.
export default function Receipts() {
  const [params, setParams] = useSearchParams()
  const { showToast } = useOutletContext()
  const [version, setVersion] = useState(0)

  const ids = [...new Set((params.get('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean))]
  const type = params.get('type') === 'slip' ? 'slip' : 'receipt'
  const layout = params.get('layout') === 'compact' ? 'compact' : 'pages'
  const set = (key, value) => setParams((p) => { const n = new URLSearchParams(p); n.set(key, value); return n }, { replace: true })

  const { data, loading } = useAsync(() => getOrders(), [version])
  const orders = ids.map((id) => data?.find((o) => o.id === id)).filter(Boolean)
  const missing = data ? ids.filter((id) => !data.some((o) => o.id === id)) : []
  const unprinted = orders.filter((o) => !o.receiptPrintedAt)

  useDocumentTitle(orders.length === 1 ? `${type === 'slip' ? 'Packing slip' : 'Receipt'} ${orders[0].id}` : `${type === 'slip' ? 'Packing slips' : 'Receipts'} (${orders.length})`)

  const markPrinted = async () => {
    await markReceiptsPrinted(orders.map((o) => o.id))
    showToast(`${orders.length} receipt${orders.length === 1 ? '' : 's'} marked as printed`)
    setVersion((v) => v + 1)
  }

  return (
    <>
      <div className="no-print">
        <PageHead
          title={type === 'slip' ? 'Packing slips' : 'Receipts'}
          sub={orders.length ? `${orders.length} order${orders.length === 1 ? '' : 's'} ready to print` : 'Nothing to print yet.'}
          back={{ to: '/admin/orders', label: 'Orders' }}
        />

        <div className="rcp__bar">
          <Filters value={type} onChange={(v) => set('type', v)} items={[{ id: 'receipt', label: 'Receipt (with prices)' }, { id: 'slip', label: 'Packing slip (no prices)' }]} />
          {orders.length > 1 && (
            <Filters value={layout} onChange={(v) => set('layout', v)} items={[{ id: 'pages', label: 'One per page' }, { id: 'compact', label: 'Save paper' }]} />
          )}
          <span className="rcp__spacer" />
          <button type="button" className="btn btn--small" disabled={!orders.length} onClick={() => window.print()}>
            <Icon name="printer" size={15} /> Print{orders.length > 1 ? ` all ${orders.length}` : ''}
          </button>
        </div>
        <p className="rcp__hint">Put the receipt inside the parcel before handing it to the courier. To keep a digital copy, choose “Save as PDF” as the printer.</p>

        {type === 'receipt' && unprinted.length > 0 && (
          <div className="rcp__printed">
            <p>After printing, mark {unprinted.length === 1 ? 'this order' : `these ${unprinted.length} orders`} so you can tell later which parcels already have a receipt.</p>
            <button type="button" className="btn btn--outline btn--small" onClick={markPrinted}><Icon name="check" size={15} /> Mark as printed</button>
          </div>
        )}
        {missing.length > 0 && <p className="form__error" role="alert">Could not find: {missing.join(', ')}</p>}
      </div>

      {loading && !data ? <Skeleton rows={8} /> : !orders.length ? (
        <div className="a-card no-print"><Empty icon="bag" text="No orders selected. Choose orders from the Orders page, or open an order and press Print receipt." /></div>
      ) : (
        <div className={`rcp rcp--${layout}`}>
          {orders.map((o, i) => (
            <Fragment key={o.id}>
              <Receipt order={o} variant={type} />
              {i < orders.length - 1 && <hr className="rc-cut" aria-hidden="true" />}
            </Fragment>
          ))}
        </div>
      )}
    </>
  )
}
