import { Form, Input, Button, Card, message } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function Login() {
  const navigate = useNavigate()
  const login = useStore(state => state.login)
  const [form] = Form.useForm()

  const handleSubmit = async (values: { username: string; password: string }) => {
    const success = await login(values.username, values.password)
    if (success) {
      message.success('登录成功')
      navigate('/dashboard')
    } else {
      message.error('登录失败，请检查用户名和密码')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">智慧养老综合服务平台</h1>
          <p className="text-gray-500">请登录您的账户</p>
        </div>
        <Card className="shadow-lg">
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{ username: 'admin', password: '123456' }}
          >
            <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}>
              <Input prefix={<UserOutlined />} placeholder="请输入用户名" />
            </Form.Item>
            <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" block size="large">
                登录
              </Button>
            </Form.Item>
            <div className="text-center text-gray-400 text-sm">
              <p>请使用系统分配的账号密码登录</p>
            </div>
          </Form>
        </Card>
      </div>
    </div>
  )
}
