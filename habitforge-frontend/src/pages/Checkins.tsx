import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  List,
  Row,
  Space,
  Statistic,
  Tag,
  Typography
} from 'antd'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { HabitStats, MonthCheckins, StreakTopItem } from '@/types'
import { apiHabitStats, apiMonthCheckins, apiTopStreaks } from '@/api'
import MonthHeatmap from '@/components/MonthHeatmap'
import { categoryEmoji } from '@/utils/format'

const MEDALS = ['🥇', '🥈', '🥉']

export default function Checkins() {
  const navigate = useNavigate()
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'))
  const [data, setData] = useState<MonthCheckins | null>(null)
  const [stats, setStats] = useState<HabitStats | null>(null)
  const [top, setTop] = useState<StreakTopItem[]>([])
  const [loading, setLoading] = useState(true)

  const loadMonth = useCallback(async (m: string) => {
    const d = await apiMonthCheckins(m)
    setData(d)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, t] = await Promise.all([apiHabitStats(), apiTopStreaks(10)])
      setStats(s)
      setTop(t.filter((x) => x.currentStreak > 0 || x.longestStreak > 0))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void loadMonth(month)
  }, [month, loadMonth])

  const shiftMonth = (delta: number) => {
    setMonth((m) => dayjs(`${m}-01`).add(delta, 'month').format('YYYY-MM'))
  }

  const isCurrentMonth = month === dayjs().format('YYYY-MM')

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">打卡记录</h1>
          <p className="page-sub">看见积累，才有继续的理由</p>
        </div>
        <Button onClick={() => navigate('/habits')}>管理习惯</Button>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={8}>
          <Card size="small">
            <Statistic title="本月打卡" value={data?.total ?? '-'} suffix="次" />
          </Card>
        </Col>
        <Col xs={8}>
          <Card size="small">
            <Statistic title="本月完成率" value={stats?.monthCompletionRate ?? '-'} suffix="%" />
          </Card>
        </Col>
        <Col xs={8}>
          <Card size="small">
            <Statistic title="最长纪录" value={stats?.longestStreakOverall ?? '-'} suffix="天" />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <Card
            size="small"
            title={
              <Space>
                <Button size="small" icon={<LeftOutlined />} onClick={() => shiftMonth(-1)} />
                <span>{dayjs(`${month}-01`).format('YYYY 年 M 月')}</span>
                <Button
                  size="small"
                  icon={<RightOutlined />}
                  onClick={() => shiftMonth(1)}
                  disabled={isCurrentMonth}
                />
                {!isCurrentMonth && (
                  <Button size="small" type="link" onClick={() => setMonth(dayjs().format('YYYY-MM'))}>
                    回到本月
                  </Button>
                )}
              </Space>
            }
          >
            <MonthHeatmap month={month} dates={data?.dates ?? []} />
            <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
              本月共打卡 <b>{data?.total ?? 0}</b> 天（同一天多个习惯只计一次）
            </Typography.Paragraph>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card size="small" title="习惯排行（按当前连续）" style={{ marginBottom: 16 }}>
            {top.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无排行，先去打卡吧" />
            ) : (
              <List
                loading={loading}
                dataSource={top}
                renderItem={(item, i) => (
                  <List.Item
                    style={{ cursor: 'pointer', paddingInline: 0 }}
                    onClick={() => navigate(`/habits/${item.habitId}`)}
                  >
                    <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                      <Space size={8}>
                        <span style={{ width: 24, display: 'inline-block' }}>
                          {MEDALS[i] ?? `${i + 1}.`}
                        </span>
                        <span>
                          {categoryEmoji[item.category] ?? '✨'} {item.name}
                        </span>
                        <Tag bordered={false} style={{ fontSize: 11 }}>
                          {item.frequencyType === 'WEEKLY_COUNT' ? '周链' : '天链'}
                        </Tag>
                      </Space>
                      <span className="streak-num">{item.currentStreak}</span>
                    </Space>
                  </List.Item>
                )}
              />
            )}
          </Card>

          {stats && (
            <Card size="small" title="总览">
              <Descriptions column={1} size="small" colon={false}>
                <Descriptions.Item label="累计打卡">{stats.totalCheckins} 次</Descriptions.Item>
                <Descriptions.Item label="进行中习惯">
                  {stats.activeHabits} / {stats.totalHabits}
                </Descriptions.Item>
                <Descriptions.Item label="当前最高连续">{stats.currentStreakMax} 天</Descriptions.Item>
                <Descriptions.Item label="本月应打卡">{stats.monthScheduled} 次</Descriptions.Item>
              </Descriptions>
            </Card>
          )}
        </Col>
      </Row>
    </div>
  )
}
