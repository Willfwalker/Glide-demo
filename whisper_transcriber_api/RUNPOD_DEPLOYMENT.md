# RunPod Deployment Guide for Whisper Transcription API

This guide explains how to deploy the Whisper Transcription API on RunPod with GPU acceleration.

## Overview

The Whisper Transcription API is a high-performance speech-to-text service built with:
- **FastAPI** for the REST API
- **faster-whisper** for GPU-accelerated transcription
- **Silero VAD** for voice activity detection
- **Firebase Authentication** for secure access
- **Docker** for containerized deployment

## Prerequisites

1. **RunPod Account**: Sign up at [runpod.io](https://runpod.io)
2. **Docker Hub Account**: For hosting the container image
3. **Firebase Project**: For authentication
4. **GPU Credits**: RunPod credits for GPU instances

## Quick Start

### 1. Build and Deploy

```bash
# Clone the repository
cd whisper_transcriber_api

# Set your Docker Hub username
export DOCKER_USERNAME="your-dockerhub-username"

# Build and push the image
./runpod-deploy.sh --push
```

### 2. Create RunPod Template

1. Go to [RunPod Templates](https://www.runpod.io/console/user/templates)
2. Click "New Template"
3. Use these settings:

**Basic Configuration:**
- **Template Name**: Whisper Transcription API
- **Container Image**: `your-dockerhub-username/whisper-transcriber-api:latest`
- **Container Disk**: 20GB
- **Volume Disk**: 10GB (optional, for model caching)
- **Volume Mount Path**: `/app/models`

**Ports:**
- **HTTP Port**: 8000

**Environment Variables:**
```
NODE_ENV=development
WHISPER_MODEL_SIZE=base
FIREBASE_SERVICE_ACCOUNT_KEY={"type":"service_account",...}
PORT=8000
HOST=0.0.0.0
TORCH_CUDA_ARCH_LIST=6.0;6.1;7.0;7.5;8.0;8.6+PTX
PYTORCH_CUDA_ALLOC_CONF=max_split_size_mb:128
```

### 3. Launch Pod

1. Go to [RunPod Pods](https://www.runpod.io/console/pods)
2. Click "Deploy" on your template
3. Select GPU type (RTX 3080+ recommended)
4. Launch the pod

## Configuration Options

### Whisper Model Sizes

| Model | VRAM Usage | Speed | Accuracy |
|-------|------------|-------|----------|
| tiny  | ~1GB       | Fastest | Basic |
| base  | ~2GB       | Fast    | Good |
| small | ~2GB       | Medium  | Better |
| medium| ~4GB       | Slow    | Very Good |
| large | ~6GB       | Slowest | Best |

### Environment Variables

#### Required
- `FIREBASE_SERVICE_ACCOUNT_KEY`: Complete Firebase service account JSON

#### Optional
- `NODE_ENV`: `development` (local Whisper) or `production` (RunPod API)
- `WHISPER_MODEL_SIZE`: Model size (default: `base`)
- `PORT`: Server port (default: `8000`)
- `HOST`: Server host (default: `0.0.0.0`)

#### GPU Optimization
- `TORCH_CUDA_ARCH_LIST`: CUDA architectures
- `PYTORCH_CUDA_ALLOC_CONF`: Memory allocation settings
- `CUDA_VISIBLE_DEVICES`: GPU device selection
- `OMP_NUM_THREADS`: CPU thread count

## Firebase Setup

1. Create a Firebase project
2. Enable Authentication
3. Create a service account:
   - Go to Project Settings → Service Accounts
   - Generate new private key
   - Copy the entire JSON content

4. Set the environment variable:
```bash
FIREBASE_SERVICE_ACCOUNT_KEY='{"type":"service_account","project_id":"your-project",...}'
```

## API Usage

### Authentication
Include Firebase ID token in requests:
```bash
curl -H "Authorization: Bearer YOUR_FIREBASE_ID_TOKEN" \
     -F "file=@audio.mp3" \
     https://your-pod-id-8000.proxy.runpod.net/transcribe
```

### Endpoints

- `GET /`: API information
- `GET /health`: Health check
- `POST /transcribe`: Upload and transcribe audio
- `GET /docs`: Interactive API documentation

### Supported Formats
WAV, MP3, M4A, FLAC, OGG, AAC, WMA, WEBM, MP4 (max 100MB)

## Monitoring and Troubleshooting

### Health Check
```bash
curl https://your-pod-id-8000.proxy.runpod.net/health
```

### Logs
View logs in RunPod console or via API:
```bash
curl https://your-pod-id-8000.proxy.runpod.net/logs
```

### Common Issues

1. **Out of Memory**: Reduce `WHISPER_MODEL_SIZE` to `tiny` or `base`
2. **Slow Startup**: First run downloads models (~1-2GB)
3. **Authentication Errors**: Verify Firebase configuration
4. **GPU Not Detected**: Ensure CUDA-compatible GPU selected

## Cost Optimization

### GPU Selection
- **RTX 3080**: Good balance of performance and cost
- **RTX 4090**: Best performance for large models
- **A100**: Overkill for most use cases

### Model Selection
- Use `base` model for most applications
- Use `tiny` for cost-sensitive deployments
- Use `large` only when accuracy is critical

### Auto-scaling
Consider RunPod Serverless for variable workloads:
- Pay per request
- Automatic scaling
- Cold start overhead

## Security

1. **Environment Variables**: Never commit Firebase keys to git
2. **Network**: Use HTTPS endpoints only
3. **Authentication**: Always validate Firebase tokens
4. **File Upload**: Validate file types and sizes

## Support

- **RunPod Documentation**: [docs.runpod.io](https://docs.runpod.io)
- **Discord**: RunPod community server
- **GitHub Issues**: For API-specific problems

## Advanced Configuration

### Custom Start Script
Override the default startup command:
```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --workers 1 --log-level info
```

### Volume Mounting
Mount persistent storage for model caching:
- **Volume Path**: `/app/models`
- **Size**: 10GB minimum
- **Purpose**: Cache downloaded Whisper models

### Multi-GPU Setup
For multiple GPUs, modify:
```bash
CUDA_VISIBLE_DEVICES=0,1
```

This deployment guide should get your Whisper Transcription API running on RunPod with optimal performance and cost efficiency.
