import { useState, useEffect, useMemo } from 'react'
import {
  Card,
  Tag,
  Button,
  Row,
  Col,
  Descriptions,
  Progress,
  Space,
  Statistic,
  Divider,
  Empty,
  Rate,
  Spin,
  message
} from 'antd'
import {
  ArrowLeftOutlined,
  EditOutlined,
  PhoneOutlined,
  UserOutlined,
  HeartOutlined,
  GiftOutlined
} from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import ReactECharts from 'echarts-for-react'
import { api } from '../../api'
import type { Elderly, HealthData } from '../../types'

const careLevelMap: Record<string, { label: string; color: string }> = {
  independent: { label: '独立', color: 'green' },
  semi_care: { label: '半护理', color: 'blue' },
  full_care: { label: '全护理', color: 'orange' },
  special_care: { label: '特护', color: 'red' }
}

const genderMap: Record<string, string> = {
  male: '男',
  female: '女'
}

export default function ElderlyDetail() {
  const navigate = useNavigate()
  const { id } = useParams()

  const [elderly, setElderly] = useState<Elderly | null>(null)
  const [healthData, setHealthData] = useState<HealthData[]>([])
  const [latestHealth, setLatestHealth] = useState<HealthData | null>(null)
  const [loading, setLoading] = useState(false)
  const [healthLoading, setHealthLoading] = useState(false)

  useEffect(() => {
    if (id) {
      loadElderlyDetail(id)
      loadHealthData(id)
      loadLatestHealth(id)
    }
  }, [id])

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

  const normalizeHealthData = (data: any): HealthData => ({
    ...data,
    elderlyId: data.elderlyId ?? data.elderly_id,
    elderlyName: data.elderlyName ?? data.elderly_name,
    heartRate: data.heartRate ?? data.heart_rate,
    bloodPressureSystolic: data.bloodPressureSystolic ?? data.blood_pressure_systolic ?? data.systolic,
    bloodPressureDiastolic: data.bloodPressureDiastolic ?? data.blood_pressure_diastolic ?? data.diastolic,
    bloodOxygen: data.bloodOxygen ?? data.blood_oxygen,
    isAbnormal: data.isAbnormal ?? data.is_abnormal,
    timestamp: data.timestamp ?? data.created_at
  })

  const loadElderlyDetail = async (elderlyId: string) => {
    setLoading(true)
    try {
      const data: any = await api.elderly.get(elderlyId)
      setElderly(normalizeElderly(data))
    } catch (error) {
      console.error('加载老人详情失败:', error)
      message.error('加载老人信息失败')
    } finally {
      setLoading(false)
    }
  }

  const loadHealthData = async (elderlyId: string) => {
    setHealthLoading(true)
    try {
      const data: any = await api.health.data({ elderly_id: elderlyId })
      const list = Array.isArray(data) ? data : (data?.data || [])
      const sorted = list
        .map(normalizeHealthData)
        .sort((a: HealthData, b: HealthData) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
        .slice(-20)
      setHealthData(sorted)
    } catch (error) {
      console.error('加载健康数据失败:', error)
    } finally {
      setHealthLoading(false)
    }
  }

  const loadLatestHealth = async (elderlyId: string) => {
    try {
      const data: any = await api.health.latest(elderlyId)
      setLatestHealth(data ? normalizeHealthData(data) : null)
    } catch (error) {
      console.error('加载最新健康数据失败:', error)
    }
  }

  const healthTrendOption = useMemo(() => {
    const times = healthData.map(h => {
      const ts = h.timestamp
      if (ts.includes(' ')) {
        return ts.split(' ')[1]
      }
      return ts
    })
    return {
      tooltip: {
        trigger: 'axis'
      },
      legend: {
        data: ['心率', '收缩压', '血氧'],
        bottom: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '15%',
        top: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: times,
        axisLabel: {
          fontSize: 10
        }
      },
      yAxis: [
        {
          type: 'value',
          name: '心率/血氧',
          position: 'left'
        },
        {
          type: 'value',
          name: '血压',
          position: 'right'
        }
      ],
      series: [
        {
          name: '心率',
          type: 'line',
          smooth: true,
          data: healthData.map(h => h.heartRate),
          itemStyle: { color: '#ef4444' },
          yAxisIndex: 0
        },
        {
          name: '收缩压',
          type: 'line',
          smooth: true,
          data: healthData.map(h => h.bloodPressureSystolic),
          itemStyle: { color: '#f59e0b' },
          yAxisIndex: 1
        },
        {
          name: '血氧',
          type: 'line',
          smooth: true,
          data: healthData.map(h => h.bloodOxygen),
          itemStyle: { color: '#3b82f6' },
          yAxisIndex: 0
        }
      ]
    }
  }, [healthData])

  if (loading && !elderly) {
    return (
      <div className="space-y-4">
        <Card>
          <Spin className="py-16" />
        </Card>
      </div>
    )
  }

  if (!elderly) {
    return (
      <div className="space-y-4">
        <Card>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/elderly')}>
            返回列表
          </Button>
          <Empty description="未找到该老人信息" className="py-16" />
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center justify-between">
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/elderly')}>
              返回列表
            </Button>
            <h2 className="text-xl font-semibold m-0">{elderly.name} 的详情</h2>
            <Tag color={careLevelMap[elderly.careLevel]?.color || 'default'} style={{ fontSize: 14 }}>
              {careLevelMap[elderly.careLevel]?.label || elderly.careLevel}
            </Tag>
          </Space>
          <Button
            type="primary"
            icon={<EditOutlined />}
            onClick={() => navigate(`/elderly/register?id=${elderly.id}`)}
          >
            编辑信息
          </Button>
        </div>
      </Card>

      <Row gutter={16}>
        <Col span={16}>
          <Card title="基本信息" className="mb-4">
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="姓名">{elderly.name}</Descriptions.Item>
              <Descriptions.Item label="性别">{genderMap[elderly.gender]}</Descriptions.Item>
              <Descriptions.Item label="年龄">{elderly.age} 岁</Descriptions.Item>
              <Descriptions.Item label="身份证号">{elderly.idCard}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{elderly.phone}</Descriptions.Item>
              <Descriptions.Item label="楼栋/房间">{elderly.building} {elderly.room}</Descriptions.Item>
              <Descriptions.Item label="详细地址" span={2}>{elderly.address}</Descriptions.Item>
              <Descriptions.Item label="兴趣爱好" span={2}>
                {elderly.interests && elderly.interests.length > 0 ? (
                  <Space wrap>
                    {elderly.interests.map((i: string) => (
                      <Tag key={i} color="purple">{i}</Tag>
                    ))}
                  </Space>
                ) : (
                  <span className="text-gray-400">暂无</span>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="登记时间" span={2}>{elderly.createTime}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="病史信息" className="mb-4">
            <div className="mb-4">
              <div className="text-gray-600 mb-2 font-medium">既往病史：</div>
              {elderly.medicalHistory && elderly.medicalHistory.length > 0 ? (
                <Space wrap>
                  {elderly.medicalHistory.map((m: string) => (
                    <Tag key={m} color="red">{m}</Tag>
                  ))}
                </Space>
              ) : (
                <span className="text-gray-400">无</span>
              )}
            </div>
            <div>
              <div className="text-gray-600 mb-2 font-medium">过敏史：</div>
              {elderly.allergies && elderly.allergies.length > 0 ? (
                <Space wrap>
                  {elderly.allergies.map((a: string) => (
                    <Tag key={a} color="orange">{a}</Tag>
                  ))}
                </Space>
              ) : (
                <span className="text-gray-400">无</span>
              )}
            </div>
          </Card>

          <Card title="健康趋势">
            <Spin spinning={healthLoading}>
              {healthData.length > 0 ? (
                <ReactECharts option={healthTrendOption} style={{ height: 300 }} />
              ) : (
                <Empty description="暂无健康数据" className="py-8" />
              )}
            </Spin>
          </Card>
        </Col>

        <Col span={8}>
          <Card className="mb-4">
            <Row gutter={16}>
              <Col span={12}>
                <Statistic
                  title="健康评分"
                  value={elderly.healthScore}
                  suffix="/ 100"
                  valueStyle={{
                    color: elderly.healthScore < 60 ? '#cf1322' : elderly.healthScore < 80 ? '#faad14' : '#3f8600'
                  }}
                  prefix={<HeartOutlined />}
                />
              </Col>
              <Col span={12}>
                <Statistic
                  title="当前积分"
                  value={elderly.points}
                  valueStyle={{ color: '#1890ff' }}
                  prefix={<GiftOutlined />}
                />
              </Col>
            </Row>
            <Divider />
            <Progress
              percent={elderly.healthScore}
              status={elderly.healthScore < 60 ? 'exception' : elderly.healthScore < 80 ? 'normal' : 'success'}
            />
          </Card>

          {latestHealth && (
            <Card title="最新健康数据" className="mb-4">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="心率">
                  <span style={{ color: latestHealth.heartRate > 100 || latestHealth.heartRate < 60 ? '#cf1322' : 'inherit' }}>
                    {latestHealth.heartRate} 次/分
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="血压">
                  {latestHealth.bloodPressureSystolic}/{latestHealth.bloodPressureDiastolic} mmHg
                </Descriptions.Item>
                <Descriptions.Item label="血氧">
                  <span style={{ color: latestHealth.bloodOxygen < 95 ? '#cf1322' : 'inherit' }}>
                    {latestHealth.bloodOxygen}%
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="体温">{latestHealth.temperature} ℃</Descriptions.Item>
                <Descriptions.Item label="测量时间">{latestHealth.timestamp}</Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          <Card
            title={
              <Space>
                <PhoneOutlined />
                <span>紧急联系人</span>
              </Space>
            }
            className="mb-4"
          >
            <Descriptions column={1} size="small">
              <Descriptions.Item label="姓名">
                <Space>
                  <UserOutlined />
                  {elderly.emergencyContact?.name}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="关系">{elderly.emergencyContact?.relation}</Descriptions.Item>
              <Descriptions.Item label="联系电话">
                <a href={`tel:${elderly.emergencyContact?.phone}`} style={{ color: '#1890ff' }}>
                  {elderly.emergencyContact?.phone}
                </a>
              </Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="服务套餐" className="mb-4">
            {elderly.servicePackages && elderly.servicePackages.length > 0 ? (
              <div className="space-y-2">
                {elderly.servicePackages.map((pkg: string) => (
                  <div key={pkg} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded">
                    <span>{pkg}</span>
                    <Rate disabled defaultValue={5} count={1} />
                  </div>
                ))}
              </div>
            ) : (
              <Empty description="暂无服务套餐" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
