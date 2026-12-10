import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Col,
  Empty,
  Image,
  List,
  Popconfirm,
  Row,
  Space,
  Spin,
  Tag,
  Typography,
  Upload
} from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { JournalDetail as JournalDetailType, Reflection } from '@/types'
import {
  apiDeleteImage,
  apiDeleteJournal,
  apiDeleteReflection,
  apiJournalDetail,
  apiReflectionsByJournal,
  apiUploadImage
} from '@/api'
import ReflectionModal from '@/components/ReflectionModal'
import { feelingEmoji, moodEmoji, moodLabel } from '@/utils/format'
import { imageUrl } from '@/utils/storage'

export default function JournalDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { message } = App.useApp()

  const [loading, setLoading] = useState(true)
  const [journal, setJournal] = useState<JournalDetailType | null>(null)
  const [reflections, setReflections] = useState<Reflection[]>([])
  const [uploading, setUploading] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorHabit, setEditorHabit] = useState<{ id: string; name: string } | null>(null)
  const [editorReflection, setEditorReflection] = useState<Reflection | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [j, rs] = await Promise.all([
        apiJournalDetail(id),
        apiReflectionsByJournal(id).catch(() => [])
      ])
      setJournal(j)
      setReflections(rs)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const removeJournal = async () => {
    if (!id) return
    try {
      await apiDeleteJournal(id)
      message.success('记录已删除')
      navigate('/journals', { replace: true })
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    }
  }

  const removeImage = async (imageId: string) => {
    if (!id) return
    try {
      await apiDeleteImage(id, imageId)
      message.success('图片已删除')
      void load()
    } catch {
      /* 错误提示已由请求拦截器统一处理 */
    }
  }

  const openNewReflection = () => {
    if (!journal?.habits.length) {
      message.info('这篇记录还没有关联习惯，先打卡再看')
      return
    }
    setEditorHabit({ id: journal.habits[0].id, name: journal.habits[0].name })
    setEditorReflection(null)
    setEditorOpen(true)
  }

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 320 }}>
        <Spin />
      </div>
    )
  }

  if (!journal) return <Empty description="记录不存在" />

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {moodEmoji(journal.mood)} {journal.title || `${journal.journalDate} 的记录`}
          </h1>
          <p className="page-sub">
            {dayjs(journal.journalDate).format('YYYY 年 M 月 D 日 dddd')}
            {journal.mood ? ` · 心情：${moodLabel(journal.mood)}` : ''}
          </p>
        </div>
        <Space wrap>
          <Button icon={<EditOutlined />} onClick={() => navigate(`/journals/${journal.id}/edit`)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这篇记录？"
            description="记录下的心得也会一起删除，且不可恢复。"
            okText="删除"
            okButtonProps={{ danger: true }}
            cancelText="取消"
            onConfirm={() => void removeJournal()}
          >
            <Button danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
          <Button onClick={() => navigate('/journals')}>返回列表</Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card size="small" title="今天发生了什么">
            {journal.content ? (
              <div className="journal-content">{journal.content}</div>
            ) : (
              <Typography.Text type="secondary">这篇记录还没有正文，只有心得。</Typography.Text>
            )}
          </Card>

          <Card
            size="small"
            title={`图片（${journal.images.length}）`}
            style={{ marginTop: 16 }}
            extra={
              <Upload
                accept="image/*"
                showUploadList={false}
                customRequest={async ({ file, onSuccess, onError }) => {
                  setUploading(true)
                  try {
                    await apiUploadImage(journal.id, file as File)
                    onSuccess?.({})
                    message.success('图片已上传')
                    void load()
                  } catch (e) {
                    onError?.(e as Error)
                  } finally {
                    setUploading(false)
                  }
                }}
              >
                <Button size="small" icon={<UploadOutlined />} loading={uploading}>
                  上传图片
                </Button>
              </Upload>
            }
          >
            {journal.images.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有图片" />
            ) : (
              <Image.PreviewGroup>
                <Space wrap size={12}>
                  {journal.images.map((img) => (
                    <div key={img.id} style={{ position: 'relative' }}>
                      <Image
                        src={imageUrl(img.url ?? img.objectKey)}
                        alt={img.originalName ?? ''}
                        width={104}
                        height={104}
                        style={{ objectFit: 'cover', borderRadius: 8 }}
                      />
                      <Popconfirm
                        title="删除这张图片？"
                        okText="删除"
                        okButtonProps={{ danger: true }}
                        cancelText="取消"
                        onConfirm={() => void removeImage(img.id)}
                      >
                        <Button
                          size="small"
                          danger
                          type="primary"
                          shape="circle"
                          icon={<DeleteOutlined />}
                          style={{ position: 'absolute', top: -6, right: -6 }}
                        />
                      </Popconfirm>
                    </div>
                  ))}
                </Space>
              </Image.PreviewGroup>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card size="small" title={`关联习惯（${journal.habits.length}）`} style={{ marginBottom: 16 }}>
            {journal.habits.length === 0 ? (
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                没有关联习惯
              </Typography.Text>
            ) : (
              <Space wrap size={[6, 6]}>
                {journal.habits.map((h) => (
                  <Tag key={h.id} color="orange" variant="filled" style={{ cursor: 'pointer' }}>
                    <a onClick={() => navigate(`/habits/${h.id}`)}>{h.name}</a>
                  </Tag>
                ))}
              </Space>
            )}
          </Card>

          <Card
            size="small"
            title={`习惯心得（${reflections.length}）`}
            extra={
              <Button size="small" type="link" icon={<PlusOutlined />} onClick={openNewReflection}>
                新增
              </Button>
            }
          >
            {reflections.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有心得" />
            ) : (
              <List
                dataSource={reflections}
                renderItem={(r) => (
                  <List.Item
                    style={{ paddingInline: 0 }}
                    actions={[
                      <Button
                        key="edit"
                        type="link"
                        size="small"
                        onClick={() => {
                          setEditorHabit({ id: r.habitId, name: r.habitName ?? '习惯' })
                          setEditorReflection(r)
                          setEditorOpen(true)
                        }}
                      >
                        编辑
                      </Button>,
                      <Popconfirm
                        key="del"
                        title="删除这条心得？"
                        okText="删除"
                        okButtonProps={{ danger: true }}
                        cancelText="取消"
                        onConfirm={async () => {
                          await apiDeleteReflection(r.id)
                          message.success('已删除')
                          void load()
                        }}
                      >
                        <Button type="link" size="small" danger>
                          删除
                        </Button>
                      </Popconfirm>
                    ]}
                  >
                    <Space orientation="vertical" size={4} style={{ width: '100%' }}>
                      <Space size={6} wrap>
                        <Typography.Text strong style={{ fontSize: 13 }}>
                          {r.habitName ?? '习惯'}
                        </Typography.Text>
                        <Tag color={r.result === 1 ? 'success' : 'error'} variant="filled">
                          {r.result === 1 ? '完成' : '未完成'}
                        </Tag>
                        {r.feeling ? <span>{feelingEmoji(r.feeling)}</span> : null}
                        {r.difficulty ? (
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            难度 {r.difficulty}/5
                          </Typography.Text>
                        ) : null}
                      </Space>
                      {r.reason && (
                        <Typography.Text style={{ fontSize: 13 }} type="secondary">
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

      <ReflectionModal
        open={editorOpen}
        habit={editorHabit}
        reflection={editorReflection}
        onClose={() => setEditorOpen(false)}
        onSaved={() => void load()}
      />
    </div>
  )
}
