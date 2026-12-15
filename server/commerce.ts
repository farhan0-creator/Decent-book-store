export type OrderStatus = 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';

export const ORDER_ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'dispatched', 'cancelled'],
  confirmed: ['dispatched', 'delivered', 'cancelled'],
  dispatched: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export function isValidOrderTransition(fromStatus: string, toStatus: string): boolean {
  if (fromStatus === toStatus) return true;
  const normalizedFrom = fromStatus.toLowerCase() as OrderStatus;
  const normalizedTo = toStatus.toLowerCase() as OrderStatus;
  const allowed = ORDER_ALLOWED_TRANSITIONS[normalizedFrom];
  if (!allowed) return false;
  return allowed.includes(normalizedTo);
}

export interface OrderSummaryRow {
  status: string;
  total_amount_inr: number;
}

export interface OrderMetricsSummary {
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  dispatchedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  deliveredRevenueInr: number;
  pendingPipelineInr: number;
  codRevenueInr: number;
}

export function calculateOrderBreakdown(rows: OrderSummaryRow[]): OrderMetricsSummary {
  let pendingOrders = 0;
  let confirmedOrders = 0;
  let dispatchedOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let deliveredRevenueInr = 0;
  let pendingPipelineInr = 0;

  for (const row of rows) {
    const amount = Math.max(0, Number(row.total_amount_inr || 0));
    switch (row.status) {
      case 'pending':
        pendingOrders += 1;
        pendingPipelineInr += amount;
        break;
      case 'confirmed':
        confirmedOrders += 1;
        pendingPipelineInr += amount;
        break;
      case 'dispatched':
        dispatchedOrders += 1;
        pendingPipelineInr += amount;
        break;
      case 'delivered':
        deliveredOrders += 1;
        deliveredRevenueInr += amount;
        break;
      case 'cancelled':
        cancelledOrders += 1;
        break;
      default:
        break;
    }
  }

  return {
    totalOrders: rows.length,
    pendingOrders,
    confirmedOrders,
    dispatchedOrders,
    deliveredOrders,
    cancelledOrders,
    deliveredRevenueInr,
    pendingPipelineInr,
    codRevenueInr: deliveredRevenueInr,
  };
}
