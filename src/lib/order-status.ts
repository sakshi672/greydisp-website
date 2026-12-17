export const STATUS_LABEL: Record<string, string> = {
  order_placed: 'Order Placed',
  pending_payment: 'Awaiting Payment',
  payment_confirmed: 'Payment Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  payment_failed: 'Payment Failed',
  abandoned: 'Payment Not Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  refund_initiated: 'Refund Initiated',
  shipment_updated: 'Shipment Updated',
  note: 'Update',
};

export const PAYMENT_LABEL: Record<string, string> = {
  unpaid: 'Unpaid',
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
};

/** Fulfilment statuses an admin may set on a paid order, in order. */
export const FULFILMENT_FLOW = ['payment_confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered'] as const;
