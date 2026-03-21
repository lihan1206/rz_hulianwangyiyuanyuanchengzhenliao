import { CalendarOutlined, LogoutOutlined, MessageOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Button, Layout, Menu, Space, Tag, Typography } from 'antd';
import type { PropsWithChildren } from 'react';

import type { UserProfile } from '../api/clinic';

interface Props extends PropsWithChildren {
  currentUser: UserProfile;
  activeKey: string;
  onMenuChange: (key: string) => void;
  onLogout: () => void;
}

const roleMenus: Record<'患者' | '医生' | '管理员', Array<{ key: string; label: string; icon: JSX.Element }>> = {
  患者: [
    { key: 'overview', label: '我的概览', icon: <UserOutlined /> },
    { key: 'booking', label: '在线挂号', icon: <CalendarOutlined /> },
    { key: 'consult', label: '问诊记录', icon: <MessageOutlined /> }
  ],
  医生: [
    { key: 'overview', label: '工作概览', icon: <UserOutlined /> },
    { key: 'queue', label: '待接诊队列', icon: <CalendarOutlined /> },
    { key: 'consult', label: '问诊工作台', icon: <MessageOutlined /> }
  ],
  管理员: [
    { key: 'overview', label: '平台概览', icon: <UserOutlined /> },
    { key: 'audit', label: '医生审核', icon: <CalendarOutlined /> },
    { key: 'users', label: '用户管理', icon: <MessageOutlined /> },
    { key: 'bookings', label: '挂号总览', icon: <MessageOutlined /> }
  ]
};

export function AppShell({ children, currentUser, activeKey, onMenuChange, onLogout }: Props) {
  return (
    <Layout className="frame-shell">
      <Layout.Sider breakpoint="lg" collapsedWidth={0} width={260} className="frame-sider">
        <div className="brand-box">
          <Typography.Title level={3}>互联网医院远程诊疗系统</Typography.Title>
          <Tag color="green">{currentUser.role}</Tag>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[activeKey]}
          items={roleMenus[currentUser.role]}
          onClick={({ key }) => onMenuChange(key)}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header className="frame-head">
          <Space size={16}>
            <Avatar size={42}>{currentUser.full_name.slice(0, 1)}</Avatar>
            <div>
              <Typography.Text strong>{currentUser.full_name}</Typography.Text>
              <div className="subtle-line">
                {currentUser.role === '医生'
                  ? `${currentUser.department_name || ''} ${currentUser.doctor_title || ''}`.trim()
                  : currentUser.role === '管理员'
                    ? '平台运营管理'
                    : currentUser.phone}
              </div>
            </div>
          </Space>
          <Button icon={<LogoutOutlined />} onClick={onLogout}>
            退出登录
          </Button>
        </Layout.Header>
        <Layout.Content className="frame-content">{children}</Layout.Content>
      </Layout>
    </Layout>
  );
}
