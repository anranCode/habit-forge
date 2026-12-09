import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { App, Button, Card, Form, Input, Modal, Typography } from 'antd'
import { LockOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons'
import type { LoginRequest } from '@/types'
import { useAuth } from '@/auth/AuthContext'
import { getApiBase, isNative, setApiBase } from '@/config/api'

export default function Login() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const { message } = App.useApp()
  const [loading, setLoading] = useState(false)
  const [serverOpen, setServerOpen] = useState(false)
  const [serverValue, setServerValue] = useState(() => getApiBase())

  const onFinish = async (values: LoginRequest) => {
    setLoading(true)
    try {
      await login(values)
      message.success('欢迎回来')
      navigate('/', { replace: true })
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setLoading(false)
    }
  }

  const saveServer = () => {
    setApiBase(serverValue)
    setServerValue(getApiBase())
    setServerOpen(false)
    message.success('服务器地址已保存')
  }

  return (
    <div className="auth-page">
      <Card className="auth-card" variant="borderless">
        <div className="auth-brand">
          <span className="app-logo__mark">HF</span>
          <div>
            <div className="auth-brand__name">HabitForge</div>
            <div className="auth-brand__sub">每天为想成为的人投一票</div>
          </div>
        </div>

        <Form<LoginRequest> layout="vertical" size="large" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input prefix={<UserOutlined />} placeholder="用户名" autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="密码" autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading} style={{ marginTop: 8 }}>
            登录
          </Button>
        </Form>

        <Typography.Paragraph className="auth-foot" type="secondary">
          还没有账号？<Link to="/register">立即注册</Link>
        </Typography.Paragraph>

        {isNative() && (
          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <Button
              type="link"
              size="small"
              icon={<SettingOutlined />}
              onClick={() => {
                setServerValue(getApiBase())
                setServerOpen(true)
              }}
            >
              服务器地址
            </Button>
          </div>
        )}
      </Card>

      <Modal
        title="后端服务器地址"
        open={serverOpen}
        onOk={saveServer}
        onCancel={() => setServerOpen(false)}
        okText="保存"
        cancelText="取消"
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          填后端 API 地址。只填 <code>192.168.1.5:8081</code> 也可以，会自动补全协议与 <code>/api/v1</code>。
        </Typography.Paragraph>
        <Input
          value={serverValue}
          onChange={(e) => setServerValue(e.target.value)}
          placeholder="http://192.168.1.5:8081/api/v1"
          autoComplete="off"
        />
      </Modal>
    </div>
  )
}
