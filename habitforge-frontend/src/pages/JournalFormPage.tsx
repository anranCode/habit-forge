import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { App, Button, Card, DatePicker, Form, Input, Segmented, Skeleton, Space, Typography } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { JournalUpdatePayload } from '@/types'
import { apiCreateJournal, apiJournalDetail, apiTodayJournal, apiUpdateJournal } from '@/api'
import { MOOD_OPTIONS } from '@/utils/format'
import { todayStr } from '@/utils/date'

interface FormValues {
  journalDate?: Dayjs
  title?: string
  mood?: number
  content?: string
}

export default function JournalFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const bootstrap = useCallback(async () => {
    setLoading(true)
    try {
      if (id) {
        const j = await apiJournalDetail(id)
        form.setFieldsValue({
          journalDate: dayjs(j.journalDate),
          title: j.title,
          mood: j.mood ?? 0,
          content: j.content
        })
        return
      }

      // 一天只有一篇记录：今天已经写过就直接去编辑那篇，
      // 否则继续填完提交会被后端以 4002「这一天已经写过日记啦」打回，白填一遍。
      // 必须和下面提交时用同一个日期（客户端今天），否则跨时区时两边查的不是同一天。
      const today = await apiTodayJournal(todayStr()).catch(() => null)
      if (today) {
        message.info('今天已经有记录了，正在打开它')
        navigate(`/journals/${today.id}/edit`, { replace: true })
      }
    } finally {
      setLoading(false)
    }
  }, [id, form, navigate, message])

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  const onFinish = async (values: FormValues) => {
    setSaving(true)
    try {
      // 空串 = 清空、0 = 清除心情：后端用这个约定区分「没传」和「显式置空」，
      // 否则「把今天写的正文删掉」这种正常操作永远保存不了。
      const payload: JournalUpdatePayload = {
        title: values.title?.trim() ?? '',
        mood: values.mood ?? 0,
        content: values.content?.trim() ?? ''
      }
      if (isEdit && id) {
        await apiUpdateJournal(id, {
          ...payload,
          journalDate: values.journalDate?.format('YYYY-MM-DD')
        })
        message.success('已保存')
        navigate(`/journals/${id}`)
      } else {
        const created = await apiCreateJournal({ ...payload, journalDate: todayStr() })
        message.success('记录已创建')
        navigate(`/journals/${created.id}`, { replace: true })
      }
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>
    )
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{isEdit ? '编辑记录' : '写今日记录'}</h1>
          <p className="page-sub">想到什么写什么，不用完整</p>
        </div>
        <Button onClick={() => navigate(isEdit && id ? `/journals/${id}` : '/journals')}>取消</Button>
      </div>

      <Card>
        <Form<FormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={onFinish}
          initialValues={{ mood: 0 }}
        >
          {isEdit && (
            <Form.Item
              name="journalDate"
              label="日期"
              extra="补写时选错了日子，改这里即可，图片和心得会跟着走"
            >
              <DatePicker
                style={{ width: '100%' }}
                allowClear={false}
                // 与服务端容差一致：最多允许晚一天（设备时区领先服务端时，「今天」会早一天到）
                disabledDate={(d) => d.isAfter(dayjs().add(1, 'day'), 'day')}
              />
            </Form.Item>
          )}

          <Form.Item name="title" label="标题（可选）">
            <Input placeholder="给今天起个名字" maxLength={80} showCount />
          </Form.Item>

          <Form.Item name="mood" label="今天心情">
            <Segmented
              options={[
                ...MOOD_OPTIONS.map((m) => ({ value: m.value, label: `${m.emoji} ${m.label}` })),
                { value: 0, label: '不填' }
              ]}
            />
          </Form.Item>

          <Form.Item name="content" label="今天发生了什么">
            <Input.TextArea
              placeholder="记录事件、感受、想法……"
              autoSize={{ minRows: 8, maxRows: 24 }}
              maxLength={5000}
              showCount
            />
          </Form.Item>

          <Space orientation="vertical" size={12} style={{ width: '100%' }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              保存后会自动关联今天已打卡的习惯；图片可以在记录详情页上传。
            </Typography.Text>
            <Space>
              <Button type="primary" htmlType="submit" loading={saving}>
                {isEdit ? '保存修改' : '创建记录'}
              </Button>
              <Button onClick={() => navigate(isEdit && id ? `/journals/${id}` : '/journals')}>
                取消
              </Button>
            </Space>
          </Space>
        </Form>
      </Card>
    </div>
  )
}
