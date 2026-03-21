import logging
import time
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router_auth import router as auth_router
from app.api.router_admin import router as admin_router
from app.api.router_clinic import router as clinic_router
from app.api.router_file import router as file_router
from app.core.logging import setup_logging
from app.core.settings import cfg
from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.services.bootstrap import seed_demo_data

setup_logging()
log = logging.getLogger("clinic-app")
app = FastAPI(title=cfg.app_name)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cfg.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Path(cfg.upload_dir).mkdir(parents=True, exist_ok=True)
    for turn in range(30):
        try:
            Base.metadata.create_all(bind=engine)
            with SessionLocal() as db:
                seed_demo_data(db)
            log.info("服务启动完成，演示数据已就绪")
            break
        except Exception as exc:  # noqa: BLE001
            log.warning("数据库尚未就绪，第 %s 次重试: %s", turn + 1, exc)
            time.sleep(2)
    else:
        raise RuntimeError("数据库初始化失败")


@app.get("/")
def health_tip() -> dict[str, str]:
    return {"name": cfg.app_name, "status": "运行中"}


app.include_router(auth_router, prefix=cfg.api_prefix)
app.include_router(admin_router, prefix=cfg.api_prefix)
app.include_router(clinic_router, prefix=cfg.api_prefix)
app.include_router(file_router, prefix=cfg.api_prefix)
app.mount("/uploads", StaticFiles(directory=cfg.upload_dir), name="uploads")
