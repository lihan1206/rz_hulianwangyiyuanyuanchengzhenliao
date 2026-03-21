from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_db, require_doctor, require_patient
from app.models.entities import (
    Appointment,
    ConsultMessage,
    DoctorSchedule,
    MedicalRecord,
    Prescription,
    PrescriptionItem,
    RemoteSupport,
    User,
)
from app.schemas.clinic import (
    BookingCreateIn,
    BookingDetailOut,
    BookingListItem,
    DashboardStat,
    DoctorCard,
    DrugLineView,
    FinishVisitIn,
    MedicalRecordView,
    MessageCreateIn,
    MessageView,
    PrescriptionView,
    RemoteSupportView,
    ScheduleCreateIn,
    ScheduleItem,
)

router = APIRouter(tags=["诊疗业务"])


def _load_booking_or_404(db: Session, booking_id: int) -> Appointment:
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.doctor),
            joinedload(Appointment.messages).joinedload(ConsultMessage.sender),
            joinedload(Appointment.prescription).joinedload(Prescription.items),
            joinedload(Appointment.record),
            joinedload(Appointment.remote_support).joinedload(RemoteSupport.schedule),
        )
        .where(Appointment.id == booking_id)
    )
    booking = db.execute(stmt).unique().scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="未找到对应挂号记录")
    return booking



def _guard_participant(booking: Appointment, user: User) -> None:
    is_owner = booking.patient_id == user.id or booking.doctor_id == user.id
    if not is_owner:
        raise HTTPException(status_code=403, detail="你无权查看该问诊记录")



def _pack_messages(items: list[ConsultMessage]) -> list[MessageView]:
    rows: list[MessageView] = []
    for msg in items:
        rows.append(
            MessageView(
                id=msg.id,
                sender_id=msg.sender_id,
                sender_name=msg.sender.full_name,
                sender_role=msg.sender_role,
                msg_kind=msg.msg_kind,
                body_text=msg.body_text,
                asset_path=msg.asset_path,
                created_at=msg.created_at,
            )
        )
    return rows



def _pack_prescription(row: Prescription | None) -> PrescriptionView | None:
    if not row:
        return None
    return PrescriptionView(
        id=row.id,
        diagnosis_text=row.diagnosis_text,
        advice_note=row.advice_note,
        status=row.status,
        created_at=row.created_at,
        items=[
            DrugLineView(
                id=item.id,
                drug_name=item.drug_name,
                dosage_text=item.dosage_text,
                usage_text=item.usage_text,
                days_count=item.days_count,
            )
            for item in row.items
        ],
    )



def _pack_record(row: MedicalRecord | None) -> MedicalRecordView | None:
    if not row:
        return None
    return MedicalRecordView(
        id=row.id,
        chief_complaint=row.chief_complaint,
        diagnosis_result=row.diagnosis_result,
        care_plan=row.care_plan,
        created_at=row.created_at,
    )


def _pack_remote_support(row: RemoteSupport | None) -> RemoteSupportView | None:
    if not row:
        return None
    schedule_window = None
    if row.schedule:
        schedule_window = f"{row.schedule.start_at:%m-%d %H:%M} - {row.schedule.end_at:%H:%M}"
    return RemoteSupportView(
        consult_mode=row.consult_mode,
        entry_notice=row.entry_notice,
        revisit_advice=row.revisit_advice,
        next_visit_text=row.next_visit_text,
        report_summary=row.report_summary,
        delivery_status=row.delivery_status,
        receiver_name=row.receiver_name,
        receiver_phone=row.receiver_phone,
        receiver_address=row.receiver_address,
        express_note=row.express_note,
        schedule_window=schedule_window,
    )



def _pack_list_item(row: Appointment) -> BookingListItem:
    latest = row.messages[-1] if row.messages else None
    latest_text = None
    if latest:
        latest_text = latest.body_text if latest.msg_kind == "文本" else f"已上传{latest.msg_kind}资料"

    return BookingListItem(
        id=row.id,
        status=row.status,
        book_slot=row.book_slot,
        consult_mode=row.remote_support.consult_mode if row.remote_support else "图文问诊",
        chief_note=row.chief_note,
        detail_text=row.detail_text,
        created_at=row.created_at,
        patient_name=row.patient.full_name,
        doctor_name=row.doctor.full_name,
        department_name=row.doctor.department_name,
        doctor_title=row.doctor.doctor_title,
        latest_message=latest_text,
        message_total=len(row.messages),
        has_prescription=row.prescription is not None,
        has_record=row.record is not None,
    )


def _pack_schedule(row: DoctorSchedule) -> ScheduleItem:
    return ScheduleItem(
        id=row.id,
        doctor_id=row.doctor_id,
        doctor_name=row.doctor.full_name,
        department_name=row.doctor.department_name,
        doctor_title=row.doctor.doctor_title,
        service_mode=row.service_mode,
        start_at=row.start_at,
        end_at=row.end_at,
        remaining_slots=row.remaining_slots,
        status=row.status,
    )


@router.get("/catalog/departments", response_model=list[str])
def list_departments(db: Session = Depends(get_db)) -> list[str]:
    stmt = select(User.department_name).where(
        User.role == "医生",
        User.verified_state == "已认证",
        User.department_name.is_not(None),
    )
    dept_rows = db.execute(stmt).scalars().all()
    return sorted(set(dept_rows))


@router.get("/catalog/doctors", response_model=list[DoctorCard])
def list_doctors(department_name: str | None = None, db: Session = Depends(get_db)) -> list[DoctorCard]:
    stmt = select(User).where(User.role == "医生", User.verified_state == "已认证")
    if department_name:
        stmt = stmt.where(User.department_name == department_name)
    doctors = db.execute(stmt.order_by(User.department_name, User.id.desc())).scalars().all()
    return [DoctorCard.model_validate(item) for item in doctors]


@router.get("/schedules/public", response_model=list[ScheduleItem])
def public_schedules(doctor_id: int | None = None, db: Session = Depends(get_db)) -> list[ScheduleItem]:
    stmt = (
        select(DoctorSchedule)
        .options(joinedload(DoctorSchedule.doctor))
        .where(DoctorSchedule.status == "可预约", DoctorSchedule.remaining_slots > 0)
        .order_by(DoctorSchedule.start_at.asc())
    )
    if doctor_id:
        stmt = stmt.where(DoctorSchedule.doctor_id == doctor_id)
    rows = db.execute(stmt).scalars().all()
    return [_pack_schedule(item) for item in rows]


@router.get("/schedules/mine", response_model=list[ScheduleItem])
def my_schedules(doctor: User = Depends(require_doctor), db: Session = Depends(get_db)) -> list[ScheduleItem]:
    rows = db.execute(
        select(DoctorSchedule)
        .options(joinedload(DoctorSchedule.doctor))
        .where(DoctorSchedule.doctor_id == doctor.id)
        .order_by(DoctorSchedule.start_at.asc())
    ).scalars().all()
    return [_pack_schedule(item) for item in rows]


@router.post("/schedules", response_model=ScheduleItem, status_code=status.HTTP_201_CREATED)
def create_schedule(
    payload: ScheduleCreateIn,
    doctor: User = Depends(require_doctor),
    db: Session = Depends(get_db),
) -> ScheduleItem:
    start_at = payload.start_at.replace(tzinfo=None) if payload.start_at.tzinfo else payload.start_at
    end_at = payload.end_at.replace(tzinfo=None) if payload.end_at.tzinfo else payload.end_at
    if end_at <= start_at:
        raise HTTPException(status_code=400, detail="排班结束时间必须晚于开始时间")
    if start_at <= datetime.now() + timedelta(minutes=30):
        raise HTTPException(status_code=400, detail="排班时间需晚于当前至少 30 分钟")

    row = DoctorSchedule(
        doctor_id=doctor.id,
        service_mode=payload.service_mode,
        start_at=start_at,
        end_at=end_at,
        max_patients=payload.max_patients,
        remaining_slots=payload.max_patients,
        status="可预约",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    row.doctor = doctor
    return _pack_schedule(row)


@router.get("/dashboard/summary", response_model=DashboardStat)
def dashboard_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> DashboardStat:
    stmt = select(Appointment)
    if current_user.role == "患者":
        stmt = stmt.where(Appointment.patient_id == current_user.id)
    else:
        stmt = stmt.where(Appointment.doctor_id == current_user.id)

    rows = db.execute(stmt).scalars().all()
    pending = sum(1 for item in rows if item.status == "待接诊")
    serving = sum(1 for item in rows if item.status == "接诊中")
    done = sum(1 for item in rows if item.status == "已完成")
    rx_count = sum(1 for item in rows if item.status == "已完成")
    return DashboardStat(
        total_booking=len(rows),
        pending_count=pending,
        in_service_count=serving,
        done_count=done,
        prescription_count=rx_count,
    )


@router.post("/appointments", response_model=BookingDetailOut, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreateIn,
    patient: User = Depends(require_patient),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    doctor = db.get(User, payload.doctor_id)
    if not doctor or doctor.role != "医生" or doctor.verified_state != "已认证":
        raise HTTPException(status_code=400, detail="医生信息不可用，请重新选择")
    schedule_row = None
    if payload.schedule_id:
        schedule_row = db.get(DoctorSchedule, payload.schedule_id)
        if not schedule_row or schedule_row.doctor_id != doctor.id:
            raise HTTPException(status_code=400, detail="排班信息不可用，请重新选择")
        if schedule_row.status != "可预约" or schedule_row.remaining_slots <= 0:
            raise HTTPException(status_code=400, detail="当前排班已约满，请重新选择")
        book_slot = schedule_row.start_at
    else:
        if not payload.book_slot:
            raise HTTPException(status_code=400, detail="请选择问诊时间")
        book_slot = payload.book_slot.replace(tzinfo=None) if payload.book_slot.tzinfo else payload.book_slot
    if book_slot <= datetime.now() + timedelta(minutes=10):
        raise HTTPException(status_code=400, detail="预约时间需晚于当前至少 10 分钟")

    booking = Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        book_slot=book_slot,
        chief_note=payload.chief_note,
        detail_text=payload.detail_text,
        status="待接诊",
    )
    db.add(booking)
    db.flush()
    entry_notice = {
        "图文问诊": "图文问诊已开启",
        "语音问诊": "语音问诊入口待开启，医生接诊后可进入",
        "视频问诊": "视频问诊入口待开启，医生接诊后可进入",
    }[payload.consult_mode]
    db.add(
        RemoteSupport(
            appointment_id=booking.id,
            schedule_id=schedule_row.id if schedule_row else None,
            consult_mode=payload.consult_mode,
            entry_notice=entry_notice,
        )
    )
    if schedule_row:
        schedule_row.remaining_slots -= 1
        if schedule_row.remaining_slots <= 0:
            schedule_row.status = "已约满"
    db.commit()
    db.refresh(booking)
    fresh = _load_booking_or_404(db, booking.id)
    return BookingDetailOut(
        id=fresh.id,
        status=fresh.status,
        book_slot=fresh.book_slot,
        chief_note=fresh.chief_note,
        detail_text=fresh.detail_text,
        created_at=fresh.created_at,
        patient_name=fresh.patient.full_name,
        patient_phone=fresh.patient.phone,
        doctor_name=fresh.doctor.full_name,
        doctor_phone=fresh.doctor.phone,
        department_name=fresh.doctor.department_name,
        doctor_title=fresh.doctor.doctor_title,
        remote_support=_pack_remote_support(fresh.remote_support),
        messages=_pack_messages(fresh.messages),
        prescription=_pack_prescription(fresh.prescription),
        record=_pack_record(fresh.record),
    )


@router.get("/appointments/mine", response_model=list[BookingListItem])
def my_bookings(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[BookingListItem]:
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.doctor),
            joinedload(Appointment.messages).joinedload(ConsultMessage.sender),
            joinedload(Appointment.prescription),
            joinedload(Appointment.record),
            joinedload(Appointment.remote_support).joinedload(RemoteSupport.schedule),
        )
        .order_by(Appointment.book_slot.desc(), Appointment.id.desc())
    )
    if current_user.role == "患者":
        stmt = stmt.where(Appointment.patient_id == current_user.id)
    else:
        stmt = stmt.where(Appointment.doctor_id == current_user.id)

    rows = db.execute(stmt).unique().scalars().all()
    return [_pack_list_item(item) for item in rows]


@router.get("/appointments/{booking_id}", response_model=BookingDetailOut)
def booking_detail(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    booking = _load_booking_or_404(db, booking_id)
    _guard_participant(booking, current_user)
    return BookingDetailOut(
        id=booking.id,
        status=booking.status,
        book_slot=booking.book_slot,
        chief_note=booking.chief_note,
        detail_text=booking.detail_text,
        created_at=booking.created_at,
        patient_name=booking.patient.full_name,
        patient_phone=booking.patient.phone,
        doctor_name=booking.doctor.full_name,
        doctor_phone=booking.doctor.phone,
        department_name=booking.doctor.department_name,
        doctor_title=booking.doctor.doctor_title,
        remote_support=_pack_remote_support(booking.remote_support),
        messages=_pack_messages(booking.messages),
        prescription=_pack_prescription(booking.prescription),
        record=_pack_record(booking.record),
    )


@router.delete("/appointments/{booking_id}")
def delete_booking(
    booking_id: int,
    patient: User = Depends(require_patient),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    booking = _load_booking_or_404(db, booking_id)
    if booking.patient_id != patient.id:
        raise HTTPException(status_code=403, detail="你不能删除他人的挂号记录")
    if booking.status != "待接诊":
        raise HTTPException(status_code=400, detail="只有待接诊挂号才能删除")

    db.delete(booking)
    db.commit()
    return {"message": "挂号记录已删除"}


@router.patch("/appointments/{booking_id}/accept", response_model=BookingDetailOut)
def accept_booking(
    booking_id: int,
    doctor: User = Depends(require_doctor),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    booking = _load_booking_or_404(db, booking_id)
    if booking.doctor_id != doctor.id:
        raise HTTPException(status_code=403, detail="你不能接诊该挂号")
    if booking.status != "待接诊":
        raise HTTPException(status_code=400, detail="当前挂号状态不可接诊")

    booking.status = "接诊中"
    db.commit()
    db.refresh(booking)
    fresh = _load_booking_or_404(db, booking.id)
    return BookingDetailOut(
        id=fresh.id,
        status=fresh.status,
        book_slot=fresh.book_slot,
        chief_note=fresh.chief_note,
        detail_text=fresh.detail_text,
        created_at=fresh.created_at,
        patient_name=fresh.patient.full_name,
        patient_phone=fresh.patient.phone,
        doctor_name=fresh.doctor.full_name,
        doctor_phone=fresh.doctor.phone,
        department_name=fresh.doctor.department_name,
        doctor_title=fresh.doctor.doctor_title,
        remote_support=_pack_remote_support(fresh.remote_support),
        messages=_pack_messages(fresh.messages),
        prescription=_pack_prescription(fresh.prescription),
        record=_pack_record(fresh.record),
    )


@router.post("/appointments/{booking_id}/messages", response_model=BookingDetailOut)
def send_message(
    booking_id: int,
    payload: MessageCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    booking = _load_booking_or_404(db, booking_id)
    _guard_participant(booking, current_user)
    if booking.status == "已完成":
        raise HTTPException(status_code=400, detail="该问诊已完成，不能继续发送消息")
    if payload.msg_kind == "文本" and not payload.body_text:
        raise HTTPException(status_code=400, detail="请输入消息内容")
    if payload.msg_kind in {"图片", "检查单"} and not payload.asset_path:
        raise HTTPException(status_code=400, detail="请先上传资料文件")

    msg = ConsultMessage(
        appointment_id=booking.id,
        sender_id=current_user.id,
        sender_role=current_user.role,
        msg_kind=payload.msg_kind,
        body_text=payload.body_text,
        asset_path=payload.asset_path,
    )
    db.add(msg)
    db.commit()
    fresh = _load_booking_or_404(db, booking.id)
    return BookingDetailOut(
        id=fresh.id,
        status=fresh.status,
        book_slot=fresh.book_slot,
        chief_note=fresh.chief_note,
        detail_text=fresh.detail_text,
        created_at=fresh.created_at,
        patient_name=fresh.patient.full_name,
        patient_phone=fresh.patient.phone,
        doctor_name=fresh.doctor.full_name,
        doctor_phone=fresh.doctor.phone,
        department_name=fresh.doctor.department_name,
        doctor_title=fresh.doctor.doctor_title,
        remote_support=_pack_remote_support(fresh.remote_support),
        messages=_pack_messages(fresh.messages),
        prescription=_pack_prescription(fresh.prescription),
        record=_pack_record(fresh.record),
    )


@router.post("/appointments/{booking_id}/finish", response_model=BookingDetailOut)
def finish_visit(
    booking_id: int,
    payload: FinishVisitIn,
    doctor: User = Depends(require_doctor),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    booking = _load_booking_or_404(db, booking_id)
    if booking.doctor_id != doctor.id:
        raise HTTPException(status_code=403, detail="你不能操作该问诊")
    if booking.status == "已完成":
        raise HTTPException(status_code=400, detail="该问诊已完成归档")
    if booking.record or booking.prescription:
        raise HTTPException(status_code=400, detail="该问诊已生成归档内容，请勿重复提交")

    booking.status = "已完成"
    record = MedicalRecord(
        appointment_id=booking.id,
        patient_id=booking.patient_id,
        doctor_id=doctor.id,
        chief_complaint=payload.chief_complaint,
        diagnosis_result=payload.diagnosis_result,
        care_plan=payload.care_plan,
    )
    rx = Prescription(
        appointment_id=booking.id,
        doctor_id=doctor.id,
        patient_id=booking.patient_id,
        diagnosis_text=payload.diagnosis_text,
        advice_note=payload.advice_note,
        status="已生效",
    )
    db.add(record)
    db.add(rx)
    support = booking.remote_support
    if not support:
        support = RemoteSupport(appointment_id=booking.id, consult_mode="图文问诊", entry_notice="图文问诊已开启")
        db.add(support)
        db.flush()
    support.revisit_advice = payload.revisit_advice
    support.next_visit_text = payload.next_visit_text
    support.report_summary = payload.report_summary
    if payload.receiver_address and payload.receiver_name and payload.receiver_phone:
        support.delivery_status = "待发货"
        support.receiver_name = payload.receiver_name
        support.receiver_phone = payload.receiver_phone
        support.receiver_address = payload.receiver_address
        support.express_note = payload.express_note or "药师审核后安排配送到家"
    else:
        support.delivery_status = "无需配送"
        support.receiver_name = None
        support.receiver_phone = None
        support.receiver_address = None
        support.express_note = None
    db.flush()
    db.add_all(
        [
            PrescriptionItem(
                prescription_id=rx.id,
                drug_name=item.drug_name,
                dosage_text=item.dosage_text,
                usage_text=item.usage_text,
                days_count=item.days_count,
            )
            for item in payload.items
        ]
    )
    db.commit()
    fresh = _load_booking_or_404(db, booking.id)
    return BookingDetailOut(
        id=fresh.id,
        status=fresh.status,
        book_slot=fresh.book_slot,
        chief_note=fresh.chief_note,
        detail_text=fresh.detail_text,
        created_at=fresh.created_at,
        patient_name=fresh.patient.full_name,
        patient_phone=fresh.patient.phone,
        doctor_name=fresh.doctor.full_name,
        doctor_phone=fresh.doctor.phone,
        department_name=fresh.doctor.department_name,
        doctor_title=fresh.doctor.doctor_title,
        remote_support=_pack_remote_support(fresh.remote_support),
        messages=_pack_messages(fresh.messages),
        prescription=_pack_prescription(fresh.prescription),
        record=_pack_record(fresh.record),
    )
