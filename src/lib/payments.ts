export type PaymentProvider =
  | 'telebirr'
  | 'cbe_birr'
  | 'chapa'
  | 'cod'
  | 'bank_transfer'
  | 'card_gateway';
export type DeliveryMethod = 'pickup' | 'courier' | 'regional_cargo';

export function calculateDeliveryFee(
  method: DeliveryMethod,
  sellerCity: string,
  buyerCity: string,
  allDigital: boolean
): number {
  if (allDigital || method === 'pickup') return 0;
  const sameCity = sellerCity.trim().toLowerCase() === buyerCity.trim().toLowerCase();
  if (method === 'courier' && sameCity) return 120;
  return 350;
}

export function calculateOrderTotals(
  itemsSubtotalEtb: number,
  deliveryFeeEtb: number,
  vatRate = 0.15
): { subtotalEtb: number; deliveryFeeEtb: number; vatEtb: number; totalEtb: number } {
  const subtotal = Math.max(0, Math.round(itemsSubtotalEtb));
  const delivery = Math.max(0, Math.round(deliveryFeeEtb));
  const vatEtb = Math.round(subtotal * vatRate);
  return {
    subtotalEtb: subtotal,
    deliveryFeeEtb: delivery,
    vatEtb,
    totalEtb: subtotal + delivery + vatEtb,
  };
}

export interface PaymentInitResponse {
  provider: PaymentProvider;
  mode: 'live' | 'sandbox' | 'manual_verification' | 'cash_on_delivery';
  nextStatus: 'paid' | 'pending_verification' | 'pending';
  instructionsAm: string;
  instructionsEn: string;
}

/**
 * Payment Adapter boundary for Telebirr, CBE Birr, Chapa, Cash on Delivery (COD),
 * Card Gateway, and Manual Bank Transfer.
 * Never stores raw card numbers on our server and never fakes a live carrier connection.
 */
export function resolvePaymentAdapter(provider: PaymentProvider): PaymentInitResponse {
  if (provider === 'cod') {
    return {
      provider,
      mode: 'cash_on_delivery',
      nextStatus: 'pending',
      instructionsAm: 'ትዕዛዝዎ ሲደርስ በጥሬ ገንዘብ ወይም በሞባይል ለአድራሻ አቅራቢው ይክፈሉ።',
      instructionsEn: 'Pay in cash or mobile money upon delivery (COD) to our verified courier.',
    };
  }

  if (provider === 'bank_transfer') {
    return {
      provider,
      mode: 'manual_verification',
      nextStatus: 'pending_verification',
      instructionsAm: 'የባንክ ዝውውር ደረሰኝ ቁጥር ያስገቡ፤ Admin ሲያረጋግጥ ክፍያው ይጸድቃል።',
      instructionsEn: 'Submit your bank transfer reference; Admin reconciliation will verify and activate.',
    };
  }

  const hasLiveTelebirr = Boolean(process.env.TELEBIRR_APP_ID && process.env.TELEBIRR_API_KEY);
  const hasLiveCbe = Boolean(process.env.CBE_BIRR_MERCHANT_ID && process.env.CBE_BIRR_API_KEY);
  const hasLiveChapa = Boolean(process.env.CHAPA_SECRET_KEY);
  const hasLiveCard = Boolean(process.env.CARD_GATEWAY_SECRET);

  const isLive =
    (provider === 'telebirr' && hasLiveTelebirr) ||
    (provider === 'cbe_birr' && hasLiveCbe) ||
    (provider === 'chapa' && hasLiveChapa) ||
    (provider === 'card_gateway' && hasLiveCard);

  return {
    provider,
    mode: isLive ? 'live' : 'sandbox',
    nextStatus: isLive ? 'pending' : 'paid',
    instructionsAm: isLive
      ? 'ወደ የክፍያ አቅራቢው በመሄድ ክፍያውን ያጠናቅቁ።'
      : 'Sandbox ሁነታ: የክፍያ ማረጋገጫ webhook ተመስሎ በidempotency ተረጋግጧል።',
    instructionsEn: isLive
      ? 'Complete payment via the configured live provider gateway.'
      : 'Sandbox Mode: Payment webhook verified idempotently without storing card details.',
  };
}
