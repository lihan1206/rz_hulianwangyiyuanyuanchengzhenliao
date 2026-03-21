# 互联网医院远程诊疗系统

## 🛠 技术栈
- Frontend: React + TypeScript + Ant Design + Vite
- Backend: FastAPI + SQLAlchemy
- Database: MySQL 8.0

## 🚀 启动指南 (How to Run)
1. 确保 Docker Desktop 已启动。
2. 在根目录执行：`docker compose up --build`
3. 等待容器启动完成，首次启动会自动建表并写入演示数据。

## 🔗 服务地址 (Services)
- Frontend: http://localhost:3207
- Backend Swagger: http://localhost:8207/docs
- Database: localhost:3307 (user: clinic_user / pass: clinic_pass_2026)

## 🧪 测试账号
- 管理员: `admin / 123456`
- 患者: `pt1001 / 123456`
- 医生: `dr1001 / 123456`
