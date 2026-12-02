import React from 'react';

interface GlideIconProps {
  className?: string;
  width?: number;
  height?: number;
  showText?: boolean;
}

export function GlideIcon({
  className = '',
  width = 48,
  height = 48,
  showText = true
}: GlideIconProps) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Rounded square background */}
      <rect
        width="200"
        height="200"
        rx="40"
        fill="var(--glide-blue)"
        className="transition-colors duration-300"
      />

      {/* "Glide" text */}
      {showText && (
        <text
          x="100"
          y="115"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontSize="58"
          fontWeight="700"
          fill="white"
          textAnchor="middle"
          dominantBaseline="middle"
        >
          Glide
        </text>
      )}
    </svg>
  );
}

// Compact version without text - just the icon shape
export function GlideIconCompact({
  className = '',
  width = 32,
  height = 32
}: Omit<GlideIconProps, 'showText'>) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Rounded square */}
      <rect
        width="200"
        height="200"
        rx="40"
        fill="var(--glide-blue)"
        className="transition-colors duration-300"
      />
      {/* "G" letter in center */}
      <text
        x="100"
        y="115"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontSize="120"
        fontWeight="700"
        fill="white"
        textAnchor="middle"
        dominantBaseline="middle"
      >
        G
      </text>
    </svg>
  );
}
