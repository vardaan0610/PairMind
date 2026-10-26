from functools import wraps
from datetime import datetime, timezone, timedelta
import jwt
from flask import request, jsonify, g
from werkzeug.security import generate_password_hash, check_password_hash

try:
    from .config import Config
    from .database import db
    from .models import User
except ImportError:
    from config import Config
    from database import db
    from models import User

def hash_password(password: str) -> str:
    return generate_password_hash(password)

def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)

def generate_token(user: User) -> str:
    payload = {
        'sub': str(user.id),
        'email': user.email,
        'name': user.name,
        'iat': datetime.now(timezone.utc),
        'exp': datetime.now(timezone.utc) + timedelta(hours=Config.JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, Config.JWT_SECRET_KEY, algorithm='HS256')

def decode_token(token: str):
    try:
        return jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=['HS256'])
    except Exception:
        return None

def jwt_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return jsonify({'error': 'Missing authorization header'}), 401
        
        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            return jsonify({'error': 'Invalid authorization header format'}), 401
        
        token = parts[1]
        payload = decode_token(token)
        if not payload or 'sub' not in payload:
            return jsonify({'error': 'Invalid or expired token'}), 401
        
        try:
            user_id = int(payload['sub'])
        except (ValueError, TypeError):
            return jsonify({'error': 'Invalid token subject'}), 401

        user = User.query.filter_by(id=user_id).first()
        if not user:
            return jsonify({'error': 'User not found'}), 401
        
        g.current_user = user
        return f(*args, **kwargs)
    return decorated

def get_user_from_token(token: str):
    if not token:
        return None
    if token.startswith('Bearer '):
        token = token[7:]
    payload = decode_token(token)
    if not payload or 'sub' not in payload:
        return None
    try:
        user_id = int(payload['sub'])
        return User.query.filter_by(id=user_id).first()
    except (ValueError, TypeError):
        return None
