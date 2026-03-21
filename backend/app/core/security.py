from datetime import datetime, timedelta, timezone

from jose import jwt
from passlib.context import CryptContext

from app.core.settings import cfg

pwd_box = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
ALGO = "HS256"


def make_password(raw_pwd: str) -> str:
    return pwd_box.hash(raw_pwd)


def verify_password(raw_pwd: str, hashed_pwd: str) -> bool:
    return pwd_box.verify(raw_pwd, hashed_pwd)


def build_access_token(user_id: int, role: str) -> str:
    expire_at = datetime.now(timezone.utc) + timedelta(minutes=cfg.token_minutes)
    payload = {"sub": str(user_id), "role": role, "exp": expire_at}
    return jwt.encode(payload, cfg.secret_key, algorithm=ALGO)
