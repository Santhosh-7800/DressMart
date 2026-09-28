import type { ReturnStatus } from '@/types';

export const RETURN_REASONS = ['Wrong size', 'Damaged product', 'Not as described', 'Changed my mind', 'Better price available elsewhere'];

/** Progression order for a return that isn't rejected — used to compute the next status and the timeline stepper. */
export const RETURN_HAPPY_PATH: ReturnStatus[] = ['requested', 'approved', 'pickup_scheduled', 'received', 'refunded'];

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  requested: 'Return Requested',
  approved: 'Return Approved',
  pickup_scheduled: 'Pickup Scheduled',
  received: 'Item Received',
  refunded: 'Refund Completed',
  rejected: 'Return Rejected',
};

export const RETURN_STATUS_BADGE_CLASS: Record<ReturnStatus, string> = {
  requested: 'badge-accent',
  approved: 'badge-accent',
  pickup_scheduled: 'badge-accent',
  received: 'badge-accent',
  refunded: 'badge-success',
  rejected: 'badge-danger',
};

export function nextReturnStatus(status: ReturnStatus): ReturnStatus | null {
  const idx = RETURN_HAPPY_PATH.indexOf(status);
  if (idx === -1 || idx === RETURN_HAPPY_PATH.length - 1) return null;
  return RETURN_HAPPY_PATH[idx + 1];
}
