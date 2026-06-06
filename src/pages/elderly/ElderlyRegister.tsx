import { useState, useEffect, useMemo } from 'react'
import {
  Steps,
  Form,
  Input,
  Select,
  Button,
  Card,
  Radio,
  InputNumber,
  Checkbox,
  Progress,
  Tag,
  Space,
  Row,
  Col,
  message,
  Divider,
  Alert,
  Spin
} from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../api'
import type { Elderly } from '../../types'

const { Step } = Steps
const { TextArea } = Input

const commonDiseases = [
  '高血压', '糖尿病', '冠心病', '高血脂', '关节炎',
  '骨质疏松', '阿尔茨海默症', '中风后遗症', '慢性支气管炎', '白内障'
]

const activityAbilityOptions = [
  { value: 'good', label: '良好（可独立完成日常活动）' },
  { value: 'medium', label: '一般（部分活动需协助）' },
  { value: 'poor', label: '较差（大部分活动需协助）' }
]

const careLevelMap: Record<string, { label: string; color: string }> = {
  independent: { label: '独立', color: 'green' },
  semi_care: { label: '半护理', color: 'blue' },
  full_care: { label: '全护理', color: 'orange' },
  special_care: { label: '特护', color: 'red' }
}

const getRecommendedPackages = (careLevel: string): string[] => {
  switch (careLevel) {
    case 'independent':
      return ['助餐', '社区活动']
    case 'semi_care':
      return ['助餐', '助医', '保洁']
    case 'full_care':
      return ['助餐', '助浴', '助医', '保洁', '定期巡访']
    case 'special_care':
      return ['助餐', '助浴', '助医', '24小时监护', '康复训练']
    default:
      return []
  }
}

export default function ElderlyRegister() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editId = searchParams.get('id')

  const [currentStep, setCurrentStep] = useState(0)
  const [form] = Form.useForm()
  const [editingElderly, setEditingElderly] = useState<Elderly | undefined>()
  const [loading, setLoading] = useState(false)
  const [evaluating, setEvaluating] = useState(false)

  const [healthAssessment, setHealthAssessment] = useState({
    score: 100,
    careLevel: 'independent' as Elderly['careLevel'],
    recommendedPackages: getRecommendedPackages('independent')
  })

  useEffect(() => {
    if (editId) {
      loadElderlyDetail(editId)
    }
  }, [editId])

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

  const loadElderlyDetail = async (id: string) => {
    setLoading(true)
    try {
      const rawData: any = await api.elderly.get(id)
      const data = normalizeElderly(rawData)
      setEditingElderly(data)
      form.setFieldsValue({
        ...data,
        emergencyContactName: data.emergencyContact?.name,
        emergencyContactPhone: data.emergencyContact?.phone,
        emergencyContactRelation: data.emergencyContact?.relation
      })
      if (data.healthScore !== undefined && data.careLevel) {
        setHealthAssessment({
          score: data.healthScore,
          careLevel: data.careLevel,
          recommendedPackages: getRecommendedPackages(data.careLevel)
        })
      }
    } catch (error) {
      console.error('加载老人详情失败:', error)
      message.error('加载老人信息失败')
    } finally {
      setLoading(false)
    }
  }

  const age = Form.useWatch('age', form)
  const medicalHistory = Form.useWatch('medicalHistory', form) || []
  const activityAbility = Form.useWatch('activityAbility', form)

  const evaluateHealth = async () => {
    const values = form.getFieldsValue()
    const evaluateData = {
      age: values.age,
      medicalHistory: values.medicalHistory || [],
      activityAbility: values.activityAbility
    }

    if (!evaluateData.age) {
      return
    }

    setEvaluating(true)
    try {
      const result: any = await api.elderly.evaluate(evaluateData)
      const score = result?.score ?? result?.healthScore ?? result?.health_score ?? 100
      const careLevel = result?.careLevel ?? result?.care_level ?? 'independent'
      setHealthAssessment({
        score,
        careLevel,
        recommendedPackages: getRecommendedPackages(careLevel)
      })
    } catch (error) {
      console.error('健康评估失败:', error)
      let fallbackScore = 100
      if (evaluateData.age && evaluateData.age > 80) fallbackScore -= 10
      fallbackScore -= ((evaluateData.medicalHistory || []).length * 8)
      if (evaluateData.activityAbility === 'poor') fallbackScore -= 15
      fallbackScore = Math.max(0, Math.min(100, fallbackScore))

      let fallbackCareLevel: Elderly['careLevel']
      if (fallbackScore >= 80) fallbackCareLevel = 'independent'
      else if (fallbackScore >= 60) fallbackCareLevel = 'semi_care'
      else if (fallbackScore >= 40) fallbackCareLevel = 'full_care'
      else fallbackCareLevel = 'special_care'

      setHealthAssessment({
        score: fallbackScore,
        careLevel: fallbackCareLevel,
        recommendedPackages: getRecommendedPackages(fallbackCareLevel)
      })
    } finally {
      setEvaluating(false)
    }
  }

  useEffect(() => {
    if (currentStep === 3 || age || medicalHistory.length > 0 || activityAbility) {
      evaluateHealth()
    }
  }, [age, medicalHistory, activityAbility, currentStep])

  const handleNext = async () => {
    try {
      if (currentStep === 0) {
        await form.validateFields(['name', 'gender', 'age', 'idCard', 'phone', 'building', 'room', 'address'])
      } else if (currentStep === 1) {
        await form.validateFields(['medicalHistory', 'allergies'])
      } else if (currentStep === 2) {
        await form.validateFields(['emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation'])
      }
      setCurrentStep(currentStep + 1)
    } catch {
      message.warning('请填写当前步骤的必填项')
    }
  }

  const handlePrev = () => {
    setCurrentStep(currentStep - 1)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      const elderlyData = {
        name: values.name,
        gender: values.gender,
        age: values.age,
        idCard: values.idCard,
        phone: values.phone,
        address: values.address,
        building: values.building,
        room: values.room,
        medicalHistory: values.medicalHistory || [],
        allergies: values.allergies || [],
        emergencyContact: {
          name: values.emergencyContactName,
          phone: values.emergencyContactPhone,
          relation: values.emergencyContactRelation
        },
        healthScore: healthAssessment.score,
        careLevel: healthAssessment.careLevel,
        servicePackages: values.servicePackages || healthAssessment.recommendedPackages,
        interests: values.interests || [],
        points: editingElderly?.points || 0
      }

      setLoading(true)
      if (editingElderly) {
        await api.elderly.update(editingElderly.id, elderlyData)
        message.success('老人信息更新成功')
      } else {
        await api.elderly.create(elderlyData)
        message.success('老人登记成功')
      }
      navigate('/elderly')
    } catch (error: any) {
      console.error('提交失败:', error)
      message.error(error?.message || '请检查表单填写是否完整')
    } finally {
      setLoading(false)
    }
  }

  const renderStep0 = () => (
    <Form layout="vertical">
      <Row gutter={24}>
        <Col span={8}>
          <Form.Item label="姓名" name="name" rules={[{ required: true, message: '请输入姓名' }]}>
            <Input placeholder="请输入姓名" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item label="性别" name="gender" rules={[{ required: true, message: '请选择性别' }]}>
            <Radio.Group>
              <Radio value="male">男</Radio>
              <Radio value="female">女</Radio>
            </Radio.Group>
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item label="年龄" name="age" rules={[{ required: true, message: '请输入年龄' }]}>
            <InputNumber min={50} max={120} style={{ width: '100%' }} placeholder="请输入年龄" />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={24}>
        <Col span={12}>
          <Form.Item label="身份证号" name="idCard" rules={[{ required: true, message: '请输入身份证号' }]}>
            <Input placeholder="请输入身份证号" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item label="联系电话" name="phone" rules={[{ required: true, message: '请输入联系电话' }]}>
            <Input placeholder="请输入联系电话" />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={24}>
        <Col span={8}>
          <Form.Item label="楼栋" name="building" rules={[{ required: true, message: '请输入楼栋' }]}>
            <Input placeholder="例如：1号楼" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item label="房间号" name="room" rules={[{ required: true, message: '请输入房间号' }]}>
            <Input placeholder="例如：302" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item label="兴趣爱好" name="interests">
            <Select mode="tags" placeholder="选择或输入兴趣爱好">
              {['书法', '太极', '园艺', '象棋', '听戏', '广场舞', '手工', '合唱', '看报纸', '钓鱼'].map(item => (
                <Select.Option key={item} value={item}>{item}</Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
      </Row>
      <Form.Item label="详细地址" name="address" rules={[{ required: true, message: '请输入详细地址' }]}>
        <TextArea rows={2} placeholder="请输入详细地址" />
      </Form.Item>
    </Form>
  )

  const renderStep1 = () => (
    <Form layout="vertical">
      <Form.Item label="既往病史（可多选）" name="medicalHistory">
        <Checkbox.Group>
          <Space wrap size={[16, 12]}>
            {commonDiseases.map(disease => (
              <Checkbox key={disease} value={disease}>{disease}</Checkbox>
            ))}
          </Space>
        </Checkbox.Group>
      </Form.Item>
      <Divider />
      <Form.Item label="过敏史" name="allergies">
        <Select mode="tags" placeholder="输入过敏物并回车添加">
          {['青霉素', '头孢', '海鲜', '花粉', '磺胺类', '花生'].map(item => (
            <Select.Option key={item} value={item}>{item}</Select.Option>
          ))}
        </Select>
      </Form.Item>
    </Form>
  )

  const renderStep2 = () => (
    <Form layout="vertical">
      <Row gutter={24}>
        <Col span={8}>
          <Form.Item label="紧急联系人姓名" name="emergencyContactName" rules={[{ required: true, message: '请输入紧急联系人姓名' }]}>
            <Input placeholder="请输入姓名" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item label="联系电话" name="emergencyContactPhone" rules={[{ required: true, message: '请输入联系电话' }]}>
            <Input placeholder="请输入联系电话" />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item label="与老人关系" name="emergencyContactRelation" rules={[{ required: true, message: '请选择与老人关系' }]}>
            <Select placeholder="请选择">
              <Select.Option value="儿子">儿子</Select.Option>
              <Select.Option value="女儿">女儿</Select.Option>
              <Select.Option value="配偶">配偶</Select.Option>
              <Select.Option value="孙子">孙子</Select.Option>
              <Select.Option value="孙女">孙女</Select.Option>
              <Select.Option value="其他亲属">其他亲属</Select.Option>
            </Select>
          </Form.Item>
        </Col>
      </Row>
    </Form>
  )

  const renderStep3 = () => (
    <div className="space-y-6">
      <Form layout="vertical">
        <Form.Item label="日常活动能力" name="activityAbility" initialValue="good">
          <Radio.Group>
            <Space direction="vertical">
              {activityAbilityOptions.map(opt => (
                <Radio key={opt.value} value={opt.value}>{opt.label}</Radio>
              ))}
            </Space>
          </Radio.Group>
        </Form.Item>
      </Form>

      <Divider />

      <Alert
        message="健康评估结果"
        type="info"
        showIcon
      />

      <Spin spinning={evaluating}>
        <Row gutter={24}>
          <Col span={12}>
            <Card title="健康评分">
              <Progress
                type="dashboard"
                percent={healthAssessment.score}
                status={healthAssessment.score < 60 ? 'exception' : healthAssessment.score < 80 ? 'normal' : 'success'}
              />
              <div className="mt-4 text-gray-600 text-sm space-y-1">
                <div>基础分：100分</div>
                {age && age > 80 && <div>年龄＞80岁：-10分</div>}
                {medicalHistory.length > 0 && <div>病史{medicalHistory.length}项：-{medicalHistory.length * 8}分</div>}
                {activityAbility === 'poor' && <div>活动能力较差：-15分</div>}
              </div>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="推荐护理等级">
              <div className="text-center py-6">
                <Tag color={careLevelMap[healthAssessment.careLevel].color} style={{ fontSize: 20, padding: '8px 24px' }}>
                  {careLevelMap[healthAssessment.careLevel].label}
                </Tag>
              </div>
              <div className="text-gray-600 text-sm space-y-1">
                <div>评分规则：</div>
                <div>· ≥80分：独立</div>
                <div>· 60-79分：半护理</div>
                <div>· 40-59分：全护理</div>
                <div>· ＜40分：特护</div>
              </div>
            </Card>
          </Col>
        </Row>

        <Card title="推荐服务套餐">
          <Form.Item name="servicePackages" initialValue={healthAssessment.recommendedPackages}>
            <Checkbox.Group>
              <Space wrap size={[16, 12]}>
                {['助餐', '助浴', '助医', '保洁', '24小时监护', '定期巡访', '康复训练', '社区活动', '心理疏导'].map(pkg => (
                  <Checkbox key={pkg} value={pkg}>{pkg}</Checkbox>
                ))}
              </Space>
            </Checkbox.Group>
          </Form.Item>
          <div className="text-gray-500 text-sm mt-2">系统已根据护理等级自动勾选推荐套餐，您可根据实际情况调整</div>
        </Card>
      </Spin>
    </div>
  )

  const steps = [
    { title: '基本信息', content: renderStep0() },
    { title: '病史信息', content: renderStep1() },
    { title: '紧急联系人', content: renderStep2() },
    { title: '健康评估', content: renderStep3() }
  ]

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/elderly')}
            >
              返回
            </Button>
            <h2 className="text-xl font-semibold m-0">
              {editingElderly ? '编辑老人信息' : '老人登记'}
            </h2>
          </div>
        </div>

        <Steps current={currentStep} className="mb-8">
          {steps.map(step => (
            <Step key={step.title} title={step.title} />
          ))}
        </Steps>

        <Spin spinning={loading && !editingElderly}>
          <Form form={form} layout="vertical" className="max-w-5xl mx-auto">
            <div className="min-h-[400px]">
              {steps[currentStep].content}
            </div>

            <div className="flex justify-between mt-8 pt-4 border-t">
              <Button
                disabled={currentStep === 0}
                onClick={handlePrev}
              >
                上一步
              </Button>
              <Space>
                <Button onClick={() => navigate('/elderly')}>取消</Button>
                {currentStep < steps.length - 1 ? (
                  <Button type="primary" onClick={handleNext}>
                    下一步
                  </Button>
                ) : (
                  <Button type="primary" onClick={handleSubmit} loading={loading}>
                    {editingElderly ? '保存修改' : '提交登记'}
                  </Button>
                )}
              </Space>
            </div>
          </Form>
        </Spin>
      </Card>
    </div>
  )
}
