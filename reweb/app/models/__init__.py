# Models package — import all models so Alembic can discover them.
from app.models.base import Base  # noqa: F401
from app.models.web_document import WebDocument  # noqa: F401
from app.models.web_document_embedding import WebDocumentEmbedding  # noqa: F401
