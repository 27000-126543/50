import { useState, useEffect, useMemo } from 'react'
import { Table, Input, Select, Button, Space, Card, Tag, Progress, Spin } from 'antd'
import { PlusOutlined, SearchOutlined, EyeOutlined, EditOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import type { Elderly } from '../../types'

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

export default function ElderlyList() {
  const navigate = useNavigate()

  const [elderlyList, setElderlyList] = useState<Elderly[]>([])
  const [loading, setLoading] = useState(false)
  const [nameFilter, setNameFilter] = useState('')
  const [buildingFilter, setBuildingFilter] = useState<string | undefined>()
  const [careLevelFilter, setCareLevelFilter] = useState<string | undefined>()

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

  const loadElderly = async () => {
    setLoading(true)
    try {
      const params: Record<string, any> = {}
      if (nameFilter) params.name = nameFilter
      if (buildingFilter) params.building = buildingFilter
      if (careLevelFilter) params.care_level = careLevelFilter
      const data: any = await api.elderly.list(params)
      const rawList = Array.isArray(data) ? data : (data?.data || [])
      const list = rawList.map(normalizeElderly)
      setElderlyList(list)
    } catch (error) {
      console.error('加载老人列表失败:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadElderly()
  }, [nameFilter, buildingFilter, careLevelFilter])

  const buildingOptions = useMemo(() => {
    const buildings = [...new Set(elderlyList.map(e => e.building))]
    return buildings.map(b => ({ value: b, label: b }))
  }, [elderlyList])

  const handleReset = () => {
    setNameFilter('')
    setBuildingFilter(undefined)
    setCareLevelFilter(undefined)
  }

  const columns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 100
    },
    {
      title: '年龄',
      dataIndex: 'age',
      key: 'age',
      width: 80
    },
    {
      title: '性别',
      dataIndex: 'gender',
      key: 'gender',
      width: 80,
      render: (gender: string) => genderMap[gender] || gender
    },
    {
      title: '楼栋',
      dataIndex: 'building',
      key: 'building',
      width: 100
    },
    {
      title: '护理等级',
      dataIndex: 'careLevel',
      key: 'careLevel',
      width: 100,
      render: (level: string) => {
        const info = careLevelMap[level]
        return info ? <Tag color={info.color}>{info.label}</Tag> : level
      }
    },
    {
      title: '健康评分',
      dataIndex: 'healthScore',
      key: 'healthScore',
      width: 180,
      render: (score: number) => (
        <Progress
          percent={score}
          size="small"
          status={score < 60 ? 'exception' : score < 80 ? 'normal' : 'success'}
        />
      )
    },
    {
      title: '紧急联系人',
      key: 'emergencyContact',
      width: 200,
      render: (_: unknown, record: Elderly) => (
        <div>
          <div>{record.emergencyContact.name}（{record.emergencyContact.relation}）</div>
          <div className="text-gray-500 text-sm">{record.emergencyContact.phone}</div>
        </div>
      )
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      fixed: 'right' as const,
      render: (_: unknown, record: Elderly) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/elderly/${record.id}`)}
          >
            查看详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/elderly/register?id=${record.id}`)}
          >
            编辑
          </Button>
        </Space>
      )
    }
  ]

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold m-0">老人列表</h2>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/elderly/register')}
          >
            新增老人
          </Button>
        </div>
        <Space className="mb-4" wrap>
          <Input
            placeholder="搜索姓名"
            prefix={<SearchOutlined />}
            value={nameFilter}
            onChange={e => setNameFilter(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Select
            placeholder="选择楼栋"
            value={buildingFilter}
            onChange={setBuildingFilter}
            style={{ width: 160 }}
            allowClear
            options={buildingOptions}
          />
          <Select
            placeholder="护理等级"
            value={careLevelFilter}
            onChange={setCareLevelFilter}
            style={{ width: 160 }}
            allowClear
            options={[
              { value: 'independent', label: '独立' },
              { value: 'semi_care', label: '半护理' },
              { value: 'full_care', label: '全护理' },
              { value: 'special_care', label: '特护' }
            ]}
          />
          <Button onClick={handleReset}>重置</Button>
        </Space>
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={elderlyList}
            rowKey="id"
            scroll={{ x: 1100 }}
            pagination={{
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条`
            }}
          />
        </Spin>
      </Card>
    </div>
  )
}
