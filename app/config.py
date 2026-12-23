from dotenv import load_dotenv
from pydantic_settings import BaseSettings

load_dotenv()

class Settings(BaseSettings):
    database_url: str
    classifier_model: str = "google:gemini-3.5-flash-lite"
    agent_model: str = "google:gemini-3.5-flash-lite"
    dashboard_username: str = ""
    dashboard_password: str = ""
    session_secret: str = ""
    cookie_secure: bool = True
    fake_ai: bool = False


settings = Settings()
