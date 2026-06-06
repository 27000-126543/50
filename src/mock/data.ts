import { Elderly, Caregiver, ServiceOrder, Activity, HealthData, EmergencyCall, PaymentRecord, Gift, User } from '../types'
import dayjs from 'dayjs'

export const mockUsers: User[] = [
  {
    id: 'u1',
    username: 'admin',
    name: '系统管理员',
    role: 'admin',
    phone: '13800000001',
    permissions: ['all']
  },
  {
    id: 'u2',
    username: 'supervisor',
    name: '张主管',
    role: 'supervisor',
    phone: '13800000002',
    area: 'A片区',
    permissions: ['area_manage', 'order_view', 'emergency_escalate']
  },
  {
    id: 'u3',
    username: 'social',
    name: '李社工',
    role: 'social_worker',
    phone: '13800000003',
    permissions: ['activity_create', 'activity_manage']
  },
  {
    id: 'u4',
    username: 'caregiver',
    name: '王护工',
    role: 'caregiver',
    phone: '13800000004',
    permissions: ['order_view_mine', 'order_complete']
  },
  {
    id: 'u5',
    username: 'family',
    name: '赵家属',
    role: 'family',
    phone: '13800000005',
    permissions: ['elderly_view_mine', 'order_create', 'payment_view']
  }
]

export const mockElderly: Elderly[] = [
  {
    id: 'e1',
    name: '陈秀英',
    gender: 'female',
    age: 78,
    idCard: '110101194501011234',
    phone: '13900000001',
    address: '阳光社区1号楼302室',
    building: '1号楼',
    room: '302',
    medicalHistory: ['高血压', '糖尿病'],
    allergies: ['青霉素'],
    emergencyContact: { name: '陈建国', phone: '13900000002', relation: '儿子' },
    healthScore: 72,
    careLevel: 'semi_care',
    servicePackages: ['助餐', '助医'],
    interests: ['书法', '太极', '园艺'],
    points: 2580,
    createTime: '2024-01-15 10:30:00'
  },
  {
    id: 'e2',
    name: '王建国',
    gender: 'male',
    age: 82,
    idCard: '110101194203056789',
    phone: '13900000003',
    address: '阳光社区2号楼501室',
    building: '2号楼',
    room: '501',
    medicalHistory: ['冠心病', '关节炎'],
    allergies: [],
    emergencyContact: { name: '王芳', phone: '13900000004', relation: '女儿' },
    healthScore: 58,
    careLevel: 'full_care',
    servicePackages: ['助餐', '助浴', '助医', '保洁'],
    interests: ['象棋', '听戏'],
    points: 1850,
    createTime: '2024-02-20 09:15:00'
  },
  {
    id: 'e3',
    name: '李淑华',
    gender: 'female',
    age: 68,
    idCard: '110101195508123456',
    phone: '13900000005',
    address: '阳光社区3号楼203室',
    building: '3号楼',
    room: '203',
    medicalHistory: ['高血脂'],
    allergies: ['海鲜'],
    emergencyContact: { name: '李明', phone: '13900000006', relation: '儿子' },
    healthScore: 88,
    careLevel: 'independent',
    servicePackages: ['助餐'],
    interests: ['广场舞', '手工', '合唱'],
    points: 3620,
    createTime: '2024-03-10 14:20:00'
  },
  {
    id: 'e4',
    name: '张福贵',
    gender: 'male',
    age: 85,
    idCard: '110101193911089012',
    phone: '13900000007',
    address: '阳光社区1号楼101室',
    building: '1号楼',
    room: '101',
    medicalHistory: ['高血压', '糖尿病', '阿尔茨海默症早期'],
    allergies: ['磺胺类'],
    emergencyContact: { name: '张红', phone: '13900000008', relation: '女儿' },
    healthScore: 42,
    careLevel: 'special_care',
    servicePackages: ['助餐', '助浴', '助医', '24小时监护'],
    interests: ['看报纸'],
    points: 980,
    createTime: '2023-12-05 11:00:00'
  },
  {
    id: 'e5',
    name: '刘桂兰',
    gender: 'female',
    age: 72,
    idCard: '110101195206204567',
    phone: '13900000009',
    address: '阳光社区4号楼402室',
    building: '4号楼',
    room: '402',
    medicalHistory: ['骨质疏松'],
    allergies: [],
    emergencyContact: { name: '刘强', phone: '13900000010', relation: '儿子' },
    healthScore: 80,
    careLevel: 'independent',
    servicePackages: ['助餐', '保洁'],
    interests: ['太极', '书法', '手工'],
    points: 2100,
    createTime: '2024-01-28 16:45:00'
  }
]

export const mockCaregivers: Caregiver[] = [
  {
    id: 'c1',
    name: '王护工',
    phone: '13700000001',
    skills: ['助餐', '助浴', '助医', '急救'],
    status: 'working',
    rating: 4.8,
    completedOrders: 256,
    area: 'A片区',
    currentLocation: { lat: 39.9042, lng: 116.4074 }
  },
  {
    id: 'c2',
    name: '李护工',
    phone: '13700000002',
    skills: ['助餐', '保洁', '心理疏导'],
    status: 'idle',
    rating: 4.6,
    completedOrders: 189,
    area: 'A片区',
    currentLocation: { lat: 39.9050, lng: 116.4080 }
  },
  {
    id: 'c3',
    name: '张护工',
    phone: '13700000003',
    skills: ['助医', '急救', '康复训练'],
    status: 'idle',
    rating: 4.9,
    completedOrders: 312,
    area: 'A片区',
    currentLocation: { lat: 39.9035, lng: 116.4065 }
  },
  {
    id: 'c4',
    name: '赵护工',
    phone: '13700000004',
    skills: ['助浴', '保洁', '助餐'],
    status: 'offline',
    rating: 4.5,
    completedOrders: 145,
    area: 'B片区',
    currentLocation: { lat: 39.9048, lng: 116.4090 }
  }
]

const generateHealthData = (elderlyId: string, elderlyName: string, days: number = 7): HealthData[] => {
  const data: HealthData[] = []
  for (let i = 0; i < days; i++) {
    for (let h = 6; h <= 22; h += 4) {
      const heartRate = 60 + Math.floor(Math.random() * 40)
      const systolic = 110 + Math.floor(Math.random() * 50)
      const diastolic = 70 + Math.floor(Math.random() * 20)
      const isAbnormal = heartRate > 100 || systolic > 150
      data.push({
        id: `h${elderlyId}${i}${h}`,
        elderlyId,
        elderlyName,
        heartRate,
        bloodPressureSystolic: systolic,
        bloodPressureDiastolic: diastolic,
        bloodOxygen: 95 + Math.floor(Math.random() * 5),
        temperature: 36.3 + Math.random() * 0.8,
        timestamp: dayjs().subtract(i, 'day').hour(h).minute(0).format('YYYY-MM-DD HH:mm:ss'),
        isAbnormal,
        abnormalType: isAbnormal ? (heartRate > 100 ? '心率异常' : '血压偏高') : undefined
      })
    }
  }
  return data
}

export const mockHealthData: HealthData[] = [
  ...generateHealthData('e1', '陈秀英'),
  ...generateHealthData('e2', '王建国'),
  ...generateHealthData('e3', '李淑华'),
  ...generateHealthData('e4', '张福贵'),
  ...generateHealthData('e5', '刘桂兰')
]

export const mockOrders: ServiceOrder[] = [
  {
    id: 'o1',
    elderlyId: 'e1',
    elderlyName: '陈秀英',
    serviceType: '助餐',
    caregiverId: 'c1',
    caregiverName: '王护工',
    scheduledTime: dayjs().hour(12).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    status: 'completed',
    address: '阳光社区1号楼302室',
    notes: '糖尿病饮食，少糖少盐',
    rating: 5,
    review: '饭菜可口，服务态度好',
    createTime: dayjs().subtract(1, 'day').format('YYYY-MM-DD HH:mm:ss'),
    cost: 15
  },
  {
    id: 'o2',
    elderlyId: 'e2',
    elderlyName: '王建国',
    serviceType: '助浴',
    caregiverId: 'c1',
    caregiverName: '王护工',
    scheduledTime: dayjs().hour(15).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    actualStartTime: dayjs().hour(15).minute(5).format('YYYY-MM-DD HH:mm:ss'),
    status: 'in_progress',
    address: '阳光社区2号楼501室',
    notes: '行动不便，需小心搀扶',
    createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    cost: 50
  },
  {
    id: 'o3',
    elderlyId: 'e1',
    elderlyName: '陈秀英',
    serviceType: '助医',
    scheduledTime: dayjs().add(1, 'day').hour(9).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    status: 'pending',
    address: '阳光社区1号楼302室',
    notes: '陪同到社区医院测血糖',
    createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    cost: 30
  },
  {
    id: 'o4',
    elderlyId: 'e3',
    elderlyName: '李淑华',
    serviceType: '保洁',
    scheduledTime: dayjs().add(2, 'day').hour(10).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    status: 'pending',
    address: '阳光社区3号楼203室',
    createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    cost: 40
  },
  {
    id: 'o5',
    elderlyId: 'e4',
    elderlyName: '张福贵',
    serviceType: '24小时监护',
    caregiverId: 'c3',
    caregiverName: '张护工',
    scheduledTime: dayjs().subtract(2, 'day').hour(8).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    actualStartTime: dayjs().subtract(2, 'day').hour(8).minute(10).format('YYYY-MM-DD HH:mm:ss'),
    actualEndTime: dayjs().subtract(1, 'day').hour(8).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    status: 'completed',
    address: '阳光社区1号楼101室',
    notes: '特殊护理，每2小时巡查一次',
    rating: 5,
    review: '非常专业，照顾周到',
    createTime: dayjs().subtract(3, 'day').format('YYYY-MM-DD HH:mm:ss'),
    cost: 300
  },
  {
    id: 'o6',
    elderlyId: 'e5',
    elderlyName: '刘桂兰',
    serviceType: '助餐',
    scheduledTime: dayjs().hour(12).minute(30).format('YYYY-MM-DD HH:mm:ss'),
    status: 'assigned',
    caregiverId: 'c2',
    caregiverName: '李护工',
    address: '阳光社区4号楼402室',
    createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    cost: 15
  }
]

export const mockActivities: Activity[] = [
  {
    id: 'a1',
    title: '春季养生讲座',
    type: 'lecture',
    description: '邀请中医专家讲解春季养生知识，包括饮食调理、运动保健等内容。',
    location: '社区活动中心多功能厅',
    startTime: dayjs().add(3, 'day').hour(9).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    endTime: dayjs().add(3, 'day').hour(11).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    maxParticipants: 50,
    participants: ['e1', 'e3', 'e5'],
    checkedIn: [],
    organizerId: 'u3',
    organizerName: '李社工',
    pointsReward: 20,
    tags: ['养生', '讲座', '健康'],
    status: 'upcoming'
  },
  {
    id: 'a2',
    title: '手工编织课',
    type: 'craft',
    description: '学习毛线编织技巧，制作围巾、杯垫等手工艺品，材料免费提供。',
    location: '社区活动中心手工室',
    startTime: dayjs().add(1, 'day').hour(14).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    endTime: dayjs().add(1, 'day').hour(16).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    maxParticipants: 20,
    participants: ['e1', 'e3', 'e5'],
    checkedIn: [],
    organizerId: 'u3',
    organizerName: '李社工',
    pointsReward: 30,
    tags: ['手工', '编织', '兴趣'],
    status: 'upcoming'
  },
  {
    id: 'a3',
    title: '太极健身班',
    type: 'fitness',
    description: '由专业教练指导杨氏太极拳24式，强身健体，修身养性。',
    location: '社区广场',
    startTime: dayjs().hour(7).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    endTime: dayjs().hour(8).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    maxParticipants: 30,
    participants: ['e1', 'e2', 'e3', 'e5'],
    checkedIn: ['e1', 'e3', 'e5'],
    organizerId: 'u3',
    organizerName: '李社工',
    pointsReward: 15,
    tags: ['太极', '健身', '运动'],
    status: 'ongoing'
  },
  {
    id: 'a4',
    title: '怀旧电影放映',
    type: 'entertainment',
    description: '放映经典老电影《地道战》，欢迎各位老人前来观看。',
    location: '社区活动中心影音室',
    startTime: dayjs().subtract(1, 'day').hour(14).minute(0).format('YYYY-MM-DD HH:mm:ss'),
    endTime: dayjs().subtract(1, 'day').hour(16).minute(30).format('YYYY-MM-DD HH:mm:ss'),
    maxParticipants: 40,
    participants: ['e1', 'e2', 'e3', 'e4', 'e5'],
    checkedIn: ['e1', 'e2', 'e3', 'e5'],
    organizerId: 'u3',
    organizerName: '李社工',
    pointsReward: 10,
    tags: ['电影', '娱乐', '怀旧'],
    status: 'ended'
  }
]

export const mockGifts: Gift[] = [
  { id: 'g1', name: '大米（5kg）', image: '', pointsCost: 500, stock: 50, description: '优质东北大米' },
  { id: 'g2', name: '保温杯', image: '', pointsCost: 300, stock: 30, description: '304不锈钢保温杯' },
  { id: 'g3', name: '护手霜套装', image: '', pointsCost: 200, stock: 80, description: '滋润护手霜3支装' },
  { id: 'g4', name: '健康体检券', image: '', pointsCost: 1000, stock: 20, description: '社区医院基础体检一次' },
  { id: 'g5', name: '足浴盆', image: '', pointsCost: 800, stock: 15, description: '电动按摩足浴盆' },
  { id: 'g6', name: '老花镜', image: '', pointsCost: 150, stock: 40, description: '防蓝光老花镜' }
]

export const mockEmergencyCalls: EmergencyCall[] = [
  {
    id: 'em1',
    elderlyId: 'e4',
    elderlyName: '张福贵',
    location: '阳光社区1号楼101室',
    lat: 39.9040,
    lng: 116.4072,
    status: 'resolved',
    caregiverId: 'c3',
    caregiverName: '张护工',
    createTime: dayjs().subtract(2, 'day').hour(3).minute(15).format('YYYY-MM-DD HH:mm:ss'),
    responseTime: dayjs().subtract(2, 'day').hour(3).minute(22).format('YYYY-MM-DD HH:mm:ss'),
    resolveTime: dayjs().subtract(2, 'day').hour(4).minute(30).format('YYYY-MM-DD HH:mm:ss')
  },
  {
    id: 'em2',
    elderlyId: 'e2',
    elderlyName: '王建国',
    location: '阳光社区2号楼501室',
    lat: 39.9045,
    lng: 116.4078,
    status: 'responded',
    caregiverId: 'c1',
    caregiverName: '王护工',
    createTime: dayjs().hour(10).minute(30).format('YYYY-MM-DD HH:mm:ss'),
    responseTime: dayjs().hour(10).minute(38).format('YYYY-MM-DD HH:mm:ss')
  }
]

export const mockPayments: PaymentRecord[] = [
  {
    id: 'p1',
    elderlyId: 'e1',
    elderlyName: '陈秀英',
    serviceType: '月度服务费',
    amount: 680,
    type: 'package',
    status: 'paid',
    dueDate: dayjs().subtract(5, 'day').format('YYYY-MM-DD'),
    paidDate: dayjs().subtract(4, 'day').format('YYYY-MM-DD')
  },
  {
    id: 'p2',
    elderlyId: 'e2',
    elderlyName: '王建国',
    serviceType: '月度服务费',
    amount: 1280,
    type: 'package',
    status: 'paid',
    dueDate: dayjs().subtract(3, 'day').format('YYYY-MM-DD'),
    paidDate: dayjs().subtract(2, 'day').format('YYYY-MM-DD')
  },
  {
    id: 'p3',
    elderlyId: 'e4',
    elderlyName: '张福贵',
    serviceType: '月度服务费',
    amount: 2880,
    type: 'package',
    status: 'overdue',
    dueDate: dayjs().subtract(35, 'day').format('YYYY-MM-DD'),
    overdueDays: 35
  },
  {
    id: 'p4',
    elderlyId: 'e3',
    elderlyName: '李淑华',
    serviceType: '助餐服务',
    amount: 450,
    type: 'service',
    status: 'paid',
    dueDate: dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
    paidDate: dayjs().format('YYYY-MM-DD')
  },
  {
    id: 'p5',
    elderlyId: 'e5',
    elderlyName: '刘桂兰',
    serviceType: '月度服务费',
    amount: 580,
    type: 'package',
    status: 'pending',
    dueDate: dayjs().add(5, 'day').format('YYYY-MM-DD')
  }
]
