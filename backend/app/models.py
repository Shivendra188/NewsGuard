
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime
)
from sqlalchemy.sql import func

from app.database import Base


class FactCheckHistory(Base):
    __tablename__ = "fact_check_history"

    id = Column(Integer, primary_key=True, index=True)

    article_title = Column(String(500), nullable=True)
    article_url = Column(String(2000), nullable=False)

    prediction = Column(String(100), nullable=True)

    total_claims = Column(Integer, default=0)
    total_evidence = Column(Integer, default=0)

    supported_count = Column(Integer, default=0)
    contradicted_count = Column(Integer, default=0)
    uncertain_count = Column(Integer, default=0)

    full_result = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
