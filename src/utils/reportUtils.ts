import { CurrentStockItem, ChemicalItem, StockTransaction, ChemicalRequest, Language } from '../types';
import { getLowStockThreshold, getExpiryAnalysis, inferChemicalState } from './chemicalLogic';
import { exportToExcel, exportToCSV } from './excelUtils';
import { translations } from './translations';

/**
 * Generate CSV & Excel for Low Stock Report
 */
export function generateLowStockReport(stock: CurrentStockItem[], lang: Language = 'en') {
  const lowStockItems = stock.filter(item => {
    const threshold = getLowStockThreshold(item);
    return item.quantity <= threshold;
  });

  const exportData = lowStockItems.map((item, idx) => {
    const threshold = getLowStockThreshold(item);
    const state = item.state || inferChemicalState(item);
    const deficit = Math.max(0, threshold - item.quantity);
    return {
      No: idx + 1,
      Chemical_Name: item.chemicalName,
      Physical_State: state.toUpperCase(),
      Current_Quantity: `${item.quantity} ${item.unit}`,
      Calculated_Threshold: `${threshold} ${item.unit}`,
      Deficit_Required: `${deficit} ${item.unit}`,
      Location: item.location,
      Expiry_Date: item.expiryDate,
      Status: 'CRITICAL LOW STOCK'
    };
  });

  return {
    items: lowStockItems,
    exportData,
    downloadExcel: () => exportToExcel('CIMS_Low_Stock_Report', exportData, 'LowStock'),
    downloadCSV: () => {
      const headers = ['No', 'Chemical_Name', 'Physical_State', 'Current_Quantity', 'Calculated_Threshold', 'Deficit_Required', 'Location', 'Expiry_Date', 'Status'];
      const csvRows = [headers.join(',')];
      exportData.forEach(row => {
        csvRows.push([
          row.No,
          `"${row.Chemical_Name.replace(/"/g, '""')}"`,
          row.Physical_State,
          `"${row.Current_Quantity}"`,
          `"${row.Calculated_Threshold}"`,
          `"${row.Deficit_Required}"`,
          `"${row.Location}"`,
          row.Expiry_Date,
          row.Status
        ].join(','));
      });
      exportToCSV('CIMS_Low_Stock_Report', csvRows.join('\n'));
    }
  };
}

/**
 * Generate Expiry Status Report
 */
export function generateExpiryReport(stock: CurrentStockItem[], lang: Language = 'en') {
  const analyzed = stock.map((item, idx) => {
    const expiry = getExpiryAnalysis(item.expiryDate);
    return {
      No: idx + 1,
      Chemical_Name: item.chemicalName,
      Current_Quantity: `${item.quantity} ${item.unit}`,
      Location: item.location,
      Expiry_Date: item.expiryDate,
      Days_Remaining: expiry.daysLeft < 0 ? `Expired (${Math.abs(expiry.daysLeft)} days ago)` : `${expiry.daysLeft} days`,
      Expiry_Status: expiry.expiryStatus,
      rawItem: item,
      expiryInfo: expiry
    };
  });

  // Sort by days left ascending (most urgent first)
  analyzed.sort((a, b) => a.expiryInfo.daysLeft - b.expiryInfo.daysLeft);

  const exportData = analyzed.map(a => ({
    No: a.No,
    Chemical_Name: a.Chemical_Name,
    Quantity: a.Current_Quantity,
    Location: a.Location,
    Expiry_Date: a.Expiry_Date,
    Days_Remaining: a.Days_Remaining,
    Expiry_Status: a.Expiry_Status
  }));

  return {
    items: analyzed,
    exportData,
    downloadExcel: () => exportToExcel('CIMS_Expiry_Audit_Report', exportData, 'ExpiryAudit'),
    downloadCSV: () => {
      const headers = ['No', 'Chemical_Name', 'Quantity', 'Location', 'Expiry_Date', 'Days_Remaining', 'Expiry_Status'];
      const csvRows = [headers.join(',')];
      exportData.forEach(row => {
        csvRows.push([
          row.No,
          `"${row.Chemical_Name.replace(/"/g, '""')}"`,
          `"${row.Quantity}"`,
          `"${row.Location}"`,
          row.Expiry_Date,
          `"${row.Days_Remaining}"`,
          row.Expiry_Status
        ].join(','));
      });
      exportToCSV('CIMS_Expiry_Audit_Report', csvRows.join('\n'));
    }
  };
}

/**
 * Generate Usage & Stock Transactions Report
 */
export function generateUsageTransactionsReport(transactions: StockTransaction[], lang: Language = 'en') {
  const exportData = transactions.map((t, idx) => ({
    No: idx + 1,
    Timestamp: new Date(t.timestamp).toLocaleString(),
    Transaction_Type: t.type,
    Chemical_Name: t.chemicalName,
    Quantity: `${t.quantity} ${t.unit}`,
    Performed_By: t.performedBy,
    Role: t.performedByRole,
    Reason: t.reason
  }));

  return {
    items: transactions,
    exportData,
    downloadExcel: () => exportToExcel('CIMS_Stock_Transactions_Usage_Report', exportData, 'Transactions'),
    downloadCSV: () => {
      const headers = ['No', 'Timestamp', 'Transaction_Type', 'Chemical_Name', 'Quantity', 'Performed_By', 'Role', 'Reason'];
      const csvRows = [headers.join(',')];
      exportData.forEach(row => {
        csvRows.push([
          row.No,
          `"${row.Timestamp}"`,
          row.Transaction_Type,
          `"${row.Chemical_Name.replace(/"/g, '""')}"`,
          `"${row.Quantity}"`,
          `"${row.Performed_By}"`,
          `"${row.Role}"`,
          `"${(row.Reason || '').replace(/"/g, '""')}"`
        ].join(','));
      });
      exportToCSV('CIMS_Stock_Transactions_Usage_Report', csvRows.join('\n'));
    }
  };
}

/**
 * Open Formatted Printable Report Dialog / Window
 */
export function printFormattedReport(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  summaryText?: string
) {
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) {
    alert('Please allow popups to preview printable report.');
    return;
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title} - Official CIMS Report</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 24px; color: #1e293b; }
          .header { border-bottom: 2px solid #166534; padding-bottom: 12px; margin-bottom: 20px; }
          .gov-badge { font-size: 11px; font-weight: bold; color: #166534; text-transform: uppercase; }
          h1 { margin: 4px 0; font-size: 20px; color: #0f172a; }
          .subtitle { font-size: 12px; color: #64748b; margin-top: 2px; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th { background-color: #f1f5f9; color: #334155; font-weight: 700; text-align: left; padding: 8px 10px; border: 1px solid #cbd5e1; }
          td { padding: 8px 10px; border: 1px solid #e2e8f0; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .summary-box { margin-top: 20px; padding: 12px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; font-size: 12px; color: #166534; font-weight: 600; }
          .footer { margin-top: 30px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px; display: flex; justify-content: space-between; }
          @media print {
            .no-print { display: none; }
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom: 16px; text-align: right;">
          <button onclick="window.print()" style="padding: 8px 16px; background-color: #166534; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold;">
            🖨️ Print / Save as PDF
          </button>
        </div>
        <div class="header">
          <div class="gov-badge">Federal Democratic Republic of Ethiopia • Ministry of Agriculture • EIAR</div>
          <h1>${title}</h1>
          <div class="subtitle">${subtitle} • Generated on ${new Date().toLocaleString()}</div>
        </div>
        <table>
          <thead>
            <tr>
              ${headers.map(h => `<th>${h}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
        ${summaryText ? `<div class="summary-box">${summaryText}</div>` : ''}
        <div class="footer">
          <span>Chemical Inventory Management System (CIMS)</span>
          <span>Official Lab Record • All rights reserved</span>
        </div>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}
