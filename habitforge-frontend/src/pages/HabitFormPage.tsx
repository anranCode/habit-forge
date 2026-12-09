import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Checkbox,
  Col,
  Form,
  Input,
  InputNumber,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Switch
} from 'antd'
import type { Category, FrequencyType, HabitCreatePayload, HabitType } from '@/types'
import { apiCreateHabit, apiHabitDetail, apiUpdateHabit } from '@/api'
import { categoryLabel } from '@/utils/format'

interface FormValues {
  name: string
  identityTag?: string
  category: Category
  habitType: HabitType
  frequencyType: FrequencyType
  frequencyDays?: string[]
  frequencyTarget?: number
  twoMinuteVersion?: string
  execTime?: string
  execPlace?: string
  stackAfter?: string
  isActive?: boolean
}

const WEEK_DAYS = [
  { label: '一', value: '1' },
  { label: '二', value: '2' },
  { label: '三', value: '3' },
  { label: '四', value: '4' },
  { label: '五', value: '5' },
  { label: '六', value: '6' },
  { label: '日', value: '7' }
]

export default function HabitFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const frequencyType = Form.useWatch('frequencyType', form) ?? 'DAILY'

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const h = await apiHabitDetail(id)
      form.setFieldsValue({
        name: h.name,
        identityTag: h.identityTag,
        category: h.category,
        habitType: h.habitType ?? 'GOOD',
        frequencyType: h.frequencyType,
        frequencyDays: h.frequencyDays ? h.frequencyDays.split(',') : [],
        frequencyTarget: h.frequencyTarget,
        twoMinuteVersion: h.twoMinuteVersion,
        execTime: h.execTime,
        execPlace: h.execPlace,
        stackAfter: h.stackAfter,
        isActive: h.isActive
      })
    } finally {
      setLoading(false)
    }
  }, [id, form])

  useEffect(() => {
    void load()
  }, [load])

  const onFinish = async (values: FormValues) => {
    setSaving(true)
    try {
      const payload: HabitCreatePayload = {
        name: values.name.trim(),
        identityTag: values.identityTag?.trim() || undefined,
        category: values.category,
        habitType: values.habitType,
        frequencyType: values.frequencyType,
        frequencyDays:
          values.frequencyType === 'WEEKLY_DAYS' ? (values.frequencyDays ?? []).join(',') : undefined,
        frequencyTarget: values.frequencyType === 'WEEKLY_COUNT' ? values.frequencyTarget : undefined,
        twoMinuteVersion: values.twoMinuteVersion?.trim() || undefined,
        execTime: values.execTime?.trim() || undefined,
        execPlace: values.execPlace?.trim() || undefined,
        stackAfter: values.stackAfter?.trim() || undefined
      }

      if (isEdit && id) {
        await apiUpdateHabit(id, { ...payload, isActive: values.isActive ? 1 : 0 })
        message.success('已保存修改')
      } else {
        await apiCreateHabit(payload)
        message.success('习惯已创建')
      }
      navigate('/habits')
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 320 }}>
        <Spin />
      </div>
    )
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{isEdit ? '编辑习惯' : '创建新习惯'}</h1>
          <p className="page-sub">把它做小、做具体，小到不可能失败</p>
        </div>
        <Button onClick={() => navigate('/habits')}>返回列表</Button>
      </div>

      <Card>
        <Form<FormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={onFinish}
          initialValues={{
            category: 'HEALTH',
            habitType: 'GOOD',
            frequencyType: 'DAILY',
            frequencyTarget: 3,
            frequencyDays: [],
            isActive: true
          }}
        >
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="name"
                label="习惯名称"
                rules={[
                  { required: true, message: '请输入习惯名称' },
                  { max: 50, message: '名称不超过 50 字' }
                ]}
              >
                <Input placeholder="例如：每天读 10 页书" maxLength={50} showCount />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="identityTag" label="身份标签（可选）">
                <Input placeholder="例如：我是一个持续学习者" maxLength={50} />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item name="category" label="分类">
                <Select
                  options={(Object.keys(categoryLabel) as Category[]).map((c) => ({
                    value: c,
                    label: categoryLabel[c]
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="habitType" label="习惯类型">
                <Radio.Group>
                  <Radio.Button value="GOOD">养成好习惯</Radio.Button>
                  <Radio.Button value="BAD">戒断坏习惯</Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item name="frequencyType" label="频率">
                <Radio.Group>
                  <Radio.Button value="DAILY">每天</Radio.Button>
                  <Radio.Button value="WEEKLY_DAYS">每周指定</Radio.Button>
                  <Radio.Button value="WEEKLY_COUNT">每周次数</Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              {frequencyType === 'WEEKLY_DAYS' && (
                <Form.Item
                  name="frequencyDays"
                  label="哪几天"
                  rules={[{ required: true, message: '请至少选择一天' }]}
                >
                  <Checkbox.Group options={WEEK_DAYS} />
                </Form.Item>
              )}
              {frequencyType === 'WEEKLY_COUNT' && (
                <Form.Item
                  name="frequencyTarget"
                  label="每周目标次数"
                  rules={[{ required: true, message: '请输入目标次数' }]}
                >
                  <InputNumber min={1} max={7} style={{ width: 120 }} addonAfter="次" />
                </Form.Item>
              )}
            </Col>

            <Col xs={24} md={12}>
              <Form.Item name="execTime" label="执行时间（可选）">
                <Input placeholder="例如：07:30 / 午休后" maxLength={30} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="execPlace" label="执行地点（可选）">
                <Input placeholder="例如：书桌前" maxLength={30} />
              </Form.Item>
            </Col>

            <Col xs={24}>
              <Form.Item name="twoMinuteVersion" label="两分钟版本（可选）">
                <Input placeholder="太难时只做这一步，例如：只读一页" maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="stackAfter" label="习惯叠加（可选）">
                <Input placeholder="继「喝完早晨咖啡」之后，我将……" maxLength={100} />
              </Form.Item>
            </Col>

            {isEdit && (
              <Col xs={24}>
                <Form.Item name="isActive" label="启用中" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
            )}
          </Row>

          <Space>
            <Button type="primary" htmlType="submit" loading={saving}>
              {isEdit ? '保存修改' : '创建习惯'}
            </Button>
            <Button onClick={() => navigate('/habits')}>取消</Button>
          </Space>
        </Form>
      </Card>
    </div>
  )
}
