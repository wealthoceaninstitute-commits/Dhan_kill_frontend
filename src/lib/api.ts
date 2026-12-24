import axios, { AxiosError } from 'axios'
import type { AdminUser, AuthConfig, Client, GttRule, ProxyTest, CopySetup, Group, RiskDay, RiskEvent, RiskOverview, Scrip, User, WatchItem } from '@/types'

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
export const WS_URL = (process.env.NEXT_PUBLIC_WS_URL || API_BASE.replace(/^http/, 'ws')) + '/api/v1/ws'
export const TOKEN_KEY = 'woi_tc_token'
export const BLOCKED_KEY = 'woi_blocked_msg'

const api = axios.create({ baseURL: `${API_BASE}/api/v1`, headers: { 'Content-Type': 'application/json' } })

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/** Sign out locally and show `message` on the login screen. */
export function signOutWith(message?: string) {
  if (typeof window === 'undefined') return
  localStorage.removeItem(TOKEN_KEY)
  if (message) sessionStorage.setItem(BLOCKED_KEY, message)
  if (!location.pathname.startsWith('/login')) location.href = '/login'
}

const PUBLIC = ['/login', '/reset-password']

api.interceptors.response.use(
  (r) => r,
  (err: AxiosError<{ detail?: { code?: string; message?: string } }>) => {
    const onPublic = typeof window !== 'undefined' && PUBLIC.some(p => location.pathname.startsWith(p))
    const detail = err.response?.data?.detail
    if (!onPublic && err.response?.status === 401) signOutWith('You were signed out. Please sign in again.')
    if (!onPublic && err.response?.status === 403 && typeof detail === 'object' && detail?.code?.startsWith('account_')) signOutWith(detail.message)
    return Promise.reject(err)
  },
)

export function errorText(e: unknown): string {
  const err = e as AxiosError<{ detail?: unknown; message?: string }>
  const d = err?.response?.data?.detail
  if (typeof d === 'string') return d
  if (d && typeof d === 'object' && 'message' in (d as object)) return String((d as { message: unknown }).message)
  if (Array.isArray(d)) return d.map((x: { msg?: string }) => x.msg).filter(Boolean).join('; ')
  return err?.response?.data?.message || err?.message || 'Request failed'
}

export interface LegResult { client_id: number; client_name?: string; status: 'SUCCESS' | 'FAILED' | 'SKIPPED'; order_id?: string; message?: string }

export const Api = {
  // auth
  login: (email: string, password: string) => api.post<{ access_token: string }>('/auth/login', { email, password }).then(r => r.data),
  register: (name: string, email: string, password: string) => api.post<{ access_token: string }>('/auth/register', { name, email, password }).then(r => r.data),
  me: () => api.get<User>('/auth/me').then(r => r.data),
  authConfig: () => api.get<AuthConfig>('/auth/config').then(r => r.data),
  changePassword: (current_password: string, new_password: string) =>
    api.post<{ access_token: string }>('/auth/change-password', { current_password, new_password }).then(r => r.data),
  forgotPassword: (email: string) => api.post<{ email_reset: boolean; message: string }>('/auth/forgot-password', { email }).then(r => r.data),
  resetPassword: (token: string, new_password: string) =>
    api.post<{ access_token: string }>('/auth/reset-password', { token, new_password }).then(r => r.data),

  // admin
  adminUsers: () => api.get<AdminUser[]>('/admin/users').then(r => r.data),
  adminCreateUser: (d: Record<string, unknown>) =>
    api.post<{ user: AdminUser; temporary_password: string | null }>('/admin/users', d).then(r => r.data),
  adminUpdateUser: (id: number, d: Record<string, unknown>) => api.patch<AdminUser>(`/admin/users/${id}`, d).then(r => r.data),
  adminResetPassword: (id: number) =>
    api.post<{ temporary_password: string; email: string }>(`/admin/users/${id}/reset-password`).then(r => r.data),
  adminSignOut: (id: number) => api.post(`/admin/users/${id}/sign-out`).then(r => r.data),

  // accounts
  clients: () => api.get<Client[]>('/clients').then(r => r.data),
  createClient: (d: Record<string, unknown>) => api.post<Client>('/clients', d).then(r => r.data),
  updateClient: (id: number, d: Record<string, unknown>) => api.put<Client>(`/clients/${id}`, d).then(r => r.data),
  deleteClient: (id: number) => api.delete(`/clients/${id}`),
  loginClient: (id: number) => api.post<Client>(`/clients/${id}/login`).then(r => r.data),
  logoutClient: (id: number) => api.post<Client>(`/clients/${id}/logout`).then(r => r.data),
  testProxy: (id: number, d?: Record<string, unknown>) => api.post<ProxyTest>(`/clients/${id}/proxy/test`, d).then(r => r.data),
  saveProxy: (id: number, d: Record<string, unknown>) => api.put<{ client: Client; test: ProxyTest | null; relogin: { status: string; message: string } | null }>(`/clients/${id}/proxy`, d).then(r => r.data),
  loginAll: () => api.post<{ results: { client_id: number; name: string; status: string; error?: string }[] }>('/clients/login-all').then(r => r.data),

  // trader control (admin)
  risk: () => api.get<RiskOverview>('/risk').then(r => r.data),
  saveRules: (accountId: number, d: Record<string, unknown>) => api.put<{ warnings: string[] }>(`/risk/rules/${accountId}`, d).then(r => r.data),
  useDefaultRules: (accountId: number) => api.delete(`/risk/rules/${accountId}`),
  lock: (accountId: number, d: { flatten: boolean; relock: boolean; reason: string }) => api.post(`/risk/${accountId}/lock`, d).then(r => r.data),
  unlock: (accountId: number) => api.post(`/risk/${accountId}/unlock`).then(r => r.data),
  riskHistory: (accountId: number) => api.get<RiskDay[]>(`/risk/${accountId}/history`).then(r => r.data),
  riskEvents: () => api.get<RiskEvent[]>('/risk/events/recent', { params: { limit: 60 } }).then(r => r.data),

  // groups
  groups: () => api.get<Group[]>('/groups').then(r => r.data),
  saveGroup: (d: { name: string; multiplier: number; member_ids: number[] }, id?: number) =>
    (id ? api.put<Group>(`/groups/${id}`, d) : api.post<Group>('/groups', d)).then(r => r.data),
  deleteGroup: (id: number) => api.delete(`/groups/${id}`),

  // orders
  place: (d: Record<string, unknown>) => api.post<{ results: LegResult[]; placed: number; failed: number }>('/orders/place', d).then(r => r.data),
  modify: (items: Record<string, unknown>[]) => api.post<{ results: { order_id: string; status: string; message?: string }[] }>('/orders/modify', { items }).then(r => r.data),
  cancel: (orders: { client_id: number; order_id: string }[]) => api.post<{ results: { order_id: string; status: string; message?: string }[] }>('/orders/cancel', { orders }).then(r => r.data),
  closePositions: (keys: string[]) => api.post<{ results: { key: string; status: string; message?: string }[] }>('/portfolio/close', { keys }).then(r => r.data),

  // GTT (run by the server)
  gtts: () => api.get<GttRule[]>('/gtt').then(r => r.data),
  createGtt: (d: Record<string, unknown>) => api.post<GttRule>('/gtt', d).then(r => r.data),
  editGtt: (id: number, d: Record<string, unknown>) => api.patch<GttRule>(`/gtt/${id}`, d).then(r => r.data),
  cancelGtt: (id: number) => api.delete<GttRule>(`/gtt/${id}`).then(r => r.data),

  // market
  search: (q: string, exchange?: string) => api.get<Scrip[]>('/market/search', { params: { q, exchange: exchange || undefined } }).then(r => r.data),
  watchlist: () => api.get<WatchItem[]>('/market/watchlist').then(r => r.data),
  addWatch: (s: { exchange: string; token: number; symbol: string; lot_size: number }) => api.post<WatchItem[]>('/market/watchlist', s).then(r => r.data),
  removeWatch: (exchange: string, token: number) => api.delete<WatchItem[]>(`/market/watchlist/${exchange}/${token}`).then(r => r.data),

  // copy trading
  copySetups: () => api.get<CopySetup[]>('/copy-trading').then(r => r.data),
  saveCopySetup: (d: Record<string, unknown>, id?: number) => (id ? api.put<CopySetup>(`/copy-trading/${id}`, d) : api.post<CopySetup>('/copy-trading', d)).then(r => r.data),
  toggleCopySetup: (id: number, enabled: boolean) => api.patch<CopySetup>(`/copy-trading/${id}`, { enabled }).then(r => r.data),
  deleteCopySetup: (id: number) => api.delete(`/copy-trading/${id}`),
  copyLogs: () => api.get<{ id: number; source_client_id: number; target_client_id: number; symbol: string; action: string; qty: number; price: number; status: string; error?: string; created_at: string }[]>('/copy-trading/logs').then(r => r.data),
}

export default api
