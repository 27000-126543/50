import { useState } from 'react'
import {
  Card,
  Form,
  Select,
  DatePicker,
  Input,
  Button,
  Row,
  Col,
  InputNumber,
  Checkbox,
  message,
  Space
} from 'antd'
import { ArrowLeftOutlined, CalendarOutlined, EnvironmentOutlined, UserOutlined, GiftOutlined } from '@ant-design/icons'
import { useStore } from '../../store'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import { api } from '../../api'

const typeOptions = [
  { value: 'lecture', label: '讲座' },
  { value: 'craft', label: '手工' },
  { value: 'fitness', label: '健身' },
  { value: 'entertainment', label: '娱乐' },
  { value: 'other', label: '其他' }
]

const interestTagOptions = [
  { value: '养生', label: '养生' },
  { value: '健康', label: '健康' },
  { value: '讲座', label: '讲座' },
  { value: '手工', label: '手工' },
  { value: '编织', label: '编织' },
  { value: '兴趣', label: '兴趣' },
  { value: '太极', label: '太极' },
  { value: '健身', label: '健身' },
  { value: '运动', label: '运动' },
  { value: '电影', label: '电影' },
  { value: '娱乐', label: '娱乐' },
  { value: '怀旧', label: '怀旧' },
  { value: '书法', label: '书法' },
  { value: '园艺', label: '园艺' },
  { value: '象棋', label: '象棋' },
  { value: '听戏', label: '听戏' },
  { value: '广场舞', label: '广场舞' },
  { value: '合唱', label: '合唱' },
  { value: '看报纸', label: '看报纸' }
]

const { RangePicker } = DatePicker
const { TextArea } = Input

export default function ActivityCreate() {
  const navigate = useNavigate()
  const currentUser = useStore(state => state.currentUser)

  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      setSubmitting(true)

      const [startTime, endTime] = values.timeRange

      await api.activities.create({
        title: values.title,
        type: values.type,
        description: values.description,
        location: values.location,
        start_time: dayjs(startTime).format('YYYY-MM-DD HH:mm:ss'),
        end_time: dayjs(endTime).format('YYYY-MM-DD HH:mm:ss'),
        max_participants: values.maxParticipants,
        organizer_id: currentUser?.id || '',
        points_reward: values.pointsReward || 0,
        tags: values.tags || []
      })

      message.success('活动创建成功')
      setTimeout(() => {
        navigate('/activities')
      }, 1000)
    } catch (e: any) {
      message.error(e.message || '活动创建失败')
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
              onClick={() => navigate('/activities')}
            >
              返回活动列表
            </Button>
          </Col>
          <Col>
            <h2 className="text-xl font-semibold mb-0">创建活动</h2>
          </Col>
        </Row>
      </Card>

      <Row justify="center">
        <Col xs={24} lg={16} xl={12}>
          <Card>
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{
                maxParticipants: 30,
                pointsReward: 10
              }}
            >
              <Form.Item
                name="title"
                label="活动标题"
                rules={[{ required: true, message: '请输入活动标题' }]}
              >
                <Input
                  placeholder="请输入活动标题"
                  maxLength={50}
                  showCount
                  size="large"
                  prefix={<UserOutlined />}
                />
              </Form.Item>

              <Form.Item
                name="type"
                label="活动类型"
                rules={[{ required: true, message: '请选择活动类型' }]}
              >
                <Select
                  placeholder="请选择活动类型"
                  size="large"
                  options={typeOptions}
                />
              </Form.Item>

              <Form.Item
                name="description"
                label="活动描述"
                rules={[{ required: true, message: '请输入活动描述' }]}
              >
                <TextArea
                  rows={4}
                  placeholder="请输入活动详细描述"
                  maxLength={500}
                  showCount
                />
              </Form.Item>

              <Form.Item
                name="location"
                label="活动地点"
                rules={[{ required: true, message: '请输入活动地点' }]}
              >
                <Input
                  placeholder="请输入活动地点"
                  size="large"
                  prefix={<EnvironmentOutlined />}
                />
              </Form.Item>

              <Form.Item
                name="timeRange"
                label="活动时间"
                rules={[{ required: true, message: '请选择活动时间' }]}
              >
                <RangePicker
                  showTime={{ format: 'HH:mm' }}
                  format="YYYY-MM-DD HH:mm"
                  style={{ width: '100%' }}
                  size="large"
                  placeholder={['开始时间', '结束时间']}
                  suffixIcon={<CalendarOutlined />}
                  disabledDate={(current) => current && current < dayjs().startOf('day')}
                />
              </Form.Item>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="maxParticipants"
                    label="最大人数"
                    rules={[{ required: true, message: '请输入最大人数' }]}
                  >
                    <InputNumber
                      min={1}
                      max={500}
                      style={{ width: '100%' }}
                      size="large"
                      placeholder="请输入最大参与人数"
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="pointsReward"
                    label="积分奖励"
                    tooltip="参与活动并签到后老人可获得的积分"
                  >
                    <InputNumber
                      min={0}
                      max={1000}
                      style={{ width: '100%' }}
                      size="large"
                      placeholder="请输入积分奖励"
                      prefix={<GiftOutlined />}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="tags"
                label="兴趣标签"
                tooltip="用于匹配老人兴趣，进行活动推荐"
              >
                <Checkbox.Group style={{ width: '100%' }}>
                  <Space wrap>
                    {interestTagOptions.map(opt => (
                      <Checkbox key={opt.value} value={opt.value}>
                        {opt.label}
                      </Checkbox>
                    ))}
                  </Space>
                </Checkbox.Group>
              </Form.Item>

              <Form.Item>
                <Space size="large">
                  <Button
                    type="primary"
                    size="large"
                    htmlType="submit"
                    loading={submitting}
                  >
                    创建活动
                  </Button>
                  <Button
                    size="large"
                    onClick={() => navigate('/activities')}
                  >
                    取消
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
