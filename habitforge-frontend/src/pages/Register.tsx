import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { App, Button, Card, Form, Input, Typography } from 'antd'
import { LockOutlined, MailOutlined, RocketOutlined, UserOutlined } from '@ant-design/icons'
import type { RegisterRequest } from '@/types'
import { useAuth } from '@/auth/AuthContext'

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const { message } = App.useApp()
  const [loading, setLoading] = useState(false)

  const onFinish = async (values: RegisterRequest) => {
    setLoading(true)
    try {
      await register(values)
      message.success('注册成功，开始锻造习惯吧')
      navigate('/', { replace: true })
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <Card className="auth-card" variant="borderless">
        <div className="auth-brand">
          <span className="app-logo__mark">HF</span>
          <div>
            <div className="auth-brand__name">创建账号</div>
            <div className="auth-brand__sub">先想清楚你要成为谁</div>
          </div>
        </div>

        <Form<RegisterRequest> layout="vertical" size="large" onFinish={onFinish} requiredMark={false}>
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, max: 20, message: '用户名长度 3-20 位' }
            ]}
          >
            <Input prefix={<UserOutlined />} placeholder="用户名" autoComplete="username" />
          </Form.Item>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '邮箱格式不正确' }
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="邮箱" autoComplete="email" />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少 6 位' }
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="密码" autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="identityGoal" label="身份目标（可选）">
            <Input prefix={<RocketOutlined />} placeholder="例如：一个每天读书的人" maxLength={100} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading} style={{ marginTop: 8 }}>
            注册
          </Button>
        </Form>

        <Typography.Paragraph className="auth-foot" type="secondary">
          已有账号？<Link to="/login">去登录</Link>
        </Typography.Paragraph>
      </Card>
    </div>
  )
}
