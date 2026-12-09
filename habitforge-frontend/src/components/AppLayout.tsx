import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Avatar, Dropdown, Layout, Menu, Space, Tag, Typography } from 'antd'
import {
  BookOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  LogoutOutlined,
  SettingOutlined,
  SmileOutlined,
  UnorderedListOutlined
} from '@ant-design/icons'
import { useAuth } from '@/auth/AuthContext'

const { Sider, Header, Content } = Layout

const MENU = [
  { key: '/', icon: <DashboardOutlined />, label: '今日看板' },
  { key: '/habits', icon: <UnorderedListOutlined />, label: '习惯管理' },
  { key: '/checkins', icon: <CheckSquareOutlined />, label: '打卡记录' },
  { key: '/journals', icon: <BookOutlined />, label: '今日记录' },
  { key: '/profile', icon: <SmileOutlined />, label: '我的' }
]

/** 二级页面高亮归属的一级菜单 */
function resolveSelectedKey(pathname: string): string {
  if (pathname === '/') return '/'
  if (pathname.startsWith('/habits')) return '/habits'
  if (pathname.startsWith('/checkins')) return '/checkins'
  if (pathname.startsWith('/journals')) return '/journals'
  if (pathname.startsWith('/profile')) return '/profile'
  return '/'
}

export default function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="light"
        width={216}
        style={{ borderRight: '1px solid #f0f0f0' }}
      >
        <div className="app-logo">
          <span className="app-logo__mark">HF</span>
          {!collapsed && (
            <span className="app-logo__text">
              HabitForge
              <small>习惯锻造</small>
            </span>
          )}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[resolveSelectedKey(location.pathname)]}
          items={MENU}
          onClick={({ key }) => navigate(key)}
          style={{ borderInlineEnd: 'none' }}
        />
      </Sider>

      <Layout>
        <Header className="app-header">
          <Typography.Text type="secondary">
            {user ? `${user.username} · Lv.${user.level}` : ''}
          </Typography.Text>
          <Space size={16}>
            <Tag color="orange" bordered={false}>
              ⭐ {user?.points ?? 0} 积分
            </Tag>
            <Dropdown
              menu={{
                items: [
                  { key: 'profile', icon: <SettingOutlined />, label: '个人设置' },
                  { type: 'divider' },
                  { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true }
                ],
                onClick: async ({ key }) => {
                  if (key === 'profile') navigate('/profile')
                  if (key === 'logout') {
                    await logout()
                    navigate('/login', { replace: true })
                  }
                }
              }}
            >
              <Space style={{ cursor: 'pointer' }}>
                <Avatar style={{ backgroundColor: '#ff7a00' }}>
                  {user?.username?.slice(0, 1).toUpperCase() ?? 'U'}
                </Avatar>
                <span>{user?.username ?? '未登录'}</span>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content className="app-content">
          <div className="app-content__inner">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  )
}
