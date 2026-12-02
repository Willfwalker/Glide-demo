#!/bin/bash

# Environment switching script for Glide
# Usage: ./scripts/switch-env.sh [dev|prod]

ENV=$1

if [ -z "$ENV" ]; then
  echo "Usage: ./scripts/switch-env.sh [dev|prod]"
  echo ""
  echo "Examples:"
  echo "  ./scripts/switch-env.sh dev   # Switch to development environment"
  echo "  ./scripts/switch-env.sh prod  # Switch to production environment"
  exit 1
fi

if [ "$ENV" != "dev" ] && [ "$ENV" != "prod" ]; then
  echo "Error: Environment must be either 'dev' or 'prod'"
  exit 1
fi

echo "Switching to $ENV environment..."

# Backend environment
if [ "$ENV" == "dev" ]; then
  if [ -f "expressjs-backend/.env.dev" ]; then
    cp expressjs-backend/.env.dev expressjs-backend/.env
    echo "✓ Backend switched to development"
  else
    echo "✗ Backend .env.dev not found"
  fi
else
  if [ -f "expressjs-backend/.env.prod" ]; then
    cp expressjs-backend/.env.prod expressjs-backend/.env
    echo "✓ Backend switched to production"
  else
    echo "✗ Backend .env.prod not found (using current .env as prod)"
  fi
fi

# Frontend environment
if [ "$ENV" == "dev" ]; then
  if [ -f "frontend/.env.dev" ]; then
    cp frontend/.env.dev frontend/.env
    echo "✓ Frontend switched to development"
  else
    echo "✗ Frontend .env.dev not found"
  fi
else
  if [ -f "frontend/.env.prod" ]; then
    cp frontend/.env.prod frontend/.env
    echo "✓ Frontend switched to production"
  else
    echo "✗ Frontend .env.prod not found (using current .env as prod)"
  fi
fi

echo ""
echo "Environment switch complete! Current environment: $ENV"
echo ""
echo "Note: If servers are running, please restart them for changes to take effect."


