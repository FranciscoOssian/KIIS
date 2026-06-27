import logging

from fastapi import FastAPI, HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.config import settings
from app.services.embedder import generate_embedding

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="KIIS Embedding Service", version="0.1.0")
security = HTTPBearer()


class EmbedRequest(BaseModel):
    text: str


class EmbedResponse(BaseModel):
    embedding: list[float]
    model: str
    dimensions: int


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/embed", response_model=EmbedResponse)
async def embed(
    req: EmbedRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
):
    if credentials.credentials != settings.api_token:
        raise HTTPException(status_code=401, detail="Invalid token")

    if not req.text.strip():
        raise HTTPException(status_code=422, detail="Text cannot be empty")

    embedding = await generate_embedding(req.text)
    return EmbedResponse(
        embedding=embedding,
        model=settings.embedding_model,
        dimensions=settings.embedding_dimensions,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=True,
    )
