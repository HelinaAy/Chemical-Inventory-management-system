import { Router, Response } from 'express';
import { AuthService } from '../services/authService.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

const router = Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const result = await AuthService.login(username, password);
  if (!result) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  return res.json(result);
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { newUsername, newPassword } = req.body || {};
  if (!newUsername || !newPassword) {
    return res.status(400).json({ error: 'New username and new password are required.' });
  }

  const userId = req.user!.id;
  const result = await AuthService.changePassword(userId, newUsername, newPassword);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  return res.json({ message: 'Username and password updated successfully.', user: result.user });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.json({ user: req.user });
});

export default router;
