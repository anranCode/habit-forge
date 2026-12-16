import client from './client'
import type {
  BadHabitLogPayload,
  BadHabitLogResult,
  BadHabitTrend,
  CheckinPayload,
  CheckinRecord,
  CheckinResponse,
  Habit,
  HabitCreatePayload,
  HabitStats,
  HabitUpdatePayload,
  IdentityUpdate,
  JournalCreatePayload,
  JournalDetail,
  JournalImage,
  JournalSummary,
  JournalUpdatePayload,
  LoginRequest,
  LoginResponse,
  MonthCheckins,
  PomodoroSession,
  PomodoroStats,
  Reflection,
  ReflectionPayload,
  ReflectionUpdatePayload,
  RegisterRequest,
  StreakTopItem,
  UserProfile
} from '@/types'

// ---------- 认证 ----------
export const apiRegister = (data: RegisterRequest) =>
  client.post<never, LoginResponse>('/auth/register', data)

export const apiLogin = (data: LoginRequest) => client.post<never, LoginResponse>('/auth/login', data)

export const apiLogout = () => client.post<never, void>('/auth/logout')

export const apiMe = () => client.get<never, UserProfile>('/auth/me')

export const apiUpdateProfile = (data: IdentityUpdate) =>
  client.put<never, UserProfile>('/user/profile', data)

// ---------- 习惯 ----------
export const apiListHabits = (activeOnly?: boolean) =>
  client.get<never, Habit[]>('/habits', { params: { activeOnly } })

export const apiTodayHabits = () => client.get<never, Habit[]>('/habits/today')

export const apiHabitStats = () => client.get<never, HabitStats>('/habits/stats')

export const apiHabitDetail = (id: string) => client.get<never, Habit>(`/habits/${id}`)

export const apiCreateHabit = (data: HabitCreatePayload) =>
  client.post<never, Habit>('/habits', data)

export const apiUpdateHabit = (id: string, data: HabitUpdatePayload) =>
  client.put<never, Habit>(`/habits/${id}`, data)

export const apiDeleteHabit = (id: string) => client.delete<never, void>(`/habits/${id}`)

// ---------- 戒断习惯每日记录 ----------
export const apiBadHabitTrend = (habitId: string, days = 30) =>
  client.get<never, BadHabitTrend>(`/habits/${habitId}/bad-logs/trend`, { params: { days } })

/** 保存某天出现次数与发生时间：0 次 = 忍住了（自动打卡），>0 次 = 出现（撤销当日打卡） */
export const apiSaveBadHabitLog = (habitId: string, data: BadHabitLogPayload) =>
  client.put<never, BadHabitLogResult>(`/habits/${habitId}/bad-logs`, data)

// ---------- 番茄计时 ----------
export const apiPomodoroStart = (habitId: string, durationMinutes?: number) =>
  client.post<never, PomodoroSession>('/pomodoros/start', { habitId, durationMinutes })

/** 当前进行中的番茄，没有时返回 null */
export const apiPomodoroActive = () => client.get<never, PomodoroSession | null>('/pomodoros/active')

export const apiPomodoroComplete = (id: string) =>
  client.post<never, PomodoroStats>(`/pomodoros/${id}/complete`)

export const apiPomodoroAbandon = (id: string) =>
  client.post<never, PomodoroStats>(`/pomodoros/${id}/abandon`)

export const apiPomodoroStats = (habitId: string) =>
  client.get<never, PomodoroStats>('/pomodoros/stats', { params: { habitId } })

// ---------- 打卡 ----------
export const apiCheckin = (data: CheckinPayload) =>
  client.post<never, CheckinResponse>('/checkins', data)

export const apiCheckinsByHabit = (habitId: string) =>
  client.get<never, CheckinRecord[]>(`/checkins/habit/${habitId}`)

export const apiMonthCheckins = (month?: string) =>
  client.get<never, MonthCheckins>('/checkins/month', { params: { month } })

export const apiCancelCheckin = (id: string) => client.delete<never, void>(`/checkins/${id}`)

// ---------- 连续天数 ----------
export const apiTopStreaks = (limit = 10) =>
  client.get<never, StreakTopItem[]>('/streaks/top', { params: { limit } })

// ---------- 日记 ----------
export const apiCreateJournal = (data: JournalCreatePayload) =>
  client.post<never, JournalDetail>('/journals', data)

/** 今日日记，未写时 data 为 null */
/**
 * 某天的日记（默认服务端当天）。
 * 一律传客户端的 todayStr()：服务端跑在 Asia/Shanghai，设备在别的时区时
 * 两边的「今天」差一天，心得会被挂到昨天的日记上。
 */
export const apiTodayJournal = (date?: string) =>
  client.get<never, JournalDetail | null>('/journals/today', { params: { date } })

export const apiJournalsByRange = (from: string, to: string) =>
  client.get<never, JournalSummary[]>('/journals', { params: { from, to } })

export const apiJournalByDate = (date: string) =>
  client.get<never, JournalSummary[]>('/journals', { params: { date } })

export const apiJournalDetail = (id: string) => client.get<never, JournalDetail>(`/journals/${id}`)

export const apiUpdateJournal = (id: string, data: JournalUpdatePayload) =>
  client.put<never, JournalDetail>(`/journals/${id}`, data)

export const apiDeleteJournal = (id: string) => client.delete<never, void>(`/journals/${id}`)

export const apiLinkHabit = (journalId: string, habitId: string) =>
  client.post<never, JournalDetail>(`/journals/${journalId}/habits`, { habitId })

export const apiUnlinkHabit = (journalId: string, habitId: string) =>
  client.delete<never, void>(`/journals/${journalId}/habits/${habitId}`)

export const apiJournalsByHabit = (habitId: string) =>
  client.get<never, JournalSummary[]>(`/journals/habit/${habitId}`)

export const apiUploadImage = (journalId: string, file: File) => {
  const form = new FormData()
  form.append('file', file)
  return client.post<never, JournalImage>(`/journals/${journalId}/images`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000
  })
}

export const apiDeleteImage = (journalId: string, imageId: string) =>
  client.delete<never, void>(`/journals/${journalId}/images/${imageId}`)

// ---------- 习惯心得 ----------
export const apiCreateReflection = (data: ReflectionPayload) =>
  client.post<never, Reflection>('/reflections', data)

export const apiUpdateReflection = (id: string, data: ReflectionUpdatePayload) =>
  client.put<never, Reflection>(`/reflections/${id}`, data)

export const apiDeleteReflection = (id: string) => client.delete<never, void>(`/reflections/${id}`)

export const apiReflectionsByJournal = (journalId: string) =>
  client.get<never, Reflection[]>(`/reflections/journal/${journalId}`)

export const apiReflectionsByHabit = (habitId: string) =>
  client.get<never, Reflection[]>(`/reflections/habit/${habitId}`)
