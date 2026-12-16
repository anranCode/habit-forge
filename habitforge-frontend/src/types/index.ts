/** 后端统一响应包体 */
export interface ApiResult<T = unknown> {
  code: number
  message: string
  data: T
  timestamp: string
}

// ---------- 用户 ----------
export interface UserProfile {
  id: string
  username: string
  email: string
  identityGoal?: string
  avatarUrl?: string
  points: number
  level: number
  createdAt?: string
  lastLoginAt?: string
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
  identityGoal?: string
}

export interface LoginResponse {
  token: string
  user: UserProfile
}

export interface IdentityUpdate {
  identityGoal?: string
  avatarUrl?: string
}

// ---------- 习惯 ----------
export type Category = 'HEALTH' | 'LEARNING' | 'WORK' | 'LIFE' | 'OTHER'
export type FrequencyType = 'DAILY' | 'WEEKLY_DAYS' | 'WEEKLY_COUNT'
/** GOOD 好习惯（要做到） / BAD 坏习惯戒断（打卡语义为「今天忍住了」） */
export type HabitType = 'GOOD' | 'BAD'

/** 习惯完成版本/子任务（如「完整训练」「两分钟简化训练」），当天完成任一版本都算打卡 */
export interface HabitVariant {
  /** 已有版本回传 id；新增不传 */
  id?: string
  name: string
  description?: string
  durationMinutes?: number
  sortOrder?: number
}

export interface Habit {
  id: string
  name: string
  identityTag?: string
  category: Category
  habitType?: HabitType
  frequencyType: FrequencyType
  frequencyDays?: string
  frequencyTarget?: number
  twoMinuteVersion?: string
  execTime?: string
  execPlace?: string
  stackAfter?: string
  isActive: boolean
  priority?: number
  createdAt?: string
  /** 完成版本/子任务 */
  variants?: HabitVariant[]
  /** 是否开启番茄计时器（仅学习类习惯） */
  pomodoroEnabled?: boolean
  /** 番茄默认时长（分钟，默认 25） */
  pomodoroMinutes?: number
  /** 列表附带字段 */
  currentStreak?: number
  longestStreak?: number
  checkedToday?: boolean
  missedYesterday?: boolean
  weekCheckedCount?: number
  /** 今日打卡实际完成的版本名称 */
  todayVariantName?: string
  /** 戒断习惯：今日出现次数（null=今日未记录，0=忍住了） */
  todayBadCount?: number | null
  /** 戒断习惯：今日发生时间列表 */
  todayBadTimes?: string[]
  /** 番茄：今日已完成数 */
  pomodoroTodayCount?: number
  /** 番茄：累计已完成数 */
  pomodoroTotalCount?: number
  /** 番茄：是否有进行中的番茄 */
  pomodoroRunning?: boolean
}

export interface HabitCreatePayload {
  name: string
  identityTag?: string
  category?: Category
  habitType?: HabitType
  frequencyType?: FrequencyType
  frequencyDays?: string
  frequencyTarget?: number
  twoMinuteVersion?: string
  execTime?: string
  execPlace?: string
  stackAfter?: string
  variants?: HabitVariant[]
  pomodoroEnabled?: boolean
  pomodoroMinutes?: number
}

export interface HabitUpdatePayload extends Partial<HabitCreatePayload> {
  isActive?: number
  priority?: number
}

export interface HabitStats {
  totalHabits: number
  activeHabits: number
  totalCheckins: number
  monthCheckins: number
  monthScheduled: number
  monthCompletionRate: number
  longestStreakOverall: number
  currentStreakMax: number
}

// ---------- 打卡 ----------
export interface CheckinRecord {
  id: string
  habitId: string
  checkDate: string
  isCompleted: number
  variantId?: string
  variantName?: string
  note?: string
  createdAt?: string
}

export interface CheckinPayload {
  habitId: string
  checkDate?: string
  /** 实际完成的版本ID（习惯配置了完成版本时必填） */
  variantId?: string
  note?: string
}

export interface CheckinResponse {
  checkin: CheckinRecord
  streak: {
    currentStreak: number
    longestStreak: number
  }
  pointsEarned: number
  newAchievements: string[]
}

// ---------- 戒断习惯每日记录 ----------
export interface BadHabitDay {
  date: string
  count: number
  times: string[]
  note?: string
  recorded: boolean
}

export interface BadHabitTrend {
  habitId: string
  days: number
  daily: BadHabitDay[]
  totalCount: number
  avgPerDay: number
  cleanDays: number
  recordedDays: number
  maxCount: number
  /** 上一个等长周期的出现总次数；无可比周期时为 null */
  prevTotalCount?: number | null
}

export interface BadHabitLogPayload {
  logDate?: string
  count: number
  times?: string[]
  note?: string
}

export interface BadHabitLogResult {
  habitId: string
  logDate: string
  count: number
  times: string[]
  note?: string
  checked: boolean
  currentStreak: number
  longestStreak: number
  pointsDelta: number
}

// ---------- 番茄计时 ----------
export type PomodoroStatus = 'RUNNING' | 'COMPLETED' | 'ABANDONED'

export interface PomodoroSession {
  id: string
  habitId: string
  habitName?: string
  durationMinutes: number
  startedAt: string
  endedAt?: string | null
  status: PomodoroStatus
  /** 剩余秒数（服务端按自己的时钟算好，前端不解析本地时区） */
  remainingSeconds: number
}

export interface PomodoroStats {
  habitId: string
  todayCompleted: number
  totalCompleted: number
  totalMinutes: number
}

export interface StreakTopItem {
  habitId: string
  name: string
  identityTag?: string
  category: Category
  frequencyType: FrequencyType
  currentStreak: number
  longestStreak: number
  lastCheckDate?: string
}

export interface MonthCheckins {
  month: string
  dates: string[]
  total: number
}

// ---------- 日记 ----------
export interface JournalHabitBrief {
  id: string
  name: string
  category?: string
  identityTag?: string
}

/** 日记图片。桶是私有的，必须用后端签发的 url（带预签名查询串）才能取到图 */
export interface JournalImage {
  id: string
  objectKey: string
  /** 形如 /images/{objectKey}?X-Amz-…；签发失败时为 null */
  url?: string | null
  originalName?: string
  contentType: string
  fileSize?: number
  width?: number
  height?: number
  sortOrder?: number
}

export interface JournalDetail {
  id: string
  journalDate: string
  title?: string
  mood?: number
  content?: string
  createdAt?: string
  updatedAt?: string
  habits: JournalHabitBrief[]
  images: JournalImage[]
}

export interface JournalSummary {
  id: string
  journalDate: string
  title?: string
  mood?: number
  hasContent: boolean
  imageCount: number
  habitCount: number
}

export interface JournalCreatePayload {
  journalDate?: string
  title?: string
  mood?: number
  content?: string
  /** null/不传 = 自动关联当日已打卡习惯；空数组 = 不关联 */
  habitIds?: string[] | null
}

export interface JournalUpdatePayload {
  /** 改日期：补写时选错日子不必删了重建 */
  journalDate?: string
  /** 传 '' 表示清空标题 */
  title?: string
  /** 传 0 表示清除心情（1-3 为有效取值） */
  mood?: number
  /** 传 '' 表示清空正文 */
  content?: string
}

// ---------- 习惯心得 ----------
export interface Reflection {
  id: string
  journalId: string
  habitId: string
  checkinId?: string
  /** 1 完成 / 0 未完成 */
  result: number
  /** 1 😊好 / 2 😐一般 / 3 😫糟糕 */
  feeling?: number
  /** 难度 1-5 星 */
  difficulty?: number
  reason?: string
  obstacle?: string
  learning?: string
  adjustment?: string
  createdAt?: string
  updatedAt?: string
  habitName?: string
  journalDate?: string
  journalTitle?: string
}

export interface ReflectionPayload {
  journalId: string
  habitId: string
  result: number
  feeling?: number
  difficulty?: number
  reason?: string
  obstacle?: string
  learning?: string
  adjustment?: string
}

export type ReflectionUpdatePayload = Partial<Omit<ReflectionPayload, 'journalId' | 'habitId'>>
