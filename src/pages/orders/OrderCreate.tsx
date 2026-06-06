import { useState, useEffect, useMemo } from 'react'
import {
  Card,
  Form,
  Select,
  DatePicker,
  Input,
  Button,
  Row,
  Col,
  Statistic,
  Tag,
  Space,
  Descriptions,
  Alert,
  Divider,
  message,
  List,
  Avatar,
  Spin
} from 'antd'
import {
  ArrowLeftOutlined,
  UserOutlined,
  DollarOutlined,
  StarOutlined,
  CheckCircleOutlined
} from '@ant-design/icons'
import { useStore } from '../../store'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import { api } from '../../api'
import type { Elderly, Caregiver } from '../../types'

const servicePriceMap: Record<string, number> = {
  '助餐': 15,
  '助浴': 50,
  '助医': 30,
  '保洁': 40,
  '24小时监护': 300
}

const serviceTypeOptions = [
  { value: '助餐', label: '助餐服务', desc: '协助用餐、营养餐配送' },
  { value: '助浴', label: '助浴服务', desc: '协助洗澡、清洁护理' },
  { value: '助医', label: '助医服务', desc: '陪同就医、取药、健康监测' },
  { value: '保洁', label: '保洁服务', desc: '室内清洁、整理衣物' },
  { value: '24小时监护', label: '24小时监护', desc: '全天候专人陪护' }
]

export default function OrderCreate() {
  const navigate = useNavigate()
  const currentUser = useStore(state => state.currentUser)

  const [elderlyList, setElderlyList] = useState<Elderly[]>([])
  const [loading, setLoading] = useState(false)
  const [form] = Form.useForm()
  const [selectedElderly, setSelectedElderly] = useState<Elderly | null>(null)
  const [selectedServiceType, setSelectedServiceType] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const normalizeElderly = (item: any): Elderly => ({
    ...item,
    careLevel: item.careLevel ?? item.care_level,
    healthScore: item.healthScore ?? item.health_score,
    createTime: item.createTime ?? item.created_at,
    emergencyContact: item.emergencyContact ?? {
      name: item.emergency_contact_name ?? item.emergencyContact?.name ?? '',
      phone: item.emergency_contact_phone ?? item.emergencyContact?.phone ?? '',
      relation: item.emergency_contact_relation ?? item.emergencyContact?.relation ?? ''
    },
    interests: item.interests ?? item.interest_tags ?? [],
    servicePackages: item.servicePackages ?? item.service_packages ?? []
  })

  const fetchElderly = async () => {
    try {
      setLoading(true)
      const data = await api.elderly.list()
      const rawList = Array.isArray(data) ? data : (data as any)?.data || []
      setElderlyList(rawList.map(normalizeElderly))
    } catch (e: any) {
      message.error(e.message || '加载老人列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchElderly()
  }, [])

  const price = useMemo(() => {
    return selectedServiceType ? servicePriceMap[selectedServiceType] : 0
  }, [selectedServiceType])

  const recommendedCaregivers = useMemo(() => {
    if (!selectedServiceType) return []
    const allCaregivers: Caregiver[] = []
    return allCaregivers
      .filter(c => c.status === 'idle' && c.skills.includes(selectedServiceType))
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 3)
  }, [selectedServiceType])

  const handleElderlyChange = (value: string) => {
    const elderly = elderlyList.find(e => e.id === value)
    setSelectedElderly(elderly || null)
  }

  const handleServiceTypeChange = (value: string) => {
    setSelectedServiceType(value)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      setSubmitting(true)

      const scheduledTime = dayjs(values.scheduledTime).format('YYYY-MM-DD HH:mm:ss')

      await api.orders.create({
        elderly_id: values.elderlyId,
        service_type: values.serviceType,
        scheduled_time: scheduledTime,
        notes: values.notes,
        cost: servicePriceMap[values.serviceType]
      })

      message.success('预约成功，正在为您匹配护工')
      setTimeout(() => {
        navigate('/orders')
      }, 1000)
    } catch (e: any) {
      message.error(e.message || '预约失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-6">
      <Card className="mb-4">
        <Row align="middle" gutter={16}>
          <Col>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/orders')}
            >
              返回工单列表
            </Button>
          </Col>
          <Col>
            <h2 className="text-xl font-semibold mb-0">预约服务</h2>
          </Col>
        </Row>
      </Card>

      <Row gutter={24}>
        <Col xs={24} lg={16}>
          <Card title="服务预约信息">
            <Spin spinning={loading}>
              <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
              >
                <Form.Item
                  name="elderlyId"
                  label="选择老人"
                  rules={[{ required: true, message: '请选择服务老人' }]}
                >
                  <Select
                    placeholder="请选择需要服务的老人"
                    showSearch
                    optionFilterProp="children"
                    onChange={handleElderlyChange}
                  >
                    {elderlyList.map(e => (
                      <Select.Option key={e.id} value={e.id}>
                        <Space>
                          <Avatar size="small" icon={<UserOutlined />} />
                          {e.name}
                          <span className="text-gray-400">({e.age}岁 · {e.gender === 'male' ? '男' : '女'})</span>
                          <Tag color={e.careLevel === 'special_care' ? 'red' : e.careLevel === 'full_care' ? 'orange' : 'blue'}>
                            {e.careLevel === 'independent' ? '自理' : e.careLevel === 'semi_care' ? '半护理' : e.careLevel === 'full_care' ? '全护理' : '特护'}
                          </Tag>
                        </Space>
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>

                {selectedElderly && (
                  <Alert
                    className="mb-4"
                    type="info"
                    showIcon
                    message="老人信息"
                    description={
                      <Descriptions size="small" column={2} bordered>
                        <Descriptions.Item label="联系电话">{selectedElderly.phone}</Descriptions.Item>
                        <Descriptions.Item label="地址">{selectedElderly.address}</Descriptions.Item>
                        <Descriptions.Item label="健康评分">{selectedElderly.healthScore}分</Descriptions.Item>
                        <Descriptions.Item label="病史">
                          {selectedElderly.medicalHistory.length > 0
                            ? selectedElderly.medicalHistory.join('、')
                            : '无'}
                        </Descriptions.Item>
                        {selectedElderly.allergies.length > 0 && (
                          <Descriptions.Item label="过敏史" span={2}>
                            <Tag color="red">{selectedElderly.allergies.join('、')}</Tag>
                          </Descriptions.Item>
                        )}
                      </Descriptions>
                    }
                  />
                )}

                <Form.Item
                  name="serviceType"
                  label="服务类型"
                  rules={[{ required: true, message: '请选择服务类型' }]}
                >
                  <Select
                    placeholder="请选择服务类型"
                    onChange={handleServiceTypeChange}
                    optionLabelProp="label"
                  >
                    {serviceTypeOptions.map(opt => (
                      <Select.Option key={opt.value} value={opt.value} label={opt.label}>
                        <div>
                          <div className="font-medium">{opt.label}</div>
                          <div className="text-xs text-gray-400">{opt.desc}</div>
                          <div className="text-xs text-orange-500 mt-1">¥{servicePriceMap[opt.value]}</div>
                        </div>
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>

                <Form.Item
                  name="scheduledTime"
                  label="预约时间"
                  rules={[{ required: true, message: '请选择预约时间' }]}
                >
                  <DatePicker
                    showTime={{ format: 'HH:mm' }}
                    format="YYYY-MM-DD HH:mm"
                    placeholder="请选择预约时间"
                    style={{ width: '100%' }}
                    disabledDate={(current) => current && current < dayjs().startOf('day')}
                  />
                </Form.Item>

                <Form.Item
                  name="notes"
                  label="备注"
                >
                  <Input.TextArea
                    rows={4}
                    placeholder="请输入特殊要求或注意事项，如饮食禁忌、行动不便等"
                    maxLength={200}
                    showCount
                  />
                </Form.Item>

                <Form.Item>
                  <Space>
                    <Button
                      type="primary"
                      size="large"
                      htmlType="submit"
                      loading={submitting}
                    >
                      提交预约
                    </Button>
                    <Button
                      size="large"
                      onClick={() => navigate('/orders')}
                    >
                      取消
                    </Button>
                  </Space>
                </Form.Item>
              </Form>
            </Spin>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="订单预览" className="mb-4">
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <Statistic
                title="服务费用"
                prefix={<DollarOutlined />}
                suffix="元"
                value={price}
                valueStyle={{ color: price > 0 ? '#fa8c16' : undefined }}
              />
              <Divider style={{ margin: 0 }} />
              <Descriptions column={1} size="small">
                <Descriptions.Item label="服务老人">
                  {selectedElderly ? selectedElderly.name : '未选择'}
                </Descriptions.Item>
                <Descriptions.Item label="服务类型">
                  {selectedServiceType || '未选择'}
                </Descriptions.Item>
                <Descriptions.Item label="服务地址">
                  {selectedElderly ? selectedElderly.address : '未选择老人'}
                </Descriptions.Item>
              </Descriptions>
            </Space>
          </Card>

          {selectedServiceType && (
            <Card
              title={
                <Space>
                  <StarOutlined style={{ color: '#faad14' }} />
                  推荐护工
                </Space>
              }
              extra={<span className="text-xs text-gray-400">系统智能匹配</span>}
            >
              {recommendedCaregivers.length > 0 ? (
                <List
                  dataSource={recommendedCaregivers}
                  renderItem={(item: Caregiver) => (
                    <List.Item key={item.id}>
                      <List.Item.Meta
                        avatar={<Avatar icon={<UserOutlined />} />}
                        title={
                          <Space>
                            {item.name}
                            <Tag color="green">空闲</Tag>
                            <span className="text-yellow-500">★ {item.rating}</span>
                          </Space>
                        }
                        description={
                          <Space size={4} wrap>
                            {item.skills.map(s => (
                              <Tag key={s} color="blue" style={{ marginBottom: 4 }}>{s}</Tag>
                            ))}
                          </Space>
                        }
                      />
                      <CheckCircleOutlined style={{ color: '#52c41a' }} />
                    </List.Item>
                  )}
                />
              ) : (
                <div className="text-center text-gray-400 py-8">
                  提交后系统将自动为您智能调度匹配护工
                </div>
              )}
            </Card>
          )}
        </Col>
      </Row>
    </div>
  )
}
