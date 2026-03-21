import { Card, Col, Row, Statistic } from 'antd';
import { FileDoneOutlined, ScheduleOutlined, SmileOutlined, SolutionOutlined } from '@ant-design/icons';

import type { SummaryStat } from '../api/clinic';

interface Props {
  stats: SummaryStat;
}

const items = [
  { key: 'total_booking', label: '总问诊数', icon: <SolutionOutlined /> },
  { key: 'pending_count', label: '待处理', icon: <ScheduleOutlined /> },
  { key: 'in_service_count', label: '接诊中', icon: <SmileOutlined /> },
  { key: 'prescription_count', label: '已开处方', icon: <FileDoneOutlined /> }
] as const;

export function MetricStrip({ stats }: Props) {
  return (
    <Row gutter={[16, 16]}>
      {items.map((item) => (
        <Col xs={24} sm={12} xl={6} key={item.key}>
          <Card className="metric-card" bordered={false}>
            <Statistic
              title={item.label}
              value={stats[item.key]}
              prefix={<span className="metric-icon">{item.icon}</span>}
            />
          </Card>
        </Col>
      ))}
    </Row>
  );
}
