import asyncio
import os
import tempfile
import logging
from pathlib import Path
from typing import Optional, Dict, Any, List
from uuid import uuid4
from datetime import datetime
import traceback
from contextlib import asynccontextmanager
import aiohttp

# Load environment variables from .env file
from dotenv import load_dotenv
load_dotenv()

import torch
import psutil
from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks, Depends
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import aiofiles
from pydub import AudioSegment
from faster_whisper import WhisperModel
import silero_vad

# Import authentication components
from config.firebase import initialize_firebase
from middleware.auth import require_auth, AuthenticatedUser

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Response models
class TranscriptionResponse(BaseModel):
    transcript: str
    language: Optional[str] = None
    duration: Optional[float] = None
    processing_time: Optional[float] = None
    job_id: str

class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    gpu_available: bool
    memory_usage: Dict[str, Any]
    uptime: float

class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None
    job_id: Optional[str] = None

# Global variables for model and VAD
whisper_model: Optional[WhisperModel] = None
vad_model = None
app_start_time = datetime.now()

# Configuration
SUPPORTED_FORMATS = {'.wav', '.mp3', '.m4a', '.flac', '.ogg', '.aac', '.wma', '.webm', '.mp4'}
MAX_FILE_SIZE = 100 * 1024 * 1024  # 100MB
WHISPER_MODEL_SIZE = os.getenv("WHISPER_MODEL_SIZE", "tiny")  # Use tiny model for fastest processing
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
COMPUTE_TYPE = "float16" if DEVICE == "cuda" else "int8"

# Environment configuration
NODE_ENV = os.getenv("NODE_ENV", "development")
RUNPOD_API_KEY = os.getenv("RUNPOD_API_KEY")
RUNPOD_API_URL = os.getenv("RUNPOD_API_URL", "https://api.runpod.ai/v2/whisper-transcriber/transcribe")

logger.info(f"Environment: {NODE_ENV}")
logger.info(f"Using {'RunPod API' if NODE_ENV == 'production' else 'local Whisper model'} for transcription")

def initialize_models():
    """Initialize Whisper and VAD models on startup (only for development/local mode)"""
    global whisper_model, vad_model

    # Only initialize local models in development mode
    if NODE_ENV == "development":
        try:
            logger.info(f"Loading Whisper model '{WHISPER_MODEL_SIZE}' on {DEVICE}")
            whisper_model = WhisperModel(
                WHISPER_MODEL_SIZE,
                device=DEVICE,
                compute_type=COMPUTE_TYPE,
                cpu_threads=4 if DEVICE == "cpu" else 0
            )
            logger.info("Whisper model loaded successfully")

            # Load VAD model - required for optimal performance
            logger.info("Loading Silero VAD model")
            try:
                import torch
                logger.info("Torch imported successfully")
                vad_model, utils = silero_vad.load_silero_vad()
                logger.info("VAD model loaded successfully - VAD will be used for all transcriptions")
            except (ImportError, NotImplementedError) as e:
                logger.warning(f"Silero VAD model not available: {type(e).__name__}: {e}")
                logger.info("This is common on macOS with certain PyTorch versions")
                logger.info("Whisper's built-in VAD will still be used for optimal performance")
                vad_model = None
            except Exception as e:
                logger.warning(f"Failed to load Silero VAD model: {e}")
                logger.info("Whisper's built-in VAD will still be used for optimal performance")
                vad_model = None

        except Exception as e:
            logger.error(f"Failed to initialize models: {e}")
            raise
    else:
        # Production mode - using RunPod API, no local models needed
        logger.info("Production mode: Using RunPod API for transcription, skipping local model initialization")
        if not RUNPOD_API_KEY:
            logger.error("RUNPOD_API_KEY is required in production mode")
            raise ValueError("RUNPOD_API_KEY environment variable is required when NODE_ENV=production")
        whisper_model = None  # Will be handled by RunPod API
        vad_model = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize models and Firebase when the app starts"""
    try:
        # Initialize Firebase first
        logger.info("Initializing Firebase Admin SDK...")
        initialize_firebase()
        logger.info("Firebase initialized successfully")

        # Then initialize ML models
        initialize_models()
        yield
    except Exception as e:
        logger.error(f"Startup failed: {e}")
        raise

# Initialize FastAPI app
app = FastAPI(
    title="Whisper Transcription API",
    description="High-performance speech-to-text transcription service using faster-whisper",
    version="1.0.0",
    lifespan=lifespan
)

# Add CORS middleware to handle cross-origin requests from frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", 
        "http://127.0.0.1:3000",
        "https://glide.study",
        "https://www.glide.study",
        "https://glide-one.vercel.app"
    ],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

def get_system_info() -> Dict[str, Any]:
    """Get system resource information"""
    memory = psutil.virtual_memory()
    cpu_percent = psutil.cpu_percent(interval=1)

    info = {
        "cpu_percent": cpu_percent,
        "memory_total_gb": round(memory.total / (1024**3), 2),
        "memory_used_gb": round(memory.used / (1024**3), 2),
        "memory_percent": memory.percent
    }

    if torch.cuda.is_available():
        gpu_memory = torch.cuda.get_device_properties(0).total_memory
        gpu_allocated = torch.cuda.memory_allocated(0)
        info.update({
            "gpu_total_gb": round(gpu_memory / (1024**3), 2),
            "gpu_allocated_gb": round(gpu_allocated / (1024**3), 2),
            "gpu_percent": round((gpu_allocated / gpu_memory) * 100, 2)
        })

    return info

def validate_audio_file(file: UploadFile) -> None:
    """Validate uploaded audio file"""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    file_extension = Path(file.filename).suffix.lower()
    if file_extension not in SUPPORTED_FORMATS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format. Supported formats: {', '.join(SUPPORTED_FORMATS)}"
        )

    if file.size and file.size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE // (1024*1024)}MB"
        )

async def save_upload_file(upload_file: UploadFile) -> str:
    """Save uploaded file to temporary location"""
    file_extension = Path(upload_file.filename).suffix.lower()
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=file_extension)
    temp_path = temp_file.name
    temp_file.close()

    try:
        async with aiofiles.open(temp_path, 'wb') as f:
            content = await upload_file.read()
            await f.write(content)
        return temp_path
    except Exception as e:
        if os.path.exists(temp_path):
            os.unlink(temp_path)
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

def convert_to_wav(input_path: str) -> str:
    """Convert audio file to WAV format for processing"""
    try:
        audio = AudioSegment.from_file(input_path)
        # Convert to mono, 16kHz for optimal Whisper performance
        audio = audio.set_channels(1).set_frame_rate(16000)

        wav_path = input_path.rsplit('.', 1)[0] + '_converted.wav'
        audio.export(wav_path, format="wav")
        return wav_path
    except Exception as e:
        # Provide more specific error messages for common issues
        error_msg = str(e)
        if "CouldntDecodeError" in error_msg or "Decoding failed" in error_msg:
            if "webm" in input_path.lower():
                raise HTTPException(
                    status_code=400,
                    detail="The uploaded WebM file appears to be corrupted or incomplete. This often happens with browser recordings that are stopped too quickly. Please try recording again and wait a moment after stopping before uploading."
                )
            else:
                raise HTTPException(
                    status_code=400,
                    detail=f"The uploaded audio file is corrupted or in an unsupported format. Please try uploading a different file."
                )
        else:
            raise HTTPException(status_code=500, detail=f"Failed to convert audio: {error_msg}")

def apply_vad(audio_path: str) -> List[Dict[str, float]]:
    """Apply Voice Activity Detection to find speech segments"""
    # If VAD model is not available, return entire audio as one segment
    if vad_model is None:
        logger.info("VAD model not available, processing entire audio file")
        try:
            audio = AudioSegment.from_file(audio_path)
            return [{'start': 0.0, 'end': len(audio) / 1000.0}]
        except Exception as e:
            logger.warning(f"Failed to get audio duration: {e}")
            return [{'start': 0.0, 'end': 60.0}]  # Fallback

    try:
        import torch
        import torchaudio

        # Load audio
        wav, sr = torchaudio.load(audio_path)

        # Resample to 16kHz if needed
        if sr != 16000:
            resampler = torchaudio.transforms.Resample(sr, 16000)
            wav = resampler(wav)

        # Apply VAD
        speech_timestamps = silero_vad.get_speech_timestamps(wav, vad_model, sampling_rate=16000)

        # Convert to seconds
        segments = []
        for timestamp in speech_timestamps:
            segments.append({
                'start': timestamp['start'] / 16000.0,
                'end': timestamp['end'] / 16000.0
            })

        return segments
    except Exception as e:
        logger.warning(f"VAD failed, processing entire audio: {e}")
        # If VAD fails, return the entire audio as one segment
        try:
            audio = AudioSegment.from_file(audio_path)
            return [{'start': 0.0, 'end': len(audio) / 1000.0}]
        except:
            return [{'start': 0.0, 'end': 60.0}]  # Fallback

async def transcribe_with_runpod_api(audio_path: str, job_id: str) -> Dict[str, Any]:
    """Transcribe audio using RunPod API"""
    start_time = datetime.now()

    try:
        logger.info(f"Job {job_id}: Using RunPod API for transcription")

        # Get audio duration for metadata
        try:
            audio = AudioSegment.from_file(audio_path)
            duration = len(audio) / 1000.0
        except Exception as e:
            logger.warning(f"Job {job_id}: Could not get audio duration: {e}")
            duration = None

        # Prepare form data for RunPod API with VAD enabled
        async with aiohttp.ClientSession() as session:
            with open(audio_path, 'rb') as audio_file:
                form_data = aiohttp.FormData()
                form_data.add_field('file', audio_file, filename=os.path.basename(audio_path))
                # Enable VAD for better transcription quality
                form_data.add_field('vad_enabled', 'true')
                form_data.add_field('language', 'en')
                form_data.add_field('task', 'translate')

                headers = {
                    'Authorization': f'Bearer {RUNPOD_API_KEY}'
                }

                logger.info(f"Job {job_id}: Sending request to RunPod API: {RUNPOD_API_URL}")

                async with session.post(
                    RUNPOD_API_URL,
                    data=form_data,
                    headers=headers,
                    timeout=aiohttp.ClientTimeout(total=300)  # 5 minute timeout
                ) as response:

                    if response.status != 200:
                        error_text = await response.text()
                        logger.error(f"Job {job_id}: RunPod API error {response.status}: {error_text}")
                        raise HTTPException(
                            status_code=response.status,
                            detail=f"RunPod API error: {error_text}"
                        )

                    result_data = await response.json()
                    logger.info(f"Job {job_id}: RunPod API response received")

        # Process RunPod API response
        if 'text' not in result_data and 'transcript' not in result_data:
            logger.error(f"Job {job_id}: Invalid RunPod API response: {result_data}")
            raise HTTPException(status_code=500, detail="Invalid response from RunPod API")

        # Extract transcript text (handle different response formats)
        transcript = result_data.get('text') or result_data.get('transcript', '')
        language = result_data.get('language')

        processing_time = (datetime.now() - start_time).total_seconds()

        result = {
            "transcript": transcript.strip(),
            "language": language,
            "duration": duration,
            "processing_time": processing_time,
            "segments": [],  # RunPod API might not provide segments
            "job_id": job_id
        }

        logger.info(f"Job {job_id}: RunPod transcription completed in {processing_time:.2f}s")
        return result

    except aiohttp.ClientError as e:
        logger.error(f"Job {job_id}: RunPod API connection error: {e}")
        raise HTTPException(status_code=503, detail=f"RunPod API connection failed: {str(e)}")
    except Exception as e:
        logger.error(f"Job {job_id}: RunPod transcription failed: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"RunPod transcription failed: {str(e)}")

async def transcribe_audio_file(audio_path: str, job_id: str) -> Dict[str, Any]:
    """Transcribe audio file using environment-based routing"""

    # Route to appropriate transcription method based on environment
    if NODE_ENV == "production":
        return await transcribe_with_runpod_api(audio_path, job_id)
    else:
        return await transcribe_with_local_whisper(audio_path, job_id)

async def transcribe_with_local_whisper(audio_path: str, job_id: str) -> Dict[str, Any]:
    """Transcribe audio file using local faster-whisper with VAD"""
    start_time = datetime.now()

    try:
        # Convert to WAV if needed
        wav_path = audio_path
        if not audio_path.lower().endswith('.wav'):
            wav_path = convert_to_wav(audio_path)

        # Apply VAD to find speech segments
        logger.info(f"Job {job_id}: Applying VAD")
        speech_segments = apply_vad(wav_path)
        logger.info(f"Job {job_id}: Found {len(speech_segments)} speech segments")

        # Get audio duration
        audio = AudioSegment.from_file(wav_path)
        duration = len(audio) / 1000.0
        logger.info(f"Job {job_id}: Audio duration: {duration:.2f} seconds")

        # Transcribe using faster-whisper
        logger.info(f"Job {job_id}: Starting local transcription")

        # Always use VAD for better transcription quality and speed
        logger.info(f"Job {job_id}: Using VAD: True (always enabled)")

        segments, info = whisper_model.transcribe(
            wav_path,
            beam_size=1,  # Reduced for faster processing
            language="en",  # Force English output
            task="translate",  # Always translate to English
            condition_on_previous_text=False,
            vad_filter=True,  # Always enable VAD
            vad_parameters=dict(min_silence_duration_ms=1000)
        )

        # Collect all segments
        transcript_segments = []
        full_text = ""
        segment_count = 0

        for segment in segments:
            segment_count += 1
            transcript_segments.append({
                "start": segment.start,
                "end": segment.end,
                "text": segment.text.strip()
            })
            full_text += segment.text.strip() + " "

        processing_time = (datetime.now() - start_time).total_seconds()

        logger.info(f"Job {job_id}: Processed {segment_count} segments, total text length: {len(full_text)} characters")
        logger.info(f"Job {job_id}: Processing speed: {duration/processing_time:.1f}x realtime")
        logger.info(f"Job {job_id}: First 100 chars: {full_text[:100]}...")
        if len(transcript_segments) > 0:
            logger.info(f"Job {job_id}: Last segment end time: {transcript_segments[-1]['end']:.2f}s")

        result = {
            "transcript": full_text.strip(),
            "language": info.language,
            "duration": duration,
            "processing_time": processing_time,
            "segments": transcript_segments,
            "job_id": job_id
        }

        logger.info(f"Job {job_id}: Local transcription completed in {processing_time:.2f}s")
        return result

    except Exception as e:
        logger.error(f"Job {job_id}: Local transcription failed: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Local transcription failed: {str(e)}")

    finally:
        # Cleanup temporary files
        for path in [audio_path, wav_path]:
            if path and os.path.exists(path) and path != audio_path:
                try:
                    os.unlink(path)
                except:
                    pass

# API Endpoints

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint for monitoring"""
    uptime = (datetime.now() - app_start_time).total_seconds()

    # In production mode, check RunPod API availability instead of local model
    if NODE_ENV == "production":
        model_loaded = bool(RUNPOD_API_KEY)  # API key is required for production
    else:
        model_loaded = whisper_model is not None  # Local model for development

    return HealthResponse(
        status="healthy",
        model_loaded=model_loaded,
        gpu_available=torch.cuda.is_available(),
        memory_usage=get_system_info(),
        uptime=uptime
    )

@app.get("/")
async def root():
    """Root endpoint with API information"""
    config_info = {
        "service": "Whisper Transcription API",
        "version": "1.0.0",
        "status": "running",
        "environment": NODE_ENV,
        "transcription_mode": "RunPod API" if NODE_ENV == "production" else "Local Whisper",
        "supported_formats": list(SUPPORTED_FORMATS),
        "max_file_size_mb": MAX_FILE_SIZE // (1024 * 1024),
        "authentication": {
            "required": True,
            "type": "Firebase Bearer Token",
            "header": "Authorization: Bearer <firebase_id_token>"
        },
        "endpoints": {
            "transcribe": "/transcribe (requires auth)",
            "health": "/health (public)",
            "docs": "/docs (public)"
        }
    }

    # Add environment-specific information
    if NODE_ENV == "development":
        config_info.update({
            "model": WHISPER_MODEL_SIZE,
            "device": DEVICE,
            "local_model_loaded": whisper_model is not None
        })
    else:
        config_info.update({
            "runpod_api_configured": bool(RUNPOD_API_KEY),
            "runpod_api_url": RUNPOD_API_URL
        })

    return config_info

@app.options("/transcribe")
async def transcribe_options():
    """Handle CORS preflight requests for transcribe endpoint"""
    return {"message": "OK"}

@app.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe_audio(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(..., description="Audio file to transcribe"),
    current_user: AuthenticatedUser = Depends(require_auth)
):
    """
    Transcribe an audio file to text using Whisper with VAD preprocessing.

    Requires Firebase authentication via Bearer token.

    Supports formats: WAV, MP3, M4A, FLAC, OGG, AAC, WMA, WEBM, MP4
    Maximum file size: 100MB
    """
    job_id = str(uuid4())
    logger.info(f"Job {job_id}: Starting transcription for file: {file.filename} (User: {current_user.uid})")

    # Validate the uploaded file
    validate_audio_file(file)

    # Environment-specific validation
    if NODE_ENV == "production":
        # Check if RunPod API is configured
        if not RUNPOD_API_KEY:
            raise HTTPException(
                status_code=503,
                detail="RunPod API not configured. Please set RUNPOD_API_KEY environment variable."
            )
    else:
        # Check if local Whisper model is loaded (VAD is optional)
        if whisper_model is None:
            raise HTTPException(
                status_code=503,
                detail="Local Whisper model not loaded. Please wait for initialization to complete."
            )

    temp_path = None
    try:
        # Save uploaded file
        temp_path = await save_upload_file(file)
        logger.info(f"Job {job_id}: File saved to {temp_path}")

        # Transcribe the audio
        result = await transcribe_audio_file(temp_path, job_id)

        # Schedule cleanup in background
        background_tasks.add_task(cleanup_temp_file, temp_path)

        return TranscriptionResponse(**result)

    except HTTPException:
        # Re-raise HTTP exceptions
        if temp_path and os.path.exists(temp_path):
            background_tasks.add_task(cleanup_temp_file, temp_path)
        raise
    except Exception as e:
        logger.error(f"Job {job_id}: Unexpected error: {e}")
        logger.error(traceback.format_exc())
        if temp_path and os.path.exists(temp_path):
            background_tasks.add_task(cleanup_temp_file, temp_path)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

def cleanup_temp_file(file_path: str):
    """Background task to cleanup temporary files"""
    try:
        if os.path.exists(file_path):
            os.unlink(file_path)
            logger.debug(f"Cleaned up temporary file: {file_path}")
    except Exception as e:
        logger.warning(f"Failed to cleanup temporary file {file_path}: {e}")

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """Custom HTTP exception handler"""
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            error=exc.detail,
            detail=getattr(exc, 'detail', None)
        ).dict()
    )

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    """General exception handler for unexpected errors"""
    logger.error(f"Unhandled exception: {exc}")
    logger.error(traceback.format_exc())
    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            error="Internal server error",
            detail=str(exc)
        ).dict()
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=False,
        workers=1,  # Single worker for GPU usage
        log_level="info"
    )