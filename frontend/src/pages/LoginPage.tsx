import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, Radio, Tabs, message } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { clinicApi } from '../api/clinic';
import { getErrorText } from '../api/client';
import { useAuth } from '../store/auth';

const loginSchema = z.object({
  username: z.string().trim().min(4, '请输入用户名'),
  password: z.string().trim().min(6, '请输入密码')
});

const patientSchema = loginSchema.extend({
  full_name: z.string().trim().min(2, '请输入姓名'),
  gender: z.enum(['男', '女']),
  phone: z.string().trim().min(11, '请输入手机号')
});

const doctorSchema = patientSchema.extend({
  department_name: z.string().trim().min(2, '请输入科室'),
  doctor_title: z.string().trim().min(2, '请输入职称'),
  intro_text: z.string().trim().min(10, '请填写医生简介').max(300, '医生简介不能超过300字')
});

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [tabKey, setTabKey] = useState('login');

  const handleLogin = async (values: unknown) => {
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      message.error(parsed.error.issues[0]?.message || '请完善登录信息');
      return;
    }
    try {
      setBusy(true);
      const result = await clinicApi.login(parsed.data);
      login(result.access_token, result.profile);
      navigate('/workspace', { replace: true });
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const handlePatientRegister = async (values: unknown) => {
    const parsed = patientSchema.safeParse(values);
    if (!parsed.success) {
      message.error(parsed.error.issues[0]?.message || '请完善注册信息');
      return;
    }
    try {
      setBusy(true);
      await clinicApi.registerPatient(parsed.data);
      message.success('患者账号创建成功，请直接登录');
      setTabKey('login');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDoctorRegister = async (values: unknown) => {
    const parsed = doctorSchema.safeParse(values);
    if (!parsed.success) {
      message.error(parsed.error.issues[0]?.message || '请完善注册信息');
      return;
    }
    try {
      setBusy(true);
      await clinicApi.registerDoctor(parsed.data);
      message.success('医生账号已提交，审核通过后即可登录');
      setTabKey('login');
    } catch (error) {
      message.error(getErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-wrap">
      <Card bordered={false} className="login-card" title="互联网医院远程诊疗系统">
        <Tabs
          activeKey={tabKey}
          onChange={setTabKey}
          items={[
            {
              key: 'login',
              label: '登录',
              children: (
                <Form layout="vertical" onFinish={handleLogin}>
                  <Form.Item label="用户名" name="username">
                    <Input prefix={<UserOutlined />} />
                  </Form.Item>
                  <Form.Item label="密码" name="password">
                    <Input.Password prefix={<LockOutlined />} />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block size="large" loading={busy}>
                    进入系统
                  </Button>
                </Form>
              )
            },
            {
              key: 'patient',
              label: '患者注册',
              children: (
                <Form layout="vertical" onFinish={handlePatientRegister}>
                  <Form.Item label="用户名" name="username">
                    <Input />
                  </Form.Item>
                  <Form.Item label="密码" name="password">
                    <Input.Password />
                  </Form.Item>
                  <Form.Item label="姓名" name="full_name">
                    <Input />
                  </Form.Item>
                  <Form.Item label="性别" name="gender" initialValue="男">
                    <Radio.Group options={['男', '女']} />
                  </Form.Item>
                  <Form.Item label="手机号" name="phone">
                    <Input />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block size="large" loading={busy}>
                    创建患者账号
                  </Button>
                </Form>
              )
            },
            {
              key: 'doctor',
              label: '医生注册',
              children: (
                <Form layout="vertical" onFinish={handleDoctorRegister}>
                  <Form.Item label="用户名" name="username">
                    <Input />
                  </Form.Item>
                  <Form.Item label="密码" name="password">
                    <Input.Password />
                  </Form.Item>
                  <Form.Item label="姓名" name="full_name">
                    <Input />
                  </Form.Item>
                  <Form.Item label="性别" name="gender" initialValue="男">
                    <Radio.Group options={['男', '女']} />
                  </Form.Item>
                  <Form.Item label="手机号" name="phone">
                    <Input />
                  </Form.Item>
                  <Form.Item label="科室" name="department_name">
                    <Input />
                  </Form.Item>
                  <Form.Item label="职称" name="doctor_title">
                    <Input />
                  </Form.Item>
                  <Form.Item label="医生简介" name="intro_text">
                    <Input.TextArea rows={4} maxLength={300} />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block size="large" loading={busy}>
                    提交医生申请
                  </Button>
                </Form>
              )
            }
          ]}
        />
      </Card>
    </main>
  );
}
