from datetime import datetime, time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, aliased

from app.api.deps import get_db, require_admin
from app.models.entities import Appointment, User
from app.schemas.auth import UserBrief
from app.schemas.clinic import (
    AdminAccountStateIn,
    AdminAuditActionIn,
    AdminBookingItem,
    AdminSummary,
    AdminUserItem,
)

router = APIRouter(prefix="/admin", tags=["管理后台"])


@router.get("/summary", response_model=AdminSummary)
def admin_summary(_admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> AdminSummary:
    today_start = datetime.combine(datetime.now().date(), time.min)

    user_total = db.scalar(select(func.count()).select_from(User)) or 0
    patient_total = db.scalar(select(func.count()).select_from(User).where(User.role == "患者")) or 0
    doctor_total = db.scalar(select(func.count()).select_from(User).where(User.role == "医生")) or 0
    pending_doctor_total = (
        db.scalar(
            select(func.count()).select_from(User).where(User.role == "医生", User.verified_state == "待审核")
        )
        or 0
    )
    booking_total = db.scalar(select(func.count()).select_from(Appointment)) or 0
    today_booking_total = (
        db.scalar(select(func.count()).select_from(Appointment).where(Appointment.created_at >= today_start)) or 0
    )

    return AdminSummary(
        user_total=user_total,
        patient_total=patient_total,
        doctor_total=doctor_total,
        pending_doctor_total=pending_doctor_total,
        booking_total=booking_total,
        today_booking_total=today_booking_total,
    )


@router.get("/users", response_model=list[AdminUserItem])
def list_users(_admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[AdminUserItem]:
    rows = db.execute(select(User).order_by(User.role, User.id.desc())).scalars().all()
    return [
        AdminUserItem(
            id=item.id,
            role=item.role,
            username=item.username,
            full_name=item.full_name,
            phone=item.phone,
            department_name=item.department_name,
            doctor_title=item.doctor_title,
            verified_state=item.verified_state,
            account_state=item.account_state,
            created_at=item.created_at,
        )
        for item in rows
    ]


@router.get("/doctors/pending", response_model=list[UserBrief])
def pending_doctors(_admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[UserBrief]:
    rows = db.execute(
        select(User).where(User.role == "医生", User.verified_state == "待审核").order_by(User.id.desc())
    ).scalars().all()
    return [UserBrief.model_validate(item) for item in rows]


@router.patch("/doctors/{doctor_id}/audit", response_model=UserBrief)
def audit_doctor(
    doctor_id: int,
    payload: AdminAuditActionIn,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserBrief:
    doctor = db.get(User, doctor_id)
    if not doctor or doctor.role != "医生":
        raise HTTPException(status_code=404, detail="未找到目标医生")

    doctor.verified_state = payload.verified_state
    db.commit()
    db.refresh(doctor)
    return UserBrief.model_validate(doctor)


@router.patch("/users/{user_id}/account", response_model=UserBrief)
def switch_account_state(
    user_id: int,
    payload: AdminAccountStateIn,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserBrief:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="未找到目标用户")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="不能停用当前管理员账号")

    user.account_state = payload.account_state
    db.commit()
    db.refresh(user)
    return UserBrief.model_validate(user)


@router.get("/appointments", response_model=list[AdminBookingItem])
def admin_bookings(_admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[AdminBookingItem]:
    patient_user = aliased(User)
    doctor_user = aliased(User)
    rows = (
        db.execute(
            select(Appointment, patient_user, doctor_user)
            .join(patient_user, Appointment.patient_id == patient_user.id)
            .join(doctor_user, Appointment.doctor_id == doctor_user.id)
        )
        .all()
    )

    packed: list[AdminBookingItem] = []
    for appointment, patient, doctor in rows:
        packed.append(
            AdminBookingItem(
                id=appointment.id,
                status=appointment.status,
                book_slot=appointment.book_slot,
                chief_note=appointment.chief_note,
                patient_name=patient.full_name,
                doctor_name=doctor.full_name,
                department_name=doctor.department_name,
                created_at=appointment.created_at,
            )
        )
    packed.sort(key=lambda item: (item.book_slot, item.id), reverse=True)
    return packed
