'use client';

import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize, 
  Minimize, 
  SkipBack, 
  SkipForward,
  Settings,
  Download
} from 'lucide-react';

interface VideoPlayerProps {
  src: string;
  title: string;
  onDownload?: () => void;
  className?: string;
}

export function VideoPlayer({ src, title, onDownload, className = '' }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [videoAspectRatio, setVideoAspectRatio] = useState<number>(16/9);
  const [isVertical, setIsVertical] = useState(false);

  // Auto-hide controls after 3 seconds of inactivity
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    
    const resetTimeout = () => {
      clearTimeout(timeout);
      setShowControls(true);
      timeout = setTimeout(() => {
        if (isPlaying && !showSettings) {
          setShowControls(false);
        }
      }, 3000);
    };

    const handleMouseMove = () => resetTimeout();
    const handleMouseLeave = () => {
      if (isPlaying && !showSettings) {
        setShowControls(false);
      }
    };

    if (containerRef.current) {
      containerRef.current.addEventListener('mousemove', handleMouseMove);
      containerRef.current.addEventListener('mouseleave', handleMouseLeave);
    }

    resetTimeout();

    const container = containerRef.current;
    return () => {
      clearTimeout(timeout);
      if (container) {
        container.removeEventListener('mousemove', handleMouseMove);
        container.removeEventListener('mouseleave', handleMouseLeave);
      }
    };
  }, [isPlaying, showSettings]);

  // Video event handlers
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setDuration(video.duration);
      setIsLoading(false);

      // Calculate aspect ratio and determine if video is vertical
      if (video.videoWidth && video.videoHeight) {
        const aspectRatio = video.videoWidth / video.videoHeight;
        setVideoAspectRatio(aspectRatio);
        setIsVertical(aspectRatio < 1);
      } else {
        // Fallback for videos without dimension metadata
        setVideoAspectRatio(16/9);
        setIsVertical(false);
      }
    };

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted);
    };

    const handleError = () => {
      setError('Failed to load video');
      setIsLoading(false);
    };

    const handleLoadStart = () => setIsLoading(true);
    const handleCanPlay = () => setIsLoading(false);

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('volumechange', handleVolumeChange);
    video.addEventListener('error', handleError);
    video.addEventListener('loadstart', handleLoadStart);
    video.addEventListener('canplay', handleCanPlay);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('volumechange', handleVolumeChange);
      video.removeEventListener('error', handleError);
      video.removeEventListener('loadstart', handleLoadStart);
      video.removeEventListener('canplay', handleCanPlay);
    };
  }, []);

  // Fullscreen handling
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!containerRef.current?.contains(document.activeElement)) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          seek(currentTime - 10);
          break;
        case 'ArrowRight':
          e.preventDefault();
          seek(currentTime + 10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setVolume(Math.min(1, volume + 0.1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume(Math.max(0, volume - 0.1));
          break;
        case 'KeyM':
          e.preventDefault();
          toggleMute();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTime, volume]);

  const togglePlay = async () => {
    if (!videoRef.current) return;

    if (isPlaying) {
      // Wait for any pending play promise before pausing
      if (playPromiseRef.current) {
        try {
          await playPromiseRef.current;
        } catch {
          // Ignore - play was already aborted
        }
        playPromiseRef.current = null;
      }
      videoRef.current.pause();
    } else {
      // play() returns a Promise - track it to prevent AbortError
      const playPromise = videoRef.current.play();
      playPromiseRef.current = playPromise;

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            playPromiseRef.current = null;
          })
          .catch((error) => {
            playPromiseRef.current = null;
            // AbortError is expected if pause() is called during play() - ignore it
            if (error.name !== 'AbortError') {
              console.error('Video playback error:', error);
            }
          });
      }
    }
  };

  const seek = (time: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, Math.min(duration, time));
  };

  const handleProgressClick = (e: React.MouseEvent) => {
    if (!progressRef.current || !duration) return;
    
    const rect = progressRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = (clickX / rect.width) * duration;
    seek(newTime);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
  };

  const handleVolumeChange = (newVolume: number) => {
    if (!videoRef.current) return;
    videoRef.current.volume = newVolume;
    setVolume(newVolume);
    if (newVolume === 0) {
      videoRef.current.muted = true;
    } else if (isMuted) {
      videoRef.current.muted = false;
    }
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;

    try {
      if (isFullscreen) {
        await document.exitFullscreen();
      } else {
        await containerRef.current.requestFullscreen();
      }
    } catch (error) {
      console.error('Fullscreen error:', error);
    }
  };

  const changePlaybackRate = (rate: number) => {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = rate;
    setPlaybackRate(rate);
    setShowSettings(false);
  };

  const formatTime = (time: number): string => {
    const hours = Math.floor(time / 3600);
    const minutes = Math.floor((time % 3600) / 60);
    const seconds = Math.floor(time % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const progressPercentage = duration ? (currentTime / duration) * 100 : 0;

  if (error) {
    return (
      <div className={`bg-black rounded-lg flex items-center justify-center ${className}`}>
        <div className="text-center text-white">
          <div className="text-red-400 mb-2">⚠️</div>
          <p className="mb-4">{error}</p>
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors mx-auto"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Video
            </button>
          )}
        </div>
      </div>
    );
  }

  // Calculate optimal container dimensions for vertical videos
  const getContainerStyle = () => {
    if (isVertical && !isFullscreen) {
      // For vertical videos, limit width and center
      // Use responsive sizing: smaller on mobile, larger on desktop
      const maxWidth = window.innerWidth < 768 ? '90%' : '60%';
      return {
        maxWidth,
        margin: '0 auto',
        aspectRatio: videoAspectRatio.toString()
      };
    }
    return {};
  };

  // Get responsive control classes
  const getControlClasses = () => {
    const isMobile = window.innerWidth < 768;
    return {
      controlButton: isMobile ? 'w-8 h-8' : 'w-6 h-6',
      volumeSlider: isMobile ? 'w-16' : 'w-20',
      timeText: isMobile ? 'text-xs' : 'text-sm',
      centerPlayButton: isMobile ? 'w-16 h-16' : 'w-12 h-12'
    };
  };

  return (
    <div
      ref={containerRef}
      className={`relative bg-black rounded-lg overflow-hidden group ${className} ${
        isVertical && !isFullscreen ? 'flex items-center justify-center video-container-vertical' : ''
      }`}
      tabIndex={0}
      style={getContainerStyle()}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        src={src}
        className={`${
          isVertical && !isFullscreen
            ? 'max-h-full max-w-full object-contain'
            : 'w-full h-full object-contain'
        }`}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
      >
        Your browser does not support the video tag.
      </video>

      {/* Loading Spinner */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
        </div>
      )}

      {/* Controls Overlay */}
      <div 
        className={`absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 transition-opacity duration-300 ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Top Bar */}
        <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center">
          <h3 className="text-white font-medium truncate">{title}</h3>
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="text-white hover:text-[var(--glide-blue)] transition-colors"
              title="Download video"
            >
              <Download className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Center Play Button */}
        {!isPlaying && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <button
              type="button"
              onClick={togglePlay}
              className="bg-[var(--card)]/20 hover:bg-[var(--card)]/30 rounded-full p-4 transition-colors"
              title="Play video"
            >
              <Play className={`${getControlClasses().centerPlayButton} text-white ml-1`} />
            </button>
          </div>
        )}

        {/* Bottom Controls */}
        <div className="absolute bottom-0 left-0 right-0 p-4">
          {/* Progress Bar */}
          <div 
            ref={progressRef}
            className="w-full h-2 bg-[var(--card)]/30 rounded-full cursor-pointer mb-4 group"
            onClick={handleProgressClick}
          >
            <div 
              className="h-full bg-[var(--glide-blue)] rounded-full relative transition-all duration-150"
              style={{ width: `${progressPercentage}%` }}
            >
              <div className="absolute right-0 top-1/2 transform translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-[var(--glide-blue)] rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
          </div>

          {/* Control Buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {/* Play/Pause */}
              <button type="button" onClick={togglePlay} className="text-white hover:text-[var(--glide-blue)] transition-colors" title="Play/Pause">
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
              </button>

              {/* Skip Backward */}
              <button
                type="button"
                onClick={() => seek(currentTime - 10)}
                className="text-white hover:text-[var(--glide-blue)] transition-colors"
                title="Skip backward 10s"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              {/* Skip Forward */}
              <button
                type="button"
                onClick={() => seek(currentTime + 10)}
                className="text-white hover:text-[var(--glide-blue)] transition-colors"
                title="Skip forward 10s"
              >
                <SkipForward className="w-5 h-5" />
              </button>

              {/* Volume */}
              <div className="flex items-center space-x-2">
                <button type="button" onClick={toggleMute} className="text-white hover:text-[var(--glide-blue)] transition-colors" title="Mute/Unmute">
                  {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-20 h-1 bg-[var(--card)]/30 rounded-lg appearance-none cursor-pointer slider"
                  title="Volume control"
                  aria-label="Volume control"
                />
              </div>

              {/* Time Display */}
              <span className="text-white text-sm">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center space-x-4">
              {/* Settings */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSettings(!showSettings)}
                  className="text-white hover:text-[var(--glide-blue)] transition-colors"
                  title="Playback speed"
                >
                  <Settings className="w-5 h-5" />
                </button>

                {showSettings && (
                  <div className="absolute bottom-8 right-0 bg-black/90 rounded-lg p-2 min-w-[120px]">
                    <div className="text-white text-sm mb-2">Speed</div>
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => changePlaybackRate(rate)}
                        className={`block w-full text-left px-2 py-1 text-sm rounded transition-colors ${
                          playbackRate === rate
                            ? 'bg-[var(--glide-blue)] text-white'
                            : 'text-white hover:bg-[var(--card)]/20'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Fullscreen */}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="text-white hover:text-[var(--glide-blue)] transition-colors"
                title="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Custom Styles */}
      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: var(--glide-blue);
          cursor: pointer;
        }

        .slider::-moz-range-thumb {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: var(--glide-blue);
          cursor: pointer;
          border: none;
        }

        /* Ensure video maintains aspect ratio */
        video {
          object-fit: contain;
          max-width: 100%;
          max-height: 100%;
        }

        /* Responsive adjustments for vertical videos */
        @media (max-width: 768px) {
          .video-container-vertical {
            max-width: 95% !important;
          }
        }

        /* Fullscreen optimizations */
        :fullscreen video {
          width: 100vw;
          height: 100vh;
          object-fit: contain;
        }
      `}</style>
    </div>
  );
}
