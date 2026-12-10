from fastapi import APIRouter, Request

from app.schemas.models import HealthResponse

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse, summary="Liveness and model status")
def health(request: Request) -> HealthResponse:
    loaded = getattr(request.app.state, "service", None) is not None
    return HealthResponse(status="ok" if loaded else "degraded", model_loaded=loaded,
                          api_version=request.app.version)
