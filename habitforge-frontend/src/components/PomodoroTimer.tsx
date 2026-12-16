import { useCallback, useEffect, useRef, useState } from 'react'
import { App, Button, Popconfirm, Space, Tag, Typography } from 'antd'
import { ClockCircleOutlined } from '@ant-design/icons'
import type { Habit, PomodoroSession, PomodoroStats } from '@/types'
import {
  apiPomodoroAbandon,
  apiPomodoroActive,
  apiPomodoroComplete,
  apiPomodoroStart,
  apiPomodoroStats
} from '@/api'

interface Props {
  habit: Habit
  /** 开始/完成/放弃后回传统计，供父组件更新卡片数字 */
  onStatsChange?: (stats: PomodoroStats) => void
  onSessionChange?: (session: PomodoroSession | null) => void
}

const R = 52
const CIRC = 2 * Math.PI * R

/**
 * 番茄计时器（服务端会话 + 前端倒计时展示）。
 * - 默认时长取习惯设置（默认 25 分钟）
 * - 关闭弹窗/切后台不丢计时：会话存在服务端，下次打开自动恢复剩余时间
 * - 到点自动调用 complete，由服务端校验后计入「已完成番茄数」
 */
export default function PomodoroTimer({ habit, onStatsChange, onSessionChange }: Props) {
  const { message } = App.useApp()
  const defaultMinutes = habit.pomodoroMinutes || 25

  const [stats, setStats] = useState<PomodoroStats | null>(null)
  const [session, setSession] = useState<PomodoroSession | null>(null)
  const [otherHabitName, setOtherHabitName] = useState<string | null>(null)
  const [remaining, setRemaining] = useState(defaultMinutes * 60)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const deadlineRef = useRef(0)
  const completingRef = useRef(false)
  const statsCbRef = useRef(onStatsChange)
  const sessionCbRef = useRef(onSessionChange)
  statsCbRef.current = onStatsChange
  sessionCbRef.current = onSessionChange

  const applyStats = useCallback((st: PomodoroStats | null) => {
    if (!st) return
    setStats(st)
    statsCbRef.current?.(st)
  }, [])

  const loadState = useCallback(async () => {
    setLoading(true)
    try {
      // 先取 active 再取 stats：服务端 getActive 可能把到点未完成的番茄自动结算，后取 stats 才能包含它
      const active = await apiPomodoroActive().catch(() => null)
      const st = await apiPomodoroStats(habit.id).catch(() => null)
      applyStats(st)
      if (active && active.habitId === habit.id) {
        completingRef.current = false
        deadlineRef.current = Date.now() + Math.max(0, active.remainingSeconds) * 1000
        setSession(active)
        setRemaining(active.remainingSeconds)
        setOtherHabitName(null)
        sessionCbRef.current?.(active)
      } else {
        setSession(null)
        setRemaining((habit.pomodoroMinutes || 25) * 60)
        setOtherHabitName(active && active.habitId !== habit.id ? active.habitName || '其他习惯' : null)
        sessionCbRef.current?.(null)
      }
    } finally {
      setLoading(false)
    }
  }, [applyStats, habit.id, habit.pomodoroMinutes])

  useEffect(() => {
    void loadState()
  }, [loadState])

  const finish = useCallback(
    async (s: PomodoroSession) => {
      if (completingRef.current) return
      completingRef.current = true
      try {
        const st = await apiPomodoroComplete(s.id)
        applyStats(st)
        setSession(null)
        setRemaining((habit.pomodoroMinutes || 25) * 60)
        sessionCbRef.current?.(null)
        message.success(`🍅 番茄完成！「${habit.name}」今日已完成 ${st.todayCompleted} 个 · 累计 ${st.totalCompleted} 个`)
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(200)
        }
      } catch {
        // 会话可能已被放弃/结算：重新拉取状态，避免卡在 00:00
        completingRef.current = false
        void loadState()
      }
    },
    [applyStats, habit.name, habit.pomodoroMinutes, loadState, message]
  )

  useEffect(() => {
    if (!session) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))
      setRemaining(left)
      if (left <= 0) void finish(session)
    }
    tick()
    const timer = window.setInterval(tick, 500)
    return () => window.clearInterval(timer)
  }, [session, finish])

  const handleStart = async () => {
    setBusy(true)
    try {
      const s = await apiPomodoroStart(habit.id, habit.pomodoroMinutes || 25)
      completingRef.current = false
      deadlineRef.current = Date.now() + s.remainingSeconds * 1000
      setSession(s)
      setRemaining(s.remainingSeconds)
      setOtherHabitName(null)
      sessionCbRef.current?.(s)
      // 开始新番茄可能让上一个到点的番茄自动结算，刷新一下统计
      const st = await apiPomodoroStats(habit.id).catch(() => null)
      applyStats(st)
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setBusy(false)
    }
  }

  const handleAbandon = async () => {
    if (!session) return
    setBusy(true)
    try {
      const st = await apiPomodoroAbandon(session.id)
      applyStats(st)
      setSession(null)
      setRemaining(defaultMinutes * 60)
      sessionCbRef.current?.(null)
      message.info('已放弃本次番茄')
    } catch {
      void loadState()
    } finally {
      setBusy(false)
    }
  }

  const running = Boolean(session)
  const totalSeconds = (session?.durationMinutes || defaultMinutes) * 60
  const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, remaining / totalSeconds)) : 0
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0')
  const ss = String(remaining % 60).padStart(2, '0')

  return (
    <div className="hf-pomodoro">
      <div className="hf-timer">
        <svg viewBox="0 0 130 130" className="hf-timer__ring" aria-hidden>
          <circle cx="65" cy="65" r={R} fill="none" stroke="#f0f1f3" strokeWidth="9" />
          <circle
            cx="65"
            cy="65"
            r={R}
            fill="none"
            stroke="#ff7a00"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - progress)}
            transform="rotate(-90 65 65)"
            style={{ transition: 'stroke-dashoffset 0.5s linear' }}
          />
        </svg>
        <div className="hf-timer__center">
          <div className="hf-timer__time">
            {mm}:{ss}
          </div>
          <div className="hf-timer__label">{running ? '专注中' : `番茄 ${defaultMinutes} 分钟`}</div>
        </div>
      </div>

      <Space size={8} wrap style={{ justifyContent: 'center', width: '100%', marginTop: 10 }}>
        <Tag color="orange" variant="filled">
          今日 🍅 {stats?.todayCompleted ?? 0} 个
        </Tag>
        <Tag variant="filled">累计 {stats?.totalCompleted ?? 0} 个</Tag>
        <Tag variant="filled">专注 {stats?.totalMinutes ?? 0} 分钟</Tag>
      </Space>

      <div style={{ marginTop: 14 }}>
        {running ? (
          <Space orientation="vertical" style={{ width: '100%' }} size={8}>
            <Popconfirm
              title="放弃本次番茄？"
              description="已专注的时间不会计入完成次数。"
              okText="放弃"
              cancelText="继续专注"
              okButtonProps={{ danger: true }}
              onConfirm={() => void handleAbandon()}
            >
              <Button block danger loading={busy}>
                放弃本次番茄
              </Button>
            </Popconfirm>
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', textAlign: 'center' }}>
              可以关闭弹窗，计时会在后台继续；到点自动记为完成。
            </Typography.Text>
          </Space>
        ) : (
          <Button
            type="primary"
            block
            size="large"
            icon={<ClockCircleOutlined />}
            loading={busy || loading}
            onClick={() => void handleStart()}
          >
            开始番茄（{defaultMinutes} 分钟）
          </Button>
        )}
        {!running && otherHabitName && (
          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', textAlign: 'center', marginTop: 8 }}>
            「{otherHabitName}」还有一个进行中的番茄，开始新的将放弃它。
          </Typography.Text>
        )}
      </div>
    </div>
  )
}
