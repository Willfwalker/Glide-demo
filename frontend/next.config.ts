import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Increase body size limit for file uploads (default is 1MB)
  experimental: {
    serverActions: {
      bodySizeLimit: '100mb',
    },
  },
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // !! WARN !!
    // Dangerously allow production builds to successfully complete even if
    // your project has type errors.
    // !! WARN !!
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_GENOA_API_URL: process.env.NEXT_PUBLIC_GENOA_API_URL || 'http://localhost:8000/api',
    NEXT_PUBLIC_WHISPER_API_URL: process.env.NEXT_PUBLIC_WHISPER_API_URL || 'http://localhost:8000/transcribe',
    NEXT_PUBLIC_AI_TOOLS_API_URL: process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api',
    NEXT_PUBLIC_EXPRESSJS_BACKEND_URL: process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL,
    NEXT_PUBLIC_FORCE_LOCK_LECTURE_NOTETAKER: process.env.NEXT_PUBLIC_FORCE_LOCK_LECTURE_NOTETAKER,
  }
};

export default nextConfig;
