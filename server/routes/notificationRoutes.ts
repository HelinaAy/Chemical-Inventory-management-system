import { Router, Response } from 'express';
import { NotificationService } from '../services/notificationService.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

const router = Router();

// GET /api/notifications/logs
router.get('/logs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const logs = await NotificationService.getEmailLogs();
  res.json({ logs });
});

// GET /api/notifications/stats
router.get('/stats', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const stats = await NotificationService.getDashboardStats();
  res.json({ stats });
});

export default router;
