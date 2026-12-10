import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  List,
  Row,
  Space,
  Spin,
  Statistic,
  Tag,
  Timeline,
  Typography
} from 'antd'
import { EditOutlined } from '@ant-design/icons'
import type { CheckinRecord, Habit, Reflection } from '@/types'
import {
  apiCheckin,
  apiCheckinsByHabit,
  apiHabitDetail,
  apiReflectionsByHabit
} from '@/api'
import ReflectionModal from '@/components/ReflectionModal'
import { categoryColor, categoryLabel, feelingEmoji, frequencyLabel } from '@/utils/format'
import { todayStr } from '@/utils/date'

export default function HabitDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { message } = App.useApp()

  const [loading, setLoading] = useState(true)
  const [habit, setHabit] = useState<Habit | null>(null)
  const [checkins, setCheckins] = useState<CheckinRecord[]>([])
  const [reflections, setReflections] = useState<Reflection[]>([])
  const [checking, setChecking] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [h, cs, rs] = await Promise.all([
        apiHabitDetail(id),
        apiCheckinsByHabit(id).catch(() => []),
        apiReflectionsByHabit(id).catch(() => [])
      ])
      setHabit(h)
      setCheckins(cs)
      setReflections(rs)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const doCheckin = async () => {
    if (!habit) return
    setChecking(true)
    try {
      const res = await apiCheckin({ habitId: habit.id, checkDate: todayStr() })
      message.success(`打卡成功 🔥 连续 ${res.streak.currentStreak} 天 · +${res.pointsEarned} 积分`)
      void load()
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setChecking(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 320 }}>
        <Spin />
      </div>
    )
  }

  if (!habit) {
    return <Empty description="习惯不存在" />
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{habit.name}</h1>
          <Space size={6} wrap>
            <Tag color={categoryColor[habit.category]} variant="filled">
              {categoryLabel[habit.category]}
            </Tag>
            <Tag variant="filled">
              {frequencyLabel(habit.frequencyType, habit.frequencyDays, habit.frequencyTarget)}
            </Tag>
            {habit.habitType === 'BAD' && (
              <Tag color="volcano" variant="filled">
                戒断
              </Tag>
            )}
            {!habit.isActive && <Tag variant="filled">已归档</Tag>}
          </Space>
        </div>
        <Space>
          <Button icon={<EditOutlined />} onClick={() => navigate(`/habits/${habit.id}/edit`)}>
            编辑
          </Button>
          <Button onClick={() => navigate('/habits')}>返回列表</Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="当前连续" value={habit.currentStreak ?? 0} suffix="天" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="最长连续" value={habit.longestStreak ?? 0} suffix="天" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="本周已打卡" value={habit.weekCheckedCount ?? 0} suffix="次" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" style={{ height: '100%' }}>
            <Space orientation="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                block
                loading={checking}
                disabled={habit.checkedToday}
                onClick={() => void doCheckin()}
              >
                {habit.checkedToday ? '今日已打卡' : '立即打卡'}
              </Button>
              <Button block onClick={() => setEditorOpen(true)}>
                记录心得
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>

      <Card size="small" title="习惯信息" style={{ marginTop: 16 }}>
        <Descriptions column={{ xs: 1, md: 2 }} size="small" colon={false}>
          <Descriptions.Item label="身份标签">{habit.identityTag || '-'}</Descriptions.Item>
          <Descriptions.Item label="两分钟版本">{habit.twoMinuteVersion || '-'}</Descriptions.Item>
          <Descriptions.Item label="执行时间">{habit.execTime || '-'}</Descriptions.Item>
          <Descriptions.Item label="执行地点">{habit.execPlace || '-'}</Descriptions.Item>
          <Descriptions.Item label="习惯叠加" span={2}>
            {habit.stackAfter || '-'}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card size="small" title={`打卡记录（${checkins.length}）`}>
            {checkins.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有打卡记录" />
            ) : (
              <Timeline
                style={{ maxHeight: 420, overflowY: 'auto', paddingTop: 8 }}
                items={checkins.slice(0, 60).map((c) => ({
                  color: c.isCompleted ? 'green' : 'red',
                  children: (
                    <Space orientation="vertical" size={0}>
                      <Typography.Text strong>{c.checkDate}</Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {c.isCompleted ? '已完成' : '未完成'}
                        {c.note ? ` · ${c.note}` : ''}
                      </Typography.Text>
                    </Space>
                  )
                }))}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card size="small" title={`相关心得（${reflections.length}）`}>
            {reflections.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有记录心得" />
            ) : (
              <List
                style={{ maxHeight: 420, overflowY: 'auto' }}
                dataSource={reflections}
                renderItem={(r) => (
                  <List.Item
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/journals/${r.journalId}`)}
                  >
                    <Space orientation="vertical" size={4} style={{ width: '100%' }}>
                      <Space size={6} wrap>
                        <Tag color={r.result === 1 ? 'success' : 'error'} variant="filled">
                          {r.result === 1 ? '完成' : '未完成'}
                        </Tag>
                        {r.feeling ? <span>{feelingEmoji(r.feeling)}</span> : null}
                        {r.difficulty ? (
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            难度 {r.difficulty}/5
                          </Typography.Text>
                        ) : null}
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {r.journalDate ?? ''}
                        </Typography.Text>
                      </Space>
                      {r.reason && (
                        <Typography.Text style={{ fontSize: 13 }} ellipsis={{ tooltip: r.reason }}>
                          {r.reason}
                        </Typography.Text>
                      )}
                    </Space>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <ReflectionModal
        open={editorOpen}
        habit={habit}
        reflection={null}
        onClose={() => setEditorOpen(false)}
        onSaved={() => void load()}
      />
    </div>
  )
}
