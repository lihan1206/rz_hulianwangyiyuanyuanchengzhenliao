import {
  AudioOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  CloudUploadOutlined,
  DeleteOutlined,
  EyeOutlined,
  FileTextOutlined,
  MessageOutlined,
  PlusOutlined,
  StopOutlined,
  VideoCameraOutlined
} from '@ant-design/icons';
import { Button, Card, Col, DatePicker, Empty, Form, InputNumber, Row, Skeleton, Space, Table, Tag, Typography, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  clinicApi,
  type AdminBookingItem,
  type AdminSummary,
  type AdminUserItem,
  type BookingDetail,
  type BookingListItem,
  type DoctorCard,
  type ScheduleCreatePayload,
  type ScheduleItem,
  type SummaryStat,
  type UserProfile
} from '../api/clinic';
import { getErrorText } from '../api/client';
import { BookingForm } from '../components/BookingForm';
import { ConsultationDrawer } from '../components/ConsultationDrawer';
import { openDangerConfirm } from '../components/DangerConfirm';
import { MetricStrip } from '../components/MetricStrip';
import { AppShell } from '../layouts/AppShell';
import { useAuth } from '../store/auth';

interface ScheduleFormValues {
  service_mode?: '图文问诊' | '语音问诊' | '视频问诊';
  start_at?: Dayjs;
  end_at?: Dayjs;
  max_patients?: number;
}

function getStatusColor(status: string) {
  if (status === '待接诊') return 'gold';
  if (status === '接诊中') return 'processing';
  if (status === '已认证' || status === '正常' || status === '已完成' || status === '可预约') return 'success';
  if (status === '待审核') return 'warning';
  if (status === '停用' || status === '已驳回') return 'error';
  if (status === '已约满') return 'volcano';
  return 'default';
}

function getRemoteFlow(role: '患者' | '医生') {
  if (role === '患者') {
    return [
      { title: '发起远程问诊', desc: '选择科室、问诊方式和医生排班，提交主诉与病情描述', icon: <MessageOutlined /> },
      { title: '上传检查资料', desc: '在问诊中补充检查单、影像截图和症状照片', icon: <CloudUploadOutlined /> },
      { title: '进入音视频入口', desc: '根据医生排班进入语音或视频问诊占位入口', icon: <VideoCameraOutlined /> },
      { title: '处方病历归档', desc: '问诊结束后生成电子处方、复诊建议和配送信息', icon: <FileTextOutlined /> }
    ];
  }
  return [
    { title: '开放远程排班', desc: '设置图文、语音、视频问诊时段和可接诊人数', icon: <ClockCircleOutlined /> },
    { title: '接收远程挂号', desc: '查看患者主诉、问诊方式和上传的检查资料', icon: <MessageOutlined /> },
    { title: '在线音视频接诊', desc: '通过语音或视频入口占位完成远程会话承接', icon: <AudioOutlined /> },
    { title: '完成病历归档', desc: '开具电子处方、复诊建议，并处理配送到家信息', icon: <CheckOutlined /> }
  ];
}

const scheduleModes = [
  { label: '图文问诊', value: '图文问诊' },
  { label: '语音问诊', value: '语音问诊' },
  { label: '视频问诊', value: '视频问诊' }
] as const;

export function WorkspacePage() {
  const navigate = useNavigate();
  const { user, logout, syncUser } = useAuth();
  const [activeKey, setActiveKey] = useState('overview');
  const [summary, setSummary] = useState<SummaryStat | null>(null);
  const [adminSummary, setAdminSummary] = useState<AdminSummary | null>(null);
  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [adminBookings, setAdminBookings] = useState<AdminBookingItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [pendingDoctors, setPendingDoctors] = useState<UserProfile[]>([]);
  const [detail, setDetail] = useState<BookingDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [departments, setDepartments] = useState<string[]>([]);
  const [doctors, setDoctors] = useState<DoctorCard[]>([]);
  const [publicSchedules, setPublicSchedules] = useState<ScheduleItem[]>([]);
  const [doctorSchedules, setDoctorSchedules] = useState<ScheduleItem[]>([]);
  const [selectedDoctorName, setSelectedDoctorName] = useState('');
  const [scheduleForm] = Form.useForm<ScheduleFormValues>();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const loadProfile = async () => {
    try {
      const latest = await clinicApi.fetchMe();
      syncUser(latest);
    } catch {
      handleLogout();
    }
  };

  const loadPatientDoctorBoard = async (role: '患者' | '医生') => {
    const tasks: Array<Promise<unknown>> = [clinicApi.fetchSummary(), clinicApi.fetchBookings()];
    if (role === '患者') {
      tasks.push(clinicApi.fetchDepartments(), clinicApi.fetchDoctors());
    }
    if (role === '医生') {
      tasks.push(clinicApi.fetchMySchedules());
    }

    const result = await Promise.all(tasks);
    setSummary(result[0] as SummaryStat);
    setBookings(result[1] as BookingListItem[]);
    if (role === '患者') {
      setDepartments(result[2] as string[]);
      setDoctors(result[3] as DoctorCard[]);
    } else {
      setDoctorSchedules(result[2] as ScheduleItem[]);
    }
  };

  const loadAdminBoard = async () => {
    const [nextSummary, nextUsers, nextPending, nextBookings] = await Promise.all([
      clinicApi.fetchAdminSummary(),
      clinicApi.fetchAdminUsers(),
      clinicApi.fetchPendingDoctors(),
      clinicApi.fetchAdminBookings()
    ]);
    setAdminSummary(nextSummary);
    setAdminUsers(nextUsers);
    setPendingDoctors(nextPending);
    setAdminBookings(nextBookings);
  };

  const loadBoard = async () => {
    if (!user) {
      return;
    }
    try {
      setLoading(true);
      if (user.role === '管理员') {
        await loadAdminBoard();
      } else {
        await loadPatientDoctorBoard(user.role);
      }
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: number) => {
    try {
      const nextDetail = await clinicApi.fetchBookingDetail(id);
      setDetail(nextDetail);
      setDrawerOpen(true);
    } catch (error) {
      message.error(getErrorText(error));
    }
  };

  const refreshDetail = async (id: number) => {
    const nextDetail = await clinicApi.fetchBookingDetail(id);
    setDetail(nextDetail);
  };

  useEffect(() => {
    if (!user) {
      handleLogout();
      return;
    }
    void loadProfile();
    void loadBoard();
  }, [user]);

  const visibleBookings = useMemo(() => {
    if (!user || user.role === '管理员') {
      return [];
    }
    if (user.role === '患者') {
      return activeKey === 'overview' ? bookings.slice(0, 4) : bookings;
    }
    if (activeKey === 'queue') {
      return bookings.filter((item) => item.status === '待接诊');
    }
    return activeKey === 'overview' ? bookings.slice(0, 4) : bookings;
  }, [activeKey, bookings, user]);

  if (!user) {
    return null;
  }

  const handleDepartmentChange = async (department: string) => {
    try {
      const nextDoctors = await clinicApi.fetchDoctors(department);
      setDoctors(nextDoctors);
      setPublicSchedules([]);
      setSelectedDoctorName('');
    } catch (error) {
      message.error(getErrorText(error));
    }
  };

  const handleDoctorChange = async (doctorId?: number) => {
    if (!doctorId) {
      setPublicSchedules([]);
      setSelectedDoctorName('');
      return;
    }
    try {
      const nextSchedules = await clinicApi.fetchPublicSchedules(doctorId);
      const doctor = doctors.find((item) => item.id === doctorId);
      setSelectedDoctorName(doctor?.full_name || '');
      setPublicSchedules(nextSchedules);
    } catch (error) {
      message.error(getErrorText(error));
    }
  };

  const handleCreateBooking = async (payload: Parameters<typeof clinicApi.createBooking>[0]) => {
    try {
      setBookingBusy(true);
      await clinicApi.createBooking(payload);
      message.success('远程挂号提交成功');
      setActiveKey('consult');
      await loadBoard();
    } catch (error) {
      message.error(getErrorText(error));
      throw error;
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCreateSchedule = async (values: ScheduleFormValues) => {
    if (!values.service_mode || !values.start_at || !values.end_at || !values.max_patients) {
      message.error('请完整填写排班信息');
      return;
    }
    const payload: ScheduleCreatePayload = {
      service_mode: values.service_mode,
      start_at: values.start_at.format('YYYY-MM-DDTHH:mm:ss'),
      end_at: values.end_at.format('YYYY-MM-DDTHH:mm:ss'),
      max_patients: values.max_patients
    };
    try {
      setScheduleBusy(true);
      await clinicApi.createSchedule(payload);
      scheduleForm.resetFields();
      scheduleForm.setFieldValue('service_mode', '图文问诊');
      message.success('远程排班已创建');
      await loadBoard();
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setScheduleBusy(false);
    }
  };

  const handleDeleteBooking = (item: BookingListItem) => {
    openDangerConfirm({
      title: '删除挂号记录',
      description: '删除后将无法恢复本次待接诊挂号记录，已填写的症状信息也会一并清除。',
      onOk: async () => {
        await clinicApi.deleteBooking(item.id);
        if (detail?.id === item.id) {
          setDrawerOpen(false);
          setDetail(null);
        }
        message.success('挂号记录已删除');
        await loadBoard();
      }
    });
  };

  const handleAuditDoctor = async (doctorId: number, verifiedState: '已认证' | '已驳回') => {
    try {
      setAdminBusy(true);
      await clinicApi.auditDoctor(doctorId, verifiedState);
      message.success(verifiedState === '已认证' ? '医生审核已通过' : '医生申请已驳回');
      await loadBoard();
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setAdminBusy(false);
    }
  };

  const handleSwitchAccount = async (row: AdminUserItem) => {
    const nextState = row.account_state === '正常' ? '停用' : '正常';
    const title = nextState === '停用' ? '停用账号' : '恢复账号';
    const description =
      nextState === '停用' ? '停用后该用户将不能继续登录系统。' : '恢复后该用户可以重新登录并继续使用系统。';

    openDangerConfirm({
      title,
      description,
      onOk: async () => {
        await clinicApi.switchAccountState(row.id, nextState);
        message.success(nextState === '停用' ? '账号已停用' : '账号已恢复');
        await loadBoard();
      }
    });
  };

  const openEntryPlaceholder = (mode: '视频问诊' | '语音问诊') => {
    message.info(`${mode}入口已预留，当前版本为占位模块，后续可继续接入真实音视频服务`);
  };

  const renderAdminOverview = () => (
    <Row gutter={[16, 16]}>
      {[
        { label: '平台总用户', value: adminSummary?.user_total ?? 0 },
        { label: '患者总数', value: adminSummary?.patient_total ?? 0 },
        { label: '医生总数', value: adminSummary?.doctor_total ?? 0 },
        { label: '待审医生', value: adminSummary?.pending_doctor_total ?? 0 },
        { label: '挂号总量', value: adminSummary?.booking_total ?? 0 },
        { label: '今日新增挂号', value: adminSummary?.today_booking_total ?? 0 }
      ].map((item) => (
        <Col xs={24} sm={12} xl={8} key={item.label}>
          <Card bordered={false} className="metric-card">
            <Typography.Text className="muted-text">{item.label}</Typography.Text>
            <Typography.Title level={2} style={{ marginTop: 12, marginBottom: 0 }}>
              {item.value}
            </Typography.Title>
          </Card>
        </Col>
      ))}
    </Row>
  );

  const renderAdminAudit = () => (
    <Card bordered={false} className="soft-card" title="医生审核">
      <Table
        rowKey="id"
        loading={loading || adminBusy}
        pagination={{ pageSize: 6 }}
        dataSource={pendingDoctors}
        locale={{ emptyText: '当前没有待审核医生' }}
        columns={[
          { title: '姓名', dataIndex: 'full_name' },
          { title: '用户名', dataIndex: 'username' },
          { title: '科室', dataIndex: 'department_name' },
          { title: '职称', dataIndex: 'doctor_title' },
          { title: '手机号', dataIndex: 'phone' },
          {
            title: '简介',
            dataIndex: 'intro_text',
            render: (value: string) => <Typography.Paragraph ellipsis={{ rows: 2 }}>{value}</Typography.Paragraph>
          },
          {
            title: '操作',
            render: (_: unknown, row: UserProfile) => (
              <Space wrap>
                <Button type="primary" icon={<CheckOutlined />} onClick={() => void handleAuditDoctor(row.id, '已认证')}>
                  通过
                </Button>
                <Button danger icon={<CloseOutlined />} onClick={() => void handleAuditDoctor(row.id, '已驳回')}>
                  驳回
                </Button>
              </Space>
            )
          }
        ]}
      />
    </Card>
  );

  const renderAdminUsers = () => (
    <Card bordered={false} className="soft-card" title="用户管理">
      <Table
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 8 }}
        dataSource={adminUsers}
        columns={[
          { title: '角色', dataIndex: 'role', render: (value: string) => <Tag color={getStatusColor(value)}>{value}</Tag> },
          { title: '姓名', dataIndex: 'full_name' },
          { title: '用户名', dataIndex: 'username' },
          { title: '手机号', dataIndex: 'phone' },
          {
            title: '审核状态',
            dataIndex: 'verified_state',
            render: (value: string) => <Tag color={getStatusColor(value)}>{value}</Tag>
          },
          {
            title: '账号状态',
            dataIndex: 'account_state',
            render: (value: string) => <Tag color={getStatusColor(value)}>{value}</Tag>
          },
          {
            title: '操作',
            render: (_: unknown, row: AdminUserItem) =>
              row.role === '管理员' ? (
                <Typography.Text type="secondary">管理员不可操作</Typography.Text>
              ) : (
                <Button icon={<StopOutlined />} danger={row.account_state === '正常'} onClick={() => void handleSwitchAccount(row)}>
                  {row.account_state === '正常' ? '停用' : '恢复'}
                </Button>
              )
          }
        ]}
      />
    </Card>
  );

  const renderAdminBookings = () => (
    <Card bordered={false} className="soft-card" title="挂号总览">
      <Table
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 8 }}
        dataSource={adminBookings}
        columns={[
          { title: '状态', dataIndex: 'status', render: (value: string) => <Tag color={getStatusColor(value)}>{value}</Tag> },
          { title: '预约时间', dataIndex: 'book_slot', render: (value: string) => dayjs(value).format('YYYY-MM-DD HH:mm') },
          { title: '患者', dataIndex: 'patient_name' },
          { title: '医生', dataIndex: 'doctor_name' },
          { title: '科室', dataIndex: 'department_name' },
          { title: '主诉', dataIndex: 'chief_note' }
        ]}
      />
    </Card>
  );

  const renderEntryBoard = (clinicRole: '患者' | '医生') => (
    <Card bordered={false} className="soft-card" title="在线视频/语音问诊入口">
      <div className="entry-grid">
        <button type="button" className="entry-card" onClick={() => openEntryPlaceholder('视频问诊')}>
          <div className="entry-card-head">
            <Space>
              <VideoCameraOutlined />
              <strong>在线视频问诊</strong>
            </Space>
            <Tag color="geekblue">入口占位</Tag>
          </div>
          <span>{clinicRole === '患者' ? '按医生排班进入视频诊疗时段。' : '按已开放的视频排班进入视频接诊入口。'}</span>
        </button>
        <button type="button" className="entry-card" onClick={() => openEntryPlaceholder('语音问诊')}>
          <div className="entry-card-head">
            <Space>
              <AudioOutlined />
              <strong>语音问诊</strong>
            </Space>
            <Tag color="gold">入口占位</Tag>
          </div>
          <span>{clinicRole === '患者' ? '适合复诊随访和简单病情追踪。' : '适合快速复诊、结果告知与用药回访。'}</span>
        </button>
      </div>
    </Card>
  );

  const renderPatientScheduleBoard = () => (
    <Card
      bordered={false}
      className="soft-card"
      title="远程排班区"
      extra={selectedDoctorName ? <Tag color="cyan">{selectedDoctorName}</Tag> : null}
    >
      {publicSchedules.length ? (
        <div className="doctor-schedule-grid">
          {publicSchedules.map((item) => (
            <div key={item.id} className="schedule-panel-card">
              <div className="schedule-panel-head">
                <Tag color={item.service_mode === '视频问诊' ? 'geekblue' : item.service_mode === '语音问诊' ? 'gold' : 'green'}>
                  {item.service_mode}
                </Tag>
                <Tag color={getStatusColor(item.status)}>{item.status}</Tag>
              </div>
              <Typography.Title level={5} style={{ margin: '8px 0 6px' }}>
                {item.doctor_name}
              </Typography.Title>
              <div className="info-line">{item.department_name} {item.doctor_title}</div>
              <div className="info-line">开始时间：{dayjs(item.start_at).format('MM-DD HH:mm')}</div>
              <div className="info-line">结束时间：{dayjs(item.end_at).format('HH:mm')}</div>
              <div className="info-line">剩余号源：{item.remaining_slots}</div>
            </div>
          ))}
        </div>
      ) : (
        <Empty description="请选择医生后查看可预约排班" />
      )}
    </Card>
  );

  const renderDoctorScheduleBoard = () => (
    <Card bordered={false} className="soft-card" title="我的远程问诊排班">
      <Form
        form={scheduleForm}
        layout="vertical"
        onFinish={handleCreateSchedule}
        initialValues={{ service_mode: '图文问诊', max_patients: 3 }}
      >
        <Row gutter={16}>
          <Col xs={24} md={6}>
            <Form.Item label="服务方式" name="service_mode">
              <DatePicker picker="date" hidden />
            </Form.Item>
          </Col>
        </Row>
      </Form>
      <Form
        form={scheduleForm}
        layout="vertical"
        onFinish={handleCreateSchedule}
        initialValues={{ service_mode: '图文问诊', max_patients: 3 }}
      >
        <Row gutter={16}>
          <Col xs={24} md={6}>
            <Form.Item label="服务方式" name="service_mode">
              <select style={{ display: 'none' }} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Card>
  );

  const renderPatientDoctorBoard = () => {
    const clinicRole = user.role === '管理员' ? '患者' : user.role;
    return (
      <>
        <Card bordered={false} className="remote-hero">
          <Row gutter={[24, 24]} align="middle">
            <Col xs={24} xl={10}>
              <Space direction="vertical" size={14}>
                <Tag color="processing" className="hero-tag">
                  {clinicRole === '患者' ? '远程问诊中心' : '远程在线接诊工作台'}
                </Tag>
                <Typography.Title level={2} style={{ margin: 0 }}>
                  {clinicRole === '患者' ? '足不出户完成远程问诊、复诊和药品配送' : '围绕排班、音视频入口和电子处方开展远程诊疗'}
                </Typography.Title>
                <Typography.Paragraph className="muted-text hero-copy">
                  {clinicRole === '患者'
                    ? '患者可根据医生排班选择图文、语音或视频问诊，上传检查单并在问诊结束后查看复诊建议和配送到家信息。'
                    : '医生可先开放远程排班，再承接患者上传的检查资料，通过图文、语音、视频入口占位完成远程接诊与病历归档。'}
                </Typography.Paragraph>
              </Space>
            </Col>
            <Col xs={24} xl={14}>
              <div className="remote-flow-grid">
                {getRemoteFlow(clinicRole).map((item, index) => (
                  <div key={item.title} className="flow-chip">
                    <div className="flow-index">0{index + 1}</div>
                    <div className="flow-icon">{item.icon}</div>
                    <div className="flow-body">
                      <div className="flow-title">{item.title}</div>
                      <div className="flow-desc">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Col>
          </Row>
        </Card>

        {summary ? <MetricStrip stats={summary} /> : <Skeleton active paragraph={{ rows: 2 }} />}

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Card bordered={false} className="soft-card" title={clinicRole === '患者' ? '远程诊疗说明' : '远程接诊提醒'}>
              <Space direction="vertical" size={12} className="full-width">
                <div className="remote-note">
                  <strong>{clinicRole === '患者' ? '按排班预约' : '先开放排班再接诊'}</strong>
                  <span>
                    {clinicRole === '患者'
                      ? '优先选择医生的图文、语音或视频排班时段，预约后可继续上传检查资料。'
                      : '建议先维护好远程排班，再按患者预约方式进入对应接诊链路。'}
                  </span>
                </div>
                <div className="remote-note">
                  <strong>{clinicRole === '患者' ? '检查资料可追溯' : '问诊结果即时归档'}</strong>
                  <span>
                    {clinicRole === '患者'
                      ? '上传的检查单、影像截图、沟通记录和复诊建议都会自动留痕。'
                      : '完成接诊后系统会归档病历、处方、复诊建议和配送信息，方便后续复诊管理。'}
                  </span>
                </div>
              </Space>
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card bordered={false} className="soft-card" title={clinicRole === '患者' ? '当前远程状态' : '当前接诊状态'}>
              <Row gutter={[12, 12]}>
                <Col span={12}>
                  <div className="state-box">
                    <span className="state-label">{clinicRole === '患者' ? '待接诊问诊' : '待处理问诊'}</span>
                    <strong>{summary?.pending_count ?? 0}</strong>
                  </div>
                </Col>
                <Col span={12}>
                  <div className="state-box">
                    <span className="state-label">{clinicRole === '患者' ? '接诊中' : '在线接诊中'}</span>
                    <strong>{summary?.in_service_count ?? 0}</strong>
                  </div>
                </Col>
                <Col span={12}>
                  <div className="state-box">
                    <span className="state-label">已归档问诊</span>
                    <strong>{summary?.done_count ?? 0}</strong>
                  </div>
                </Col>
                <Col span={12}>
                  <div className="state-box">
                    <span className="state-label">电子处方数</span>
                    <strong>{summary?.prescription_count ?? 0}</strong>
                  </div>
                </Col>
              </Row>
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={12}>
            {renderEntryBoard(clinicRole)}
          </Col>
          <Col xs={24} xl={12}>
            {clinicRole === '患者' ? renderPatientScheduleBoard() : renderDoctorScheduleBoard()}
          </Col>
        </Row>

        {clinicRole === '患者' && activeKey === 'booking' ? (
          <BookingForm
            departments={departments}
            doctors={doctors}
            schedules={publicSchedules}
            loading={bookingBusy}
            onDepartmentChange={handleDepartmentChange}
            onDoctorChange={handleDoctorChange}
            onSubmit={handleCreateBooking}
          />
        ) : null}

        <Card
          bordered={false}
          className="soft-card"
          title={
            clinicRole === '医生'
              ? activeKey === 'queue'
                ? '远程待接诊队列'
                : '远程诊疗工作台'
              : activeKey === 'overview'
                ? '最近远程问诊'
                : '我的远程问诊记录'
          }
        >
          {loading ? (
            <Skeleton active paragraph={{ rows: 6 }} />
          ) : visibleBookings.length ? (
            <Row gutter={[16, 16]}>
              {visibleBookings.map((item) => (
                <Col xs={24} xl={12} key={item.id}>
                  <Card
                    hoverable
                    className="booking-card"
                    bordered={false}
                    actions={[
                      <Button type="link" icon={<EyeOutlined />} onClick={() => void loadDetail(item.id)}>
                        查看详情
                      </Button>,
                      user.role === '患者' && item.status === '待接诊' ? (
                        <Button type="link" danger icon={<DeleteOutlined />} onClick={() => handleDeleteBooking(item)}>
                          删除
                        </Button>
                      ) : (
                        <span />
                      )
                    ]}
                  >
                    <Space direction="vertical" size={10} className="full-width">
                      <Space wrap>
                        <Tag color={getStatusColor(item.status)}>{item.status}</Tag>
                        <Tag color={item.consult_mode === '视频问诊' ? 'geekblue' : item.consult_mode === '语音问诊' ? 'gold' : 'green'}>
                          {item.consult_mode}
                        </Tag>
                        <Tag>{dayjs(item.book_slot).format('MM-DD HH:mm')}</Tag>
                      </Space>
                      <Typography.Title level={5} style={{ margin: 0 }}>
                        {item.chief_note}
                      </Typography.Title>
                      <Typography.Paragraph className="muted-text" ellipsis={{ rows: 2 }}>
                        {item.detail_text || '未填写详情'}
                      </Typography.Paragraph>
                      <div className="info-line">
                        {clinicRole === '患者'
                          ? `${item.doctor_name} · ${item.department_name || ''} ${item.doctor_title || ''}`.trim()
                          : item.patient_name}
                      </div>
                      <div className="info-line">远程沟通：{item.latest_message || '暂未开始远程问诊'}</div>
                    </Space>
                  </Card>
                </Col>
              ))}
            </Row>
          ) : (
            <Empty description="当前暂无数据" />
          )}
        </Card>
      </>
    );
  };

  return (
    <AppShell currentUser={user} activeKey={activeKey} onMenuChange={setActiveKey} onLogout={handleLogout}>
      <div className="page-stack">
        {user.role === '管理员' ? (
          <>
            {renderAdminOverview()}
            {(activeKey === 'overview' || activeKey === 'audit') && renderAdminAudit()}
            {(activeKey === 'overview' || activeKey === 'users') && renderAdminUsers()}
            {(activeKey === 'overview' || activeKey === 'bookings') && renderAdminBookings()}
          </>
        ) : (
          renderPatientDoctorBoard()
        )}
      </div>

      {user.role !== '管理员' ? (
        <ConsultationDrawer
          open={drawerOpen}
          detail={detail}
          role={user.role}
          currentUserId={user.id}
          onClose={() => setDrawerOpen(false)}
          onRefresh={refreshDetail}
          onAfterMutation={loadBoard}
        />
      ) : null}
    </AppShell>
  );
}
