import { useState, useEffect } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useStore } from './store'
import { api, getAuthToken, setAuthToken } from './api'
import MainLayout from './layouts/MainLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import ElderlyList from './pages/elderly/ElderlyList'
import ElderlyRegister from './pages/elderly/ElderlyRegister'
import ElderlyDetail from './pages/elderly/ElderlyDetail'
import OrderList from './pages/orders/OrderList'
import OrderCreate from './pages/orders/OrderCreate'
import HealthMonitor from './pages/health/HealthMonitor'
import EmergencyCalls from './pages/emergency/EmergencyCalls'
import ActivityList from './pages/activities/ActivityList'
import ActivityCreate from './pages/activities/ActivityCreate'
import GiftShop from './pages/activities/GiftShop'
import Payments from './pages/payments/Payments'
import Reports from './pages/reports/Reports'
import SystemConfig from './pages/system/SystemConfig'
import CaregiverList from './pages/caregivers/CaregiverList'

const RoleBasedRoute = ({ children, allowedRoles }: { children: JSX.Element, allowedRoles: string[] }) => {
  const currentUser = useStore(state => state.currentUser)
  if (!currentUser) return <Navigate to="/login" replace />
  if (!allowedRoles.includes(currentUser.role) && currentUser.role !== 'admin') {
    return <Navigate to="/403" replace />
  }
  return children
}

function App() {
  const currentUser = useStore(state => state.currentUser)
  const logout = useStore(state => state.logout)
  const setCurrentUser = useStore(state => (state as any).currentUser)
  const [authChecking, setAuthChecking] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    const checkAuth = async () => {
      const token = getAuthToken()
      if (!token) {
        setAuthChecking(false)
        return
      }

      try {
        const result: any = await api.auth.verifyToken()
        if (result && result.valid && result.user) {
          const store = useStore.getState() as any
          if (!store.currentUser) {
            localStorage.setItem('currentUser', JSON.stringify(result.user))
            useStore.setState({ currentUser: result.user })
          }
        } else {
          setAuthToken(null)
          localStorage.removeItem('currentUser')
          useStore.setState({ currentUser: null })
        }
      } catch (error) {
        console.error('Token 验证失败:', error)
        setAuthToken(null)
        localStorage.removeItem('currentUser')
        useStore.setState({ currentUser: null })
      } finally {
        setAuthChecking(false)
      }
    }

    checkAuth()
  }, [navigate])

  if (authChecking) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">正在验证登录状态...</p>
        </div>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/403" element={
        <div className="flex items-center justify-center h-screen bg-gray-50">
          <div className="text-center">
            <h1 className="text-6xl font-bold text-gray-300">403</h1>
            <p className="text-xl text-gray-600 mt-4">您没有权限访问此页面</p>
          </div>
        </div>
      } />
      
      {currentUser ? (
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          
          <Route path="elderly">
            <Route index element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'social_worker', 'family']}>
                <ElderlyList />
              </RoleBasedRoute>
            } />
            <Route path="register" element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'social_worker']}>
                <ElderlyRegister />
              </RoleBasedRoute>
            } />
            <Route path=":id" element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'social_worker', 'family', 'caregiver']}>
                <ElderlyDetail />
              </RoleBasedRoute>
            } />
          </Route>

          <Route path="caregivers" element={
            <RoleBasedRoute allowedRoles={['admin', 'supervisor']}>
              <CaregiverList />
            </RoleBasedRoute>
          } />
          
          <Route path="orders">
            <Route index element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'caregiver', 'family']}>
                <OrderList />
              </RoleBasedRoute>
            } />
            <Route path="create" element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'family']}>
                <OrderCreate />
              </RoleBasedRoute>
            } />
          </Route>

          <Route path="health" element={
            <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'family', 'caregiver']}>
              <HealthMonitor />
            </RoleBasedRoute>
          } />

          <Route path="emergency" element={
            <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'caregiver', 'family']}>
              <EmergencyCalls />
            </RoleBasedRoute>
          } />

          <Route path="activities">
            <Route index element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'social_worker', 'family']}>
                <ActivityList />
              </RoleBasedRoute>
            } />
            <Route path="create" element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'social_worker']}>
                <ActivityCreate />
              </RoleBasedRoute>
            } />
            <Route path="gifts" element={
              <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'social_worker', 'family']}>
                <GiftShop />
              </RoleBasedRoute>
            } />
          </Route>

          <Route path="payments" element={
            <RoleBasedRoute allowedRoles={['admin', 'supervisor', 'family']}>
              <Payments />
            </RoleBasedRoute>
          } />

          <Route path="reports" element={
            <RoleBasedRoute allowedRoles={['admin', 'supervisor']}>
              <Reports />
            </RoleBasedRoute>
          } />

          <Route path="system" element={
            <RoleBasedRoute allowedRoles={['admin']}>
              <SystemConfig />
            </RoleBasedRoute>
          } />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/login" replace />} />
      )}
      
      <Route path="*" element={<Navigate to={currentUser ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}

export default App
