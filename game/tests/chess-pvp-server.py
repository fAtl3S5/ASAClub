"""Loopback-only integration fixture. Never imports production application startup."""
import os
import socket
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

if os.getenv("ASA_CHESS_TEST_RUN") != "1" or not os.getenv("ASA_CHESS_TEST_TOKEN"):
    raise SystemExit("Run through chess-pvp-live.mjs with its isolated test environment.")

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["DB_URL"] = os.environ["DATABASE_URL"]
os.environ["BOT_TOKEN"] = os.environ["ASA_CHESS_TEST_TOKEN"]
os.environ["DEV_MODE"] = "false"
os.environ["DEV_USER_ID"] = "0"
os.environ["INITDATA_MAX_AGE_SEC"] = "3600"
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

import uvicorn
from fastapi import Depends, FastAPI
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from auth import get_current_user_id
from models import Base, ChessBotGame, ChessMatch, Rank, User, XpLog
from routers import chess_game, profile, profile_ext


async def no_telegram(*args, **kwargs):
    return False


chess_game._notify = no_telegram
chess_game.BOT_TOKEN = ""


@asynccontextmanager
async def lifespan(app):
    with TemporaryDirectory(prefix="asa-chess-live-") as directory:
        engine = create_async_engine(f"sqlite+aiosqlite:///{Path(directory).as_posix()}/test.db")
        app.state.sessions = async_sessionmaker(engine, expire_on_commit=False)
        async with engine.begin() as connection:
            await connection.run_sync(lambda conn: Base.metadata.create_all(conn, tables=[
                model.__table__ for model in (User, ChessMatch, ChessBotGame, XpLog, Rank)
            ]))
        async with app.state.sessions() as session:
            session.add_all([
                User(tg_id=uid, profile_name=name, username=f"test{uid}", coins=100,
                     social_xp=0, workout_xp=0, role="student", is_profile_filled=True)
                for uid, name in ((1, "Player Alpha"), (2, "Player Beta"), (3, "Observer"))
            ])
            await session.commit()
        try:
            yield
        finally:
            await engine.dispose()


app = FastAPI(lifespan=lifespan)


async def local_session():
    async with app.state.sessions() as session:
        yield session


for module in (chess_game, profile, profile_ext):
    app.include_router(module.router)
    app.dependency_overrides[module._get_session] = local_session


@app.get("/__test/ready")
async def ready():
    return {"isolated": True}


@app.get("/__test/wallet")
async def wallet(uid: int = Depends(get_current_user_id)):
    async with app.state.sessions() as session:
        user = await session.get(User, uid)
        logs = list(await session.scalars(select(XpLog).where(XpLog.student_id == uid)))
        return {"coins": user.coins, "xp": user.social_xp,
                "logs": [{"xp": row.xp_amount, "coins": row.coins_amount} for row in logs]}


@app.post("/__test/shutdown")
async def shutdown():
    server.should_exit = True
    return {"ok": True}


if __name__ == "__main__":
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", 0))
    sock.listen(128)
    print(f"CHESS_TEST_URL=http://127.0.0.1:{sock.getsockname()[1]}", flush=True)
    server = uvicorn.Server(uvicorn.Config(app, log_level="warning", access_log=False))
    server.run(sockets=[sock])
