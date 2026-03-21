from datetime import datetime
from pydantic import BaseModel, Field


class DoctorCard(BaseModel):
    id: int
    full_name: str
    department_name: str | None
    doctor_title: str | None
    intro_text: str | None
    verified_state: str

    model_config = {"from_attributes": True}


class ScheduleItem(BaseModel):
    id: int
    doctor_id: int
    doctor_name: str
    department_name: str | None
    doctor_title: str | None
    service_mode: str
    start_at: datetime
    end_at: datetime
    remaining_slots: int
    status: str


class ScheduleCreateIn(BaseModel):
    service_mode: str = Field(pattern="^(图文问诊|语音问诊|视频问诊)$")
    start_at: datetime
    end_at: datetime
    max_patients: int = Field(ge=1, le=20)


class BookingCreateIn(BaseModel):
    doctor_id: int
    schedule_id: int | None = None
    consult_mode: str = Field(pattern="^(图文问诊|语音问诊|视频问诊)$")
    book_slot: datetime | None = None
    chief_note: str = Field(min_length=4, max_length=120)
    detail_text: str = Field(min_length=6, max_length=500)


class MessageCreateIn(BaseModel):
    msg_kind: str = Field(pattern="^(文本|图片|检查单)$")
    body_text: str | None = Field(default=None, max_length=1000)
    asset_path: str | None = Field(default=None, max_length=255)


class PrescriptionDrugIn(BaseModel):
    drug_name: str = Field(min_length=2, max_length=40)
    dosage_text: str = Field(min_length=2, max_length=40)
    usage_text: str = Field(min_length=2, max_length=60)
    days_count: int = Field(ge=1, le=30)


class FinishVisitIn(BaseModel):
    diagnosis_text: str = Field(min_length=4, max_length=120)
    advice_note: str = Field(min_length=6, max_length=500)
    chief_complaint: str = Field(min_length=6, max_length=500)
    diagnosis_result: str = Field(min_length=6, max_length=500)
    care_plan: str = Field(min_length=6, max_length=500)
    revisit_advice: str = Field(min_length=4, max_length=300)
    next_visit_text: str = Field(min_length=4, max_length=120)
    report_summary: str = Field(min_length=4, max_length=300)
    receiver_name: str | None = Field(default=None, max_length=40)
    receiver_phone: str | None = Field(default=None, max_length=20)
    receiver_address: str | None = Field(default=None, max_length=255)
    express_note: str | None = Field(default=None, max_length=80)
    items: list[PrescriptionDrugIn] = Field(min_length=1, max_length=6)


class MessageView(BaseModel):
    id: int
    sender_id: int
    sender_name: str
    sender_role: str
    msg_kind: str
    body_text: str | None
    asset_path: str | None
    created_at: datetime


class DrugLineView(BaseModel):
    id: int
    drug_name: str
    dosage_text: str
    usage_text: str
    days_count: int


class PrescriptionView(BaseModel):
    id: int
    diagnosis_text: str
    advice_note: str
    status: str
    created_at: datetime
    items: list[DrugLineView]


class MedicalRecordView(BaseModel):
    id: int
    chief_complaint: str
    diagnosis_result: str
    care_plan: str
    created_at: datetime


class RemoteSupportView(BaseModel):
    consult_mode: str
    entry_notice: str
    revisit_advice: str | None
    next_visit_text: str | None
    report_summary: str | None
    delivery_status: str
    receiver_name: str | None
    receiver_phone: str | None
    receiver_address: str | None
    express_note: str | None
    schedule_window: str | None


class BookingListItem(BaseModel):
    id: int
    status: str
    book_slot: datetime
    consult_mode: str
    chief_note: str
    detail_text: str | None
    created_at: datetime
    patient_name: str
    doctor_name: str
    department_name: str | None
    doctor_title: str | None
    latest_message: str | None
    message_total: int
    has_prescription: bool
    has_record: bool


class BookingDetailOut(BaseModel):
    id: int
    status: str
    book_slot: datetime
    chief_note: str
    detail_text: str | None
    created_at: datetime
    patient_name: str
    patient_phone: str
    doctor_name: str
    doctor_phone: str
    department_name: str | None
    doctor_title: str | None
    remote_support: RemoteSupportView | None
    messages: list[MessageView]
    prescription: PrescriptionView | None
    record: MedicalRecordView | None


class DashboardStat(BaseModel):
    total_booking: int
    pending_count: int
    in_service_count: int
    done_count: int
    prescription_count: int


class AdminSummary(BaseModel):
    user_total: int
    patient_total: int
    doctor_total: int
    pending_doctor_total: int
    booking_total: int
    today_booking_total: int


class AdminUserItem(BaseModel):
    id: int
    role: str
    username: str
    full_name: str
    phone: str
    department_name: str | None
    doctor_title: str | None
    verified_state: str
    account_state: str
    created_at: datetime


class AdminBookingItem(BaseModel):
    id: int
    status: str
    book_slot: datetime
    chief_note: str
    patient_name: str
    doctor_name: str
    department_name: str | None
    created_at: datetime


class AdminAuditActionIn(BaseModel):
    verified_state: str = Field(pattern="^(已认证|已驳回)$")


class AdminAccountStateIn(BaseModel):
    account_state: str = Field(pattern="^(正常|停用)$")
