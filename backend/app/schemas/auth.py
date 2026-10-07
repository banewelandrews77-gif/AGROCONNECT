from pydantic import BaseModel, EmailStr
from typing import Optional
from app.schemas.user import UserOut

class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    phone_number: Optional[str] = None
    role: str = "buyer"  # farmer, buyer, delivery_agent, admin
    location: Optional[str] = None
    farm_name: Optional[str] = None
    farm_description: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class TokenData(BaseModel):
    email: Optional[str] = None
    user_id: Optional[int] = None
    role: Optional[str] = None
