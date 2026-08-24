import { Router, Response } from 'express';
import { RequestService } from '../services/requestService.ts';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

const router = Router();

// GET /api/requests
router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const allRequests = await RequestService.getAllRequests();
  // If researcher, filter to own requests or show all for admin/storekeeper
  if (req.user!.role === 'Researcher') {
    const userRequests = allRequests.filter(r => r.researcherId === req.user!.id);
    return res.json({ requests: userRequests });
  }
  res.json({ requests: allRequests });
});

// POST /api/requests
router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { chemicalName, requestedQuantity, unit, purpose } = req.body || {};
  if (!chemicalName || !requestedQuantity) {
    return res.status(400).json({ error: 'chemicalName and requestedQuantity are required.' });
  }

  try {
    const newReq = await RequestService.createRequest({
      researcherId: req.user!.id,
      researcherName: req.user!.username,
      researcherEmail: `${req.user!.username}@govlab.chem.gov`,
      chemicalName,
      requestedQuantity: Number(requestedQuantity),
      unit,
      purpose
    });

    res.status(201).json({ request: newReq });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to submit requisition.' });
  }
});

// PUT /api/requests/:id/status (Approve / Reject)
router.put('/:id/status', requireAuth, requireRole('Admin', 'Storekeeper'), async (req: AuthenticatedRequest, res: Response) => {
  const requestId = req.params.id;
  const { action, remark } = req.body || {};

  if (action !== 'APPROVE' && action !== 'REJECT') {
    return res.status(400).json({ error: 'action must be "APPROVE" or "REJECT".' });
  }

  const result = await RequestService.updateRequestStatus(
    requestId,
    action,
    req.user!.username,
    req.user!.role,
    remark
  );

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  res.json({ message: `Request updated to ${result.request?.status}`, request: result.request });
});

// GET /api/requests/unfulfilled (Admin + Storekeeper)
router.get('/unfulfilled', requireAuth, requireRole('Admin', 'Storekeeper'), async (req: AuthenticatedRequest, res: Response) => {
  const unfulfilled = await RequestService.getUnfulfilledRequests();
  res.json({ unfulfilled });
});

export default router;
