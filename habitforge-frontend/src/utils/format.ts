import type { Category, FrequencyType, HabitType } from '@/types'

export const categoryLabel: Record<Category, string> = {
  HEALTH: '健康',
  LEARNING: '学习',
  WORK: '工作',
  LIFE: '生活',
  OTHER: '其他'
}

/** antd Tag 用的分类色（低饱和，避免一屏卡片五个高饱和色相喧宾夺主） */
export const categoryColor: Record<Category, string> = {
  HEALTH: 'green',
  LEARNING: 'blue',
  WORK: 'purple',
  LIFE: 'orange',
  OTHER: 'default'
}

export const categoryEmoji: Record<Category, string> = {
  HEALTH: '💪',
  LEARNING: '📚',
  WORK: '💼',
  LIFE: '🌿',
  OTHER: '✨'
}

export const habitTypeLabel: Record<HabitType, string> = {
  GOOD: '养成',
  BAD: '戒断'
}

/** 日记心情：1 好 / 2 一般 / 3 疲惫 */
export const moodEmoji = (m?: number | null): string => (m === 1 ? '😊' : m === 2 ? '😐' : m === 3 ? '😫' : '')
export const moodLabel = (m?: number | null): string => (m === 1 ? '好' : m === 2 ? '一般' : m === 3 ? '疲惫' : '')

/** 心得感受：1 好 / 2 一般 / 3 糟糕 */
export const feelingEmoji = (f?: number | null): string => (f === 1 ? '😊' : f === 2 ? '😐' : f === 3 ? '😫' : '')

export const MOOD_OPTIONS = [
  { value: 1, emoji: '😊', label: '好' },
  { value: 2, emoji: '😐', label: '一般' },
  { value: 3, emoji: '😫', label: '疲惫' }
]

export const FEELING_OPTIONS = [
  { value: 1, emoji: '😊', label: '不错' },
  { value: 2, emoji: '😐', label: '一般' },
  { value: 3, emoji: '😫', label: '糟糕' }
]

export function frequencyLabel(type: FrequencyType, days?: string, target?: number): string {
  if (type === 'DAILY') return '每天'
  if (type === 'WEEKLY_COUNT') return `每周 ${target ?? 1} 次`
  if (type === 'WEEKLY_DAYS') {
    const map: Record<string, string> = { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '日' }
    const ds = (days || '')
      .split(',')
      .map((d) => map[d.trim()] || d)
      .join('、')
    return ds ? `每周${ds}` : '每周指定'
  }
  return '每天'
}
