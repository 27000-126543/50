export type UserRole = 'admin' | 'supervisor' | 'social_worker' | 'caregiver' | 'family'

export interface User {
  id: string
  username: string
  name: string
  role: UserRole
  avatar?: string
  phone: string
  area?: string
  permissions: string[]
}

export interface Elderly {
  id: string
  name: string
  gender: 'male' | 'female'
  age: number
  idCard: string
  phone: string
  address: string
  building: string
  room: string
  medicalHistory: string[]
  allergies: string[]
  emergencyContact: {
    name: string
    phone: string
    relation: string
  }
  healthScore: number
  careLevel: 'independent' | 'semi_care' | 'full_care' | 'special_care'
  servicePackages: string[]
  interests: string[]
  points: number
  avatar?: string
  createTime: string
}

export interface HealthData {
  id: string
  elderlyId: string
  elderlyName: string
  heartRate: number
  bloodPressureSystolic: number
  bloodPressureDiastolic: number
  bloodOxygen: number
  temperature: number
  timestamp: string
  isAbnormal: boolean
  abnormalType?: string
}

export interface Caregiver {
  id: string
  name: string
  phone: string
  skills: string[]
  status: 'idle' | 'working' | 'offline'
  rating: number
  completedOrders: number
  area: string
  currentLocation?: {
    lat: number
    lng: number
  }
}

export interface ServiceOrder {
  id: string
  elderlyId: string
  elderlyName: string
  serviceType: string
  caregiverId?: string
  caregiverName?: string
  scheduledTime: string
  actualStartTime?: string
  actualEndTime?: string
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled' | 'escalated'
  address: string
  notes?: string
  rating?: number
  review?: string
  createTime: string
  cost: number
}

export interface Activity {
  id: string
  title: string
  type: 'lecture' | 'craft' | 'fitness' | 'entertainment' | 'other'
  description: string
  location: string
  startTime: string
  endTime: string
  maxParticipants: number
  participants: string[]
  checkedIn: string[]
  organizerId: string
  organizerName: string
  pointsReward: number
  tags: string[]
  status: 'upcoming' | 'ongoing' | 'ended'
}

export interface Gift {
  id: string
  name: string
  image: string
  pointsCost: number
  stock: number
  description: string
}

export interface PaymentRecord {
  id: string
  elderlyId: string
  elderlyName: string
  orderId?: string
  serviceType?: string
  amount: number
  type: 'service' | 'package' | 'fine' | 'refund'
  status: 'pending' | 'paid' | 'overdue' | 'cancelled'
  dueDate: string
  paidDate?: string
  overdueDays?: number
}

export interface EmergencyCall {
  id: string
  elderlyId: string
  elderlyName: string
  location: string
  lat: number
  lng: number
  status: 'pending' | 'assigned' | 'responded' | 'resolved' | 'escalated'
  caregiverId?: string
  caregiverName?: string
  createTime: string
  responseTime?: string
  resolveTime?: string
}
