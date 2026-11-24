import { Link } from 'react-router-dom'
import ProductGrid from '../components/ui/ProductGrid'
import { useAsync } from '../lib/useAsync'
import { getProducts } from '../services/productService'
import { useWishlist } from '../context/WishlistContext'

export default function Wishlist() {
  const { ids } = useWishlist()
  const { data, loading } = useAsync(() => getProducts(), [])
  const saved = data?.filter((p) => ids.includes(p.id))

  return (
    <div className="container page">
      <h1>Wishlist</h1>
      {!ids.length ? (
        <><p className="muted">You haven't saved anything yet.</p><Link to="/shop" className="btn">Browse perfumes</Link></>
      ) : (
        <ProductGrid products={saved} loading={loading} />
      )}
    </div>
  )
}
