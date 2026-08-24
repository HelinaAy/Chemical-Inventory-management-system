import { pool } from '../config/db.ts';
import type { ChemicalRequest, RequestStatus } from '../models/types.ts';
import { ChemicalService } from './chemicalService.ts';

function mapRequestRow(row: any): ChemicalRequest {
  return {
    id: row.id,
    researcherId: row.researcher_id,
    researcherName: row.researcher_name,
    researcherEmail: row.researcher_email,
    chemicalName: row.chemical_name,
    requestedQuantity: Number(row.requested_quantity),
    unit: row.unit,
    purpose: row.purpose || '',
    inSystem: Boolean(row.in_system),
    status: row.status as RequestStatus,
    adminRemark: row.admin_remark || undefined,
    approvedBy: row.approved_by || undefined,
    approvedAt: row.approved_at ? new Date(row.approved_at).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()
  };
}

export class RequestService {
  static async getAllRequests(): Promise<ChemicalRequest[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM chemical_requests ORDER BY created_at DESC');
      return (rows || []).map(mapRequestRow);
    } catch (err) {
      console.error('[RequestService.getAllRequests]', err);
      return [];
    }
  }

  static async getUnfulfilledRequests(): Promise<ChemicalRequest[]> {
    try {
      const [rows]: any = await pool.query(
        "SELECT * FROM chemical_requests WHERE in_system = FALSE OR status = 'Pending' ORDER BY created_at DESC"
      );
      return (rows || []).map(mapRequestRow);
    } catch (err) {
      console.error('[RequestService.getUnfulfilledRequests]', err);
      return [];
    }
  }

  static async createRequest(data: {
    researcherId: string;
    researcherName: string;
    researcherEmail: string;
    chemicalName: string;
    requestedQuantity: number;
    unit: string;
    purpose: string;
  }): Promise<ChemicalRequest> {
    const chemName = data.chemicalName.trim();

    // Check duplicate pending requests
    const [existingPending]: any = await pool.query(
      `SELECT id FROM chemical_requests
       WHERE (researcher_id = ? OR LOWER(researcher_email) = LOWER(?))
         AND LOWER(chemical_name) = LOWER(?)
         AND status = 'Pending'`,
      [data.researcherId, data.researcherEmail, chemName]
    );

    if (existingPending && existingPending.length > 0) {
      throw new Error(`Request already pending: You already have an active pending request (#${existingPending[0].id}) for "${chemName}". Please wait for storekeeper approval.`);
    }

    // Check stock availability
    const [stockRows]: any = await pool.query(
      'SELECT * FROM current_stock WHERE LOWER(chemical_name) = LOWER(?) LIMIT 1',
      [chemName]
    );

    const stockMatch = stockRows && stockRows.length > 0 ? stockRows[0] : null;
    const stockQty = stockMatch ? Number(stockMatch.quantity) : 0;

    if (!stockMatch || stockQty <= 0) {
      throw new Error('Chemical not available in current stock. Requisitions are strictly restricted to chemicals currently available in the laboratory.');
    }

    const requestedQty = Number(data.requestedQuantity) || 1;
    if (requestedQty <= 0) {
      throw new Error('Requested quantity must be greater than zero.');
    }

    if (requestedQty > stockQty) {
      throw new Error(`Requested quantity (${requestedQty} ${data.unit || stockMatch.unit}) exceeds available lab stock (${stockQty} ${stockMatch.unit}).`);
    }

    const reqId = `req-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const unit = data.unit || stockMatch.unit || 'L';
    const purpose = data.purpose || 'Laboratory Analysis';

    await pool.query(
      `INSERT INTO chemical_requests
       (id, researcher_id, researcher_name, researcher_email, chemical_name, requested_quantity, unit, purpose, in_system, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, 'Pending')`,
      [reqId, data.researcherId, data.researcherName, data.researcherEmail, stockMatch.chemical_name, requestedQty, unit, purpose]
    );

    // Email notification log
    const emailId = `email-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await pool.query(
      `INSERT INTO email_notification_logs
       (id, type, recipient_email, subject, body, status)
       VALUES (?, 'NEW_REQUEST', 'storekeeper@govlab.chem.gov', ?, ?, 'DELIVERED')`,
      [
        emailId,
        `[CIMS REQUEST] New Chemical Requisition by ${data.researcherName}`,
        `Researcher ${data.researcherName} requested ${requestedQty} ${unit} of "${stockMatch.chemical_name}".\nIn System Stock: YES\nPurpose: ${purpose}`
      ]
    );

    return {
      id: reqId,
      researcherId: data.researcherId,
      researcherName: data.researcherName,
      researcherEmail: data.researcherEmail,
      chemicalName: stockMatch.chemical_name,
      requestedQuantity: requestedQty,
      unit,
      purpose,
      inSystem: true,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };
  }

  static async updateRequestStatus(
    requestId: string,
    action: 'APPROVE' | 'REJECT',
    approverName: string,
    approverRole: string,
    remark?: string
  ): Promise<{ success: boolean; request?: ChemicalRequest; error?: string }> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM chemical_requests WHERE id = ?', [requestId]);
      if (!rows || rows.length === 0) {
        return { success: false, error: 'Request not found.' };
      }

      const reqRow = rows[0];
      if (reqRow.status !== 'Pending') {
        return { success: false, error: `Request has already been processed as ${reqRow.status}.` };
      }

      const approverTag = `${approverName} (${approverRole})`;
      const now = new Date();
      const adminRemark = remark || (action === 'APPROVE' ? 'Approved for laboratory use.' : 'Request rejected based on lab inventory rules.');

      if (action === 'APPROVE') {
        if (reqRow.in_system) {
          const txRes = await ChemicalService.processStockTransaction({
            chemicalName: reqRow.chemical_name,
            type: 'OUT',
            quantity: Number(reqRow.requested_quantity),
            performedBy: approverName,
            performedByRole: approverRole,
            reason: `Approved Requisition #${reqRow.id} for ${reqRow.researcher_name}`
          });

          if (!txRes.success) {
            return { success: false, error: `Approval failed: ${txRes.error}` };
          }
        }

        await pool.query(
          `UPDATE chemical_requests SET
             status = 'Approved',
             approved_by = ?,
             approved_at = ?,
             admin_remark = ?
           WHERE id = ?`,
          [approverTag, now, adminRemark, requestId]
        );
      } else {
        await pool.query(
          `UPDATE chemical_requests SET
             status = 'Rejected',
             approved_by = ?,
             approved_at = ?,
             admin_remark = ?
           WHERE id = ?`,
          [approverTag, now, adminRemark, requestId]
        );
      }

      const [updatedRows]: any = await pool.query('SELECT * FROM chemical_requests WHERE id = ?', [requestId]);
      const updatedReq = mapRequestRow(updatedRows[0]);

      // Email notification log
      const emailId = `email-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await pool.query(
        `INSERT INTO email_notification_logs
         (id, type, recipient_email, subject, body, status)
         VALUES (?, 'REQUEST_STATUS', ?, ?, ?, 'DELIVERED')`,
        [
          emailId,
          updatedReq.researcherEmail,
          `[CIMS UPDATE] Your Requisition for ${updatedReq.chemicalName} is ${updatedReq.status}`,
          `Hello ${updatedReq.researcherName},\n\nYour chemical request #${updatedReq.id} for ${updatedReq.requestedQuantity} ${updatedReq.unit} of "${updatedReq.chemicalName}" has been ${updatedReq.status}.\nReviewed by: ${updatedReq.approvedBy}\nRemarks: ${updatedReq.adminRemark}`
        ]
      );

      return { success: true, request: updatedReq };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update request status.' };
    }
  }
}
