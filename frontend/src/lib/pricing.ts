/**
 * Pricing Constants and Utilities
 * Single source of truth for all pricing across the application
 */

// Base prices (before any discounts)
export const SUBSCRIPTION_PRICES = {
  glide: {
    monthly: 3,
    annual: 30,
  },
  pro: {
    monthly: 10,
    annual: 100,
  },
  ultimate: {
    monthly: 15,
    annual: 150,
  },
} as const;

export const TOKEN_PACK_PRICES = {
  starter: 3,
  standard: 5,
  power: 9,
  mega: 20,
} as const;

// Sale configuration - set enabled to false to disable sale
export const SALE_CONFIG = {
  enabled: true,
  discountPercent: 50,
} as const;

/**
 * Calculate sale price
 */
export function calculateSalePrice(basePrice: number): number {
  if (!SALE_CONFIG.enabled) return basePrice;
  return basePrice * (1 - SALE_CONFIG.discountPercent / 100);
}

/**
 * Get display price for subscription
 */
export function getSubscriptionPrice(
  plan: 'glide' | 'pro' | 'ultimate',
  interval: 'monthly' | 'annual'
) {
  const basePrice = SUBSCRIPTION_PRICES[plan][interval];
  const salePrice = calculateSalePrice(basePrice);

  return {
    basePrice,
    salePrice,
    onSale: SALE_CONFIG.enabled,
    discountPercent: SALE_CONFIG.discountPercent,
  };
}

/**
 * Get display price for token pack
 */
export function getTokenPackPrice(pack: 'starter' | 'standard' | 'power' | 'mega') {
  const basePrice = TOKEN_PACK_PRICES[pack];
  const salePrice = calculateSalePrice(basePrice);

  return {
    basePrice,
    salePrice,
    onSale: SALE_CONFIG.enabled,
    discountPercent: SALE_CONFIG.discountPercent,
  };
}

/**
 * Format price for display
 */
export function formatPrice(price: number): string {
  return price.toFixed(2);
}
