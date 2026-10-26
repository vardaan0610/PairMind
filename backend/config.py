import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent

# Load .env from backend or root directory if present
load_dotenv(BASE_DIR / ".env")
load_dotenv(ROOT_DIR / ".env")

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "pairmind-insecure-super-secret-key-2026")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "pairmind-jwt-crypto-token-key-2026")
    JWT_EXPIRATION_HOURS = int(os.getenv("JWT_EXPIRATION_HOURS", "72"))
    
    # SQLite Database URI
    DB_PATH = BASE_DIR / "pairmind.db"
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", f"sqlite:///{DB_PATH}")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Project files directory on disk
    PROJECT_FILES_DIR = ROOT_DIR / "project_files"
    PROJECT_FILES_DIR.mkdir(parents=True, exist_ok=True)
    
    # Subprocess execution timeout in seconds
    EXECUTION_TIMEOUT = int(os.getenv("EXECUTION_TIMEOUT", "7"))
    
    # AI Backend configuration (hidden from frontend UI)
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    AI_API_URL = os.getenv("AI_API_URL", "")
    AI_API_KEY = os.getenv("AI_API_KEY", "")
    AI_MODEL = os.getenv("AI_MODEL", "llama3")
    
    # GitHub OAuth / Token settings
    GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID", "")
    GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET", "")
