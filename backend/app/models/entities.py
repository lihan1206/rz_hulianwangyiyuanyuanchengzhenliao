from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import relationship

from app.models.base import Base


class User(Base):
    __tablename__ = "sys_user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(String(20), nullable=False, index=True)
    username = Column(String(40), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(40), nullable=False)
    gender = Column(String(10), nullable=True)
    phone = Column(String(20), nullable=False, index=True)
    department_name = Column(String(50), nullable=True)
    doctor_title = Column(String(40), nullable=True)
    intro_text = Column(Text, nullable=True)
    verified_state = Column(String(20), nullable=False, default="已认证")
    account_state = Column(String(20), nullable=False, default="正常", index=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    patient_orders = relationship(
        "Appointment",
        foreign_keys="Appointment.patient_id",
        back_populates="patient",
    )
    doctor_orders = relationship(
        "Appointment",
        foreign_keys="Appointment.doctor_id",
        back_populates="doctor",
    )


class Appointment(Base):
    __tablename__ = "clinic_booking_order"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    book_slot = Column(DateTime, nullable=False, index=True)
    chief_note = Column(String(255), nullable=False)
    detail_text = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="待接诊", index=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    patient = relationship("User", foreign_keys=[patient_id], back_populates="patient_orders")
    doctor = relationship("User", foreign_keys=[doctor_id], back_populates="doctor_orders")
    messages = relationship(
        "ConsultMessage",
        back_populates="appointment",
        cascade="all, delete-orphan",
        order_by="ConsultMessage.created_at",
    )
    prescription = relationship(
        "Prescription",
        back_populates="appointment",
        cascade="all, delete-orphan",
        uselist=False,
    )
    record = relationship(
        "MedicalRecord",
        back_populates="appointment",
        cascade="all, delete-orphan",
        uselist=False,
    )
    remote_support = relationship(
        "RemoteSupport",
        back_populates="appointment",
        cascade="all, delete-orphan",
        uselist=False,
    )


class ConsultMessage(Base):
    __tablename__ = "consult_talk_message"

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("clinic_booking_order.id", ondelete="CASCADE"), nullable=False)
    sender_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    sender_role = Column(String(20), nullable=False)
    msg_kind = Column(String(20), nullable=False, default="文本")
    body_text = Column(Text, nullable=True)
    asset_path = Column(String(255), nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())

    appointment = relationship("Appointment", back_populates="messages")
    sender = relationship("User")


class Prescription(Base):
    __tablename__ = "e_rx_sheet"
    __table_args__ = (UniqueConstraint("appointment_id", name="uk_prescription_booking"),)

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("clinic_booking_order.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    patient_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    diagnosis_text = Column(String(255), nullable=False)
    advice_note = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="已生效")
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    appointment = relationship("Appointment", back_populates="prescription")
    items = relationship(
        "PrescriptionItem",
        back_populates="prescription",
        cascade="all, delete-orphan",
        order_by="PrescriptionItem.id",
    )


class PrescriptionItem(Base):
    __tablename__ = "e_rx_item"

    id = Column(Integer, primary_key=True, index=True)
    prescription_id = Column(Integer, ForeignKey("e_rx_sheet.id", ondelete="CASCADE"), nullable=False)
    drug_name = Column(String(80), nullable=False)
    dosage_text = Column(String(80), nullable=False)
    usage_text = Column(String(120), nullable=False)
    days_count = Column(Integer, nullable=False)

    prescription = relationship("Prescription", back_populates="items")


class MedicalRecord(Base):
    __tablename__ = "visit_medical_record"
    __table_args__ = (UniqueConstraint("appointment_id", name="uk_record_booking"),)

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("clinic_booking_order.id", ondelete="CASCADE"), nullable=False)
    patient_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False)
    chief_complaint = Column(Text, nullable=False)
    diagnosis_result = Column(Text, nullable=False)
    care_plan = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, server_default=func.now())

    appointment = relationship("Appointment", back_populates="record")


class DoctorSchedule(Base):
    __tablename__ = "doctor_service_schedule"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("sys_user_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    service_mode = Column(String(20), nullable=False, default="图文问诊")
    start_at = Column(DateTime, nullable=False, index=True)
    end_at = Column(DateTime, nullable=False)
    max_patients = Column(Integer, nullable=False, default=3)
    remaining_slots = Column(Integer, nullable=False, default=3)
    status = Column(String(20), nullable=False, default="可预约", index=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())

    doctor = relationship("User")


class RemoteSupport(Base):
    __tablename__ = "remote_visit_support"
    __table_args__ = (UniqueConstraint("appointment_id", name="uk_remote_support_booking"),)

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("clinic_booking_order.id", ondelete="CASCADE"), nullable=False)
    schedule_id = Column(Integer, ForeignKey("doctor_service_schedule.id", ondelete="SET NULL"), nullable=True)
    consult_mode = Column(String(20), nullable=False, default="图文问诊")
    entry_notice = Column(String(120), nullable=False, default="图文问诊已开启")
    revisit_advice = Column(Text, nullable=True)
    next_visit_text = Column(String(120), nullable=True)
    report_summary = Column(Text, nullable=True)
    delivery_status = Column(String(20), nullable=False, default="无需配送")
    receiver_name = Column(String(40), nullable=True)
    receiver_phone = Column(String(20), nullable=True)
    receiver_address = Column(String(255), nullable=True)
    express_note = Column(String(80), nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    appointment = relationship("Appointment", back_populates="remote_support")
    schedule = relationship("DoctorSchedule")
