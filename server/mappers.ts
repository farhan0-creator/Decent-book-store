import { safeJsonParse } from './db.ts';

export function mapBookRow(row: any) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    authorId: row.author_id,
    authorName: row.author_name || '',
    authorSlug: row.author_slug || '',
    categoryId: row.category_id,
    categoryName: row.category_name || '',
    categorySlug: row.category_slug || '',
    description: row.description || '',
    overview: row.overview || '',
    whyExplore: row.why_explore || '',
    coverUrl: row.cover_url || '',
    topics: safeJsonParse<string[]>(row.topics_json, []),
    themes: safeJsonParse<string[]>(row.themes_json, []),
    publicationInfo: row.publication_info || '',
    publisher: row.publisher || '',
    isVerifiedPub: Boolean(row.is_verified_pub),
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    isPublished: Boolean(row.is_published),
    viewCount: Number(row.view_count || 0),
    priceInr: Number(row.price_inr || 399),
    stockCount: row.stock_count !== undefined ? Number(row.stock_count) : 25,
    isInStock:
      row.is_in_stock !== undefined
        ? Boolean(row.is_in_stock) && Number(row.stock_count ?? 25) > 0
        : true,
    createdAt: row.created_at,
  };
}

export function mapOrderRow(row: any) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    bookId: row.book_id,
    bookTitle: row.book_title,
    quantity: Number(row.quantity || 1),
    unitPriceInr: Number(row.unit_price_inr || 399),
    totalAmountInr: Number(row.total_amount_inr || 399),
    paymentMethod: row.payment_method || 'COD',
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    deliveryAddress: row.delivery_address,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    notes: row.notes || '',
    status: row.status,
    gmailAdminStatus: row.gmail_admin_status,
    gmailCustomerStatus: row.gmail_customer_status,
    userId: row.user_id ?? null,
    createdAt: row.created_at,
  };
}

export function mapAuthorRow(row: any) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    biography: row.biography || '',
    portraitUrl: row.portrait_url || '',
    expertise: safeJsonParse<string[]>(row.expertise_json, []),
    verifiedBio: Boolean(row.verified_bio),
    bookCount: row.book_count !== undefined ? Number(row.book_count) : undefined,
  };
}

export function mapCategoryRow(row: any) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    imageUrl: row.image_url || '',
    displayOrder: Number(row.display_order || 0),
    bookCount: row.book_count !== undefined ? Number(row.book_count) : undefined,
  };
}

export function mapCollectionRow(row: any) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    coverUrl: row.cover_url || '',
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    bookCount: row.book_count !== undefined ? Number(row.book_count) : undefined,
  };
}
