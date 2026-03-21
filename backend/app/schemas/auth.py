from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    username: str = Field(min_length=4, max_length=40)
    password: str = Field(min_length=6, max_length=32)


class PatientRegIn(BaseModel):
    username: str = Field(min_length=4, max_length=40)
    password: str = Field(min_length=6, max_length=32)
    full_name: str = Field(min_length=2, max_length=20)
    gender: Literal["男", "女"]
    phone: str = Field(min_length=11, max_length=20)


class DoctorRegIn(BaseModel):
    username: str = Field(min_length=4, max_length=40)
    password: str = Field(min_length=6, max_length=32)
    full_name: str = Field(min_length=2, max_length=20)
    gender: Literal["男", "女"]
    phone: str = Field(min_length=11, max_length=20)
    department_name: str = Field(min_length=2, max_length=30)
    doctor_title: str = Field(min_length=2, max_length=30)
    intro_text: str = Field(min_length=10, max_length=300)


class UserBrief(BaseModel):
    id: int
    role: str
    username: str
    full_name: str
    gender: str | None
    phone: str
    department_name: str | None
    doctor_title: str | None
    intro_text: str | None
    verified_state: str
    account_state: str
    created_at: datetime

    model_config = {"from_attributes": True}


class LoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    profile: UserBrief
