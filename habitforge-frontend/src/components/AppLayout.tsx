import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Avatar, Drawer, Dropdown, Layout, Menu, Space, Tag, Typography } from 'antd'
import {
  BookOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  LogoutOutlined,
  MenuOutlined,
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

/** 手机宽度下侧边栏会吃掉 216px，改成抽屉 */
function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  )
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)')
    const onChange = (e: MediaQueryListEvent) => setMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return mobile
}

export default function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const isMobile = useIsMobile()

  // 抽屉里点完菜单要自动收起，否则会盖住刚跳过去的页面
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const logo = (showText: boolean) => (
    <div className="app-logo">
      <span className="app-logo__mark">HF</span>
      {showText && (
        <span className="app-logo__text">
          HabitForge
          <small>习惯锻造</small>
        </span>
      )}
    </div>
  )

  const nav = (
    <Menu
      mode="inline"
      selectedKeys={[resolveSelectedKey(location.pathname)]}
      items={MENU}
      onClick={({ key }) => navigate(key)}
      style={{ borderInlineEnd: 'none' }}
    />
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {isMobile ? (
        <Drawer
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={216}
          closable={false}
          styles={{ body: { padding: 0 } }}
        >
          {logo(true)}
          {nav}
        </Drawer>
      ) : (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          theme="light"
          width={216}
          style={{ borderRight: '1px solid #f0f0f0' }}
        >
          {logo(!collapsed)}
          {nav}
        </Sider>
      )}

      <Layout>
        <Header className="app-header">
          {isMobile && (
            <MenuOutlined
              onClick={() => setDrawerOpen(true)}
              style={{ fontSize: 18, cursor: 'pointer', color: '#1f2329' }}
            />
          )}
          <div style={{ flex: 1 }} />
          <Space size={isMobile ? 8 : 16}>
            {!isMobile && (
              <Typography.Text type="secondary">
                {user ? `${user.username} · Lv.${user.level}` : ''}
              </Typography.Text>
            )}
            <Tag color="orange" bordered={false}>
              ⭐ {user?.points ?? 0}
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
                {!isMobile && <span>{user?.username ?? '未登录'}</span>}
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
