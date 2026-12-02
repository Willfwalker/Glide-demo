import logging
import os
from typing import Optional
from fastapi import HTTPException, Request, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from config.firebase import verify_firebase_token

logger = logging.getLogger(__name__)

# HTTP Bearer token scheme
security = HTTPBearer()

class AuthenticatedUser:
    """Represents an authenticated user"""
    def __init__(self, uid: str, email: Optional[str] = None, email_verified: bool = False):
        self.uid = uid
        self.email = email
        self.email_verified = email_verified

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> AuthenticatedUser:
    """
    FastAPI dependency to get the current authenticated user
    
    Args:
        credentials: HTTP Bearer token credentials
        
    Returns:
        AuthenticatedUser: Authenticated user information
        
    Raises:
        HTTPException: If authentication fails
    """
    if not credentials:
        raise HTTPException(
            status_code=401,
            detail="Authorization header required"
        )
    
    token = credentials.credentials
    
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Bearer token required"
        )
    
    try:
        # Check for internal service token (for AI tools service communication)
        internal_token = os.environ.get('INTERNAL_SERVICE_TOKEN')
        if internal_token and token == internal_token:
            logger.info("Internal service token detected - allowing AI tools service access")
            return AuthenticatedUser(uid='ai-tools-service', email='ai-tools@internal.service', email_verified=True)

        # Verify the Firebase token
        decoded_token = verify_firebase_token(token)

        # Extract user information
        user = AuthenticatedUser(
            uid=decoded_token.get('uid'),
            email=decoded_token.get('email'),
            email_verified=decoded_token.get('email_verified', False)
        )

        logger.info(f"User authenticated: {user.uid}")
        return user

    except ValueError as e:
        logger.warning(f"Authentication failed: {e}")
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )
    except Exception as e:
        logger.error(f"Authentication error: {e}")
        raise HTTPException(
            status_code=500,
            detail="Authentication service error"
        )

def require_auth(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
    """
    FastAPI dependency that requires authentication
    
    Args:
        user: Authenticated user from get_current_user dependency
        
    Returns:
        AuthenticatedUser: The authenticated user
    """
    return user

def optional_auth(credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))) -> Optional[AuthenticatedUser]:
    """
    FastAPI dependency for optional authentication
    
    Args:
        credentials: Optional HTTP Bearer token credentials
        
    Returns:
        Optional[AuthenticatedUser]: Authenticated user if token provided and valid, None otherwise
    """
    if not credentials:
        return None
    
    try:
        token = credentials.credentials
        if not token:
            return None

        decoded_token = verify_firebase_token(token)

        user = AuthenticatedUser(
            uid=decoded_token.get('uid'),
            email=decoded_token.get('email'),
            email_verified=decoded_token.get('email_verified', False)
        )

        logger.info(f"User optionally authenticated: {user.uid}")
        return user

    except Exception as e:
        logger.warning(f"Optional authentication failed: {e}")

        # In development mode, fall back to mock authentication if Firebase fails
        if NODE_ENV == "development" and credentials and credentials.credentials:
            logger.warning("Falling back to mock authentication in development mode")
            mock_user = create_mock_user(credentials.credentials)
            logger.info(f"Mock user optionally authenticated: {mock_user.uid}")
            return mock_user

        return None
