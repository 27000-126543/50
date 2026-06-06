import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Table,
  Tag,
  Button,
  Modal,
  Timeline,
  Card,
  Statistic,
  Space,
  Badge,
  Alert,
  Row,
  Col,
  Descriptions,
  List,
  message,
  Avatar,
  Select
} from 'antd'
import {
  WarningOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
  UserOutlined,
  EyeOutlined,
  SafetyOutlined,
  CheckCircleOutlined,
  BellOutlined,
  ExclamationCircleOutlined,
  TeamOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import { useStore } from '../../store'
import type { EmergencyCall, Caregiver, Elderly } from '../../types'
import { api } from '../../api'
import dayjs from 'dayjs'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const statusMap: Record<EmergencyCall['status'], { text: string; color: string; bgColor: string }> = {
  pending: { text: '待处理', color: 'red', bgColor: 'bg-red-500' },
  assigned: { text: '已派单', color: 'orange', bgColor: 'bg-orange-500' },
  responded: { text: '已响应', color: 'blue', bgColor: 'bg-blue-500' },
  resolved: { text: '已处理', color: 'green', bgColor: 'bg-green-500' },
  escalated: { text: '已升级', color: 'magenta', bgColor: 'bg-pink-700' }
}

const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c * 1000
}

const DEFAULT_LAT = 39.9042
const DEFAULT_LNG = 116.4074

export default function EmergencyCalls() {
  const emergencyCalls = useStore(state => state.emergencyCalls)
  const elderlyList = useStore(state => state.elderlyList)
  const caregivers = useStore(state => state.caregivers)
  const currentUser = useStore(state => state.currentUser)
  const addEmergencyCall = useStore(state => state.addEmergencyCall)
  const updateEmergencyCall = useStore(state => state.updateEmergencyCall)
  const loadEmergencyCalls = useStore(state => state.loadEmergencyCalls)
  const loadCaregivers = useStore(state => state.loadCaregivers)

  const [countdowns, setCountdowns] = useState<Record<string, number>>({})
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [selectedCall, setSelectedCall] = useState<EmergencyCall | null>(null)
  const [nearbyCaregiversFromApi, setNearbyCaregiversFromApi] = useState<any[]>([])
  const [nearbyLoading, setNearbyLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [currentPosition, setCurrentPosition] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG
  })
  const [selectedElderlyForCreate, setSelectedElderlyForCreate] = useState<string>('')

  const detailMapRef = useRef<HTMLDivElement>(null)
  const detailMapInstance = useRef<L.Map | null>(null)
  const detailMarkersRef = useRef<L.Marker[]>([])

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrentPosition({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          })
        },
        () => {
          console.log('使用默认位置')
        }
      )
    }
  }, [])

  useEffect(() => {
    const init = async () => {
      setLoading(true)
      try {
        await Promise.all([loadEmergencyCalls(), loadCaregivers()])
      } catch (error) {
        console.error('加载数据失败:', error)
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [loadEmergencyCalls, loadCaregivers])

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdowns(prev => {
        const next: Record<string, number> = { ...prev }
        emergencyCalls.forEach(call => {
          if (call.status === 'pending') {
            const elapsed = dayjs().diff(dayjs(call.createTime), 'second')
            const remaining = Math.max(0, 30 - elapsed)
            next[call.id] = remaining
          }
        })
        return next
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [emergencyCalls])

  useEffect(() => {
    if (detailModalOpen && selectedCall && detailMapRef.current) {
      setTimeout(() => {
        if (detailMapRef.current && !detailMapInstance.current) {
          const map = L.map(detailMapRef.current).setView([selectedCall.lat, selectedCall.lng], 16)
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors'
          }).addTo(map)
          detailMapInstance.current = map
        }
        if (detailMapInstance.current) {
          detailMarkersRef.current.forEach(m => m.remove())
          detailMarkersRef.current = []
          detailMapInstance.current.setView([selectedCall.lat, selectedCall.lng], 16)
          const elderlyIcon = L.divIcon({
            className: 'custom-marker',
            html: '<div style="background:#ff4d4f;width:24px;height:24px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:bold;">老</div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          })
          const elderlyMarker = L.marker([selectedCall.lat, selectedCall.lng], { icon: elderlyIcon })
            .addTo(detailMapInstance.current)
            .bindPopup(`<b>${selectedCall.elderlyName}</b><br/>${selectedCall.location}`)
          detailMarkersRef.current.push(elderlyMarker)
          nearbyCaregiversFromApi.forEach((cg: any) => {
            const lat = cg.latitude ?? cg.lat ?? cg.currentLocation?.lat
            const lng = cg.longitude ?? cg.lng ?? cg.currentLocation?.lng
            if (lat != null && lng != null) {
              const caregiverIcon = L.divIcon({
                className: 'custom-marker',
                html: '<div style="background:#52c41a;width:24px;height:24px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:bold;">护</div>',
                iconSize: [24, 24],
                iconAnchor: [12, 12]
              })
              const marker = L.marker([lat, lng], { icon: caregiverIcon })
                .addTo(detailMapInstance.current!)
                .bindPopup(`<b>${cg.name || cg.caregiver_name}</b><br/>护工`)
              detailMarkersRef.current.push(marker)
            }
          })
          detailMapInstance.current.invalidateSize()
        }
      }, 300)
    }
    return () => {
      if (!detailModalOpen && detailMapInstance.current) {
        detailMarkersRef.current.forEach(m => m.remove())
        detailMarkersRef.current = []
        detailMapInstance.current.remove()
        detailMapInstance.current = null
      }
    }
  }, [detailModalOpen, selectedCall, nearbyCaregiversFromApi])

  const canManage = currentUser?.role === 'admin' || currentUser?.role === 'supervisor'
  const isCaregiver = currentUser?.role === 'caregiver'
  const isFamily = currentUser?.role === 'family'

  const familyElderlyIds = useMemo(() => {
    if (!isFamily) return []
    return elderlyList
      .filter(e => e.emergencyContact.phone === currentUser?.phone || e.emergencyContact.name === currentUser?.name)
      .map(e => e.id)
  }, [isFamily, elderlyList, currentUser])

  const filteredCalls = useMemo(() => {
    let result = [...emergencyCalls]
    if (isCaregiver) {
      result = result.filter(c => c.caregiverId === currentUser?.id)
    }
    if (isFamily) {
      result = result.filter(c => familyElderlyIds.includes(c.elderlyId))
    }
    return result.sort((a, b) => dayjs(b.createTime).valueOf() - dayjs(a.createTime).valueOf())
  }, [emergencyCalls, isCaregiver, isFamily, familyElderlyIds, currentUser])

  const nearbyCaregivers = useMemo(() => {
    if (nearbyCaregiversFromApi.length > 0) {
      return nearbyCaregiversFromApi.map((cg: any) => {
        const lat = cg.latitude ?? cg.lat ?? cg.currentLocation?.lat
        const lng = cg.longitude ?? cg.lng ?? cg.currentLocation?.lng
        const distance = selectedCall && lat != null && lng != null
          ? calculateDistance(selectedCall.lat, selectedCall.lng, lat, lng)
          : 0
        return {
          id: cg.id ?? cg.caregiver_id,
          name: cg.name ?? cg.caregiver_name,
          phone: cg.phone,
          area: cg.area,
          rating: cg.rating ?? 5,
          completedOrders: cg.completedOrders ?? cg.completed_orders ?? 0,
          status: 'idle' as const,
          distance
        }
      })
    }
    if (!selectedCall) return []
    return caregivers
      .filter(c => c.status === 'idle' && c.currentLocation)
      .map(c => ({
        ...c,
        distance: calculateDistance(
          selectedCall.lat,
          selectedCall.lng,
          c.currentLocation!.lat,
          c.currentLocation!.lng
        )
      }))
      .sort((a, b) => a.distance - b.distance)
  }, [selectedCall, caregivers, nearbyCaregiversFromApi])

  const handleCreateCall = async () => {
    if (!selectedElderlyForCreate) {
      message.warning('请选择老人')
      return
    }
    const elderly = elderlyList.find(e => e.id === selectedElderlyForCreate)
    if (!elderly) {
      message.error('未找到老人信息')
      return
    }
    setLoading(true)
    try {
      const data: any = await api.emergency.create({
        elderly_id: selectedElderlyForCreate,
        latitude: currentPosition.lat,
        longitude: currentPosition.lng
      })
      message.success(`已创建 ${elderly.name} 的紧急呼叫`)
      setCreateModalOpen(false)
      setSelectedElderlyForCreate('')
      await loadEmergencyCalls()
    } catch (error: any) {
      message.error(error.message || '创建紧急呼叫失败')
    } finally {
      setLoading(false)
    }
  }

  const normalizeCaregiver = (item: any) => ({
    ...item,
    id: item.id ?? item.caregiver_id,
    name: item.name ?? item.caregiver_name,
    completedOrders: item.completedOrders ?? item.completed_orders ?? item.rating_count ?? 0
  })

  const handleAssign = async (call: EmergencyCall) => {
    setSelectedCall(call)
    setNearbyCaregiversFromApi([])
    setNearbyLoading(true)
    try {
      const res: any = await api.emergency.nearbyCaregivers(call.id)
      const list = Array.isArray(res) ? res : (res?.data || [])
      setNearbyCaregiversFromApi(list.map(normalizeCaregiver))
    } catch (error) {
      console.error('获取附近护工失败:', error)
    } finally {
      setNearbyLoading(false)
    }
    setAssignModalOpen(true)
  }

  const handleQuickAssign = () => {
    if (!selectedCall || nearbyCaregivers.length === 0) {
      message.warning('附近没有空闲护工')
      return
    }
    const nearest = nearbyCaregivers[0]
    handleAssignToCaregiver(nearest as any)
  }

  const handleAssignToCaregiver = async (caregiver: Caregiver & { distance: number }) => {
    if (!selectedCall) return
    try {
      await api.emergency.assign(selectedCall.id, caregiver.id)
      message.success(`已派单给：${caregiver.name}`)
      setAssignModalOpen(false)
      setSelectedCall(null)
      await loadEmergencyCalls()
    } catch (error: any) {
      message.error(error.message || '派单失败')
    }
  }

  const handleRespond = (call: EmergencyCall) => {
    Modal.confirm({
      title: '确认已响应',
      content: `确定已抵达 ${call.elderlyName} 的位置并开始处理吗？`,
      icon: <SafetyOutlined />,
      okText: '确认响应',
      cancelText: '取消',
      onOk: async () => {
        try {
          await api.emergency.handle(call.id)
          message.success('已确认响应')
          await loadEmergencyCalls()
        } catch (error: any) {
          message.error(error.message || '响应失败')
        }
      }
    })
  }

  const handleResolve = (call: EmergencyCall) => {
    Modal.confirm({
      title: '确认已处理',
      content: `确定已完成 ${call.elderlyName} 的紧急呼叫处理吗？`,
      icon: <CheckCircleOutlined />,
      okText: '确认处理',
      cancelText: '取消',
      onOk: async () => {
        try {
          await api.emergency.handle(call.id)
          message.success('紧急呼叫已处理完成')
          await loadEmergencyCalls()
        } catch (error: any) {
          message.error(error.message || '处理失败')
        }
      }
    })
  }

  const handleViewDetail = async (call: EmergencyCall) => {
    setSelectedCall(call)
    setNearbyCaregiversFromApi([])
    try {
      const res: any = await api.emergency.nearbyCaregivers(call.id)
      const list = Array.isArray(res) ? res : (res?.data || [])
      setNearbyCaregiversFromApi(list.map(normalizeCaregiver))
    } catch (error) {
      console.error('获取附近护工失败:', error)
    }
    setDetailModalOpen(true)
  }

  const renderStatusTag = (call: EmergencyCall) => {
    const info = statusMap[call.status]
    if (call.status === 'pending') {
      const remaining = countdowns[call.id] ?? 30
      return (
        <Space>
          <Badge
            status="error"
            text={
              <span className="animate-pulse font-bold text-red-600">
                {info.text} ({remaining}s)
              </span>
            }
          />
        </Space>
      )
    }
    if (call.status === 'escalated') {
      return (
        <Tag color="magenta" className="font-bold">
          <ExclamationCircleOutlined className="mr-1" />
          {info.text}
        </Tag>
      )
    }
    return <Tag color={info.color}>{info.text}</Tag>
  }

  const renderActions = (call: EmergencyCall) => {
    if (isFamily) return <span className="text-gray-400 text-sm">仅查看</span>

    return (
      <Space size="small">
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => handleViewDetail(call)}
        >
          详情
        </Button>
        {canManage && call.status === 'pending' && (
          <Button
            type="link"
            size="small"
            danger
            icon={<TeamOutlined />}
            onClick={() => handleAssign(call)}
          >
            派单
          </Button>
        )}
        {isCaregiver && call.status === 'assigned' && (
          <Button
            type="primary"
            size="small"
            icon={<SafetyOutlined />}
            onClick={() => handleRespond(call)}
          >
            已响应
          </Button>
        )}
        {isCaregiver && call.status === 'responded' && (
          <Button
            type="link"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => handleResolve(call)}
          >
            已处理
          </Button>
        )}
      </Space>
    )
  }

  const columns = [
    {
      title: '老人姓名',
      dataIndex: 'elderlyName',
      key: 'elderlyName',
      width: 110,
      render: (text: string, record: EmergencyCall) => (
        <Space>
          <Avatar icon={<UserOutlined />} size="small" />
          <span className="font-medium">{text}</span>
        </Space>
      )
    },
    {
      title: '位置',
      dataIndex: 'location',
      key: 'location',
      width: 200,
      ellipsis: true,
      render: (text: string) => (
        <span>
          <EnvironmentOutlined className="text-blue-500 mr-1" />
          {text}
        </span>
      )
    },
    {
      title: '呼叫时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 170,
      render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '响应时间',
      key: 'responseTime',
      width: 170,
      render: (_: any, record: EmergencyCall) => {
        if (!record.responseTime) return '-'
        const diff = dayjs(record.responseTime).diff(dayjs(record.createTime), 'second')
        return (
          <div>
            <div>{dayjs(record.responseTime).format('HH:mm:ss')}</div>
            <div className="text-xs text-gray-500">用时 {diff} 秒</div>
          </div>
        )
      }
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (_: any, record: EmergencyCall) => renderStatusTag(record)
    },
    {
      title: '护工',
      dataIndex: 'caregiverName',
      key: 'caregiverName',
      width: 100,
      render: (text: string) => text || '-'
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      fixed: 'right' as const,
      render: (_: any, record: EmergencyCall) => renderActions(record)
    }
  ]

  const stats = useMemo(() => {
    const pending = filteredCalls.filter(c => c.status === 'pending').length
    const assigned = filteredCalls.filter(c => c.status === 'assigned').length
    const responded = filteredCalls.filter(c => c.status === 'responded').length
    const resolved = filteredCalls.filter(c => c.status === 'resolved').length
    const escalated = filteredCalls.filter(c => c.status === 'escalated').length
    return { pending, assigned, responded, resolved, escalated, total: filteredCalls.length }
  }, [filteredCalls])

  const renderTimeline = (call: EmergencyCall) => {
    const items = [
      {
        color: 'red',
        dot: <PhoneOutlined />,
        children: (
          <div>
            <div className="font-medium">发起紧急呼叫</div>
            <div className="text-sm text-gray-500">{dayjs(call.createTime).format('YYYY-MM-DD HH:mm:ss')}</div>
          </div>
        )
      }
    ]
    if (call.caregiverId && call.status !== 'pending') {
      items.push({
        color: 'orange',
        dot: <TeamOutlined />,
        children: (
          <div>
            <div className="font-medium">已派单给 {call.caregiverName}</div>
          </div>
        )
      })
    }
    if (call.responseTime) {
      items.push({
        color: 'blue',
        dot: <SafetyOutlined />,
        children: (
          <div>
            <div className="font-medium">护工已响应</div>
            <div className="text-sm text-gray-500">{dayjs(call.responseTime).format('YYYY-MM-DD HH:mm:ss')}</div>
          </div>
        )
      })
    }
    if (call.status === 'escalated') {
      items.push({
        color: 'magenta',
        dot: <BellOutlined />,
        children: (
          <div>
            <div className="font-medium">已升级通知片区主管</div>
            <div className="text-sm text-gray-500">30秒未响应自动升级</div>
          </div>
        )
      })
    }
    if (call.resolveTime) {
      items.push({
        color: 'green',
        dot: <CheckCircleOutlined />,
        children: (
          <div>
            <div className="font-medium">处理完成</div>
            <div className="text-sm text-gray-500">{dayjs(call.resolveTime).format('YYYY-MM-DD HH:mm:ss')}</div>
          </div>
        )
      })
    }
    return <Timeline mode="left" items={items} />
  }

  return (
    <div className="p-6 space-y-4">
      <Card>
        <Row gutter={16} align="middle">
          <Col>
            <h2 className="text-xl font-semibold m-0 flex items-center">
              <WarningOutlined className="text-red-500 mr-2" />
              紧急呼叫管理
            </h2>
          </Col>
          <Col flex="auto" />
          <Col>
            <Space wrap>
              {canManage && (
                <Button
                  type="primary"
                  onClick={() => setCreateModalOpen(true)}
                >
                  <PhoneOutlined />
                  创建紧急呼叫
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      <Row gutter={16}>
        <Col span={4}>
          <Card>
            <Statistic
              title={<span className="flex items-center"><Badge status="error" className="mr-1" />待处理</span>}
              value={stats.pending}
              valueStyle={{ color: '#ff4d4f' }}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card>
            <Statistic
              title={<span className="flex items-center"><Badge status="warning" className="mr-1" />已派单</span>}
              value={stats.assigned}
              valueStyle={{ color: '#fa8c16' }}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card>
            <Statistic
              title={<span className="flex items-center"><Badge status="processing" className="mr-1" />已响应</span>}
              value={stats.responded}
              valueStyle={{ color: '#1677ff' }}
              prefix={<SafetyOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card>
            <Statistic
              title={<span className="flex items-center"><Badge status="success" className="mr-1" />已处理</span>}
              value={stats.resolved}
              valueStyle={{ color: '#52c41a' }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card>
            <Statistic
              title={<span className="flex items-center"><Badge status="error" className="mr-1" />已升级</span>}
              value={stats.escalated}
              valueStyle={{ color: '#eb2f96' }}
              prefix={<BellOutlined />}
            />
          </Card>
        </Col>
        <Col span={4}>
          <Card>
            <Statistic
              title="呼叫总数"
              value={stats.total}
              prefix={<PhoneOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {stats.pending > 0 && canManage && (
        <Alert
          message={`当前有 ${stats.pending} 个待处理紧急呼叫，请尽快派单处理！`}
          description="超过30秒未处理将自动升级通知片区主管（由后端处理）"
          type="error"
          showIcon
          icon={<ExclamationCircleOutlined />}
          closable
        />
      )}

      <Card>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredCalls}
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: total => `共 ${total} 条` }}
          scroll={{ x: 1100 }}
          rowClassName={(record) => {
            if (record.status === 'pending') return 'animate-pulse bg-red-50'
            if (record.status === 'escalated') return 'bg-pink-50'
            return ''
          }}
        />
      </Card>

      <Modal
        title="创建紧急呼叫"
        open={createModalOpen}
        onCancel={() => {
          setCreateModalOpen(false)
          setSelectedElderlyForCreate('')
        }}
        confirmLoading={loading}
        onOk={handleCreateCall}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">选择老人</label>
            <Select
              value={selectedElderlyForCreate}
              onChange={setSelectedElderlyForCreate}
              style={{ width: '100%' }}
              placeholder="请选择老人"
              options={elderlyList.map(e => ({ value: e.id, label: `${e.name}（${e.age}岁，${e.address}）` }))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">呼叫位置</label>
            <div className="p-3 bg-gray-50 rounded border text-sm">
              <EnvironmentOutlined className="text-blue-500 mr-1" />
              纬度: {currentPosition.lat.toFixed(6)}, 经度: {currentPosition.lng.toFixed(6)}
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        title={
          <span className="flex items-center">
            <TeamOutlined className="text-orange-500 mr-2" />
            紧急呼叫派单 - {selectedCall?.elderlyName}
          </span>
        }
        open={assignModalOpen}
        onCancel={() => {
          setAssignModalOpen(false)
          setSelectedCall(null)
          setNearbyCaregiversFromApi([])
        }}
        width={720}
        footer={[
          <Button key="cancel" onClick={() => {
            setAssignModalOpen(false)
            setSelectedCall(null)
            setNearbyCaregiversFromApi([])
          }}>
            取消
          </Button>,
          nearbyCaregivers.length > 0 && (
            <Button key="quick" type="primary" danger onClick={handleQuickAssign}>
              <ThunderboltOutlined />
              一键派单给最近护工
            </Button>
          )
        ]}
      >
        {selectedCall && (
          <div>
            <Alert
              message="紧急呼叫信息"
              type="warning"
              showIcon
              className="mb-4"
            />
            <Descriptions size="small" column={2} bordered className="mb-4">
              <Descriptions.Item label="老人姓名">{selectedCall.elderlyName}</Descriptions.Item>
              <Descriptions.Item label="呼叫时间">{dayjs(selectedCall.createTime).format('YYYY-MM-DD HH:mm:ss')}</Descriptions.Item>
              <Descriptions.Item label="位置" span={2}>
                <EnvironmentOutlined className="text-blue-500 mr-1" />
                {selectedCall.location}
              </Descriptions.Item>
              <Descriptions.Item label="经纬度" span={2}>
                {selectedCall.lat.toFixed(6)}, {selectedCall.lng.toFixed(6)}
              </Descriptions.Item>
            </Descriptions>

            <div className="font-semibold mb-2">附近空闲护工（按距离排序）</div>
            {nearbyLoading ? (
              <Alert message="正在获取附近护工..." type="info" showIcon />
            ) : nearbyCaregivers.length === 0 ? (
              <Alert message="附近暂无空闲护工" type="info" showIcon />
            ) : (
              <List
                dataSource={nearbyCaregivers}
                renderItem={(caregiver: any) => (
                  <List.Item
                    actions={[
                      <Button
                        key="assign"
                        type="primary"
                        size="small"
                        onClick={() => handleAssignToCaregiver(caregiver)}
                      >
                        派单
                      </Button>
                    ]}
                  >
                    <List.Item.Meta
                      avatar={<Avatar icon={<UserOutlined />} />}
                      title={
                        <Space>
                          <span className="font-medium">{caregiver.name}</span>
                          <Tag color="green">空闲</Tag>
                          {caregiver.area && <Tag color="blue">{caregiver.area}</Tag>}
                        </Space>
                      }
                      description={
                        <Space size="large" wrap>
                          <span><PhoneOutlined /> {caregiver.phone}</span>
                          <span className="text-orange-500 font-medium">
                            距离：{caregiver.distance < 1000
                              ? `${caregiver.distance.toFixed(0)} 米`
                              : `${(caregiver.distance / 1000).toFixed(2)} 公里`}
                          </span>
                          <span>★ {caregiver.rating}</span>
                          <span>完成 {caregiver.completedOrders} 单</span>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </div>
        )}
      </Modal>

      <Modal
        title={
          <span className="flex items-center">
            <EyeOutlined className="text-blue-500 mr-2" />
            紧急呼叫详情
          </span>
        }
        open={detailModalOpen}
        onCancel={() => {
          setDetailModalOpen(false)
          setSelectedCall(null)
          setNearbyCaregiversFromApi([])
        }}
        width={900}
        footer={[
          <Button key="close" onClick={() => {
            setDetailModalOpen(false)
            setSelectedCall(null)
            setNearbyCaregiversFromApi([])
          }}>
            关闭
          </Button>
        ]}
      >
        {selectedCall && (
          <div className="space-y-4">
            <Row gutter={16}>
              <Col span={12}>
                <Card
                  title={
                    <span>
                      <EnvironmentOutlined className="text-blue-500 mr-1" />
                      呼叫位置地图
                    </span>
                  }
                  size="small"
                >
                  <div
                    ref={detailMapRef}
                    style={{ height: 280, width: '100%', borderRadius: 8, border: '1px solid #e5e7eb' }}
                  />
                  <Descriptions size="small" column={1} className="mt-3">
                    <Descriptions.Item label="详细地址">{selectedCall.location}</Descriptions.Item>
                    <Descriptions.Item label="纬度">{selectedCall.lat.toFixed(6)}</Descriptions.Item>
                    <Descriptions.Item label="经度">{selectedCall.lng.toFixed(6)}</Descriptions.Item>
                  </Descriptions>
                </Card>
              </Col>
              <Col span={12}>
                <Card
                  title={
                    <span>
                      <UserOutlined className="text-green-500 mr-1" />
                      呼叫信息
                    </span>
                  }
                  size="small"
                >
                  <Descriptions size="small" column={1}>
                    <Descriptions.Item label="老人姓名">{selectedCall.elderlyName}</Descriptions.Item>
                    <Descriptions.Item label="当前状态">{renderStatusTag(selectedCall)}</Descriptions.Item>
                    <Descriptions.Item label="护工">{selectedCall.caregiverName || '-'}</Descriptions.Item>
                    <Descriptions.Item label="呼叫时间">
                      {dayjs(selectedCall.createTime).format('YYYY-MM-DD HH:mm:ss')}
                    </Descriptions.Item>
                    {selectedCall.responseTime && (
                      <Descriptions.Item label="响应时间">
                        {dayjs(selectedCall.responseTime).format('YYYY-MM-DD HH:mm:ss')}
                      </Descriptions.Item>
                    )}
                    {selectedCall.resolveTime && (
                      <Descriptions.Item label="处理时间">
                        {dayjs(selectedCall.resolveTime).format('YYYY-MM-DD HH:mm:ss')}
                      </Descriptions.Item>
                    )}
                  </Descriptions>
                </Card>
              </Col>
            </Row>

            <Card
              title={
                <span>
                  <ThunderboltOutlined className="text-orange-500 mr-1" />
                  处理过程时间线
                </span>
              }
              size="small"
            >
              {renderTimeline(selectedCall)}
            </Card>
          </div>
        )}
      </Modal>
    </div>
  )
}
