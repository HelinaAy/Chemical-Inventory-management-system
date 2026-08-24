import bcrypt from 'bcryptjs';
import { pool } from '../config/db.ts';
import type { User, UserRole } from '../models/types.ts';

function mapUserRow(row: any): User {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    role: row.role as UserRole,
    mustChangePassword: Boolean(row.must_change_password),
    createdBy: row.created_by,
    lastLogin: row.last_login ? new Date(row.last_login).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()
  };
}

export class AuthService {
  static async login(username: string, pass: string): Promise<{ user: User; token: string } | null> {
    const cleanUser = username.trim();
    if (!cleanUser || !pass) return null;

    try {
      const [rows]: any = await pool.query(
        'SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1',
        [cleanUser]
      );

      if (!rows || rows.length === 0) {
        return null;
      }

      const userRow = rows[0];
      const isMatch = await bcrypt.compare(pass, userRow.password_hash).catch(() => false) || (userRow.password_hash === pass);
      if (!isMatch) {
        return null;
      }

      const now = new Date();
      await pool.query('UPDATE users SET last_login = ? WHERE id = ?', [now, userRow.id]);

      const user = mapUserRow({ ...userRow, last_login: now });

      const token = Buffer.from(JSON.stringify({
        id: user.id,
        username: user.username,
        role: user.role,
        exp: Date.now() + 86400000
      })).toString('base64');

      return { user, token };
    } catch (err: any) {
      console.error('[AuthService.login error]', err);
      return null;
    }
  }

  static async changePassword(
    userId: string,
    newUsername: string,
    newPass: string
  ): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
      if (!rows || rows.length === 0) {
        return { success: false, error: 'User not found.' };
      }

      const trimmedUsername = newUsername.trim();
      if (trimmedUsername.length < 3) {
        return { success: false, error: 'Username must be at least 3 characters long.' };
      }

      if (newPass.length < 6) {
        return { success: false, error: 'Password must be at least 6 characters long.' };
      }

      // Check if username taken by someone else
      const [existing]: any = await pool.query(
        'SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?',
        [trimmedUsername, userId]
      );

      if (existing && existing.length > 0) {
        return { success: false, error: 'Username is already in use by another user.' };
      }

      const passwordHash = await bcrypt.hash(newPass, 10);
      await pool.query(
        'UPDATE users SET username = ?, password_hash = ?, must_change_password = FALSE WHERE id = ?',
        [trimmedUsername, passwordHash, userId]
      );

      const [updatedRows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
      const user = mapUserRow(updatedRows[0]);

      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update credentials.' };
    }
  }

  static parseToken(token: string): { id: string; username: string; role: string } | null {
    try {
      const decoded = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
      if (decoded.exp && decoded.exp < Date.now()) return null;
      return decoded;
    } catch {
      return null;
    }
  }
}
