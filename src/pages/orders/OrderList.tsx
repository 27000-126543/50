import { useState, useEffect } from 'react'
import {
  Table,
  Tag,
  Button,
  Space,
  Input,
  Select,
  Modal,
  Form,
  Rate,
  Descriptions,
  Card,
  Row,
  Col,
  message,
  Spin
} from 'antd'
import {
  SearchOutlined,
  UserOutlined,
  CheckCircleOutlined,
  PlayCircleOutlined,
  EyeOutlined,
  TeamOutlined,
  RobotOutlined,
  StarOutlined
} from '@ant-design/icons'
import { useStore } from '../../store'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import type { ServiceOrder, Caregiver } from '../../types'

const statusMap: Record<ServiceOrder['status'], { text: string; color: string }> = {
  pending: { text: '待分配', color: 'default' },
  assigned: { text: '已分配', color: 'blue' },
  in_progress: { text: '进行中', color: 'orange' },
  completed: { text: '已完成', color: 'green' },
  escalated: { text: '已升级', color: 'red' },
  cancelled: { text: '已取消', color: 'default' }
}

const serviceTypes = ['助餐', '助浴', '助医', '保洁', '24小时监护']

export default function OrderList() {
  const navigate = useNavigate()
  const currentUser = useStore(state => state.currentUser)

  const [orders, setOrders] = useState<ServiceOrder[]>([])
  const [loading, setLoading] = useState(false)
  const [recommendedCaregivers, setRecommendedCaregivers] = useState<Caregiver[]>([])
  const [statusFilter, setStatusFilter] = useState<string>()
  const [serviceTypeFilter, setServiceTypeFilter] = useState<string>()
  const [elderlyName, setElderlyName] = useState('')
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [completeModalOpen, setCompleteModalOpen] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrder | null>(null)
  const [assignForm] = Form.useForm()
  const [completeForm] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  const normalizeOrder = (item: any): ServiceOrder => ({
    ...item,
    elderlyId: item.elderlyId ?? item.elderly_id,
    elderlyName: item.elderlyName ?? item.elderly_name,
    caregiverId: item.caregiverId ?? item.caregiver_id,
    caregiverName: item.caregiverName ?? item.caregiver_name,
    serviceType: item.serviceType ?? item.service_type,
    scheduledTime: item.scheduledTime ?? item.scheduled_time,
    actualStartTime: item.actualStartTime ?? item.actual_start_time,
    actualEndTime: item.actualEndTime ?? item.actual_end_time ?? item.completed_at,
    createTime: item.createTime ?? item.created_at
  })

  const normalizeCaregiver = (item: any): Caregiver => ({
    ...item,
    completedOrders: item.completedOrders ?? item.completed_orders ?? item.rating_count ?? 0
  })

  const fetchOrders = async () => {
    try {
      setLoading(true)
      const params: any = {}
      if (statusFilter) params.status = statusFilter
      if (serviceTypeFilter) params.service_type = serviceTypeFilter
      if (elderlyName) params.elderly_name = elderlyName
      const data = await api.orders.list(params)
      let result = Array.isArray(data) ? data : (data as any)?.data || []
      result = result.map(normalizeOrder)
      if (currentUser?.role === 'caregiver') {
        result = result.filter((o: ServiceOrder) => o.caregiverId === currentUser.id)
      }
      setOrders(result)
    } catch (e: any) {
      message.error(e.message || '加载工单列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [statusFilter, serviceTypeFilter, elderlyName, currentUser])

  const fetchRecommendCaregivers = async (orderId: string) => {
    try {
      const data = await api.orders.recommendCaregivers(orderId)
      const rawList = Array.isArray(data) ? data : (data as any)?.data || []
      setRecommendedCaregivers(rawList.map(normalizeCaregiver))
    } catch (e: any) {
      message.error(e.message || '获取推荐护工失败')
    }
  }

  const handleAssign = (order: ServiceOrder) => {
    setSelectedOrder(order)
    assignForm.resetFields()
    setRecommendedCaregivers([])
    setAssignModalOpen(true)
    fetchRecommendCaregivers(order.id)
  }

  const handleAutoAssign = async (order: ServiceOrder) => {
    Modal.confirm({
      title: '确认自动派单',
      content: `确定要为「${order.elderlyName}」的「${order.serviceType}」服务自动分配护工吗？`,
      onOk: async () => {
        try {
          await api.orders.autoAssign(order.id)
          message.success('自动派单成功')
          fetchOrders()
        } catch (e: any) {
          message.error(e.message || '自动派单失败')
        }
      }
    })
  }

  const handleAssignSubmit = async () => {
    try {
      const values = await assignForm.validateFields()
      if (selectedOrder) {
        setSubmitting(true)
        await api.orders.assign(selectedOrder.id, values.caregiverId)
        message.success('护工分配成功')
        setAssignModalOpen(false)
        setSelectedOrder(null)
        fetchOrders()
      }
    } catch (e: any) {
      message.error(e.message || '护工分配失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleViewReview = (order: ServiceOrder) => {
    setSelectedOrder(order)
    setReviewModalOpen(true)
  }

  const handleStartService = async (order: ServiceOrder) => {
    Modal.confirm({
      title: '确认开始服务',
      content: `确定要开始为「${order.elderlyName}」提供「${order.serviceType}」服务吗？`,
      onOk: async () => {
        try {
          await api.orders.start(order.id)
          message.success('服务已开始')
          fetchOrders()
        } catch (e: any) {
          message.error(e.message || '开始服务失败')
        }
      }
    })
  }

  const handleOpenCompleteService = (order: ServiceOrder) => {
    setSelectedOrder(order)
    completeForm.resetFields()
    setCompleteModalOpen(true)
  }

  const handleCompleteService = async () => {
    try {
      const values = await completeForm.validateFields()
      if (selectedOrder) {
        setSubmitting(true)
        await api.orders.complete(selectedOrder.id, values.rating, values.feedback)
        message.success('服务已完成')
        setCompleteModalOpen(false)
        setSelectedOrder(null)
        fetchOrders()
      }
    } catch (e: any) {
      message.error(e.message || '完成服务失败')
    } finally {
      setSubmitting(false)
    }
  }

  const renderActions = (order: ServiceOrder) => {
    const isCaregiver = currentUser?.role === 'caregiver'
    const canManage = !isCaregiver && currentUser?.role !== 'family'

    return (
      <Space size="small">
        {canManage && order.status === 'pending' && (
          <>
            <Button
              type="link"
              icon={<RobotOutlined />}
              onClick={() => handleAutoAssign(order)}
            >
              自动派单
            </Button>
            <Button
              type="link"
              icon={<TeamOutlined />}
              onClick={() => handleAssign(order)}
            >
              手动派单
            </Button>
          </>
        )}
        {order.status === 'completed' && (order.rating || order.review) && (
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleViewReview(order)}
          >
            查看评价
          </Button>
        )}
        {isCaregiver && order.status === 'assigned' && (
          <Button
            type="link"
            icon={<PlayCircleOutlined />}
            onClick={() => handleStartService(order)}
          >
            开始服务
          </Button>
        )}
        {isCaregiver && order.status === 'in_progress' && (
          <Button
            type="link"
            icon={<CheckCircleOutlined />}
            onClick={() => handleOpenCompleteService(order)}
          >
            完成服务
          </Button>
        )}
      </Space>
    )
  }

  const columns = [
    {
      title: '工单号',
      dataIndex: 'id',
      key: 'id',
      width: 120
    },
    {
      title: '老人姓名',
      dataIndex: 'elderlyName',
      key: 'elderlyName',
      width: 100
    },
    {
      title: '服务类型',
      dataIndex: 'serviceType',
      key: 'serviceType',
      width: 100
    },
    {
      title: '护工',
      dataIndex: 'caregiverName',
      key: 'caregiverName',
      width: 100,
      render: (text: string) => text || '-'
    },
    {
      title: '预约时间',
      dataIndex: 'scheduledTime',
      key: 'scheduledTime',
      width: 170
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status: ServiceOrder['status']) => (
        <Tag color={statusMap[status].color}>{statusMap[status].text}</Tag>
      )
    },
    {
      title: '费用',
      dataIndex: 'cost',
      key: 'cost',
      width: 90,
      render: (cost: number) => `¥${cost}`
    },
    {
      title: '操作',
      key: 'actions',
      width: 260,
      render: (_: any, record: ServiceOrder) => renderActions(record)
    }
  ]

  return (
    <div className="p-6">
      <Card className="mb-4">
        <Row gutter={16} align="middle">
          <Col>
            <h2 className="text-xl font-semibold mb-0">工单列表</h2>
          </Col>
          <Col flex="auto" />
          <Col>
            <Space wrap>
              <Input
                prefix={<SearchOutlined />}
                placeholder="搜索老人姓名"
                value={elderlyName}
                onChange={e => setElderlyName(e.target.value)}
                style={{ width: 200 }}
                allowClear
              />
              <Select
                placeholder="按状态筛选"
                value={statusFilter}
                onChange={setStatusFilter}
                style={{ width: 140 }}
                allowClear
              >
                {Object.entries(statusMap).map(([key, val]) => (
                  <Select.Option key={key} value={key}>{val.text}</Select.Option>
                ))}
              </Select>
              <Select
                placeholder="按服务类型筛选"
                value={serviceTypeFilter}
                onChange={setServiceTypeFilter}
                style={{ width: 140 }}
                allowClear
              >
                {serviceTypes.map(type => (
                  <Select.Option key={type} value={type}>{type}</Select.Option>
                ))}
              </Select>
              {currentUser?.role === 'family' && (
                <Button type="primary" onClick={() => navigate('/orders/create')}>
                  预约服务
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      <Spin spinning={loading}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={orders}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          scroll={{ x: 1100 }}
        />
      </Spin>

      <Modal
        title="分配护工"
        open={assignModalOpen}
        onCancel={() => setAssignModalOpen(false)}
        onOk={handleAssignSubmit}
        okText="确认分配"
        cancelText="取消"
        width={560}
        confirmLoading={submitting}
      >
        {selectedOrder && (
          <div className="mb-4">
            <Descriptions size="small" column={2} bordered>
              <Descriptions.Item label="老人姓名">{selectedOrder.elderlyName}</Descriptions.Item>
              <Descriptions.Item label="服务类型">{selectedOrder.serviceType}</Descriptions.Item>
              <Descriptions.Item label="预约时间" span={2}>
                {selectedOrder.scheduledTime}
              </Descriptions.Item>
              <Descriptions.Item label="服务地址" span={2}>
                {selectedOrder.address}
              </Descriptions.Item>
              {selectedOrder.notes && (
                <Descriptions.Item label="备注" span={2}>{selectedOrder.notes}</Descriptions.Item>
              )}
            </Descriptions>
          </div>
        )}
        <Form form={assignForm} layout="vertical">
          <Form.Item
            name="caregiverId"
            label="选择护工"
            rules={[{ required: true, message: '请选择护工' }]}
          >
            <Select
              placeholder="请选择护工"
              showSearch
              optionFilterProp="children"
              notFoundContent="暂无匹配的护工"
            >
              {recommendedCaregivers.map((c: Caregiver) => (
                <Select.Option key={c.id} value={c.id}>
                  <Space>
                    <UserOutlined />
                    {c.name}
                    <span className="text-gray-400">({c.phone})</span>
                    {c.status === 'idle' && <Tag color="green">空闲</Tag>}
                    {c.status !== 'idle' && <Tag color="orange">{c.status}</Tag>}
                    <Space size={4}>
                      {c.skills.map(s => (
                        <Tag key={s} color="blue">{s}</Tag>
                      ))}
                    </Space>
                    <span className="text-yellow-500">
                      <StarOutlined /> {c.rating}
                    </span>
                  </Space>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="完成服务"
        open={completeModalOpen}
        onCancel={() => setCompleteModalOpen(false)}
        onOk={handleCompleteService}
        okText="确认完成"
        cancelText="取消"
        confirmLoading={submitting}
      >
        <Form form={completeForm} layout="vertical">
          <Form.Item
            name="rating"
            label="服务评分"
            rules={[{ required: true, message: '请选择评分' }]}
          >
            <Rate />
          </Form.Item>
          <Form.Item name="feedback" label="服务反馈">
            <Input.TextArea rows={4} placeholder="请输入服务反馈（选填）" maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="服务评价"
        open={reviewModalOpen}
        onCancel={() => setReviewModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setReviewModalOpen(false)}>
            关闭
          </Button>
        ]}
      >
        {selectedOrder && (
          <div>
            <Descriptions size="small" column={2} bordered className="mb-4">
              <Descriptions.Item label="老人姓名">{selectedOrder.elderlyName}</Descriptions.Item>
              <Descriptions.Item label="服务类型">{selectedOrder.serviceType}</Descriptions.Item>
              <Descriptions.Item label="护工">{selectedOrder.caregiverName}</Descriptions.Item>
              <Descriptions.Item label="完成时间">{selectedOrder.actualEndTime?.slice(0, 19).replace('T', ' ')}</Descriptions.Item>
            </Descriptions>
            <div className="mb-2">
              <span className="mr-2">服务评分：</span>
              <Rate disabled value={selectedOrder.rating} />
              {selectedOrder.rating && <span className="ml-2">{selectedOrder.rating} 分</span>}
            </div>
            {selectedOrder.review && (
              <div>
                <div className="mb-1 text-gray-500">评价内容：</div>
                <div className="p-3 bg-gray-50 rounded">{selectedOrder.review}</div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
