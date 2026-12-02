import { NextRequest, NextResponse } from 'next/server';

// Get the AI tools backend URL from environment or use default
const AI_TOOLS_BACKEND_URL = process.env.AI_TOOLS_BACKEND_URL || 'http://localhost:3002';

// Configure route to allow large file uploads (up to 100MB)
export const runtime = 'nodejs';
export const maxDuration = 300; // 5 minutes timeout
export const dynamic = 'force-dynamic';

// CORS headers helper
function corsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400',
  };

  // Allow specific origins
  if (origin) {
    const allowedOrigins = [
      'https://www.glide.study',
      'https://glide.study',
      'https://glide-one.vercel.app',
      'http://localhost:3000',
    ];

    if (allowedOrigins.includes(origin) || origin.includes('vercel.app')) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Credentials'] = 'true';
    }
  }

  return headers;
}

// Handle OPTIONS preflight requests
export async function OPTIONS(request: NextRequest) {
  const origin = request.headers.get('origin');
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(origin),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/');
    const targetUrl = `${AI_TOOLS_BACKEND_URL}/api/lecture-notes/${path}`;


    // Get authorization header
    const authHeader = request.headers.get('authorization');
    const contentType = request.headers.get('content-type') || '';

    // Check if this is a multipart/form-data request (file upload)
    const isFormData = contentType.includes('multipart/form-data');

    let body;
    const headers: Record<string, string> = {
      ...(authHeader && { 'Authorization': authHeader }),
      'X-Internal-Service': 'true',
    };

    if (isFormData) {
      // For FormData (file uploads), forward as-is
      // Don't set Content-Type - let fetch set it with the boundary
      body = await request.formData();
    } else {
      // For JSON requests
      headers['Content-Type'] = 'application/json';
      const jsonBody = await request.json();
      body = JSON.stringify(jsonBody);
    }

    // Forward the request to the ai-tools backend
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body,
    });

    const data = await response.json();

    const origin = request.headers.get('origin');
    return NextResponse.json(data, {
      status: response.status,
      headers: corsHeaders(origin),
    });
  } catch (error) {
    console.error('[Lecture Notes Proxy] Error:', error);
    const origin = request.headers.get('origin');
    return NextResponse.json(
      { success: false, error: 'Failed to proxy request to AI tools backend' },
      {
        status: 500,
        headers: corsHeaders(origin),
      }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/');
    const searchParams = request.nextUrl.searchParams.toString();
    const targetUrl = `${AI_TOOLS_BACKEND_URL}/api/lecture-notes/${path}${searchParams ? `?${searchParams}` : ''}`;


    // Get authorization header
    const authHeader = request.headers.get('authorization');

    // Forward the request to the ai-tools backend
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        ...(authHeader && { 'Authorization': authHeader }),
        'X-Internal-Service': 'true',
      },
    });

    const data = await response.json();

    const origin = request.headers.get('origin');
    return NextResponse.json(data, {
      status: response.status,
      headers: corsHeaders(origin),
    });
  } catch (error) {
    console.error('[Lecture Notes Proxy] Error:', error);
    const origin = request.headers.get('origin');
    return NextResponse.json(
      { success: false, error: 'Failed to proxy request to AI tools backend' },
      {
        status: 500,
        headers: corsHeaders(origin),
      }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/');
    const targetUrl = `${AI_TOOLS_BACKEND_URL}/api/lecture-notes/${path}`;


    // Get authorization header
    const authHeader = request.headers.get('authorization');

    // Forward the request to the ai-tools backend
    const response = await fetch(targetUrl, {
      method: 'DELETE',
      headers: {
        ...(authHeader && { 'Authorization': authHeader }),
        'X-Internal-Service': 'true',
      },
    });

    const data = await response.json();

    const origin = request.headers.get('origin');
    return NextResponse.json(data, {
      status: response.status,
      headers: corsHeaders(origin),
    });
  } catch (error) {
    console.error('[Lecture Notes Proxy] Error:', error);
    const origin = request.headers.get('origin');
    return NextResponse.json(
      { success: false, error: 'Failed to proxy request to AI tools backend' },
      {
        status: 500,
        headers: corsHeaders(origin),
      }
    );
  }
}
