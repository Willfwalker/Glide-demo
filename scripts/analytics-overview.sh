#!/bin/bash

# Analytics Overview Script Wrapper
# Provides a general overview of all analytics data

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$( cd "$SCRIPT_DIR/.." && pwd )"

# Run the Node.js script
node "$PROJECT_ROOT/expressjs-backend/scripts/analytics-overview.js" "$@"

