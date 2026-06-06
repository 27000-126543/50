import { useState } from 'react'
import {
  Card,
  Tabs,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Tag,
  Space,
  Row,
  Col,
  message,
  Descriptions,
  Divider
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SettingOutlined,
  GiftOutlined,
  PhoneOutlined,
  MoneyCollectOutlined,
  InfoCircleOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'

interface CarePackage {
  id: string
  level: 'independent' | 'semi_care' | 'full_care' | 'special_care'
  levelName: string
  services: string[]
  monthlyFee: number
  scoreRange: [number, number]
}

interface PointRule {
  id: string
  activityType: string
  activityName: string
  points: number
}

const { TabPane } = Tabs
const { Option } = Select

const careLevelMap = {
  independent: { label: '独立', color: 'green' },
  semi_care: { label: '半护理', color: 'blue' },
  full_care: { label: '全护理', color: 'orange' },
  special_care: { label: '特护', color: 'red' }
}

const serviceOptions = [
  '助餐', '助浴', '助医', '保洁', '心理疏导', '康复训练',
  '24小时监护', '陪诊就医', '代购物品', '家政服务'
]

const initialPackages: CarePackage[] = [
  {
    id: 'p1',
    level: 'independent',
    levelName: '独立',
    services: ['助餐', '心理疏导'],
    monthlyFee: 580,
    scoreRange: [80, 100]
  },
  {
    id: 'p2',
    level: 'semi_care',
    levelName: '半护理',
    services: ['助餐', '助医', '保洁'],
    monthlyFee: 880,
    scoreRange: [60, 79]
  },
  {
    id: 'p3',
    level: 'full_care',
    levelName: '全护理',
    services: ['助餐', '助浴', '助医', '保洁', '康复训练'],
    monthlyFee: 1580,
    scoreRange: [40, 59]
  },
  {
    id: 'p4',
    level: 'special_care',
    levelName: '特护',
    services: ['助餐', '助浴', '助医', '24小时监护', '陪诊就医', '康复训练'],
    monthlyFee: 2880,
    scoreRange: [0, 39]
  }
]

const initialPointRules: PointRule[] = [
  { id: 'r1', activityType: 'daily_checkin', activityName: '每日签到', points: 10 },
  { id: 'r2', activityType: 'activity_participate', activityName: '参与活动', points: 20 },
  { id: 'r3', activityType: 'activity_checkin', activityName: '活动签到', points: 15 },
  { id: 'r4', activityType: 'health_report', activityName: '健康报告上传', points: 30 },
  { id: 'r5', activityType: 'volunteer', activityName: '志愿服务', points: 50 }
]

const notifyMethodOptions = [
  { value: 'sms', label: '短信' },
  { value: 'app_push', label: 'App推送' },
  { value: 'phone', label: '电话' }
]

export default function SystemConfig() {
  const [packages, setPackages] = useState<CarePackage[]>(initialPackages)
  const [packageModalOpen, setPackageModalOpen] = useState(false)
  const [editingPackage, setEditingPackage] = useState<CarePackage | null>(null)
  const [packageForm] = Form.useForm()

  const [pointRules, setPointRules] = useState<PointRule[]>(initialPointRules)
  const [pointsPerYuan, setPointsPerYuan] = useState(100)
  const [continuousCheckinEnabled, setContinuousCheckinEnabled] = useState(true)
  const [continuousCheckinDays, setContinuousCheckinDays] = useState(7)
  const [continuousCheckinBonus, setContinuousCheckinBonus] = useState(50)
  const [editingPointRule, setEditingPointRule] = useState<PointRule | null>(null)
  const [pointRuleModalOpen, setPointRuleModalOpen] = useState(false)
  const [pointRuleForm] = Form.useForm()

  const [emergencyTimeout, setEmergencyTimeout] = useState(30)
  const [notifyMethods, setNotifyMethods] = useState<string[]>(['sms', 'app_push'])

  const [suspensionDays, setSuspensionDays] = useState(30)
  const [reminderFrequencies, setReminderFrequencies] = useState<number[]>([0, 7, 15, 30])
  const [lateFeeRate, setLateFeeRate] = useState(0.05)

  const handleAddPackage = () => {
    setEditingPackage(null)
    packageForm.resetFields()
    setPackageModalOpen(true)
  }

  const handleEditPackage = (pkg: CarePackage) => {
    setEditingPackage(pkg)
    packageForm.setFieldsValue({
      level: pkg.level,
      services: pkg.services,
      monthlyFee: pkg.monthlyFee,
      scoreMin: pkg.scoreRange[0],
      scoreMax: pkg.scoreRange[1]
    })
    setPackageModalOpen(true)
  }

  const handleDeletePackage = (id: string) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除该护理套餐吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        setPackages(packages.filter(p => p.id !== id))
        message.success('配置已保存')
      }
    })
  }

  const handleSavePackage = () => {
    packageForm.validateFields().then(values => {
      const levelName = careLevelMap[values.level as keyof typeof careLevelMap].label
      if (editingPackage) {
        setPackages(packages.map(p =>
          p.id === editingPackage.id
            ? {
                ...p,
                level: values.level,
                levelName,
                services: values.services,
                monthlyFee: values.monthlyFee,
                scoreRange: [values.scoreMin, values.scoreMax]
              }
            : p
        ))
      } else {
        const newPackage: CarePackage = {
          id: `p${Date.now()}`,
          level: values.level,
          levelName,
          services: values.services,
          monthlyFee: values.monthlyFee,
          scoreRange: [values.scoreMin, values.scoreMax]
        }
        setPackages([...packages, newPackage])
      }
      setPackageModalOpen(false)
      message.success('配置已保存')
    })
  }

  const handleEditPointRule = (rule: PointRule) => {
    setEditingPointRule(rule)
    pointRuleForm.setFieldsValue({ points: rule.points })
    setPointRuleModalOpen(true)
  }

  const handleSavePointRule = () => {
    pointRuleForm.validateFields().then(values => {
      if (editingPointRule) {
        setPointRules(pointRules.map(r =>
          r.id === editingPointRule.id
            ? { ...r, points: values.points }
            : r
        ))
      }
      setPointRuleModalOpen(false)
      message.success('配置已保存')
    })
  }

  const handleSavePointsPerYuan = (value: number | null) => {
    if (value && value > 0) {
      setPointsPerYuan(value)
      message.success('配置已保存')
    }
  }

  const handleSaveContinuousCheckin = (checked: boolean) => {
    setContinuousCheckinEnabled(checked)
    message.success('配置已保存')
  }

  const handleSaveEmergencyTimeout = (value: number | null) => {
    if (value && value > 0) {
      setEmergencyTimeout(value)
      message.success('配置已保存')
    }
  }

  const handleSaveNotifyMethods = (value: string[]) => {
    setNotifyMethods(value)
    message.success('配置已保存')
  }

  const handleSaveSuspensionDays = (value: number | null) => {
    if (value && value > 0) {
      setSuspensionDays(value)
      message.success('配置已保存')
    }
  }

  const handleSaveReminderFrequencies = (value: number[]) => {
    setReminderFrequencies(value)
    message.success('配置已保存')
  }

  const handleSaveLateFeeRate = (value: number | null) => {
    if (value !== null && value >= 0) {
      setLateFeeRate(value)
      message.success('配置已保存')
    }
  }

  const packageColumns: ColumnsType<CarePackage> = [
    {
      title: '等级名称',
      dataIndex: 'levelName',
      key: 'levelName',
      render: (_, record) => (
        <Tag color={careLevelMap[record.level].color}>
          {careLevelMap[record.level].label}
        </Tag>
      )
    },
    {
      title: '包含服务',
      dataIndex: 'services',
      key: 'services',
      render: (services: string[]) => (
        <Space wrap>
          {services.map(s => (
            <Tag key={s} color="blue">{s}</Tag>
          ))}
        </Space>
      )
    },
    {
      title: '月费（元）',
      dataIndex: 'monthlyFee',
      key: 'monthlyFee',
      render: (fee: number) => <span className="font-semibold">¥{fee}</span>
    },
    {
      title: '健康评分范围',
      dataIndex: 'scoreRange',
      key: 'scoreRange',
      render: (range: [number, number]) => `${range[0]} - ${range[1]} 分`
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEditPackage(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDeletePackage(record.id)}
          >
            删除
          </Button>
        </Space>
      )
    }
  ]

  const pointRuleColumns: ColumnsType<PointRule> = [
    {
      title: '活动类型',
      dataIndex: 'activityName',
      key: 'activityName'
    },
    {
      title: '积分值',
      dataIndex: 'points',
      key: 'points',
      render: (points: number) => (
        <Tag color="gold" className="font-semibold">+{points} 积分</Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<EditOutlined />}
          onClick={() => handleEditPointRule(record)}
        >
          编辑
        </Button>
      )
    }
  ]

  return (
    <div className="p-6 space-y-4">
      <Card>
        <div className="flex items-center gap-3">
          <SettingOutlined className="text-2xl text-blue-500" />
          <div>
            <h2 className="text-xl font-semibold mb-0">系统设置</h2>
            <p className="text-gray-500 text-sm m-0">配置护理套餐、积分规则、紧急呼叫及费用催缴等系统参数</p>
          </div>
        </div>
      </Card>

      <Card>
        <Tabs defaultActiveKey="1" size="large">
          <TabPane
            tab={
              <span>
                <SettingOutlined />
                护理套餐配置
              </span>
            }
            key="1"
          >
            <div className="mb-4">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAddPackage}
              >
                新增套餐
              </Button>
            </div>

            <Table
              dataSource={packages.map(p => ({ ...p, key: p.id }))}
              columns={packageColumns}
              pagination={false}
              bordered
            />

            <Divider />

            <Descriptions
              title={
                <span className="flex items-center gap-2">
                  <InfoCircleOutlined className="text-blue-500" />
                  推荐逻辑说明
                </span>
              }
              column={1}
              size="small"
              bordered
            >
              <Descriptions.Item label="推荐规则">
                系统根据老人的健康评分自动推荐对应护理套餐：
                <ul className="mt-2 mb-0 pl-5 space-y-1">
                  <li>健康评分 80-100 分：推荐 <Tag color="green">独立</Tag> 套餐</li>
                  <li>健康评分 60-79 分：推荐 <Tag color="blue">半护理</Tag> 套餐</li>
                  <li>健康评分 40-59 分：推荐 <Tag color="orange">全护理</Tag> 套餐</li>
                  <li>健康评分 0-39 分：推荐 <Tag color="red">特护</Tag> 套餐</li>
                </ul>
              </Descriptions.Item>
            </Descriptions>
          </TabPane>

          <TabPane
            tab={
              <span>
                <GiftOutlined />
                积分规则配置
              </span>
            }
            key="2"
          >
            <h4 className="font-semibold mb-3">积分获取规则</h4>
            <Table
              dataSource={pointRules.map(r => ({ ...r, key: r.id }))}
              columns={pointRuleColumns}
              pagination={false}
              bordered
              className="mb-6"
            />

            <Row gutter={[24, 24]}>
              <Col xs={24} md={12}>
                <Card
                  size="small"
                  title="积分消耗规则"
                  extra={<Tag color="green">已启用</Tag>}
                >
                  <Form layout="vertical">
                    <Form.Item label="每多少积分可抵扣1元">
                      <InputNumber
                        min={1}
                        value={pointsPerYuan}
                        onChange={handleSavePointsPerYuan}
                        onBlur={() => message.success('配置已保存')}
                        style={{ width: '100%' }}
                        addonAfter="积分 = 1元"
                      />
                    </Form.Item>
                    <p className="text-gray-500 text-sm m-0">
                      例如：设置为100时，100积分可抵扣1元费用
                    </p>
                  </Form>
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card
                  size="small"
                  title="连续签到额外奖励"
                  extra={
                    <Switch
                      checked={continuousCheckinEnabled}
                      onChange={handleSaveContinuousCheckin}
                    />
                  }
                >
                  <Form layout="vertical">
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item label="连续签到天数">
                          <InputNumber
                            min={1}
                            disabled={!continuousCheckinEnabled}
                            value={continuousCheckinDays}
                            onChange={(v) => v && setContinuousCheckinDays(v)}
                            onBlur={() => message.success('配置已保存')}
                            style={{ width: '100%' }}
                            addonAfter="天"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label="额外奖励积分">
                          <InputNumber
                            min={1}
                            disabled={!continuousCheckinEnabled}
                            value={continuousCheckinBonus}
                            onChange={(v) => v && setContinuousCheckinBonus(v)}
                            onBlur={() => message.success('配置已保存')}
                            style={{ width: '100%' }}
                            addonAfter="积分"
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                    <p className="text-gray-500 text-sm m-0">
                      {continuousCheckinEnabled
                        ? `老人连续签到 ${continuousCheckinDays} 天可额外获得 ${continuousCheckinBonus} 积分奖励`
                        : '已关闭连续签到额外奖励功能'
                      }
                    </p>
                  </Form>
                </Card>
              </Col>
            </Row>
          </TabPane>

          <TabPane
            tab={
              <span>
                <PhoneOutlined />
                紧急呼叫参数配置
              </span>
            }
            key="3"
          >
            <Row gutter={[24, 24]}>
              <Col xs={24} md={12}>
                <Card size="small" title="超时升级时间">
                  <Form layout="vertical">
                    <Form.Item label="呼叫后多少秒未响应自动升级">
                      <InputNumber
                        min={10}
                        max={300}
                        value={emergencyTimeout}
                        onChange={handleSaveEmergencyTimeout}
                        onBlur={() => message.success('配置已保存')}
                        style={{ width: '100%' }}
                        addonAfter="秒"
                      />
                    </Form.Item>
                    <p className="text-gray-500 text-sm m-0">
                      默认值：30秒，超过此时长无人响应则自动升级通知
                    </p>
                  </Form>
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card size="small" title="通知方式">
                  <Form layout="vertical">
                    <Form.Item label="选择启用的通知方式（可多选）">
                      <Select
                        mode="multiple"
                        value={notifyMethods}
                        onChange={handleSaveNotifyMethods}
                        style={{ width: '100%' }}
                        placeholder="请选择通知方式"
                        options={notifyMethodOptions}
                      />
                    </Form.Item>
                    <div className="flex flex-wrap gap-2">
                      {notifyMethodOptions.map(opt => (
                        <Tag
                          key={opt.value}
                          color={notifyMethods.includes(opt.value) ? 'blue' : 'default'}
                        >
                          {opt.label}
                        </Tag>
                      ))}
                    </div>
                  </Form>
                </Card>
              </Col>
            </Row>

            <Divider />

            <Card size="small" title="升级通知层级">
              <Descriptions column={1} bordered size="small">
                <Descriptions.Item label="第一级">
                  <Tag color="blue">片区主管</Tag>
                  <span className="text-gray-500 ml-2">紧急呼叫发生时首先通知</span>
                </Descriptions.Item>
                <Descriptions.Item label="第二级">
                  <Tag color="orange">中心主任</Tag>
                  <span className="text-gray-500 ml-2">超过 {emergencyTimeout} 秒未响应时升级通知</span>
                </Descriptions.Item>
                <Descriptions.Item label="第三级">
                  <Tag color="red">紧急联系人</Tag>
                  <span className="text-gray-500 ml-2">继续超时则通知老人家属紧急联系人</span>
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </TabPane>

          <TabPane
            tab={
              <span>
                <MoneyCollectOutlined />
                费用催缴配置
              </span>
            }
            key="4"
          >
            <Row gutter={[24, 24]}>
              <Col xs={24} md={12}>
                <Card size="small" title="欠费暂停服务天数">
                  <Form layout="vertical">
                    <Form.Item label="欠费多少天后暂停服务">
                      <InputNumber
                        min={1}
                        max={365}
                        value={suspensionDays}
                        onChange={handleSaveSuspensionDays}
                        onBlur={() => message.success('配置已保存')}
                        style={{ width: '100%' }}
                        addonAfter="天"
                      />
                    </Form.Item>
                    <p className="text-gray-500 text-sm m-0">
                      默认值：30天，欠费超过此天数将暂停提供上门服务
                    </p>
                  </Form>
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card size="small" title="滞纳金比例">
                  <Form layout="vertical">
                    <Form.Item label="每日滞纳金比例">
                      <InputNumber
                        min={0}
                        max={1}
                        step={0.01}
                        value={lateFeeRate}
                        onChange={handleSaveLateFeeRate}
                        onBlur={() => message.success('配置已保存')}
                        style={{ width: '100%' }}
                        addonAfter="%"
                      />
                    </Form.Item>
                    <p className="text-gray-500 text-sm m-0">
                      默认值：0.05%，即每日按欠费金额的 {lateFeeRate}% 计收滞纳金
                    </p>
                  </Form>
                </Card>
              </Col>
            </Row>

            <Card size="small" title="催缴通知频率" className="mt-6">
              <Form layout="vertical">
                <Form.Item label="选择发送催缴通知的时间节点（欠费天数，可多选）">
                  <Select
                    mode="multiple"
                    value={reminderFrequencies}
                    onChange={handleSaveReminderFrequencies}
                    style={{ width: '100%' }}
                    placeholder="请选择催缴时间节点"
                  >
                    {[0, 3, 5, 7, 10, 15, 20, 25, 30, 45, 60].map(d => (
                      <Option key={d} value={d}>
                        {d === 0 ? '首次欠费（当天）' : `欠费第 ${d} 天`}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
                <div className="flex flex-wrap gap-2">
                  {reminderFrequencies
                    .sort((a, b) => a - b)
                    .map(d => (
                      <Tag key={d} color="orange">
                        {d === 0 ? '首次欠费（当天）' : `欠费第 ${d} 天`}
                      </Tag>
                    ))}
                </div>
              </Form>
            </Card>
          </TabPane>
        </Tabs>
      </Card>

      <Modal
        title={editingPackage ? '编辑护理套餐' : '新增护理套餐'}
        open={packageModalOpen}
        onOk={handleSavePackage}
        onCancel={() => setPackageModalOpen(false)}
        okText="保存"
        cancelText="取消"
        width={600}
      >
        <Form
          form={packageForm}
          layout="vertical"
          initialValues={{
            services: []
          }}
        >
          <Form.Item
            label="护理等级"
            name="level"
            rules={[{ required: true, message: '请选择护理等级' }]}
          >
            <Select placeholder="请选择护理等级">
              <Option value="independent">独立</Option>
              <Option value="semi_care">半护理</Option>
              <Option value="full_care">全护理</Option>
              <Option value="special_care">特护</Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="包含服务项目"
            name="services"
            rules={[{ required: true, message: '请选择服务项目' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择包含的服务项目"
              style={{ width: '100%' }}
            >
              {serviceOptions.map(s => (
                <Option key={s} value={s}>{s}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            label="月费（元）"
            name="monthlyFee"
            rules={[{ required: true, message: '请输入月费' }]}
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder="请输入月费金额"
              prefix="¥"
            />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="健康评分下限"
                name="scoreMin"
                rules={[{ required: true, message: '请输入评分下限' }]}
              >
                <InputNumber
                  min={0}
                  max={100}
                  style={{ width: '100%' }}
                  placeholder="0-100"
                  addonAfter="分"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="健康评分上限"
                name="scoreMax"
                rules={[{ required: true, message: '请输入评分上限' }]}
              >
                <InputNumber
                  min={0}
                  max={100}
                  style={{ width: '100%' }}
                  placeholder="0-100"
                  addonAfter="分"
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="编辑积分规则"
        open={pointRuleModalOpen}
        onOk={handleSavePointRule}
        onCancel={() => setPointRuleModalOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form form={pointRuleForm} layout="vertical">
          <Form.Item label="活动类型">
            <Input value={editingPointRule?.activityName} disabled />
          </Form.Item>
          <Form.Item
            label="积分奖励值"
            name="points"
            rules={[
              { required: true, message: '请输入积分值' },
              { type: 'number', min: 1, message: '积分值必须大于0' }
            ]}
          >
            <InputNumber
              min={1}
              style={{ width: '100%' }}
              placeholder="请输入积分奖励值"
              addonAfter="积分"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
