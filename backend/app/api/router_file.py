from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.api.deps import get_current_user
from app.core.settings import cfg
from app.models.entities import User

router = APIRouter(prefix="/files", tags=["文件"])
ALLOWED_FILE_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_SIZE = 5 * 1024 * 1024


@router.post("/upload")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    _ = current_user.id
    if file.content_type not in ALLOWED_FILE_TYPES:
        raise HTTPException(status_code=400, detail="仅支持 JPG、PNG、WEBP、PDF 文件")

    raw = await file.read()
    if len(raw) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="上传文件不能超过 5MB")

    ext = Path(file.filename or "upload.dat").suffix or ".dat"
    save_dir = Path(cfg.upload_dir)
    save_dir.mkdir(parents=True, exist_ok=True)
    file_name = f"chat_{uuid4().hex}{ext}"
    target = save_dir / file_name
    target.write_bytes(raw)
    return {"asset_path": f"/uploads/{file_name}"}
