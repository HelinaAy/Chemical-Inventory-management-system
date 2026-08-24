export type UserRole = 'Admin' | 'Storekeeper' | 'Researcher';

export type Language = 'en' | 'am';

export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
  createdAt: string;
  createdBy?: string;
  lastLogin?: string;
}

export interface UserCredentialExport {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  generatedUsername: string;
  tempPassword: string;
  status: string;
  createdAt: string;
}

export type ChemicalState = 'liquid' | 'solid' | 'powder' | 'gas';

export type ContainerType = 'Bottle' | 'Package' | 'Cylinder';

export type ExpiryStatus = 'EXPIRED' | 'NEAR_EXPIRY' | 'EXPIRING_SOON' | 'SAFE';

export interface ChemicalItem {
  id: string;
  chemicalName: string; // chemical_name
  casNumber?: string; // cas_number (e.g. 7647-01-0)
  chemicalFormula?: string; // chemical_formula (e.g. HCl)
  molecularWeight?: number; // molecular_weight (e.g. 36.46)
  category: string; // e.g. Acids, Bases, Solvents, Gases, Reagents, Indicators
  subcategory?: string; // e.g. Mineral Acids, Alcohols, Alkali Hydroxides
  state?: ChemicalState; // physical_state: liquid, solid, powder, gas
  physicalState?: ChemicalState; // alias for physical_state
  hazardClass?: string; // hazard_class: Corrosive, Flammable, Toxic, Oxidizer, Compressed Gas, Safe
  intendedUse?: string; // intended_use: testing, titration, solvent extraction
  containerType?: ContainerType | string; // Bottle, Package, Cylinder
  quantity?: number;
  initialQuantity?: number;
  unit?: string; // e.g., L, ml, g, kg, m³
  location?: string; // e.g., Acid Cabinet 1A, Flammables Storage Room 4
  expiryDate?: string; // YYYY-MM-DD
  minimumThreshold?: number; // Explicit minimum threshold
  reorder_level?: number; // Alias for reorder level
  updatedAt: string;
}

export interface CurrentStockItem {
  id: string;
  chemicalId?: string;
  chemicalName: string;
  casNumber?: string;
  chemicalFormula?: string;
  molecularWeight?: number;
  category?: string;
  subcategory?: string;
  state?: ChemicalState;
  physicalState?: ChemicalState;
  hazardClass?: string;
  intendedUse?: string;
  containerType?: ContainerType | string;
  quantity: number;
  initialQuantity?: number;
  unit: string;
  location: string;
  expiryDate: string;
  minimumThreshold?: number;
  reorder_level?: number;
  lastUpdatedBy?: string;
  updatedAt: string;
}

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Delivered' | 'Cancelled';

export interface ChemicalRequest {
  id: string;
  researcherId: string;
  researcherName: string;
  researcherEmail: string;
  chemicalName: string;
  state?: ChemicalState;
  physicalState?: ChemicalState;
  containerType?: ContainerType | string;
  requestedQuantity: number;
  unit: string;
  purpose: string;
  inSystem: boolean; // true if requested from inventory, false if custom unlisted chemical
  status: RequestStatus;
  adminRemark?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
}

export interface StockTransaction {
  id: string;
  chemicalName: string;
  type: 'IN' | 'OUT';
  quantity: number;
  unit: string;
  state?: ChemicalState;
  containerType?: ContainerType | string;
  performedBy: string;
  performedByRole: string;
  reason: string;
  timestamp: string;
}

export interface EmailNotificationLog {
  id: string;
  type: 'LOW_STOCK' | 'EXPIRING_SOON' | 'NEW_REQUEST' | 'REQUEST_STATUS' | 'NEW_USER';
  recipientEmail: string;
  subject: string;
  body: string;
  sentAt: string;
  status: 'DELIVERED' | 'FAILED';
}

export interface DashboardStats {
  totalLibraryChemicals: number;
  totalCurrentStockItems: number;
  lowStockAlertsCount: number;
  expiringSoonCount: number;
  pendingRequestsCount: number;
  totalUsersCount: number;
}
