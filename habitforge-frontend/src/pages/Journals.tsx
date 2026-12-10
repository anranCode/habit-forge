import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Empty, List, Space, Tag, Typography } from 'antd'
import { EditOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { JournalSummary } from '@/types'
import { apiJournalsByRange, apiTodayJournal } from '@/api'
import { moodEmoji, moodLabel } from '@/utils/format'

export default function Journals() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<JournalSummary[]>([])
  const [hasToday, setHasToday] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const to = dayjs().format('YYYY-MM-DD')
      const from = dayjs().subtract(89, 'day').format('YYYY-MM-DD')
      const [list, today] = await Promise.all([
        apiJournalsByRange(from, to),
        // 传客户端的今天：服务端按 Asia/Shanghai 算，设备在别的时区时两边差一天
        apiTodayJournal(to).catch(() => null)
      ])
      setItems(list)
      setHasToday(Boolean(today))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">今日记录</h1>
          <p className="page-sub">记录不是为了复盘，是为了看见自己</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/journals/new')}>
          写今日记录
        </Button>
      </div>

      <Card size="small" styles={{ body: { padding: 0 } }}>
        {loading ? (
          <div style={{ padding: 24 }}>
            <List loading />
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: 40 }}>
            <Empty description="最近 90 天还没有记录">
              <Button type="primary" onClick={() => navigate('/journals/new')}>
                写下第一篇
              </Button>
            </Empty>
          </div>
        ) : (
          <List
            dataSource={items}
            renderItem={(j) => (
              <List.Item
                style={{ padding: '14px 18px', cursor: 'pointer' }}
                onClick={() => navigate(`/journals/${j.id}`)}
                actions={[
                  <Button
                    key="edit"
                    type="link"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(`/journals/${j.id}/edit`)
                    }}
                  >
                    编辑
                  </Button>
                ]}
              >
                <List.Item.Meta
                  avatar={
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 10,
                        background: '#fff4e8',
                        color: '#ff7a00',
                        display: 'grid',
                        placeItems: 'center',
                        lineHeight: 1.1,
                        textAlign: 'center'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>
                          {dayjs(j.journalDate).format('DD')}
                        </div>
                        <div style={{ fontSize: 10 }}>{dayjs(j.journalDate).format('M月')}</div>
                      </div>
                    </div>
                  }
                  title={
                    <Space size={8} wrap>
                      {j.mood ? <span>{moodEmoji(j.mood)}</span> : null}
                      <Typography.Text strong>{j.title || `${j.journalDate} 的记录`}</Typography.Text>
                      {j.journalDate === dayjs().format('YYYY-MM-DD') && (
                        <Tag color="orange" variant="filled">
                          今天
                        </Tag>
                      )}
                    </Space>
                  }
                  description={
                    <Space size={12} wrap style={{ fontSize: 12 }}>
                      <span className="muted">{dayjs(j.journalDate).format('YYYY-MM-DD dddd')}</span>
                      {j.mood ? <span className="muted">心情：{moodLabel(j.mood)}</span> : null}
                      {j.habitCount > 0 && <span className="muted">关联 {j.habitCount} 个习惯</span>}
                      {j.imageCount > 0 && <span className="muted">{j.imageCount} 张图</span>}
                      {!j.hasContent && <span className="muted">（仅心得，无正文）</span>}
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Card>

      {hasToday && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12 }}>
          今天已经写过记录了，可以进去继续补充心得或图片。
        </Typography.Paragraph>
      )}
    </div>
  )
}
