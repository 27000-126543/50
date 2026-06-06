import { useState, useEffect, useMemo } from 'react'
import {
  Card,
  Tag,
  Button,
  Select,
  Input,
  Modal,
  Checkbox,
  Empty,
  Space,
  Row,
  Col,
  Statistic,
  Avatar,
  List,
  message,
  Divider,
  Spin
} from 'antd'
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  UserOutlined,
  CheckCircleOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  TeamOutlined,
  GiftOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../store'
import dayjs from 'dayjs'
import { api } from '../../api'
import type { Activity, Elderly } from '../../types'

const typeMap: Record<string, { label: string; color: string }> = {
  lecture: { label: '讲座', color: 'blue' },
  craft: { label: '手工', color: 'purple' },
  fitness: { label: '健身', color: 'green' },
  entertainment: { label: '娱乐', color: 'orange' },
  other: { label: '其他', color: 'default' }
}

const statusMap: Record<string, { label: string; color: string }> = {
  upcoming: { label: '即将开始', color: 'blue' },
  ongoing: { label: '进行中', color: 'green' },
  ended: { label: '已结束', color: 'default' }
}

const coverColors = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
]

export default function ActivityList() {
  const navigate = useNavigate()
  const currentUser = useStore(state => state.currentUser)

  const [activities, setActivities] = useState<Activity[]>([])
  const [elderlyList, setElderlyList] = useState<Elderly[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [typeFilter, setTypeFilter] = useState<string | undefined>()
  const [statusFilter, setStatusFilter] = useState<string | undefined>()
  const [searchText, setSearchText] = useState('')
  const [selectedElderlyId, setSelectedElderlyId] = useState<string | undefined>()

  const [signUpModalOpen, setSignUpModalOpen] = useState(false)
  const [checkInModalOpen, setCheckInModalOpen] = useState(false)
  const [currentActivity, setCurrentActivity] = useState<Activity | null>(null)
  const [signUpElderlyId, setSignUpElderlyId] = useState<string | undefined>()
  const [checkInIds, setCheckInIds] = useState<string[]>([])

  const canManage = ['admin', 'supervisor', 'social_worker'].includes(currentUser?.role || '')
  const isFamily = currentUser?.role === 'family'

  const normalizeActivity = (item: any): Activity => ({
    ...item,
    startTime: item.startTime ?? item.start_time,
    endTime: item.endTime ?? item.end_time,
    maxParticipants: item.maxParticipants ?? item.max_participants,
    organizerId: item.organizerId ?? item.organizer_id,
    organizerName: item.organizerName ?? item.organizer_name,
    pointsReward: item.pointsReward ?? item.points_reward,
    participants: item.participants ?? item.activity_signups ?? [],
    checkedIn: item.checkedIn ?? item.checked_in ?? []
  })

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

  const fetchActivities = async () => {
    try {
      setLoading(true)
      const params: any = {}
      if (typeFilter) params.type = typeFilter
      if (statusFilter) params.status = statusFilter
      if (searchText) params.search = searchText
      const data = await api.activities.list(params)
      const rawList = Array.isArray(data) ? data : (data as any)?.data || []
      setActivities(rawList.map(normalizeActivity))
    } catch (e: any) {
      message.error(e.message || '加载活动列表失败')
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
    fetchActivities()
  }, [typeFilter, statusFilter, searchText])

  useEffect(() => {
    fetchElderly()
  }, [])

  const selectedElderly = useMemo(() => {
    return elderlyList.find(e => e.id === selectedElderlyId)
  }, [elderlyList, selectedElderlyId])

  const filteredActivities = useMemo(() => {
    return activities.filter(item => {
      const typeMatch = !typeFilter || item.type === typeFilter
      const statusMatch = !statusFilter || item.status === statusFilter
      const searchMatch = !searchText ||
        item.title.includes(searchText) ||
        item.tags.some(t => t.includes(searchText))
      return typeMatch && statusMatch && searchMatch
    })
  }, [activities, typeFilter, statusFilter, searchText])

  const [recommendedActivities, setRecommendedActivities] = useState<Activity[]>([])

  const fetchRecommendations = async (elderlyId: string) => {
    try {
      const data = await api.activities.recommend(elderlyId)
      const rawList = Array.isArray(data) ? data : (data as any)?.data || []
      setRecommendedActivities(rawList.map(normalizeActivity))
    } catch (e: any) {
      setRecommendedActivities([])
    }
  }

  useEffect(() => {
    if (selectedElderlyId) {
      fetchRecommendations(selectedElderlyId)
    } else {
      setRecommendedActivities([])
    }
  }, [selectedElderlyId])

  const handleReset = () => {
    setTypeFilter(undefined)
    setStatusFilter(undefined)
    setSearchText('')
  }

  const openSignUpModal = (activity: Activity) => {
    setCurrentActivity(activity)
    setSignUpElderlyId(undefined)
    setSignUpModalOpen(true)
  }

  const handleSignUp = async () => {
    if (!currentActivity || !signUpElderlyId) {
      message.warning('请选择老人')
      return
    }
    try {
      setSubmitting(true)
      await api.activities.signup(currentActivity.id, signUpElderlyId)
      message.success('报名成功')
      setSignUpModalOpen(false)
      fetchActivities()
      if (selectedElderlyId) {
        fetchRecommendations(selectedElderlyId)
      }
    } catch (e: any) {
      message.error(e.message || '报名失败')
    } finally {
      setSubmitting(false)
    }
  }

  const openCheckInModal = (activity: Activity) => {
    setCurrentActivity(activity)
    setCheckInIds([...(activity.checkedIn || [])])
    setCheckInModalOpen(true)
  }

  const handleCheckIn = async () => {
    if (!currentActivity) return
    try {
      setSubmitting(true)
      for (const id of checkInIds) {
        if (!currentActivity.checkedIn.includes(id)) {
          await api.activities.checkIn(currentActivity.id, id)
        }
      }
      message.success('签到已更新')
      setCheckInModalOpen(false)
      fetchActivities()
    } catch (e: any) {
      message.error(e.message || '签到失败')
    } finally {
      setSubmitting(false)
    }
  }

  const getCover = (activity: Activity) => {
    const idStr = String(activity.id)
    const index = idStr.charCodeAt(idStr.length - 1) % coverColors.length
    return (
      <div
        className="h-32 flex items-center justify-center text-white text-2xl font-bold relative"
        style={{ background: coverColors[index] }}
      >
        <span className="absolute top-2 left-2">
          <Tag color={statusMap[activity.status].color} style={{ margin: 0 }}>
            {statusMap[activity.status].label}
          </Tag>
        </span>
        <ThunderboltOutlined className="text-4xl opacity-30 absolute right-4 bottom-4" />
        <span className="relative z-10 px-4 text-center line-clamp-2">{activity.title}</span>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6">
      {(isFamily || selectedElderly) && (
        <Card>
          <Row gutter={16} align="middle">
            <Col flex="auto">
              <div className="flex items-center gap-3">
                <span className="font-medium">选择老人查看推荐活动：</span>
                <Select
                  placeholder="请选择老人"
                  value={selectedElderlyId}
                  onChange={setSelectedElderlyId}
                  style={{ width: 240 }}
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {elderlyList.map(e => (
                    <Select.Option key={e.id} value={e.id}>
                      <Space>
                        <Avatar size="small" icon={<UserOutlined />} />
                        {e.name}（{e.age}岁）
                      </Space>
                    </Select.Option>
                  ))}
                </Select>
              </div>
            </Col>
            {selectedElderly && (
              <Col>
                <Statistic
                  title={`${selectedElderly.name}的积分`}
                  value={selectedElderly.points}
                  prefix={<GiftOutlined />}
                  valueStyle={{ color: '#fa8c16' }}
                />
              </Col>
            )}
          </Row>
        </Card>
      )}

      {recommendedActivities.length > 0 && selectedElderly && (
        <Card
          title={
            <Space>
              <ThunderboltOutlined style={{ color: '#faad14' }} />
              为 {selectedElderly.name} 推荐的活动
            </Space>
          }
          extra={<span className="text-xs text-gray-400">根据兴趣标签智能匹配</span>}
        >
          <Row gutter={[16, 16]}>
            {recommendedActivities.map(activity => (
              <Col xs={24} sm={12} lg={8} key={activity.id}>
                <Card
                  size="small"
                  hoverable
                  style={{ borderColor: '#faad14', borderWidth: 2 }}
                  actions={[
                    activity.status !== 'ended' && isFamily && (
                      <Button
                        key="signup"
                        type="primary"
                        size="small"
                        onClick={() => {
                          setSignUpElderlyId(selectedElderly.id)
                          setCurrentActivity(activity)
                          setSignUpModalOpen(true)
                        }}
                      >
                        立即报名
                      </Button>
                    )
                  ].filter(Boolean)}
                >
                  <Card.Meta
                    title={activity.title}
                    description={
                      <div className="space-y-1">
                        <Tag color={typeMap[activity.type].color}>{typeMap[activity.type].label}</Tag>
                        <div className="text-xs text-gray-500">
                          <CalendarOutlined className="mr-1" />
                          {dayjs(activity.startTime).format('MM-DD HH:mm')}
                        </div>
                      </div>
                    }
                  />
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      <Card>
        <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
          <h2 className="text-xl font-semibold m-0">活动列表</h2>
          <Space>
            {canManage && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate('/activities/create')}
              >
                创建活动
              </Button>
            )}
            <Button onClick={() => navigate('/activities/gifts')}>
              <GiftOutlined /> 积分商城
            </Button>
          </Space>
        </div>

        <Space className="mb-4" wrap>
          <Input
            placeholder="搜索活动标题或标签"
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            style={{ width: 220 }}
            allowClear
          />
          <Select
            placeholder="活动类型"
            value={typeFilter}
            onChange={setTypeFilter}
            style={{ width: 140 }}
            allowClear
            options={[
              { value: 'lecture', label: '讲座' },
              { value: 'craft', label: '手工' },
              { value: 'fitness', label: '健身' },
              { value: 'entertainment', label: '娱乐' }
            ]}
          />
          <Select
            placeholder="活动状态"
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 140 }}
            allowClear
            options={[
              { value: 'upcoming', label: '即将开始' },
              { value: 'ongoing', label: '进行中' },
              { value: 'ended', label: '已结束' }
            ]}
          />
          <Button onClick={handleReset}>重置</Button>
        </Space>

        <Spin spinning={loading}>
          {filteredActivities.length === 0 ? (
            <Empty description="暂无活动" />
          ) : (
            <Row gutter={[16, 16]}>
              {filteredActivities.map(activity => (
                <Col xs={24} sm={12} lg={8} key={activity.id}>
                  <Card
                    hoverable
                    styles={{ body: { padding: 0 } }}
                    actions={[
                      canManage && activity.status !== 'ended' && (
                        <Button
                          key="edit"
                          type="link"
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => message.info('编辑功能开发中')}
                        >
                          编辑
                        </Button>
                      ),
                      canManage && (
                        <Button
                          key="checkin"
                          type="link"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          onClick={() => openCheckInModal(activity)}
                        >
                          签到管理
                        </Button>
                      ),
                      isFamily && activity.status !== 'ended' && (
                        <Button
                          key="signup"
                          type="link"
                          size="small"
                          onClick={() => openSignUpModal(activity)}
                        >
                          为老人报名
                        </Button>
                      )
                    ].filter(Boolean)}
                  >
                    {getCover(activity)}
                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold m-0 text-base flex-1">{activity.title}</h3>
                        <Tag color={typeMap[activity.type].color} style={{ margin: 0, flexShrink: 0 }}>
                          {typeMap[activity.type].label}
                        </Tag>
                      </div>
                      <p className="text-sm text-gray-600 line-clamp-2 m-0 min-h-[40px]">
                        {activity.description}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {activity.tags.map(tag => (
                          <Tag key={tag} color="geekblue" style={{ margin: 0 }}>
                            {tag}
                          </Tag>
                        ))}
                      </div>
                      <Divider style={{ margin: '8px 0' }} />
                      <div className="text-sm text-gray-500 space-y-1">
                        <div className="flex items-center">
                          <CalendarOutlined className="w-5" />
                          <span>
                            {dayjs(activity.startTime).format('YYYY-MM-DD HH:mm')} ~ {dayjs(activity.endTime).format('HH:mm')}
                          </span>
                        </div>
                        <div className="flex items-center">
                          <EnvironmentOutlined className="w-5" />
                          <span>{activity.location}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <TeamOutlined className="w-5" />
                            <span>
                              {(activity.participants || []).length}/{activity.maxParticipants} 人
                            </span>
                          </div>
                          {activity.pointsReward > 0 && (
                            <Tag color="gold" style={{ margin: 0 }}>
                              +{activity.pointsReward} 积分
                            </Tag>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </Spin>
      </Card>

      <Modal
        title={currentActivity ? `报名 - ${currentActivity.title}` : '报名'}
        open={signUpModalOpen}
        onOk={handleSignUp}
        onCancel={() => setSignUpModalOpen(false)}
        okText="确认报名"
        width={500}
        confirmLoading={submitting}
      >
        <div className="space-y-4">
          {currentActivity && (
            <div className="bg-gray-50 p-3 rounded text-sm">
              <div className="mb-1">
                <span className="text-gray-500">时间：</span>
                {dayjs(currentActivity.startTime).format('YYYY-MM-DD HH:mm')}
              </div>
              <div>
                <span className="text-gray-500">地点：</span>
                {currentActivity.location}
              </div>
            </div>
          )}
          <div>
            <div className="mb-2 font-medium">选择报名老人：</div>
            <Select
              placeholder="请选择老人"
              value={signUpElderlyId}
              onChange={setSignUpElderlyId}
              style={{ width: '100%' }}
              showSearch
              optionFilterProp="children"
            >
              {elderlyList.map(e => (
                <Select.Option key={e.id} value={e.id} disabled={currentActivity?.participants.includes(e.id)}>
                  <Space>
                    <Avatar size="small" icon={<UserOutlined />} />
                    {e.name}（{e.age}岁）
                    {currentActivity?.participants.includes(e.id) && <Tag color="green">已报名</Tag>}
                  </Space>
                </Select.Option>
              ))}
            </Select>
          </div>
        </div>
      </Modal>

      <Modal
        title={currentActivity ? `签到管理 - ${currentActivity.title}` : '签到管理'}
        open={checkInModalOpen}
        onOk={handleCheckIn}
        onCancel={() => setCheckInModalOpen(false)}
        okText="保存签到"
        width={500}
        confirmLoading={submitting}
      >
        {currentActivity && (
          <div>
            <div className="mb-3 text-sm text-gray-500">
              已报名 {(currentActivity.participants || []).length} 人，已签到 {checkInIds.length} 人
            </div>
            {(currentActivity.participants || []).length === 0 ? (
              <Empty description="暂无报名人员" />
            ) : (
              <Checkbox.Group
                value={checkInIds}
                onChange={vals => setCheckInIds(vals as string[])}
                style={{ width: '100%' }}
              >
                <List
                  dataSource={currentActivity.participants}
                  renderItem={id => {
                    const elderly = elderlyList.find(e => e.id === id)
                    return (
                      <List.Item key={id}>
                        <Checkbox value={id}>
                          <Space>
                            <Avatar size="small" icon={<UserOutlined />} />
                            <span>{elderly?.name || '未知'}</span>
                            {currentActivity.checkedIn.includes(id) && !checkInIds.includes(id) && (
                              <Tag color="red">取消签到</Tag>
                            )}
                            {!currentActivity.checkedIn.includes(id) && checkInIds.includes(id) && (
                              <Tag color="green">新增签到</Tag>
                            )}
                          </Space>
                        </Checkbox>
                      </List.Item>
                    )
                  }}
                />
              </Checkbox.Group>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
