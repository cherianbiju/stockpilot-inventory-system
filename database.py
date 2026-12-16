import os

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Set DATABASE_URL for local and hosted PostgreSQL.
# The local default contains no credentials; set DATABASE_URL if your local server requires authentication.
db_url = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg2://localhost:5432/Telusko",
)
engine = create_engine(db_url, pool_pre_ping=True)
session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
