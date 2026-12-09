import { Button, Card, Space, Tag, Typography } from 'antd'
import { CheckOutlined, FireOutlined, RightOutlined } from '@ant-design/icons'
import type { Habit } from '@/types'
import { categoryColor, categoryLabel, frequencyLabel } from '@/utils/format'

interface Props {
  habit: Habit
  /** 是否展示打卡按钮 */
  checkable?: boolean
  loading?: boolean
  onCheck?: (habit: Habit) => void
  onOpen?: (habit: Habit) => void
  /** 卡片底部附加内容（今日看板用来放「记心得」入口） */
  footer?: React.ReactNode
}

export default function HabitCard({ habit, checkable, loading, onCheck, onOpen, footer }: Props) {
  const done = Boolean(habit.checkedToday)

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
            <Tag color={categoryColor[habit.category]} bordered={false}>
              {categoryLabel[habit.category]}
            </Tag>
            {habit.habitType === 'BAD' && (
              <Tag color="volcano" bordered={false}>
                戒断
              </Tag>
            )}
            {!habit.isActive && (
              <Tag bordered={false}>已归档</Tag>
            )}
          </Space>

          <div style={{ marginTop: 6, fontSize: 12 }} className="muted">
            <Space size={12} wrap>
              <span>{frequencyLabel(habit.frequencyType, habit.frequencyDays, habit.frequencyTarget)}</span>
              {habit.execTime && <span>⏰ {habit.execTime}</span>}
              {habit.execPlace && <span>📍 {habit.execPlace}</span>}
              <span>
                <FireOutlined style={{ color: '#ff5722' }} />{' '}
                <span className="streak-num">{habit.currentStreak ?? 0}</span> 天
              </span>
            </Space>
          </div>

          {habit.twoMinuteVersion && (
            <div style={{ marginTop: 6, fontSize: 12 }} className="muted">
              微习惯：{habit.twoMinuteVersion}
            </div>
          )}
        </div>

        {checkable && (
          <Button
            type={done ? 'default' : 'primary'}
            shape="circle"
            size="large"
            loading={loading}
            disabled={done}
            icon={done ? <CheckOutlined /> : undefined}
            onClick={(e) => {
              e.stopPropagation()
              onCheck?.(habit)
            }}
            style={done ? { borderColor: '#52c41a', color: '#52c41a' } : undefined}
            aria-label={done ? '今日已打卡' : '打卡'}
          />
        )}

        {!checkable && onOpen && (
          <RightOutlined style={{ color: '#c9cdd4', fontSize: 12, marginTop: 6 }} />
        )}
      </div>

      {footer && <div style={{ marginTop: 10 }}>{footer}</div>}
    </Card>
  )
}
