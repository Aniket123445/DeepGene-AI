"""FastAPI dependency: hands each request the single, already-loaded ModelService."""

from typing import Annotated

from fastapi import Depends, Request

from app.core.errors import APIError
from app.services.model_service import ModelService


def get_service(request: Request) -> ModelService:
    service = getattr(request.app.state, "service", None)
    if service is None:
        raise APIError(503, "MODEL_NOT_LOADED", "The model is not loaded on this server.")
    return service


# Type alias used in route signatures: `svc: Service` injects the loaded ModelService.
Service = Annotated[ModelService, Depends(get_service)]
