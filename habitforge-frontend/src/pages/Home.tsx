import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Typography
} from 'antd'
import { FireOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { BadHabitLogResult, Habit, HabitVariant, JournalDetail, PomodoroStats, Reflection } from '@/types'
import {
  apiCheckin,
  apiReflectionsByJournal,
  apiTodayHabits,
  apiTodayJournal
} from '@/api'
import HabitCard from '@/components/HabitCard'
import ReflectionModal from '@/components/ReflectionModal'
import VariantPickerModal from '@/components/VariantPickerModal'
import BadHabitLogModal from '@/components/BadHabitLogModal'
import PomodoroModal from '@/components/PomodoroModal'
import { useAuth } from '@/auth/AuthContext'
import { greeting, todayStr, weekdayCn } from '@/utils/date'
import { moodEmoji } from '@/utils/format'

const TIPS = [
  '两分钟规则：新习惯开始时不应超过两分钟 —— 「读一页书」也可以！',
  '绝不错过两次：错过一天没关系，但绝不连续错过两天。',
  '习惯叠加：继[当前习惯]之后，我将[新习惯]。',
  '让习惯简便易行：把健身服提前放在床头。',
  '每天进步 1%，一年后你将进步 37 倍。',
  '目标不是读一本书，而是成为读者。'
]

export default function Home() {
  const navigate = useNavigate()
  const { user, addPoints } = useAuth()
  const { message } = App.useApp()

  const [loading, setLoading] = useState(true)
  const [habits, setHabits] = useState<Habit[]>([])
  const [journal, setJournal] = useState<JournalDetail | null>(null)
  const [reflections, setReflections] = useState<Reflection[]>([])
  const [checkingId, setCheckingId] = useState<string>('')
  const [tipIndex, setTipIndex] = useState(() => dayjs().day() % TIPS.length)

  const [editorHabit, setEditorHabit] = useState<Habit | null>(null)
  const [editorReflection, setEditorReflection] = useState<Reflection | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)

  // 版本选择（好习惯拆分版本后当天选一个版本打卡）
  const [variantHabit, setVariantHabit] = useState<Habit | null>(null)
  const [checkingVariantKey, setCheckingVariantKey] = useState('')
  // 戒断习惯：每日出现记录 / 番茄计时弹窗
  const [badLogHabit, setBadLogHabit] = useState<Habit | null>(null)
  const [pomodoroHabit, setPomodoroHabit] = useState<Habit | null>(null)

  const loadJournal = useCallback(async () => {
    const j = await apiTodayJournal(todayStr()).catch(() => null)
    setJournal(j)
    setReflections(j ? await apiReflectionsByJournal(j.id).catch(() => []) : [])
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [hs] = await Promise.all([apiTodayHabits(), loadJournal()])
      setHabits(hs)
    } finally {
      setLoading(false)
    }
  }, [loadJournal])

  useEffect(() => {
    void load()
  }, [load])

  const doneCount = habits.filter((h) => h.checkedToday).length
  const totalCount = habits.length
  const progress = totalCount ? Math.round((doneCount / totalCount) * 100) : 0
  const totalStreak = habits.reduce((s, h) => s + (h.currentStreak || 0), 0)

  const reflectionOf = (habitId: string) => reflections.find((r) => r.habitId === habitId) ?? null

  /** 静默刷新今日习惯（番茄开始/完成/放弃后更新卡片上的数量与专注状态） */
  const refreshHabits = useCallback(async () => {
    const hs = await apiTodayHabits().catch(() => null)
    if (hs) setHabits(hs)
  }, [])

  const doCheckin = async (habit: Habit, variant?: HabitVariant) => {
    const variants = habit.variants ?? []
    // 拆分了版本的习惯：先弹出选择框，让用户选今天实际完成的版本
    if (!variant && habit.habitType !== 'BAD' && variants.length > 0) {
      setVariantHabit(habit)
      return
    }
    setCheckingId(habit.id)
    if (variant) setCheckingVariantKey(variant.id ?? variant.name)
    try {
      const res = await apiCheckin({
        habitId: habit.id,
        checkDate: todayStr(),
        variantId: variant?.id ?? undefined
      })
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habit.id
            ? {
                ...h,
                checkedToday: true,
                currentStreak: res.streak.currentStreak,
                longestStreak: res.streak.longestStreak,
                missedYesterday: false,
                todayVariantName: res.checkin.variantName
              }
            : h
        )
      )
      if (variant) setVariantHabit(null)
      addPoints(res.pointsEarned)
      const variantText = res.checkin.variantName ? ` · ${res.checkin.variantName}` : ''
      const extra = res.newAchievements.length ? `｜🎉 解锁：${res.newAchievements.join('、')}` : ''
      message.success(
        `打卡成功 🔥 连续 ${res.streak.currentStreak} 天${variantText} · +${res.pointsEarned} 积分${extra}`
      )
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setCheckingId('')
      setCheckingVariantKey('')
    }
  }

  const handleBadLogSaved = (habitId: string, res: BadHabitLogResult) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? {
              ...h,
              todayBadCount: res.count,
              todayBadTimes: res.times,
              checkedToday: res.checked,
              currentStreak: res.currentStreak,
              longestStreak: res.longestStreak,
              missedYesterday: res.checked ? false : h.missedYesterday
            }
          : h
      )
    )
    if (res.pointsDelta) addPoints(res.pointsDelta)
  }

  const handlePomodoroStats = (habitId: string, st: PomodoroStats) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? { ...h, pomodoroTodayCount: st.todayCompleted, pomodoroTotalCount: st.totalCompleted }
          : h
      )
    )
    void refreshHabits()
  }

  const openReflection = (habit: Habit) => {
    setEditorHabit(habit)
    setEditorReflection(reflectionOf(habit.id))
    setEditorOpen(true)
  }

  const goJournal = () => {
    if (journal) navigate(`/journals/${journal.id}`)
    else navigate('/journals/new')
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {greeting()}，{user?.username ?? '朋友'}
          </h1>
          <p className="page-sub">
            {dayjs().format('M月D日')} {weekdayCn(dayjs())} · 今天也要为自己投票
          </p>
        </div>
        <Tag color="orange" variant="filled" style={{ fontSize: 13, padding: '4px 12px', alignSelf: 'flex-start' }}>
          Lv.{user?.level ?? 1}
        </Tag>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="今日完成"
              value={doneCount}
              suffix={`/ ${totalCount}`}
              styles={{ value: { fontSize: 22 } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="今日连续总和"
              value={totalStreak}
              suffix="天"
              prefix={<FireOutlined style={{ color: '#ff5722' }} />}
              styles={{ value: { fontSize: 22 } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="累计积分" value={user?.points ?? 0} styles={{ value: { fontSize: 22 } }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="今日记录"
              value={journal ? '已写' : '未写'}
              styles={{ value: { fontSize: 22, color: journal ? '#52c41a' : undefined } }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Typography.Text strong>今日进度</Typography.Text>
              <Typography.Text type="secondary">
                {doneCount}/{totalCount} · {progress}%
              </Typography.Text>
            </Space>
            <Progress percent={progress} showInfo={false} strokeColor="#ff7a00" style={{ marginTop: 12 }} />
            {totalCount > 0 && doneCount === totalCount && (
              <Typography.Text type="success" style={{ fontSize: 13 }}>
                今天全部完成！你正在为想成为的人投票。
              </Typography.Text>
            )}
          </Card>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Typography.Text strong style={{ fontSize: 15 }}>
              今日待打卡（{totalCount}）
            </Typography.Text>
            <Button size="small" icon={<PlusOutlined />} onClick={() => navigate('/habits/new')}>
              新建习惯
            </Button>
          </div>

          {loading ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : habits.length === 0 ? (
            <Card>
              <Empty description="今天没有安排的习惯">
                <Button type="primary" onClick={() => navigate('/habits/new')}>
                  去创建一个
                </Button>
              </Empty>
            </Card>
          ) : (
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              {habits.map((h) => {
                const r = reflectionOf(h.id)
                const hint = r
                  ? '已记录心得 · 查看 / 编辑'
                  : h.checkedToday
                    ? '记录心得 · 为什么今天能做到？'
                    : '为什么没完成？记一笔'
                return (
                  <HabitCard
                    key={h.id}
                    habit={h}
                    checkable
                    loading={checkingId === h.id}
                    onOpen={() => navigate(`/habits/${h.id}`)}
                    onCheck={(habit) => void doCheckin(habit)}
                    onLogBad={(habit) => setBadLogHabit(habit)}
                    onPomodoro={(habit) => setPomodoroHabit(habit)}
                    footer={
                      <div
                        onClick={(e) => {
                          e.stopPropagation()
                          openReflection(h)
                        }}
                        style={{
                          cursor: 'pointer',
                          textAlign: 'center',
                          padding: '6px 0',
                          fontSize: 12,
                          color: '#ff7a00',
                          background: 'rgba(255,122,0,0.06)',
                          borderRadius: 8
                        }}
                      >
                        {hint}
                      </div>
                    }
                  />
                )
              })}
            </Space>
          )}
        </Col>

        <Col xs={24} lg={8}>
          <Card
            size="small"
            title="📔 今日记录"
            extra={<a onClick={goJournal}>{journal ? '查看 ›' : '去记录 ›'}</a>}
            style={{ marginBottom: 16 }}
          >
            {journal ? (
              <Space orientation="vertical" size={4} style={{ width: '100%' }}>
                <Space size={6}>
                  {journal.mood ? <span style={{ fontSize: 16 }}>{moodEmoji(journal.mood)}</span> : null}
                  <Typography.Text strong>{journal.title || '今天的记录'}</Typography.Text>
                </Space>
                <Typography.Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ margin: 0, fontSize: 13 }}>
                  {journal.content || '已写下今天，继续补充心得吧'}
                </Typography.Paragraph>
              </Space>
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                打卡之后，写下一天的记录与心得吧
              </Typography.Text>
            )}
          </Card>

          <Card
            size="small"
            title="💡 今日建议"
            extra={
              <a onClick={() => setTipIndex((i) => (i + 1) % TIPS.length)}>换一条 ›</a>
            }
          >
            <Typography.Paragraph style={{ margin: 0, fontSize: 13, lineHeight: 1.8 }} type="secondary">
              {TIPS[tipIndex]}
            </Typography.Paragraph>
          </Card>
        </Col>
      </Row>

      <ReflectionModal
        open={editorOpen}
        habit={editorHabit}
        reflection={editorReflection}
        onClose={() => setEditorOpen(false)}
        onSaved={() => void loadJournal()}
      />

      <VariantPickerModal
        open={Boolean(variantHabit)}
        habit={variantHabit}
        loadingVariantId={checkingVariantKey}
        onClose={() => {
          if (!checkingVariantKey) setVariantHabit(null)
        }}
        onPick={(habit, variant) => void doCheckin(habit, variant)}
      />

      <BadHabitLogModal
        open={Boolean(badLogHabit)}
        habit={badLogHabit}
        onClose={() => setBadLogHabit(null)}
        onSaved={handleBadLogSaved}
      />

      <PomodoroModal
        open={Boolean(pomodoroHabit)}
        habit={pomodoroHabit}
        onClose={() => setPomodoroHabit(null)}
        onStatsChange={handlePomodoroStats}
      />
    </div>
  )
}
