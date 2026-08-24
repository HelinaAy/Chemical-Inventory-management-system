import bcrypt from 'bcryptjs';
import { pool } from '../config/db.ts';
import type { User, UserCredentialExport, UserRole } from '../models/types.ts';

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

function mapCredentialExportRow(row: any): UserCredentialExport {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role as UserRole,
    generatedUsername: row.generated_username,
    tempPassword: row.temp_password,
    status: row.status,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()
  };
}

export class UserService {
  static async getAllUsers(): Promise<User[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
      return (rows || []).map(mapUserRow);
    } catch (err) {
      console.error('[UserService.getAllUsers]', err);
      return [];
    }
  }

  static async getExportCredentials(): Promise<UserCredentialExport[]> {
    try {
      const [rows]: any = await pool.query('SELECT * FROM user_credentials_export ORDER BY created_at DESC');
      return (rows || []).map(mapCredentialExportRow);
    } catch (err) {
      console.error('[UserService.getExportCredentials]', err);
      return [];
    }
  }

  static async createUser(data: {
    fullName: string;
    email: string;
    role: UserRole;
    createdByAdminId: string;
  }): Promise<{ success: boolean; user?: User; credentials?: UserCredentialExport; error?: string }> {
    try {
      // Verify creator is Admin
      const [adminRows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [data.createdByAdminId]);
      const creator = adminRows[0];
      if (!creator || creator.role !== 'Admin') {
        return { success: false, error: 'Access denied. Only an active Admin can create users.' };
      }

      // Generate clean username and temp password
      const namePart = data.fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'user';
      const randNum = Math.floor(100 + Math.random() * 900);
      let username = `gov_${namePart}`;

      // Check uniqueness in users table
      let counter = 1;
      while (true) {
        const [existing]: any = await pool.query(
          'SELECT id FROM users WHERE LOWER(username) = LOWER(?)',
          [username]
        );
        if (!existing || existing.length === 0) break;
        username = `gov_${namePart}${counter++}`;
      }

      const tempPassword = `Temp#${randNum}!`;
      const passwordHash = await bcrypt.hash(tempPassword, 10);
      const newUserId = `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      await pool.query(
        `INSERT INTO users (id, username, password_hash, full_name, email, role, must_change_password, created_by)
         VALUES (?, ?, ?, ?, ?, ?, TRUE, ?)`,
        [newUserId, username, passwordHash, data.fullName, data.email, data.role, creator.full_name]
      );

      const credId = `cred-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await pool.query(
        `INSERT INTO user_credentials_export (id, full_name, email, role, generated_username, temp_password, status)
         VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE - PENDING FIRST LOGIN')`,
        [credId, data.fullName, data.email, data.role, username, tempPassword]
      );

      // Email log for new user onboarding
      const emailLogId = `email-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await pool.query(
        `INSERT INTO email_notification_logs (id, type, recipient_email, subject, body, status)
         VALUES (?, 'NEW_USER', ?, '[CIMS] Welcome to Government Lab CIMS - Account Credentials', ?, 'DELIVERED')`,
        [
          emailLogId,
          data.email,
          `Hello ${data.fullName},\n\nYour CIMS account has been provisioned.\nUsername: ${username}\nTemporary Password: ${tempPassword}\n\nPlease login at CIMS and update your username and password upon first access.`
        ]
      );

      const newUser: User = {
        id: newUserId,
        username,
        fullName: data.fullName,
        email: data.email,
        role: data.role,
        mustChangePassword: true,
        createdBy: creator.full_name,
        createdAt: new Date().toISOString()
      };

      const credExport: UserCredentialExport = {
        id: credId,
        fullName: data.fullName,
        email: data.email,
        role: data.role,
        generatedUsername: username,
        tempPassword,
        status: 'ACTIVE - PENDING FIRST LOGIN',
        createdAt: new Date().toISOString()
      };

      return { success: true, user: newUser, credentials: credExport };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to create user.' };
    }
  }

  static async bulkUploadUsers(
    userRows: Array<{ full_name: string; email: string; role: string }>,
    adminId: string
  ): Promise<{ createdCount: number; errors: string[]; credentials: UserCredentialExport[] }> {
    let createdCount = 0;
    const errors: string[] = [];
    const newCredentials: UserCredentialExport[] = [];

    for (let index = 0; index < userRows.length; index++) {
      const row = userRows[index];
      const fullName = row.full_name?.trim();
      const email = row.email?.trim();
      let role = (row.role?.trim() || 'Researcher') as UserRole;

      if (!fullName || !email) {
        errors.push(`Row ${index + 1}: Missing full_name or email.`);
        continue;
      }

      if (role !== 'Admin' && role !== 'Storekeeper' && role !== 'Researcher') {
        role = 'Researcher';
      }

      const res = await this.createUser({
        fullName,
        email,
        role,
        createdByAdminId: adminId
      });

      if (res.success && res.credentials) {
        createdCount++;
        newCredentials.push(res.credentials);
      } else if (res.error) {
        errors.push(`Row ${index + 1} (${fullName}): ${res.error}`);
      }
    }

    return { createdCount, errors, credentials: newCredentials };
  }

  static async changeUserRole(
    targetUserId: string,
    newRole: UserRole,
    adminId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const [adminRows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [adminId]);
      const admin = adminRows[0];
      if (!admin || admin.role !== 'Admin') {
        return { success: false, error: 'Only an active Admin can perform Admin replacement or role changes.' };
      }

      const [targetRows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [targetUserId]);
      if (!targetRows || targetRows.length === 0) {
        return { success: false, error: 'Target user not found.' };
      }

      await pool.query('UPDATE users SET role = ? WHERE id = ?', [newRole, targetUserId]);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update user role.' };
    }
  }
}
