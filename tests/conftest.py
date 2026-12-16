import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

project_root = str(Path(__file__).resolve().parents[1])
if project_root not in sys.path:
    sys.path.insert(0, project_root)

import database  # noqa: E402


# Point the app at an in-memory database before importing main.py. This keeps
# tests isolated from the configured PostgreSQL database.
test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
database.engine = test_engine
database.session = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=test_engine,
)

import main  # noqa: E402

database_models = main.database_models
database_models.Base.metadata.create_all(bind=test_engine)


@pytest.fixture(autouse=True)
def db_session():
    db = database.session()
    db.query(database_models.StockMovement).delete()
    db.query(database_models.Product).delete()
    db.commit()
    try:
        yield db
    finally:
        db.query(database_models.StockMovement).delete()
        db.query(database_models.Product).delete()
        db.commit()
        db.close()


@pytest.fixture
def client():
    with TestClient(main.app) as test_client:
        yield test_client
