import { http } from './client';

export interface UserProfile {
  id: number;
  role: '患者' | '医生' | '管理员';
  username: string;
  full_name: string;
  gender?: string;
  phone: string;
  department_name?: string;
  doctor_title?: string;
  intro_text?: string;
  verified_state: string;
  account_state: string;
  created_at: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface PatientRegPayload extends LoginPayload {
  full_name: string;
  gender: '男' | '女';
  phone: string;
}

export interface DoctorRegPayload extends PatientRegPayload {
  department_name: string;
  doctor_title: string;
  intro_text: string;
}

export interface LoginResult {
  access_token: string;
  token_type: string;
  profile: UserProfile;
}

export interface DoctorCard {
  id: number;
  full_name: string;
  department_name?: string;
  doctor_title?: string;
  intro_text?: string;
  verified_state: string;
}

export interface ScheduleItem {
  id: number;
  doctor_id: number;
  doctor_name: string;
  department_name?: string;
  doctor_title?: string;
  service_mode: '图文问诊' | '语音问诊' | '视频问诊';
  start_at: string;
  end_at: string;
  remaining_slots: number;
  status: string;
}

export interface SummaryStat {
  total_booking: number;
  pending_count: number;
  in_service_count: number;
  done_count: number;
  prescription_count: number;
}

export interface AdminSummary {
  user_total: number;
  patient_total: number;
  doctor_total: number;
  pending_doctor_total: number;
  booking_total: number;
  today_booking_total: number;
}

export interface BookingListItem {
  id: number;
  status: string;
  book_slot: string;
  consult_mode: '图文问诊' | '语音问诊' | '视频问诊';
  chief_note: string;
  detail_text?: string;
  created_at: string;
  patient_name: string;
  doctor_name: string;
  department_name?: string;
  doctor_title?: string;
  latest_message?: string;
  message_total: number;
  has_prescription: boolean;
  has_record: boolean;
}

export interface MessageItem {
  id: number;
  sender_id: number;
  sender_name: string;
  sender_role: string;
  msg_kind: string;
  body_text?: string;
  asset_path?: string;
  created_at: string;
}

export interface DrugLine {
  id: number;
  drug_name: string;
  dosage_text: string;
  usage_text: string;
  days_count: number;
}

export interface PrescriptionInfo {
  id: number;
  diagnosis_text: string;
  advice_note: string;
  status: string;
  created_at: string;
  items: DrugLine[];
}

export interface MedicalRecordInfo {
  id: number;
  chief_complaint: string;
  diagnosis_result: string;
  care_plan: string;
  created_at: string;
}

export interface RemoteSupportInfo {
  consult_mode: '图文问诊' | '语音问诊' | '视频问诊';
  entry_notice: string;
  revisit_advice?: string;
  next_visit_text?: string;
  report_summary?: string;
  delivery_status: string;
  receiver_name?: string;
  receiver_phone?: string;
  receiver_address?: string;
  express_note?: string;
  schedule_window?: string;
}

export interface BookingDetail {
  id: number;
  status: string;
  book_slot: string;
  chief_note: string;
  detail_text?: string;
  created_at: string;
  patient_name: string;
  patient_phone: string;
  doctor_name: string;
  doctor_phone: string;
  department_name?: string;
  doctor_title?: string;
  remote_support?: RemoteSupportInfo;
  messages: MessageItem[];
  prescription?: PrescriptionInfo;
  record?: MedicalRecordInfo;
}

export interface AdminUserItem {
  id: number;
  role: string;
  username: string;
  full_name: string;
  phone: string;
  department_name?: string;
  doctor_title?: string;
  verified_state: string;
  account_state: string;
  created_at: string;
}

export interface AdminBookingItem {
  id: number;
  status: string;
  book_slot: string;
  chief_note: string;
  patient_name: string;
  doctor_name: string;
  department_name?: string;
  created_at: string;
}

export interface BookingCreatePayload {
  doctor_id: number;
  schedule_id?: number;
  consult_mode: '图文问诊' | '语音问诊' | '视频问诊';
  book_slot?: string;
  chief_note: string;
  detail_text: string;
}

export interface ScheduleCreatePayload {
  service_mode: '图文问诊' | '语音问诊' | '视频问诊';
  start_at: string;
  end_at: string;
  max_patients: number;
}

export interface FinishVisitPayload {
  diagnosis_text: string;
  advice_note: string;
  chief_complaint: string;
  diagnosis_result: string;
  care_plan: string;
  revisit_advice: string;
  next_visit_text: string;
  report_summary: string;
  receiver_name?: string;
  receiver_phone?: string;
  receiver_address?: string;
  express_note?: string;
  items: Array<{
    drug_name: string;
    dosage_text: string;
    usage_text: string;
    days_count: number;
  }>;
}

export const clinicApi = {
  login(payload: LoginPayload) {
    return http.post<LoginResult>('/auth/login', payload).then((res) => res.data);
  },
  registerPatient(payload: PatientRegPayload) {
    return http.post<UserProfile>('/auth/register/patient', payload).then((res) => res.data);
  },
  registerDoctor(payload: DoctorRegPayload) {
    return http.post<UserProfile>('/auth/register/doctor', payload).then((res) => res.data);
  },
  fetchMe() {
    return http.get<UserProfile>('/auth/me').then((res) => res.data);
  },
  fetchDepartments() {
    return http.get<string[]>('/catalog/departments').then((res) => res.data);
  },
  fetchDoctors(departmentName?: string) {
    return http
      .get<DoctorCard[]>('/catalog/doctors', { params: departmentName ? { department_name: departmentName } : {} })
      .then((res) => res.data);
  },
  fetchPublicSchedules(doctorId?: number) {
    return http
      .get<ScheduleItem[]>('/schedules/public', { params: doctorId ? { doctor_id: doctorId } : {} })
      .then((res) => res.data);
  },
  fetchMySchedules() {
    return http.get<ScheduleItem[]>('/schedules/mine').then((res) => res.data);
  },
  createSchedule(payload: ScheduleCreatePayload) {
    return http.post<ScheduleItem>('/schedules', payload).then((res) => res.data);
  },
  fetchSummary() {
    return http.get<SummaryStat>('/dashboard/summary').then((res) => res.data);
  },
  fetchAdminSummary() {
    return http.get<AdminSummary>('/admin/summary').then((res) => res.data);
  },
  fetchAdminUsers() {
    return http.get<AdminUserItem[]>('/admin/users').then((res) => res.data);
  },
  fetchPendingDoctors() {
    return http.get<UserProfile[]>('/admin/doctors/pending').then((res) => res.data);
  },
  auditDoctor(id: number, verifiedState: '已认证' | '已驳回') {
    return http.patch<UserProfile>(`/admin/doctors/${id}/audit`, { verified_state: verifiedState }).then((res) => res.data);
  },
  switchAccountState(id: number, accountState: '正常' | '停用') {
    return http.patch<UserProfile>(`/admin/users/${id}/account`, { account_state: accountState }).then((res) => res.data);
  },
  fetchAdminBookings() {
    return http.get<AdminBookingItem[]>('/admin/appointments').then((res) => res.data);
  },
  fetchBookings() {
    return http.get<BookingListItem[]>('/appointments/mine').then((res) => res.data);
  },
  fetchBookingDetail(id: number) {
    return http.get<BookingDetail>(`/appointments/${id}`).then((res) => res.data);
  },
  createBooking(payload: BookingCreatePayload) {
    return http.post<BookingDetail>('/appointments', payload).then((res) => res.data);
  },
  deleteBooking(id: number) {
    return http.delete<{ message: string }>(`/appointments/${id}`).then((res) => res.data);
  },
  acceptBooking(id: number) {
    return http.patch<BookingDetail>(`/appointments/${id}/accept`).then((res) => res.data);
  },
  sendText(id: number, bodyText: string) {
    return http
      .post<BookingDetail>(`/appointments/${id}/messages`, { msg_kind: '文本', body_text: bodyText })
      .then((res) => res.data);
  },
  sendImage(id: number, assetPath: string) {
    return http
      .post<BookingDetail>(`/appointments/${id}/messages`, { msg_kind: '图片', asset_path: assetPath })
      .then((res) => res.data);
  },
  sendReport(id: number, assetPath: string) {
    return http
      .post<BookingDetail>(`/appointments/${id}/messages`, { msg_kind: '检查单', asset_path: assetPath })
      .then((res) => res.data);
  },
  finishVisit(id: number, payload: FinishVisitPayload) {
    return http.post<BookingDetail>(`/appointments/${id}/finish`, payload).then((res) => res.data);
  },
  async uploadFile(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await http.post<{ asset_path: string }>('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data.asset_path;
  },
  uploadImage(file: File) {
    return this.uploadFile(file);
  }
};
