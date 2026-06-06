import { useState, useEffect } from 'react'
import { Select, DatePicker, Row, Col, Table, Tag, Spin, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import ReactECharts from 'echarts-for-react'
import dayjs from 'dayjs'
import { api } from '../api'
import type { Caregiver } from '../types'

const { RangePicker } = DatePicker

interface CaregiverRank extends Caregiver {
  finalRating: number
  finalCompletedOrders: number
  index?: number
}

const areaOptions = [
  { value: 'all', label: '全部片区' },
  { value: 'A片区', label: 'A片区' },
  { value: 'B片区', label: 'B片区' },
  { value: 'C片区', label: 'C片区' }
]

const serviceTypeOptions = [
  { value: 'all', label: '全部服务类型' },
  { value: '助餐', label: '助餐' },
  { value: '助浴', label: '助浴' },
  { value: '助医', label: '助医' },
  { value: '保洁', label: '保洁' },
  { value: '24小时监护', label: '24小时监护' }
]

interface OverviewData {
  totalAbnormal?: number
  totalCaregivers?: number
  workingRate?: number | string
  totalActivities?: number
  workingCaregivers?: number
  idleCaregivers?: number
  offlineCaregivers?: number
}

interface BuildingHealthItem {
  building?: string
  name?: string
  count?: number
  value?: number
}

interface CaregiverRatingItem {
  id: string
  name: string
  rating: number
  completedOrders: number
  area: string
  status: string
}

interface MonthlyTrendItem {
  month: string
  activities: number
  orders: number
}

interface ServiceTypeStatItem {
  type: string
  count: number
}

export default function Dashboard() {
  const [areaFilter, setAreaFilter] = useState('all')
  const [serviceTypeFilter, setServiceTypeFilter] = useState('all')
  const [dateRange, setDateRange] = useState<any>([dayjs().subtract(7, 'day'), dayjs()])
  const [loading, setLoading] = useState(false)

  const [overviewData, setOverviewData] = useState<OverviewData>({})
  const [buildingHealthData, setBuildingHealthData] = useState<BuildingHealthItem[]>([])
  const [caregiverRatingData, setCaregiverRatingData] = useState<CaregiverRatingItem[]>([])
  const [monthlyTrendData, setMonthlyTrendData] = useState<MonthlyTrendItem[]>([])
  const [serviceTypeStats, setServiceTypeStats] = useState<ServiceTypeStatItem[]>([])

  const fetchDashboardData = async () => {
    setLoading(true)
    try {
      const params: any = {
        area: areaFilter === 'all' ? undefined : areaFilter,
        service_type: serviceTypeFilter === 'all' ? undefined : serviceTypeFilter
      }
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.start_date = dateRange[0].format('YYYY-MM-DD')
        params.end_date = dateRange[1].format('YYYY-MM-DD')
      }

      const [overview, buildingHealth, caregiverRating, monthlyTrend, serviceTypeStatsRes] = await Promise.all([
        api.reports.overview(params),
        api.reports.buildingHealth(),
        api.reports.caregiverRating(),
        api.reports.monthlyTrend(),
        api.reports.serviceTypeStats()
      ])

      const mappedOverview: any = {
        totalAbnormal: overview?.pending_health_alerts ?? overview?.totalAbnormal ?? 0,
        totalCaregivers: overview?.total_caregivers ?? overview?.totalCaregivers ?? 0,
        workingRate: (overview?.caregiver_attendance_rate ?? overview?.workingRate ?? 0) * 100,
        totalActivities: overview?.total_orders ?? overview?.totalActivities ?? 0,
        totalOrders: overview?.total_orders ?? overview?.totalOrders ?? 0,
        completedOrders: overview?.completed_orders ?? overview?.completedOrders ?? 0,
        completionRate: overview?.completion_rate ?? overview?.completionRate ?? 0,
        totalRevenue: overview?.total_revenue ?? overview?.totalRevenue ?? 0,
        workingCaregivers: overview?.on_duty_caregivers ?? overview?.workingCaregivers ?? Math.round((overview?.total_caregivers ?? overview?.totalCaregivers ?? 0) * (overview?.caregiver_attendance_rate ?? overview?.workingRate ?? 0)),
        idleCaregivers: overview?.idle_caregivers ?? overview?.idleCaregivers ?? 0,
        offlineCaregivers: (overview?.total_caregivers ?? overview?.totalCaregivers ?? 0) - (overview?.on_duty_caregivers ?? overview?.workingCaregivers ?? Math.round((overview?.total_caregivers ?? overview?.totalCaregivers ?? 0) * (overview?.caregiver_attendance_rate ?? overview?.workingRate ?? 0)))
      }

      const mappedBuildingHealth = (Array.isArray(buildingHealth) ? buildingHealth : (buildingHealth?.data || [])).map((d: any) => ({
        building: d.building,
        name: d.building,
        total: d.total_elderly ?? d.total ?? 0,
        count: d.abnormal_count ?? d.count ?? d.value ?? 0,
        value: d.abnormal_count ?? d.count ?? d.value ?? 0
      }))

      const mappedCaregiverRating = (Array.isArray(caregiverRating) ? caregiverRating : (caregiverRating?.data || [])).map((c: any) => ({
        id: c.id,
        name: c.name,
        rating: c.rating,
        completedOrders: c.rating_count ?? c.completedOrders ?? 0,
        area: c.area,
        status: c.status ?? 'idle'
      }))

      const mappedMonthlyTrend = (Array.isArray(monthlyTrend) ? monthlyTrend : (monthlyTrend?.data || [])).map((d: any) => ({
        month: d.month,
        date: d.month,
        activities: d.activity_count ?? d.activities ?? Math.round((d.order_count ?? d.orders ?? 0) * 1.2),
        checkedIn: Math.round((d.activity_count ?? d.activities ?? Math.round((d.order_count ?? d.orders ?? 0) * 1.2)) * 0.8),
        orders: d.order_count ?? d.orders ?? 0,
        completed_count: d.completed_count ?? d.completedOrders ?? 0
      }))

      const mappedServiceTypeStats = (Array.isArray(serviceTypeStatsRes) ? serviceTypeStatsRes : (serviceTypeStatsRes?.data || [])).map((s: any) => ({
        type: s.service_type ?? s.type ?? '',
        name: s.service_type ?? s.type ?? '',
        count: s.count ?? 0,
        revenue: s.revenue ?? 0
      }))

      setOverviewData(mappedOverview)
      setBuildingHealthData(mappedBuildingHealth)
      setCaregiverRatingData(mappedCaregiverRating)
      setMonthlyTrendData(mappedMonthlyTrend)
      setServiceTypeStats(mappedServiceTypeStats)
    } catch (error: any) {
      message.error(error.message || '加载数据失败')
      console.error('加载大屏数据失败:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const totalAbnormal = overviewData.totalAbnormal ?? 0
  const totalCaregivers = overviewData.totalCaregivers ?? 0
  const workingRate = typeof overviewData.workingRate === 'number'
    ? overviewData.workingRate.toFixed(1)
    : (overviewData.workingRate ?? '0')
  const totalActivities = overviewData.totalActivities ?? 0

  const caregiverStatusData = [
    { name: '在岗', value: overviewData.workingCaregivers ?? 0, color: '#1890ff' },
    { name: '空闲', value: overviewData.idleCaregivers ?? 0, color: '#52c41a' },
    { name: '离线', value: overviewData.offlineCaregivers ?? 0, color: '#8c8c8c' }
  ]

  const buildingLabels = ['1号楼', '2号楼', '3号楼', '4号楼']
  const buildingAbnormalData = buildingLabels.map(b => {
    const found = buildingHealthData.find((d: any) => d.building === b || d.name === b)
    return { building: b, count: found ? (found.count ?? found.value ?? 0) : 0 }
  })

  const activityParticipationData = monthlyTrendData.length > 0
    ? monthlyTrendData.map((d: any) => ({
        date: d.month || d.date || '',
        participants: d.activities ?? d.participants ?? 0,
        checkedIn: d.checkedIn ?? Math.floor((d.activities ?? 0) * 0.8)
      }))
    : []

  const satisfactionRankData: CaregiverRank[] = caregiverRatingData.map((c: any, idx: number) => ({
    id: c.id,
    name: c.name,
    rating: Number((c.rating ?? c.finalRating ?? 0).toFixed(1)),
    completedOrders: c.completedOrders ?? c.finalCompletedOrders ?? 0,
    finalRating: Number((c.rating ?? c.finalRating ?? 0).toFixed(1)),
    finalCompletedOrders: c.completedOrders ?? c.finalCompletedOrders ?? 0,
    area: c.area || '',
    status: c.status || 'idle',
    skills: [],
    phone: '',
    index: idx
  }))

  const barChartOption = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: {
      type: 'category',
      data: buildingAbnormalData.map(b => b.building),
      axisLine: { lineStyle: { color: '#3a5a7a' } },
      axisLabel: { color: '#a0c4e8', fontSize: 12 }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: { color: '#a0c4e8', fontSize: 12 },
      splitLine: { lineStyle: { color: 'rgba(58, 90, 122, 0.3)' } }
    },
    series: [{
      type: 'bar',
      data: buildingAbnormalData.map(b => ({
        value: b.count,
        itemStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#1890ff' },
              { offset: 1, color: '#0958d9' }
            ]
          },
          borderRadius: [4, 4, 0, 0]
        }
      })),
      barWidth: '40%',
      label: { show: true, position: 'top', color: '#fff', fontSize: 14, fontWeight: 'bold' }
    }]
  }

  const pieChartOption = {
    tooltip: { trigger: 'item', formatter: '{b}: {c}人 ({d}%)' },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center',
      textStyle: { color: '#a0c4e8', fontSize: 12 },
      itemWidth: 10,
      itemHeight: 10
    },
    series: [{
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['35%', '50%'],
      avoidLabelOverlap: false,
      itemStyle: { borderRadius: 6, borderColor: '#0c1929', borderWidth: 2 },
      label: { show: true, color: '#fff', formatter: '{d}%', fontSize: 14, fontWeight: 'bold' },
      labelLine: { show: true, length: 8, length2: 10, lineStyle: { color: '#3a5a7a' } },
      data: caregiverStatusData.map(item => ({
        value: item.value,
        name: item.name,
        itemStyle: { color: item.color }
      }))
    }]
  }

  const lineChartOption = {
    tooltip: { trigger: 'axis' },
    legend: {
      data: ['活动数', '工单数'],
      textStyle: { color: '#a0c4e8', fontSize: 12 },
      top: 0,
      right: '5%'
    },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '18%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: activityParticipationData.map(d => d.date),
      axisLine: { lineStyle: { color: '#3a5a7a' } },
      axisLabel: { color: '#a0c4e8', fontSize: 12 }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: { color: '#a0c4e8', fontSize: 12 },
      splitLine: { lineStyle: { color: 'rgba(58, 90, 122, 0.3)' } }
    },
    series: [
      {
        name: '活动数',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        data: activityParticipationData.map(d => d.participants),
        lineStyle: { color: '#1890ff', width: 3 },
        itemStyle: { color: '#1890ff', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(24, 144, 255, 0.4)' },
              { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }
            ]
          }
        }
      },
      {
        name: '工单数',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        data: activityParticipationData.map(d => d.checkedIn || 0),
        lineStyle: { color: '#52c41a', width: 3 },
        itemStyle: { color: '#52c41a', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(82, 196, 26, 0.4)' },
              { offset: 1, color: 'rgba(82, 196, 26, 0.05)' }
            ]
          }
        }
      }
    ]
  }

  const tableColumns: ColumnsType<CaregiverRank> = [
    {
      title: '排名',
      dataIndex: 'index',
      key: 'index',
      width: 70,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => {
        const tags = [
          <Tag color="#faad14" key="1">1</Tag>,
          <Tag color="#d9d9d9" key="2">2</Tag>,
          <Tag color="#d46b08" key="3">3</Tag>
        ]
        return index < 3 ? tags[index] : <span className="text-gray-400">{index + 1}</span>
      }
    },
    {
      title: '护工姓名',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => <span className="text-white">{text}</span>
    },
    {
      title: '评分',
      dataIndex: 'finalRating',
      key: 'finalRating',
      render: (rating: number) => (
        <span className={rating >= 4.8 ? 'text-green-400' : rating >= 4.5 ? 'text-yellow-400' : 'text-orange-400'}>
          ★ {rating}
        </span>
      )
    },
    {
      title: '完成工单数',
      dataIndex: 'finalCompletedOrders',
      key: 'finalCompletedOrders',
      render: (count: number) => <span className="text-blue-400">{count}</span>
    },
    {
      title: '所属片区',
      dataIndex: 'area',
      key: 'area',
      render: (area: string) => <Tag color="blue">{area}</Tag>
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { color: string; text: string }> = {
          working: { color: 'green', text: '在岗' },
          idle: { color: 'default', text: '空闲' },
          offline: { color: 'default', text: '离线' }
        }
        const s = statusMap[status]
        return <Tag color={s?.color}>{s?.text}</Tag>
      }
    }
  ]

  const handleFilterChange = () => {
    fetchDashboardData()
  }

  return (
    <div
      className="p-6 rounded-lg relative"
      style={{
        background: 'linear-gradient(135deg, #0c1929 0%, #162d4a 50%, #0c1929 100%)',
        minHeight: 'calc(100vh - 180px)'
      }}
    >
      {loading && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(12, 25, 41, 0.7)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Spin size="large" tip="加载中..." />
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1
            className="text-2xl font-bold mb-1"
            style={{ color: '#fff', textShadow: '0 0 20px rgba(24, 144, 255, 0.6)' }}
          >
            智慧养老综合服务平台 · 数据大屏
          </h1>
          <p style={{ color: '#a0c4e8' }}>实时监控养老服务运营数据 · {dayjs().format('YYYY年MM月DD日 HH:mm:ss')}</p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={areaFilter}
            onChange={(v) => { setAreaFilter(v); handleFilterChange() }}
            options={areaOptions}
            style={{ width: 140 }}
          />
          <Select
            value={serviceTypeFilter}
            onChange={(v) => { setServiceTypeFilter(v); handleFilterChange() }}
            options={serviceTypeOptions}
            style={{ width: 160 }}
          />
          <RangePicker
            value={dateRange}
            onChange={(dates: any) => { setDateRange(dates); handleFilterChange() }}
            style={{ width: 280 }}
          />
        </div>
      </div>

      <Row gutter={[16, 16]} className="mb-6">
        {[
          { label: '健康异常总数', value: totalAbnormal, unit: '例', color: '#ff4d4f', icon: '⚠' },
          { label: '护工总人数', value: totalCaregivers, unit: '人', color: '#1890ff', icon: '👥' },
          { label: '护工在岗率', value: workingRate, unit: '%', color: '#52c41a', icon: '📊' },
          { label: '近7天活动参与', value: totalActivities, unit: '人次', color: '#faad14', icon: '🎯' }
        ].map((stat, idx) => (
          <Col key={idx} span={6}>
            <div
              className="p-5 rounded-lg relative overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, rgba(24, 144, 255, 0.1) 0%, rgba(24, 144, 255, 0.02) 100%)',
                border: '1px solid rgba(24, 144, 255, 0.3)',
                boxShadow: '0 0 20px rgba(24, 144, 255, 0.1) inset'
              }}
            >
              <div className="absolute right-4 top-4 text-4xl opacity-20">{stat.icon}</div>
              <div style={{ color: '#a0c4e8', fontSize: 14, marginBottom: 8 }}>{stat.label}</div>
              <div style={{ color: stat.color, fontSize: 36, fontWeight: 'bold', textShadow: `0 0 15px ${stat.color}` }}>
                {stat.value}
                <span style={{ fontSize: 16, marginLeft: 6, color: '#a0c4e8' }}>{stat.unit}</span>
              </div>
            </div>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} className="mb-6">
        <Col span={12}>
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
                各楼栋健康异常数
              </h3>
              <Tag color="red">实时</Tag>
            </div>
            <Row gutter={[8, 8]} className="mb-4">
              {buildingAbnormalData.map((b, idx) => (
                <Col key={idx} span={6}>
                  <div
                    className="p-3 rounded text-center"
                    style={{ background: 'rgba(24, 144, 255, 0.08)', border: '1px solid rgba(24, 144, 255, 0.2)' }}
                  >
                    <div style={{ color: '#a0c4e8', fontSize: 12, marginBottom: 4 }}>{b.building}</div>
                    <div
                      style={{
                        color: b.count > 5 ? '#ff4d4f' : b.count > 2 ? '#faad14' : '#52c41a',
                        fontSize: 24,
                        fontWeight: 'bold'
                      }}
                    >
                      {b.count}
                      <span style={{ fontSize: 12, color: '#a0c4e8' }}> 例</span>
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
            <ReactECharts option={barChartOption} style={{ height: 220 }} />
          </div>
        </Col>

        <Col span={12}>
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
                护工在岗率
              </h3>
              <div className="flex gap-4">
                {caregiverStatusData.map((s, idx) => (
                  <div key={idx} className="text-center">
                    <div style={{ color: s.color, fontSize: 18, fontWeight: 'bold' }}>{s.value}</div>
                    <div style={{ color: '#a0c4e8', fontSize: 12 }}>{s.name}</div>
                  </div>
                ))}
              </div>
            </div>
            <ReactECharts option={pieChartOption} style={{ height: 300 }} />
          </div>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={10}>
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
                活动/工单月度趋势
              </h3>
              <Tag color="green">趋势</Tag>
            </div>
            <ReactECharts option={lineChartOption} style={{ height: 320 }} />
          </div>
        </Col>

        <Col span={14}>
          <div
            className="p-4 rounded-lg"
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
                服务满意度排行
              </h3>
              <Tag color="gold">TOP</Tag>
            </div>
            <Table<CaregiverRank>
              dataSource={satisfactionRankData.map((item, idx) => ({ ...item, key: item.id, index: idx }))}
              columns={tableColumns}
              pagination={false}
              size="middle"
              style={{
                background: 'transparent'
              }}
            />
          </div>
        </Col>
      </Row>

      <style>{`
        .ant-select-selector, .ant-picker {
          background: rgba(12, 25, 41, 0.8) !important;
          border-color: rgba(24, 144, 255, 0.3) !important;
          color: #fff !important;
        }
        .ant-select-selection-item, .ant-picker-input input, .ant-picker-suffix {
          color: #fff !important;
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
      `}</style>
    </div>
  )
}
