from datetime import datetime, timedelta

from sqlalchemy import select, text
from sqlalchemy.orm import Session, selectinload

from app.core.security import make_password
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


def ensure_runtime_schema(db: Session) -> None:
    account_col = db.execute(text("SHOW COLUMNS FROM sys_user_profiles LIKE 'account_state'")).first()
    if not account_col:
        db.execute(
            text(
                "ALTER TABLE sys_user_profiles "
                "ADD COLUMN account_state VARCHAR(20) NOT NULL DEFAULT '正常'"
            )
        )
        db.commit()


def seed_demo_data(db: Session) -> None:
    ensure_runtime_schema(db)

    presets = [
        dict(
            role="管理员",
            username="admin",
            password_hash=make_password("123456"),
            full_name="平台管理员",
            gender="女",
            phone="13700000001",
            verified_state="已开通",
            account_state="正常",
        ),
        dict(
            role="医生",
            username="dr1001",
            password_hash=make_password("123456"),
            full_name="林若安",
            gender="女",
            phone="13800001001",
            department_name="内科",
            doctor_title="主任医师",
            intro_text="擅长呼吸系统与慢病管理，线上问诊经验丰富。",
            verified_state="已认证",
            account_state="正常",
        ),
        dict(
            role="医生",
            username="dr1002",
            password_hash=make_password("123456"),
            full_name="周景澄",
            gender="男",
            phone="13800001002",
            department_name="皮肤科",
            doctor_title="副主任医师",
            intro_text="关注湿疹、过敏与常见皮肤问题的连续管理。",
            verified_state="已认证",
            account_state="正常",
        ),
        dict(
            role="医生",
            username="dr1003",
            password_hash=make_password("123456"),
            full_name="秦书意",
            gender="女",
            phone="13800001003",
            department_name="全科",
            doctor_title="主治医师",
            intro_text="擅长首诊分诊与家庭健康管理。",
            verified_state="已认证",
            account_state="正常",
        ),
        dict(
            role="医生",
            username="dr2001",
            password_hash=make_password("123456"),
            full_name="沈闻溪",
            gender="男",
            phone="13800001008",
            department_name="儿科",
            doctor_title="主治医师",
            intro_text="擅长儿童常见发热、咳嗽与复诊管理。",
            verified_state="待审核",
            account_state="正常",
        ),
        dict(
            role="患者",
            username="pt1001",
            password_hash=make_password("123456"),
            full_name="苏晨曦",
            gender="女",
            phone="13900002001",
            verified_state="已开通",
            account_state="正常",
        ),
        dict(
            role="患者",
            username="pt1002",
            password_hash=make_password("123456"),
            full_name="何嘉木",
            gender="男",
            phone="13900002002",
            verified_state="已开通",
            account_state="正常",
        ),
    ]

    user_map: dict[str, User] = {}
    for item in presets:
        existing = db.scalar(select(User).where(User.username == item["username"]))
        if existing:
            if not getattr(existing, "account_state", None):
                existing.account_state = "正常"
            user_map[item["username"]] = existing
            continue
        row = User(**item)
        db.add(row)
        db.flush()
        user_map[item["username"]] = row

    now = datetime.now()
    _ensure_demo_schedules(db, user_map, now)

    has_booking = db.scalar(select(Appointment.id).limit(1))
    if not has_booking:
        booking_wait = Appointment(
            patient_id=user_map["pt1001"].id,
            doctor_id=user_map["dr1001"].id,
            book_slot=now + timedelta(hours=3),
            chief_note="低热伴咳嗽两天",
            detail_text="昨晚开始轻微咳嗽，今天体温 37.8 度，想先线上咨询。",
            status="待接诊",
        )
        booking_chat = Appointment(
            patient_id=user_map["pt1002"].id,
            doctor_id=user_map["dr1002"].id,
            book_slot=now - timedelta(hours=1),
            chief_note="手臂起红疹发痒",
            detail_text="洗澡后红疹增多，已经持续三天，没有发热。",
            status="接诊中",
        )
        booking_done = Appointment(
            patient_id=user_map["pt1001"].id,
            doctor_id=user_map["dr1003"].id,
            book_slot=now - timedelta(days=1),
            chief_note="反复鼻塞流涕",
            detail_text="早晚鼻塞明显，伴随打喷嚏一周。",
            status="已完成",
        )
        db.add_all([booking_wait, booking_chat, booking_done])
        db.flush()

        db.add_all(
            [
                ConsultMessage(
                    appointment_id=booking_chat.id,
                    sender_id=user_map["pt1002"].id,
                    sender_role="患者",
                    msg_kind="文本",
                    body_text="手臂内侧开始起片状红疹，晚上会更痒。",
                ),
                ConsultMessage(
                    appointment_id=booking_chat.id,
                    sender_id=user_map["dr1002"].id,
                    sender_role="医生",
                    msg_kind="文本",
                    body_text="先避免热水烫洗，我再根据你的症状继续判断。",
                ),
                ConsultMessage(
                    appointment_id=booking_done.id,
                    sender_id=user_map["pt1001"].id,
                    sender_role="患者",
                    msg_kind="文本",
                    body_text="最近一直打喷嚏，晚上鼻塞睡不好。",
                ),
                ConsultMessage(
                    appointment_id=booking_done.id,
                    sender_id=user_map["dr1003"].id,
                    sender_role="医生",
                    msg_kind="文本",
                    body_text="考虑过敏性鼻炎，先做环境回避并按处方用药。",
                ),
            ]
        )

        rx = Prescription(
            appointment_id=booking_done.id,
            doctor_id=user_map["dr1003"].id,
            patient_id=user_map["pt1001"].id,
            diagnosis_text="过敏性鼻炎",
            advice_note="减少接触粉尘与花粉，连续用药 5 天后复诊评估。",
            status="已生效",
        )
        db.add(rx)
        db.flush()
        db.add_all(
            [
                PrescriptionItem(
                    prescription_id=rx.id,
                    drug_name="氯雷他定片",
                    dosage_text="10mg",
                    usage_text="每日一次，晚饭后服用",
                    days_count=5,
                ),
                PrescriptionItem(
                    prescription_id=rx.id,
                    drug_name="布地奈德鼻喷雾剂",
                    dosage_text="每次一喷",
                    usage_text="每日两次，早晚各一次",
                    days_count=7,
                ),
            ]
        )
        db.add(
            MedicalRecord(
                appointment_id=booking_done.id,
                patient_id=user_map["pt1001"].id,
                doctor_id=user_map["dr1003"].id,
                chief_complaint="鼻塞、流涕、连续打喷嚏一周",
                diagnosis_result="结合症状与病程，考虑过敏性鼻炎。",
                care_plan="规律鼻喷与抗过敏治疗，卧室保持通风，减少过敏原暴露。",
            )
        )

    _ensure_remote_support_rows(db)
    db.commit()


def _ensure_demo_schedules(db: Session, user_map: dict[str, User], now: datetime) -> None:
    has_schedule = db.scalar(select(DoctorSchedule.id).limit(1))
    if has_schedule:
        return

    demo_rows = [
        DoctorSchedule(
            doctor_id=user_map["dr1001"].id,
            service_mode="视频问诊",
            start_at=now + timedelta(hours=2),
            end_at=now + timedelta(hours=3),
            max_patients=4,
            remaining_slots=4,
            status="可预约",
        ),
        DoctorSchedule(
            doctor_id=user_map["dr1001"].id,
            service_mode="图文问诊",
            start_at=now + timedelta(hours=6),
            end_at=now + timedelta(hours=8),
            max_patients=6,
            remaining_slots=6,
            status="可预约",
        ),
        DoctorSchedule(
            doctor_id=user_map["dr1002"].id,
            service_mode="语音问诊",
            start_at=now + timedelta(hours=4),
            end_at=now + timedelta(hours=5),
            max_patients=3,
            remaining_slots=3,
            status="可预约",
        ),
        DoctorSchedule(
            doctor_id=user_map["dr1003"].id,
            service_mode="图文问诊",
            start_at=now + timedelta(days=1, hours=1),
            end_at=now + timedelta(days=1, hours=3),
            max_patients=6,
            remaining_slots=6,
            status="可预约",
        ),
    ]
    db.add_all(demo_rows)
    db.flush()


def _ensure_remote_support_rows(db: Session) -> None:
    bookings = db.execute(
        select(Appointment)
        .options(
            selectinload(Appointment.remote_support),
            selectinload(Appointment.record),
            selectinload(Appointment.prescription),
        )
        .order_by(Appointment.id.asc())
    ).scalars().all()

    for booking in bookings:
        support = booking.remote_support
        if not support:
            if booking.status == "已完成":
                consult_mode = "视频问诊"
                entry_notice = "视频问诊入口已关闭，本次远程诊疗已归档"
            elif booking.status == "接诊中":
                consult_mode = "图文问诊"
                entry_notice = "图文问诊已开启，医生正在持续回复"
            else:
                consult_mode = "语音问诊"
                entry_notice = "语音问诊入口待开启，医生接诊后可进入"
            support = RemoteSupport(
                appointment_id=booking.id,
                consult_mode=consult_mode,
                entry_notice=entry_notice,
            )
            db.add(support)
            db.flush()

        if booking.status == "已完成":
            if not support.revisit_advice:
                support.revisit_advice = "建议按处方连续用药，并观察症状变化。"
            if not support.next_visit_text:
                support.next_visit_text = "3 至 5 天后可在线复诊评估恢复情况"
            if not support.report_summary:
                support.report_summary = "本次远程诊疗已结合主诉、沟通记录与处方信息完成归档。"
            if booking.prescription and not support.delivery_status:
                support.delivery_status = "无需配送"
