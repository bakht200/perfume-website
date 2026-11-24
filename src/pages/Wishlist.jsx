import { Link } from 'react-router-dom'
import ProductGrid from '../components/ui/ProductGrid'
import PageHero from '../components/ui/PageHero'
import Icon from '../components/ui/Icon'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { getProducts } from '../services/productService'
import { useWishlist } from '../context/WishlistContext'

export default function Wishlist() {
  const { ids } = useWishlist()
  const { data, loading } = useAsync(() => getProducts(), [])
  const saved = data?.filter((p) => ids.includes(p.id))
  useDocumentTitle('Wishlist')

  return (
    <>
      <PageHero title="Your wishlist" subtitle={ids.length ? `${ids.length} saved ${ids.length === 1 ? 'fragrance' : 'fragrances'}` : 'Save the scents you love.'} crumbs={[{ label: 'Wishlist' }]} />
      <div className="container section section--tight">
        {!ids.length ? (
          <div className="empty">
            <Icon name="heart" size={44} strokeWidth={1} />
            <p>You haven&apos;t saved anything yet.</p>
            <Link to="/shop" className="btn">Browse perfumes</Link>
          </div>
        ) : (
          <ProductGrid products={saved} loading={loading} />
        )}
      </div>
    </>
  )
}
