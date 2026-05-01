from werkzeug.security import generate_password_hash, check_password_hash
import jwt
from datetime import datetime, timedelta, timezone
from flask import current_app

class AuthError(Exception):
    """Custom exception for authentication errors."""
    def __init__(self, error, status_code):
        self.error = error
        self.status_code = status_code

def hash_password(password):
    """Generates a secure hash for a password."""
    return generate_password_hash(password, method='pbkdf2:sha256')

def check_password(hashed_password, password):
    """Checks if a password matches its hash."""
    return check_password_hash(hashed_password, password)

def generate_token(id, role='beneficiary'):
    """Generates a JSON Web Token (JWT)."""
    secret_key = current_app.config.get('SECRET_KEY')
    if not secret_key:
        raise ValueError("Secret key is missing")

    payload = {
        'exp': datetime.now(timezone.utc) + timedelta(days=1),
        'iat': datetime.now(timezone.utc),
        'sub': str(id),
        'role': role
    }

    return jwt.encode(payload, secret_key, algorithm='HS256')

def decode_token(token):
    """Decodes a JWT and returns the payload."""
    secret_key = current_app.config.get('SECRET_KEY')
    try:
        return jwt.decode(token, secret_key, algorithms=['HS256'])
    except jwt.ExpiredSignatureError:
        raise AuthError({'code': 'token_expired', 'description': 'Token has expired.'}, 401)
    except jwt.InvalidTokenError:
        raise AuthError({'code': 'invalid_token', 'description': 'Invalid token.'}, 401)
