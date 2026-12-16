import { useEffect, useState } from 'react'
import { App, Button, Input, Modal, Space, Spin, Typography } from 'antd'
import { MinusOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { BadHabitLogResult, Habit } from '@/types'
import { apiBadHabitTrend, apiSaveBadHabitLog } from '@/api'
import { todayStr } from '@/utils/date'

interface Props {
  open: boolean
  habit: Habit | null
  onClose: () => void
  onSaved: (habitId: string, result: BadHabitLogResult) => void
}

const MAX_COUNT = 99

/** 把已有时间列表补齐到 count 长度（空位用 '' 占位，等待用户选时间） */
function fillTimes(count: number, existing: string[] = []): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => existing[i] ?? '')
}

/**
 * 戒断习惯每日记录弹窗：记录今天坏习惯出现次数 + 每次发生时间 + 备注。
 * 0 次 = 今天忍住了（自动计为打卡）；>0 次 = 出现（撤销当日打卡）。
 */
export default function BadHabitLogModal({ open, habit, onClose, onSaved }: Props) {
  const { message } = App.useApp()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [count, setCount] = useState(0)
  const [times, setTimes] = useState<string[]>([])
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open || !habit) return
    let alive = true
    // 先用卡片上的今日摘要初始化，避免打开时空白闪烁
    const initCount = habit.todayBadCount ?? 0
    setCount(initCount)
    setTimes(fillTimes(initCount, habit.todayBadTimes ?? []))
    setNote('')
    setLoading(true)
    apiBadHabitTrend(habit.id, 1)
      .then((trend) => {
        if (!alive) return
        const today = trend.daily[trend.daily.length - 1]
        if (today?.recorded) {
          setCount(today.count)
          setTimes(fillTimes(today.count, today.times))
          setNote(today.note ?? '')
        } else {
          setCount(0)
          setTimes([])
          setNote('')
        }
      })
      .catch(() => {
        /* 拉取失败时用已有摘要兜底 */
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
    // 只在打开/切换习惯时重新加载；保存后由父组件关闭弹窗
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, habit?.id])

  const changeCount = (next: number) => {
    const clamped = Math.max(0, Math.min(MAX_COUNT, next))
    setCount(clamped)
    setTimes((prev) => Array.from({ length: clamped }, (_, i) => prev[i] ?? ''))
  }

  const setTimeAt = (index: number, value: string) => {
    setTimes((prev) => prev.map((t, i) => (i === index ? value : t)))
  }

  const handleSave = async () => {
    if (!habit) return
    setSaving(true)
    try {
      const res = await apiSaveBadHabitLog(habit.id, {
        logDate: todayStr(),
        count,
        times: times.map((t) => t.trim()).filter(Boolean),
        note: note.trim() || undefined
      })
      onSaved(habit.id, res)
      if (res.count === 0) {
        const bonus = res.pointsDelta > 0 ? ` · +${res.pointsDelta} 积分` : ''
        message.success(`已记录：今天忍住了 🔥 连续 ${res.currentStreak} 天${bonus}`)
      } else {
        message.success(`已记录：今天出现 ${res.count} 次${res.pointsDelta < 0 ? ' · 今日打卡已撤销' : ''}`)
      }
      onClose()
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={`记录今日 · ${habit?.name ?? ''}`}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
      width={460}
      className="hf-sheet-modal"
      style={{ top: 32 }}
    >
      <Spin spinning={loading}>
        <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 12 }}>
          今天「{habit?.name}」出现了几次？<b>0 次 = 今天忍住了</b>，会记为连续戒断一天。
        </Typography.Paragraph>

        <div className="hf-count-stepper">
          <Button
            shape="circle"
            size="large"
            icon={<MinusOutlined />}
            onClick={() => changeCount(count - 1)}
            disabled={count <= 0}
            aria-label="减少一次"
          />
          <div className="hf-count-stepper__value">
            <span>{count}</span>
            <small>次</small>
          </div>
          <Button
            shape="circle"
            size="large"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => changeCount(count + 1)}
            disabled={count >= MAX_COUNT}
            aria-label="增加一次"
          />
        </div>

        {count === 0 ? (
          <div className="hf-bad-clean-hint">🌿 今天忍住了，真棒！保存后会为今天记一次有效打卡。</div>
        ) : (
          <>
            <div className="hf-field-label">发生时间（可选，最多 {count} 个）</div>
            <Space orientation="vertical" size={8} style={{ width: '100%' }}>
              {times.map((t, i) => (
                <div key={i} className="hf-time-row">
                  <span className="muted" style={{ fontSize: 12, width: 44, flexShrink: 0 }}>
                    第 {i + 1} 次
                  </span>
                  <input
                    type="time"
                    className="hf-native-time"
                    value={t}
                    onChange={(e) => setTimeAt(i, e.target.value)}
                    aria-label={`第 ${i + 1} 次发生时间`}
                  />
                  <Button size="small" onClick={() => setTimeAt(i, dayjs().format('HH:mm'))}>
                    现在
                  </Button>
                  {t ? (
                    <Button size="small" type="text" onClick={() => setTimeAt(i, '')}>
                      清除
                    </Button>
                  ) : null}
                </div>
              ))}
            </Space>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
              记录发生时间，可以帮你看到它最容易在什么时候出现。
            </div>
          </>
        )}

        <div className="hf-field-label" style={{ marginTop: 16 }}>
          备注（可选）
        </div>
        <Input.TextArea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="当时的诱因或情境，例如：加班后无聊、刷到推荐停不下来…"
          maxLength={200}
          showCount
          autoSize={{ minRows: 2, maxRows: 4 }}
        />

        <Button
          type="primary"
          block
          size="large"
          loading={saving || loading}
          onClick={() => void handleSave()}
          style={{ marginTop: 16 }}
        >
          保存记录
        </Button>
      </Spin>
    </Modal>
  )
}
