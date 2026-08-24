import { Router, Response } from 'express';
import { ChemicalService } from '../services/chemicalService.ts';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

const router = Router();

// GET /api/library/search?q=
router.get('/search', async (req: AuthenticatedRequest, res: Response) => {
  const q = (req.query.q as string) || '';
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const chemicals = await ChemicalService.searchChemicalLibrary(q, limit);
  res.json({ chemicals, count: chemicals.length });
});

// GET /api/library
router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const library = await ChemicalService.getLibrary();
  res.json({ library });
});

// POST /api/library
router.post('/', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const newChem = await ChemicalService.addLibraryChemical(req.body || {});
    res.status(201).json({ chemical: newChem, message: 'Chemical successfully registered in Master Library.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to register chemical.' });
  }
});

// POST /api/library/bulk
router.post('/bulk', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Array of chemical items required in "items" field.' });
  }

  const result = await ChemicalService.bulkUploadLibrary(items);
  res.json(result);
});

export default router;
