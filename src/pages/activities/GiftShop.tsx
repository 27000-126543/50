import { useState, useEffect, useMemo } from 'react'
import {
  Card,
  Tag,
  Button,
  Modal,
  Empty,
  Space,
  Row,
  Col,
  Statistic,
  Avatar,
  Select,
  message,
  Input,
  Rate,
  Spin
} from 'antd'
import {
  ArrowLeftOutlined,
  GiftOutlined,
  UserOutlined,
  ShoppingOutlined,
  InboxOutlined,
  SearchOutlined
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { useStore } from '../../store'
import type { Gift, Elderly } from '../../types'

const giftColors = [
  'linear-gradient(135deg, #ff9a9e 0%, #fad0c4 100%)',
  'linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)',
  'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
  'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
  'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
  'linear-gradient(135deg, #f5576c 0%, #f093fb 100%)'
]

const giftIcons = ['🍚', '☕', '🧴', '🎫', '🛁', '👓']

export default function GiftShop() {
  const navigate = useNavigate()
  const currentUser = useStore(state => state.currentUser)

  const [gifts, setGifts] = useState<Gift[]>([])
  const [elderlyList, setElderlyList] = useState<Elderly[]>([])
  const [selectedElderlyId, setSelectedElderlyId] = useState<string | undefined>()
  const [searchText, setSearchText] = useState('')
  const [confirmModalOpen, setConfirmModalOpen] = useState(false)
  const [currentGift, setCurrentGift] = useState<Gift | null>(null)
  const [loading, setLoading] = useState(false)
  const [redeeming, setRedeeming] = useState(false)

  const isFamily = currentUser?.role === 'family'

  const normalizeGift = (item: any): Gift => ({
    ...item,
    pointsCost: item.pointsCost ?? item.points_cost ?? item.price ?? 0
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

  useEffect(() => {
    loadGifts()
    loadElderly()
  }, [])

  const loadGifts = async () => {
    setLoading(true)
    try {
      const data: any = await api.gifts.list()
      const rawList = Array.isArray(data) ? data : (data?.data || [])
      setGifts(rawList.map(normalizeGift))
    } catch (error) {
      console.error('加载礼品列表失败:', error)
      message.error('加载礼品列表失败')
    } finally {
      setLoading(false)
    }
  }

  const loadElderly = async () => {
    try {
      const data: any = await api.elderly.list()
      const rawList = Array.isArray(data) ? data : (data?.data || [])
      const normalizedList = rawList.map(normalizeElderly)
      setElderlyList(normalizedList)
      if (normalizedList.length > 0 && !selectedElderlyId) {
        setSelectedElderlyId(normalizedList[0].id)
      }
    } catch (error) {
      console.error('加载老人列表失败:', error)
    }
  }

  const selectedElderly = useMemo(() => {
    return elderlyList.find(e => e.id === selectedElderlyId)
  }, [elderlyList, selectedElderlyId])

  const filteredGifts = useMemo(() => {
    if (!searchText) return gifts
    return gifts.filter(g => g.name.includes(searchText) || g.description.includes(searchText))
  }, [gifts, searchText])

  const handleRedeem = (gift: Gift) => {
    if (!selectedElderly) {
      message.warning('请先选择老人')
      return
    }
    if (selectedElderly.points < gift.pointsCost) {
      message.warning('积分不足')
      return
    }
    if (gift.stock <= 0) {
      message.warning('礼品库存不足')
      return
    }
    setCurrentGift(gift)
    setConfirmModalOpen(true)
  }

  const confirmRedeem = async () => {
    if (!currentGift || !selectedElderlyId) return
    setRedeeming(true)
    try {
      await api.gifts.redeem(currentGift.id, selectedElderlyId)
      message.success(`兑换成功！已扣除 ${currentGift.pointsCost} 积分`)
      loadGifts()
      loadElderly()
    } catch (error: any) {
      console.error('兑换失败:', error)
      message.error(error?.message || '兑换失败，请重试')
    } finally {
      setRedeeming(false)
      setConfirmModalOpen(false)
      setCurrentGift(null)
    }
  }

  const getGiftImage = (gift: Gift, index: number) => {
    const colorIndex = index % giftColors.length
    const iconIndex = index % giftIcons.length
    return (
      <div
        className="h-32 flex items-center justify-center text-5xl rounded-t-lg"
        style={{ background: giftColors[colorIndex] }}
      >
        {gift.image ? (
          <img src={gift.image} alt={gift.name} className="w-full h-full object-cover rounded-t-lg" />
        ) : (
          <span>{giftIcons[iconIndex]}</span>
        )}
      </div>
    )
  }

  return (
    <div className="p-6 space-y-4">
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
            <h2 className="text-xl font-semibold mb-0">
              <GiftOutlined className="mr-2" />
              积分商城
            </h2>
          </Col>
        </Row>
      </Card>

      <Card>
        <Row gutter={16} align="middle" className="mb-4">
          <Col xs={24} md={12}>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-medium">选择老人：</span>
              <Select
                placeholder="请选择老人"
                value={selectedElderlyId}
                onChange={setSelectedElderlyId}
                style={{ width: 240 }}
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
          <Col xs={24} md={12}>
            {selectedElderly && (
              <div className="flex justify-start md:justify-end">
                <Statistic
                  title={`${selectedElderly.name}的可用积分`}
                  value={selectedElderly.points}
                  prefix={<GiftOutlined />}
                  valueStyle={{ color: '#fa8c16', fontSize: '24px', fontWeight: 'bold' }}
                />
              </div>
            )}
          </Col>
        </Row>

        <div className="mb-4">
          <Input
          placeholder="搜索礼品名称或描述"
          prefix={<SearchOutlined />}
          value={searchText}
          onChange={e => setSearchText(e.target.value)}
          style={{ width: 260 }}
          allowClear
          />
        </div>

        <Spin spinning={loading}>
          {filteredGifts.length === 0 ? (
            <Empty description="暂无礼品" />
          ) : (
            <Row gutter={[16, 16]}>
              {filteredGifts.map((gift, index) => {
                const canRedeem = selectedElderly
                  ? selectedElderly.points >= gift.pointsCost && gift.stock > 0
                  : false
                const outOfStock = gift.stock <= 0

                return (
                  <Col xs={24} sm={12} md={8} lg={6} key={gift.id}>
                    <Card
                      hoverable={!outOfStock}
                      styles={{ body: { padding: 0 } }}
                      style={{
                        opacity: outOfStock ? 0.6 : 1
                      }}
                    >
                      {getGiftImage(gift, index)}
                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <h3 className="font-semibold text-base m-0">{gift.name}</h3>
                          {outOfStock && (
                            <Tag color="default">已售罄</Tag>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 m-0 line-clamp-2 min-h-[40px]">
                          {gift.description}
                        </p>
                        <div className="flex items-center justify-between">
                          <Statistic
                            value={gift.pointsCost}
                            suffix="积分"
                            valueStyle={{
                              color: canRedeem ? '#fa8c16' : '#999',
                              fontSize: '18px'
                            }}
                            prefix={<GiftOutlined />}
                          />
                          <Tag color={gift.stock > 10 ? 'green' : gift.stock > 0 ? 'orange' : 'default'}>
                            库存 {gift.stock}
                          </Tag>
                        </div>
                        <Rate
                          disabled
                          defaultValue={5}
                          allowHalf
                          className="text-sm"
                        />
                        <Button
                          type="primary"
                          block
                          icon={<ShoppingOutlined />}
                          disabled={!canRedeem || outOfStock}
                          onClick={() => handleRedeem(gift)}
                        >
                          {outOfStock
                            ? '已售罄'
                            : canRedeem
                            ? '立即兑换'
                            : '积分不足'}
                        </Button>
                      </div>
                    </Card>
                  </Col>
                )
              })}
            </Row>
          )}
        </Spin>
      </Card>

      <Card>
        <div className="flex items-center gap-2 text-gray-500">
          <InboxOutlined />
          <span className="text-sm">
            积分说明：参与社区活动并完成签到即可获得积分奖励，积分可在积分商城兑换礼品
          </span>
        </div>
      </Card>

      <Modal
        title="确认兑换"
        open={confirmModalOpen}
        onOk={confirmRedeem}
        confirmLoading={redeeming}
        onCancel={() => {
          setConfirmModalOpen(false)
          setCurrentGift(null)
        }}
        okText="确认兑换"
        okButtonProps={{ type: 'primary' }}
        cancelText="取消"
      >
        {currentGift && selectedElderly && (
          <div className="space-y-3">
            <div className="text-center py-4">
              <div
                className="h-24 w-24 mx-auto rounded-lg flex items-center justify-center text-4xl mb-3"
                style={{
                  background: giftColors[gifts.findIndex(g => g.id === currentGift.id) % giftColors.length]
                }}
              >
                  {giftIcons[gifts.findIndex(g => g.id === currentGift.id) % giftIcons.length]}
              </div>
              <h3 className="font-semibold text-lg">{currentGift.name}</h3>
              <p className="text-gray-500 text-sm">{currentGift.description}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">兑换人：</span>
                <span>{selectedElderly.name}（{selectedElderly.age}岁）</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">所需积分：</span>
                <span className="text-orange-500 font-semibold">
                  {currentGift.pointsCost} 积分
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">当前积分：</span>
                <span>{selectedElderly.points} 积分</span>
              </div>
              <div className="flex justify-between pt-2 border-t">
                <span className="text-gray-500">兑换后剩余：</span>
                <span className="text-green-600 font-semibold">
                  {selectedElderly.points - currentGift.pointsCost} 积分
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
