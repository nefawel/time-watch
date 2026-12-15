from pathlib import Path
from typing import Protocol

from fastapi import HTTPException

from .config import settings


ASSETS_DIR = Path(settings.local_asset_dir).resolve() if settings.local_asset_dir else Path(__file__).resolve().parents[2] / "frontend" / "public" / "assets"


class AssetStorage(Protocol):
    def put(self, filename: str, content: bytes, content_type: str) -> str: ...

    def delete(self, filename: str) -> None: ...

    def list(self) -> list[dict]: ...


class LocalAssetStorage:
    def put(self, filename: str, content: bytes, content_type: str) -> str:
        ASSETS_DIR.mkdir(parents=True, exist_ok=True)
        (ASSETS_DIR / filename).write_bytes(content)
        return f"/assets/{filename}"

    def delete(self, filename: str) -> None:
        target = ASSETS_DIR / filename
        if target.exists() and target.is_file():
            target.unlink()

    def list(self) -> list[dict]:
        if not ASSETS_DIR.exists():
            return []
        return [
            {
                "name": item.name,
                "url": f"/assets/{item.name}",
                "size": item.stat().st_size,
                "kind": "video" if item.suffix.lower() in {".mp4", ".webm", ".mov"} else "image",
            }
            for item in sorted(ASSETS_DIR.iterdir())
            if item.is_file()
        ]


class S3AssetStorage:
    def __init__(self) -> None:
        if not all((settings.s3_bucket, settings.s3_public_base_url, settings.s3_access_key_id, settings.s3_secret_access_key)):
            raise HTTPException(status_code=503, detail="S3-хранилище не настроено")
        try:
            import boto3
        except ImportError as error:
            raise HTTPException(status_code=503, detail="Установите boto3 для S3-хранилища") from error
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.s3_endpoint_url or None,
            region_name=settings.s3_region or None,
            aws_access_key_id=settings.s3_access_key_id,
            aws_secret_access_key=settings.s3_secret_access_key,
        )
        self.public_base_url = settings.s3_public_base_url.rstrip("/")

    def put(self, filename: str, content: bytes, content_type: str) -> str:
        self.client.put_object(Bucket=settings.s3_bucket, Key=filename, Body=content, ContentType=content_type)
        return f"{self.public_base_url}/{filename}"

    def delete(self, filename: str) -> None:
        self.client.delete_object(Bucket=settings.s3_bucket, Key=filename)

    def list(self) -> list[dict]:
        paginator = self.client.get_paginator("list_objects_v2")
        result = []
        for page in paginator.paginate(Bucket=settings.s3_bucket):
            for item in page.get("Contents", []):
                name = Path(item["Key"]).name
                suffix = Path(name).suffix.lower()
                if suffix not in {".jpg", ".png", ".webp", ".mp4", ".webm", ".mov"}:
                    continue
                result.append({
                    "name": name,
                    "url": f"{self.public_base_url}/{item['Key']}",
                    "size": item["Size"],
                    "kind": "video" if suffix in {".mp4", ".webm", ".mov"} else "image",
                })
        return result


def get_asset_storage() -> AssetStorage:
    if settings.storage_backend == "s3":
        return S3AssetStorage()
    return LocalAssetStorage()
