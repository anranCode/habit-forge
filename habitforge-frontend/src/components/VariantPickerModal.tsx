import { Modal, Space, Tag, Typography } from 'antd'
import { RightOutlined } from '@ant-design/icons'
import type { Habit, HabitVariant } from '@/types'

interface Props {
  open: boolean
  habit: Habit | null
  /** 正在提交打卡的版本 id（或名称） */
  loadingVariantId?: string
  onClose: () => void
  onPick: (habit: Habit, variant: HabitVariant) => void
}

/**
 * 完成版本选择弹窗：平时点击习惯卡片上的打卡按钮时弹出，
 * 选任意版本都算有效打卡，并记录实际完成的版本。
 */
export default function VariantPickerModal({ open, habit, loadingVariantId, onClose, onPick }: Props) {
  if (!habit) return null
  const variants = habit.variants ?? []

  return (
    <Modal
      open={open}
      title={`选择完成版本 · ${habit.name}`}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
      width={440}
      className="hf-sheet-modal"
      style={{ top: 48 }}
    >
      <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginTop: 4 }}>
        今天想完成哪个版本？任选一个都算有效打卡，系统会记录你实际完成的版本。
      </Typography.Paragraph>
      <Space orientation="vertical" size={10} style={{ width: '100%', marginTop: 8 }}>
        {variants.map((v) => {
          const key = v.id ?? v.name
          const loading = loadingVariantId === key
          return (
            <button
              key={key}
              type="button"
              className="hf-variant-tile"
              disabled={Boolean(loadingVariantId)}
              onClick={() => onPick(habit, v)}
            >
              <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <Space size={8} wrap>
                  <Typography.Text strong style={{ fontSize: 15 }}>
                    {v.name}
                  </Typography.Text>
                  {v.durationMinutes ? <Tag variant="filled">{v.durationMinutes} 分钟</Tag> : null}
                </Space>
                {v.description && (
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    {v.description}
                  </div>
                )}
              </div>
              <span style={{ color: loading ? '#ff7a00' : '#c9cdd4', fontSize: 13, flexShrink: 0 }}>
                {loading ? '打卡中…' : <RightOutlined />}
              </span>
            </button>
          )
        })}
      </Space>
    </Modal>
  )
}
