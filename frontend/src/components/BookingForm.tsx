import { CalendarOutlined, ClockCircleOutlined, VideoCameraOutlined } from '@ant-design/icons';
import { Button, Card, Col, DatePicker, Form, Input, Row, Select, Space, Tag, Typography, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { z } from 'zod';

import type { BookingCreatePayload, DoctorCard, ScheduleItem } from '../api/clinic';

interface BookingFormValues {
  department_name?: string;
  doctor_id?: number;
  consult_mode?: '图文问诊' | '语音问诊' | '视频问诊';
  schedule_id?: number;
  book_slot?: Dayjs;
  chief_note?: string;
  detail_text?: string;
}

interface Props {
  departments: string[];
  doctors: DoctorCard[];
  schedules: ScheduleItem[];
  loading: boolean;
  onDepartmentChange: (department: string) => void;
  onDoctorChange: (doctorId?: number) => void;
  onSubmit: (payload: BookingCreatePayload) => Promise<void>;
}

const bookingSchema = z
  .object({
    doctor_id: z.number({ required_error: '请选择医生' }),
    consult_mode: z.enum(['图文问诊', '语音问诊', '视频问诊'], { message: '请选择问诊方式' }),
    schedule_id: z.number().optional(),
    book_slot: z.custom<Dayjs | undefined>((value) => value === undefined || dayjs.isDayjs(value), { message: '请选择问诊时间' }),
    chief_note: z.string().trim().min(4, '请填写简要主诉').max(120, '主诉不能超过120字'),
    detail_text: z.string().trim().min(6, '请补充症状详情').max(500, '详情不能超过500字')
  })
  .superRefine((values, ctx) => {
    if (!values.schedule_id && !values.book_slot) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: '请选择排班时段或手动预约时间', path: ['schedule_id'] });
    }
  });

export function BookingForm({
  departments,
  doctors,
  schedules,
  loading,
  onDepartmentChange,
  onDoctorChange,
  onSubmit
}: Props) {
  const [form] = Form.useForm<BookingFormValues>();
  const watchDoctorId = Form.useWatch('doctor_id', form);
  const watchConsultMode = Form.useWatch('consult_mode', form);
  const matchedSchedules = schedules.filter((item) => !watchConsultMode || item.service_mode === watchConsultMode);

  const handleFinish = async (values: BookingFormValues) => {
    const parsed = bookingSchema.safeParse(values);
    if (!parsed.success) {
      message.error(parsed.error.issues[0]?.message || '请完善挂号信息');
      return;
    }

    try {
      await onSubmit({
        doctor_id: parsed.data.doctor_id,
        consult_mode: parsed.data.consult_mode,
        schedule_id: parsed.data.schedule_id,
        book_slot: parsed.data.schedule_id ? undefined : parsed.data.book_slot?.format('YYYY-MM-DDTHH:mm:ss'),
        chief_note: parsed.data.chief_note,
        detail_text: parsed.data.detail_text
      });
      form.resetFields();
      form.setFieldValue('consult_mode', '图文问诊');
      onDoctorChange(undefined);
    } catch {
      // 提示由上层统一处理
    }
  };

  return (
    <Card bordered={false} className="soft-card booking-entry" title="发起远程问诊">
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ consult_mode: '图文问诊' }}>
        <Row gutter={16}>
          <Col xs={24} md={8}>
            <Form.Item label="选择科室" name="department_name">
              <Select
                placeholder="请选择科室"
                options={departments.map((item) => ({ label: item, value: item }))}
                onChange={(value: string) => {
                  form.setFieldsValue({ doctor_id: undefined, schedule_id: undefined });
                  onDepartmentChange(value);
                }}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item label="选择医生" name="doctor_id">
              <Select
                placeholder="请选择医生"
                options={doctors.map((item) => ({
                  label: `${item.full_name} · ${item.doctor_title || '医生'}`,
                  value: item.id
                }))}
                onChange={(value: number) => {
                  form.setFieldValue('schedule_id', undefined);
                  onDoctorChange(value);
                }}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item label="问诊方式" name="consult_mode">
              <Select
                options={[
                  { label: '图文问诊', value: '图文问诊' },
                  { label: '语音问诊', value: '语音问诊' },
                  { label: '视频问诊', value: '视频问诊' }
                ]}
                onChange={() => form.setFieldValue('schedule_id', undefined)}
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="远程排班时段" name="schedule_id">
          <Select
            placeholder={watchDoctorId ? '优先选择医生开放的排班时段' : '请先选择医生'}
            disabled={!watchDoctorId}
            options={matchedSchedules.map((item) => ({
              label: `${item.service_mode}｜${dayjs(item.start_at).format('MM-DD HH:mm')} - ${dayjs(item.end_at).format('HH:mm')}｜剩余 ${item.remaining_slots} 位`,
              value: item.id
            }))}
          />
        </Form.Item>

        <div className="schedule-hint-box">
          <div className="schedule-hint-head">
            <Space>
              <VideoCameraOutlined />
              <Typography.Text strong>当前可预约排班区</Typography.Text>
            </Space>
            <Tag color="cyan">{matchedSchedules.length} 个可约时段</Tag>
          </div>
          {matchedSchedules.length ? (
            <div className="schedule-chip-grid">
              {matchedSchedules.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`schedule-chip-card ${form.getFieldValue('schedule_id') === item.id ? 'active' : ''}`}
                  onClick={() => form.setFieldValue('schedule_id', item.id)}
                >
                  <div className="schedule-chip-top">
                    <Tag color={item.service_mode === '视频问诊' ? 'geekblue' : item.service_mode === '语音问诊' ? 'gold' : 'green'}>
                      {item.service_mode}
                    </Tag>
                    <span>剩余 {item.remaining_slots} 位</span>
                  </div>
                  <strong>{dayjs(item.start_at).format('MM-DD HH:mm')}</strong>
                  <span>{dayjs(item.end_at).format('HH:mm')} 截止</span>
                </button>
              ))}
            </div>
          ) : (
            <Typography.Text className="muted-text">暂未找到对应排班，可手动选择预约时间发起远程问诊。</Typography.Text>
          )}
        </div>

        <Form.Item label="手动预约时间" name="book_slot" extra="若未选择排班时段，可使用手动时间预约。">
          <DatePicker
            className="full-width"
            showTime={{ format: 'HH:mm' }}
            format="YYYY-MM-DD HH:mm"
            disabledDate={(current) => Boolean(current && current < dayjs().startOf('day'))}
            suffixIcon={<ClockCircleOutlined />}
          />
        </Form.Item>

        <Form.Item label="简要主诉" name="chief_note">
          <Input placeholder="例如：低热伴咳嗽两天" maxLength={120} />
        </Form.Item>
        <Form.Item label="症状详情" name="detail_text">
          <Input.TextArea rows={4} maxLength={500} placeholder="请尽量描述病程、频次、已有处理方式，以及是否需要复诊或配送到家" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" icon={<CalendarOutlined />} loading={loading}>
          提交远程挂号
        </Button>
      </Form>
    </Card>
  );
}
