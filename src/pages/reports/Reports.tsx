import { useState, useEffect, useMemo } from 'react'
import {
  Card,
  Table,
  DatePicker,
  Select,
  Button,
  Tag,
  Space,
  Statistic,
  Row,
  Col,
  message,
  Rate,
  Input,
  Spin
} from 'antd'
import {
  DownloadOutlined,
  BarChartOutlined,
  FileTextOutlined,
  TeamOutlined,
  DollarOutlined,
  StarOutlined,
  ThunderboltOutlined,
  AuditOutlined
} from '@ant-design/icons'
import ReactECharts from 'echarts-for-react'
import { api } from '../../api'
import dayjs from 'dayjs'

const { RangePicker } = DatePicker
const { Option } = Select

interface OverviewStats {
  totalServices?: number
  completionRate?: number
  totalRevenue?: number
  avgRating?: number
  activityParticipants?: number
  emergencyResponseRate?: number
}

interface ServiceTypeStat {
  type?: string
  name?: string
  count?: number
  value?: number
}

interface BuildingHealthItem {
  building?: string
  name?: string
  count?: number
  value?: number
}

interface MonthlyTrendItem {
  month?: string
  date?: string
  activities?: number
  orders?: number
  revenue?: number
  serviceCounts?: number
}

interface OrderItem {
  id: string
  elderlyId: string
  elderlyName: string
  serviceType: string
  caregiverId?: string
  caregiverName?: string
  scheduledTime: string
  actualStartTime?: string
  actualEndTime?: string
  status: string
  address: string
  notes?: string
  rating?: number
  review?: string
  createTime: string
  cost: number
}

export default function Reports() {
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([
    dayjs().startOf('month'),
    dayjs().endOf('month')
  ])
  const [areaFilter, setAreaFilter] = useState<string | undefined>()
  const [serviceTypes, setServiceTypes] = useState<string[]>([])
  const [elderlySearch, setElderlySearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportingMonthly, setExportingMonthly] = useState(false)

  const [overviewStats, setOverviewStats] = useState<OverviewStats>({})
  const [serviceTypeStats, setServiceTypeStats] = useState<ServiceTypeStat[]>([])
  const [buildingHealthData, setBuildingHealthData] = useState<BuildingHealthItem[]>([])
  const [monthlyTrendData, setMonthlyTrendData] = useState<MonthlyTrendItem[]>([])
  const [orderList, setOrderList] = useState<OrderItem[]>([])

  const normalizeOverview = (item: any): OverviewStats => ({
    ...item,
    totalServices: item.totalServices ?? item.total_services,
    completionRate: item.completionRate ?? item.completion_rate,
    totalRevenue: item.totalRevenue ?? item.total_revenue,
    avgRating: item.avgRating ?? item.avg_rating,
    activityParticipants: item.activityParticipants ?? item.activity_participants,
    emergencyResponseRate: item.emergencyResponseRate ?? item.emergency_response_rate
  })

  const normalizeOrder = (item: any): OrderItem => ({
    ...item,
    elderlyName: item.elderlyName ?? item.elderly_name,
    caregiverName: item.caregiverName ?? item.caregiver_name,
    serviceType: item.serviceType ?? item.service_type,
    scheduledTime: item.scheduledTime ?? item.scheduled_time,
    actualStartTime: item.actualStartTime ?? item.actual_start_time,
    actualEndTime: item.actualEndTime ?? item.actual_end_time,
    createTime: item.createTime ?? item.created_at
  })

  const fetchReportsData = async () => {
    setLoading(true)
    try {
      const params: any = {}
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.start_date = dateRange[0].format('YYYY-MM-DD')
        params.end_date = dateRange[1].format('YYYY-MM-DD')
      }
      if (areaFilter) params.area = areaFilter
      if (serviceTypes.length > 0) params.service_types = serviceTypes.join(',')

      const [overview, serviceStats, buildingHealth, monthlyTrend, ordersRes] = await Promise.all([
        api.reports.overview(params),
        api.reports.serviceTypeStats(params),
        api.reports.buildingHealth(),
        api.reports.monthlyTrend(),
        api.orders.list(params)
      ])

      setOverviewStats(overview ? normalizeOverview(overview) : {})
      setServiceTypeStats(Array.isArray(serviceStats) ? serviceStats : (serviceStats?.data || []))
      setBuildingHealthData(Array.isArray(buildingHealth) ? buildingHealth : (buildingHealth?.data || []))
      setMonthlyTrendData(Array.isArray(monthlyTrend) ? monthlyTrend : (monthlyTrend?.data || []))
      const rawOrders = Array.isArray(ordersRes) ? ordersRes : (ordersRes?.data || [])
      setOrderList(rawOrders.map(normalizeOrder))
    } catch (error: any) {
      message.error(error.message || '加载报表数据失败')
      console.error('加载报表数据失败:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReportsData()
  }, [])

  const filteredOrders = useMemo(() => {
    return orderList.filter(order => {
      const elderlyMatch = !elderlySearch || (order.elderlyName || '').includes(elderlySearch)
      return elderlyMatch
    })
  }, [orderList, elderlySearch])

  const stats = useMemo(() => ({
    totalServices: overviewStats.totalServices ?? 0,
    completionRate: overviewStats.completionRate ?? 0,
    totalRevenue: overviewStats.totalRevenue ?? 0,
    avgRating: overviewStats.avgRating ?? 0,
    activityParticipants: overviewStats.activityParticipants ?? 0,
    emergencyResponseRate: overviewStats.emergencyResponseRate ?? 0
  }), [overviewStats])

  const serviceDistributionOption = useMemo(() => {
    const data = serviceTypeStats.map((s: any) => ({
      name: s.type || s.name || '未知',
      value: s.count ?? s.value ?? 0
    }))
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: '#666' } },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}: {c}' },
        data
      }],
      color: ['#1890ff', '#52c41a', '#faad14', '#eb2f96', '#722ed1']
    }
  }, [serviceTypeStats])

  const monthlyTrendOption = useMemo(() => {
    const months = monthlyTrendData.map((d: any) => d.month || d.date || '')
    const serviceCounts = monthlyTrendData.map((d: any) => d.orders ?? d.serviceCounts ?? 0)
    const revenueData = monthlyTrendData.map((d: any) => d.revenue ?? 0)
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['服务人次', '营收(元)'] },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'category', data: months },
      yAxis: [
        { type: 'value', name: '服务人次' },
        { type: 'value', name: '营收(元)' }
      ],
      series: [
        {
          name: '服务人次',
          type: 'line',
          smooth: true,
          data: serviceCounts,
          areaStyle: { color: 'rgba(24, 144, 255, 0.2)' },
          lineStyle: { color: '#1890ff', width: 3 },
          itemStyle: { color: '#1890ff' }
        },
        {
          name: '营收(元)',
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          data: revenueData,
          areaStyle: { color: 'rgba(82, 196, 26, 0.2)' },
          lineStyle: { color: '#52c41a', width: 3 },
          itemStyle: { color: '#52c41a' }
        }
      ]
    }
  }, [monthlyTrendData])

  const buildingComparisonOption = useMemo(() => {
    const buildingData = buildingHealthData.map((b: any) => ({
      name: b.building || b.name || '未知',
      value: b.count ?? b.value ?? 0
    }))
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'category', data: buildingData.map(d => d.name) },
      yAxis: { type: 'value', name: '服务次数' },
      series: [{
        type: 'bar',
        data: buildingData.map(d => d.value),
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#1890ff' },
              { offset: 1, color: '#69c0ff' }
            ]
          },
          borderRadius: [8, 8, 0, 0]
        },
        barWidth: '40%',
        label: { show: true, position: 'top' }
      }]
    }
  }, [buildingHealthData])

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const exportMonthlyReport = async () => {
    setExportingMonthly(true)
    try {
      const month = dateRange[0]?.format('YYYY-MM') || dayjs().format('YYYY-MM')
      const blob: Blob = await api.reports.exportMonthly(month)
      const filename = `月度运营分析报表_${month}_${dayjs().format('YYYYMMDD')}.csv`
      downloadBlob(blob, filename)
      message.success('月度报表导出成功')
    } catch (error: any) {
      message.error(error.message || '导出月度报表失败')
      console.error('导出月度报表失败:', error)
    } finally {
      setExportingMonthly(false)
    }
  }

  const exportOrderDetails = async () => {
    setExporting(true)
    try {
      const params: any = {}
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.start_date = dateRange[0].format('YYYY-MM-DD')
        params.end_date = dateRange[1].format('YYYY-MM-DD')
      }
      if (areaFilter) params.area = areaFilter
      if (serviceTypes.length > 0) params.service_types = serviceTypes.join(',')
      if (elderlySearch) params.elderly_name = elderlySearch

      const blob: Blob = await api.reports.exportOrders(params)
      const filename = `护理工单明细_${dayjs().format('YYYYMMDD')}.csv`
      downloadBlob(blob, filename)
      message.success('工单明细导出成功')
    } catch (error: any) {
      message.error(error.message || '导出工单明细失败')
      console.error('导出工单明细失败:', error)
    } finally {
      setExporting(false)
    }
  }

  const orderColumns = [
    { title: '工单号', dataIndex: 'id', key: 'id', width: 120 },
    { title: '老人姓名', dataIndex: 'elderlyName', key: 'elderlyName', width: 100 },
    {
      title: '服务类型', dataIndex: 'serviceType', key: 'serviceType', width: 120,
      render: (t: string) => <Tag color="blue">{t}</Tag>
    },
    { title: '护工', dataIndex: 'caregiverName', key: 'caregiverName', width: 100, render: (n: string) => n || '-' },
    { title: '预约时间', dataIndex: 'scheduledTime', key: 'scheduledTime', width: 160, sorter: (a: any, b: any) => dayjs(a.scheduledTime).valueOf() - dayjs(b.scheduledTime).valueOf() },
    { title: '完成时间', dataIndex: 'actualEndTime', key: 'actualEndTime', width: 160, render: (t: string) => t || '-' },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 100,
      render: (s: string) => {
        const map: Record<string, { color: string; text: string }> = {
          pending: { color: 'default', text: '待分配' },
          assigned: { color: 'blue', text: '已派单' },
          in_progress: { color: 'orange', text: '进行中' },
          completed: { color: 'green', text: '已完成' },
          cancelled: { color: 'default', text: '已取消' },
          escalated: { color: 'red', text: '已升级' }
        }
        const item = map[s] || { color: 'default', text: s }
        return <Tag color={item.color}>{item.text}</Tag>
      }
    },
    { title: '费用(元)', dataIndex: 'cost', key: 'cost', width: 90, sorter: (a: any, b: any) => a.cost - b.cost },
    {
      title: '评分', dataIndex: 'rating', key: 'rating', width: 140,
      render: (r: number) => r ? <Rate disabled value={r} allowHalf /> : '-'
    },
    { title: '评价', dataIndex: 'review', key: 'review', render: (r: string) => r || '-' }
  ]

  const handleFilterChange = () => {
    fetchReportsData()
  }

  return (
    <div className="space-y-4 relative">
      {loading && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(255, 255, 255, 0.7)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Spin size="large" tip="加载中..." />
        </div>
      )}

      <Card>
        <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
          <h2 className="text-xl font-semibold m-0 flex items-center gap-2">
            <BarChartOutlined />
            报表中心
          </h2>
          <Space wrap>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={exportMonthlyReport}
              loading={exportingMonthly}
            >
              导出月度运营分析报表
            </Button>
            <Button
              icon={<FileTextOutlined />}
              onClick={exportOrderDetails}
              loading={exporting}
            >
              导出护理工单明细
            </Button>
          </Space>
        </div>

        <Space wrap>
          <span className="text-gray-500">日期范围：</span>
          <RangePicker
            value={dateRange}
            onChange={(v: any) => { v && setDateRange(v); handleFilterChange() }}
            showTime
          />
          <span className="text-gray-500">片区：</span>
          <Select
            placeholder="选择片区"
            value={areaFilter}
            onChange={(v) => { setAreaFilter(v); handleFilterChange() }}
            allowClear
            style={{ width: 140 }}
          >
            <Option value="A">A片区</Option>
            <Option value="B">B片区</Option>
            <Option value="C">C片区</Option>
          </Select>
          <span className="text-gray-500">服务类型：</span>
          <Select
            mode="multiple"
            placeholder="选择服务类型"
            value={serviceTypes}
            onChange={(v) => { setServiceTypes(v); handleFilterChange() }}
            allowClear
            style={{ minWidth: 240 }}
          >
            <Option value="助餐">助餐</Option>
            <Option value="助浴">助浴</Option>
            <Option value="助医">助医</Option>
            <Option value="保洁">保洁</Option>
            <Option value="24小时监护">24小时监护</Option>
          </Select>
        </Space>
      </Card>

      <Card title={<span className="flex items-center gap-2"><AuditOutlined />月度运营分析</span>}>
        <Row gutter={[16, 16]} className="mb-6">
          <Col xs={12} sm={8} md={4}>
            <Card>
              <Statistic
                title="服务总人次"
                value={stats.totalServices}
                prefix={<TeamOutlined style={{ color: '#1890ff' }} />}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} md={4}>
            <Card>
              <Statistic
                title="工单完成率"
                value={stats.completionRate}
                suffix="%"
                precision={1}
                prefix={<AuditOutlined style={{ color: '#52c41a' }} />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} md={4}>
            <Card>
              <Statistic
                title="营收总额"
                value={stats.totalRevenue}
                precision={2}
                prefix={<DollarOutlined style={{ color: '#faad14' }} />}
                valueStyle={{ color: '#faad14' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} md={4}>
            <Card>
              <Statistic
                title="平均满意度"
                value={stats.avgRating}
                precision={2}
                prefix={<StarOutlined style={{ color: '#eb2f96' }} />}
                valueStyle={{ color: '#eb2f96' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} md={4}>
            <Card>
              <Statistic
                title="活动参与人次"
                value={stats.activityParticipants}
                prefix={<TeamOutlined style={{ color: '#722ed1' }} />}
                valueStyle={{ color: '#722ed1' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} md={4}>
            <Card>
              <Statistic
                title="紧急呼叫响应率"
                value={stats.emergencyResponseRate}
                suffix="%"
                precision={1}
                prefix={<ThunderboltOutlined style={{ color: '#ff4d4f' }} />}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Card title="服务类型分布">
              <ReactECharts option={serviceDistributionOption} style={{ height: 320 }} />
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card title="各楼栋服务对比">
              <ReactECharts option={buildingComparisonOption} style={{ height: 320 }} />
            </Card>
          </Col>
        </Row>

        <Card title="月度服务与营收趋势" className="mt-4">
          <ReactECharts option={monthlyTrendOption} style={{ height: 340 }} />
        </Card>
      </Card>

      <Card title={<span className="flex items-center gap-2"><FileTextOutlined />护理工单明细</span>}>
        <div className="mb-4">
          <Input
            placeholder="搜索老人姓名"
            value={elderlySearch}
            onChange={e => setElderlySearch(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <span className="ml-4 text-gray-500">
            共 {filteredOrders.length} 条工单记录
          </span>
        </div>
        <Table
          columns={orderColumns}
          dataSource={filteredOrders.map(o => ({ ...o, key: o.id }))}
          rowKey="id"
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: t => `共 ${t} 条` }}
          scroll={{ x: 1200 }}
        />
      </Card>
    </div>
  )
}
