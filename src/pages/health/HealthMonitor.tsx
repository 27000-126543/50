import { useState, useEffect, useMemo } from 'react'
import { Select, Card, Statistic, Table, Tag, Space, Badge, Row, Col, Button, notification, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import ReactECharts from 'echarts-for-react'
import { HeartOutlined, ThunderboltOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useStore } from '../../store'
import type { HealthData, Elderly } from '../../types'
import { getSocket } from '../../api/socket'
import { api } from '../../api'

type MetricType = 'heartRate' | 'bloodPressure' | 'bloodOxygen'

interface AbnormalRecord extends HealthData {
  handleStatus: 'pending' | 'processing' | 'resolved'
  alertId?: string | number
}

const FAMILY_ELDERLY_IDS = ['e1', 'e2']

const metricOptions = [
  { value: 'heartRate', label: '心率' },
  { value: 'bloodPressure', label: '血压' },
  { value: 'bloodOxygen', label: '血氧' }
]

const isHeartRateNormal = (v: number) => v >= 60 && v <= 100
const isSystolicNormal = (v: number) => v >= 90 && v <= 140
const isDiastolicNormal = (v: number) => v >= 60 && v <= 90
const isBloodPressureNormal = (s: number, d: number) => isSystolicNormal(s) && isDiastolicNormal(d)
const isBloodOxygenNormal = (v: number) => v >= 95
const isTemperatureNormal = (v: number) => v >= 36 && v <= 37.3

const generateRandomHealthData = (elderly: Elderly): Omit<HealthData, 'id'> => {
  const heartRate = 55 + Math.floor(Math.random() * 55)
  const systolic = 85 + Math.floor(Math.random() * 70)
  const diastolic = 55 + Math.floor(Math.random() * 45)
  const bloodOxygen = 90 + Math.floor(Math.random() * 10)
  const temperature = Number((35.8 + Math.random() * 2).toFixed(1))

  const abnormalTypes: string[] = []
  if (!isHeartRateNormal(heartRate)) abnormalTypes.push(heartRate > 100 ? '心率过高' : '心率过低')
  if (!isSystolicNormal(systolic)) abnormalTypes.push(systolic > 140 ? '收缩压偏高' : '收缩压偏低')
  if (!isDiastolicNormal(diastolic)) abnormalTypes.push(diastolic > 90 ? '舒张压偏高' : '舒张压偏低')
  if (!isBloodOxygenNormal(bloodOxygen)) abnormalTypes.push('血氧偏低')
  if (!isTemperatureNormal(temperature)) abnormalTypes.push(temperature > 37.3 ? '体温偏高' : '体温偏低')

  return {
    elderlyId: elderly.id,
    elderlyName: elderly.name,
    heartRate,
    bloodPressureSystolic: systolic,
    bloodPressureDiastolic: diastolic,
    bloodOxygen,
    temperature,
    timestamp: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    isAbnormal: abnormalTypes.length > 0,
    abnormalType: abnormalTypes.length > 0 ? abnormalTypes.join('、') : undefined
  }
}

const normalizeHealthData = (data: any): HealthData => ({
  id: String(data.id || data.elderly_id || Date.now()),
  elderlyId: String(data.elderlyId || data.elderly_id),
  elderlyName: data.elderlyName || data.elderly_name || '',
  heartRate: Number(data.heartRate || data.heart_rate || 0),
  bloodPressureSystolic: Number(data.bloodPressureSystolic || data.blood_pressure_systolic || data.systolic || 0),
  bloodPressureDiastolic: Number(data.bloodPressureDiastolic || data.blood_pressure_diastolic || data.diastolic || 0),
  bloodOxygen: Number(data.bloodOxygen || data.blood_oxygen || 0),
  temperature: Number(data.temperature || 0),
  timestamp: data.timestamp || data.created_at || dayjs().format('YYYY-MM-DD HH:mm:ss'),
  isAbnormal: Boolean(data.isAbnormal || data.is_abnormal || false),
  abnormalType: data.abnormalType || data.abnormal_type
})

const normalizeAlert = (alert: any): AbnormalRecord => ({
  ...normalizeHealthData(alert),
  alertId: alert.id,
  handleStatus: (alert.status || alert.handleStatus || 'pending') as 'pending' | 'processing' | 'resolved'
})

export default function HealthMonitor() {
  const { elderlyList, healthData, currentUser, addHealthData } = useStore()
  const [selectedElderlyId, setSelectedElderlyId] = useState<string>('')
  const [selectedMetric, setSelectedMetric] = useState<MetricType>('heartRate')
  const [pendingAlerts, setPendingAlerts] = useState<any[]>([])
  const [notifyApi, apiContextHolder] = notification.useNotification()
  const [loading, setLoading] = useState(false)

  const visibleElderlyList = useMemo(() => {
    if (currentUser?.role === 'family') {
      return elderlyList.filter(e => FAMILY_ELDERLY_IDS.includes(e.id))
    }
    return elderlyList
  }, [elderlyList, currentUser])

  useEffect(() => {
    if (visibleElderlyList.length > 0 && !selectedElderlyId) {
      setSelectedElderlyId(visibleElderlyList[0].id)
    }
  }, [visibleElderlyList, selectedElderlyId])

  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true)
      try {
        const params = selectedElderlyId ? { elderly_id: selectedElderlyId } : undefined
        const [healthRes, alertsRes] = await Promise.all([
          api.health.data(params),
          api.health.alerts({ status: 'pending' })
        ])
        const healthList = Array.isArray(healthRes) ? healthRes : (healthRes?.data || [])
        const alertsList = Array.isArray(alertsRes) ? alertsRes : (alertsRes?.data || [])
        healthList.forEach((d: any) => addHealthData(normalizeHealthData(d)))
        setPendingAlerts(alertsList.map((a: any) => normalizeAlert(a)))
      } catch (error: any) {
        console.error('加载健康数据失败:', error)
      } finally {
        setLoading(false)
      }
    }
    loadInitialData()
  }, [selectedElderlyId, addHealthData])

  useEffect(() => {
    const socket = getSocket()

    const handleHealthData = (data: any) => {
      const normalized = normalizeHealthData(data)
      addHealthData(normalized)
    }

    const handleHealthAlert = (alert: any) => {
      const normalized = normalizeAlert(alert)
      setPendingAlerts(prev => [normalized, ...prev])
      notifyApi.error({
        message: '⚠️ 健康异常预警',
        description: (
          <div>
            <p><strong>老人：</strong>{normalized.elderlyName}</p>
            <p><strong>异常类型：</strong>{normalized.abnormalType || '未知'}</p>
            <p><strong>时间：</strong>{dayjs(normalized.timestamp).format('YYYY-MM-DD HH:mm:ss')}</p>
          </div>
        ),
        duration: 8,
        placement: 'topRight'
      })
    }

    socket.on('health:data', handleHealthData)
    socket.on('health:alert', handleHealthAlert)

    return () => {
      socket.off('health:data', handleHealthData)
      socket.off('health:alert', handleHealthAlert)
    }
  }, [notifyApi, addHealthData])

  useEffect(() => {
    const timer = setInterval(() => {
      if (selectedElderlyId) {
        const elderly = visibleElderlyList.find(e => e.id === selectedElderlyId)
        if (elderly) {
          const newData = generateRandomHealthData(elderly)
          addHealthData(newData)
        }
      }
    }, 5000)
    return () => clearInterval(timer)
  }, [selectedElderlyId, visibleElderlyList, addHealthData])

  const handleHandleAlert = async (alertId: string | number) => {
    try {
      await api.health.handleAlert(alertId)
      message.success('预警已标记为处理中')
      setPendingAlerts(prev => prev.filter((a: any) => String(a.id) !== String(alertId)))
    } catch (error: any) {
      message.error(error.message || '处理预警失败')
    }
  }

  const selectedElderly = useMemo(
    () => visibleElderlyList.find(e => e.id === selectedElderlyId),
    [visibleElderlyList, selectedElderlyId]
  )

  const elderlyHealthData = useMemo(() => {
    return healthData.filter(h => h.elderlyId === selectedElderlyId).sort((a, b) =>
      dayjs(b.timestamp).valueOf() - dayjs(a.timestamp).valueOf()
    )
  }, [healthData, selectedElderlyId])

  const latestData = elderlyHealthData[0]

  const abnormalRecords = useMemo<AbnormalRecord[]>(() => {
    const fromAlerts = pendingAlerts.map((a: any, idx: number) => ({
      ...normalizeAlert(a),
      handleStatus: 'pending' as const
    }))
    const fromHealth: AbnormalRecord[] = healthData
      .filter(h => h.isAbnormal)
      .sort((a, b) => dayjs(b.timestamp).valueOf() - dayjs(a.timestamp).valueOf())
      .slice(0, 10)
      .map((h, idx) => ({
        ...h,
        alertId: undefined,
        handleStatus: (idx < 2 ? 'processing' : 'resolved') as 'pending' | 'processing' | 'resolved'
      }))
    const merged = [...fromAlerts, ...fromHealth]
    const seen = new Set<string>()
    return merged.filter(item => {
      const key = item.alertId ? `alert-${item.alertId}` : `health-${item.id}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).slice(0, 10)
  }, [healthData, pendingAlerts])

  const trendData = useMemo(() => {
    const days: { date: string; heartRate?: number; systolic?: number; diastolic?: number; bloodOxygen?: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = dayjs().subtract(i, 'day')
      const dateStr = d.format('MM-DD')
      const dayData = elderlyHealthData.filter(h => dayjs(h.timestamp).isSame(d, 'day'))
      if (dayData.length > 0) {
        const avgHeartRate = Math.round(dayData.reduce((s, h) => s + h.heartRate, 0) / dayData.length)
        const avgSystolic = Math.round(dayData.reduce((s, h) => s + h.bloodPressureSystolic, 0) / dayData.length)
        const avgDiastolic = Math.round(dayData.reduce((s, h) => s + h.bloodPressureDiastolic, 0) / dayData.length)
        const avgBloodOxygen = Math.round(dayData.reduce((s, h) => s + h.bloodOxygen, 0) / dayData.length)
        days.push({ date: dateStr, heartRate: avgHeartRate, systolic: avgSystolic, diastolic: avgDiastolic, bloodOxygen: avgBloodOxygen })
      } else {
        days.push({ date: dateStr })
      }
    }
    return days
  }, [elderlyHealthData])

  const chartOption = useMemo(() => {
    let series: any[] = []
    if (selectedMetric === 'heartRate') {
      series = [{
        name: '心率',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        data: trendData.map(d => d.heartRate),
        lineStyle: { color: '#ff4d4f', width: 3 },
        itemStyle: { color: '#ff4d4f', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(255, 77, 79, 0.35)' },
              { offset: 1, color: 'rgba(255, 77, 79, 0.05)' }
            ]
          }
        },
        markLine: {
          silent: true,
          lineStyle: { color: '#ff4d4f', type: 'dashed' },
          data: [{ yAxis: 60, name: '下限' }, { yAxis: 100, name: '上限' }]
        }
      }]
    } else if (selectedMetric === 'bloodPressure') {
      series = [
        {
          name: '收缩压',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          data: trendData.map(d => d.systolic),
          lineStyle: { color: '#1890ff', width: 3 },
          itemStyle: { color: '#1890ff', borderColor: '#fff', borderWidth: 2 },
          markLine: {
            silent: true,
            lineStyle: { color: '#1890ff', type: 'dashed' },
            data: [{ yAxis: 90, name: '下' }, { yAxis: 140, name: '上' }]
          }
        },
        {
          name: '舒张压',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          data: trendData.map(d => d.diastolic),
          lineStyle: { color: '#52c41a', width: 3 },
          itemStyle: { color: '#52c41a', borderColor: '#fff', borderWidth: 2 },
          markLine: {
            silent: true,
            lineStyle: { color: '#52c41a', type: 'dashed' },
            data: [{ yAxis: 60, name: '下' }, { yAxis: 90, name: '上' }]
          }
        }
      ]
    } else {
      series = [{
        name: '血氧',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        data: trendData.map(d => d.bloodOxygen),
        lineStyle: { color: '#722ed1', width: 3 },
        itemStyle: { color: '#722ed1', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(114, 46, 209, 0.35)' },
              { offset: 1, color: 'rgba(114, 46, 209, 0.05)' }
            ]
          }
        },
        markLine: {
          silent: true,
          lineStyle: { color: '#722ed1', type: 'dashed' },
          data: [{ yAxis: 95, name: '正常下限' }]
        }
      }]
    }

    return {
      tooltip: { trigger: 'axis' },
      legend: {
        data: selectedMetric === 'bloodPressure' ? ['收缩压', '舒张压'] : [metricOptions.find(m => m.value === selectedMetric)?.label || ''],
        textStyle: { color: '#a0c4e8', fontSize: 12 },
        top: 0,
        right: '5%'
      },
      grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: trendData.map(d => d.date),
        axisLine: { lineStyle: { color: '#3a5a7a' } },
        axisLabel: { color: '#a0c4e8', fontSize: 12 }
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisLabel: { color: '#a0c4e8', fontSize: 12 },
        splitLine: { lineStyle: { color: 'rgba(58, 90, 122, 0.3)' } }
      },
      series
    }
  }, [selectedMetric, trendData])

  const abnormalColumns: ColumnsType<AbnormalRecord> = [
    {
      title: '老人姓名',
      dataIndex: 'elderlyName',
      key: 'elderlyName',
      render: (text: string) => <span className="text-red-400 font-medium">{text}</span>
    },
    {
      title: '异常类型',
      dataIndex: 'abnormalType',
      key: 'abnormalType',
      render: (text: string) => <Tag color="red" icon={<ExclamationCircleOutlined />}>{text}</Tag>
    },
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (t: string) => <span className="text-gray-300">{dayjs(t).format('MM-DD HH:mm')}</span>
    },
    {
      title: '处理状态',
      dataIndex: 'handleStatus',
      key: 'handleStatus',
      render: (status: AbnormalRecord['handleStatus']) => {
        const map = {
          pending: { color: 'red', text: '待处理', icon: <ExclamationCircleOutlined /> },
          processing: { color: 'orange', text: '处理中', icon: <ThunderboltOutlined /> },
          resolved: { color: 'green', text: '已处理', icon: <CheckCircleOutlined /> }
        }
        const s = map[status]
        return <Tag color={s.color} icon={s.icon}>{s.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: AbnormalRecord) => {
        if (record.handleStatus === 'pending' && record.alertId) {
          return (
            <Button
              type="link"
              size="small"
              danger
              onClick={() => handleHandleAlert(record.alertId!)}
            >
              处理预警
            </Button>
          )
        }
        return <span className="text-gray-500">-</span>
      }
    }
  ]

  return (
    <div
      className="p-6 rounded-lg"
      style={{
        background: 'linear-gradient(135deg, #0c1929 0%, #162d4a 50%, #0c1929 100%)',
        minHeight: 'calc(100vh - 180px)'
      }}
    >
      {apiContextHolder}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1
            className="text-2xl font-bold mb-1"
            style={{ color: '#fff', textShadow: '0 0 20px rgba(24, 144, 255, 0.6)' }}
          >
            健康监测中心
          </h1>
          <p style={{ color: '#a0c4e8' }}>实时监控老人健康数据 · 智能预警 · {dayjs().format('YYYY年MM月DD日 HH:mm:ss')}</p>
        </div>
        <div className="flex items-center gap-3">
          <span style={{ color: '#a0c4e8' }}>选择老人：</span>
          <Select
            value={selectedElderlyId}
            onChange={setSelectedElderlyId}
            style={{ width: 200 }}
            options={visibleElderlyList.map(e => ({ value: e.id, label: `${e.name}（${e.age}岁）` }))}
          />
          {currentUser?.role === 'family' && (
            <Tag color="blue">家属视角</Tag>
          )}
        </div>
      </div>

      <Badge.Ribbon text={latestData?.isAbnormal ? '存在异常' : '状态正常'} color={latestData?.isAbnormal ? 'red' : 'green'}>
        <Card
          className="mb-6"
          style={{
            background: 'rgba(12, 25, 41, 0.6)',
            border: '1px solid rgba(24, 144, 255, 0.2)'
          }}
          title={
            <span style={{ color: '#fff' }}>
              <HeartOutlined style={{ color: '#ff4d4f', marginRight: 8 }} />
              {selectedElderly?.name || '暂无数据'} · 实时健康数据
            </span>
          }
          extra={<Tag color="cyan">WebSocket实时更新</Tag>}
        >
          <Row gutter={[16, 16]}>
            <Col xs={12} md={6}>
              <Card
                style={{
                  background: latestData && !isHeartRateNormal(latestData.heartRate)
                    ? 'rgba(255, 77, 79, 0.15)'
                    : 'rgba(24, 144, 255, 0.08)',
                  border: `1px solid ${latestData && !isHeartRateNormal(latestData.heartRate) ? 'rgba(255, 77, 79, 0.5)' : 'rgba(24, 144, 255, 0.3)'}`,
                  borderRadius: 8
                }}
              >
                <Statistic
                  title={<span style={{ color: '#a0c4e8' }}>心率（次/分）</span>}
                  value={latestData?.heartRate || '--'}
                  valueStyle={{
                    color: latestData && !isHeartRateNormal(latestData.heartRate) ? '#ff4d4f' : '#1890ff',
                    fontSize: 32,
                    fontWeight: 'bold'
                  }}
                  prefix={<HeartOutlined />}
                  suffix={
                    latestData && !isHeartRateNormal(latestData.heartRate)
                      ? <Tag color="red" style={{ marginLeft: 8 }}>异常</Tag>
                      : <Tag color="green" style={{ marginLeft: 8 }}>正常</Tag>
                  }
                />
                <div style={{ color: '#6b7a90', fontSize: 12, marginTop: 8 }}>正常范围：60 - 100</div>
              </Card>
            </Col>

            <Col xs={12} md={6}>
              <Card
                style={{
                  background: latestData && !isBloodPressureNormal(latestData.bloodPressureSystolic, latestData.bloodPressureDiastolic)
                    ? 'rgba(255, 77, 79, 0.15)'
                    : 'rgba(24, 144, 255, 0.08)',
                  border: `1px solid ${latestData && !isBloodPressureNormal(latestData.bloodPressureSystolic, latestData.bloodPressureDiastolic) ? 'rgba(255, 77, 79, 0.5)' : 'rgba(24, 144, 255, 0.3)'}`,
                  borderRadius: 8
                }}
              >
                <Statistic
                  title={<span style={{ color: '#a0c4e8' }}>血压（mmHg）</span>}
                  value={latestData ? `${latestData.bloodPressureSystolic}/${latestData.bloodPressureDiastolic}` : '--'}
                  valueStyle={{
                    color: latestData && !isBloodPressureNormal(latestData.bloodPressureSystolic, latestData.bloodPressureDiastolic) ? '#ff4d4f' : '#faad14',
                    fontSize: 32,
                    fontWeight: 'bold'
                  }}
                  suffix={
                    latestData && !isBloodPressureNormal(latestData.bloodPressureSystolic, latestData.bloodPressureDiastolic)
                      ? <Tag color="red" style={{ marginLeft: 8 }}>异常</Tag>
                      : <Tag color="green" style={{ marginLeft: 8 }}>正常</Tag>
                  }
                />
                <div style={{ color: '#6b7a90', fontSize: 12, marginTop: 8 }}>正常范围：90-140 / 60-90</div>
              </Card>
            </Col>

            <Col xs={12} md={6}>
              <Card
                style={{
                  background: latestData && !isBloodOxygenNormal(latestData.bloodOxygen)
                    ? 'rgba(255, 77, 79, 0.15)'
                    : 'rgba(24, 144, 255, 0.08)',
                  border: `1px solid ${latestData && !isBloodOxygenNormal(latestData.bloodOxygen) ? 'rgba(255, 77, 79, 0.5)' : 'rgba(24, 144, 255, 0.3)'}`,
                  borderRadius: 8
                }}
              >
                <Statistic
                  title={<span style={{ color: '#a0c4e8' }}>血氧（%）</span>}
                  value={latestData?.bloodOxygen || '--'}
                  valueStyle={{
                    color: latestData && !isBloodOxygenNormal(latestData.bloodOxygen) ? '#ff4d4f' : '#722ed1',
                    fontSize: 32,
                    fontWeight: 'bold'
                  }}
                  suffix={
                    <>
                      <span style={{ fontSize: 18, color: '#a0c4e8' }}>%</span>
                      {latestData && !isBloodOxygenNormal(latestData.bloodOxygen)
                        ? <Tag color="red" style={{ marginLeft: 8 }}>异常</Tag>
                        : <Tag color="green" style={{ marginLeft: 8 }}>正常</Tag>
                      }
                    </>
                  }
                />
                <div style={{ color: '#6b7a90', fontSize: 12, marginTop: 8 }}>正常范围：≥ 95</div>
              </Card>
            </Col>

            <Col xs={12} md={6}>
              <Card
                style={{
                  background: latestData && !isTemperatureNormal(latestData.temperature)
                    ? 'rgba(255, 77, 79, 0.15)'
                    : 'rgba(24, 144, 255, 0.08)',
                  border: `1px solid ${latestData && !isTemperatureNormal(latestData.temperature) ? 'rgba(255, 77, 79, 0.5)' : 'rgba(24, 144, 255, 0.3)'}`,
                  borderRadius: 8
                }}
              >
                <Statistic
                  title={<span style={{ color: '#a0c4e8' }}>体温（℃）</span>}
                  value={latestData?.temperature?.toFixed?.(1) || '--'}
                  valueStyle={{
                    color: latestData && !isTemperatureNormal(latestData.temperature) ? '#ff4d4f' : '#13c2c2',
                    fontSize: 32,
                    fontWeight: 'bold'
                  }}
                  suffix={
                    <>
                      <span style={{ fontSize: 18, color: '#a0c4e8' }}>℃</span>
                      {latestData && !isTemperatureNormal(latestData.temperature)
                        ? <Tag color="red" style={{ marginLeft: 8 }}>异常</Tag>
                        : <Tag color="green" style={{ marginLeft: 8 }}>正常</Tag>
                      }
                    </>
                  }
                />
                <div style={{ color: '#6b7a90', fontSize: 12, marginTop: 8 }}>正常范围：36.0 - 37.3</div>
              </Card>
            </Col>
          </Row>
        </Card>
      </Badge.Ribbon>

      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} lg={12}>
          <div
            className="p-4 rounded-lg h-full"
            style={{
              background: 'rgba(12, 25, 41, 0.6)',
              border: '1px solid rgba(24, 144, 255, 0.2)'
            }}
          >
            <div
              className="flex items-center justify-between mb-3 pb-3"
              style={{ borderBottom: '1px solid rgba(24, 144, 255, 0.15)' }}
            >
              <h3 style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>
                <span style={{ color: '#ff4d4f', marginRight: 8 }}>▎</span>
                异常预警列表
              </h3>
              <Space>
                <Tag color="red">待处理 {abnormalRecords.filter(r => r.handleStatus === 'pending').length}</Tag>
                <Tag color="orange">处理中 {abnormalRecords.filter(r => r.handleStatus === 'processing').length}</Tag>
              </Space>
            </div>
            <Table<AbnormalRecord>
              loading={loading}
              dataSource={abnormalRecords.map(r => ({ ...r, key: r.alertId ? String(r.alertId) : r.id }))}
              columns={abnormalColumns}
              pagination={false}
              size="middle"
              rowClassName={(record) => record.handleStatus === 'pending' ? 'bg-red-500/10' : ''}
              style={{ background: 'transparent' }}
            />
          </div>
        </Col>

        <Col xs={24} lg={12}>
          <div
            className="p-4 rounded-lg h-full"
            style={{
              background: 'rgba(12, 25, 41, 0.6)',
              border: '1px solid rgba(24, 144, 255, 0.2)'
            }}
          >
            <div
              className="flex items-center justify-between mb-3 pb-3"
              style={{ borderBottom: '1px solid rgba(24, 144, 255, 0.15)' }}
            >
              <h3 style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>
                <span style={{ color: '#1890ff', marginRight: 8 }}>▎</span>
                健康趋势图（近7天）
              </h3>
              <Select
                value={selectedMetric}
                onChange={(v: MetricType) => setSelectedMetric(v)}
                style={{ width: 120 }}
                options={metricOptions}
              />
            </div>
            <ReactECharts option={chartOption} style={{ height: 360 }} />
          </div>
        </Col>
      </Row>

      <style>{`
        .ant-select-selector {
          background: rgba(12, 25, 41, 0.8) !important;
          border-color: rgba(24, 144, 255, 0.3) !important;
          color: #fff !important;
        }
        .ant-select-selection-item, .ant-select-arrow {
          color: #fff !important;
        }
        .ant-card-head {
          border-bottom: 1px solid rgba(24, 144, 255, 0.15) !important;
          color: #fff !important;
        }
        .ant-card-head-title {
          color: #fff !important;
        }
        .ant-card {
          background: transparent !important;
        }
        .ant-table {
          background: transparent !important;
        }
        .ant-table-thead > tr > th {
          background: rgba(24, 144, 255, 0.1) !important;
          color: #a0c4e8 !important;
          border-bottom: 1px solid rgba(24, 144, 255, 0.2) !important;
        }
        .ant-table-tbody > tr > td {
          background: transparent !important;
          border-bottom: 1px solid rgba(24, 144, 255, 0.1) !important;
        }
        .ant-table-tbody > tr:hover > td {
          background: rgba(24, 144, 255, 0.08) !important;
        }
        .ant-tag {
          border: none !important;
        }
        .ant-statistic-title {
          color: #a0c4e8 !important;
        }
        .ant-ribbon {
          top: 8px !important;
        }
      `}</style>
    </div>
  )
}
