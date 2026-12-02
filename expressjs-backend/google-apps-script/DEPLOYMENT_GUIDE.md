# Google Apps Script Deployment Guide

## Step 1: Create the Apps Script Project
asd
1. Go to [Google Apps Script](https://script.google.com/)
2. Click "New Project"
3. Replace the default code with the content from `addPageNumbers.js`
4. Save the project with a name like "Glide Page Numbers Service"

## Step 2: Deploy as Web App

1. In the Apps Script editor, click "Deploy" → "New deployment"
2. Choose type: "Web app"
3. Set the following configuration:
   - **Description**: "Page numbers service for Glide documents"
   - **Execute as**: "Me" (your account)
   - **Who has access**: "Anyone" (or "Anyone with Google account" for more security)
4. Click "Deploy"
5. **Copy the Web App URL** - you'll need this for the backend integration

## Step 3: Grant Permissions

1. The first time you deploy, you'll need to authorize the script
2. Click "Authorize access"
3. Choose your Google account
4. Click "Advanced" → "Go to [Project Name] (unsafe)" if needed
5. Click "Allow"

## Step 4: Test the Deployment

1. Create a test Google Doc
2. Copy its document ID from the URL (the long string after `/d/`)
3. Use a tool like Postman or curl to test:

```bash
curl -X POST "YOUR_WEB_APP_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "documentId": "your-test-document-id",
    "userName": "John Smith",
    "format": "MLA"
  }'
```

## Step 5: Update Backend Configuration

Add the Web App URL to your backend environment variables:

```env
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
```

## Security Considerations

### Option A: Public Access (Simpler)
- Set "Who has access" to "Anyone"
- No authentication required
- Less secure but easier to implement

### Option B: Restricted Access (More Secure)
- Set "Who has access" to "Anyone with Google account"
- Requires OAuth token in requests
- More secure but requires additional authentication

## Troubleshooting

### Common Issues:

1. **"Script function not found"**
   - Make sure the `doPost` function exists in your script
   - Redeploy the web app

2. **"Permission denied"**
   - Check that the script has access to Google Docs
   - Verify the deployment permissions

3. **"Document not found"**
   - Ensure the document ID is correct
   - Check that the document is accessible to the script owner

### Testing Tips:

1. Use the Apps Script editor's built-in debugger
2. Check the execution logs in the Apps Script console
3. Test with a simple document first
4. Verify the document ID format

## API Reference

### Request Format:
```json
{
  "documentId": "string (required)",
  "userName": "string (optional)",
  "format": "string (optional, default: MLA)"
}
```

### Response Format:
```json
{
  "success": boolean,
  "message": "string",
  "documentId": "string",
  "documentUrl": "string",
  "error": "string (if success is false)"
}
```

### Supported Formats:
- `MLA`: Page numbers with last name (if provided)
- `APA`: Page numbers only
- `Chicago`: Page numbers with last name (if provided)
