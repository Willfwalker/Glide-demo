import os
import json
import logging
from typing import Optional
import firebase_admin
from firebase_admin import credentials, auth

logger = logging.getLogger(__name__)

# Global Firebase app instance
firebase_app: Optional[firebase_admin.App] = None

def initialize_firebase() -> firebase_admin.App:
    """Initialize Firebase Admin SDK with proper environment variable handling"""
    global firebase_app

    if firebase_app is not None:
        return firebase_app

    try:
        # Method 1: Try Firebase service account JSON from environment variable
        firebase_credentials = os.getenv('FIREBASE_SERVICE_ACCOUNT_KEY')

        if firebase_credentials:
            try:
                cred_dict = json.loads(firebase_credentials)
                cred = credentials.Certificate(cred_dict)
                logger.info("Using Firebase credentials from FIREBASE_SERVICE_ACCOUNT_KEY environment variable")
            except json.JSONDecodeError as e:
                logger.error(f"Failed to parse Firebase credentials JSON: {e}")
                raise ValueError("Invalid Firebase credentials JSON format in FIREBASE_SERVICE_ACCOUNT_KEY")

        # Method 2: Try individual Firebase environment variables (like other services in the project)
        elif all([
            os.getenv('FIREBASE_PROJECT_ID'),
            os.getenv('FIREBASE_PRIVATE_KEY'),
            os.getenv('FIREBASE_CLIENT_EMAIL')
        ]):
            # Build service account dict from individual environment variables
            private_key = os.getenv('FIREBASE_PRIVATE_KEY').replace('\\n', '\n')
            cred_dict = {
                "type": "service_account",
                "project_id": os.getenv('FIREBASE_PROJECT_ID'),
                "private_key": private_key,
                "client_email": os.getenv('FIREBASE_CLIENT_EMAIL'),
                "client_id": "",
                "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                "token_uri": "https://oauth2.googleapis.com/token",
                "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs"
            }
            cred = credentials.Certificate(cred_dict)
            logger.info("Using Firebase credentials from individual environment variables")

        # Method 3: Try service account key file
        else:
            key_file_path = os.getenv('FIREBASE_SERVICE_ACCOUNT_KEY_PATH', 'serviceAccountKey.json')

            if os.path.exists(key_file_path):
                cred = credentials.Certificate(key_file_path)
                logger.info(f"Using Firebase credentials from file: {key_file_path}")
            else:
                # Method 4: Try default credentials (for Google Cloud environments)
                try:
                    cred = credentials.ApplicationDefault()
                    logger.info("Using Firebase default application credentials")
                except Exception as e:
                    logger.error(f"Failed to initialize Firebase with default credentials: {e}")
                    raise ValueError(
                        "No Firebase credentials found. Please set one of:\n"
                        "1. FIREBASE_SERVICE_ACCOUNT_KEY (JSON string)\n"
                        "2. FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL\n"
                        "3. FIREBASE_SERVICE_ACCOUNT_KEY_PATH (file path)\n"
                        "4. Use Google Cloud default credentials"
                    )

        # Initialize Firebase app with project ID if available
        project_id = os.getenv('FIREBASE_PROJECT_ID')
        if project_id:
            firebase_app = firebase_admin.initialize_app(cred, {
                'projectId': project_id
            })
        else:
            firebase_app = firebase_admin.initialize_app(cred)

        logger.info("Firebase Admin SDK initialized successfully")
        return firebase_app

    except Exception as e:
        logger.error(f"Failed to initialize Firebase: {e}")
        raise

def get_firebase_auth():
    """Get Firebase Auth instance"""
    if firebase_app is None:
        initialize_firebase()
    return auth

def verify_firebase_token(token: str) -> dict:
    """
    Verify Firebase ID token and return decoded token
    
    Args:
        token: Firebase ID token
        
    Returns:
        dict: Decoded token containing user information
        
    Raises:
        ValueError: If token is invalid
    """
    try:
        firebase_auth = get_firebase_auth()
        decoded_token = firebase_auth.verify_id_token(token)
        return decoded_token
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        raise ValueError(f"Invalid token: {str(e)}")
