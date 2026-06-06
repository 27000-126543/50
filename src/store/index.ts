import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { User, Elderly, Caregiver, ServiceOrder, Activity, HealthData, EmergencyCall, PaymentRecord, Gift } from '../types'
import { api, setAuthToken } from '../api'

interface Store {
  currentUser: User | null
  users: User[]
  elderlyList: Elderly[]
  caregivers: Caregiver[]
  orders: ServiceOrder[]
  activities: Activity[]
  healthData: HealthData[]
  emergencyCalls: EmergencyCall[]
  payments: PaymentRecord[]
  gifts: Gift[]
  
  login: (username: string, password: string) => Promise<boolean>
  logout: () => void
  
  loadElderly: () => Promise<void>
  addElderly: (elderly: Omit<Elderly, 'id' | 'createTime'>) => Promise<void>
  updateElderly: (id: string, data: Partial<Elderly>) => Promise<void>
  
  loadCaregivers: () => Promise<void>
  
  loadOrders: () => Promise<void>
  addOrder: (order: Omit<ServiceOrder, 'id' | 'createTime'>) => Promise<void>
  updateOrder: (id: string, data: Partial<ServiceOrder>) => Promise<void>
  assignOrder: (orderId: string, caregiverId: string) => Promise<void>
  
  loadActivities: () => Promise<void>
  addActivity: (activity: Omit<Activity, 'id'>) => Promise<void>
  updateActivity: (id: string, data: Partial<Activity>) => Promise<void>
  signUpActivity: (activityId: string, elderlyId: string) => Promise<void>
  checkInActivity: (activityId: string, elderlyId: string) => Promise<void>
  
  loadEmergencyCalls: () => Promise<void>
  addEmergencyCall: (call: Omit<EmergencyCall, 'id'>) => Promise<void>
  updateEmergencyCall: (id: string, data: Partial<EmergencyCall>) => Promise<void>
  
  loadPayments: () => Promise<void>
  addPayment: (payment: Omit<PaymentRecord, 'id'>) => Promise<void>
  payBill: (paymentId: string) => Promise<void>
  
  loadHealthData: () => Promise<void>
  addHealthData: (data: Omit<HealthData, 'id'>) => Promise<void>

  loadGifts: () => Promise<void>
  redeemGift: (giftId: string, elderlyId: string) => Promise<boolean>
  updateGift: (id: string, data: Partial<Gift>) => Promise<void>
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      currentUser: null,
      users: [],
      elderlyList: [],
      caregivers: [],
      orders: [],
      activities: [],
      healthData: [],
      emergencyCalls: [],
      payments: [],
      gifts: [],

      login: async (username: string, password: string) => {
        try {
          const res: any = await api.auth.login(username, password)
          if (res && res.token && res.user) {
            setAuthToken(res.token)
            localStorage.setItem('currentUser', JSON.stringify(res.user))
            set({ currentUser: res.user })
            return true
          }
          return false
        } catch (error) {
          console.error('登录失败:', error)
          return false
        }
      },

      logout: () => {
        setAuthToken(null)
        localStorage.removeItem('currentUser')
        set({ currentUser: null })
      },

      loadElderly: async () => {
        try {
          const data: any = await api.elderly.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ elderlyList: list })
        } catch (error) {
          console.error('加载老人列表失败:', error)
        }
      },

      addElderly: async (elderly) => {
        try {
          const newElderly: any = await api.elderly.create(elderly)
          set(state => ({ elderlyList: [...state.elderlyList, newElderly] }))
        } catch (error) {
          console.error('添加老人失败:', error)
          throw error
        }
      },

      updateElderly: async (id, data) => {
        try {
          const updated: any = await api.elderly.update(id, data)
          set(state => ({
            elderlyList: state.elderlyList.map(e => e.id === id ? { ...e, ...updated } : e)
          }))
        } catch (error) {
          console.error('更新老人信息失败:', error)
          throw error
        }
      },

      loadCaregivers: async () => {
        try {
          const data: any = await api.caregivers.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ caregivers: list })
        } catch (error) {
          console.error('加载护工列表失败:', error)
        }
      },

      loadOrders: async () => {
        try {
          const data: any = await api.orders.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ orders: list })
        } catch (error) {
          console.error('加载订单列表失败:', error)
        }
      },

      addOrder: async (order) => {
        try {
          const newOrder: any = await api.orders.create(order)
          set(state => ({ orders: [...state.orders, newOrder] }))
        } catch (error) {
          console.error('创建订单失败:', error)
          throw error
        }
      },

      updateOrder: async (id, data) => {
        try {
          const updated: any = await api.orders.update(id, data)
          set(state => ({
            orders: state.orders.map(o => o.id === id ? { ...o, ...updated } : o)
          }))
        } catch (error) {
          console.error('更新订单失败:', error)
          throw error
        }
      },

      assignOrder: async (orderId, caregiverId) => {
        try {
          await api.orders.assign(orderId, caregiverId)
          const caregiver = get().caregivers.find(c => c.id === caregiverId)
          set(state => ({
            orders: state.orders.map(o => 
              o.id === orderId 
                ? { ...o, status: 'assigned', caregiverId, caregiverName: caregiver?.name }
                : o
            )
          }))
        } catch (error) {
          console.error('分配订单失败:', error)
          throw error
        }
      },

      loadActivities: async () => {
        try {
          const data: any = await api.activities.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ activities: list })
        } catch (error) {
          console.error('加载活动列表失败:', error)
        }
      },

      addActivity: async (activity) => {
        try {
          const newActivity: any = await api.activities.create(activity)
          set(state => ({ activities: [...state.activities, newActivity] }))
        } catch (error) {
          console.error('创建活动失败:', error)
          throw error
        }
      },

      updateActivity: async (id, data) => {
        try {
          const updated: any = await api.activities.update(id, data)
          set(state => ({
            activities: state.activities.map(a => a.id === id ? { ...a, ...updated } : a)
          }))
        } catch (error) {
          console.error('更新活动失败:', error)
          throw error
        }
      },

      signUpActivity: async (activityId, elderlyId) => {
        try {
          await api.activities.signup(activityId, elderlyId)
          set(state => ({
            activities: state.activities.map(a => 
              a.id === activityId && !a.participants.includes(elderlyId)
                ? { ...a, participants: [...a.participants, elderlyId] }
                : a
            )
          }))
        } catch (error) {
          console.error('活动报名失败:', error)
          throw error
        }
      },

      checkInActivity: async (activityId, elderlyId) => {
        try {
          await api.activities.checkIn(activityId, elderlyId)
          const state = get()
          const activity = state.activities.find(a => a.id === activityId)
          if (activity && activity.participants.includes(elderlyId)) {
            set({
              activities: state.activities.map(a => 
                a.id === activityId && !a.checkedIn.includes(elderlyId)
                  ? { ...a, checkedIn: [...a.checkedIn, elderlyId] }
                  : a
              )
            })
          }
        } catch (error) {
          console.error('活动签到失败:', error)
          throw error
        }
      },

      loadEmergencyCalls: async () => {
        try {
          const data: any = await api.emergency.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ emergencyCalls: list })
        } catch (error) {
          console.error('加载紧急呼叫列表失败:', error)
        }
      },

      addEmergencyCall: async (call) => {
        try {
          const newCall: any = await api.emergency.create(call)
          set(state => ({ emergencyCalls: [...state.emergencyCalls, newCall] }))
        } catch (error) {
          console.error('创建紧急呼叫失败:', error)
          throw error
        }
      },

      updateEmergencyCall: async (id, data) => {
        try {
          set(state => ({
            emergencyCalls: state.emergencyCalls.map(c => c.id === id ? { ...c, ...data } : c)
          }))
        } catch (error) {
          console.error('更新紧急呼叫失败:', error)
          throw error
        }
      },

      loadPayments: async () => {
        try {
          const data: any = await api.payments.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ payments: list })
        } catch (error) {
          console.error('加载支付记录失败:', error)
        }
      },

      addPayment: async (payment) => {
        try {
          const newPayment: any = await api.payments.create(payment)
          set(state => ({ payments: [...state.payments, newPayment] }))
        } catch (error) {
          console.error('创建支付记录失败:', error)
          throw error
        }
      },

      payBill: async (paymentId) => {
        try {
          await api.payments.pay(paymentId)
          set(state => ({
            payments: state.payments.map(p =>
              p.id === paymentId
                ? { ...p, status: 'paid', paidDate: new Date().toISOString().split('T')[0] }
                : p
            )
          }))
        } catch (error) {
          console.error('支付账单失败:', error)
          throw error
        }
      },

      loadHealthData: async () => {
        try {
          const data: any = await api.health.data()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ healthData: list })
        } catch (error) {
          console.error('加载健康数据失败:', error)
        }
      },

      addHealthData: async (data) => {
        try {
          const newData: any = data as any
          set(state => ({ healthData: [...state.healthData, newData] }))
        } catch (error) {
          console.error('添加健康数据失败:', error)
          throw error
        }
      },

      loadGifts: async () => {
        try {
          const data: any = await api.gifts.list()
          const list = Array.isArray(data) ? data : (data?.data || [])
          set({ gifts: list })
        } catch (error) {
          console.error('加载礼品列表失败:', error)
        }
      },

      updateGift: async (id, data) => {
        try {
          const updated: any = await api.gifts.update(id, data)
          set(state => ({
            gifts: state.gifts.map(g => g.id === id ? { ...g, ...updated } : g)
          }))
        } catch (error) {
          console.error('更新礼品失败:', error)
          throw error
        }
      },

      redeemGift: async (giftId, elderlyId) => {
        try {
          await api.gifts.redeem(giftId, elderlyId)
          const state = get()
          const gift = state.gifts.find(g => g.id === giftId)
          set({
            gifts: state.gifts.map(g =>
              g.id === giftId ? { ...g, stock: g.stock - 1 } : g
            ),
            elderlyList: state.elderlyList.map(e =>
              e.id === elderlyId && gift ? { ...e, points: e.points - gift.pointsCost } : e
            )
          })
          return true
        } catch (error) {
          console.error('礼品兑换失败:', error)
          return false
        }
      }
    }),
    {
      name: 'elderly-care-storage',
      partialize: (state) => ({ currentUser: state.currentUser })
    }
  )
)
