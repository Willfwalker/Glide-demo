# Scripts

This directory contains utility scripts for the Glide project.

## Daily Analytics Script

View daily login analytics showing who logged into the platform for a specific date or date range.

### Quick Usage

```bash
# View today's analytics
./scripts/analytics.sh

# View analytics for a specific date
./scripts/analytics.sh 2025-10-16

# View analytics for a date range
./scripts/analytics.sh 2025-10-01 2025-10-17
```

### Alternative Usage

```bash
# Direct script execution
node expressjs-backend/scripts/daily-analytics.js [start-date] [end-date]
```