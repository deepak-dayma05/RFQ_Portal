import type {
  Equipment, Department, RFQ, RateConfig, CreateRFQRequest, ApiResponse, ApiError,
} from '@rfq-portal/shared';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3001';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const json = await res.json();
  if (!res.ok) {
    const err = json as ApiError;
    throw new Error(err.details ?? err.error ?? 'Request failed');
  }
  return (json as ApiResponse<T>).data;
}

export const api = {
  // ── Equipment ──────────────────────────────────────────────────────────────
  getEquipment:    ():                          Promise<Equipment[]>            => request('/equipment'),
  getEquipmentItem:(sku: string):               Promise<Equipment>              => request(`/equipment/${sku}`),
  createEquipment: (body: Equipment):           Promise<Equipment>              => request('/equipment', { method: 'POST', body: JSON.stringify(body) }),
  updateEquipment: (sku: string, body: Partial<Equipment>): Promise<Equipment>  => request(`/equipment/${sku}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteEquipment: (sku: string):               Promise<{ success: boolean }>   => request(`/equipment/${sku}`, { method: 'DELETE' }),

  // ── Departments ────────────────────────────────────────────────────────────
  getDepartments:    ():                                Promise<Department[]>             => request('/departments'),
  getDepartment:     (id: string):                      Promise<Department>               => request(`/departments/${id}`),
  createDepartment:  (body: Department):                Promise<Department>               => request('/departments', { method: 'POST', body: JSON.stringify(body) }),
  updateDepartment:  (id: string, body: Partial<Department>): Promise<Department>         => request(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDepartment:  (id: string):                      Promise<{ success: boolean }>     => request(`/departments/${id}`, { method: 'DELETE' }),

  // ── Rates ──────────────────────────────────────────────────────────────────
  getRates:    ():                  Promise<RateConfig> => request('/rates'),
  updateRates: (body: RateConfig):  Promise<RateConfig> => request('/rates', { method: 'PUT', body: JSON.stringify(body) }),

  // ── RFQs ───────────────────────────────────────────────────────────────────
  createRFQ: (body: CreateRFQRequest): Promise<RFQ>                   => request('/rfqs', { method: 'POST', body: JSON.stringify(body) }),
  getRFQ:    (id: string):             Promise<RFQ>                   => request(`/rfqs/${id}`),
  getRFQs:   (departmentId?: string):  Promise<RFQ[]>                 => request(departmentId ? `/rfqs?departmentId=${departmentId}` : '/rfqs'),
  deleteRFQ: (id: string):             Promise<{ success: boolean }>  => request(`/rfqs/${id}`, { method: 'DELETE' }),
};
