# Multi-stage Dockerfile for Whisper Transcription API
# Optimized for RunPod deployment with GPU support

# =============================================================================
# Stage 1: Base image with CUDA support
# =============================================================================
FROM nvidia/cuda:11.8-runtime-ubuntu22.04 AS base

# Set environment variables
ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV PIP_NO_CACHE_DIR=1
ENV PIP_DISABLE_PIP_VERSION_CHECK=1

# Install system dependencies
RUN apt-get update && apt-get install -y \
    python3.10 \
    python3.10-dev \
    python3-pip \
    python3.10-venv \
    git \
    wget \
    curl \
    ffmpeg \
    libsndfile1 \
    libsndfile1-dev \
    build-essential \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

# Create symbolic links for python
RUN ln -sf /usr/bin/python3.10 /usr/bin/python3 && \
    ln -sf /usr/bin/python3.10 /usr/bin/python

# Upgrade pip
RUN python3 -m pip install --upgrade pip setuptools wheel

# =============================================================================
# Stage 2: Python dependencies
# =============================================================================
FROM base AS dependencies

# Set working directory
WORKDIR /app

# Copy requirements first for better caching
COPY requirements.txt .

# Install PyTorch with CUDA support first (most important for RunPod)
RUN pip install torch==2.1.2 torchaudio==2.1.2 --index-url https://download.pytorch.org/whl/cu121

# Install other Python dependencies
RUN pip install -r requirements.txt

# =============================================================================
# Stage 3: Application
# =============================================================================
FROM dependencies AS application

# Copy application code
COPY . .

# Create necessary directories
RUN mkdir -p /app/temp /app/logs

# Set proper permissions
RUN chmod +x /app/main.py

# =============================================================================
# Stage 4: Production image
# =============================================================================
FROM application AS production

# Create non-root user for security (optional, RunPod often runs as root)
RUN groupadd -r appuser && useradd -r -g appuser appuser || true

# Set environment variables for production
ENV NODE_ENV=development
ENV HOST=0.0.0.0
ENV PORT=8000
ENV WORKERS=1

# RunPod specific optimizations
ENV TORCH_CUDA_ARCH_LIST="6.0;6.1;7.0;7.5;8.0;8.6+PTX"
ENV PYTORCH_CUDA_ALLOC_CONF="max_split_size_mb:128"
ENV CUDA_VISIBLE_DEVICES=0
ENV OMP_NUM_THREADS=4

# Whisper model configuration (can be overridden)
ENV WHISPER_MODEL_SIZE=base

# Health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

# Expose port
EXPOSE 8000

# Set working directory
WORKDIR /app

# Default command - can be overridden by RunPod
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]

# =============================================================================
# RunPod Template Labels
# =============================================================================
LABEL maintainer="Glide Study Platform"
LABEL description="Whisper Transcription API with GPU support for RunPod"
LABEL version="1.0.0"
LABEL runpod.template="whisper-transcriber"
LABEL runpod.gpu="required"
LABEL runpod.min_vram="4GB"
LABEL runpod.recommended_vram="8GB"
