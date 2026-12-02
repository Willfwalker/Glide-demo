#!/bin/bash

# RunPod Deployment Script for Whisper Transcription API
# This script helps build and deploy the Docker image to RunPod

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
IMAGE_NAME="whisper-transcriber-api"
IMAGE_TAG="latest"
REGISTRY="docker.io"  # Change to your preferred registry
DOCKER_USERNAME=""    # Set your Docker Hub username

# Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        log_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    log_success "Docker is running"
}

# Build the Docker image
build_image() {
    log_info "Building Docker image: ${IMAGE_NAME}:${IMAGE_TAG}"
    
    # Build with BuildKit for better performance
    DOCKER_BUILDKIT=1 docker build \
        --platform linux/amd64 \
        --tag "${IMAGE_NAME}:${IMAGE_TAG}" \
        --tag "${IMAGE_NAME}:$(date +%Y%m%d-%H%M%S)" \
        .
    
    log_success "Docker image built successfully"
}

# Test the image locally
test_image() {
    log_info "Testing the Docker image locally..."
    
    # Create a test container
    CONTAINER_ID=$(docker run -d \
        --name "${IMAGE_NAME}-test" \
        --rm \
        -p 8000:8000 \
        -e NODE_ENV=development \
        -e WHISPER_MODEL_SIZE=tiny \
        "${IMAGE_NAME}:${IMAGE_TAG}")
    
    log_info "Container started with ID: ${CONTAINER_ID}"
    
    # Wait for the service to start
    log_info "Waiting for service to start..."
    sleep 10
    
    # Test health endpoint
    if curl -f http://localhost:8000/health > /dev/null 2>&1; then
        log_success "Health check passed"
    else
        log_error "Health check failed"
        docker logs "${IMAGE_NAME}-test"
        docker stop "${IMAGE_NAME}-test" || true
        exit 1
    fi
    
    # Stop test container
    docker stop "${IMAGE_NAME}-test" || true
    log_success "Local test completed successfully"
}

# Push to registry
push_image() {
    if [ -z "$DOCKER_USERNAME" ]; then
        log_warning "DOCKER_USERNAME not set. Skipping push to registry."
        log_info "To push to Docker Hub, set DOCKER_USERNAME and run:"
        log_info "docker tag ${IMAGE_NAME}:${IMAGE_TAG} ${DOCKER_USERNAME}/${IMAGE_NAME}:${IMAGE_TAG}"
        log_info "docker push ${DOCKER_USERNAME}/${IMAGE_NAME}:${IMAGE_TAG}"
        return
    fi
    
    log_info "Tagging image for registry..."
    docker tag "${IMAGE_NAME}:${IMAGE_TAG}" "${DOCKER_USERNAME}/${IMAGE_NAME}:${IMAGE_TAG}"
    
    log_info "Pushing to registry..."
    docker push "${DOCKER_USERNAME}/${IMAGE_NAME}:${IMAGE_TAG}"
    
    log_success "Image pushed to registry: ${DOCKER_USERNAME}/${IMAGE_NAME}:${IMAGE_TAG}"
}

# Display RunPod deployment instructions
show_runpod_instructions() {
    log_info "=== RunPod Deployment Instructions ==="
    echo
    echo "1. Go to RunPod.io and create a new template"
    echo "2. Use the following configuration:"
    echo
    echo "   Container Image: ${DOCKER_USERNAME}/${IMAGE_NAME}:${IMAGE_TAG}"
    echo "   Container Disk: 20GB (minimum)"
    echo "   Volume Disk: 10GB (for model storage)"
    echo "   Volume Mount Path: /app/models"
    echo
    echo "3. Environment Variables:"
    echo "   NODE_ENV=development"
    echo "   WHISPER_MODEL_SIZE=base"
    echo "   FIREBASE_SERVICE_ACCOUNT_KEY=<your-firebase-key>"
    echo "   PORT=8000"
    echo
    echo "4. Expose Ports:"
    echo "   HTTP: 8000"
    echo
    echo "5. Start Command (optional override):"
    echo "   python -m uvicorn main:app --host 0.0.0.0 --port 8000 --workers 1"
    echo
    echo "6. Recommended GPU: RTX 3080 or better (8GB+ VRAM)"
    echo
    log_success "Deployment instructions displayed"
}

# Main execution
main() {
    log_info "Starting RunPod deployment process for Whisper Transcription API"
    
    # Check prerequisites
    check_docker
    
    # Build image
    build_image
    
    # Test image locally
    if [ "$1" != "--skip-test" ]; then
        test_image
    else
        log_warning "Skipping local test"
    fi
    
    # Push to registry
    if [ "$1" = "--push" ] || [ "$2" = "--push" ]; then
        push_image
    else
        log_info "Skipping push to registry (use --push flag to push)"
    fi
    
    # Show deployment instructions
    show_runpod_instructions
    
    log_success "Deployment process completed!"
}

# Help function
show_help() {
    echo "Usage: $0 [OPTIONS]"
    echo
    echo "Options:"
    echo "  --skip-test    Skip local testing"
    echo "  --push         Push image to registry"
    echo "  --help         Show this help message"
    echo
    echo "Environment Variables:"
    echo "  DOCKER_USERNAME    Your Docker Hub username (required for push)"
    echo
    echo "Examples:"
    echo "  $0                 Build and test locally"
    echo "  $0 --push          Build, test, and push to registry"
    echo "  $0 --skip-test     Build without testing"
}

# Parse arguments
case "$1" in
    --help|-h)
        show_help
        exit 0
        ;;
    *)
        main "$@"
        ;;
esac
