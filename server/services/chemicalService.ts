import { pool } from '../config/db.ts';
import type { ChemicalItem, CurrentStockItem, StockTransaction, ChemicalState, ContainerType } from '../models/types.ts';
import { mapServerRecord } from './fieldMapping.ts';

function inferState(item: { state?: string; unit?: string; category?: string; chemicalName?: string }): ChemicalState {
  if (item.state) {
    const s = item.state.toLowerCase();
    if (s.includes('liquid') || s.includes('solution')) return 'liquid';
    if (s.includes('solid')) return 'solid';
    if (s.includes('powder')) return 'powder';
    if (s.includes('gas') || s.includes('vapor')) return 'gas';
  }

  const u = (item.unit || '').toLowerCase();
  if (['l', 'liter', 'liters', 'ml', 'milliliter', 'milliliters'].includes(u)) return 'liquid';
  if (['g', 'gram', 'grams', 'kg', 'kilogram', 'kilograms', 'mg'].includes(u)) return 'powder';
  if (['cylinder', 'cylinders', 'm3', 'bar', 'tank'].includes(u)) return 'gas';

  const name = (item.chemicalName || '').toLowerCase();
  if (name.includes('gas') || name.includes('nitrogen') || name.includes('argon') || name.includes('oxygen') || name.includes('helium')) return 'gas';
  if (name.includes('acid') || name.includes('solvent') || name.includes('solution') || name.includes('alcohol')) return 'liquid';

  return 'solid';
}

function calculateItemThreshold(item: {
  quantity: number;
  initialQuantity?: number;
  reorder_level?: number;
  minimumThreshold?: number;
  state?: ChemicalState;
  unit?: string;
  chemicalName?: string;
}): number {
  if (typeof item.reorder_level === 'number' && item.reorder_level > 0) {
    return item.reorder_level;
  }
  if (typeof item.minimumThreshold === 'number' && item.minimumThreshold > 0) {
    return item.minimumThreshold;
  }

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

function mapLibraryRow(row: any): ChemicalItem {
  const state = (row.physical_state || 'liquid') as ChemicalState;
  return {
    id: row.id,
    chemicalName: row.chemical_name,
    casNumber: row.cas_number || undefined,
    chemicalFormula: row.chemical_formula || undefined,
    molecularWeight: row.molecular_weight !== null ? Number(row.molecular_weight) : undefined,
    category: row.category,
    subcategory: row.subcategory || undefined,
    state,
    physicalState: state,
    hazardClass: row.hazard_class || 'Safe',
    intendedUse: row.intended_use || undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapStockRow(row: any): CurrentStockItem {
  const state = (row.physical_state || inferState({ chemicalName: row.chemical_name, unit: row.unit })) as ChemicalState;
  return {
    id: row.id,
    chemicalId: row.chemical_id || undefined,
    chemicalName: row.chemical_name,
    casNumber: row.cas_number || undefined,
    chemicalFormula: row.chemical_formula || undefined,
    hazardClass: row.hazard_class || undefined,
    state,
    physicalState: state,
    containerType: row.container_type || (state === 'liquid' ? 'Bottle' : state === 'gas' ? 'Cylinder' : 'Package'),
    quantity: Number(row.quantity) || 0,
    initialQuantity: row.initial_quantity !== null ? Number(row.initial_quantity) : undefined,
    unit: row.unit,
    location: row.location,
    expiryDate: row.expiry_date ? (row.expiry_date instanceof Date ? row.expiry_date.toISOString().split('T')[0] : String(row.expiry_date).split('T')[0]) : '',
    minimumThreshold: row.minimum_threshold !== null ? Number(row.minimum_threshold) : undefined,
    reorder_level: row.reorder_level !== null ? Number(row.reorder_level) : undefined,
    lastUpdatedBy: row.last_updated_by || undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapTransactionRow(row: any): StockTransaction {
  return {
    id: row.id,
    chemicalName: row.chemical_name,
    type: row.type as 'IN' | 'OUT',
    quantity: Number(row.quantity),
    unit: row.unit,
    performedBy: row.performed_by,
    performedByRole: row.performed_by_role,
    reason: row.reason || '',
    timestamp: row.timestamp ? new Date(row.timestamp).toISOString() : new Date().toISOString()
  };
}

export class ChemicalService {
  static async getLibrary(): Promise<ChemicalItem[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM chemical_library ORDER BY chemical_name ASC');
      return (rows || []).map(mapLibraryRow);
    } catch (err) {
      console.error('[ChemicalService.getLibrary]', err);
      return [];
    }
  }

  static async getCurrentStock(): Promise<CurrentStockItem[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM current_stock ORDER BY chemical_name ASC');
      return (rows || []).map(mapStockRow);
    } catch (err) {
      console.error('[ChemicalService.getCurrentStock]', err);
      return [];
    }
  }

  static async getInStockChemicals(): Promise<CurrentStockItem[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM current_stock WHERE quantity > 0 ORDER BY chemical_name ASC');
      return (rows || []).map(mapStockRow);
    } catch (err) {
      console.error('[ChemicalService.getInStockChemicals]', err);
      return [];
    }
  }

  static async checkChemicalAvailability(chemicalName: string): Promise<{
    inStock: boolean;
    availableQuantity: number;
    unit?: string;
    location?: string;
    item?: CurrentStockItem;
    message: string;
  }> {
    const name = (chemicalName || '').trim();
    if (!name) {
      return { inStock: false, availableQuantity: 0, message: 'No chemical name specified.' };
    }

    try {
      const [rows]: any = await pool.query(
        'SELECT * FROM current_stock WHERE LOWER(chemical_name) = LOWER(?) LIMIT 1',
        [name]
      );

      if (!rows || rows.length === 0) {
        return { inStock: false, availableQuantity: 0, message: 'This chemical is not currently available in the lab.' };
      }

      const stockItem = mapStockRow(rows[0]);
      if (stockItem.quantity <= 0) {
        return { inStock: false, availableQuantity: 0, message: 'This chemical is out of stock.' };
      }

      return {
        inStock: true,
        availableQuantity: stockItem.quantity,
        unit: stockItem.unit,
        location: stockItem.location,
        item: stockItem,
        message: `Available in stock: ${stockItem.quantity} ${stockItem.unit}`
      };
    } catch (err) {
      return { inStock: false, availableQuantity: 0, message: 'Error checking stock availability.' };
    }
  }

  static async getStockTransactions(): Promise<StockTransaction[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM stock_transactions ORDER BY timestamp DESC');
      return (rows || []).map(mapTransactionRow);
    } catch (err) {
      console.error('[ChemicalService.getStockTransactions]', err);
      return [];
    }
  }

  static async searchChemicalLibrary(query: string, limit: number = 10): Promise<ChemicalItem[]> {
    const q = (query || '').trim();
    try {
      if (!q) {
        const [rows]: any = await pool.query('SELECT * FROM chemical_library ORDER BY chemical_name ASC LIMIT ?', [limit]);
        return (rows || []).map(mapLibraryRow);
      }

      const param = `%${q}%`;
      const [rows]: any = await pool.query(
        `SELECT * FROM chemical_library
         WHERE chemical_name LIKE ?
            OR cas_number LIKE ?
            OR chemical_formula LIKE ?
            OR category LIKE ?
            OR subcategory LIKE ?
            OR hazard_class LIKE ?
            OR intended_use LIKE ?
         ORDER BY chemical_name ASC
         LIMIT ?`,
        [param, param, param, param, param, param, param, limit]
      );
      return (rows || []).map(mapLibraryRow);
    } catch (err) {
      console.error('[ChemicalService.searchChemicalLibrary]', err);
      return [];
    }
  }

  static async searchChemicals(query: string, userRole?: string) {
    const q = (query || '').trim();
    const isResearcher = userRole === 'Researcher';

    if (isResearcher) {
      if (!q) {
        const [rows]: any = await pool.query('SELECT * FROM current_stock WHERE quantity > 0 ORDER BY chemical_name ASC LIMIT 10');
        return { library: [], stock: (rows || []).map(mapStockRow) };
      }
      const param = `%${q}%`;
      const [rows]: any = await pool.query(
        `SELECT * FROM current_stock
         WHERE quantity > 0 AND (chemical_name LIKE ? OR location LIKE ? OR cas_number LIKE ?)
         ORDER BY chemical_name ASC`,
        [param, param, param]
      );
      return { library: [], stock: (rows || []).map(mapStockRow) };
    }

    if (!q) {
      const [libRows]: any = await pool.query('SELECT * FROM chemical_library ORDER BY chemical_name ASC LIMIT 10');
      const [stkRows]: any = await pool.query('SELECT * FROM current_stock ORDER BY chemical_name ASC LIMIT 10');
      return {
        library: (libRows || []).map(mapLibraryRow),
        stock: (stkRows || []).map(mapStockRow)
      };
    }

    const param = `%${q}%`;
    const [libRows]: any = await pool.query(
      `SELECT * FROM chemical_library
       WHERE chemical_name LIKE ? OR category LIKE ? OR cas_number LIKE ? OR chemical_formula LIKE ?
       ORDER BY chemical_name ASC`,
      [param, param, param, param]
    );

    const [stkRows]: any = await pool.query(
      `SELECT * FROM current_stock
       WHERE chemical_name LIKE ? OR location LIKE ? OR cas_number LIKE ?
       ORDER BY chemical_name ASC`,
      [param, param, param]
    );

    return {
      library: (libRows || []).map(mapLibraryRow),
      stock: (stkRows || []).map(mapStockRow)
    };
  }

  static async addLibraryChemical(rawItem: {
    chemicalName?: string;
    chemical_name?: string;
    casNumber?: string;
    cas_number?: string;
    chemicalFormula?: string;
    chemical_formula?: string;
    molecularWeight?: number;
    molecular_weight?: number;
    category?: string;
    subcategory?: string;
    state?: ChemicalState;
    physicalState?: ChemicalState;
    physical_state?: ChemicalState;
    hazardClass?: string;
    hazard_class?: string;
    intendedUse?: string;
    intended_use?: string;
  }): Promise<ChemicalItem> {
    const mapped = mapServerRecord(rawItem);

    if (!mapped.chemical_name || !mapped.chemical_name.trim()) {
      throw new Error('chemical_name (Chemical Name) is required.');
    }

    const id = `chem-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const state = mapped.physical_state || inferState({ chemicalName: mapped.chemical_name });
    const mw = mapped.molecular_weight !== undefined ? Number(mapped.molecular_weight) : null;

    await pool.query(
      `INSERT INTO chemical_library
       (id, chemical_name, cas_number, chemical_formula, molecular_weight, category, subcategory, physical_state, hazard_class, intended_use)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        mapped.chemical_name.trim(),
        mapped.cas_number?.trim() || null,
        mapped.chemical_formula?.trim() || null,
        mw,
        mapped.category?.trim() || 'General Reagents',
        mapped.subcategory?.trim() || null,
        state,
        mapped.hazard_class?.trim() || 'Safe',
        mapped.intended_use?.trim() || null
      ]
    );

    return {
      id,
      chemicalName: mapped.chemical_name.trim(),
      casNumber: mapped.cas_number?.trim() || undefined,
      chemicalFormula: mapped.chemical_formula?.trim() || undefined,
      molecularWeight: mw || undefined,
      category: mapped.category?.trim() || 'General Reagents',
      subcategory: mapped.subcategory?.trim() || undefined,
      state,
      physicalState: state,
      hazardClass: mapped.hazard_class?.trim() || 'Safe',
      intendedUse: mapped.intended_use?.trim() || undefined,
      updatedAt: new Date().toISOString()
    };
  }

  static async bulkUploadLibrary(rows: Array<Record<string, any>>): Promise<{ inserted: number; errors: string[] }> {
    let inserted = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      try {
        const rawRow = rows[idx];
        const mapped = mapServerRecord(rawRow);
        if (!mapped.chemical_name || !mapped.chemical_name.trim()) {
          errors.push(`Row ${idx + 1}: Missing chemical_name`);
          continue;
        }

        await this.addLibraryChemical(mapped);
        inserted++;
      } catch (err: any) {
        errors.push(`Row ${idx + 1}: ${err.message}`);
      }
    }

    return { inserted, errors };
  }

  static async bulkUploadStock(rows: Array<Record<string, any>>, updatedBy: string): Promise<{ updated: number; errors: string[] }> {
    let updated = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      try {
        const rawRow = rows[idx];
        const mapped = mapServerRecord(rawRow);
        if (!mapped.chemical_name || !mapped.chemical_name.trim()) {
          errors.push(`Row ${idx + 1}: Missing chemical_name`);
          continue;
        }

        const chemName = mapped.chemical_name.trim();
        const qty = Number(mapped.quantity) || 0;
        const unit = mapped.unit?.trim() || 'L';
        const location = mapped.location?.trim() || 'Lab Shelf 1';
        const expiryDate = mapped.expiry_date || '2027-12-31';
        const rawReorder = (mapped as any).minimum_threshold !== undefined && (mapped as any).minimum_threshold !== ''
          ? (mapped as any).minimum_threshold
          : (mapped as any).reorder_level;
        const reorderLevel = rawReorder && !isNaN(Number(rawReorder)) && Number(rawReorder) > 0 ? Number(rawReorder) : null;
        const state = mapped.physical_state || inferState({ chemicalName: chemName, unit });
        const containerType = mapped.container_type || (state === 'liquid' ? 'Bottle' : state === 'gas' ? 'Cylinder' : 'Package');

        const [existing]: any = await pool.query(
          'SELECT * FROM current_stock WHERE LOWER(chemical_name) = LOWER(?) LIMIT 1',
          [chemName]
        );

        if (existing && existing.length > 0) {
          await pool.query(
            `UPDATE current_stock SET
               quantity = ?,
               unit = ?,
               location = ?,
               expiry_date = ?,
               physical_state = ?,
               container_type = ?,
               cas_number = COALESCE(?, cas_number),
               chemical_formula = COALESCE(?, chemical_formula),
               hazard_class = COALESCE(?, hazard_class),
               minimum_threshold = ?,
               reorder_level = ?,
               last_updated_by = ?,
               updated_at = NOW()
             WHERE id = ?`,
            [
              qty,
              unit,
              location,
              expiryDate,
              state,
              containerType,
              mapped.cas_number || null,
              mapped.chemical_formula || null,
              mapped.hazard_class || null,
              reorderLevel,
              reorderLevel,
              updatedBy,
              existing[0].id
            ]
          );
        } else {
          const stkId = `stk-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          await pool.query(
            `INSERT INTO current_stock
             (id, chemical_name, cas_number, chemical_formula, hazard_class, physical_state, container_type, quantity, initial_quantity, unit, location, expiry_date, minimum_threshold, reorder_level, last_updated_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              stkId,
              chemName,
              mapped.cas_number || null,
              mapped.chemical_formula || null,
              mapped.hazard_class || null,
              state,
              containerType,
              qty,
              qty,
              unit,
              location,
              expiryDate,
              reorderLevel,
              reorderLevel,
              updatedBy
            ]
          );
        }
        updated++;
      } catch (err: any) {
        errors.push(`Row ${idx + 1}: ${err.message}`);
      }
    }

    await this.checkStockAndExpiryAlerts().catch(() => {});
    return { updated, errors };
  }

  static async updateStockThreshold(
    stockId: string,
    threshold: number | null | undefined,
    updatedBy: string
  ): Promise<{ success: boolean; item?: CurrentStockItem; error?: string }> {
    try {
      const [rows]: any = await pool.query(
        'SELECT * FROM current_stock WHERE id = ? OR LOWER(chemical_name) = LOWER(?) LIMIT 1',
        [stockId, stockId]
      );

      if (!rows || rows.length === 0) {
        return { success: false, error: 'Chemical stock item not found in laboratory inventory.' };
      }

      const itemRow = rows[0];
      const reorderLevel = (threshold === null || threshold === undefined || isNaN(threshold) || threshold <= 0)
        ? null
        : Number(threshold);

      await pool.query(
        `UPDATE current_stock SET
           minimum_threshold = ?,
           reorder_level = ?,
           last_updated_by = ?,
           updated_at = NOW()
         WHERE id = ?`,
        [reorderLevel, reorderLevel, updatedBy, itemRow.id]
      );

      const [updatedRows]: any = await pool.query('SELECT * FROM current_stock WHERE id = ?', [itemRow.id]);
      const item = mapStockRow(updatedRows[0]);

      await this.checkStockAndExpiryAlerts().catch(() => {});
      return { success: true, item };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update stock threshold.' };
    }
  }

  static async processStockTransaction(data: {
    chemicalName: string;
    type: 'IN' | 'OUT';
    quantity: number;
    performedBy: string;
    performedByRole: string;
    reason: string;
  }): Promise<{ success: boolean; newQuantity?: number; error?: string }> {
    if (data.quantity <= 0) {
      return { success: false, error: 'Transaction quantity must be greater than zero.' };
    }

    const chemName = data.chemicalName.trim();
    try {
      const [rows]: any = await pool.query(
        'SELECT * FROM current_stock WHERE LOWER(chemical_name) = LOWER(?) LIMIT 1',
        [chemName]
      );

      let stockRow = rows && rows.length > 0 ? rows[0] : null;

      if (!stockRow) {
        if (data.type === 'OUT') {
          return { success: false, error: `Chemical "${chemName}" is not available in stock.` };
        }
        const stkId = `stk-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const state = inferState({ chemicalName: chemName });
        const expiryDate = new Date(Date.now() + 31536000000).toISOString().split('T')[0];

        await pool.query(
          `INSERT INTO current_stock
           (id, chemical_name, physical_state, quantity, initial_quantity, unit, location, expiry_date, last_updated_by)
           VALUES (?, ?, ?, 0, ?, 'L', 'General Store', ?, ?)`,
          [stkId, chemName, state, data.quantity, expiryDate, `${data.performedBy} (${data.performedByRole})`]
        );

        const [created]: any = await pool.query('SELECT * FROM current_stock WHERE id = ?', [stkId]);
        stockRow = created[0];
      }

      let currentQty = Number(stockRow.quantity) || 0;
      if (data.type === 'OUT') {
        if (currentQty < data.quantity) {
          return {
            success: false,
            error: `Insufficient stock! Requested OUT: ${data.quantity} ${stockRow.unit}, but current stock is only ${currentQty} ${stockRow.unit}. Negative stock is strictly prevented.`
          };
        }
        currentQty -= data.quantity;
      } else {
        currentQty += data.quantity;
      }

      await pool.query(
        `UPDATE current_stock SET
           quantity = ?,
           last_updated_by = ?,
           updated_at = NOW()
         WHERE id = ?`,
        [currentQty, `${data.performedBy} (${data.performedByRole})`, stockRow.id]
      );

      const txnId = `txn-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await pool.query(
        `INSERT INTO stock_transactions
         (id, chemical_name, type, quantity, unit, performed_by, performed_by_role, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          txnId,
          chemName,
          data.type,
          data.quantity,
          stockRow.unit,
          data.performedBy,
          data.performedByRole,
          data.reason || (data.type === 'IN' ? 'Manual Stock Entry' : 'Manual Stock Dispatch')
        ]
      );

      await this.checkStockAndExpiryAlerts().catch(() => {});
      return { success: true, newQuantity: currentQty };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to process transaction.' };
    }
  }

  static async checkStockAndExpiryAlerts(): Promise<void> {
    try {
      const [stockRows]: any = await pool.query('SELECT * FROM current_stock');
      const today = new Date();
      const thirtyDaysFromNow = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

      for (const row of (stockRows || [])) {
        const item = mapStockRow(row);
        const threshold = calculateItemThreshold(item);

        // Check Low Stock
        if (item.quantity <= threshold) {
          const [existingLogs]: any = await pool.query(
            `SELECT id FROM email_notification_logs
             WHERE type = 'LOW_STOCK'
               AND body LIKE ?
               AND DATE(sent_at) = CURDATE()
             LIMIT 1`,
            [`%${item.chemicalName}%`]
          );

          if (!existingLogs || existingLogs.length === 0) {
            const isGas = item.state === 'gas';
            const logId = `email-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            await pool.query(
              `INSERT INTO email_notification_logs (id, type, recipient_email, subject, body, status)
               VALUES (?, 'LOW_STOCK', 'storekeeper@govlab.chem.gov', ?, ?, 'DELIVERED')`,
              [
                logId,
                isGas ? `[CIMS CRITICAL GAS ALERT] Low Stock: ${item.chemicalName}` : `[CIMS ALERT] Low Stock Trigger: ${item.chemicalName}`,
                `AUTOMATED SYSTEM ALERT: Current stock for "${item.chemicalName}" is ${item.quantity} ${item.unit}, which is below or at the calculated threshold (${threshold} ${item.unit}). State: ${(item.state || 'General').toUpperCase()}. Please initiate reorder.`
              ]
            );
          }
        }

        // Check Expiring Soon
        if (item.expiryDate) {
          const exp = new Date(item.expiryDate);
          if (exp <= thirtyDaysFromNow) {
            const [existingExp]: any = await pool.query(
              `SELECT id FROM email_notification_logs
               WHERE type = 'EXPIRING_SOON'
                 AND body LIKE ?
                 AND DATE(sent_at) = CURDATE()
               LIMIT 1`,
              [`%${item.chemicalName}%`]
            );

            if (!existingExp || existingExp.length === 0) {
              const logId = `email-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
              await pool.query(
                `INSERT INTO email_notification_logs (id, type, recipient_email, subject, body, status)
                 VALUES (?, 'EXPIRING_SOON', 'athorne@govlab.chem.gov', ?, ?, 'DELIVERED')`,
                [
                  logId,
                  `[CIMS ALERT] Chemical Expiry Notice: ${item.chemicalName}`,
                  `AUTOMATED SYSTEM ALERT: "${item.chemicalName}" located at ${item.location} expires on ${item.expiryDate} (under 30 days). Ensure safe usage or disposal protocol.`
                ]
              );
            }
          }
        }
      }
    } catch (err) {
      console.error('[checkStockAndExpiryAlerts error]', err);
    }
  }
}
