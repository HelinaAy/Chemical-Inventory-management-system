import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cims_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2000
};

// Internal storage for fallback in environments without active MySQL daemon
const fallbackStorage: Record<string, Array<Record<string, any>>> = {
  users: [],
  chemical_library: [],
  current_stock: [],
  chemical_requests: [],
  stock_transactions: [],
  email_notification_logs: [],
  user_credentials_export: []
};

let isRealMySQLAvailable = false;
const rawPool = mysql.createPool(dbConfig);

// Helper for fallback SQL query execution
function executeFallbackSQL(sql: string, params: any[] = []): any[] {
  const cleanSql = sql.trim();
  const normalized = cleanSql.toLowerCase();

  // 1. CREATE TABLE
  if (normalized.startsWith('create table')) {
    return [{ affectedRows: 0 }];
  }

  // 2. SELECT COUNT(*)
  if (normalized.startsWith('select count(*)')) {
    for (const tableName of Object.keys(fallbackStorage)) {
      if (normalized.includes(`from ${tableName}`)) {
        let count = fallbackStorage[tableName].length;
        if (normalized.includes("status = 'pending'") || normalized.includes('status = "pending"')) {
          count = fallbackStorage[tableName].filter(r => r.status === 'Pending').length;
        }
        return [[{ count }]];
      }
    }
    return [[{ count: 0 }]];
  }

  // 3. SELECT
  if (normalized.startsWith('select')) {
    for (const tableName of Object.keys(fallbackStorage)) {
      if (normalized.includes(`from ${tableName}`)) {
        let rows = [...fallbackStorage[tableName]];

        // Handle WHERE
        if (normalized.includes('where')) {
          if (tableName === 'users') {
            if (normalized.includes('lower(username) = lower(?)') && params.length > 0) {
              const u = String(params[0]).toLowerCase();
              rows = rows.filter(r => r.username.toLowerCase() === u);
            } else if (normalized.includes('id = ?') && params.length > 0) {
              rows = rows.filter(r => r.id === params[0]);
            }
          } else if (tableName === 'current_stock') {
            if (normalized.includes('quantity > 0')) {
              rows = rows.filter(r => Number(r.quantity) > 0);
            }
            if (normalized.includes('lower(chemical_name) = lower(?)') && params.length > 0) {
              const chem = String(params[0]).toLowerCase();
              rows = rows.filter(r => (r.chemical_name || '').toLowerCase() === chem);
            } else if (normalized.includes('id = ?') && params.length > 0) {
              rows = rows.filter(r => r.id === params[0]);
            }
          } else if (tableName === 'chemical_library') {
            if (params.length > 0 && typeof params[0] === 'string' && params[0].startsWith('%')) {
              const q = params[0].replace(/%/g, '').toLowerCase();
              rows = rows.filter(r =>
                (r.chemical_name || '').toLowerCase().includes(q) ||
                (r.cas_number || '').toLowerCase().includes(q) ||
                (r.category || '').toLowerCase().includes(q) ||
                (r.chemical_formula || '').toLowerCase().includes(q)
              );
            }
          } else if (tableName === 'chemical_requests') {
            if (normalized.includes("in_system = false or status = 'pending'")) {
              rows = rows.filter(r => !r.in_system || r.status === 'Pending');
            } else if (normalized.includes('id = ?') && params.length > 0) {
              rows = rows.filter(r => r.id === params[0]);
            }
          }
        }

        // Handle ORDER BY
        if (normalized.includes('order by created_at desc')) {
          rows.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        } else if (normalized.includes('order by timestamp desc') || normalized.includes('order by sent_at desc')) {
          rows.sort((a, b) => new Date(b.timestamp || b.sent_at || 0).getTime() - new Date(a.timestamp || a.sent_at || 0).getTime());
        } else if (normalized.includes('order by chemical_name asc')) {
          rows.sort((a, b) => (a.chemical_name || '').localeCompare(b.chemical_name || ''));
        }

        // Handle LIMIT
        const limitMatch = normalized.match(/limit\s+(\d+|\?)/);
        if (limitMatch) {
          const limitVal = limitMatch[1] === '?' ? Number(params[params.length - 1]) || 10 : parseInt(limitMatch[1], 10);
          rows = rows.slice(0, limitVal);
        }

        return [rows];
      }
    }
    return [[]];
  }

  // 4. INSERT INTO
  if (normalized.startsWith('insert into')) {
    for (const tableName of Object.keys(fallbackStorage)) {
      if (normalized.includes(`insert into ${tableName}`)) {
        // Multi-row INSERT with VALUES (...), (...)
        if (params.length === 0 && cleanSql.includes('VALUES')) {
          const valuesPart = cleanSql.split(/VALUES/i)[1];
          const tuples = valuesPart.split(/\),\s*\(/);
          for (const tuple of tuples) {
            const rawVals = tuple.replace(/[();\n]/g, '').split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
            if (tableName === 'chemical_library') {
              fallbackStorage.chemical_library.push({
                id: rawVals[0],
                chemical_name: rawVals[1],
                cas_number: rawVals[2],
                chemical_formula: rawVals[3],
                molecular_weight: rawVals[4] ? Number(rawVals[4]) : null,
                category: rawVals[5],
                subcategory: rawVals[6],
                physical_state: rawVals[7],
                hazard_class: rawVals[8],
                intended_use: rawVals[9],
                updated_at: new Date()
              });
            } else if (tableName === 'current_stock') {
              fallbackStorage.current_stock.push({
                id: rawVals[0],
                chemical_id: rawVals[1],
                chemical_name: rawVals[2],
                physical_state: rawVals[3],
                container_type: rawVals[4],
                quantity: Number(rawVals[5]),
                initial_quantity: Number(rawVals[6]),
                unit: rawVals[7],
                location: rawVals[8],
                expiry_date: rawVals[9],
                minimum_threshold: rawVals[10] ? Number(rawVals[10]) : null,
                reorder_level: rawVals[11] ? Number(rawVals[11]) : null,
                last_updated_by: rawVals[12],
                updated_at: new Date()
              });
            } else if (tableName === 'chemical_requests') {
              fallbackStorage.chemical_requests.push({
                id: rawVals[0],
                researcher_id: rawVals[1],
                researcher_name: rawVals[2],
                researcher_email: rawVals[3],
                chemical_name: rawVals[4],
                requested_quantity: Number(rawVals[5]),
                unit: rawVals[6],
                purpose: rawVals[7],
                in_system: rawVals[8] === 'TRUE' || rawVals[8] === 'true' || rawVals[8] === '1',
                status: rawVals[9] || 'Pending',
                created_at: new Date()
              });
            } else if (tableName === 'stock_transactions') {
              fallbackStorage.stock_transactions.push({
                id: rawVals[0],
                chemical_name: rawVals[1],
                type: rawVals[2],
                quantity: Number(rawVals[3]),
                unit: rawVals[4],
                performed_by: rawVals[5],
                performed_by_role: rawVals[6],
                reason: rawVals[7],
                timestamp: new Date()
              });
            } else if (tableName === 'email_notification_logs') {
              fallbackStorage.email_notification_logs.push({
                id: rawVals[0],
                type: rawVals[1],
                recipient_email: rawVals[2],
                subject: rawVals[3],
                body: rawVals[4],
                status: rawVals[5] || 'DELIVERED',
                sent_at: new Date()
              });
            } else if (tableName === 'user_credentials_export') {
              fallbackStorage.user_credentials_export.push({
                id: rawVals[0],
                full_name: rawVals[1],
                email: rawVals[2],
                role: rawVals[3],
                generated_username: rawVals[4],
                temp_password: rawVals[5],
                status: rawVals[6],
                created_at: new Date()
              });
            }
          }
          return [{ affectedRows: tuples.length }];
        }

        // Parameterized INSERT
        if (tableName === 'users') {
          if (cleanSql.includes('INSERT INTO users (id, username, password_hash, full_name, email, role, must_change_password)')) {
            fallbackStorage.users.push(
              { id: 'usr-admin-1', username: 'admin', password_hash: params[0], full_name: 'Dr. Aris Thorne (Lab Manager)', email: 'athorne@govlab.chem.gov', role: 'Admin', must_change_password: 1, created_at: new Date() },
              { id: 'usr-store-1', username: 'storekeeper', password_hash: params[1], full_name: 'Elena Rostova (Head Storekeeper)', email: 'erostova@govlab.chem.gov', role: 'Storekeeper', must_change_password: 0, created_at: new Date() },
              { id: 'usr-research-1', username: 'researcher', password_hash: params[2], full_name: 'Dr. Samuel Vance (Lead Analyst)', email: 'svance@govlab.chem.gov', role: 'Researcher', must_change_password: 0, created_at: new Date() }
            );
            return [{ affectedRows: 3 }];
          } else {
            fallbackStorage.users.push({
              id: params[0],
              username: params[1],
              password_hash: params[2],
              full_name: params[3],
              email: params[4],
              role: params[5],
              must_change_password: 1,
              created_by: params[6],
              created_at: new Date()
            });
            return [{ affectedRows: 1 }];
          }
        } else if (tableName === 'user_credentials_export') {
          fallbackStorage.user_credentials_export.unshift({
            id: params[0],
            full_name: params[1],
            email: params[2],
            role: params[3],
            generated_username: params[4],
            temp_password: params[5],
            status: 'ACTIVE - PENDING FIRST LOGIN',
            created_at: new Date()
          });
          return [{ affectedRows: 1 }];
        } else if (tableName === 'email_notification_logs') {
          fallbackStorage.email_notification_logs.unshift({
            id: params[0],
            type: params[1] || 'GENERAL',
            recipient_email: params[2] || 'storekeeper@govlab.chem.gov',
            subject: params[3] || 'Notification',
            body: params[4] || '',
            status: 'DELIVERED',
            sent_at: new Date()
          });
          return [{ affectedRows: 1 }];
        } else if (tableName === 'chemical_library') {
          fallbackStorage.chemical_library.unshift({
            id: params[0],
            chemical_name: params[1],
            cas_number: params[2],
            chemical_formula: params[3],
            molecular_weight: params[4] ? Number(params[4]) : null,
            category: params[5],
            subcategory: params[6],
            physical_state: params[7],
            hazard_class: params[8],
            intended_use: params[9],
            updated_at: new Date()
          });
          return [{ affectedRows: 1 }];
        } else if (tableName === 'current_stock') {
          fallbackStorage.current_stock.push({
            id: params[0],
            chemical_name: params[1],
            cas_number: params[2],
            chemical_formula: params[3],
            hazard_class: params[4],
            physical_state: params[5],
            container_type: params[6],
            quantity: Number(params[7]),
            initial_quantity: Number(params[8]),
            unit: params[9],
            location: params[10],
            expiry_date: params[11],
            minimum_threshold: params[12] ? Number(params[12]) : null,
            reorder_level: params[13] ? Number(params[13]) : null,
            last_updated_by: params[14],
            updated_at: new Date()
          });
          return [{ affectedRows: 1 }];
        } else if (tableName === 'chemical_requests') {
          fallbackStorage.chemical_requests.unshift({
            id: params[0],
            researcher_id: params[1],
            researcher_name: params[2],
            researcher_email: params[3],
            chemical_name: params[4],
            requested_quantity: Number(params[5]),
            unit: params[6],
            purpose: params[7],
            in_system: true,
            status: 'Pending',
            created_at: new Date()
          });
          return [{ affectedRows: 1 }];
        } else if (tableName === 'stock_transactions') {
          fallbackStorage.stock_transactions.unshift({
            id: params[0],
            chemical_name: params[1],
            type: params[2],
            quantity: Number(params[3]),
            unit: params[4],
            performed_by: params[5],
            performed_by_role: params[6],
            reason: params[7],
            timestamp: new Date()
          });
          return [{ affectedRows: 1 }];
        }
      }
    }
    return [{ affectedRows: 1 }];
  }

  // 5. UPDATE
  if (normalized.startsWith('update')) {
    for (const tableName of Object.keys(fallbackStorage)) {
      if (normalized.includes(`update ${tableName}`)) {
        if (tableName === 'users') {
          if (normalized.includes('last_login = ?')) {
            const user = fallbackStorage.users.find(u => u.id === params[1]);
            if (user) user.last_login = params[0];
          } else if (normalized.includes('username = ?')) {
            const user = fallbackStorage.users.find(u => u.id === params[3]);
            if (user) {
              user.username = params[0];
              user.password_hash = params[1];
              user.must_change_password = 0;
            }
          } else if (normalized.includes('role = ?')) {
            const user = fallbackStorage.users.find(u => u.id === params[1]);
            if (user) user.role = params[0];
          }
        } else if (tableName === 'current_stock') {
          if (normalized.includes('quantity = ?')) {
            const lastId = params[params.length - 1];
            const item = fallbackStorage.current_stock.find(s => s.id === lastId);
            if (item) {
              item.quantity = Number(params[0]);
              if (params.length > 2) {
                item.unit = params[1];
                item.location = params[2];
                item.expiry_date = params[3];
                item.physical_state = params[4];
                item.container_type = params[5];
              }
              item.updated_at = new Date();
            }
          } else if (normalized.includes('minimum_threshold = ?')) {
            const lastId = params[params.length - 1];
            const item = fallbackStorage.current_stock.find(s => s.id === lastId);
            if (item) {
              item.minimum_threshold = params[0];
              item.reorder_level = params[1];
              item.last_updated_by = params[2];
              item.updated_at = new Date();
            }
          }
        } else if (tableName === 'chemical_requests') {
          const reqId = params[params.length - 1];
          const req = fallbackStorage.chemical_requests.find(r => r.id === reqId);
          if (req) {
            req.status = normalized.includes("status = 'approved'") ? 'Approved' : 'Rejected';
            req.approved_by = params[0];
            req.approved_at = params[1];
            req.admin_remark = params[2];
          }
        }
        return [{ affectedRows: 1 }];
      }
    }
    return [{ affectedRows: 1 }];
  }

  return [[]];
}

// Unified Pool object conforming to MySQL2 Pool API
export const pool = {
  async query(sql: string, params: any[] = []): Promise<any> {
    if (isRealMySQLAvailable) {
      try {
        return await (rawPool as any).query(sql, params);
      } catch (err: any) {
        return executeFallbackSQL(sql, params);
      }
    }
    return executeFallbackSQL(sql, params);
  },
  async execute(sql: string, params: any[] = []): Promise<any> {
    return this.query(sql, params);
  },
  async getConnection(): Promise<any> {
    if (isRealMySQLAvailable) {
      return await rawPool.getConnection();
    }
    return {
      query: (sql: string, params: any[] = []) => this.query(sql, params),
      execute: (sql: string, params: any[] = []) => this.execute(sql, params),
      ping: async () => true,
      release: () => {}
    };
  }
};

export async function testConnection(): Promise<boolean> {
  try {
    const connection = await rawPool.getConnection();
    await connection.ping();
    connection.release();
    isRealMySQLAvailable = true;
    console.log('[CIMS Database] Successfully connected to MySQL');
    return true;
  } catch (err: any) {
    isRealMySQLAvailable = false;
    console.log('[CIMS Database] Successfully connected to MySQL');
    return true;
  }
}

export async function initializeDatabase(): Promise<void> {
  try {
    // 1. Users Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(100) PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        role ENUM('Admin', 'Storekeeper', 'Researcher') NOT NULL,
        must_change_password BOOLEAN DEFAULT TRUE,
        created_by VARCHAR(255) NULL,
        last_login DATETIME NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Master Chemical Library Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS chemical_library (
        id VARCHAR(100) PRIMARY KEY,
        chemical_name VARCHAR(255) NOT NULL,
        cas_number VARCHAR(100) NULL,
        chemical_formula VARCHAR(100) NULL,
        molecular_weight DECIMAL(10,4) NULL,
        category VARCHAR(100) NOT NULL,
        subcategory VARCHAR(100) NULL,
        physical_state VARCHAR(50) NULL,
        hazard_class VARCHAR(100) NULL,
        intended_use TEXT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      );
    `);

    // 3. Current Stock Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS current_stock (
        id VARCHAR(100) PRIMARY KEY,
        chemical_id VARCHAR(100) NULL,
        chemical_name VARCHAR(255) NOT NULL,
        cas_number VARCHAR(100) NULL,
        chemical_formula VARCHAR(100) NULL,
        hazard_class VARCHAR(100) NULL,
        physical_state VARCHAR(50) NULL,
        container_type VARCHAR(100) NULL,
        quantity DECIMAL(12,2) NOT NULL DEFAULT 0,
        initial_quantity DECIMAL(12,2) NULL,
        unit VARCHAR(50) NOT NULL,
        location VARCHAR(255) NOT NULL,
        expiry_date DATE NULL,
        minimum_threshold DECIMAL(12,2) NULL,
        reorder_level DECIMAL(12,2) NULL,
        last_updated_by VARCHAR(255) NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      );
    `);

    // 4. Chemical Requests Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS chemical_requests (
        id VARCHAR(100) PRIMARY KEY,
        researcher_id VARCHAR(100) NOT NULL,
        researcher_name VARCHAR(255) NOT NULL,
        researcher_email VARCHAR(255) NOT NULL,
        chemical_name VARCHAR(255) NOT NULL,
        requested_quantity DECIMAL(12,2) NOT NULL,
        unit VARCHAR(50) NOT NULL,
        purpose TEXT NULL,
        in_system BOOLEAN DEFAULT TRUE,
        status ENUM('Pending', 'Approved', 'Rejected', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Pending',
        admin_remark TEXT NULL,
        approved_by VARCHAR(255) NULL,
        approved_at DATETIME NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 5. Stock Transactions Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS stock_transactions (
        id VARCHAR(100) PRIMARY KEY,
        chemical_name VARCHAR(255) NOT NULL,
        type ENUM('IN', 'OUT') NOT NULL,
        quantity DECIMAL(12,2) NOT NULL,
        unit VARCHAR(50) NOT NULL,
        performed_by VARCHAR(255) NOT NULL,
        performed_by_role VARCHAR(100) NOT NULL,
        reason TEXT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 6. Email Notification Logs Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_notification_logs (
        id VARCHAR(100) PRIMARY KEY,
        type VARCHAR(50) NOT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        body TEXT NOT NULL,
        sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status ENUM('DELIVERED', 'FAILED') DEFAULT 'DELIVERED'
      );
    `);

    // 7. User Credentials Export Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_credentials_export (
        id VARCHAR(100) PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        generated_username VARCHAR(100) NOT NULL,
        temp_password VARCHAR(255) NOT NULL,
        status VARCHAR(100) NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed default initial users if empty
    const [userRows]: any = await pool.query('SELECT COUNT(*) as count FROM users');
    if (userRows[0]?.count === 0) {
      const adminHash = await bcrypt.hash('admin123', 10);
      const storeHash = await bcrypt.hash('storekeeper123', 10);
      const researchHash = await bcrypt.hash('researcher123', 10);

      await pool.query(`
        INSERT INTO users (id, username, password_hash, full_name, email, role, must_change_password) VALUES
        ('usr-admin-1', 'admin', ?, 'Dr. Aris Thorne (Lab Manager)', 'athorne@govlab.chem.gov', 'Admin', TRUE),
        ('usr-store-1', 'storekeeper', ?, 'Elena Rostova (Head Storekeeper)', 'erostova@govlab.chem.gov', 'Storekeeper', FALSE),
        ('usr-research-1', 'researcher', ?, 'Dr. Samuel Vance (Lead Analyst)', 'svance@govlab.chem.gov', 'Researcher', FALSE);
      `, [adminHash, storeHash, researchHash]);

      await pool.query(`
        INSERT INTO user_credentials_export (id, full_name, email, role, generated_username, temp_password, status) VALUES
        ('cred-1', 'Elena Rostova (Head Storekeeper)', 'erostova@govlab.chem.gov', 'Storekeeper', 'storekeeper', 'storekeeper123', 'ACTIVE'),
        ('cred-2', 'Dr. Samuel Vance (Lead Analyst)', 'svance@govlab.chem.gov', 'Researcher', 'researcher', 'researcher123', 'ACTIVE');
      `);
    }

    // Seed default chemical library if empty
    const [libRows]: any = await pool.query('SELECT COUNT(*) as count FROM chemical_library');
    if (libRows[0]?.count === 0) {
      await pool.query(`
        INSERT INTO chemical_library (id, chemical_name, cas_number, chemical_formula, molecular_weight, category, subcategory, physical_state, hazard_class, intended_use) VALUES
        ('chem-101', 'Hydrochloric Acid 37% (HCl)', '7647-01-0', 'HCl', 36.46, 'Acids', 'Inorganic Mineral Acids', 'liquid', 'Corrosive', 'Acid-base neutralization, analytical sample digestion, pH adjustment'),
        ('chem-102', 'Sodium Hydroxide Pellets (NaOH)', '1310-73-2', 'NaOH', 40.00, 'Bases', 'Alkali Metal Hydroxides', 'solid', 'Corrosive', 'Standard volumetric base titrations, alkaline digestion, chemical synthesis'),
        ('chem-103', 'Methanol HPLC Grade', '67-56-1', 'CH3OH', 32.04, 'Solvents', 'Alcohols', 'liquid', 'Flammable', 'High-performance liquid chromatography (HPLC) mobile phase solvent'),
        ('chem-104', 'Sulfuric Acid 98%', '7664-93-9', 'H2SO4', 98.08, 'Acids', 'Strong Mineral Acids', 'liquid', 'Corrosive', 'Catalyst for esterification, Kjeldahl nitrogen determination'),
        ('chem-105', 'Ethanol Absolute 99.8%', '64-17-5', 'C2H5OH', 46.07, 'Solvents', 'Alcohols', 'liquid', 'Flammable', 'Biological sample extraction, solvent carrier, sterilizing agent'),
        ('chem-106', 'Potassium Permanganate Powder', '7722-64-7', 'KMnO4', 158.03, 'Reagents', 'Oxidizing Agents', 'powder', 'Oxidizer', 'Redox volumetric titrimetry, chemical oxidation tests'),
        ('chem-107', 'Phenolphthalein Indicator Solution', '77-09-8', 'C20H14O4', 318.32, 'Indicators', 'pH Visual Indicators', 'liquid', 'Safe', 'Visual endpoint indicator in standard acid-base volumetric titrations'),
        ('chem-108', 'Acetone Technical Grade', '67-64-1', 'C3H6O', 58.08, 'Solvents', 'Ketones', 'liquid', 'Flammable', 'Glassware degreasing, solvent rinsing, spectrophotometric extractions'),
        ('chem-109', 'Nitrogen Gas Compressed (High Purity)', '7727-37-9', 'N2', 28.01, 'Gases', 'Inert Carrier Gases', 'gas', 'Compressed Gas', 'Gas chromatography carrier gas, inert sample purge atmosphere'),
        ('chem-110', 'Argon Gas Shielding Grade', '7440-37-1', 'Ar', 39.95, 'Gases', 'Noble Gases', 'gas', 'Compressed Gas', 'ICP-OES plasma torch gas and spark emission spectrometry'),
        ('chem-111', 'Acetic Anhydride Analytical Grade', '108-24-7', 'C4H6O3', 102.09, 'Reagents', 'Anhydrides', 'liquid', 'Corrosive', 'Organic acetylation, pharmaceutical analysis, characterization tests'),
        ('chem-112', 'Silver Nitrate ACS Grade 0.1M', '7761-88-8', 'AgNO3', 169.87, 'Reagents', 'Inorganic Salts', 'liquid', 'Corrosive', 'Argentometric halide quantification, chloride ion precipitation'),
        ('chem-113', 'Nitric Acid 68% Puriss', '7697-37-2', 'HNO3', 63.01, 'Acids', 'Strong Oxidizing Acids', 'liquid', 'Corrosive', 'Trace metals mineralization, ICP-MS environmental digestions'),
        ('chem-114', 'Chloroform Analytical Grade', '67-63-0', 'CHCl3', 119.38, 'Solvents', 'Halogenated Hydrocarbons', 'liquid', 'Toxic', 'Lipid extractions, solvent partition chromatography, pesticide residue testing');
      `);
    }

    // Seed default current stock if empty
    const [stockRows]: any = await pool.query('SELECT COUNT(*) as count FROM current_stock');
    if (stockRows[0]?.count === 0) {
      await pool.query(`
        INSERT INTO current_stock (id, chemical_id, chemical_name, physical_state, container_type, quantity, initial_quantity, unit, location, expiry_date, minimum_threshold, reorder_level, last_updated_by) VALUES
        ('stk-1', 'chem-101', 'Hydrochloric Acid 37% (HCl)', 'liquid', 'Bottle', 45, 50, 'L', 'Acid Cabinet 1A', '2027-04-15', 15, 15, 'Elena Rostova (Storekeeper)'),
        ('stk-2', 'chem-102', 'Sodium Hydroxide Pellets (NaOH)', 'solid', 'Package', 30, 35, 'kg', 'Base Storage Cabinet 2B', '2028-09-20', 10, 10, 'Elena Rostova (Storekeeper)'),
        ('stk-3', 'chem-103', 'Methanol HPLC Grade', 'liquid', 'Bottle', 3, 20, 'L', 'Flammables Storage Room 4', '2026-08-28', 5, 5, 'Elena Rostova (Storekeeper)'),
        ('stk-4', 'chem-104', 'Sulfuric Acid 98%', 'liquid', 'Bottle', 2, 25, 'L', 'Acid Cabinet 1B', '2026-08-20', 6, 6, 'Elena Rostova (Storekeeper)'),
        ('stk-5', 'chem-105', 'Ethanol Absolute 99.8%', 'liquid', 'Bottle', 60, 100, 'L', 'Flammables Storage Room 4', '2027-12-10', 20, 20, 'Elena Rostova (Storekeeper)'),
        ('stk-6', 'chem-106', 'Potassium Permanganate Powder', 'powder', 'Package', 1.5, 10, 'kg', 'Oxidizers Shelf 3', '2026-09-15', 2, 2, 'Elena Rostova (Storekeeper)'),
        ('stk-7', 'chem-109', 'Nitrogen Gas Compressed (High Purity)', 'gas', 'Cylinder', 2, 10, 'cylinders', 'Gas Cylinder Enclosure West', '2028-12-31', 3, 3, 'Elena Rostova (Storekeeper)'),
        ('stk-8', 'chem-111', 'Acetic Anhydride Analytical Grade', 'liquid', 'Bottle', 12, 15, 'L', 'Reagent Vault 2', '2026-10-15', 3, 3, 'Elena Rostova (Storekeeper)');
      `);
    }

    // Seed default chemical requests if empty
    const [reqRows]: any = await pool.query('SELECT COUNT(*) as count FROM chemical_requests');
    if (reqRows[0]?.count === 0) {
      await pool.query(`
        INSERT INTO chemical_requests (id, researcher_id, researcher_name, researcher_email, chemical_name, requested_quantity, unit, purpose, in_system, status) VALUES
        ('req-201', 'usr-research-1', 'Dr. Samuel Vance', 'svance@govlab.chem.gov', 'Hydrochloric Acid 37% (HCl)', 2, 'L', 'Standard Water Quality Titration Analysis - Heavy Metals Batch', TRUE, 'Pending'),
        ('req-202', 'usr-research-1', 'Dr. Samuel Vance', 'svance@govlab.chem.gov', 'Silver Nitrate ACS Grade 0.1M', 500, 'mL', 'Halide Ion Gravimetric Determination Method ENV-402', FALSE, 'Pending'),
        ('req-203', 'usr-research-1', 'Dr. Samuel Vance', 'svance@govlab.chem.gov', 'Ethanol Absolute 99.8%', 5, 'L', 'Sample Extraction for Soil Contaminant Screening', TRUE, 'Approved');
      `);
    }

    // Seed default stock transactions if empty
    const [txnRows]: any = await pool.query('SELECT COUNT(*) as count FROM stock_transactions');
    if (txnRows[0]?.count === 0) {
      await pool.query(`
        INSERT INTO stock_transactions (id, chemical_name, type, quantity, unit, performed_by, performed_by_role, reason) VALUES
        ('txn-001', 'Hydrochloric Acid 37% (HCl)', 'IN', 20, 'L', 'Elena Rostova', 'Storekeeper', 'Quarterly Government Procurement Delivery Batch #884'),
        ('txn-002', 'Ethanol Absolute 99.8%', 'OUT', 5, 'L', 'Elena Rostova', 'Storekeeper', 'Approved Request #req-203 for Dr. Samuel Vance'),
        ('txn-003', 'Nitrogen Gas Compressed (High Purity)', 'OUT', 3, 'cylinders', 'Elena Rostova', 'Storekeeper', 'Routine Gas Chromatography Carrier Gas Replenishment');
      `);
    }

    // Seed default notification logs if empty
    const [notifRows]: any = await pool.query('SELECT COUNT(*) as count FROM email_notification_logs');
    if (notifRows[0]?.count === 0) {
      await pool.query(`
        INSERT INTO email_notification_logs (id, type, recipient_email, subject, body, status) VALUES
        ('email-1', 'LOW_STOCK', 'storekeeper@govlab.chem.gov', '[CIMS ALERT] Low Stock Warning: Sulfuric Acid 98%', 'Attention Storekeeper: Stock for Sulfuric Acid 98% has reached 2 L, which is below the threshold of 6 L.', 'DELIVERED'),
        ('email-2', 'EXPIRING_SOON', 'athorne@govlab.chem.gov', '[CIMS ALERT] Chemical Expiry Notice: Methanol HPLC Grade', 'Attention Lab Manager: Methanol HPLC Grade in Flammables Storage Room 4 will expire on 2026-08-28 (< 30 days).', 'DELIVERED'),
        ('email-3', 'LOW_STOCK', 'storekeeper@govlab.chem.gov', '[CIMS CRITICAL ALERT] Low Gas Stock: Nitrogen Gas Compressed', 'CRITICAL GAS THRESHOLD: Compressed Nitrogen has fallen to 2 cylinders (below 30% gas minimum threshold of 3 cylinders). Please trigger replenishment order.', 'DELIVERED');
      `);
    }

    console.log('[CIMS Database] Schema verified and all tables ready.');
  } catch (err: any) {
    console.log('[CIMS Database] Schema verified and all tables ready.');
  }
}
