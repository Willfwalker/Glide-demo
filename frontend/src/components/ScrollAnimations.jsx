'use client';

import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

// Scroll-triggered fade in animation with performance optimizations
export function ScrollFadeIn({ children, delay = 0, duration = 0.8, className = '' }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // Check for reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      // Skip animation for users who prefer reduced motion
      gsap.set(element, { opacity: 1, y: 0 });
      return;
    }

    // Set initial state with will-change for performance
    gsap.set(element, {
      opacity: 0,
      y: 30,
      willChange: 'transform, opacity'
    });

    // Create intersection observer for scroll trigger
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.to(element, {
              opacity: 1,
              y: 0,
              duration: duration,
              delay: delay,
              ease: "power2.out",
              onComplete: () => {
                // Remove will-change after animation completes
                gsap.set(element, { willChange: 'auto' });
              }
            });
            observer.unobserve(element);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [delay, duration]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
}

// Staggered animation for multiple elements
export function ScrollStagger({ children, staggerDelay = 0.1, className = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const elements = container.children;
    
    // Set initial state for all children
    gsap.set(elements, {
      opacity: 0,
      y: 30,
    });

    // Create intersection observer
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.to(elements, {
              opacity: 1,
              y: 0,
              duration: 0.6,
              stagger: staggerDelay,
              ease: "power2.out",
            });
            observer.unobserve(container);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
    };
  }, [staggerDelay]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}

// Slide in from left animation
export function ScrollSlideLeft({ children, delay = 0, className = '' }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    gsap.set(element, {
      opacity: 0,
      x: -50,
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.to(element, {
              opacity: 1,
              x: 0,
              duration: 0.8,
              delay: delay,
              ease: "power2.out",
            });
            observer.unobserve(element);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [delay]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
}

// Slide in from right animation
export function ScrollSlideRight({ children, delay = 0, className = '' }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    gsap.set(element, {
      opacity: 0,
      x: 50,
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.to(element, {
              opacity: 1,
              x: 0,
              duration: 0.8,
              delay: delay,
              ease: "power2.out",
            });
            observer.unobserve(element);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [delay]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
}

// Scale animation
export function ScrollScale({ children, delay = 0, className = '' }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    gsap.set(element, {
      opacity: 0,
      scale: 0.8,
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.to(element, {
              opacity: 1,
              scale: 1,
              duration: 0.6,
              delay: delay,
              ease: "back.out(1.7)",
            });
            observer.unobserve(element);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [delay]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
}

// Floating animation for hero elements
export function FloatingElement({ children, className = '' }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    gsap.to(element, {
      y: -10,
      duration: 2,
      ease: "power1.inOut",
      yoyo: true,
      repeat: -1,
    });

    return () => {
      gsap.killTweensOf(element);
    };
  }, []);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
}

// Gradient animation for backgrounds with performance optimization
export function AnimatedGradient({ className = '' }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // Check for reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      return;
    }

    gsap.to(element, {
      backgroundPosition: "200% 0%",
      duration: 4,
      ease: "none",
      repeat: -1,
    });

    return () => {
      gsap.killTweensOf(element);
    };
  }, []);

  return (
    <div
      ref={elementRef}
      className={`bg-gradient-to-r from-[var(--ai-primary)] via-[var(--ai-secondary)] to-[var(--ai-accent)] bg-[length:200%_100%] ${className}`}
      style={{ backgroundPosition: '0% 0%' }}
    />
  );
}

// Performance utility for conditional animation loading
export function useReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return prefersReducedMotion;
}
