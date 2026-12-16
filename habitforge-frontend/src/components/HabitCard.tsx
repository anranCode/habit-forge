import { Button, Card, Space, Tag, Typography } from 'antd'
import { CheckOutlined, EditOutlined, FireOutlined, RightOutlined } from '@ant-design/icons'
import type { Habit } from '@/types'
import { categoryColor, categoryLabel, frequencyLabel } from '@/utils/format'

interface Props {
  habit: Habit
  /** 是否展示打卡/记录按钮 */
  checkable?: boolean
  loading?: boolean
  onCheck?: (habit: Habit) => void
  onOpen?: (habit: Habit) => void
  /** 戒断习惯：打开「记录今日」弹窗 */
  onLogBad?: (habit: Habit) => void
  /** 开启番茄的学习习惯：打开番茄计时器 */
  onPomodoro?: (habit: Habit) => void
  /** 卡片底部附加内容（今日看板用来放「记心得」入口） */
  footer?: React.ReactNode
}

export default function HabitCard({ habit, checkable, loading, onCheck, onOpen, onLogBad, onPomodoro, footer }: Props) {
  const isBad = habit.habitType === 'BAD'
  const done = Boolean(habit.checkedToday)
  const variants = habit.variants ?? []
  const hasVariants = !isBad && variants.length > 0
  const pomodoroOn = !isBad && Boolean(habit.pomodoroEnabled) && habit.category === 'LEARNING'
  const badRecorded = habit.todayBadCount !== null && habit.todayBadCount !== undefined
  const badTimes = habit.todayBadTimes ?? []

  return (
    <Card
      size="small"
      variant="outlined"
      hoverable={Boolean(onOpen)}
      styles={{ body: { padding: 14 } }}
      onClick={() => onOpen?.(habit)}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Space size={6} wrap>
            <Typography.Text strong style={{ fontSize: 15 }}>
              {habit.name}
            </Typography.Text>
            <Tag color={categoryColor[habit.category]} variant="filled">
              {categoryLabel[habit.category]}
            </Tag>
            {isBad && (
              <Tag color="volcano" variant="filled">
                戒断
              </Tag>
            )}
            {!habit.isActive && <Tag variant="filled">已归档</Tag>}
          </Space>

          <div style={{ marginTop: 6, fontSize: 12 }} className="muted">
            <Space size={12} wrap>
              <span>{frequencyLabel(habit.frequencyType, habit.frequencyDays, habit.frequencyTarget)}</span>
              {habit.execTime && <span>⏰ {habit.execTime}</span>}
              {habit.execPlace && <span>📍 {habit.execPlace}</span>}
              <span>
                <FireOutlined style={{ color: '#ff5722' }} /> {isBad ? '连续戒断 ' : ''}
                <span className="streak-num">{habit.currentStreak ?? 0}</span> 天
              </span>
            </Space>
          </div>

          {/* 完成版本：当天完成任一版本都算打卡 */}
          {hasVariants && (
            <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {variants.map((v) => {
                const doneThis = done && habit.todayVariantName === v.name
                return (
                  <Tag
                    key={v.id ?? v.name}
                    color={doneThis ? 'success' : undefined}
                    variant={doneThis ? 'filled' : 'outlined'}
                    style={{ marginInlineEnd: 0 }}
                  >
                    {doneThis ? '✓ ' : ''}
                    {v.name}
                    {v.durationMinutes ? ` · ${v.durationMinutes}分钟` : ''}
                  </Tag>
                )
              })}
            </div>
          )}
          {done && hasVariants && habit.todayVariantName && (
            <div style={{ marginTop: 6, fontSize: 12, color: '#52c41a' }}>今日已完成：{habit.todayVariantName}</div>
          )}

          {/* 旧版两分钟字段兜底展示（未拆版本且未编辑过的历史习惯） */}
          {!isBad && !hasVariants && habit.twoMinuteVersion && (
            <div style={{ marginTop: 6, fontSize: 12 }} className="muted">
              微习惯：{habit.twoMinuteVersion}
            </div>
          )}

          {/* 戒断习惯：今日出现情况摘要 */}
          {isBad && (
            <div style={{ marginTop: 8, fontSize: 12 }}>
              {!badRecorded ? (
                <span className="muted">今天还没记录出现情况</span>
              ) : habit.todayBadCount === 0 ? (
                <Tag color="success" variant="filled" style={{ marginInlineEnd: 0 }}>
                  今日 0 次 · 忍住了
                </Tag>
              ) : (
                <Space size={6} wrap>
                  <Tag color="volcano" variant="filled" style={{ marginInlineEnd: 0 }}>
                    今日出现 {habit.todayBadCount} 次
                  </Tag>
                  {badTimes.length > 0 && <span className="muted">{badTimes.join('、')}</span>}
                </Space>
              )}
            </div>
          )}

          {/* 番茄：今日/累计完成数 */}
          {pomodoroOn && (
            <div style={{ marginTop: 6, fontSize: 12 }} className="muted">
              🍅 今日 {habit.pomodoroTodayCount ?? 0} 个 · 累计 {habit.pomodoroTotalCount ?? 0} 个
              {habit.pomodoroRunning && (
                <Tag color="orange" variant="filled" style={{ marginLeft: 6 }}>
                  专注中
                </Tag>
              )}
            </div>
          )}
        </div>

        {checkable && (
          <Space orientation="vertical" align="end" size={8}>
            {pomodoroOn && onPomodoro && (
              <Button
                shape="circle"
                size="large"
                onClick={(e) => {
                  e.stopPropagation()
                  onPomodoro(habit)
                }}
                aria-label="打开番茄计时器"
                title="番茄计时"
                style={
                  habit.pomodoroRunning
                    ? { borderColor: '#ff7a00', color: '#ff7a00', background: '#fff7e6' }
                    : undefined
                }
              >
                <span style={{ fontSize: 16, lineHeight: 1 }}>🍅</span>
              </Button>
            )}

            {isBad ? (
              <Button
                type={badRecorded ? 'default' : 'primary'}
                shape="round"
                icon={<EditOutlined />}
                onClick={(e) => {
                  e.stopPropagation()
                  onLogBad?.(habit)
                }}
              >
                {badRecorded ? '修改记录' : '记录今日'}
              </Button>
            ) : (
              <Button
                type={done ? 'default' : 'primary'}
                shape={hasVariants && !done ? 'round' : 'circle'}
                size={hasVariants && !done ? 'middle' : 'large'}
                loading={loading}
                disabled={done}
                icon={<CheckOutlined />}
                onClick={(e) => {
                  e.stopPropagation()
                  onCheck?.(habit)
                }}
                style={done ? { borderColor: '#52c41a', color: '#52c41a' } : undefined}
                aria-label={done ? '今日已打卡' : hasVariants ? '选择版本打卡' : '打卡'}
              >
                {hasVariants && !done ? '打卡' : null}
              </Button>
            )}
          </Space>
        )}

        {!checkable && onOpen && (
          <RightOutlined style={{ color: '#c9cdd4', fontSize: 12, marginTop: 6 }} />
        )}
      </div>

      {footer && <div style={{ marginTop: 10 }}>{footer}</div>}
    </Card>
  )
}
