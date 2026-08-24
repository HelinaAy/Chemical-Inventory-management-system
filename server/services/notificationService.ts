import { pool } from '../config/db.ts';
import type { EmailNotificationLog, DashboardStats, ChemicalState } from '../models/types.ts';

function inferState(item: { state?: string; unit?: string; category?: string; chemicalName?: string }): ChemicalState {
  if (item.state) return item.state as ChemicalState;
  const u = (item.unit || '').toLowerCase();
  if (['l', 'liter', 'liters', 'ml', 'milliliter', 'milliliters'].includes(u)) return 'liquid';
  if (['g', 'gram', 'grams', 'kg', 'kilogram', 'kilograms', 'mg'].includes(u)) return 'powder';
  if (['cylinder', 'cylinders', 'm3', 'bar', 'tank'].includes(u)) return 'gas';
  return 'solid';
}

function calculateItemThreshold(item: {
  quantity: number;
  initialQuantity?: number;
  reorder_level?: number;
  minimumThreshold?: number;
  state?: any;
  unit?: string;
  chemicalName?: string;
}): number {
  if (typeof item.reorder_level === 'number' && item.reorder_level > 0) return item.reorder_level;
  if (typeof item.minimumThreshold === 'number' && item.minimumThreshold > 0) return item.minimumThreshold;

  const state = item.state || inferState(item);
  const baseQty = item.initialQuantity && item.initialQuantity > 0 ? item.initialQuantity : Math.max(item.quantity, 10);

  switch (state) {
    case 'liquid':
      return Math.round(baseQty * 0.25 * 100) / 100;
    case 'solid':
    case 'powder':
      return Math.round(baseQty * 0.20 * 100) / 100;
    case 'gas':
      return Math.round(baseQty * 0.30 * 100) / 100;
    default:
      return Math.round(baseQty * 0.20 * 100) / 100;
  }
}

function mapEmailLogRow(row: any): EmailNotificationLog {
  return {
    id: row.id,
    type: row.type,
    recipientEmail: row.recipient_email,
    subject: row.subject,
    body: row.body,
    sentAt: row.sent_at ? new Date(row.sent_at).toISOString() : new Date().toISOString(),
    status: row.status as 'DELIVERED' | 'FAILED'
  };
}

export class NotificationService {
  static async getEmailLogs(): Promise<EmailNotificationLog[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM email_notification_logs ORDER BY sent_at DESC');
      return (rows || []).map(mapEmailLogRow);
    } catch (err) {
      console.error('[NotificationService.getEmailLogs]', err);
      return [];
    }
  }

  static async getDashboardStats(): Promise<DashboardStats> {
    try {
      const [libRows]: any = await pool.query('SELECT COUNT(*) as count FROM chemical_library');
      const [stockRows]: any = await pool.query('SELECT * FROM current_stock');
      const [pendingRows]: any = await pool.query("SELECT COUNT(*) as count FROM chemical_requests WHERE status = 'Pending'");
      const [userRows]: any = await pool.query('SELECT COUNT(*) as count FROM users');

      const today = new Date();
      const ninetyDaysFromNow = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);

      const items = stockRows || [];
      const lowStockAlertsCount = items.filter((s: any) => {
        const qty = Number(s.quantity) || 0;
        const initQty = s.initial_quantity ? Number(s.initial_quantity) : undefined;
        const reorder = s.reorder_level ? Number(s.reorder_level) : (s.minimum_threshold ? Number(s.minimum_threshold) : undefined);
        const threshold = calculateItemThreshold({
          quantity: qty,
          initialQuantity: initQty,
          reorder_level: reorder,
          minimumThreshold: reorder,
          state: s.physical_state,
          unit: s.unit,
          chemicalName: s.chemical_name
        });
        return qty <= threshold;
      }).length;

      const expiringSoonCount = items.filter((s: any) => {
        if (!s.expiry_date) return false;
        const exp = new Date(s.expiry_date);
        return exp <= ninetyDaysFromNow;
      }).length;

      return {
        totalLibraryChemicals: Number(libRows[0]?.count) || 0,
        totalCurrentStockItems: items.length,
        lowStockAlertsCount,
        expiringSoonCount,
        pendingRequestsCount: Number(pendingRows[0]?.count) || 0,
        totalUsersCount: Number(userRows[0]?.count) || 0
      };
    } catch (err) {
      console.error('[NotificationService.getDashboardStats]', err);
      return {
        totalLibraryChemicals: 0,
        totalCurrentStockItems: 0,
        lowStockAlertsCount: 0,
        expiringSoonCount: 0,
        pendingRequestsCount: 0,
        totalUsersCount: 0
      };
    }
  }
}
