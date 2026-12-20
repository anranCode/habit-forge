import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  List,
  Row,
  Segmented,
  Space,
  Spin,
  Statistic,
  Tag,
  Timeline,
  Typography
} from 'antd'
import { EditOutlined, FireOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type {
  BadHabitLogResult,
  CheckinRecord,
  Habit,
  HabitVariant,
  PomodoroSession,
  PomodoroStats,
  Reflection
} from '@/types'
import {
  apiBadHabitTrend,
  apiCheckin,
  apiCheckinsByHabit,
  apiHabitDetail,
  apiReflectionsByHabit
} from '@/api'
import ReflectionModal from '@/components/ReflectionModal'
import BadHabitLogModal from '@/components/BadHabitLogModal'
import { BadHabitTimeDistribution, BadHabitTrendChart } from '@/components/BadHabitTrendChart'
import PomodoroTimer from '@/components/PomodoroTimer'
import { useAuth } from '@/auth/AuthContext'
import { categoryColor, categoryLabel, feelingEmoji, frequencyLabel } from '@/utils/format'
import { todayStr } from '@/utils/date'
import type { BadHabitTrend } from '@/types'

const TREND_OPTIONS = [
  { label: '7天', value: 7 },
  { label: '14天', value: 14 },
  { label: '30天', value: 30 }
]

export default function HabitDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const { addPoints } = useAuth()

  const [loading, setLoading] = useState(true)
  const [habit, setHabit] = useState<Habit | null>(null)
  const [checkins, setCheckins] = useState<CheckinRecord[]>([])
  const [reflections, setReflections] = useState<Reflection[]>([])
  const [checking, setChecking] = useState(false)
  const [checkingVariantKey, setCheckingVariantKey] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)

  // 戒断习惯：记录弹窗 + 趋势
  const [badLogOpen, setBadLogOpen] = useState(false)
  const [trendDays, setTrendDays] = useState<number>(7)
  const [trend, setTrend] = useState<BadHabitTrend | null>(null)
  const [trendLoading, setTrendLoading] = useState(false)
  /** 保存今日记录后自增，触发趋势重新拉取 */
  const [trendVersion, setTrendVersion] = useState(0)

  const fetchAll = useCallback(async () => {
    if (!id) return
    const [h, cs, rs] = await Promise.all([
      apiHabitDetail(id),
      apiCheckinsByHabit(id).catch(() => [] as CheckinRecord[]),
      apiReflectionsByHabit(id).catch(() => [] as Reflection[])
    ])
    setHabit(h)
    setCheckins(cs)
    setReflections(rs)
  }, [id])

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      await fetchAll()
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setLoading(false)
    }
  }, [fetchAll, id])

  useEffect(() => {
    void load()
  }, [load])

  // 戒断习惯趋势（按所选天数加载）
  useEffect(() => {
    if (!habit || habit.habitType !== 'BAD') {
      setTrend(null)
      return
    }
    let alive = true
    setTrendLoading(true)
    apiBadHabitTrend(habit.id, trendDays)
      .then((t) => {
        if (alive) setTrend(t)
      })
      .catch(() => {
        /* 错误提示已由请求拦截器统一处理 */
      })
      .finally(() => {
        if (alive) setTrendLoading(false)
      })
    return () => {
      alive = false
    }
  }, [habit?.id, habit?.habitType, trendDays, trendVersion])

  const isBad = habit?.habitType === 'BAD'
  const variants = habit?.variants ?? []
  const hasVariants = !isBad && variants.length > 0
  const pomodoroOn = !isBad && Boolean(habit?.pomodoroEnabled) && habit?.category === 'LEARNING'
  const badRecorded = habit?.todayBadCount !== null && habit?.todayBadCount !== undefined
  const badTimes = habit?.todayBadTimes ?? []

  const doCheckin = async (variant?: HabitVariant) => {
    if (!habit) return
    if (!isBad && variants.length > 0 && !variant) return
    setChecking(true)
    if (variant) setCheckingVariantKey(variant.id ?? variant.name)
    try {
      const res = await apiCheckin({
        habitId: habit.id,
        checkDate: todayStr(),
        variantId: variant?.id ?? undefined
      })
      addPoints(res.pointsEarned)
      const variantText = res.checkin.variantName ? ` · ${res.checkin.variantName}` : ''
      message.success(`打卡成功 🔥 连续 ${res.streak.currentStreak} 天${variantText} · +${res.pointsEarned} 积分`)
      await fetchAll().catch(() => undefined)
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setChecking(false)
      setCheckingVariantKey('')
    }
  }

  const handleBadLogSaved = (habitId: string, res: BadHabitLogResult) => {
    if (res.pointsDelta) addPoints(res.pointsDelta)
    setHabit((prev) =>
      prev && prev.id === habitId
        ? {
            ...prev,
            todayBadCount: res.count,
            todayBadTimes: res.times,
            checkedToday: res.checked,
            currentStreak: res.currentStreak,
            longestStreak: res.longestStreak,
            missedYesterday: res.checked ? false : prev.missedYesterday
          }
        : prev
    )
    setTrendVersion((v) => v + 1)
    void fetchAll().catch(() => undefined)
  }

  const handlePomodoroStats = (st: PomodoroStats) => {
    setHabit((prev) =>
      prev ? { ...prev, pomodoroTodayCount: st.todayCompleted, pomodoroTotalCount: st.totalCompleted } : prev
    )
  }

  const handlePomodoroSession = (s: PomodoroSession | null) => {
    setHabit((prev) => (prev ? { ...prev, pomodoroRunning: Boolean(s) } : prev))
  }

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 320 }}>
        <Spin />
      </div>
    )
  }

  if (!habit) {
    return <Empty description="习惯不存在" />
  }

  const recordedDays = (trend?.daily ?? []).filter((d) => d.recorded).slice().reverse()
  const variantStats = variants.map((v) => ({
    key: v.id ?? v.name,
    name: v.name,
    count: checkins.filter((c) => (v.id && c.variantId ? c.variantId === v.id : c.variantName === v.name)).length
  }))

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{habit.name}</h1>
          <Space size={6} wrap style={{ marginTop: 4 }}>
            <Tag color={categoryColor[habit.category]} variant="filled">
              {categoryLabel[habit.category]}
            </Tag>
            {isBad ? (
              <Tag color="volcano" variant="filled">
                戒断
              </Tag>
            ) : (
              <Tag variant="filled">{frequencyLabel(habit.frequencyType, habit.frequencyDays, habit.frequencyTarget)}</Tag>
            )}
            {pomodoroOn && (
              <Tag color="orange" variant="filled">
                🍅 番茄计时
              </Tag>
            )}
            {hasVariants && <Tag variant="filled">{variants.length} 个完成版本</Tag>}
            {!habit.isActive && <Tag variant="filled">已归档</Tag>}
          </Space>
        </div>
        <Space wrap>
          <Button icon={<EditOutlined />} onClick={() => navigate(`/habits/${habit.id}/edit`)}>
            编辑
          </Button>
          <Button onClick={() => navigate('/habits')}>返回列表</Button>
        </Space>
      </div>

      {/* ---------- 顶部统计 ---------- */}
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card size="small" style={{ height: '100%' }}>
            <Statistic title={isBad ? '当前连续戒断' : '当前连续'} value={habit.currentStreak ?? 0} suffix="天" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" style={{ height: '100%' }}>
            <Statistic title={isBad ? '最长连续戒断' : '最长连续'} value={habit.longestStreak ?? 0} suffix="天" />
          </Card>
        </Col>

        {isBad ? (
          <>
            <Col xs={12} md={6}>
              <Card size="small" style={{ height: '100%' }}>
                <Statistic title={`近 ${trendDays} 天出现`} value={trend ? trend.totalCount : '-'} suffix="次" />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small" style={{ height: '100%' }}>
                <Space orientation="vertical" style={{ width: '100%' }} size={8}>
                  <div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      今日记录
                    </div>
                    <div style={{ marginTop: 4 }}>
                      {!badRecorded ? (
                        <Tag variant="filled">还没记录</Tag>
                      ) : habit.todayBadCount === 0 ? (
                        <Tag color="success" variant="filled">
                          0 次 · 忍住了
                        </Tag>
                      ) : (
                        <Tag color="volcano" variant="filled">
                          出现 {habit.todayBadCount} 次
                        </Tag>
                      )}
                    </div>
                    {badTimes.length > 0 && (
                      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                        {badTimes.join('、')}
                      </div>
                    )}
                  </div>
                  <Button
                    type={badRecorded ? 'default' : 'primary'}
                    block
                    icon={<EditOutlined />}
                    onClick={() => setBadLogOpen(true)}
                  >
                    {badRecorded ? '修改今日记录' : '记录今日'}
                  </Button>
                </Space>
              </Card>
            </Col>
          </>
        ) : (
          <>
            <Col xs={12} md={6}>
              <Card size="small" style={{ height: '100%' }}>
                <Statistic title="本周已打卡" value={habit.weekCheckedCount ?? 0} suffix="次" />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small" style={{ height: '100%' }}>
                <Space orientation="vertical" style={{ width: '100%' }} size={8}>
                  {hasVariants ? (
                    <div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        今日状态
                      </div>
                      <div style={{ marginTop: 4 }}>
                        {habit.checkedToday ? (
                          <Tag color="success" variant="filled">
                            已完成 · {habit.todayVariantName ?? '已打卡'}
                          </Tag>
                        ) : (
                          <Tag variant="filled">从下方选择版本打卡</Tag>
                        )}
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="primary"
                      block
                      loading={checking}
                      disabled={habit.checkedToday}
                      onClick={() => void doCheckin()}
                    >
                      {habit.checkedToday ? '今日已打卡' : '立即打卡'}
                    </Button>
                  )}
                  <Button block onClick={() => setEditorOpen(true)}>
                    记录心得
                  </Button>
                </Space>
              </Card>
            </Col>
          </>
        )}
      </Row>

      {/* ---------- 好习惯：完成版本打卡 ---------- */}
      {hasVariants && (
        <Card size="small" title="选择完成版本打卡" style={{ marginTop: 16 }}>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
            当天完成任一版本都算有效打卡，系统会记录你实际完成的版本。
            {habit.checkedToday && habit.todayVariantName ? ` 今日已完成「${habit.todayVariantName}」。` : ''}
          </div>
          <Space orientation="vertical" size={10} style={{ width: '100%' }}>
            {variants.map((v) => {
              const key = v.id ?? v.name
              const doneThis = Boolean(habit.checkedToday) && habit.todayVariantName === v.name
              return (
                <button
                  key={key}
                  type="button"
                  className={`hf-variant-tile ${doneThis ? 'hf-variant-tile--done' : ''}`}
                  disabled={Boolean(habit.checkedToday) || checking}
                  onClick={() => void doCheckin(v)}
                >
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <Space size={8} wrap>
                      <Typography.Text strong style={{ fontSize: 15 }}>
                        {v.name}
                      </Typography.Text>
                      {v.durationMinutes ? <Tag variant="filled">{v.durationMinutes} 分钟</Tag> : null}
                      {doneThis && (
                        <Tag color="success" variant="filled">
                          今日已完成
                        </Tag>
                      )}
                    </Space>
                    {v.description && (
                      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                        {v.description}
                      </div>
                    )}
                  </div>
                  <span style={{ fontSize: 12, color: doneThis ? '#52c41a' : '#ff7a00', flexShrink: 0 }}>
                    {checkingVariantKey === key ? '打卡中…' : doneThis ? '✓ 已完成' : '打卡'}
                  </span>
                </button>
              )
            })}
          </Space>
          {variantStats.some((s) => s.count > 0) && (
            <div className="muted" style={{ fontSize: 12, marginTop: 12 }}>
              版本完成分布：{variantStats.map((s) => `${s.name} ${s.count} 次`).join(' · ')}
            </div>
          )}
        </Card>
      )}

      {/* ---------- 好习惯 · 学习类：番茄计时器 ---------- */}
      {pomodoroOn && (
        <Card size="small" title="🍅 番茄专注" style={{ marginTop: 16 }}>
          <PomodoroTimer
            habit={habit}
            onStatsChange={handlePomodoroStats}
            onSessionChange={handlePomodoroSession}
          />
        </Card>
      )}

      {/* ---------- 戒断习惯：趋势图 + 高发时段 ---------- */}
      {isBad && (
        <Card
          size="small"
          title="出现次数趋势"
          style={{ marginTop: 16 }}
          extra={
            <Segmented
              size="small"
              value={trendDays}
              onChange={(v) => setTrendDays(Number(v))}
              options={TREND_OPTIONS}
            />
          }
        >
          <Spin spinning={trendLoading}>
            {trend ? (
              <>
                <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title={`近 ${trend.days} 天共出现`}
                      value={trend.totalCount}
                      suffix="次"
                      styles={{ content: { fontSize: 18 } }}
                    />
                  </Col>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title="日均出现"
                      value={trend.avgPerDay}
                      suffix="次"
                      styles={{ content: { fontSize: 18 } }}
                    />
                  </Col>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title="0 次天数"
                      value={trend.cleanDays}
                      suffix={`/ ${trend.days} 天`}
                      styles={{ content: { fontSize: 18 } }}
                    />
                  </Col>
                  <Col xs={12} sm={6}>
                    <div>
                      <div className="muted" style={{ fontSize: 14, marginBottom: 4 }}>
                        较前 {trend.days} 天
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 600, lineHeight: '30px' }}>
                        {trend.prevTotalCount === null || trend.prevTotalCount === undefined ? (
                          <span className="muted" style={{ fontSize: 13, fontWeight: 400 }}>
                            暂无对比
                          </span>
                        ) : (
                          (() => {
                            const delta = trend.totalCount - trend.prevTotalCount
                            if (delta === 0) return <span className="muted">持平</span>
                            // 出现次数下降是好事（绿色），上升用红色提醒
                            return (
                              <span style={{ color: delta < 0 ? '#52c41a' : '#ff5722' }}>
                                {delta > 0 ? `+${delta}` : delta} 次
                              </span>
                            )
                          })()
                        )}
                      </div>
                    </div>
                  </Col>
                </Row>
                <Row gutter={[20, 16]}>
                  <Col xs={24} md={15}>
                    <BadHabitTrendChart key={trendDays} daily={trend.daily} />
                  </Col>
                  <Col xs={24} md={9}>
                    <BadHabitTimeDistribution daily={trend.daily} />
                  </Col>
                </Row>
              </>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无趋势数据" />
            )}
          </Spin>
        </Card>
      )}

      {/* ---------- 习惯信息 ---------- */}
      <Card size="small" title="习惯信息" style={{ marginTop: 16 }}>
        {isBad ? (
          <Descriptions column={{ xs: 1, md: 2 }} size="small" colon={false}>
            <Descriptions.Item label="戒断宣言">{habit.identityTag || '-'}</Descriptions.Item>
            <Descriptions.Item label="分类">{categoryLabel[habit.category]}</Descriptions.Item>
            <Descriptions.Item label="高发时段">{habit.execTime || '-'}</Descriptions.Item>
            <Descriptions.Item label="高发场景 / 触发点">{habit.execPlace || '-'}</Descriptions.Item>
            <Descriptions.Item label="替代行动" span="filled">
              {habit.stackAfter || '-'}
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <Descriptions column={{ xs: 1, md: 2 }} size="small" colon={false}>
            <Descriptions.Item label="身份标签">{habit.identityTag || '-'}</Descriptions.Item>
            <Descriptions.Item label="频率">
              {frequencyLabel(habit.frequencyType, habit.frequencyDays, habit.frequencyTarget)}
            </Descriptions.Item>
            <Descriptions.Item label="完成版本">
              {hasVariants ? (
                <Space size={6} wrap>
                  {variants.map((v) => (
                    <Tag key={v.id ?? v.name}>
                      {v.name}
                      {v.durationMinutes ? ` · ${v.durationMinutes}分钟` : ''}
                    </Tag>
                  ))}
                </Space>
              ) : (
                habit.twoMinuteVersion || '-'
              )}
            </Descriptions.Item>
            <Descriptions.Item label="番茄计时">
              {pomodoroOn
                ? `已开启 · 默认 ${habit.pomodoroMinutes ?? 25} 分钟 · 累计完成 ${habit.pomodoroTotalCount ?? 0} 个`
                : '未开启'}
            </Descriptions.Item>
            <Descriptions.Item label="执行时间">{habit.execTime || '-'}</Descriptions.Item>
            <Descriptions.Item label="执行地点">{habit.execPlace || '-'}</Descriptions.Item>
            <Descriptions.Item label="习惯叠加" span="filled">
              {habit.stackAfter || '-'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Card>

      {/* ---------- 记录 / 心得 ---------- */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          {isBad ? (
            <Card size="small" title={`记录明细（近 ${trend?.days ?? 0} 天 · ${recordedDays.length} 条）`}>
              {recordedDays.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有记录，点上方「记录今日」开始吧" />
              ) : (
                <List
                  style={{ maxHeight: 420, overflowY: 'auto' }}
                  dataSource={recordedDays}
                  renderItem={(d) => (
                    <List.Item style={{ paddingInline: 0 }}>
                      <Space orientation="vertical" size={2} style={{ width: '100%' }}>
                        <Space size={8} wrap>
                          <Typography.Text strong>{dayjs(d.date).format('M月D日')}</Typography.Text>
                          {d.count === 0 ? (
                            <Tag color="success" variant="filled" style={{ marginInlineEnd: 0 }}>
                              0 次 · 忍住了
                            </Tag>
                          ) : (
                            <Tag color="volcano" variant="filled" style={{ marginInlineEnd: 0 }}>
                              出现 {d.count} 次
                            </Tag>
                          )}
                        </Space>
                        {d.times.length > 0 && (
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            发生时间：{d.times.join('、')}
                          </Typography.Text>
                        )}
                        {d.note && (
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            备注：{d.note}
                          </Typography.Text>
                        )}
                      </Space>
                    </List.Item>
                  )}
                />
              )}
            </Card>
          ) : (
            <Card size="small" title={`打卡记录（${checkins.length}）`}>
              {checkins.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有打卡记录" />
              ) : (
                <Timeline
                  style={{ maxHeight: 420, overflowY: 'auto', paddingTop: 8 }}
                  items={checkins.slice(0, 60).map((c) => ({
                    color: c.isCompleted ? 'green' : 'red',
                    content: (
                      <Space orientation="vertical" size={0}>
                        <Space size={6} wrap>
                          <Typography.Text strong>{c.checkDate}</Typography.Text>
                          {c.variantName && (
                            <Tag color="orange" variant="filled" style={{ marginInlineEnd: 0 }}>
                              版本：{c.variantName}
                            </Tag>
                          )}
                        </Space>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {c.isCompleted ? '已完成' : '未完成'}
                          {c.note ? ` · ${c.note}` : ''}
                        </Typography.Text>
                      </Space>
                    )
                  }))}
                />
              )}
            </Card>
          )}
        </Col>

        <Col xs={24} lg={12}>
          <Card size="small" title={`相关心得（${reflections.length}）`}>
            {reflections.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有记录心得" />
            ) : (
              <List
                style={{ maxHeight: 420, overflowY: 'auto' }}
                dataSource={reflections}
                renderItem={(r) => (
                  <List.Item
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/journals/${r.journalId}`)}
                  >
                    <Space orientation="vertical" size={4} style={{ width: '100%' }}>
                      <Space size={6} wrap>
                        <Tag color={r.result === 1 ? 'success' : 'error'} variant="filled">
                          {r.result === 1 ? '完成' : '未完成'}
                        </Tag>
                        {r.feeling ? <span>{feelingEmoji(r.feeling)}</span> : null}
                        {r.difficulty ? (
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            难度 {r.difficulty}/5
                          </Typography.Text>
                        ) : null}
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {r.journalDate ?? ''}
                        </Typography.Text>
                      </Space>
                      {r.reason && (
                        <Typography.Text style={{ fontSize: 13 }} ellipsis={{ tooltip: r.reason }}>
                          {r.reason}
                        </Typography.Text>
                      )}
                    </Space>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      {isBad && (
        <div style={{ marginTop: 12 }}>
          <Space size={8} wrap>
            <FireOutlined style={{ color: '#ff5722' }} />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              连续戒断天数按「当天出现 0 次」累计；出现 1 次及以上当天不计入连续。
            </Typography.Text>
          </Space>
        </div>
      )}

      <ReflectionModal
        open={editorOpen}
        habit={habit}
        reflection={null}
        onClose={() => setEditorOpen(false)}
        onSaved={() => void fetchAll().catch(() => undefined)}
      />

      <BadHabitLogModal
        open={badLogOpen}
        habit={habit}
        onClose={() => setBadLogOpen(false)}
        onSaved={handleBadLogSaved}
      />
    </div>
  )
}
