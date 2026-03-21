from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.settings import cfg

engine = create_engine(cfg.db_url, pool_pre_ping=True, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
