from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.security import ALGO
from app.core.settings import cfg
from app.db.session import SessionLocal
from app.models.entities import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{cfg.api_prefix}/auth/login")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()



def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    auth_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="登录状态已失效，请重新登录",
    )
    try:
        payload = jwt.decode(token, cfg.secret_key, algorithms=[ALGO])
        user_id = int(payload.get("sub", "0"))
    except (JWTError, ValueError):
        raise auth_error

    user = db.get(User, user_id)
    if not user:
        raise auth_error
    return user



def require_patient(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "患者":
        raise HTTPException(status_code=403, detail="仅患者可执行该操作")
    return current_user



def require_doctor(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "医生":
        raise HTTPException(status_code=403, detail="仅医生可执行该操作")
    if current_user.verified_state != "已认证":
        raise HTTPException(status_code=403, detail="医生账号待审核，暂不可接诊")
    if current_user.account_state != "正常":
        raise HTTPException(status_code=403, detail="当前账号已停用，请联系管理员")
    return current_user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "管理员":
        raise HTTPException(status_code=403, detail="仅管理员可执行该操作")
    if current_user.account_state != "正常":
        raise HTTPException(status_code=403, detail="当前账号已停用，请联系上级管理员")
    return current_user
