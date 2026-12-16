import { useMemo, useState } from 'react'
import { Empty, Space, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import type { BadHabitDay } from '@/types'

const W = 360
const H = 184
const PAD_L = 26
const PAD_R = 8
const PAD_T = 16
const PAD_B = 26
const PLOT_W = W - PAD_L - PAD_R
const PLOT_H = H - PAD_T - PAD_B

interface ChartProps {
  daily: BadHabitDay[]
}

/**
 * 戒断习惯出现次数趋势图（纯 SVG，自适应宽度，移动端友好）。
 * 橙色柱 = 当天出现次数，绿色圆点 = 0 次（忍住了）；
 * 点击某一天可查看当天次数、发生时间与备注。
 */
export function BadHabitTrendChart({ daily }: ChartProps) {
  const [selected, setSelected] = useState<number | null>(null)
  const n = daily.length
  const effIdx = selected != null && selected >= 0 && selected < n ? selected : n - 1

  const { yMax, ticks, avg } = useMemo(() => {
    const counts = daily.map((d) => d.count)
    const max = Math.max(1, ...counts)
    const avgVal = n ? counts.reduce((a, b) => a + b, 0) / n : 0
    const tickValues = max <= 1 ? [0, 1] : [0, Math.round(max / 2), max]
    return { yMax: max, ticks: Array.from(new Set(tickValues)), avg: avgVal }
  }, [daily, n])

  if (n === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有可展示的趋势数据" />
  }

  const band = PLOT_W / n
  const barW = Math.max(3, Math.min(16, band * 0.55))
  const yOf = (v: number) => PAD_T + PLOT_H - (v / yMax) * PLOT_H

  const showLabel = (i: number) => {
    if (n <= 7) return true
    if (i === 0 || i === n - 1) return true
    if (n <= 14) return i % 2 === 0
    return i % 7 === 0 && i < n - 2
  }

  const sel = daily[effIdx]

  return (
    <div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, marginBottom: 4 }} className="muted">
        <span>
          <span className="hf-legend-dot" style={{ background: '#ff9b3d' }} /> 出现次数
        </span>
        <span>
          <span className="hf-legend-dot" style={{ background: '#52c41a', borderRadius: '50%' }} /> 0 次（忍住了）
        </span>
        {avg > 0 && (
          <span>
            <span className="hf-legend-dash" /> 日均 {avg.toFixed(1)} 次
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', maxWidth: 560 }} role="img" aria-label="近段时间出现次数趋势图">
        {/* 网格线与 Y 轴刻度 */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD_L} x2={W - PAD_R} y1={yOf(t)} y2={yOf(t)} stroke="#eef0f3" strokeWidth="1" />
            <text x={PAD_L - 6} y={yOf(t) + 3} textAnchor="end" fontSize="9" fill="#8a9099">
              {t}
            </text>
          </g>
        ))}

        {/* 日均参考线 */}
        {avg > 0 && (
          <line
            x1={PAD_L}
            x2={W - PAD_R}
            y1={yOf(avg)}
            y2={yOf(avg)}
            stroke="#ff7a00"
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* 基线 */}
        <line x1={PAD_L} x2={W - PAD_R} y1={PAD_T + PLOT_H} y2={PAD_T + PLOT_H} stroke="#e5e7eb" strokeWidth="1" />

        {daily.map((d, i) => {
          const cx = PAD_L + band * (i + 0.5)
          const h = d.count === 0 ? 0 : Math.max(2, (d.count / yMax) * PLOT_H)
          const y = PAD_T + PLOT_H - h
          const isSel = i === effIdx
          const isToday = i === n - 1
          return (
            <g key={d.date} onClick={() => setSelected(i)} style={{ cursor: 'pointer' }}>
              {/* 整列透明命中区，移动端点按更准 */}
              <rect x={PAD_L + band * i} y={PAD_T} width={band} height={PLOT_H + PAD_B} fill="transparent" />
              {d.count === 0 ? (
                <circle
                  cx={cx}
                  cy={PAD_T + PLOT_H - 3}
                  r={isSel ? 4 : 2.6}
                  fill="#52c41a"
                  opacity={d.recorded ? 1 : 0.4}
                />
              ) : (
                <rect
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={h}
                  rx={Math.min(4, barW / 2)}
                  fill={isToday ? '#ff5722' : '#ff9b3d'}
                  opacity={isSel ? 1 : 0.82}
                />
              )}
              {d.count > 0 && (isSel || n <= 7) && (
                <text x={cx} y={y - 4} textAnchor="middle" fontSize="9" fill="#8a9099">
                  {d.count}
                </text>
              )}
              {showLabel(i) && (
                <text
                  x={cx}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill={isSel ? '#1f2329' : '#8a9099'}
                  fontWeight={isSel ? 600 : 400}
                >
                  {dayjs(d.date).format('M/D')}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {sel && (
        <div className="hf-chart-detail">
          <Space size={8} wrap>
            <Typography.Text strong>{dayjs(sel.date).format('M月D日')}</Typography.Text>
            {sel.count === 0 ? (
              <Tag color="success" variant="filled" style={{ marginInlineEnd: 0 }}>
                {sel.recorded ? '0 次 · 忍住了' : '0 次 · 未记录'}
              </Tag>
            ) : (
              <Tag color="orange" variant="filled" style={{ marginInlineEnd: 0 }}>
                出现 {sel.count} 次
              </Tag>
            )}
          </Space>
          {sel.times.length > 0 && (
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              发生时间：{sel.times.join('、')}
            </div>
          )}
          {sel.note && (
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              备注：{sel.note}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const TIME_SLOTS = [
  { label: '深夜', range: '0–4', from: 0, to: 4 },
  { label: '清晨', range: '4–8', from: 4, to: 8 },
  { label: '上午', range: '8–12', from: 8, to: 12 },
  { label: '午后', range: '12–16', from: 12, to: 16 },
  { label: '傍晚', range: '16–20', from: 16, to: 20 },
  { label: '夜间', range: '20–24', from: 20, to: 24 }
]

/** 高发时段分布：把记录的发生时间按 4 小时分桶，找出最容易出现的时段 */
export function BadHabitTimeDistribution({ daily }: { daily: BadHabitDay[] }) {
  const buckets = TIME_SLOTS.map((s) => ({ ...s, count: 0 }))
  let total = 0
  for (const d of daily) {
    for (const t of d.times) {
      const hour = parseInt(t.slice(0, 2), 10)
      if (Number.isNaN(hour)) continue
      const idx = Math.min(TIME_SLOTS.length - 1, Math.max(0, Math.floor(hour / 4)))
      buckets[idx].count += 1
      total += 1
    }
  }

  if (total === 0) {
    return (
      <div style={{ marginTop: 4 }}>
        <Typography.Text strong style={{ fontSize: 13 }}>
          高发时段分布
        </Typography.Text>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="记录发生时间后，这里会显示最容易出现的时段" />
      </div>
    )
  }

  const max = Math.max(1, ...buckets.map((b) => b.count))
  const peak = buckets.reduce((a, b) => (b.count > a.count ? b : a), buckets[0])

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Typography.Text strong style={{ fontSize: 13 }}>
          高发时段分布
        </Typography.Text>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          共记录 {total} 次时间
        </Typography.Text>
      </div>
      <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
        {buckets.map((b) => (
          <div key={b.label} className="hf-slot-row">
            <span className="muted" style={{ fontSize: 12 }}>
              {b.label} <span style={{ opacity: 0.7 }}>{b.range}</span>
            </span>
            <div className="hf-bar-track">
              <div
                className="hf-bar-fill"
                style={{
                  width: b.count ? `${Math.max(6, (b.count / max) * 100)}%` : '0%',
                  background: b === peak ? '#ff7a00' : '#ffc069'
                }}
              />
            </div>
            <span style={{ textAlign: 'right', fontSize: 12, fontWeight: b.count ? 600 : 400 }}>{b.count}</span>
          </div>
        ))}
      </div>
      {peak.count > 0 && (
        <div className="muted" style={{ fontSize: 12, marginTop: 8, lineHeight: 1.7 }}>
          最容易出现在 <b style={{ color: '#1f2329' }}>{peak.label}（{peak.range} 点）</b>，可以提前为这个时段准备替代行动。
        </div>
      )}
    </div>
  )
}
