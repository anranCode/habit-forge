import { useMemo, useState } from 'react'
import { App, Form, Input, Modal, Rate, Segmented, Typography } from 'antd'
import type { Reflection } from '@/types'
import { apiCreateJournal, apiCreateReflection, apiTodayJournal, apiUpdateReflection } from '@/api'
import { FEELING_OPTIONS } from '@/utils/format'
import { todayStr } from '@/utils/date'

interface Props {
  open: boolean
  /** 只用到 id / name / checkedToday，所以不要求完整的 Habit，日记页可以只传必要字段 */
  habit: { id: string; name: string; checkedToday?: boolean } | null
  /** 已有心得则进入编辑模式 */
  reflection: Reflection | null
  onClose: () => void
  onSaved: () => void
}

interface FormValues {
  result: number
  feeling?: number
  difficulty?: number
  reason?: string
  obstacle?: string
  learning?: string
  adjustment?: string
}

const FIELDS = [
  { name: 'reason', done: '为什么今天能做到？', miss: '为什么今天没做到？', ph: '想想背后的原因…' },
  { name: 'obstacle', done: '遇到了什么困难？', miss: '遇到了什么困难？', ph: '环境 / 状态 / 干扰…' },
  { name: 'learning', done: '今天学到了什么？', miss: '今天学到了什么？', ph: '一点点发现也是收获' },
  { name: 'adjustment', done: '明天准备怎么调整？', miss: '明天准备怎么调整？', ph: '让明天更容易的小改变' }
] as const

/** 只有「原因」这一栏会随完成情况换标题，其余四栏文案相同 */
const CONDITIONAL_FIELD = 'reason'

export default function ReflectionModal({ open, habit, reflection, onClose, onSaved }: Props) {
  const [form] = Form.useForm<FormValues>()
  const { message } = App.useApp()
  const [saving, setSaving] = useState(false)
  const result = Form.useWatch('result', form) ?? 1

  /**
   * 用 initialValues + key 重挂载初始化，而不是 setFieldsValue。
   *
   * Modal 带 destroyOnHidden，Form 每次打开都会重新挂载；如果靠 effect 里 setFieldsValue，
   * 就得赌「副作用跑在字段注册之后」，一旦顺序变了就会出现编辑时字段是空的。
   * 把初值算成 initialValues、key 带上打开状态，重挂载即是准的，不依赖时序。
   */
  const initialValues = useMemo<FormValues>(() => {
    if (reflection) {
      return {
        result: reflection.result,
        feeling: reflection.feeling,
        difficulty: reflection.difficulty || 0,
        reason: reflection.reason,
        obstacle: reflection.obstacle,
        learning: reflection.learning,
        adjustment: reflection.adjustment
      }
    }
    return {
      result: habit?.checkedToday ? 1 : 0,
      feeling: undefined,
      difficulty: 0,
      reason: '',
      obstacle: '',
      learning: '',
      adjustment: ''
    }
  }, [reflection, habit])

  const formKey = `${open ? 'open' : 'closed'}-${reflection?.id ?? 'new'}-${habit?.id ?? 'none'}`

  /** 确保今日日记存在：心得必须挂在某篇日记下 */
  const ensureTodayJournal = async (): Promise<string> => {
    const today = todayStr()
    const existing = await apiTodayJournal(today)
    if (existing) return existing.id
    // 必须显式带上日期：不传就用服务端当天。设备与服务端时区不一致时，
    // 这条心得会被挂到「昨天」那篇上，用户在今天的列表里根本看不见。
    const created = await apiCreateJournal({ journalDate: today })
    return created.id
  }

  const handleOk = async () => {
    if (!habit) return
    const values = await form.validateFields()
    setSaving(true)
    try {
      const payload = {
        result: values.result,
        feeling: values.feeling,
        difficulty: values.difficulty || undefined,
        reason: values.reason?.trim() || undefined,
        obstacle: values.obstacle?.trim() || undefined,
        learning: values.learning?.trim() || undefined,
        adjustment: values.adjustment?.trim() || undefined
      }
      if (reflection) {
        await apiUpdateReflection(reflection.id, payload)
      } else {
        const journalId = await ensureTodayJournal()
        await apiCreateReflection({ journalId, habitId: habit.id, ...payload })
      }
      message.success('心得已记录')
      onSaved()
      onClose()
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={`${reflection ? '编辑心得' : '记录心得'}${habit ? ` · ${habit.name}` : ''}`}
      okText={reflection ? '保存修改' : '记入今日记录'}
      cancelText="取消"
      onOk={handleOk}
      onCancel={onClose}
      confirmLoading={saving}
      destroyOnHidden
      width={560}
    >
      <Form<FormValues>
        key={formKey}
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={initialValues}
        style={{ marginTop: 12 }}
      >
        <Form.Item
          name="result"
          label="完成情况"
          rules={[{ required: true, message: '请选择完成情况' }]}
        >
          <Segmented
            block
            options={[
              { value: 1, label: '✅ 完成' },
              { value: 0, label: '❌ 未完成' }
            ]}
          />
        </Form.Item>

        <Form.Item name="feeling" label="今天感觉">
          <Segmented
            block
            options={FEELING_OPTIONS.map((f) => ({ value: f.value, label: `${f.emoji} ${f.label}` }))}
          />
        </Form.Item>

        <Form.Item name="difficulty" label="今天这件事有多难">
          <Rate count={5} />
        </Form.Item>

        {FIELDS.map((f) => (
          <Form.Item
            key={f.name}
            name={f.name}
            label={f.name === CONDITIONAL_FIELD && result !== 1 ? f.miss : f.done}
          >
            <Input.TextArea rows={2} maxLength={500} showCount placeholder={f.ph} autoSize={{ minRows: 2, maxRows: 5 }} />
          </Form.Item>
        ))}
      </Form>

      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        心得会挂在今天的记录下；如果今天还没写记录，会自动创建一条。
      </Typography.Text>
    </Modal>
  )
}
