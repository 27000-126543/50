import { useState, useEffect, useMemo } from 'react'
import {
  Table,
  Card,
  Tag,
  Button,
  Modal,
  Form,
  Select,
  Input,
  DatePicker,
  InputNumber,
  Statistic,
  Space,
  Row,
  Col,
  message,
  Alert,
  Spin,
  Radio
} from 'antd'
import {
  SearchOutlined,
  DollarOutlined,
  ClockCircleOutlined,
  WarningOutlined,
  FundOutlined,
  PlusOutlined,
  PayCircleOutlined,
  BellOutlined,
  QrcodeOutlined,
  CheckCircleOutlined
} from '@ant-design/icons'
import { useStore } from '../../store'
import type { PaymentRecord } from '../../types'
import dayjs, { Dayjs } from 'dayjs'
import { api } from '../../api'

const { RangePicker } = DatePicker

const statusMap: Record<string, { text: string; color: string }> = {
  pending: { text: '待缴费', color: 'orange' },
  unpaid: { text: '待缴费', color: 'orange' },
  paid: { text: '已缴费', color: 'green' },
  overdue: { text: '已欠费', color: 'red' },
  cancelled: { text: '已取消', color: 'default' }
}

const typeMap: Record<string, { text: string; color: string }> = {
  package: { text: '月度套餐', color: 'blue' },
  monthly: { text: '月度套餐', color: 'blue' },
  service: { text: '单次服务', color: 'purple' },
  fine: { text: '罚款', color: 'red' },
  refund: { text: '退款', color: 'cyan' }
}

const serviceTypeOptions = [
  '月度服务费',
  '助餐服务',
  '助浴服务',
  '助医服务',
  '保洁服务',
  '24小时监护'
]

type PayMethod = 'wechat' | 'alipay'

export default function Payments() {
  const currentUser = useStore(state => state.currentUser)

  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [elderlyList, setElderlyList] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [paying, setPaying] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>()
  const [elderlyName, setElderlyName] = useState('')
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)
  const [payModalOpen, setPayModalOpen] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [currentPayment, setCurrentPayment] = useState<PaymentRecord | null>(null)
  const [createForm] = Form.useForm()
  const [payMethod, setPayMethod] = useState<PayMethod>('wechat')

  const isFamily = currentUser?.role === 'family'
  const canManage = currentUser?.role === 'admin' || currentUser?.role === 'supervisor'

  const normalizePayment = (item: any): PaymentRecord => ({
    ...item,
    elderlyName: item.elderlyName ?? item.elderly_name,
    serviceType: item.serviceType ?? item.service_type,
    dueDate: item.dueDate ?? item.due_date,
    paidDate: item.paidDate ?? item.paid_at,
    overdueDays: item.overdueDays ?? item.overdue_days,
    elderlyId: item.elderlyId ?? item.elderly_id,
    familyUserId: item.familyUserId ?? item.family_user_id
  })

  const normalizeElderly = (item: any) => ({
    ...item,
    careLevel: item.careLevel ?? item.care_level,
    healthScore: item.healthScore ?? item.health_score,
    createTime: item.createTime ?? item.created_at
  })

  const fetchPayments = async () => {
    try {
      setLoading(true)
      const params: any = {}
      if (statusFilter) params.status = statusFilter
      if (elderlyName) params.elderly_name = elderlyName
      const data = await api.payments.list(params)
      const rawList = Array.isArray(data) ? data : (data as any)?.data || []
      setPayments(rawList.map(normalizePayment))
    } catch (e: any) {
      message.error(e.message || '加载账单列表失败')
    } finally {
      setLoading(false)
    }
  }

  const fetchElderly = async () => {
    try {
      const data = await api.elderly.list()
      const rawList = Array.isArray(data) ? data : (data as any)?.data || []
      setElderlyList(rawList.map(normalizeElderly))
    } catch (e: any) {
      message.error(e.message || '加载老人列表失败')
    }
  }

  useEffect(() => {
    fetchPayments()
  }, [statusFilter, elderlyName])

  useEffect(() => {
    fetchElderly()
  }, [])

  const familyElderlyIds = useMemo(() => {
    if (!isFamily) return null
    return elderlyList.slice(0, 2).map(e => e.id)
  }, [isFamily, elderlyList])

  const statistics = useMemo(() => {
    const now = dayjs()
    const startOfMonth = now.startOf('month')

    let targetPayments = payments
    if (familyElderlyIds) {
      targetPayments = payments.filter(p => familyElderlyIds.includes(p.elderlyId))
    }

    const monthlyIncome = targetPayments
      .filter(p => p.status === 'paid' && dayjs(p.paidDate).isAfter(startOfMonth))
      .reduce((sum, p) => sum + p.amount, 0)

    const pendingCount = targetPayments.filter(p => p.status === 'pending').length

    const overdueOver30Count = targetPayments.filter(p => {
      if (p.status === 'paid' || p.status === 'cancelled') return false
      const overdueDays = p.overdueDays ?? Math.max(0, now.diff(dayjs(p.dueDate), 'day'))
      return overdueDays > 30
    }).length

    const paidPayments = targetPayments.filter(p => p.status === 'paid')
    const avgAmount = paidPayments.length > 0
      ? paidPayments.reduce((sum, p) => sum + p.amount, 0) / paidPayments.length
      : 0

    return { monthlyIncome, pendingCount, overdueOver30Count, avgAmount }
  }, [payments, familyElderlyIds])

  const filteredPayments = useMemo(() => {
    let result = [...payments]

    if (familyElderlyIds) {
      result = result.filter(p => familyElderlyIds.includes(p.elderlyId))
    }

    if (dateRange && dateRange[0] && dateRange[1]) {
      result = result.filter(p => {
        const due = dayjs(p.dueDate)
        return due.isAfter(dateRange[0]!.startOf('day')) && due.isBefore(dateRange[1]!.endOf('day'))
      })
    }

    return result.map(p => {
      const overdueDays = p.overdueDays ?? (
        p.status === 'paid' || p.status === 'cancelled'
          ? 0
          : Math.max(0, dayjs().diff(dayjs(p.dueDate), 'day'))
      )
      return { ...p, computedOverdueDays: overdueDays }
    })
  }, [payments, dateRange, familyElderlyIds])

  const handlePay = (payment: PaymentRecord) => {
    setCurrentPayment(payment)
    setPayMethod('wechat')
    setPayModalOpen(true)
  }

  const confirmPay = async () => {
    if (!currentPayment) return
    try {
      setPaying(true)
      await api.payments.pay(currentPayment.id, payMethod)
      message.success('缴费成功！')
      setPayModalOpen(false)
      setCurrentPayment(null)
      fetchPayments()
    } catch (e: any) {
      message.error(e.message || '缴费失败')
    } finally {
      setPaying(false)
    }
  }

  const handleSendNotice = async (payment: PaymentRecord) => {
    Modal.confirm({
      title: '发送催缴通知',
      content: `确定要向「${payment.elderlyName}」的家属发送催缴短信通知吗？`,
      okText: '确认发送',
      cancelText: '取消',
      onOk: async () => {
        try {
          await api.payments.remind(payment.id)
          message.success(`催缴通知已发送至 ${payment.elderlyName} 的家属`)
        } catch (e: any) {
          message.error(e.message || '发送催缴通知失败')
        }
      }
    })
  }

  const handleCreateSubmit = async () => {
    try {
      const values = await createForm.validateFields()
      const elderly = elderlyList.find(e => e.id === values.elderlyId)
      if (!elderly) return

      setSubmitting(true)
      await api.payments.create({
        elderly_id: values.elderlyId,
        elderly_name: elderly.name,
        service_type: values.serviceType,
        amount: values.amount,
        type: values.type,
        due_date: values.dueDate.format('YYYY-MM-DD')
      })

      message.success('账单创建成功')
      setCreateModalOpen(false)
      createForm.resetFields()
      fetchPayments()
    } catch (e: any) {
      message.error(e.message || '账单创建失败')
    } finally {
      setSubmitting(false)
    }
  }

  const renderActions = (record: PaymentRecord & { computedOverdueDays: number }) => {
    const isOverdue30 = record.computedOverdueDays > 30 && record.status !== 'paid' && record.status !== 'cancelled'

    return (
      <Space size="small">
        {(record.status === 'pending' || record.status === 'overdue') && (
          <Button
            type="link"
            icon={<PayCircleOutlined />}
            onClick={() => handlePay(record)}
          >
            立即缴费
          </Button>
        )}
        {canManage && isOverdue30 && (
          <Button
            type="link"
            danger
            icon={<BellOutlined />}
            onClick={() => handleSendNotice(record)}
          >
            发送催缴通知
          </Button>
        )}
      </Space>
    )
  }

  const columns = [
    {
      title: '单号',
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
      width: 120,
      render: (text: string) => text || '-'
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 100,
      render: (amount: number) => <span className="font-semibold">¥{amount}</span>
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: any) => {
        const info = typeMap[type] || { text: type || '未知', color: 'default' }
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '缴费状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: any, record: any) => {
        const isOverdue30 = record.computedOverdueDays > 30 && status !== 'paid' && status !== 'cancelled'
        const statusInfo = statusMap[status] || { text: status || '未知', color: 'default' }
        return (
          <Space direction="vertical" size={4}>
            <Tag color={statusInfo.color}>{statusInfo.text}</Tag>
            {isOverdue30 && (
              <Tag color="red" icon={<WarningOutlined />}>
                已暂停服务
              </Tag>
            )}
          </Space>
        )
      }
    },
    {
      title: '到期日',
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 120
    },
    {
      title: '欠费天数',
      dataIndex: 'computedOverdueDays',
      key: 'computedOverdueDays',
      width: 100,
      render: (days: number, record: PaymentRecord & { computedOverdueDays: number }) => {
        if (record.status === 'paid' || record.status === 'cancelled' || days <= 0) {
          return <span className="text-gray-400">-</span>
        }
        const isOverdue30 = days > 30
        return (
          <span className={isOverdue30 ? 'text-red-500 font-semibold' : 'text-orange-500'}>
            {days} 天
          </span>
        )
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: (_: any, record: PaymentRecord & { computedOverdueDays: number }) => renderActions(record)
    }
  ]

  const renderPayQrCode = () => {
    const qrStyle = {
      wechat: {
        bg: '#07C160',
        label: '微信支付',
        icon: '💚'
      },
      alipay: {
        bg: '#1677FF',
        label: '支付宝',
        icon: '💙'
      }
    }
    const style = qrStyle[payMethod]
    return (
      <div className="flex flex-col items-center py-4">
        <div
          className="w-48 h-48 rounded-lg flex items-center justify-center mb-4"
          style={{ background: style.bg }}
        >
          <div className="bg-white w-44 h-44 rounded flex items-center justify-center">
            <div className="text-center">
              <QrcodeOutlined style={{ fontSize: 64, color: style.bg }} />
              <div className="text-xs text-gray-500 mt-2">模拟{style.label}二维码</div>
            </div>
          </div>
        </div>
        <div className="text-gray-500 text-sm">
          请使用{style.label}扫描二维码完成支付
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-4">
      <Row gutter={[16, 16]} className="mb-4">
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="本月收入总额"
              value={statistics.monthlyIncome}
              precision={2}
              prefix={<DollarOutlined />}
              suffix="元"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="待缴费笔数"
              value={statistics.pendingCount}
              prefix={<ClockCircleOutlined />}
              suffix="笔"
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="欠费笔数（超30天）"
              value={statistics.overdueOver30Count}
              prefix={<WarningOutlined />}
              suffix="笔"
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="平均缴费金额"
              value={statistics.avgAmount}
              precision={2}
              prefix={<FundOutlined />}
              suffix="元"
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
      </Row>

      {statistics.overdueOver30Count > 0 && canManage && (
        <Alert
          message={`有 ${statistics.overdueOver30Count} 笔账单欠费超过30天，服务已暂停，请及时催缴`}
          type="warning"
          showIcon
          icon={<WarningOutlined />}
          closable
        />
      )}

      <Card>
        <Row gutter={[16, 16]} align="middle" className="mb-4">
          <Col>
            <h2 className="text-xl font-semibold mb-0">费用结算管理</h2>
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
              <RangePicker
                value={dateRange}
                onChange={(dates) => setDateRange(dates)}
                placeholder={['开始日期', '结束日期']}
              />
              {canManage && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    createForm.resetFields()
                    setCreateModalOpen(true)
                  }}
                >
                  创建账单
                </Button>
              )}
            </Space>
          </Col>
        </Row>

        <Spin spinning={loading}>
          <Table
            rowKey="id"
            columns={columns as any}
            dataSource={filteredPayments}
            pagination={{ pageSize: 10, showSizeChanger: true }}
            scroll={{ x: 1100 }}
          />
        </Spin>
      </Card>

      <Modal
        title="在线支付"
        open={payModalOpen}
        onOk={confirmPay}
        onCancel={() => {
          setPayModalOpen(false)
          setCurrentPayment(null)
        }}
        okText={paying ? '支付中...' : '确认已支付'}
        okButtonProps={{ type: 'primary', icon: <CheckCircleOutlined /> }}
        cancelText="取消支付"
        width={520}
        confirmLoading={paying}
        destroyOnClose
      >
        {currentPayment && (
          <div className="space-y-4">
            <div className="text-center py-4">
              <div
                className="w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-3"
                style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
              >
                <DollarOutlined style={{ fontSize: 36, color: '#fff' }} />
              </div>
              <h3 className="font-semibold text-lg">{currentPayment.elderlyName}</h3>
              <p className="text-gray-500 text-sm">{currentPayment.serviceType}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">账单单号：</span>
                <span>{currentPayment.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">账单类型：</span>
                <Tag color={(typeMap[currentPayment.type] || { color: 'default' }).color}>
                  {(typeMap[currentPayment.type] || { text: currentPayment.type }).text}
                </Tag>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">到期日期：</span>
                <span>{currentPayment.dueDate}</span>
              </div>
              <div className="flex justify-between pt-2 border-t">
                <span className="text-gray-500">应付金额：</span>
                <span className="text-red-500 font-bold text-2xl">
                  ¥{currentPayment.amount}
                </span>
              </div>
            </div>
            <div>
              <div className="mb-2 font-medium">选择支付方式：</div>
              <Radio.Group
                value={payMethod}
                onChange={e => setPayMethod(e.target.value)}
                style={{ width: '100%' }}
              >
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Radio value="wechat" style={{ padding: '8px 12px', border: '1px solid #e8e8e8', borderRadius: 6, width: '100%', margin: 0 }}>
                    <Space>
                      <span style={{ fontSize: 20 }}>💚</span>
                      <span className="font-medium">微信支付</span>
                    </Space>
                  </Radio>
                  <Radio value="alipay" style={{ padding: '8px 12px', border: '1px solid #e8e8e8', borderRadius: 6, width: '100%', margin: 0 }}>
                    <Space>
                      <span style={{ fontSize: 20 }}>💙</span>
                      <span className="font-medium">支付宝</span>
                    </Space>
                  </Radio>
                </Space>
              </Radio.Group>
            </div>
            {renderPayQrCode()}
          </div>
        )}
      </Modal>

      <Modal
        title="创建新账单"
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        onOk={handleCreateSubmit}
        okText="确认创建"
        cancelText="取消"
        width={520}
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form form={createForm} layout="vertical" preserve={false}>
          <Form.Item
            name="elderlyId"
            label="选择老人"
            rules={[{ required: true, message: '请选择老人' }]}
          >
            <Select
              placeholder="请选择老人"
              showSearch
              optionFilterProp="children"
            >
              {elderlyList.map(e => (
                <Select.Option key={e.id} value={e.id}>
                  <Space>
                    {e.name}（{e.age}岁）
                    <span className="text-gray-400">{e.room}</span>
                  </Space>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="serviceType"
            label="服务类型"
            rules={[{ required: true, message: '请选择服务类型' }]}
          >
            <Select placeholder="请选择服务类型">
              {serviceTypeOptions.map(type => (
                <Select.Option key={type} value={type}>{type}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="type"
            label="账单类型"
            rules={[{ required: true, message: '请选择账单类型' }]}
          >
            <Select placeholder="请选择账单类型">
              <Select.Option value="package">月度套餐</Select.Option>
              <Select.Option value="service">单次服务</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="amount"
            label="金额（元）"
            rules={[{ required: true, message: '请输入金额' }]}
          >
            <InputNumber
              placeholder="请输入金额"
              min={0}
              precision={2}
              style={{ width: '100%' }}
              prefix="¥"
            />
          </Form.Item>
          <Form.Item
            name="dueDate"
            label="到期日"
            rules={[{ required: true, message: '请选择到期日' }]}
          >
            <DatePicker
              placeholder="请选择到期日"
              style={{ width: '100%' }}
              disabledDate={(current) => current && current < dayjs().startOf('day')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
