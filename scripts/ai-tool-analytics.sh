#!/bin/bash

# AI Tool Analytics Script Wrapper
# Analyzes AI tool usage, success rates, and performance

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$( cd "$SCRIPT_DIR/.." && pwd )"

# Run the Node.js script
node "$PROJECT_ROOT/expressjs-backend/scripts/ai-tool-analytics.js" "$@"

