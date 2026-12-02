#!/bin/bash

# Error Analytics Script Wrapper
# Analyzes error data, trends, and affected users

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$( cd "$SCRIPT_DIR/.." && pwd )"

# Run the Node.js script
node "$PROJECT_ROOT/expressjs-backend/scripts/error-analytics.js" "$@"

