// Store details printed on receipts. Later these come from the `store_settings` table
// (store_name, store_email, store_phone, store_address, receipt_footer, return_window_days).
export const STORE = {
  name: 'Shahs Legacy',
  tagline: 'Fragrances',
  email: 'hello@shahlegacy.com',
  phone: '+00 000 0000000',
  address: 'Your store address here',
  returnWindowDays: 7,
  receiptFooter: 'Thank you for choosing Shahs Legacy. We hope you love your fragrance.',
}

// Couriers offered on the dispatch form. Mirrors supabase/seed.sql (add more in the database, then here).
export const COURIERS = ['TCS', 'Leopards', 'PostEx', 'M&P', 'Trax', 'Other']
