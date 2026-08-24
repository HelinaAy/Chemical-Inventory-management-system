import { User, ChemicalItem, CurrentStockItem, ChemicalRequest, StockTransaction, EmailNotificationLog, DashboardStats } from '../types';

const TOKEN_KEY = 'cims_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers
  });

  const contentType = response.headers.get('content-type');
  let data: any;

  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Server error (${response.status}): ${text.slice(0, 100) || response.statusText}`);
    }
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Unexpected server response (${response.status})`);
    }
  }

  if (!response.ok) {
    throw new Error(data?.error || 'An unexpected error occurred.');
  }

  return data as T;
}

export const api = {
  // Auth
  login: (username: string, pass: string) =>
    fetchApi<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password: pass })
    }),

  changePassword: (newUsername: string, newPass: string) =>
    fetchApi<{ message: string; user: User }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ newUsername, newPassword: newPass })
    }),

  getCurrentUser: () => fetchApi<{ user: User }>('/auth/me'),

  // Users
  getUsers: () => fetchApi<{ users: User[] }>('/users'),

  createUser: (data: { fullName: string; email: string; role: string }) =>
    fetchApi<{ user: User; credentials: any }>('/users', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  bulkUploadUsers: (users: Array<{ full_name: string; email: string; role: string }>) =>
    fetchApi<{ createdCount: number; errors: string[]; credentials: any[] }>('/users/bulk', {
      method: 'POST',
      body: JSON.stringify({ users })
    }),

  getExportCredentials: () => fetchApi<{ credentials: any[] }>('/users/credentials-export'),

  changeUserRole: (id: string, newRole: string) =>
    fetchApi<{ message: string }>(`/users/${id}/role`, {
      method: 'PUT',
      body: JSON.stringify({ newRole })
    }),

  // Chemicals & Master Chemical Library
  getLibrary: () => fetchApi<{ library: ChemicalItem[] }>('/library'),

  searchLibrary: (query: string) => 
    fetchApi<{ chemicals: ChemicalItem[]; count: number }>(`/library/search?q=${encodeURIComponent(query)}`),

  addLibraryChemical: (data: Partial<ChemicalItem> | Record<string, any>) =>
    fetchApi<{ chemical: ChemicalItem }>('/library', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  bulkUploadLibrary: (items: any[]) =>
    fetchApi<{ inserted: number; errors: string[] }>('/library/bulk', {
      method: 'POST',
      body: JSON.stringify({ items })
    }),

  getCurrentStock: () => fetchApi<{ stock: CurrentStockItem[] }>('/chemicals/stock'),

  getInStockChemicals: () => fetchApi<{ stock: CurrentStockItem[]; count: number }>('/chemicals/in-stock'),

  checkAvailability: (chemicalName: string) =>
    fetchApi<{
      inStock: boolean;
      availableQuantity: number;
      unit?: string;
      location?: string;
      item?: CurrentStockItem;
      message: string;
    }>(`/chemicals/check-availability?name=${encodeURIComponent(chemicalName)}`),

  bulkUploadStock: (items: any[]) =>
    fetchApi<{ updated: number; errors: string[] }>('/chemicals/stock/bulk', {
      method: 'POST',
      body: JSON.stringify({ items })
    }),

  processStockTransaction: (data: { chemicalName: string; type: 'IN' | 'OUT'; quantity: number; reason?: string }) =>
    fetchApi<{ message: string; newQuantity: number }>('/chemicals/stock/transaction', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  getStockTransactions: () => fetchApi<{ transactions: StockTransaction[] }>('/chemicals/stock/transactions'),

  searchChemicals: (query: string) => fetchApi<{ library: ChemicalItem[]; stock: CurrentStockItem[] }>(`/chemicals/search?q=${encodeURIComponent(query)}`),

  // Requests
  getRequests: () => fetchApi<{ requests: ChemicalRequest[] }>('/requests'),

  createRequest: (data: { chemicalName: string; requestedQuantity: number; unit?: string; purpose?: string }) =>
    fetchApi<{ request: ChemicalRequest }>('/requests', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  updateRequestStatus: (id: string, action: 'APPROVE' | 'REJECT', remark?: string) =>
    fetchApi<{ message: string; request: ChemicalRequest }>(`/requests/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ action, remark })
    }),

  getUnfulfilledRequests: () => fetchApi<{ unfulfilled: ChemicalRequest[] }>('/requests/unfulfilled'),

  // Notifications & Stats
  getNotificationLogs: () => fetchApi<{ logs: EmailNotificationLog[] }>('/notifications/logs'),

  getDashboardStats: () => fetchApi<{ stats: DashboardStats }>('/notifications/stats')
};
