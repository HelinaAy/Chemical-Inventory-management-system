import { Router, Response } from 'express';
import { ChemicalService } from '../services/chemicalService.ts';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

const router = Router();

// GET /api/chemicals/library
router.get('/library', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const library = await ChemicalService.getLibrary();
  res.json({ library });
});

// GET /api/chemicals/library/search?q=
router.get('/library/search', async (req: AuthenticatedRequest, res: Response) => {
  const q = (req.query.q as string) || '';
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const chemicals = await ChemicalService.searchChemicalLibrary(q, limit);
  res.json({ chemicals, count: chemicals.length });
});

// POST /api/chemicals/library (Admin only)
router.post('/library', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const newChem = await ChemicalService.addLibraryChemical(req.body || {});
    res.status(201).json({ chemical: newChem });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to add chemical to library.' });
  }
});

// POST /api/chemicals/library/bulk (Admin only)
router.post('/library/bulk', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Array of chemical items required in "items" field.' });
  }

  const result = await ChemicalService.bulkUploadLibrary(items);
  res.json(result);
});

// GET /api/chemicals/stock (Shared Admin, Storekeeper)
router.get('/stock', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const stock = await ChemicalService.getCurrentStock();
  res.json({ stock });
});

// GET /api/chemicals/in-stock (Only in-stock inventory quantity > 0, for Researchers)
router.get('/in-stock', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const stock = await ChemicalService.getInStockChemicals();
  res.json({ stock, count: stock.length });
});

// GET /api/chemicals/check-availability?name=... (Real-time stock check for requisition feedback)
router.get('/check-availability', async (req: AuthenticatedRequest, res: Response) => {
  const name = (req.query.name as string) || '';
  const result = await ChemicalService.checkChemicalAvailability(name);
  res.json(result);
});

// POST /api/chemicals/stock/bulk (Admin + Storekeeper)
router.post('/stock/bulk', requireAuth, requireRole('Admin', 'Storekeeper'), async (req: AuthenticatedRequest, res: Response) => {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Array of stock items required in "items" field.' });
  }

  const updatedBy = `${req.user!.username} (${req.user!.role})`;
  const result = await ChemicalService.bulkUploadStock(items, updatedBy);
  res.json(result);
});

// PUT /api/chemicals/stock/:id/threshold (Admin + Storekeeper explicit threshold update)
router.put('/stock/:id/threshold', requireAuth, requireRole('Admin', 'Storekeeper'), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { threshold } = req.body || {};
  const updatedBy = `${req.user!.username} (${req.user!.role})`;

  const result = await ChemicalService.updateStockThreshold(id, threshold, updatedBy);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  res.json({ message: 'Stock minimum threshold updated successfully.', item: result.item });
});

// POST /api/chemicals/stock/transaction (Stock IN / OUT)
router.post('/stock/transaction', requireAuth, requireRole('Admin', 'Storekeeper'), async (req: AuthenticatedRequest, res: Response) => {
  const { chemicalName, type, quantity, reason } = req.body || {};
  
  if (!chemicalName || !type || !quantity) {
    return res.status(400).json({ error: 'chemicalName, type (IN/OUT), and quantity are required.' });
  }

  if (type !== 'IN' && type !== 'OUT') {
    return res.status(400).json({ error: 'Type must be either "IN" or "OUT".' });
  }

  const result = await ChemicalService.processStockTransaction({
    chemicalName,
    type,
    quantity: Number(quantity),
    performedBy: req.user!.username,
    performedByRole: req.user!.role,
    reason
  });

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  res.json({ message: `Stock ${type} transaction successful.`, newQuantity: result.newQuantity });
});

// GET /api/chemicals/stock/transactions
router.get('/stock/transactions', requireAuth, requireRole('Admin', 'Storekeeper'), async (req: AuthenticatedRequest, res: Response) => {
  const transactions = await ChemicalService.getStockTransactions();
  res.json({ transactions });
});

// GET /api/chemicals/search?q=...&role=...
router.get('/search', async (req: AuthenticatedRequest, res: Response) => {
  const q = (req.query.q as string) || '';
  const role = (req.query.role as string) || req.user?.role;
  const results = await ChemicalService.searchChemicals(q, role);
  res.json(results);
});

export default router;
