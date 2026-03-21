import 'antd/dist/reset.css';
import './styles/global.css';

import zhCN from 'antd/locale/zh_CN';
import { App as AntApp, ConfigProvider } from 'antd';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './app/App';
import { ErrorFallback } from './components/ErrorFallback';
import { AuthProvider } from './store/auth';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <ConfigProvider
    locale={zhCN}
    theme={{
      token: {
        colorPrimary: '#146c5a',
        colorInfo: '#146c5a',
        borderRadius: 18,
        fontFamily: 'Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif'
      }
    }}
  >
    <AntApp>
      <BrowserRouter>
        <AuthProvider>
          <ErrorFallback>
            <App />
          </ErrorFallback>
        </AuthProvider>
      </BrowserRouter>
    </AntApp>
  </ConfigProvider>
);
