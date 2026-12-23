import hashlib
import hmac
import secrets
import time
from typing import Annotated

from fastapi import Cookie, HTTPException, Response

from app.config import settings
from app.rate_limit import RateLimiter

COOKIE_NAME = "admin_session"
COOKIE_PATH = "/api/admin"
SESSION_SECONDS = 60 * 60 * 8

_login_attempts = RateLimiter(limit=5, seconds=15 * 60)


def is_configured() -> bool:
    return all(
        (settings.dashboard_username, settings.dashboard_password, settings.session_secret)
    )


def _sign(expires: str) -> str:
    message = "\0".join((expires, settings.dashboard_username, settings.dashboard_password))
    return hmac.new(settings.session_secret.encode(), message.encode(), hashlib.sha256).hexdigest()


def _is_valid(token: str) -> bool:
    expires, _, signature = token.partition(".")
    if not secrets.compare_digest(signature.encode(), _sign(expires).encode()):
        return False
    return int(expires) > time.time()


def log_in(username: str, password: str, response: Response) -> None:
    if not is_configured():
        raise HTTPException(503, "Dashboard login is not set up")
    if not _login_attempts.allow("login"):
        raise HTTPException(429, "Too many login attempts. Try again in 15 minutes.")

    username_ok = secrets.compare_digest(username.encode(), settings.dashboard_username.encode())
    password_ok = secrets.compare_digest(password.encode(), settings.dashboard_password.encode())
    if not (username_ok and password_ok):
        raise HTTPException(401, "Incorrect username or password")

    _login_attempts.reset("login")
    expires = str(int(time.time()) + SESSION_SECONDS)
    response.set_cookie(
        COOKIE_NAME, f"{expires}.{_sign(expires)}", max_age=SESSION_SECONDS, path=COOKIE_PATH,
        httponly=True, secure=settings.cookie_secure, samesite="strict",
    )


def log_out(response: Response) -> None:
    response.delete_cookie(
        COOKIE_NAME, path=COOKIE_PATH,
        httponly=True, secure=settings.cookie_secure, samesite="strict",
    )


def require_admin(admin_session: Annotated[str | None, Cookie()] = None) -> None:
    if not is_configured() or not admin_session or not _is_valid(admin_session):
        raise HTTPException(401, "Please log in")
