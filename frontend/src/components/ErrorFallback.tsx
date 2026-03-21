import { Button, Result } from 'antd';
import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  crashed: boolean;
}

export class ErrorFallback extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.setState({ crashed: true });
  }

  render() {
    if (this.state.crashed) {
      return (
        <div className="error-shell">
          <Result
            status="error"
            title="页面加载异常"
            subTitle="系统已经拦截当前异常，你可以刷新页面继续操作。"
            extra={
              <Button type="primary" onClick={() => window.location.reload()}>
                重新加载
              </Button>
            }
          />
        </div>
      );
    }
    return this.props.children;
  }
}
