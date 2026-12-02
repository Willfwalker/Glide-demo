# RunPod Serverless Deployment - Quick Guide

Deploy the Whisper Transcription API to RunPod Serverless in 5 minutes.

## Prerequisites

- RunPod account with credits
- Docker Hub account
- Firebase service account JSON

## Step 1: Build & Push Docker Image

```bash
cd whisper_transcriber_api

# Set your Docker Hub username
export DOCKER_USERNAME="your-dockerhub-username"

# Build and push
./runpod-deploy.sh --push
```

## Step 2: Create Serverless Endpoint

1. Go to [RunPod Serverless](https://www.runpod.io/console/serverless)
2. Click **"New Endpoint"**
3. Fill in:

**Basic Settings:**
- **Endpoint Name**: `whisper-transcriber`
- **Container Image**: `your-dockerhub-username/whisper-transcriber-api:latest`
- **Container Start Command**: `python -m uvicorn main:app --host 0.0.0.0 --port 8000`

**GPU Settings:**
- **GPU Types**: RTX 3080, RTX 4090, A100 (select multiple for availability)
- **Container Disk**: 20 GB
- **Volume Disk**: 10 GB (optional)

**Environment Variables:**
```
NODE_ENV=development
WHISPER_MODEL_SIZE=base
FIREBASE_SERVICE_ACCOUNT_KEY={"type":"service_account","project_id":"your-project",...}
PORT=8000
```

**Scaling:**
- **Min Workers**: 0 (serverless)
- **Max Workers**: 3
- **Idle Timeout**: 5 seconds
- **Max Wait Time**: 60 seconds

4. Click **"Deploy"**

## Step 3: Test Your Endpoint

Once deployed, you'll get an endpoint URL like:
```
https://api.runpod.ai/v2/your-endpoint-id/runsync
```

Test it:
```bash
curl -X POST "https://api.runpod.ai/v2/your-endpoint-id/runsync" \
  -H "Authorization: Bearer YOUR_RUNPOD_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "method": "POST",
      "path": "/transcribe",
      "headers": {
        "Authorization": "Bearer YOUR_FIREBASE_TOKEN"
      },
      "files": {
        "file": "base64_encoded_audio_file"
      }
    }
  }'
```

## Step 4: Update Your App

Update your app to use the RunPod Serverless endpoint:

```javascript
// In your frontend/backend
const RUNPOD_ENDPOINT = "https://api.runpod.ai/v2/your-endpoint-id/runsync";
const RUNPOD_API_KEY = "your-runpod-api-key";

async function transcribeAudio(audioFile, firebaseToken) {
  const formData = new FormData();
  formData.append('file', audioFile);
  
  const response = await fetch(RUNPOD_ENDPOINT, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RUNPOD_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      input: {
        method: 'POST',
        path: '/transcribe',
        headers: {
          'Authorization': `Bearer ${firebaseToken}`
        },
        files: {
          file: await fileToBase64(audioFile)
        }
      }
    })
  });
  
  return response.json();
}
```

## Pricing

RunPod Serverless charges per second of GPU usage:
- **RTX 3080**: ~$0.0002/second
- **RTX 4090**: ~$0.0004/second
- **A100**: ~$0.0008/second

Typical 1-minute audio transcription costs $0.01-0.05.

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `FIREBASE_SERVICE_ACCOUNT_KEY` | ✅ | - | Complete Firebase JSON |
| `NODE_ENV` | ❌ | `development` | Use `development` for local Whisper |
| `WHISPER_MODEL_SIZE` | ❌ | `base` | `tiny`, `base`, `small`, `medium`, `large` |
| `PORT` | ❌ | `8000` | Container port |

## Troubleshooting

**Cold Starts**: First request takes 30-60 seconds (model loading)
**Out of Memory**: Use smaller model (`tiny` or `base`)
**Timeout**: Increase max wait time to 120+ seconds
**No GPUs**: Select multiple GPU types for better availability

## Done! 🎉

Your Whisper API is now running serverless on RunPod. It will:
- Auto-scale from 0 to handle requests
- Only charge when processing audio
- Handle multiple concurrent requests
- Automatically manage GPU resources
