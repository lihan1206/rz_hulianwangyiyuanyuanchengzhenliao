import {
  AudioOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  SendOutlined,
  VideoCameraOutlined
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Image,
  Input,
  List,
  Row,
  Space,
  Tag,
  Timeline,
  Typography,
  message
} from 'antd';
import dayjs from 'dayjs';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { z } from 'zod';

import { clinicApi, type BookingDetail } from '../api/clinic';
import { getErrorText } from '../api/client';

interface Props {
  open: boolean;
  detail: BookingDetail | null;
  role: '患者' | '医生';
  currentUserId: number;
  onClose: () => void;
  onRefresh: (id: number) => Promise<void>;
  onAfterMutation: () => Promise<void>;
}

const textSchema = z.string().trim().min(1, '请输入消息内容').max(1000, '消息不能超过1000字');

const finishSchema = z.object({
  diagnosis_text: z.string().trim().min(4, '请填写诊断结论').max(120, '诊断结论不能超过120字'),
  advice_note: z.string().trim().min(6, '请填写医嘱建议').max(500, '医嘱建议不能超过500字'),
  chief_complaint: z.string().trim().min(6, '请填写主诉').max(500, '主诉不能超过500字'),
  diagnosis_result: z.string().trim().min(6, '请填写病情判断').max(500, '病情判断不能超过500字'),
  care_plan: z.string().trim().min(6, '请填写治疗方案').max(500, '治疗方案不能超过500字'),
  revisit_advice: z.string().trim().min(4, '请填写复诊建议').max(300, '复诊建议不能超过300字'),
  next_visit_text: z.string().trim().min(4, '请填写复诊时间建议').max(120, '复诊时间建议不能超过120字'),
  report_summary: z.string().trim().min(4, '请填写检查总结').max(300, '检查总结不能超过300字'),
  receiver_name: z.string().trim().max(40).optional().or(z.literal('')),
  receiver_phone: z.string().trim().max(20).optional().or(z.literal('')),
  receiver_address: z.string().trim().max(255).optional().or(z.literal('')),
  express_note: z.string().trim().max(80).optional().or(z.literal('')),
  items: z
    .array(
      z.object({
        drug_name: z.string().trim().min(2, '请填写药品名称'),
        dosage_text: z.string().trim().min(2, '请填写剂量'),
        usage_text: z.string().trim().min(2, '请填写用法'),
        days_count: z.number().min(1, '天数至少为1天').max(30, '天数不能超过30天')
      })
    )
    .min(1, '请至少添加一条处方药品')
});

function getStatusColor(status: string) {
  if (status === '待接诊') return 'gold';
  if (status === '接诊中') return 'processing';
  return 'success';
}

function isPdfAsset(path?: string) {
  return Boolean(path?.toLowerCase().endsWith('.pdf'));
}

function getEntryTagColor(mode?: string) {
  if (mode === '视频问诊') return 'geekblue';
  if (mode === '语音问诊') return 'gold';
  return 'green';
}

export function ConsultationDrawer({
  open,
  detail,
  role,
  currentUserId,
  onClose,
  onRefresh,
  onAfterMutation
}: Props) {
  const imageRef = useRef<HTMLInputElement | null>(null);
  const reportRef = useRef<HTMLInputElement | null>(null);
  const [textValue, setTextValue] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [reportPath, setReportPath] = useState('');
  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [finishBusy, setFinishBusy] = useState(false);
  const [finishForm] = Form.useForm();

  const messageItems = useMemo(() => detail?.messages ?? [], [detail]);
  const support = detail?.remote_support;
  const remoteTimeline = useMemo(() => {
    if (!detail) {
      return [];
    }
    return [
      {
        color: 'blue',
        children: `已提交远程问诊申请：${dayjs(detail.created_at).format('MM-DD HH:mm')}`
      },
      {
        color: support?.schedule_window ? 'green' : 'gray',
        children: support?.schedule_window ? `已进入排班时段：${support.schedule_window}` : '本次问诊未绑定医生排班时段'
      },
      {
        color: detail.status === '待接诊' ? 'blue' : 'green',
        children: detail.status === '待接诊' ? '等待医生进入线上接诊' : '医生已进入远程接诊'
      },
      {
        color: detail.messages.some((item) => item.msg_kind === '检查单') ? 'green' : 'gray',
        children: detail.messages.some((item) => item.msg_kind === '检查单') ? '已上传检查单或影像资料' : '尚未上传检查单'
      },
      {
        color: support?.revisit_advice ? 'green' : 'gray',
        children: support?.revisit_advice ? '已生成复诊建议' : '待生成复诊建议'
      },
      {
        color: support?.delivery_status && support.delivery_status !== '无需配送' ? 'green' : 'gray',
        children: support?.delivery_status === '待发货' ? '药品配送到家待发货' : '当前未填写配送到家信息'
      }
    ];
  }, [detail, support]);

  const reloadCurrent = async () => {
    if (!detail) {
      return;
    }
    await onRefresh(detail.id);
    await onAfterMutation();
  };

  const handleSendText = async () => {
    if (!detail) {
      return;
    }
    const parsed = textSchema.safeParse(textValue);
    if (!parsed.success) {
      message.error(parsed.error.issues[0]?.message || '请输入消息内容');
      return;
    }

    try {
      setBusy(true);
      await clinicApi.sendText(detail.id, parsed.data);
      setTextValue('');
      await reloadCurrent();
      message.success('消息已发送');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAsset = async (
    event: ChangeEvent<HTMLInputElement>,
    type: '图片' | '检查单'
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      if (type === '图片') {
        setImageBusy(true);
      } else {
        setReportBusy(true);
      }
      const nextPath = await clinicApi.uploadFile(file);
      if (type === '图片') {
        setImagePath(nextPath);
        message.success('检查图片上传成功');
      } else {
        setReportPath(nextPath);
        message.success('检查单上传成功');
      }
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      if (type === '图片') {
        setImageBusy(false);
      } else {
        setReportBusy(false);
      }
      event.target.value = '';
    }
  };

  const handleSendImage = async () => {
    if (!detail || !imagePath) {
      message.error('请先上传检查图片');
      return;
    }

    try {
      setBusy(true);
      await clinicApi.sendImage(detail.id, imagePath);
      setImagePath('');
      await reloadCurrent();
      message.success('检查图片已发送');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const handleSendReport = async () => {
    if (!detail || !reportPath) {
      message.error('请先上传检查单');
      return;
    }

    try {
      setBusy(true);
      await clinicApi.sendReport(detail.id, reportPath);
      setReportPath('');
      await reloadCurrent();
      message.success('检查单已发送');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async () => {
    if (!detail) {
      return;
    }
    try {
      setBusy(true);
      await clinicApi.acceptBooking(detail.id);
      await reloadCurrent();
      message.success('已进入接诊状态');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const handleEntryClick = () => {
    if (!support) {
      message.info('当前问诊入口尚未生成');
      return;
    }
    message.info(`${support.consult_mode}入口为当前版本占位模块，后续可继续接入实时音视频能力`);
  };

  const handleFinishVisit = async (values: unknown) => {
    if (!detail) {
      return;
    }
    const valueMap = (values as Record<string, unknown>) || {};
    const normalized = {
      ...valueMap,
      receiver_name: String(valueMap.receiver_name || '').trim() || undefined,
      receiver_phone: String(valueMap.receiver_phone || '').trim() || undefined,
      receiver_address: String(valueMap.receiver_address || '').trim() || undefined,
      express_note: String(valueMap.express_note || '').trim() || undefined,
      items:
        ((valueMap.items as Array<Record<string, unknown>> | undefined) || []).map((item) => ({
          ...item,
          days_count: Number(item.days_count)
        }))
    };

    const parsed = finishSchema.safeParse(normalized);
    if (!parsed.success) {
      message.error(parsed.error.issues[0]?.message || '请完善病历与处方信息');
      return;
    }

    try {
      setFinishBusy(true);
      await clinicApi.finishVisit(detail.id, parsed.data);
      finishForm.resetFields();
      await reloadCurrent();
      message.success('问诊已完成，病历、处方、复诊建议和配送信息已归档');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setFinishBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={860}
      title={detail ? `${detail.patient_name} · ${detail.doctor_name} 远程问诊` : '问诊详情'}
      extra={detail ? <Tag color={getStatusColor(detail.status)}>{detail.status}</Tag> : null}
    >
      {detail ? (
        <div className="drawer-stack">
          <Card bordered={false} className="remote-summary-card">
            <div className="remote-summary-head">
              <div>
                <Tag color={getEntryTagColor(support?.consult_mode)}>{support?.consult_mode || '图文问诊'}</Tag>
                <Typography.Title level={4} style={{ margin: '12px 0 6px' }}>
                  {role === '患者' ? '当前正在进行线上远程诊疗' : '当前正在处理患者远程诊疗任务'}
                </Typography.Title>
                <Typography.Paragraph className="muted-text" style={{ marginBottom: 0 }}>
                  {support?.entry_notice ||
                    (role === '患者' ? '你可以继续上传检查资料，并在线等待医生接诊。' : '请结合患者上传资料和沟通记录完成本次远程接诊。')}
                </Typography.Paragraph>
              </div>
              <div className="remote-pill-group">
                <span className="remote-pill">沟通记录 {detail.messages.length}</span>
                <span className="remote-pill">{detail.prescription ? '已开处方' : '待开处方'}</span>
                <span className="remote-pill">{detail.record ? '已归档病历' : '待归档病历'}</span>
              </div>
            </div>
            <Timeline items={remoteTimeline} />
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} xl={14}>
              <Card bordered={false} className="soft-card">
                <Descriptions column={2} size="small">
                  <Descriptions.Item label="预约时间">{dayjs(detail.book_slot).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
                  <Descriptions.Item label="科室医生">
                    {detail.department_name} {detail.doctor_title}
                  </Descriptions.Item>
                  <Descriptions.Item label="问诊方式">
                    <Tag color={getEntryTagColor(support?.consult_mode)}>{support?.consult_mode || '图文问诊'}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="排班时段">{support?.schedule_window || '未指定排班'}</Descriptions.Item>
                  <Descriptions.Item label="简要主诉">{detail.chief_note}</Descriptions.Item>
                  <Descriptions.Item label="联系方式">{detail.patient_phone}</Descriptions.Item>
                  <Descriptions.Item label="症状详情" span={2}>
                    {detail.detail_text || '未填写'}
                  </Descriptions.Item>
                </Descriptions>
                {role === '医生' && detail.status === '待接诊' ? (
                  <div className="action-bar">
                    <Button type="primary" icon={<CheckCircleOutlined />} onClick={handleAccept} loading={busy}>
                      开始远程接诊
                    </Button>
                  </div>
                ) : null}
              </Card>
            </Col>
            <Col xs={24} xl={10}>
              <Card bordered={false} className="soft-card" title="远程入口占位">
                <Space direction="vertical" className="full-width" size={12}>
                  <button type="button" className="entry-card" onClick={handleEntryClick}>
                    <div className="entry-card-head">
                      <Space>
                        {support?.consult_mode === '视频问诊' ? <VideoCameraOutlined /> : support?.consult_mode === '语音问诊' ? <AudioOutlined /> : <FileTextOutlined />}
                        <strong>{support?.consult_mode || '图文问诊'}入口</strong>
                      </Space>
                      <Tag color="processing">占位</Tag>
                    </div>
                    <span>{support?.entry_notice || '医生接诊后可从这里进入远程会话入口。'}</span>
                  </button>
                  <div className="entry-tip-box">
                    <strong>检查单上传</strong>
                    <span>支持图片和 PDF，适合上传化验单、检验报告、影像截图等资料。</span>
                  </div>
                </Space>
              </Card>
            </Col>
          </Row>

          <Card bordered={false} className="soft-card" title="远程图文与检查资料沟通">
            {messageItems.length ? (
              <List
                dataSource={messageItems}
                renderItem={(item) => {
                  const mine = item.sender_id === currentUserId;
                  return (
                    <List.Item className={mine ? 'msg-row mine' : 'msg-row'}>
                      <div className={mine ? 'msg-bubble mine' : 'msg-bubble'}>
                        <div className="msg-meta">
                          <span>{item.sender_name}</span>
                          <span>{item.sender_role}</span>
                          <span>{dayjs(item.created_at).format('MM-DD HH:mm')}</span>
                        </div>
                        {item.msg_kind === '图片' && item.asset_path ? (
                          <Image src={item.asset_path} alt="问诊图片" className="chat-image" />
                        ) : null}
                        {item.msg_kind === '检查单' && item.asset_path ? (
                          <a href={item.asset_path} target="_blank" rel="noreferrer" className="report-link">
                            <FilePdfOutlined />
                            <span>{isPdfAsset(item.asset_path) ? '查看检查单 PDF' : '查看检查资料'}</span>
                          </a>
                        ) : null}
                        {item.body_text ? <Typography.Paragraph>{item.body_text}</Typography.Paragraph> : null}
                      </div>
                    </List.Item>
                  );
                }}
              />
            ) : (
              <Empty description="当前暂无沟通记录" />
            )}

            {detail.status !== '已完成' ? (
              <>
                <Divider />
                <Input.TextArea
                  rows={4}
                  value={textValue}
                  maxLength={1000}
                  onChange={(event) => setTextValue(event.target.value)}
                  placeholder="输入本次远程问诊沟通内容"
                />
                <div className="composer-bar">
                  <Space wrap>
                    <Button icon={<CameraOutlined />} onClick={() => imageRef.current?.click()} loading={imageBusy}>
                      上传检查图片
                    </Button>
                    <Button icon={<FileTextOutlined />} onClick={() => reportRef.current?.click()} loading={reportBusy}>
                      上传检查单
                    </Button>
                    {imagePath ? <Tag color="blue">图片已就绪</Tag> : null}
                    {reportPath ? <Tag color="purple">检查单已就绪</Tag> : null}
                    <input
                      ref={imageRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      hidden
                      onChange={(event) => void handleUploadAsset(event, '图片')}
                    />
                    <input
                      ref={reportRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      hidden
                      onChange={(event) => void handleUploadAsset(event, '检查单')}
                    />
                  </Space>
                  <Space wrap>
                    <Button onClick={handleSendImage} disabled={!imagePath} loading={busy}>
                      发送检查图片
                    </Button>
                    <Button onClick={handleSendReport} disabled={!reportPath} loading={busy}>
                      发送检查单
                    </Button>
                    <Button type="primary" icon={<SendOutlined />} onClick={handleSendText} loading={busy}>
                      发送问诊内容
                    </Button>
                  </Space>
                </div>
              </>
            ) : null}
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} xl={12}>
              <Card bordered={false} className="soft-card" title="远程电子处方" extra={<FileTextOutlined />}>
                {detail.prescription ? (
                  <>
                    <Descriptions column={1} size="small">
                      <Descriptions.Item label="诊断结论">{detail.prescription.diagnosis_text}</Descriptions.Item>
                      <Descriptions.Item label="医嘱建议">{detail.prescription.advice_note}</Descriptions.Item>
                    </Descriptions>
                    <Divider />
                    <List
                      dataSource={detail.prescription.items}
                      renderItem={(item) => (
                        <List.Item>
                          <List.Item.Meta
                            title={item.drug_name}
                            description={`${item.dosage_text} ｜ ${item.usage_text} ｜ ${item.days_count}天`}
                          />
                        </List.Item>
                      )}
                    />
                  </>
                ) : (
                  <Empty description="暂未开具处方" />
                )}
              </Card>
            </Col>
            <Col xs={24} xl={12}>
              <Card bordered={false} className="soft-card" title="检查总结与复诊建议">
                {support?.revisit_advice || support?.report_summary ? (
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="检查总结">{support?.report_summary || '暂无'}</Descriptions.Item>
                    <Descriptions.Item label="复诊建议">{support?.revisit_advice || '暂无'}</Descriptions.Item>
                    <Descriptions.Item label="建议复诊时间">{support?.next_visit_text || '暂无'}</Descriptions.Item>
                  </Descriptions>
                ) : (
                  <Empty description="当前暂无复诊建议" />
                )}
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} xl={12}>
              <Card bordered={false} className="soft-card" title="远程电子病历">
                {detail.record ? (
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="主诉">{detail.record.chief_complaint}</Descriptions.Item>
                    <Descriptions.Item label="病情判断">{detail.record.diagnosis_result}</Descriptions.Item>
                    <Descriptions.Item label="治疗方案">{detail.record.care_plan}</Descriptions.Item>
                  </Descriptions>
                ) : (
                  <Empty description="当前暂无病历记录" />
                )}
              </Card>
            </Col>
            <Col xs={24} xl={12}>
              <Card bordered={false} className="soft-card" title="药品配送到家">
                {support?.delivery_status && support.delivery_status !== '无需配送' ? (
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="配送状态">{support.delivery_status}</Descriptions.Item>
                    <Descriptions.Item label="收件人">{support.receiver_name}</Descriptions.Item>
                    <Descriptions.Item label="联系电话">{support.receiver_phone}</Descriptions.Item>
                    <Descriptions.Item label="收货地址">{support.receiver_address}</Descriptions.Item>
                    <Descriptions.Item label="配送说明">{support.express_note || '药师审核后安排配送'}</Descriptions.Item>
                  </Descriptions>
                ) : (
                  <Empty description="当前未填写配送到家信息" />
                )}
              </Card>
            </Col>
          </Row>

          {role === '医生' && detail.status !== '已完成' ? (
            <Card bordered={false} className="soft-card" title="完成远程接诊">
              <Form
                form={finishForm}
                layout="vertical"
                initialValues={{ items: [{ drug_name: '', dosage_text: '', usage_text: '', days_count: 3 }] }}
                onFinish={handleFinishVisit}
              >
                <Form.Item label="诊断结论" name="diagnosis_text">
                  <Input maxLength={120} />
                </Form.Item>
                <Form.Item label="医嘱建议" name="advice_note">
                  <Input.TextArea rows={3} maxLength={500} />
                </Form.Item>
                <Form.Item label="主诉" name="chief_complaint">
                  <Input.TextArea rows={3} maxLength={500} />
                </Form.Item>
                <Form.Item label="病情判断" name="diagnosis_result">
                  <Input.TextArea rows={3} maxLength={500} />
                </Form.Item>
                <Form.Item label="治疗方案" name="care_plan">
                  <Input.TextArea rows={3} maxLength={500} />
                </Form.Item>
                <Row gutter={16}>
                  <Col xs={24} xl={12}>
                    <Form.Item label="检查总结" name="report_summary">
                      <Input.TextArea rows={3} maxLength={300} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} xl={12}>
                    <Form.Item label="复诊建议" name="revisit_advice">
                      <Input.TextArea rows={3} maxLength={300} />
                    </Form.Item>
                  </Col>
                </Row>
                <Form.Item label="建议复诊时间" name="next_visit_text">
                  <Input maxLength={120} placeholder="例如：3天后线上复诊评估体温与咳嗽变化" />
                </Form.Item>
                <Divider />
                <Typography.Title level={5}>处方药品</Typography.Title>
                <Form.List name="items">
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((field, index) => (
                        <Card
                          key={field.key}
                          size="small"
                          className="drug-card"
                          title={`药品 ${index + 1}`}
                          extra={
                            fields.length > 1 ? (
                              <Button type="link" danger onClick={() => remove(field.name)}>
                                删除
                              </Button>
                            ) : null
                          }
                        >
                          <Space direction="vertical" className="full-width">
                            <Form.Item {...field} label="药品名称" name={[field.name, 'drug_name']}>
                              <Input />
                            </Form.Item>
                            <Form.Item {...field} label="剂量" name={[field.name, 'dosage_text']}>
                              <Input />
                            </Form.Item>
                            <Form.Item {...field} label="用法" name={[field.name, 'usage_text']}>
                              <Input />
                            </Form.Item>
                            <Form.Item {...field} label="天数" name={[field.name, 'days_count']}>
                              <Input type="number" min={1} max={30} />
                            </Form.Item>
                          </Space>
                        </Card>
                      ))}
                      <Button onClick={() => add({ drug_name: '', dosage_text: '', usage_text: '', days_count: 3 })}>
                        新增药品
                      </Button>
                    </>
                  )}
                </Form.List>
                <Divider />
                <Typography.Title level={5}>配送到家信息</Typography.Title>
                <Row gutter={16}>
                  <Col xs={24} xl={8}>
                    <Form.Item label="收件人" name="receiver_name">
                      <Input maxLength={40} placeholder="如不配送可留空" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} xl={8}>
                    <Form.Item label="联系电话" name="receiver_phone">
                      <Input maxLength={20} placeholder="如不配送可留空" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} xl={8}>
                    <Form.Item label="配送说明" name="express_note">
                      <Input maxLength={80} placeholder="例如：下午送达，门诊药房发出" />
                    </Form.Item>
                  </Col>
                </Row>
                <Form.Item label="收货地址" name="receiver_address">
                  <Input.TextArea rows={2} maxLength={255} placeholder="填写后将作为药品配送到家地址" />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={finishBusy}>
                  提交病历并结束远程诊疗
                </Button>
              </Form>
            </Card>
          ) : null}
        </div>
      ) : (
        <Empty description="请选择一条问诊记录" />
      )}
    </Drawer>
  );
}
