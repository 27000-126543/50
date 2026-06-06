const BASE_URL = 'http://localhost:3002/api'

let authToken: string | null = null

export const setAuthToken = (token: string | null) => {
  authToken = token
  if (token) {
    localStorage.setItem('auth_token', token)
  } else {
    localStorage.removeItem('auth_token')
  }
}

export const getAuthToken = (): string | null => {
  if (!authToken) {
    authToken = localStorage.getItem('auth_token')
  }
  return authToken
}

export const apiRequest = async <T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> => {
  const token = getAuthToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers
  })

  if (response.status === 401 && !path.startsWith('/auth/')) {
    setAuthToken(null)
    localStorage.removeItem('currentUser')
    window.location.href = '/login'
    throw new Error('认证已过期，请重新登录')
  }

  const contentType = response.headers.get('content-type')
  if (contentType && contentType.includes('text/csv')) {
    const blob = await response.blob()
    return blob as unknown as T
  }

  let data: any
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    throw new Error(data?.error || `请求失败: ${response.status}`)
  }

  return data as T
}

export const api = {
  auth: {
    login: (username: string, password: string) =>
      apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    me: () => apiRequest('/auth/me'),
    verifyToken: () => apiRequest('/auth/verify-token', { method: 'POST' })
  },
  elderly: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/elderly${qs}`)
    },
    get: (id: number | string) => apiRequest(`/elderly/${id}`),
    create: (data: any) => apiRequest('/elderly', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: any) =>
      apiRequest(`/elderly/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number | string) => apiRequest(`/elderly/${id}`, { method: 'DELETE' }),
    evaluate: (data: any) =>
      apiRequest(`/elderly/0/evaluate`, { method: 'POST', body: JSON.stringify(data) })
  },
  caregivers: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/caregivers${qs}`)
    },
    get: (id: number | string) => apiRequest(`/caregivers/${id}`),
    create: (data: any) => apiRequest('/caregivers', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: any) =>
      apiRequest(`/caregivers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number | string) => apiRequest(`/caregivers/${id}`, { method: 'DELETE' }),
    updateLocation: (id: number | string, latitude: number, longitude: number) =>
      apiRequest(`/caregivers/${id}/location`, {
        method: 'PUT',
        body: JSON.stringify({ latitude, longitude })
      })
  },
  orders: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/orders${qs}`)
    },
    get: (id: number | string) => apiRequest(`/orders/${id}`),
    create: (data: any) => apiRequest('/orders', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: any) =>
      apiRequest(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number | string) => apiRequest(`/orders/${id}`, { method: 'DELETE' }),
    assign: (id: number | string, caregiverId: number | string) =>
      apiRequest(`/orders/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ caregiver_id: caregiverId })
      }),
    autoAssign: (id: number | string) =>
      apiRequest(`/orders/${id}/auto-assign`, { method: 'POST' }),
    recommendCaregivers: (id: number | string) =>
      apiRequest(`/orders/recommend-caregivers/${id}`),
    start: (id: number | string) => apiRequest(`/orders/${id}/start`, { method: 'POST' }),
    complete: (id: number | string, rating?: number, feedback?: string) =>
      apiRequest(`/orders/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ rating, feedback })
      })
  },
  health: {
    data: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/health/data${qs}`)
    },
    latest: (elderlyId: number | string) => apiRequest(`/health/latest/${elderlyId}`),
    alerts: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/health/alerts${qs}`)
    },
    handleAlert: (id: number | string) =>
      apiRequest(`/health/alerts/${id}/handle`, { method: 'POST' })
  },
  emergency: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/emergency${qs}`)
    },
    get: (id: number | string) => apiRequest(`/emergency/${id}`),
    create: (data: any) => apiRequest('/emergency', { method: 'POST', body: JSON.stringify(data) }),
    nearbyCaregivers: (id: number | string) =>
      apiRequest(`/emergency/${id}/nearby-caregivers`),
    assign: (id: number | string, caregiverId: number | string) =>
      apiRequest(`/emergency/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ caregiver_id: caregiverId })
      }),
    handle: (id: number | string) =>
      apiRequest(`/emergency/${id}/handle`, { method: 'POST' }),
    remove: (id: number | string) => apiRequest(`/emergency/${id}`, { method: 'DELETE' })
  },
  activities: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/activities${qs}`)
    },
    get: (id: number | string) => apiRequest(`/activities/${id}`),
    create: (data: any) => apiRequest('/activities', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: any) =>
      apiRequest(`/activities/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number | string) => apiRequest(`/activities/${id}`, { method: 'DELETE' }),
    signup: (id: number | string, elderlyId: number | string) =>
      apiRequest(`/activities/${id}/signup`, {
        method: 'POST',
        body: JSON.stringify({ elderly_id: elderlyId })
      }),
    cancel: (id: number | string, elderlyId: number | string) =>
      apiRequest(`/activities/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ elderly_id: elderlyId })
      }),
    checkIn: (id: number | string, elderlyId: number | string) =>
      apiRequest(`/activities/${id}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ elderly_id: elderlyId })
      }),
    recommend: (elderlyId: number | string) => apiRequest(`/activities/recommend/${elderlyId}`)
  },
  payments: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/payments${qs}`)
    },
    get: (id: number | string) => apiRequest(`/payments/${id}`),
    create: (data: any) => apiRequest('/payments', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: any) =>
      apiRequest(`/payments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number | string) => apiRequest(`/payments/${id}`, { method: 'DELETE' }),
    pay: (id: number | string, payMethod: string = 'wechat') =>
      apiRequest(`/payments/${id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ pay_method: payMethod })
      }),
    remind: (id: number | string) =>
      apiRequest(`/payments/${id}/remind`, { method: 'POST' })
  },
  reports: {
    overview: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/reports/overview${qs}`)
    },
    buildingHealth: () => apiRequest('/reports/building-health'),
    serviceTypeStats: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/reports/service-type-stats${qs}`)
    },
    monthlyTrend: () => apiRequest('/reports/monthly-trend'),
    caregiverRating: () => apiRequest('/reports/caregiver-rating'),
    exportMonthly: (month?: string) => {
      const qs = month ? `?month=${month}` : ''
      return apiRequest<Blob>(`/reports/export/monthly${qs}`)
    },
    exportOrders: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest<Blob>(`/reports/export/orders${qs}`)
    }
  },
  gifts: {
    list: (params?: any) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return apiRequest(`/gifts${qs}`)
    },
    get: (id: number | string) => apiRequest(`/gifts/${id}`),
    create: (data: any) => apiRequest('/gifts', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: any) =>
      apiRequest(`/gifts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number | string) => apiRequest(`/gifts/${id}`, { method: 'DELETE' }),
    redeem: (id: number | string, elderlyId: number | string) =>
      apiRequest(`/gifts/${id}/redeem`, {
        method: 'POST',
        body: JSON.stringify({ elderly_id: elderlyId })
      }),
    redemptions: () => apiRequest('/gifts/redemptions/list')
  }
}
