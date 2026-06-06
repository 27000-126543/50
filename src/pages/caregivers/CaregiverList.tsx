import { useState, useEffect, useMemo } from 'react'
import {
  Table,
  Tag,
  Button,
  Space,
  Select,
  Modal,
  Form,
  Input,
  Rate,
  Card,
  Row,
  Col,
  InputNumber,
  message,
  Avatar,
  Popconfirm,
  Spin
} from 'antd'
import {
  EditOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
  UserOutlined,
  StarOutlined,
  CheckCircleOutlined,
  PlusOutlined,
  DeleteOutlined
} from '@ant-design/icons'
import { api } from '../../api'
import { useStore } from '../../store'
import type { Caregiver } from '../../types'

const statusMap: Record<Caregiver['status'], { text: string; color: string }> = {
  idle: { text: '空闲', color: 'green' },
  working: { text: '工作中', color: 'orange' },
  offline: { text: '离线', color: 'default' }
}

const allSkills = ['助餐', '助浴', '助医', '保洁', '24小时监护', '急救', '心理疏导', '康复训练']
const allAreas = ['A片区', 'B片区', 'C片区']

export default function CaregiverList() {
  const currentUser = useStore(state => state.currentUser)

  const [caregivers, setCaregivers] = useState<Caregiver[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>()
  const [skillFilter, setSkillFilter] = useState<string>()
  const [areaFilter, setAreaFilter] = useState<string>()
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [selectedCaregiver, setSelectedCaregiver] = useState<Caregiver | null>(null)
  const [editForm] = Form.useForm()
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createForm] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  const normalizeCaregiver = (item: any): Caregiver => ({
    ...item,
    completedOrders: item.completedOrders ?? item.completed_orders ?? item.rating_count ?? 0
  })

  const loadCaregivers = async () => {
    setLoading(true)
    try {
      const params: Record<string, any> = {}
      if (statusFilter) params.status = statusFilter
      if (skillFilter) params.skill = skillFilter
      if (areaFilter) params.area = areaFilter
      const data: any = await api.caregivers.list(params)
      const rawList = Array.isArray(data) ? data : (data?.data || [])
      const list = rawList.map(normalizeCaregiver)
      setCaregivers(list)
    } catch (error) {
      console.error('加载护工列表失败:', error)
      message.error('加载护工列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCaregivers()
  }, [statusFilter, skillFilter, areaFilter])

  const filteredCaregivers = useMemo(() => {
    return caregivers
  }, [caregivers])

  const canEdit = currentUser?.role === 'admin' || currentUser?.role === 'supervisor'

  const handleEdit = (caregiver: Caregiver) => {
    setSelectedCaregiver(caregiver)
    editForm.setFieldsValue({
      name: caregiver.name,
      phone: caregiver.phone,
      skills: caregiver.skills,
      status: caregiver.status,
      rating: caregiver.rating,
      completedOrders: caregiver.completedOrders,
      area: caregiver.area
    })
    setEditModalOpen(true)
  }

  const handleEditSubmit = async () => {
    try {
      const values = await editForm.validateFields()
      if (selectedCaregiver) {
        setSubmitting(true)
        await api.caregivers.update(selectedCaregiver.id, values)
        message.success('护工信息更新成功')
        setEditModalOpen(false)
        setSelectedCaregiver(null)
        loadCaregivers()
      }
    } catch (error: any) {
      console.error(error)
      message.error(error?.message || '更新失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreate = () => {
    createForm.resetFields()
    setCreateModalOpen(true)
  }

  const handleCreateSubmit = async () => {
    try {
      const values = await createForm.validateFields()
      setSubmitting(true)
      await api.caregivers.create(values)
      message.success('护工新增成功')
      setCreateModalOpen(false)
      loadCaregivers()
    } catch (error: any) {
      console.error(error)
      message.error(error?.message || '新增失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.caregivers.remove(id)
      message.success('删除成功')
      loadCaregivers()
    } catch (error: any) {
      console.error(error)
      message.error(error?.message || '删除失败')
    }
  }

  const columns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 100,
      render: (text: string, record: Caregiver) => (
        <Space>
          <Avatar size="small" icon={<UserOutlined />} />
          <span>{text}</span>
        </Space>
      )
    },
    {
      title: '电话',
      dataIndex: 'phone',
      key: 'phone',
      width: 130,
      render: (text: string) => (
        <Space>
          <PhoneOutlined className="text-gray-400" />
          <span>{text}</span>
        </Space>
      )
    },
    {
      title: '技能标签',
      dataIndex: 'skills',
      key: 'skills',
      width: 280,
      render: (skills: string[]) => (
        <Space size={4} wrap>
          {skills && skills.map((skill: string) => (
            <Tag key={skill} color="blue">{skill}</Tag>
          ))}
        </Space>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status: Caregiver['status']) => (
        <Tag color={statusMap[status]?.color || 'default'}>
          {status === 'idle' && <CheckCircleOutlined />}
          {' '}{statusMap[status]?.text || status}
        </Tag>
      )
    },
    {
      title: '评分',
      dataIndex: 'rating',
      key: 'rating',
      width: 140,
      render: (rating: number) => (
        <Space>
          <Rate disabled allowHalf value={rating} />
          <span className="text-yellow-500 font-medium">{(rating || 0).toFixed(1)}</span>
        </Space>
      )
    },
    {
      title: '完成工单',
      dataIndex: 'completedOrders',
      key: 'completedOrders',
      width: 100,
      render: (count: number) => <span>{count || 0} 单</span>
    },
    {
      title: '所属片区',
      dataIndex: 'area',
      key: 'area',
      width: 100,
      render: (area: string) => (
        <Space>
          <EnvironmentOutlined className="text-gray-400" />
          <span>{area}</span>
        </Space>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      render: (_: any, record: Caregiver) => (
        <Space size="small">
          {canEdit && (
            <>
              <Button
                type="link"
                icon={<EditOutlined />}
                onClick={() => handleEdit(record)}
              >
                编辑
              </Button>
              <Popconfirm
                title="确定删除该护工吗？"
                onConfirm={() => handleDelete(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Button
                  type="link"
                  danger
                  icon={<DeleteOutlined />}
                >
                  删除
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      )
    }
  ]

  return (
    <div className="p-6">
      <Card className="mb-4">
        <Row gutter={16} align="middle">
          <Col>
            <h2 className="text-xl font-semibold mb-0">护工列表</h2>
          </Col>
          <Col flex="auto" />
          <Col>
            <Space wrap>
              {canEdit && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleCreate}
                >
                  新增护工
                </Button>
              )}
              <Select
                placeholder="按状态筛选"
                value={statusFilter}
                onChange={setStatusFilter}
                style={{ width: 140 }}
                allowClear
              >
                {Object.entries(statusMap).map(([key, val]) => (
                  <Select.Option key={key} value={key}>
                    <Tag color={val.color}>{val.text}</Tag>
                  </Select.Option>
                ))}
              </Select>
              <Select
                placeholder="按技能筛选"
                value={skillFilter}
                onChange={setSkillFilter}
                style={{ width: 140 }}
                allowClear
              >
                {allSkills.map(skill => (
                  <Select.Option key={skill} value={skill}>{skill}</Select.Option>
                ))}
              </Select>
              <Select
                placeholder="按片区筛选"
                value={areaFilter}
                onChange={setAreaFilter}
                style={{ width: 140 }}
                allowClear
              >
                {allAreas.map(area => (
                  <Select.Option key={area} value={area}>{area}</Select.Option>
                ))}
              </Select>
            </Space>
          </Col>
        </Row>
      </Card>

      <Spin spinning={loading}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredCaregivers}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          scroll={{ x: 1000 }}
        />
      </Spin>

      <Modal
        title="新增护工"
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        onOk={handleCreateSubmit}
        confirmLoading={submitting}
        okText="保存"
        cancelText="取消"
        width={560}
        destroyOnClose
      >
        <Form
          form={createForm}
          layout="vertical"
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="姓名"
                rules={[{ required: true, message: '请输入姓名' }]}
              >
                <Input prefix={<UserOutlined />} placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="联系电话"
                rules={[
                  { required: true, message: '请输入联系电话' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' }
                ]}
              >
                <Input prefix={<PhoneOutlined />} placeholder="请输入手机号" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="skills"
            label="技能标签"
            rules={[{ required: true, message: '请选择技能' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择技能标签"
              optionFilterProp="children"
            >
              {allSkills.map(skill => (
                <Select.Option key={skill} value={skill}>{skill}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: '请选择状态' }]}
                initialValue="idle"
              >
                <Select placeholder="请选择状态">
                  {Object.entries(statusMap).map(([key, val]) => (
                    <Select.Option key={key} value={key}>
                      <Tag color={val.color}>{val.text}</Tag>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="area"
                label="所属片区"
                rules={[{ required: true, message: '请选择所属片区' }]}
              >
                <Select placeholder="请选择片区">
                  {allAreas.map(area => (
                    <Select.Option key={area} value={area}>{area}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="rating"
                label={
                  <Space>
                    <StarOutlined style={{ color: '#faad14' }} />
                    评分
                  </Space>
                }
                initialValue={5}
                rules={[{ required: true, message: '请输入评分' }]}
              >
                <InputNumber
                  min={0}
                  max={5}
                  step={0.1}
                  placeholder="0-5"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="completedOrders"
                label="完成工单数"
                initialValue={0}
                rules={[{ required: true, message: '请输入完成工单数' }]}
              >
                <InputNumber
                  min={0}
                  placeholder="完成工单数量"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="编辑护工信息"
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        onOk={handleEditSubmit}
        confirmLoading={submitting}
        okText="保存"
        cancelText="取消"
        width={560}
      >
        <Form
          form={editForm}
          layout="vertical"
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="姓名"
                rules={[{ required: true, message: '请输入姓名' }]}
              >
                <Input prefix={<UserOutlined />} placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="联系电话"
                rules={[
                  { required: true, message: '请输入联系电话' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' }
                ]}
              >
                <Input prefix={<PhoneOutlined />} placeholder="请输入手机号" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="skills"
            label="技能标签"
            rules={[{ required: true, message: '请选择技能' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择技能标签"
              optionFilterProp="children"
            >
              {allSkills.map(skill => (
                <Select.Option key={skill} value={skill}>{skill}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: '请选择状态' }]}
              >
                <Select placeholder="请选择状态">
                  {Object.entries(statusMap).map(([key, val]) => (
                    <Select.Option key={key} value={key}>
                      <Tag color={val.color}>{val.text}</Tag>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="area"
                label="所属片区"
                rules={[{ required: true, message: '请选择所属片区' }]}
              >
                <Select placeholder="请选择片区">
                  {allAreas.map(area => (
                    <Select.Option key={area} value={area}>{area}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="rating"
                label={
                  <Space>
                    <StarOutlined style={{ color: '#faad14' }} />
                    评分
                  </Space>
                }
                rules={[{ required: true, message: '请输入评分' }]}
              >
                <InputNumber
                  min={0}
                  max={5}
                  step={0.1}
                  placeholder="0-5"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="completedOrders"
                label="完成工单数"
                rules={[{ required: true, message: '请输入完成工单数' }]}
              >
                <InputNumber
                  min={0}
                  placeholder="完成工单数量"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  )
}
