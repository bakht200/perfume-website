// Options for the "Create your own" blend builder. In Phase 4/5 this moves to Supabase
// tables (blend_options) so pricing and notes can be managed from the admin panel.
export const blendFamilies = [
  { id: 'floral', name: 'Floral', blurb: 'Romantic, soft and timeless.', image: '/images/scents/floral.jpg', defaults: { top: ['Pink Pepper'], heart: ['Damask Rose'], base: ['White Musk'] } },
  { id: 'woody', name: 'Woody', blurb: 'Warm, grounded and elegant.', image: '/images/scents/woody.jpg', defaults: { top: ['Cardamom'], heart: ['Lavender'], base: ['Sandalwood'] } },
  { id: 'oriental', name: 'Oriental', blurb: 'Rich, spicy and sensual.', image: '/images/scents/oriental.jpg', defaults: { top: ['Saffron'], heart: ['Jasmine'], base: ['Amber', 'Vanilla'] } },
  { id: 'fresh', name: 'Fresh', blurb: 'Light, clean and energising.', image: '/images/scents/fresh.jpg', defaults: { top: ['Bergamot'], heart: ['Neroli'], base: ['Cedar'] } },
  { id: 'musk', name: 'Musk', blurb: 'Soft, smooth and addictive.', image: '/images/scents/musk.jpg', defaults: { top: ['Pear'], heart: ['Iris'], base: ['White Musk'] } },
]

export const noteLayers = {
  top: {
    label: 'Top notes',
    hint: 'The first impression — bright and fleeting.',
    notes: [{ name: 'Bergamot' }, { name: 'Lemon' }, { name: 'Pink Pepper' }, { name: 'Cardamom' }, { name: 'Pear' }, { name: 'Saffron', premium: true }],
  },
  heart: {
    label: 'Heart notes',
    hint: 'The soul of the fragrance — full and expressive.',
    notes: [{ name: 'Damask Rose' }, { name: 'Jasmine' }, { name: 'Peony' }, { name: 'Iris' }, { name: 'Lavender' }, { name: 'Neroli' }],
  },
  base: {
    label: 'Base notes',
    hint: 'What lingers on skin for hours.',
    notes: [{ name: 'Amber' }, { name: 'Sandalwood' }, { name: 'Vanilla' }, { name: 'White Musk' }, { name: 'Cedar' }, { name: 'Vetiver' }, { name: 'Oud', premium: true }],
  },
}

export const blendSizes = [
  { id: '30ml', label: '30 ml', desc: 'Travel & trial', price: 55 },
  { id: '50ml', label: '50 ml', desc: 'Everyday favourite', price: 80 },
  { id: '100ml', label: '100 ml', desc: 'Best value', price: 120 },
]

export const blendStrengths = [
  { id: 'edt', name: 'Eau de Toilette', desc: 'Light & airy · 4–5 hrs', mult: 0.85 },
  { id: 'edp', name: 'Eau de Parfum', desc: 'Balanced · 6–8 hrs', mult: 1 },
  { id: 'extrait', name: 'Extrait de Parfum', desc: 'Intense · 10+ hrs', mult: 1.4 },
]

export const blendBottles = [
  { id: 'amber', name: 'Amber Glass', image: '/images/products/royal-oud.jpg', price: 0 },
  { id: 'rose', name: 'Rose Crystal', image: '/images/products/rose-reverie.jpg', price: 6 },
  { id: 'ivory', name: 'Frosted Ivory', image: '/images/products/velvet-musk.jpg', price: 6 },
  { id: 'violet', name: 'Royal Violet', image: '/images/products/midnight-jasmine.jpg', price: 14 },
]

export const blendExtras = { premiumNote: 12, engraving: 5, giftWrap: 6 }

export const requestBudgets = ['Give me your best price', 'Under PKR 5,000', 'PKR 5,000 – 10,000', 'PKR 10,000 – 20,000', 'PKR 20,000+']
export const requestSizes = ['Any size', '30 ml', '50 ml', '100 ml']
