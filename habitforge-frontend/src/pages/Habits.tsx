import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Col,
  Empty,
  Popconfirm,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import type { Habit, HabitStats } from '@/types'
import { apiDeleteHabit, apiHabitStats, apiListHabits } from '@/api'
import { categoryColor, categoryLabel, frequencyLabel } from '@/utils/format'

export default function Habits() {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [loading, setLoading] = useState(true)
  const [habits, setHabits] = useState<Habit[]>([])
  const [stats, setStats] = useState<HabitStats | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, s] = await Promise.all([apiListHabits(), apiHabitStats().catch(() => null)])
      setHabits(list)
      setStats(s)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleDelete = async (habit: Habit) => {
    try {
      await apiDeleteHabit(habit.id)
      message.success(`已删除「${habit.name}」`)
      void load()
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    }
  }

  const columns: ColumnsType<Habit> = [
    {
      title: '习惯',
      dataIndex: 'name',
      render: (_, r) => (
        <Space orientation="vertical" size={2}>
          <Space size={4} wrap>
            <Typography.Text strong>{r.name}</Typography.Text>
            {r.habitType === 'BAD' && (
              <Tag color="volcano" variant="filled">
                戒断
              </Tag>
            )}
            {Boolean(r.variants?.length) && (
              <Tag variant="filled">{r.variants!.length} 个版本</Tag>
            )}
            {r.pomodoroEnabled && (
              <Tag color="orange" variant="filled">
                🍅 累计 {r.pomodoroTotalCount ?? 0}
              </Tag>
            )}
            {!r.isActive && <Tag variant="filled">已归档</Tag>}
          </Space>
          {r.identityTag && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {r.identityTag}
            </Typography.Text>
          )}
        </Space>
      )
    },
    {
      title: '分类',
      dataIndex: 'category',
      width: 90,
      render: (c: Habit['category']) => (
        <Tag color={categoryColor[c]} variant="filled">
          {categoryLabel[c]}
        </Tag>
      )
    },
    {
      title: '频率',
      key: 'frequency',
      width: 130,
      render: (_, r) => frequencyLabel(r.frequencyType, r.frequencyDays, r.frequencyTarget)
    },
    {
      title: '连续',
      dataIndex: 'currentStreak',
      width: 90,
      sorter: (a, b) => (a.currentStreak ?? 0) - (b.currentStreak ?? 0),
      render: (v?: number) => <span className="streak-num">{v ?? 0} 天</span>
    },
    {
      title: '今日',
      key: 'today',
      width: 150,
      render: (_, r) => {
        if (r.habitType === 'BAD') {
          if (r.todayBadCount === null || r.todayBadCount === undefined) {
            return <Tag variant="filled">未记录</Tag>
          }
          return r.todayBadCount === 0 ? (
            <Tag color="success" variant="filled">
              0 次 · 忍住了
            </Tag>
          ) : (
            <Tag color="volcano" variant="filled">
              出现 {r.todayBadCount} 次
            </Tag>
          )
        }
        return r.checkedToday ? (
          <Tag color="success" variant="filled">
            {r.todayVariantName ? `✓ ${r.todayVariantName}` : '已打卡'}
          </Tag>
        ) : (
          <Tag variant="filled">未打卡</Tag>
        )
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, r) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Space size={4}>
            <Button type="link" size="small" onClick={() => navigate(`/habits/${r.id}`)}>
              详情
            </Button>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/habits/${r.id}/edit`)}
            >
              编辑
            </Button>
            <Popconfirm
              title="删除这个习惯？"
              description="删除后该习惯的历史打卡记录将不再展示。"
              okText="删除"
              okButtonProps={{ danger: true }}
              cancelText="取消"
              onConfirm={() => void handleDelete(r)}
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </Space>
        </div>
      )
    }
  ]

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">习惯管理</h1>
          <p className="page-sub">你管理什么，什么就会生长</p>
        </div>
        <Space wrap>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/habits/new?type=GOOD')}>
            培养好习惯
          </Button>
          <Button icon={<PlusOutlined />} onClick={() => navigate('/habits/new?type=BAD')}>
            戒断坏习惯
          </Button>
        </Space>
      </div>

      {stats && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="进行中习惯" value={stats.activeHabits} suffix={`/ ${stats.totalHabits}`} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="累计打卡" value={stats.totalCheckins} suffix="次" />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="本月完成率" value={stats.monthCompletionRate} suffix="%" />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="最长连续" value={stats.longestStreakOverall} suffix="天" />
            </Card>
          </Col>
        </Row>
      )}

      <Card size="small" styles={{ body: { padding: 0 } }}>
        <Table<Habit>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={habits}
          pagination={false}
          scroll={{ x: 760 }}
          locale={{ emptyText: <Empty description="还没有习惯，先创建一个吧" /> }}
          onRow={(r) => ({
            onClick: () => navigate(`/habits/${r.id}`),
            style: { cursor: 'pointer' }
          })}
        />
      </Card>
    </div>
  )
}
