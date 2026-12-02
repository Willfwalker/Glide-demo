#!/bin/bash

# Test script for Docker build and basic functionality
# This script tests the Docker image locally before RunPod deployment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
IMAGE_NAME="whisper-transcriber-api"
CONTAINER_NAME="whisper-test"
TEST_PORT="8001"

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

cleanup() {
    log_info "Cleaning up test container..."
    docker stop "$CONTAINER_NAME" 2>/dev/null || true
    docker rm "$CONTAINER_NAME" 2>/dev/null || true
}

# Trap to ensure cleanup on exit
trap cleanup EXIT

main() {
    log_info "Starting Docker build test for Whisper Transcription API"
    
    # Check if Docker is running
    if ! docker info > /dev/null 2>&1; then
        log_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    
    # Build the image
    log_info "Building Docker image..."
    DOCKER_BUILDKIT=1 docker build -t "$IMAGE_NAME:test" .
    log_success "Docker image built successfully"
    
    # Run the container
    log_info "Starting test container on port $TEST_PORT..."
    docker run -d \
        --name "$CONTAINER_NAME" \
        --rm \
        -p "$TEST_PORT:8000" \
        -e NODE_ENV=development \
        -e WHISPER_MODEL_SIZE=tiny \
        -e FIREBASE_SERVICE_ACCOUNT_KEY='{"type":"service_account","project_id":"test"}' \
        "$IMAGE_NAME:test"
    
    log_success "Container started successfully"
    
    # Wait for service to start
    log_info "Waiting for service to initialize..."
    sleep 15
    
    # Test basic connectivity
    log_info "Testing basic connectivity..."
    if curl -f "http://localhost:$TEST_PORT/" > /dev/null 2>&1; then
        log_success "Basic connectivity test passed"
    else
        log_error "Basic connectivity test failed"
        log_info "Container logs:"
        docker logs "$CONTAINER_NAME"
        exit 1
    fi
    
    # Test health endpoint
    log_info "Testing health endpoint..."
    if curl -f "http://localhost:$TEST_PORT/health" > /dev/null 2>&1; then
        log_success "Health endpoint test passed"
    else
        log_error "Health endpoint test failed"
        log_info "Container logs:"
        docker logs "$CONTAINER_NAME"
        exit 1
    fi
    
    # Test API documentation
    log_info "Testing API documentation endpoint..."
    if curl -f "http://localhost:$TEST_PORT/docs" > /dev/null 2>&1; then
        log_success "API documentation test passed"
    else
        log_warning "API documentation test failed (this might be expected)"
    fi
    
    # Show container stats
    log_info "Container resource usage:"
    docker stats "$CONTAINER_NAME" --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"
    
    # Show service info
    log_info "Service information:"
    curl -s "http://localhost:$TEST_PORT/" | python3 -m json.tool 2>/dev/null || curl -s "http://localhost:$TEST_PORT/"
    
    log_success "All tests passed! The Docker image is ready for RunPod deployment."
    
    # Show next steps
    echo
    log_info "=== Next Steps ==="
    echo "1. Push the image to Docker Hub:"
    echo "   docker tag $IMAGE_NAME:test your-username/$IMAGE_NAME:latest"
    echo "   docker push your-username/$IMAGE_NAME:latest"
    echo
    echo "2. Create a RunPod template using the image"
    echo "3. Set the required environment variables (especially FIREBASE_SERVICE_ACCOUNT_KEY)"
    echo "4. Launch a pod with GPU support"
    echo
    echo "For detailed instructions, see RUNPOD_DEPLOYMENT.md"
}

# Show help
show_help() {
    echo "Usage: $0 [OPTIONS]"
    echo
    echo "Test the Docker build for Whisper Transcription API"
    echo
    echo "Options:"
    echo "  --help, -h    Show this help message"
    echo
    echo "This script will:"
    echo "1. Build the Docker image"
    echo "2. Run a test container"
    echo "3. Test basic endpoints"
    echo "4. Show resource usage"
    echo "5. Clean up automatically"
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
