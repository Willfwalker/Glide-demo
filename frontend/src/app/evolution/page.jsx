'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowLeft } from 'lucide-react';

// Register GSAP plugins
gsap.registerPlugin(ScrollTrigger);

const EvolutionPage = () => {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Refs for GSAP animations
  const containerRef = useRef(null);
  const roadmapRef = useRef(null);
  const horizontalContainerRef = useRef(null);
  const progressBarRef = useRef(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    setMounted(true);

    // Check if mobile device
    const isMobile = window.innerWidth < 768;

    // Initialize Lenis smooth scrolling only on desktop
    let lenis = null;
    if (!isMobile) {
      lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        direction: 'vertical',
        gestureDirection: 'vertical',
        smooth: true,
        mouseMultiplier: 1,
        smoothTouch: false,
        touchMultiplier: 2,
        infinite: false,
      });

      lenisRef.current = lenis;

      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);

      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
    }

    // GSAP Horizontal Scroll Animation for Roadmap
    if (roadmapRef.current && horizontalContainerRef.current) {
      const horizontalContainer = horizontalContainerRef.current;
      const totalWidth = horizontalContainer.scrollWidth;
      const viewportWidth = window.innerWidth;

      // Kill any existing ScrollTriggers for this element
      ScrollTrigger.getAll().forEach(trigger => {
        if (trigger.vars.trigger === roadmapRef.current) {
          trigger.kill();
        }
      });

      // Horizontal scroll animation
      gsap.to(horizontalContainer, {
        x: () => -(totalWidth - viewportWidth),
        ease: 'none',
        scrollTrigger: {
          trigger: roadmapRef.current,
          start: 'top top',
          end: () => `+=${totalWidth}`,
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        }
      });

      // Progress bar animation
      if (progressBarRef.current) {
        gsap.to(progressBarRef.current, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: roadmapRef.current,
            start: 'top top',
            end: () => `+=${totalWidth}`,
            scrub: 1,
          }
        });
      }

      // Feature items stagger animation
      const phases = horizontalContainer.querySelectorAll('[data-phase]');
      phases.forEach((phase) => {
        const features = phase.querySelectorAll('[data-feature]');
        gsap.to(features, {
          opacity: 1,
          y: 0,
          stagger: 0.1,
          duration: 0.5,
          scrollTrigger: {
            trigger: phase,
            containerAnimation: gsap.to(horizontalContainer, {
              x: () => -(totalWidth - viewportWidth),
            }),
            start: 'left center',
            end: 'right center',
            toggleActions: 'play none none reverse',
          }
        });
      });
    }

    return () => {
      // Cleanup
      ScrollTrigger.getAll().forEach(trigger => trigger.kill());
      if (lenis) {
        lenis.destroy();
      }
    };
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="bg-black min-h-screen">
      {/* Back Button */}
      <button
        onClick={() => router.push('/')}
        className="fixed top-6 left-6 z-50 flex items-center gap-2 px-4 py-2 bg-[var(--card)]/10 backdrop-blur-sm border border-white/20 rounded-full text-white hover:bg-[var(--card)]/20 transition-all"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="text-sm font-medium">Back</span>
      </button>

      {/* Development Roadmap Section */}
      <section ref={roadmapRef} className="relative h-[300vh] md:h-[500vh] bg-black overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 bg-black"></div>

        {/* Floating particles */}
        <div className="absolute inset-0">
          <div className="absolute top-1/4 left-1/4 w-2 h-2 bg-orange-400 rounded-full animate-pulse opacity-20"></div>
          <div className="absolute top-3/4 right-1/3 w-1 h-1 bg-purple-400 rounded-full animate-pulse opacity-30" style={{animationDelay: '1s'}}></div>
          <div className="absolute bottom-1/4 left-2/3 w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse opacity-25" style={{animationDelay: '2s'}}></div>
          <div className="absolute top-1/2 left-1/6 w-1 h-1 bg-blue-400 rounded-full animate-pulse opacity-20" style={{animationDelay: '0.5s'}}></div>
          <div className="absolute bottom-1/3 right-1/4 w-1.5 h-1.5 bg-cyan-400 rounded-full animate-pulse opacity-30" style={{animationDelay: '1.5s'}}></div>
          <div className="absolute top-1/6 right-1/2 w-1 h-1 bg-pink-400 rounded-full animate-pulse opacity-25" style={{animationDelay: '2.5s'}}></div>
          <div className="absolute top-2/3 left-[12.5%] w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse opacity-20" style={{animationDelay: '3s'}}></div>
          <div className="absolute bottom-1/2 right-1/6 w-1 h-1 bg-emerald-400 rounded-full animate-pulse opacity-30" style={{animationDelay: '0.8s'}}></div>
          <div className="absolute top-[12.5%] left-3/4 w-1.5 h-1.5 bg-violet-400 rounded-full animate-pulse opacity-25" style={{animationDelay: '1.8s'}}></div>
          <div className="absolute bottom-1/6 left-1/2 w-1 h-1 bg-rose-400 rounded-full animate-pulse opacity-20" style={{animationDelay: '2.8s'}}></div>
          <div className="absolute top-[83%] right-2/3 w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse opacity-30" style={{animationDelay: '3.5s'}}></div>
          <div className="absolute top-1/3 right-[12.5%] w-1 h-1 bg-teal-400 rounded-full animate-pulse opacity-25" style={{animationDelay: '4s'}}></div>
        </div>

        {/* Fixed content wrapper */}
        <div className="sticky-wrapper sticky top-0 h-screen overflow-hidden">
          {/* Fixed Header */}
          <div className="absolute top-4 left-0 right-0 z-20 text-center px-4">
            <div className="inline-block mb-1">
              <span className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider">Development Journey</span>
            </div>
            <h2 className="text-2xl lg:text-5xl font-bold mb-1 leading-tight">
              <span className="bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Our</span>
              <span className="bg-gradient-to-r from-orange-400 via-purple-500 to-green-400 bg-clip-text text-transparent ml-2">Evolution</span>
            </h2>
          </div>

          {/* Progress Bar */}
          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 w-32 lg:w-48 h-0.5 bg-gray-800 rounded-full z-30">
            <div
              ref={progressBarRef}
              className="h-full bg-gradient-to-r from-orange-400 via-purple-500 to-green-400 rounded-full origin-left transform scale-x-0"
            ></div>
          </div>

          {/* Horizontal Container */}
          <div className="absolute inset-0 flex items-center pt-16">
            <div
              ref={horizontalContainerRef}
              className="flex w-[400vw] h-full"
            >
              {/* Intro Slide */}
              <div className="w-screen h-full flex items-center justify-center px-4 py-20">
                <div className="text-center max-w-4xl">
                  <div className="text-3xl lg:text-6xl font-bold mb-2">
                    <span className="bg-gradient-to-r from-orange-400 via-purple-500 to-green-400 bg-clip-text text-transparent">
                      Three Phases
                    </span>
                  </div>
                  <p className="text-base lg:text-xl text-[var(--text-secondary)]">One Vision. Infinite Possibilities.</p>
                </div>
              </div>

              {/* Alpha Phase */}
              <div className="w-screen h-full flex items-center justify-center px-4 py-20" data-phase="alpha">
                <div className="max-w-5xl w-full">
                  <div className="bg-gradient-to-br from-gray-900/80 to-black/60 backdrop-blur-xl rounded-2xl p-4 lg:p-8 border border-orange-400/30">
                    <div className="text-center">
                      <div className="inline-flex items-center justify-center w-12 h-12 lg:w-20 lg:h-20 bg-gradient-to-br from-orange-400 to-red-500 rounded-xl mb-2 lg:mb-4 shadow-2xl shadow-orange-400/30">
                        <span className="text-white font-bold text-xl lg:text-3xl animate-pulse">α</span>
                      </div>
                      <h3 className="text-2xl lg:text-4xl font-bold text-white mb-1 lg:mb-2">Alpha</h3>
                      <p className="text-orange-400 font-semibold text-sm lg:text-xl mb-0.5 lg:mb-1">Current Phase</p>
                      <p className="text-[var(--text-secondary)] text-xs lg:text-base mb-3 lg:mb-6">100 Pioneer Users</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 lg:gap-4 max-w-3xl mx-auto">
                        <div className="space-y-1.5 lg:space-y-3">
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/50 flex-shrink-0"></div>
                            <span className="text-gray-300 text-xs lg:text-base">Core Platform</span>
                          </div>
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/50 flex-shrink-0"></div>
                            <span className="text-gray-300 text-xs lg:text-base">Canvas Integration</span>
                          </div>
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/50 flex-shrink-0"></div>
                            <span className="text-gray-300 text-xs lg:text-base">20+ AI Tools</span>
                          </div>
                        </div>
                        <div className="space-y-1.5 lg:space-y-3">
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-orange-400 rounded-full animate-spin shadow-lg shadow-orange-400/30 flex-shrink-0" style={{animationDuration: '3s'}}></div>
                            <span className="text-gray-300 text-xs lg:text-base">User Feedback</span>
                          </div>
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-orange-400 rounded-full animate-spin shadow-lg shadow-orange-400/30 flex-shrink-0" style={{animationDuration: '3s'}}></div>
                            <span className="text-gray-300 text-xs lg:text-base">Performance</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Beta Phase */}
              <div className="w-screen h-full flex items-center justify-center px-4 py-20" data-phase="beta">
                <div className="max-w-5xl w-full">
                  <div className="bg-gradient-to-br from-gray-900/60 to-black/40 backdrop-blur-xl rounded-2xl p-4 lg:p-8 border border-purple-500/30">
                    <div className="text-center">
                      <div className="inline-flex items-center justify-center w-12 h-12 lg:w-20 lg:h-20 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl mb-2 lg:mb-4 shadow-2xl shadow-purple-500/20">
                        <span className="text-white font-bold text-xl lg:text-3xl">β</span>
                      </div>
                      <h3 className="text-2xl lg:text-4xl font-bold text-gray-300 mb-1 lg:mb-2">Beta</h3>
                      <p className="text-purple-400 font-semibold text-sm lg:text-xl mb-0.5 lg:mb-1">Q4 2025</p>
                      <p className="text-[var(--text-secondary)] text-xs lg:text-base mb-3 lg:mb-6">1,000 Early Adopters</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 lg:gap-4 max-w-3xl mx-auto">
                        <div className="space-y-1.5 lg:space-y-3">
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-purple-400 rounded-full flex-shrink-0"></div>
                            <span className="text-[var(--text-secondary)] text-xs lg:text-base">Full Mobile Optimization</span>
                          </div>
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-purple-400 rounded-full flex-shrink-0"></div>
                            <span className="text-[var(--text-secondary)] text-xs lg:text-base">Custom Themes</span>
                          </div>
                        </div>
                        <div className="space-y-1.5 lg:space-y-3">
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-purple-400 rounded-full flex-shrink-0"></div>
                            <span className="text-[var(--text-secondary)] text-xs lg:text-base">Premium AI</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RC Phase */}
              <div className="w-screen h-full flex items-center justify-center px-4 py-20" data-phase="rc">
                <div className="max-w-5xl w-full">
                  <div className="bg-gradient-to-br from-gray-900/40 to-black/20 backdrop-blur-xl rounded-2xl p-4 lg:p-8 border border-green-500/30">
                    <div className="text-center">
                      <div className="inline-flex items-center justify-center w-12 h-12 lg:w-20 lg:h-20 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl mb-2 lg:mb-4 shadow-2xl shadow-green-500/10">
                        <span className="text-white font-bold text-lg lg:text-3xl">RC</span>
                      </div>
                      <h3 className="text-2xl lg:text-4xl font-bold text-[var(--text-secondary)] mb-1 lg:mb-2">Release Candidate</h3>
                      <p className="text-green-400 font-semibold text-sm lg:text-xl mb-0.5 lg:mb-1 opacity-80">Q1 2026</p>
                      <p className="text-[var(--text-secondary)] text-xs lg:text-base mb-3 lg:mb-6">5,000 Power Users</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 lg:gap-4 max-w-3xl mx-auto">
                        <div className="space-y-1.5 lg:space-y-3">
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-green-400 rounded-full opacity-40 flex-shrink-0"></div>
                            <span className="text-[var(--text-secondary)] text-xs lg:text-base">Scalable Architecture</span>
                          </div>
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-green-400 rounded-full opacity-40 flex-shrink-0"></div>
                            <span className="text-[var(--text-secondary)] text-xs lg:text-base">Analytics</span>
                          </div>
                        </div>
                        <div className="space-y-1.5 lg:space-y-3">
                          <div data-feature className="flex items-center space-x-2 lg:space-x-3 opacity-0">
                            <div className="w-2 h-2 lg:w-3 lg:h-3 border-2 border-green-400 rounded-full opacity-40 flex-shrink-0"></div>
                            <span className="text-[var(--text-secondary)] text-xs lg:text-base">First Party Integration</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default EvolutionPage;
