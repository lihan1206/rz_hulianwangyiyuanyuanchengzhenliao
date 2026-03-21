import { ExclamationCircleFilled } from '@ant-design/icons';
import { Modal } from 'antd';

interface DangerOptions {
  title: string;
  description: string;
  onOk: () => void | Promise<void>;
}

export function openDangerConfirm({ title, description, onOk }: DangerOptions) {
  Modal.confirm({
    centered: true,
    width: 440,
    okText: '确认删除',
    cancelText: '再想想',
    okButtonProps: { danger: true, size: 'large' },
    cancelButtonProps: { size: 'large' },
    icon: <ExclamationCircleFilled style={{ color: '#d94841' }} />,
    title: <span style={{ fontSize: 18 }}>{title}</span>,
    content: <div style={{ color: '#6b7280', paddingTop: 8, lineHeight: 1.8 }}>{description}</div>,
    onOk
  });
}
