import type { StaffPermissionKey } from '@/types';

/** Human-readable name for each staff permission — shared by the Admin's Staff page (where they're
 *  granted) and the staff member's own Profile page (where they're shown read-only). */
export const PERMISSION_LABELS: Record<StaffPermissionKey, string> = {
  add_products: 'Add Products',
  edit_products: 'Edit Products',
  delete_products: 'Delete Products',
  manage_inventory: 'Manage Inventory',
  upload_images: 'Upload Product Images',
  process_orders: 'Process Orders',
  update_order_status: 'Update Order Status',
  approve_returns: 'Approve Returns/Refunds',
  reply_to_customers: 'Reply to Customer Reviews',
  view_reports: 'View Reports',
};

export const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS) as StaffPermissionKey[];
