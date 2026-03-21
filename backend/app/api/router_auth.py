from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.security import build_access_token, make_password, verify_password
from app.models.entities import User
from app.schemas.auth import DoctorRegIn, LoginIn, LoginOut, PatientRegIn, UserBrief

router = APIRouter(prefix="/auth", tags=["认证"])


@router.post("/register/patient", response_model=UserBrief, status_code=status.HTTP_201_CREATED)
def register_patient(payload: PatientRegIn, db: Session = Depends(get_db)) -> User:
    exists = db.scalar(
        select(User).where(or_(User.username == payload.username, User.phone == payload.phone))
    )
    if exists:
        raise HTTPException(status_code=400, detail="用户名或手机号已被使用")

    new_user = User(
        role="患者",
        username=payload.username,
        password_hash=make_password(payload.password),
        full_name=payload.full_name,
        gender=payload.gender,
        phone=payload.phone,
        verified_state="已开通",
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/register/doctor", response_model=UserBrief, status_code=status.HTTP_201_CREATED)
def register_doctor(payload: DoctorRegIn, db: Session = Depends(get_db)) -> User:
    exists = db.scalar(
        select(User).where(or_(User.username == payload.username, User.phone == payload.phone))
    )
    if exists:
        raise HTTPException(status_code=400, detail="用户名或手机号已被使用")

    new_user = User(
        role="医生",
        username=payload.username,
        password_hash=make_password(payload.password),
        full_name=payload.full_name,
        gender=payload.gender,
        phone=payload.phone,
        department_name=payload.department_name,
        doctor_title=payload.doctor_title,
        intro_text=payload.intro_text,
        verified_state="待审核",
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=LoginOut)
def login(payload: LoginIn, db: Session = Depends(get_db)) -> LoginOut:
    user = db.scalar(select(User).where(User.username == payload.username))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=400, detail="用户名或密码错误")
    if user.account_state != "正常":
        raise HTTPException(status_code=403, detail="当前账号已停用，请联系管理员")
    if user.role == "医生" and user.verified_state != "已认证":
        raise HTTPException(status_code=403, detail="医生账号待审核，请联系管理员开通")

    token = build_access_token(user.id, user.role)
    return LoginOut(access_token=token, profile=UserBrief.model_validate(user))


@router.get("/me", response_model=UserBrief)
def me(current_user: User = Depends(get_current_user)) -> UserBrief:
    return UserBrief.model_validate(current_user)
