import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Alert,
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
  Switch,
  Tag,
  Typography
} from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import type { Category, FrequencyType, Habit, HabitCreatePayload, HabitType, HabitVariant } from '@/types'
import { apiCreateHabit, apiHabitDetail, apiUpdateHabit } from '@/api'
import { categoryLabel } from '@/utils/format'

interface VariantFormValue {
  id?: string
  name?: string
  description?: string
  durationMinutes?: number | null
}

interface FormValues {
  name: string
  identityTag?: string
  category: Category
  habitType: HabitType
  frequencyType: FrequencyType
  frequencyDays?: string[]
  frequencyTarget?: number
  execTime?: string
  execPlace?: string
  stackAfter?: string
  variants?: VariantFormValue[]
  pomodoroEnabled?: boolean
  pomodoroMinutes?: number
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

const MAX_VARIANTS = 8

/**
 * 习惯创建/编辑页。
 * - 新建：先选「培养好习惯 / 戒断坏习惯」，再进入对应类型的专属表单（流程与字段均区分）
 * - 编辑：类型创建后不可修改，字段文案按类型切换
 */
export default function HabitFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()

  const queryType = searchParams.get('type')
  const [habitType, setHabitType] = useState<HabitType | null>(
    !isEdit && (queryType === 'BAD' || queryType === 'GOOD') ? queryType : null
  )
  const [loaded, setLoaded] = useState<Habit | null>(null)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  // 同一路由下仅 query 变化（例如类型选择页点了「戒断坏习惯」，或表单里点「换一种类型」）
  // 组件不会重新挂载，useState 初始值不会重算，这里跟随 URL 同步，避免点了没反应
  useEffect(() => {
    if (isEdit) return
    if (queryType === 'BAD' || queryType === 'GOOD') {
      setHabitType(queryType)
    } else if (!queryType) {
      setHabitType(null)
    }
  }, [queryType, isEdit])

  const category = Form.useWatch('category', form) ?? (habitType === 'BAD' ? 'LIFE' : 'HEALTH')
  const frequencyType = Form.useWatch('frequencyType', form) ?? 'DAILY'
  const pomodoroEnabled = Form.useWatch('pomodoroEnabled', form)

  // 编辑模式加载详情（用 initialValues + key 重挂载初始化，避免 setFieldsValue 时序问题）
  useEffect(() => {
    if (!id) return
    let alive = true
    setLoading(true)
    apiHabitDetail(id)
      .then((h) => {
        if (!alive) return
        setHabitType(h.habitType === 'BAD' ? 'BAD' : 'GOOD')
        setLoaded(h)
      })
      .catch(() => {
        /* 错误提示已由请求拦截器统一处理 */
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  const initialValues = useMemo<Partial<FormValues>>(() => {
    if (isEdit && loaded) {
      const t: HabitType = loaded.habitType === 'BAD' ? 'BAD' : 'GOOD'
      const existing = loaded.variants ?? []
      // 旧数据兼容：只有 twoMinuteVersion、还没拆版本的，自动带入成一个「两分钟版本」
      const variants: VariantFormValue[] =
        existing.length > 0
          ? existing.map((v) => ({
              id: v.id,
              name: v.name,
              description: v.description,
              durationMinutes: v.durationMinutes
            }))
          : t === 'GOOD' && loaded.twoMinuteVersion
            ? [{ name: '两分钟版本', description: loaded.twoMinuteVersion }]
            : []
      return {
        name: loaded.name,
        identityTag: loaded.identityTag,
        category: loaded.category,
        habitType: t,
        frequencyType: loaded.frequencyType,
        frequencyDays: loaded.frequencyDays ? loaded.frequencyDays.split(',') : [],
        frequencyTarget: loaded.frequencyTarget,
        execTime: loaded.execTime,
        execPlace: loaded.execPlace,
        stackAfter: loaded.stackAfter,
        variants,
        pomodoroEnabled: Boolean(loaded.pomodoroEnabled),
        pomodoroMinutes: loaded.pomodoroMinutes ?? 25,
        isActive: loaded.isActive
      }
    }
    return {
      category: habitType === 'BAD' ? 'LIFE' : 'HEALTH',
      habitType: habitType ?? 'GOOD',
      frequencyType: 'DAILY',
      frequencyTarget: 3,
      frequencyDays: [],
      variants: [],
      pomodoroEnabled: false,
      pomodoroMinutes: 25,
      isActive: true
    }
  }, [isEdit, loaded, habitType])

  const onFinish = async (values: FormValues) => {
    if (!habitType) return
    setSaving(true)
    try {
      const isBad = habitType === 'BAD'
      const isLearning = values.category === 'LEARNING'
      const variants: HabitVariant[] = (values.variants ?? [])
        .filter((v) => v && v.name && v.name.trim())
        .map((v) => ({
          id: v.id,
          name: v.name!.trim(),
          description: v.description?.trim() || undefined,
          durationMinutes: v.durationMinutes || undefined
        }))

      const payload: HabitCreatePayload = {
        name: values.name.trim(),
        identityTag: values.identityTag?.trim() || undefined,
        category: values.category,
        habitType,
        frequencyType: isBad ? 'DAILY' : values.frequencyType,
        frequencyDays:
          !isBad && values.frequencyType === 'WEEKLY_DAYS' ? (values.frequencyDays ?? []).join(',') : undefined,
        frequencyTarget: !isBad && values.frequencyType === 'WEEKLY_COUNT' ? values.frequencyTarget : undefined,
        execTime: values.execTime?.trim() || undefined,
        execPlace: values.execPlace?.trim() || undefined,
        stackAfter: values.stackAfter?.trim() || undefined,
        variants: isBad ? undefined : variants,
        pomodoroEnabled: !isBad && isLearning ? Boolean(values.pomodoroEnabled) : false,
        pomodoroMinutes:
          !isBad && isLearning && values.pomodoroEnabled ? values.pomodoroMinutes || 25 : undefined
      }

      if (isEdit && id) {
        await apiUpdateHabit(id, { ...payload, isActive: values.isActive ? 1 : 0 })
        message.success('已保存修改')
      } else {
        await apiCreateHabit(payload)
        message.success(isBad ? '戒断习惯已创建，记得每天记录出现情况' : '好习惯已创建')
      }
      navigate('/habits')
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    } finally {
      setSaving(false)
    }
  }

  // ---------- 新建第一步：选择类型（区分两条创建流程） ----------
  if (!isEdit && !habitType) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-title">新建习惯</h1>
            <p className="page-sub">先选一个方向：培养一个好习惯，或戒断一个坏习惯</p>
          </div>
          <Button onClick={() => navigate('/habits')}>返回列表</Button>
        </div>
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Card hoverable className="hf-type-card" onClick={() => navigate('/habits/new?type=GOOD')}>
              <div style={{ fontSize: 30 }}>🌱</div>
              <Typography.Title level={4} style={{ margin: '10px 0 6px' }}>
                培养好习惯
              </Typography.Title>
              <Typography.Paragraph type="secondary" style={{ marginBottom: 14, minHeight: 66 }}>
                把想做的事变成日常：设定频率、执行时间地点，可拆成多个完成版本（如「完整训练」和「两分钟简化训练」），学习类还能开启番茄计时器。
              </Typography.Paragraph>
              <Button type="primary">开始培养 ›</Button>
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card hoverable className="hf-type-card" onClick={() => navigate('/habits/new?type=BAD')}>
              <div style={{ fontSize: 30 }}>⛓️</div>
              <Typography.Title level={4} style={{ margin: '10px 0 6px' }}>
                戒断坏习惯
              </Typography.Title>
              <Typography.Paragraph type="secondary" style={{ marginBottom: 14, minHeight: 66 }}>
                看清它何时出现：每天记录坏习惯出现次数与发生时间，0 次即「今天忍住了」。用趋势图和高发时段分布，看见自己的变化。
              </Typography.Paragraph>
              <Button>开始戒断 ›</Button>
            </Card>
          </Col>
        </Row>
      </div>
    )
  }

  if (loading || (isEdit && !loaded)) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 320 }}>
        <Spin />
      </div>
    )
  }

  const isBad = habitType === 'BAD'
  const isLearning = category === 'LEARNING'
  const title = isEdit ? (isBad ? '编辑戒断习惯' : '编辑好习惯') : isBad ? '戒断坏习惯' : '培养好习惯'
  const sub = isBad
    ? '看清它何时、在什么情境下出现，是戒断的第一步'
    : '把它做小、做具体，小到不可能失败'

  return (
    <div>
      <div className="page-head">
        <div>
          <Space size={8} wrap>
            <h1 className="page-title" style={{ margin: 0 }}>
              {title}
            </h1>
            <Tag color={isBad ? 'volcano' : 'orange'} variant="filled">
              {isBad ? '戒断模式' : '养成模式'}
            </Tag>
          </Space>
          <p className="page-sub" style={{ marginTop: 4 }}>
            {sub}
          </p>
        </div>
        <Space wrap>
          {!isEdit && (
            <Button onClick={() => navigate('/habits/new')}>换一种类型</Button>
          )}
          <Button onClick={() => navigate('/habits')}>返回列表</Button>
        </Space>
      </div>

      <Card>
        <Form<FormValues>
          key={`${isEdit ? loaded?.id : 'new'}-${habitType}`}
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={onFinish}
          initialValues={initialValues}
          onValuesChange={(changed) => {
            // 分类切到非学习类时自动关闭番茄开关，避免提交被后端拒绝
            if (changed && 'category' in changed && changed.category !== 'LEARNING') {
              form.setFieldsValue({ pomodoroEnabled: false })
            }
          }}
        >
          {isBad && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              title="戒断记录怎么用"
              description="每天记录它出现了几次、分别在什么时间。0 次 = 今天忍住了，记为连续戒断一天；出现 1 次及以上会如实记录（当日打卡撤销）。趋势图会展示近 7/14/30 天的变化与高发时段。"
            />
          )}

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="name"
                label={isBad ? '要戒断的习惯' : '习惯名称'}
                rules={[
                  { required: true, whitespace: true, message: isBad ? '请输入要戒断的习惯' : '请输入习惯名称' },
                  { max: 50, message: '名称不超过 50 字' }
                ]}
              >
                <Input
                  placeholder={isBad ? '例如：不刷短视频 / 不喝含糖饮料' : '例如：每天读 10 页书'}
                  maxLength={50}
                  showCount
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="identityTag"
                label={isBad ? '戒断宣言 / 身份标签（可选）' : '身份标签（可选）'}
              >
                <Input
                  placeholder={isBad ? '例如：我是一个不被手机控制的人' : '例如：我是一个持续学习者'}
                  maxLength={50}
                />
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

            {!isBad && (
              <Col xs={24} md={12}>
                <Form.Item name="frequencyType" label="频率">
                  <Radio.Group>
                    <Radio.Button value="DAILY">每天</Radio.Button>
                    <Radio.Button value="WEEKLY_DAYS">每周指定</Radio.Button>
                    <Radio.Button value="WEEKLY_COUNT">每周次数</Radio.Button>
                  </Radio.Group>
                </Form.Item>
              </Col>
            )}
            {!isBad && (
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
            )}

            <Col xs={24} md={12}>
              <Form.Item name="execTime" label={isBad ? '高发时段（可选）' : '执行时间（可选）'}>
                <Input
                  placeholder={isBad ? '例如：23:00 睡前 / 午休后' : '例如：07:30 / 午休后'}
                  maxLength={30}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="execPlace" label={isBad ? '高发场景 / 触发点（可选）' : '执行地点（可选）'}>
                <Input
                  placeholder={isBad ? '例如：床上刷手机 / 压力大时' : '例如：书桌前'}
                  maxLength={30}
                />
              </Form.Item>
            </Col>

            <Col xs={24}>
              <Form.Item name="stackAfter" label={isBad ? '替代行动（可选）' : '习惯叠加（可选）'}>
                <Input
                  placeholder={
                    isBad
                      ? '例如：想刷手机时，先喝杯水、出门走 2 分钟'
                      : '继「喝完早晨咖啡」之后，我将……'
                  }
                  maxLength={100}
                />
              </Form.Item>
            </Col>

            {/* ---------- 好习惯：完成版本 / 子任务 ---------- */}
            {!isBad && (
              <Col xs={24}>
                <div className="hf-form-section">
                  <div className="hf-form-section__title">完成版本 / 子任务（可选）</div>
                  <div className="hf-form-section__hint">
                    把习惯拆成不同难度或步骤的版本，例如腹肌训练 →「完整训练」+「两分钟简化训练」。当天完成任一版本都算有效打卡，并记录你实际完成的版本。
                  </div>
                </div>
                <Form.List
                  name="variants"
                  rules={[
                    {
                      validator: async (_: unknown, value: VariantFormValue[] | undefined) => {
                        const list = value ?? []
                        if (list.filter((v) => v?.name?.trim()).length > MAX_VARIANTS) {
                          throw new Error(`最多设置 ${MAX_VARIANTS} 个完成版本`)
                        }
                      }
                    }
                  ]}
                >
                  {(fields, { add, remove }, { errors }) => (
                    <>
                      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                        {fields.map((field, index) => (
                          <div key={field.key} className="hf-variant-row">
                            <div className="hf-variant-row__head">
                              <span className="muted" style={{ fontSize: 12 }}>
                                版本 {index + 1}
                              </span>
                              <Button
                                type="text"
                                size="small"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => remove(field.name)}
                              >
                                移除
                              </Button>
                            </div>
                            <Row gutter={[8, 8]}>
                              <Col xs={24} md={8}>
                                <Form.Item
                                  name={[field.name, 'name']}
                                  style={{ marginBottom: 8 }}
                                  rules={[
                                    { required: true, whitespace: true, message: '请输入版本名称' },
                                    { max: 50, message: '不超过 50 字' }
                                  ]}
                                >
                                  <Input placeholder="版本名称，如：完整训练" maxLength={50} />
                                </Form.Item>
                              </Col>
                              <Col xs={16} md={10}>
                                <Form.Item name={[field.name, 'description']} style={{ marginBottom: 8 }}>
                                  <Input placeholder="说明（可选），如：全套 8 个动作" maxLength={100} />
                                </Form.Item>
                              </Col>
                              <Col xs={8} md={6}>
                                <Form.Item name={[field.name, 'durationMinutes']} style={{ marginBottom: 8 }}>
                                  <InputNumber min={1} max={1440} placeholder="时长(分)" style={{ width: '100%' }} />
                                </Form.Item>
                              </Col>
                            </Row>
                            {/* 已有版本回传 id，更新时原地改而不是删了重建 */}
                            <Form.Item name={[field.name, 'id']} hidden>
                              <Input />
                            </Form.Item>
                          </div>
                        ))}
                      </Space>
                      <Form.ErrorList errors={errors} />
                      <Button
                        type="dashed"
                        block
                        icon={<PlusOutlined />}
                        onClick={() => add({ name: '', description: '', durationMinutes: undefined })}
                        disabled={fields.length >= MAX_VARIANTS}
                        style={{ marginTop: fields.length ? 10 : 0 }}
                      >
                        添加完成版本
                      </Button>
                    </>
                  )}
                </Form.List>
              </Col>
            )}

            {/* ---------- 好习惯 · 学习类：番茄计时器 ---------- */}
            {!isBad && isLearning && (
              <Col xs={24} style={{ marginTop: 16 }}>
                <div className="hf-pomodoro-setting">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="hf-form-section__title">🍅 番茄计时器</div>
                    <div className="hf-form-section__hint" style={{ marginBottom: 0 }}>
                      学习类习惯可开启番茄钟，默认 25 分钟。开启后可在首页卡片或详情页启动计时，系统会按习惯统计已完成的番茄次数。
                    </div>
                  </div>
                  <Space size={12} wrap>
                    <Form.Item name="pomodoroEnabled" valuePropName="checked" noStyle>
                      <Switch checkedChildren="开启" unCheckedChildren="关闭" />
                    </Form.Item>
                    {pomodoroEnabled && (
                      <Form.Item
                        name="pomodoroMinutes"
                        noStyle
                        rules={[{ required: true, message: '请输入番茄时长' }]}
                      >
                        <InputNumber min={1} max={180} addonAfter="分钟" style={{ width: 132 }} />
                      </Form.Item>
                    )}
                  </Space>
                </div>
              </Col>
            )}

            {isEdit && (
              <Col xs={24} style={{ marginTop: 8 }}>
                <Form.Item name="isActive" label="启用中" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
            )}
          </Row>

          <Space wrap>
            <Button type="primary" htmlType="submit" loading={saving}>
              {isEdit ? '保存修改' : isBad ? '创建戒断习惯' : '创建好习惯'}
            </Button>
            <Button onClick={() => navigate('/habits')}>取消</Button>
          </Space>
        </Form>
      </Card>
    </div>
  )
}
