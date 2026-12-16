import { Modal } from 'antd'
import type { Habit, PomodoroStats } from '@/types'
import PomodoroTimer from './PomodoroTimer'

interface Props {
  open: boolean
  habit: Habit | null
  onClose: () => void
  onStatsChange?: (habitId: string, stats: PomodoroStats) => void
}

/** 首页卡片上的番茄快捷入口：弹窗内复用 PomodoroTimer，关闭后计时在服务端继续 */
export default function PomodoroModal({ open, habit, onClose, onStatsChange }: Props) {
  if (!habit) return null
  return (
    <Modal
      open={open}
      title={`🍅 番茄计时 · ${habit.name}`}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
      width={420}
      className="hf-sheet-modal"
      style={{ top: 48 }}
    >
      <PomodoroTimer
        habit={habit}
        onStatsChange={(st) => onStatsChange?.(habit.id, st)}
      />
    </Modal>
  )
}
