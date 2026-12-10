import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  App,
  Avatar,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Form,
  Input,
  Row,
  Space,
  Statistic,
  Typography
} from 'antd'
import { LogoutOutlined } from '@ant-design/icons'
import type { IdentityUpdate } from '@/types'
import { apiUpdateProfile } from '@/api'
import { useAuth } from '@/auth/AuthContext'
import { fmtDate } from '@/utils/date'

export default function Profile() {
  const { user, logout, refreshMe } = useAuth()
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<IdentityUpdate>()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user) {
      form.setFieldsValue({ identityGoal: user.identityGoal, avatarUrl: user.avatarUrl })
    }
  }, [user, form])

  const onFinish = async (values: IdentityUpdate) => {
    setSaving(true)
    try {
      await apiUpdateProfile({
        identityGoal: values.identityGoal?.trim() || undefined,
        avatarUrl: values.avatarUrl?.trim() || undefined
      })
      await refreshMe()
      message.success('资料已更新')
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setSaving(false)
    }
  }

  if (!user) return null

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">我的</h1>
          <p className="page-sub">你是谁，比你做了什么更重要</p>
        </div>
        <Button
          danger
          icon={<LogoutOutlined />}
          onClick={async () => {
            await logout()
            navigate('/login', { replace: true })
          }}
        >
          退出登录
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card size="small" style={{ textAlign: 'center', paddingBlock: 8 }}>
            <Avatar
              size={72}
              src={user.avatarUrl || undefined}
              style={{ backgroundColor: '#ff7a00', fontSize: 28 }}
            >
              {user.username.slice(0, 1).toUpperCase()}
            </Avatar>
            <Typography.Title level={4} style={{ marginTop: 12, marginBottom: 4 }}>
              {user.username}
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>
              {user.email}
            </Typography.Text>
            <Divider style={{ marginBlock: 16 }} />
            <Row>
              <Col span={12}>
                <Statistic title="等级" value={user.level} prefix="Lv." styles={{ value: { fontSize: 20 } }} />
              </Col>
              <Col span={12}>
                <Statistic title="积分" value={user.points} />
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} md={16}>
          <Card size="small" title="身份目标" style={{ marginBottom: 16 }}>
            <Form<IdentityUpdate> form={form} layout="vertical" requiredMark={false} onFinish={onFinish}>
              <Form.Item name="identityGoal" label="你想成为谁">
                <Input.TextArea
                  placeholder="例如：一个每天读书、持续写作的人"
                  autoSize={{ minRows: 2, maxRows: 4 }}
                  maxLength={200}
                  showCount
                />
              </Form.Item>
              <Form.Item name="avatarUrl" label="头像地址（可选）">
                <Input placeholder="https://..." />
              </Form.Item>
              <Space>
                <Button type="primary" htmlType="submit" loading={saving}>
                  保存
                </Button>
                <Button onClick={() => form.resetFields()}>重置</Button>
              </Space>
            </Form>
          </Card>

          <Card size="small" title="账号信息">
            <Descriptions column={{ xs: 1, sm: 2 }} size="small" colon={false}>
              <Descriptions.Item label="用户 ID">{user.id}</Descriptions.Item>
              <Descriptions.Item label="注册时间">{fmtDate(user.createdAt)}</Descriptions.Item>
              <Descriptions.Item label="最近登录">{fmtDate(user.lastLoginAt)}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
