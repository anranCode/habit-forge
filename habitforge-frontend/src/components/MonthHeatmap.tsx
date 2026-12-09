import dayjs from 'dayjs'
import { Tooltip, Typography } from 'antd'

interface Props {
  /** 形如 2026-12 */
  month: string
  /** 有打卡的日期，形如 2026-12-01 */
  dates: string[]
}

const WEEK_HEAD = ['一', '二', '三', '四', '五', '六', '日']

export default function MonthHeatmap({ month, dates }: Props) {
  const first = dayjs(`${month}-01`)
  const daysInMonth = first.daysInMonth()
  // 周一作为一周起始：dayjs().day() 里周日是 0，换算成「前面要空几格」
  const leading = (first.day() + 6) % 7
  const checked = new Set(dates)

  const cells: Array<{ key: string; date?: string; day?: number }> = []
  for (let i = 0; i < leading; i += 1) cells.push({ key: `pad-${i}` })
  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = first.date(d).format('YYYY-MM-DD')
    cells.push({ key: date, date, day: d })
  }

  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 6,
          marginBottom: 8
        }}
      >
        {WEEK_HEAD.map((w) => (
          <Typography.Text key={w} type="secondary" style={{ fontSize: 12, textAlign: 'center' }}>
            {w}
          </Typography.Text>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {cells.map((c) => {
          if (!c.date) return <div key={c.key} />
          const on = checked.has(c.date)
          const isToday = c.date === dayjs().format('YYYY-MM-DD')
          return (
            <Tooltip key={c.key} title={`${c.date}${on ? ' · 已打卡' : ' · 未打卡'}`}>
              <div
                style={{
                  position: 'relative',
                  aspectRatio: '1 / 1',
                  borderRadius: 8,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 12,
                  fontWeight: on ? 700 : 400,
                  background: on ? '#ff9b3d' : '#f4f5f7',
                  color: on ? '#fff' : '#8a9099',
                  border: isToday ? '2px solid #ff7a00' : '1px solid transparent'
                }}
              >
                {c.day}
              </div>
            </Tooltip>
          )
        })}
      </div>
    </div>
  )
}
