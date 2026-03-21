import os
from dataclasses import dataclass


@dataclass(slots=True)
class AppConfig:
    app_name: str = os.getenv("APP_NAME", "互联网医院远程诊疗系统")
    api_prefix: str = "/api"
    secret_key: str = os.getenv("APP_SECRET", "clinic-secret-2026")
    token_minutes: int = int(os.getenv("TOKEN_MINUTES", "720"))
    mysql_user: str = os.getenv("MYSQL_USER", "clinic_user")
    mysql_password: str = os.getenv("MYSQL_PASSWORD", "clinic_pass_2026")
    mysql_host: str = os.getenv("MYSQL_HOST", "mysql")
    mysql_port: int = int(os.getenv("MYSQL_PORT", "3306"))
    mysql_db: str = os.getenv("MYSQL_DATABASE", "clinic_cloud")
    allowed_origins_raw: str = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3207,http://127.0.0.1:3207",
    )
    upload_dir: str = os.getenv("UPLOAD_DIR", "uploads")

    @property
    def db_url(self) -> str:
        return (
            f"mysql+pymysql://{self.mysql_user}:{self.mysql_password}"
            f"@{self.mysql_host}:{self.mysql_port}/{self.mysql_db}?charset=utf8mb4"
        )

    @property
    def allowed_origins(self) -> list[str]:
        return [item.strip() for item in self.allowed_origins_raw.split(",") if item.strip()]


cfg = AppConfig()
