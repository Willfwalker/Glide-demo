#!/bin/bash

# User Engagement Analytics Script Wrapper
# Analyzes how long users spend on the app

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$( cd "$SCRIPT_DIR/.." && pwd )"

# Run the Node.js script
node "$PROJECT_ROOT/expressjs-backend/scripts/user-engagement-analytics.js" "$@"

