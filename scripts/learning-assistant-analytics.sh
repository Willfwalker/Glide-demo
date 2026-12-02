#!/bin/bash

# Wrapper script for learning-assistant-analytics.js
# Usage: ./scripts/learning-assistant-analytics.sh [days]

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Go to project root (one level up from scripts/)
cd "$SCRIPT_DIR/.."

# Run the analytics script with all arguments passed through
node expressjs-backend/scripts/learning-assistant-analytics.js "$@"
