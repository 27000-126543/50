import { useState, useEffect } from 'react'
import { Layout, Menu, Avatar, Dropdown, Badge, Space } from 'antd'
import {
  DashboardOutlined,
  TeamOutlined,
  UserAddOutlined,
  FileTextOutlined,
  PlusCircleOutlined,
  HeartOutlined,
  WarningOutlined,
  CalendarOutlined,
  GiftOutlined,
  DollarOutlined,
  BarChartOutlined,
  SettingOutlined,
  LogoutOutlined,
  BellOutlined,
  UserOutlined,
  MedicineBoxOutlined
} from '@ant-design/icons'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../store'
import { api } from '../api'

const { Header, Sider, Content } = Layout

const roleNameMap: Record<string, string> = {
  admin: '系统管理员',
  supervisor: '片区主管',
  social_worker: '社工',
  caregiver: '护工',
  family: '家属'
}

const getMenuItems = (role: string) => {
  const allItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: '数据大屏', roles: ['admin', 'supervisor', 'social_worker', 'caregiver', 'family'] },
    { key: '/elderly-group', icon: <TeamOutlined />, label: '老人管理', roles: ['admin', 'supervisor', 'social_worker', 'family'],
      children: [
        { key: '/elderly', icon: <TeamOutlined />, label: '老人列表', roles: ['admin', 'supervisor', 'social_worker', 'family'] },
        { key: '/elderly/register', icon: <UserAddOutlined />, label: '注册登记', roles: ['admin', 'supervisor', 'social_worker'] }
      ]
    },
    { key: '/caregivers', icon: <MedicineBoxOutlined />, label: '护工管理', roles: ['admin', 'supervisor'] },
    { key: '/orders-group', icon: <FileTextOutlined />, label: '服务工单', roles: ['admin', 'supervisor', 'caregiver', 'family'],
      children: [
        { key: '/orders', icon: <FileTextOutlined />, label: '工单列表', roles: ['admin', 'supervisor', 'caregiver', 'family'] },
        { key: '/orders/create', icon: <PlusCircleOutlined />, label: '发起预约', roles: ['admin', 'supervisor', 'family'] }
      ]
    },
    { key: '/health', icon: <HeartOutlined />, label: '健康监测', roles: ['admin', 'supervisor', 'family', 'caregiver'] },
    { key: '/emergency', icon: <WarningOutlined />, label: '紧急呼叫', roles: ['admin', 'supervisor', 'caregiver', 'family'] },
    { key: '/activities-group', icon: <CalendarOutlined />, label: '活动中心', roles: ['admin', 'supervisor', 'social_worker', 'family'],
      children: [
        { key: '/activities', icon: <CalendarOutlined />, label: '活动列表', roles: ['admin', 'supervisor', 'social_worker', 'family'] },
        { key: '/activities/create', icon: <PlusCircleOutlined />, label: '创建活动', roles: ['admin', 'supervisor', 'social_worker'] },
        { key: '/activities/gifts', icon: <GiftOutlined />, label: '积分商城', roles: ['admin', 'supervisor', 'social_worker', 'family'] }
      ]
    },
    { key: '/payments', icon: <DollarOutlined />, label: '费用管理', roles: ['admin', 'supervisor', 'family'] },
    { key: '/reports', icon: <BarChartOutlined />, label: '报表中心', roles: ['admin', 'supervisor'] },
    { key: '/system', icon: <SettingOutlined />, label: '系统设置', roles: ['admin'] }
  ]

  const filterByRole = (items: any[]): any[] => {
    return items
      .filter(item => item.roles.includes(role))
      .map(item => ({
        key: item.key,
        icon: item.icon,
        label: item.label,
        ...(item.children ? { children: filterByRole(item.children) } : {})
      }))
  }

  return filterByRole(allItems)
}

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const currentUser = useStore(state => state.currentUser)
  const logout = useStore(state => state.logout)

  const [pendingEmergencies, setPendingEmergencies] = useState(0)

  const loadPendingEmergencies = async () => {
    try {
      const data: any = await api.emergency.list({ status: 'pending' })
      const list = Array.isArray(data) ? data : (data?.data || [])
      setPendingEmergencies(list.length)
    } catch (error) {
      console.error('加载紧急呼叫数量失败:', error)
    }
  }

  useEffect(() => {
    loadPendingEmergencies()
    const interval = setInterval(() => {
      loadPendingEmergencies()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const userMenu = {
    items: [
      { key: '1', label: `${roleNameMap[currentUser?.role || '']}：${currentUser?.name}` },
      { type: 'divider' as const },
      { key: '2', icon: <LogoutOutlined />, label: '退出登录', onClick: handleLogout }
    ]
  }

  const selectedKey = ['/elderly/register', '/elderly'].includes(location.pathname) 
    ? '/elderly' 
    : ['/orders/create', '/orders'].includes(location.pathname)
    ? '/orders'
    : ['/activities/create', '/activities/gifts', '/activities'].includes(location.pathname)
    ? '/activities'
    : location.pathname

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="dark">
        <div className="h-16 flex items-center justify-center text-white text-lg font-bold border-b border-gray-700">
          {collapsed ? '养老' : '智慧养老平台'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          defaultOpenKeys={['/elderly-group', '/orders-group', '/activities-group']}
          items={currentUser ? getMenuItems(currentUser.role) : []}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="bg-white px-6 flex items-center justify-between shadow-sm" style={{ padding: '0 24px' }}>
          <div className="text-lg font-semibold text-gray-700">
            智慧养老综合服务平台
          </div>
          <Space size="large">
            <Badge count={pendingEmergencies} offset={[-2, 2]}>
              <BellOutlined className="text-xl text-gray-600 cursor-pointer hover:text-blue-500" onClick={() => navigate('/emergency')} />
            </Badge>
            <Dropdown menu={userMenu} placement="bottomRight">
              <div className="flex items-center cursor-pointer hover:bg-gray-50 px-3 py-1 rounded">
                <Avatar icon={<UserOutlined />} className="mr-2" />
                <span className="text-gray-700">{currentUser?.name}</span>
              </div>
            </Dropdown>
          </Space>
        </Header>
        <Content className="m-6">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
