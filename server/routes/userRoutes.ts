import { Router, Response } from 'express';
import { UserService } from '../services/userService.ts';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

const router = Router();

// GET /api/users
router.get('/', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const users = await UserService.getAllUsers();
  res.json({ users });
});

// POST /api/users
router.post('/', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { fullName, email, role } = req.body || {};
  if (!fullName || !email || !role) {
    return res.status(400).json({ error: 'fullName, email, and role are required.' });
  }

  const result = await UserService.createUser({
    fullName,
    email,
    role,
    createdByAdminId: req.user!.id
  });

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  res.status(201).json(result);
});

// POST /api/users/bulk
router.post('/bulk', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { users } = req.body || {};
  if (!Array.isArray(users) || users.length === 0) {
    return res.status(400).json({ error: 'Array of user objects required in "users" field.' });
  }

  const result = await UserService.bulkUploadUsers(users, req.user!.id);
  res.json(result);
});

// GET /api/users/credentials-export
router.get('/credentials-export', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const credentials = await UserService.getExportCredentials();
  res.json({ credentials });
});

// PUT /api/users/:id/role
router.put('/:id/role', requireAuth, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = req.params.id;
  const { newRole } = req.body || {};

  if (!newRole) {
    return res.status(400).json({ error: 'newRole is required.' });
  }

  const result = await UserService.changeUserRole(targetUserId, newRole, req.user!.id);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  res.json({ message: 'User role updated successfully.' });
});

export default router;
