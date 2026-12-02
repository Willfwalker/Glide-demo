'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { getSubscriptionPrice, formatPrice, SALE_CONFIG } from '@/lib/pricing';
import {
  ArrowRight,
  CheckCircle,
  BookOpen,
  Zap,
  Shield,
  Users,
  Sparkles,
  Calendar,
  Bell,
  BarChart3,
  FileText,
  ChevronRight,
  ChevronLeft,
  Star,
  Award,
  Layers,
  Brain,
  Mic,
  Calculator,
  BookText,
  PenTool,
  Search,
  Lightbulb,
  FileSearch,
  GraduationCap,
  Wand2,
  Scan,
  X as CloseIcon,
  RefreshCw,
  ChevronDown,
  ArrowUpDown,
  ClipboardList,
  Download,
  Clock,
  Plus,
  Settings,
  MessageSquare,
  Key,
  Lock
} from 'lucide-react';
import FeatureModal from '@/components/FeatureModal';
import BookDemoModal from '@/components/BookDemoModal';
import { darkenColor } from '@/lib/utils';

// Register GSAP plugins
gsap.registerPlugin(ScrollTrigger);

// Feature data with detailed descriptions
const FEATURES_DATA = [
  {
    icon: Zap,
    title: 'Lightning Fast',
    description: 'Instant page loads and real-time updates. Never wait for your coursework again.',
    color: 'bg-amber-500',
    available: true,
    details: [
      'Optimized performance with sub-second page loads',
      'Real-time sync across all your devices',
      'Instant search across all your courses and assignments',
      'Smooth animations and transitions for a fluid experience'
    ]
  },
  {
    icon: BarChart3,
    title: 'Grade Analytics',
    description: 'Visual insights into your performance with predictive GPA calculations.',
    color: 'bg-blue-500',
    available: true,
    details: [
      'Track your GPA in real-time with automatic calculations',
      'Visualize grade trends with beautiful charts',
      'Predict future grades based on current performance',
      'Get personalized recommendations for improvement'
    ]
  },
  {
    icon: Calendar,
    title: 'Unified Calendar',
    description: 'All assignments, exams, and events in one beautiful timeline view.',
    color: 'bg-emerald-500',
    available: true,
    details: [
      'See all your assignments and events in one place',
      'Color-coded by course for easy identification',
      'Smart reminders before important deadlines',
      'Sync with your favorite calendar apps'
    ]
  },
  {
    icon: FileText,
    title: 'Smart Notes',
    description: 'Integrated note-taking with automatic course linking and search.',
    color: 'bg-indigo-500',
    available: true,
    details: [
      'Rich text editor with markdown support',
      'Automatic course and assignment linking',
      'Full-text search across all your notes',
      'Organize with tags and folders'
    ]
  },
  {
    icon: Layers,
    title: 'Custom Workflows',
    description: 'Automate repetitive tasks with personalized academic workflows.',
    color: 'bg-cyan-500',
    available: true,
    details: [
      'Create custom automation rules for common tasks',
      'Set up smart folders that auto-organize your work',
      'Build study routines with automated reminders',
      'Personalize your dashboard layout and widgets'
    ]
  },
  {
    icon: Shield,
    title: 'Enterprise Security',
    description: 'Bank-level encryption and privacy protection for all your data.',
    color: 'bg-slate-600',
    available: true,
    details: [
      'End-to-end encryption for all your academic data',
      'SOC 2 compliant infrastructure',
      'Two-factor authentication support',
      'Regular security audits and updates'
    ]
  },
  {
    icon: Bell,
    title: 'Smart Notifications',
    description: 'AI-powered alerts that learn your schedule and priorities. Never miss what matters.',
    color: 'bg-blue-500',
    available: false,
    details: [
      'AI learns your study patterns and preferences',
      'Intelligent notification timing based on your schedule',
      'Priority-based alerts for urgent deadlines',
      'Customize notification channels (email, SMS, push)'
    ]
  },
  {
    icon: Users,
    title: 'Study Groups',
    description: 'Find classmates, form groups, and collaborate seamlessly.',
    color: 'bg-rose-500',
    available: false,
    details: [
      'Find and connect with classmates in your courses',
      'Create study groups with shared resources',
      'Collaborative note-taking and document sharing',
      'Group chat and video calls integrated'
    ]
  },
  {
    icon: Award,
    title: 'Achievement System',
    description: 'Gamified progress tracking to keep you motivated and engaged.',
    color: 'bg-yellow-500',
    available: false,
    details: [
      'Earn badges for completing tasks and reaching goals',
      'Track streaks for consistent study habits',
      'Compete with friends on leaderboards',
      'Unlock new features and customizations'
    ]
  }
];

const AI_TOOLS_DATA = [
  {
    icon: Brain,
    title: 'AI Analytics',
    description: 'Get comprehensive analysis of your academic performance with personalized GPA improvement roadmaps.',
    color: 'bg-blue-500',
    details: [
      'Deep analysis of your academic performance patterns',
      'Personalized study recommendations based on your learning style',
      'Predict future grades and identify areas for improvement',
      'Compare your progress with similar successful students'
    ]
  },
  {
    icon: Mic,
    title: 'Lecture Summarizer',
    description: 'Upload audio/video lectures and get AI-generated notes, summaries, and study questions instantly.',
    color: 'bg-blue-500',
    details: [
      'Transcribe lectures with high accuracy',
      'Generate concise summaries highlighting key points',
      'Create study questions from lecture content',
      'Identify and define important terms automatically'
    ]
  },
  {
    icon: FileSearch,
    title: 'Document Analyzer',
    description: 'Analyze assignments, readings, and notes with AI to extract key concepts and create study materials.',
    color: 'bg-emerald-500',
    details: [
      'Extract key concepts from dense readings',
      'Generate study guides from your documents',
      'Identify relationships between different concepts',
      'Create visual mind maps automatically'
    ]
  },
  {
    icon: PenTool,
    title: 'Study Guide Maker',
    description: 'Generate comprehensive study guides from your course materials using advanced AI processing.',
    color: 'bg-orange-500',
    details: [
      'Combine notes, readings, and lectures into unified guides',
      'Organize information by topic and importance',
      'Include practice questions and exercises',
      'Export in multiple formats (PDF, Word, etc.)'
    ]
  },
  {
    icon: Lightbulb,
    title: 'Practice Quiz Generator',
    description: 'Create custom practice quizzes from your notes and readings to test your knowledge.',
    color: 'bg-amber-500',
    details: [
      'Generate multiple choice, true/false, and short answer questions',
      'Adjust difficulty levels to match your needs',
      'Get instant feedback with detailed explanations',
      'Track your quiz performance over time'
    ]
  },
  {
    icon: Calculator,
    title: 'Graphing Calculator',
    description: 'Advanced mathematical computations and visualizations integrated with your coursework.',
    color: 'bg-indigo-500',
    details: [
      'Solve complex equations step-by-step',
      'Graph functions in 2D and 3D',
      'Save calculations to your course notes',
      'Access a library of mathematical formulas'
    ]
  },
  {
    icon: BookText,
    title: 'Smart Flashcards',
    description: 'AI-generated flashcards from your study materials with spaced repetition algorithms.',
    color: 'bg-rose-500',
    details: [
      'Automatically create flashcards from your notes',
      'Spaced repetition algorithm optimizes review timing',
      'Track mastery levels for each card',
      'Study on any device with seamless sync'
    ]
  },
  {
    icon: Scan,
    title: 'OCR Scanner',
    description: 'Scan handwritten notes and printed documents into searchable, editable text.',
    color: 'bg-teal-500',
    details: [
      'Convert handwritten notes to digital text',
      'Preserve formatting and structure',
      'Search across scanned documents',
      'Export to various formats'
    ]
  },
  {
    icon: GraduationCap,
    title: 'Grade Predictor',
    description: 'AI-powered grade predictions and improvement strategies based on your performance patterns.',
    color: 'bg-green-500',
    details: [
      'Predict final grades based on current performance',
      'Simulate "what-if" scenarios for upcoming assignments',
      'Get strategic advice on where to focus your efforts',
      'Track prediction accuracy over time'
    ]
  },
  {
    icon: Search,
    title: 'Semantic Search',
    description: 'Find information across all your course materials using natural language queries.',
    color: 'bg-purple-500',
    details: [
      'Search using natural language, not just keywords',
      'Find concepts even when worded differently',
      'Search across notes, assignments, and resources',
      'Get relevant results ranked by importance'
    ]
  },
  {
    icon: Wand2,
    title: 'Citation Generator',
    description: 'Generate perfectly formatted citations in APA, MLA, Chicago, and more styles automatically.',
    color: 'bg-pink-500',
    details: [
      'Support for all major citation styles',
      'Automatic source detection and formatting',
      'Build and manage bibliographies',
      'Check for citation errors and inconsistencies'
    ]
  },
  {
    icon: BookOpen,
    title: 'Deep Research',
    description: 'AI-assisted research that finds relevant sources and generates comprehensive summaries.',
    color: 'bg-sky-500',
    details: [
      'Find relevant academic sources automatically',
      'Generate literature review summaries',
      'Identify key themes across multiple papers',
      'Export organized research notes'
    ]
  }
];

const GlideLandingPage = () => {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuClosing, setMobileMenuClosing] = useState(false);
  const [billingInterval, setBillingInterval] = useState('month');
  const skipScrollRestore = useRef(false);
  const savedScrollY = useRef(0);

  // Function to close mobile menu with animation
  const closeMobileMenu = () => {
    setMobileMenuClosing(true);
    setTimeout(() => {
      setMobileMenuOpen(false);
      setMobileMenuClosing(false);
    }, 300); // Match animation duration
  };

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      savedScrollY.current = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY.current}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.overflow = '';

      // Only restore scroll position if we didn't navigate to a section
      if (!skipScrollRestore.current && savedScrollY.current > 0) {
        window.scrollTo(0, savedScrollY.current);
      }
      skipScrollRestore.current = false;
    }
    return () => {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const [selectedFeature, setSelectedFeature] = useState(null);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [previewView, setPreviewView] = useState('class'); // 'class', 'calendar', 'assignment', 'planning', or 'ai-tools'
  const [showDemoHint, setShowDemoHint] = useState(false);
  const [demoHintDismissed, setDemoHintDismissed] = useState(false);
  const [classViewTab, setClassViewTab] = useState('assignments'); // 'assignments', 'tests', 'discussions', 'news', 'materials'
  const [assignmentTab, setAssignmentTab] = useState('description'); // 'description', 'draft', 'submission', 'feedback'

  // Planning demo state
  const [planningState, setPlanningState] = useState('empty'); // 'empty', 'generating', 'complete'
  const [planProgress, setPlanProgress] = useState(0);
  const [planMessage, setPlanMessage] = useState('');
  const [completedTasks, setCompletedTasks] = useState(new Set());
  const [expandedDays, setExpandedDays] = useState(new Set()); // Start collapsed

  // Toggle task completion (only for Monday tasks)
  const toggleTaskComplete = (taskId) => {
    if (!taskId.startsWith('mon-')) return; // Only Monday tasks are interactive
    setCompletedTasks(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
      }
      return newSet;
    });
  };

  // Toggle day expansion (only Monday is interactive)
  const toggleDayExpanded = (day) => {
    if (day !== 'Monday') return; // Only Monday is expandable
    setExpandedDays(prev => {
      const newSet = new Set(prev);
      if (newSet.has(day)) {
        newSet.delete(day);
      } else {
        newSet.add(day);
      }
      return newSet;
    });
  };

  // Handler for generating plan demo
  const handleGeneratePlanDemo = () => {
    setPlanningState('generating');
    setPlanProgress(0);
    setPlanMessage('Getting started...');

    const progressSteps = [
      { progress: 5, message: 'Analyzing your assignments...', delay: 400 },
      { progress: 15, message: 'Reviewing your schedule...', delay: 600 },
      { progress: 25, message: 'AI is processing your workload...', delay: 800 },
      { progress: 40, message: 'Generating task recommendations...', delay: 700 },
      { progress: 55, message: 'Optimizing daily workload...', delay: 900 },
      { progress: 70, message: 'Balancing weekly priorities...', delay: 800 },
      { progress: 85, message: 'Finalizing your study plan...', delay: 600 },
      { progress: 95, message: 'Almost ready...', delay: 400 },
      { progress: 100, message: 'Plan generated!', delay: 300 }
    ];

    let currentStep = 0;
    let totalDelay = 0;

    progressSteps.forEach((step) => {
      totalDelay += step.delay;
      setTimeout(() => {
        setPlanProgress(step.progress);
        setPlanMessage(step.message);
        currentStep++;

        if (currentStep === progressSteps.length) {
          setTimeout(() => {
            setPlanningState('complete');
          }, 500);
        }
      }, totalDelay);
    });
  };

  // Lecture Summarizer demo state
  const [summarizerState, setSummarizerState] = useState('empty'); // 'empty', 'processing', 'complete'
  const [summarizerProgress, setSummarizerProgress] = useState(0);
  const [highlightedSentences, setHighlightedSentences] = useState(new Set());
  const [summaryPoints, setSummaryPoints] = useState([]);

  // Mock lecture transcript
  const lectureTranscript = [
    { id: 1, text: "Today we're going to discuss the fundamentals of machine learning.", isKey: true },
    { id: 2, text: "Machine learning is a subset of artificial intelligence that enables systems to learn from data.", isKey: true },
    { id: 3, text: "There are three main types of machine learning: supervised, unsupervised, and reinforcement learning.", isKey: true },
    { id: 4, text: "In supervised learning, we train models using labeled data to make predictions.", isKey: true },
    { id: 5, text: "For example, if we want to classify emails as spam or not spam, we need examples of both.", isKey: false },
    { id: 6, text: "Unsupervised learning finds patterns in data without predefined labels.", isKey: true },
    { id: 7, text: "Clustering is a common unsupervised technique used for grouping similar items.", isKey: false },
    { id: 8, text: "Reinforcement learning involves an agent learning through trial and error.", isKey: true },
    { id: 9, text: "The agent receives rewards or penalties based on its actions in an environment.", isKey: false },
    { id: 10, text: "Understanding these fundamentals is crucial for applying ML to real-world problems.", isKey: true }
  ];

  // Summary points that will appear progressively
  const fullSummaryPoints = [
    "Machine learning is a subset of AI that learns from data",
    "Three types: supervised, unsupervised, and reinforcement learning",
    "Supervised learning uses labeled data for predictions",
    "Unsupervised learning discovers patterns without labels",
    "Reinforcement learning uses rewards/penalties for learning"
  ];

  // Handler for starting the summarizer demo
  const handleStartSummarizer = () => {
    setSummarizerState('processing');
    setSummarizerProgress(0);
    setHighlightedSentences(new Set());
    setSummaryPoints([]);

    // Highlight sentences progressively
    const keySentences = lectureTranscript.filter(s => s.isKey).map(s => s.id);
    let highlightIndex = 0;
    let summaryIndex = 0;

    const highlightInterval = setInterval(() => {
      if (highlightIndex < keySentences.length) {
        setHighlightedSentences(prev => new Set([...prev, keySentences[highlightIndex]]));
        setSummarizerProgress(Math.round(((highlightIndex + 1) / keySentences.length) * 60));
        highlightIndex++;
      } else {
        clearInterval(highlightInterval);

        // Start adding summary points
        const summaryInterval = setInterval(() => {
          if (summaryIndex < fullSummaryPoints.length) {
            setSummaryPoints(prev => [...prev, fullSummaryPoints[summaryIndex]]);
            setSummarizerProgress(60 + Math.round(((summaryIndex + 1) / fullSummaryPoints.length) * 40));
            summaryIndex++;
          } else {
            clearInterval(summaryInterval);
            setTimeout(() => {
              setSummarizerState('complete');
            }, 300);
          }
        }, 400);
      }
    }, 500);
  };

  // Refs for animations
  const containerRef = useRef(null);
  const lenisRef = useRef(null);
  const navRef = useRef(null);
  const interfaceSectionRef = useRef(null);
  const text1Ref = useRef(null);
  const text2Ref = useRef(null);
  const text3Ref = useRef(null);
  const text4Ref = useRef(null);
  const interfacePreviewRef = useRef(null);

  useEffect(() => {
    setMounted(true);

    // Enable scrollbar on landing page
    document.documentElement.classList.remove('hide-scrollbar');
    document.documentElement.classList.add('show-scrollbar');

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

      // Lenis animation frame
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);

      // GSAP ScrollTrigger integration with Lenis
      lenis.on('scroll', ScrollTrigger.update);

      gsap.ticker.lagSmoothing(0);

      // Update scrolled state
      lenis.on('scroll', ({ scroll }) => {
        setScrolled(scroll > 20);
      });
    } else {
      // Mobile: use regular scroll event
      const handleScroll = () => {
        setScrolled(window.scrollY > 20);
      };
      window.addEventListener('scroll', handleScroll);

      return () => {
        window.removeEventListener('scroll', handleScroll);
      };
    }

    // Debug scroll
    ScrollTrigger.addEventListener('refresh', () => console.log('ScrollTrigger refreshed'));

    return () => {
      if (lenis) {
        lenis.destroy();
      }
      ScrollTrigger.getAll().forEach(st => st.kill());
      // Restore default scrollbar setting when leaving landing page
      document.documentElement.classList.remove('show-scrollbar');
    };
  }, []);

  // Interface staged scroll animation - multi-text sequence
  useEffect(() => {
    if (!interfaceSectionRef.current || !text1Ref.current || !text2Ref.current || !text3Ref.current || !text4Ref.current || !interfacePreviewRef.current || !navRef.current) return;

    const timer = setTimeout(() => {
      const ctx = gsap.context(() => {
        // Set initial state for preview - hidden below viewport
        gsap.set(interfacePreviewRef.current, { y: '100vh', opacity: 0 });

        // Main timeline for all text animations
        const mainTl = gsap.timeline({
          scrollTrigger: {
            trigger: interfaceSectionRef.current,
            start: 'top 50%',
            end: 'top -350%',
            scrub: 1,
          }
        });

        // Text 1: "We took everything on Canvas" - fade in, hold, fade out
        mainTl
          .to(text1Ref.current,
            { opacity: 1, duration: 0.15, ease: 'power2.out' }
          )
          .to(text1Ref.current,
            { opacity: 1, duration: 0.05 }
          )
          .to(text1Ref.current,
            { opacity: 0, duration: 0.15, ease: 'power2.in' }
          )
          // Text 2: "Stripped it down to its skeleton"
          .to(text2Ref.current,
            { opacity: 1, duration: 0.15, ease: 'power2.out' }
          )
          .to(text2Ref.current,
            { opacity: 1, duration: 0.05 }
          )
          .to(text2Ref.current,
            { opacity: 0, duration: 0.15, ease: 'power2.in' }
          )
          // Text 3: "And rebuilt it from the ground up"
          .to(text3Ref.current,
            { opacity: 1, duration: 0.15, ease: 'power2.out' }
          )
          .to(text3Ref.current,
            { opacity: 1, duration: 0.05 }
          )
          .to(text3Ref.current,
            { opacity: 0, duration: 0.15, ease: 'power2.in' }
          )
          // Text 4: "For the modern unified experience"
          .to(text4Ref.current,
            { opacity: 1, duration: 0.15, ease: 'power2.out' }
          )
          .to(text4Ref.current,
            { opacity: 1, duration: 0.05 }
          )
          .to(text4Ref.current,
            { opacity: 0, duration: 0.15, ease: 'power2.in' }
          )
          // Hide nav bar as preview appears
          .to(navRef.current,
            { opacity: 0, pointerEvents: 'none', duration: 0.2, ease: 'power2.in' },
            '<'
          )
          // Preview slides up from below - slower and smoother
          .to(interfacePreviewRef.current,
            { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' },
            '<'
          )
          // Longer hold on demo before nav reappears
          .to({}, { duration: 0.4 })
          // Show nav bar again after demo
          .to(navRef.current,
            { opacity: 1, pointerEvents: 'auto', duration: 0.1, ease: 'power2.out' }
          );

        // Also show nav when scrolling back up to the top
        ScrollTrigger.create({
          trigger: interfaceSectionRef.current,
          start: 'top 60%',
          end: 'top 40%',
          onEnter: () => {
            // Nav will be hidden by main timeline
          },
          onLeaveBack: () => {
            gsap.to(navRef.current, { opacity: 1, pointerEvents: 'auto', duration: 0.3, ease: 'power2.out' });
          }
        });

      }, interfaceSectionRef);

      return () => ctx.revert();
    }, 100);

    return () => clearTimeout(timer);
  }, [mounted]);

  // Show demo hint when demo section is in view
  useEffect(() => {
    if (!mounted || demoHintDismissed) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !demoHintDismissed) {
            // Delay showing hint so demo has time to appear
            setTimeout(() => setShowDemoHint(true), 1500);
          }
        });
      },
      { threshold: 0.3 }
    );

    const demoSection = document.getElementById('demo-preview');
    if (demoSection) {
      observer.observe(demoSection);
    }

    return () => observer.disconnect();
  }, [mounted, demoHintDismissed]);

  const handleGetStarted = () => {
    router.push('/register');
  };

  const handleSignIn = () => {
    router.push('/login');
  };

  const smoothScrollTo = (sectionId) => {
    const section = document.getElementById(sectionId);
    if (section) {
      // If menu is open, close it and skip scroll restoration
      if (mobileMenuOpen) {
        skipScrollRestore.current = true;

        // Reset body styles first so scroll can work
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.overflow = '';

        // Close menu with animation
        setMobileMenuClosing(true);
        setTimeout(() => {
          setMobileMenuOpen(false);
          setMobileMenuClosing(false);
        }, 300);
      }

      // Special handling for demo-preview since it's sticky inside a tall section
      if (sectionId === 'demo-preview') {
        const featuresSection = document.getElementById('features');
        if (featuresSection) {
          const sectionTop = featuresSection.offsetTop;
          const sectionHeight = featuresSection.offsetHeight;
          // Scroll to 65% into the section - past all text animations, demo fully visible
          const targetScroll = sectionTop + (sectionHeight * 0.65);
          window.scrollTo({ top: targetScroll, behavior: 'smooth' });
          return;
        }
      }

      // Scroll to section
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
      <div ref={containerRef} className="min-h-screen flex flex-col bg-[var(--background)]">
        {/* Navigation */}
        <nav ref={navRef} className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${mounted && scrolled ? 'bg-[var(--nav-bg)]/80 backdrop-blur-xl' : 'bg-transparent'} ${headerVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-20">
              <div className="flex items-center">
                <button
                  onClick={() => smoothScrollTo('hero')}
                  className="flex items-center cursor-pointer"
                >
                  <div className="text-2xl font-bold text-[var(--text-primary)]">Glide</div>
                </button>
              </div>
              <div className="hidden md:flex items-center space-x-8">
                <button onClick={() => smoothScrollTo('demo-preview')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors font-medium">Features</button>
                <button onClick={() => smoothScrollTo('pricing')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors font-medium">Pricing</button>
                <button
                  onClick={handleSignIn}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors"
                  aria-label="Sign In"
                >
                  Sign In
                </button>
                <button
                  onClick={handleGetStarted}
                  className="bg-[var(--blue-accent)] hover:bg-[var(--blue-accent-hover)] text-white px-6 py-3 rounded-full font-semibold transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
                  aria-label="Get Started Free"
                >
                  Get Started Free
                </button>
              </div>
              <div className="md:hidden flex items-center">
                <button
                  onClick={() => mobileMenuOpen ? closeMobileMenu() : setMobileMenuOpen(true)}
                  className="mobile-menu-btn text-[var(--text-primary)]"
                  aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                >
                  <div className={`hamburger-icon ${mobileMenuOpen && !mobileMenuClosing ? 'open' : ''}`}>
                    <span className="hamburger-line"></span>
                    <span className="hamburger-line"></span>
                    <span className="hamburger-line"></span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </nav>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-[60] md:hidden">
            {/* Backdrop */}
            <div
              className={`absolute inset-0 bg-black/40 ${mobileMenuClosing ? 'animate-fadeOut' : 'mobile-menu-backdrop'}`}
              onClick={closeMobileMenu}
            />
            {/* Menu Panel - Slides in from right */}
            <div className={`absolute top-0 right-0 bottom-0 w-[85%] max-w-sm bg-[var(--background)] shadow-2xl ${mobileMenuClosing ? 'mobile-menu-panel-exit' : 'mobile-menu-panel'}`}>
              {/* Menu Header */}
              <div className="flex items-center justify-between h-20 px-6 border-b border-[var(--nav-border)]">
                <div className="text-xl font-bold text-[var(--text-primary)]">Menu</div>
                <button
                  onClick={closeMobileMenu}
                  className="mobile-menu-btn text-[var(--text-primary)]"
                  aria-label="Close menu"
                >
                  <div className={`hamburger-icon ${!mobileMenuClosing ? 'open' : ''}`}>
                    <span className="hamburger-line"></span>
                    <span className="hamburger-line"></span>
                    <span className="hamburger-line"></span>
                  </div>
                </button>
              </div>

              {/* Menu Items */}
              <div className="px-4 py-6 space-y-2">
                <button
                  onClick={() => smoothScrollTo('demo-preview')}
                  className="mobile-menu-link mobile-menu-item mobile-menu-item-1 block w-full text-left px-4 py-4 text-[var(--text-primary)] hover:bg-[var(--nav-hover)] rounded-xl font-medium text-lg"
                >
                  <span className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-[var(--glide-blue)]" />
                    Features
                  </span>
                </button>
                <button
                  onClick={() => smoothScrollTo('pricing')}
                  className="mobile-menu-link mobile-menu-item mobile-menu-item-2 block w-full text-left px-4 py-4 text-[var(--text-primary)] hover:bg-[var(--nav-hover)] rounded-xl font-medium text-lg"
                >
                  <span className="flex items-center gap-3">
                    <Layers className="w-5 h-5 text-[var(--glide-blue)]" />
                    Pricing
                  </span>
                </button>

                {/* Divider */}
                <div className="mobile-menu-item mobile-menu-item-3 my-4 border-t border-[var(--nav-border)]"></div>

                <button
                  onClick={() => {
                    closeMobileMenu();
                    handleSignIn();
                  }}
                  className="mobile-menu-link mobile-menu-item mobile-menu-item-3 block w-full text-left px-4 py-4 text-[var(--text-secondary)] hover:bg-[var(--nav-hover)] rounded-xl font-medium text-lg"
                >
                  Sign In
                </button>

                <button
                  onClick={() => {
                    closeMobileMenu();
                    handleGetStarted();
                  }}
                  className="mobile-menu-item mobile-menu-item-4 block w-full bg-[var(--blue-accent)] hover:bg-[var(--blue-accent-hover)] text-white px-6 py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] mt-4"
                >
                  <span className="flex items-center justify-center gap-2">
                    Get Started Free
                    <ArrowRight className="w-5 h-5" />
                  </span>
                </button>
              </div>

              {/* Bottom branding */}
              <div className="absolute bottom-8 left-0 right-0 px-6">
                <div className="mobile-menu-item mobile-menu-item-6 text-center text-sm text-[var(--text-tertiary)]">
                  Powered by <span className="font-semibold text-[var(--glide-blue)]">Glide</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section id="hero" className="relative pt-32 pb-20 px-4 overflow-hidden">
          <div className="max-w-7xl mx-auto relative z-10">
            <div className="text-center mb-16">
 

              <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
                <span className="text-[var(--text-primary)]">Stop Surviving.</span>
                <br />
                <span className="text-[var(--text-primary)]">Start Dominating.</span>
              </h1>

              <p className="text-xl md:text-2xl text-[var(--text-secondary)] mb-6 max-w-3xl mx-auto leading-relaxed">
                The Canvas companion that turns chaos into control.
              </p>

              <div className="flex justify-center mb-8">
                <button
                  onClick={handleGetStarted}
                  className="group relative px-8 py-4 bg-[var(--blue-accent)] hover:bg-[var(--blue-accent-hover)] text-white rounded-full font-semibold text-lg transition-all transform hover:scale-105 shadow-xl hover:shadow-2xl overflow-hidden cursor-pointer"
                  aria-label="Start Free"
                >
                  <span className="relative z-10 flex items-center justify-center">
                    Start Free
                    <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </button>
              </div>

            </div>
            {/* Interactive Dashboard Preview - Integrated into Hero */}
            <div className="mt-8 relative md:perspective-[2000px]">
              {/* Glow effect behind the dashboard */}
              <div className="absolute inset-0 bg-gradient-to-b from-blue-500/20 via-blue-400/10 to-transparent blur-3xl transform scale-110 -z-10" />

              {/* Floating decorative elements - hidden on mobile */}
              <div className="hidden md:block absolute -top-4 -left-4 w-24 h-24 bg-gradient-to-br from-blue-400/30 to-blue-300/30 rounded-full blur-2xl animate-pulse" />
              <div className="hidden md:block absolute -bottom-8 -right-8 w-32 h-32 bg-gradient-to-br from-amber-400/20 to-orange-400/20 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />

              <div
                className="bg-[var(--nav-bg)]/80 backdrop-blur-xl p-1 md:p-2 rounded-2xl shadow-xl md:shadow-2xl md:border md:border-[var(--nav-border)] max-w-6xl mx-auto transition-transform duration-500 md:hover:scale-[1.02] dashboard-3d-effect"
              >
                <div className="bg-[var(--muted)] rounded-xl p-3 md:p-6">
                  {/* Current Courses Section - Full Width */}
                  <div className="bg-[#f9fafb] p-4 md:p-10 rounded-lg md:border md:border-[var(--border)] shadow-lg mb-4 md:mb-6">
                    <div className="flex justify-between items-center mb-4 md:mb-6">
                      <h3 className="text-xl md:text-3xl font-bold text-[var(--primary-color)]">Current Courses</h3>
                      <button className="flex items-center px-3 py-1.5 rounded-md bg-[var(--glide-blue-10)] text-[var(--glide-blue)] text-sm font-medium">
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        Refresh
                      </button>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4">
                      {[
                        { name: 'Introduction to Psychology (PSY-101)', bgColor: '#E0EFFF', grade: 92 },
                        { name: 'Calculus II (MATH-152)', bgColor: '#EDE9FE', grade: 87 },
                        { name: 'Organic Chemistry (CHEM-201)', bgColor: '#DCFCE7', grade: 78 },
                        { name: 'English Composition (ENG-102)', bgColor: '#FEF3C7', grade: 94 }
                      ].map((course, index) => {
                        const textColor = darkenColor(course.bgColor, 60);
                        return (
                          <div
                            key={index}
                            className="rounded-2xl p-3 md:p-4 shadow-md hover:shadow-lg transition-all relative min-h-[8rem] md:min-h-[10rem]"
                            style={{ backgroundColor: course.bgColor }}
                          >
                            {/* Settings icon */}
                            <div className="absolute top-3 right-3">
                              <svg className="w-5 h-5 opacity-50" style={{ color: textColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              </svg>
                            </div>
                            {/* Centered course name - centered in the space between settings icon and progress bar */}
                            <div className="absolute inset-x-0 top-5 md:top-6 bottom-5 md:bottom-6 flex items-center justify-center px-2 md:px-4">
                              <h4 className="font-bold text-xs md:text-lg text-center leading-tight" style={{ color: textColor }}>
                                {course.name}
                              </h4>
                            </div>
                            {/* Progress bar at bottom */}
                            <div className="absolute bottom-4 left-4 right-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1.5 bg-[var(--muted)]/50 rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${course.grade}%`, backgroundColor: textColor }}
                                  />
                                </div>
                                <span className="text-sm font-bold" style={{ color: textColor }}>{course.grade}%</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {/* Floating add button */}
                    <div className="flex justify-end mt-4 md:mt-6">
                      <div className="w-12 h-12 bg-[var(--glide-blue)] rounded-full flex items-center justify-center shadow-lg">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      </div>
                    </div>
                  </div>

                  {/* Upcoming Assignments and Announcements - Side by Side */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
                    {/* Upcoming Assignments Section */}
                    <div className="bg-[var(--card)] p-3 md:p-4 rounded-xl md:border md:border-[var(--border)] shadow-sm">
                      <h3 className="text-base font-semibold text-[var(--text-primary)] mb-3">Upcoming Assignments</h3>
                      <div className="space-y-1">
                        {[
                          { name: 'Problem Set 5', course: 'Calculus II', due: 'Today', urgent: true },
                          { name: 'Research Paper Draft', course: 'Academic Writing', due: 'Tomorrow', urgent: true },
                          { name: 'Lab Report', course: 'Physics I', due: '3d', urgent: false },
                          { name: 'Chapter 8 Quiz', course: 'Biology 101', due: 'Dec 5', urgent: false, isQuiz: true }
                        ].map((assignment, index) => (
                          <div key={index} className="flex items-center py-2 px-2 hover:bg-[var(--muted)] rounded-lg transition-colors">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center mr-2.5 flex-shrink-0 ${
                              assignment.isQuiz ? 'bg-purple-50' : 'bg-[var(--muted)]'
                            }`}>
                              <FileText className={`w-3.5 h-3.5 ${
                                assignment.isQuiz ? 'text-purple-600' : 'text-[var(--text-secondary)]'
                              }`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">{assignment.name}</p>
                              <p className="text-xs text-[var(--text-secondary)] truncate">{assignment.course}</p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ml-2 flex-shrink-0 ${
                              assignment.urgent ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-[var(--muted)] text-[var(--text-primary)] border border-gray-100'
                            }`}>
                              {assignment.due}
                            </span>
                          </div>
                        ))}
                      </div>
                      <button className="w-full mt-2 py-2 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg text-xs font-medium hover:bg-[var(--muted)] transition-colors">
                        View All Assignments
                      </button>
                    </div>

                    {/* Announcements Section */}
                    <div className="bg-[var(--card)] p-3 md:p-4 rounded-xl md:border md:border-[var(--border)] shadow-sm">
                      <h3 className="text-base font-semibold text-[var(--text-primary)] mb-3">Announcements</h3>
                      <div className="space-y-1">
                        {[
                          { title: 'Midterm Review Session', course: 'Calculus II', time: '2h ago' },
                          { title: 'Guest Lecture Tomorrow', course: 'Psychology', time: '5h ago' },
                          { title: 'Lab Hours Changed', course: 'Physics I', time: '1d ago' },
                          { title: 'Essay Guidelines Updated', course: 'Academic Writing', time: '2d ago' }
                        ].map((announcement, index) => (
                          <div key={index} className="flex items-center py-2 px-2 hover:bg-[var(--muted)] rounded-lg transition-colors">
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center mr-2.5 flex-shrink-0 bg-blue-50">
                              <Bell className="w-3.5 h-3.5 text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">{announcement.title}</p>
                              <p className="text-xs text-[var(--text-secondary)] truncate">{announcement.course}</p>
                            </div>
                            <span className="text-xs text-[var(--text-secondary)] ml-2 flex-shrink-0">
                              {announcement.time}
                            </span>
                          </div>
                        ))}
                      </div>
                      <button className="w-full mt-2 py-2 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg text-xs font-medium hover:bg-[var(--muted)] transition-colors">
                        View All Announcements
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Smooth gradient fade to next section - positioned at bottom of hero */}
          <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-b from-transparent to-white pointer-events-none z-10" />

        </section>

        {/* Unified Interface Section */}
        <section ref={interfaceSectionRef} id="features" className="bg-[var(--card)] relative" style={{ minHeight: '500vh' }}>
          {/* All text in ONE sticky container - text fades in/out in place */}
          <div className="sticky top-0 h-screen flex items-center justify-center pointer-events-none z-20">
            {/* Text 1: We took everything on Canvas */}
            <div ref={text1Ref} className="absolute inset-0 flex items-center justify-center opacity-0">
              <div className="text-center px-4">
                <h2 className="text-4xl md:text-6xl font-bold text-[var(--text-primary)]">
                  We took everything on Canvas
                </h2>
              </div>
            </div>

            {/* Text 2: Stripped it down to its skeleton */}
            <div ref={text2Ref} className="absolute inset-0 flex items-center justify-center opacity-0">
              <div className="text-center px-4">
                <h2 className="text-4xl md:text-6xl font-bold text-[var(--text-primary)]">
                  Stripped it down to its skeleton
                </h2>
              </div>
            </div>

            {/* Text 3: And rebuilt it from the ground up */}
            <div ref={text3Ref} className="absolute inset-0 flex items-center justify-center opacity-0">
              <div className="text-center px-4">
                <h2 className="text-4xl md:text-6xl font-bold text-[var(--text-primary)]">
                  And rebuilt it from the ground up
                </h2>
              </div>
            </div>

            {/* Text 4: For the modern unified experience */}
            <div ref={text4Ref} className="absolute inset-0 flex items-center justify-center opacity-0">
              <div className="text-center px-4">
                <h2 className="text-4xl md:text-6xl font-bold text-[var(--text-primary)]">
                  For the modern unified experience
                </h2>
              </div>
            </div>
          </div>

          {/* Interactive Interface Preview - slides up after all text */}
          <div id="demo-preview" ref={interfacePreviewRef} className="sticky top-1/2 -translate-y-1/2 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 z-30">
            {/* Demo Hint Tooltip - above container on both mobile and desktop */}
            {showDemoHint && !demoHintDismissed && (
              <div className="demo-hint-slide mb-3 z-50 flex justify-start md:justify-end">
                <div className="bg-[var(--glide-blue)] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 max-w-xs sm:max-w-sm">
                  <div className="w-3 h-3 rounded-full bg-[var(--card)]/80 animate-pulse flex-shrink-0" />
                  <p className="text-sm font-medium">Elements that glow blue are interactive - try clicking them!</p>
                  <button
                    onClick={() => {
                      setShowDemoHint(false);
                      setDemoHintDismissed(true);
                    }}
                    className="flex-shrink-0 p-1 hover:bg-[var(--card)]/20 rounded-full transition-colors"
                    aria-label="Dismiss hint"
                  >
                    <CloseIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Mobile View Selector - Outside demo container */}
            <div className="md:hidden mb-3 flex justify-center">
              <div className="inline-flex bg-[var(--muted)] rounded-full p-1 gap-1">
                <button
                  onClick={() => setPreviewView('class')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${previewView === 'class' ? 'bg-[var(--card)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                >
                  Class
                </button>
                <button
                  onClick={() => setPreviewView('assignment')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${previewView === 'assignment' ? 'bg-[var(--card)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                >
                  Assignment
                </button>
                <button
                  onClick={() => setPreviewView('calendar')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${previewView === 'calendar' ? 'bg-[var(--card)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                >
                  Calendar
                </button>
                <button
                  onClick={() => setPreviewView('planning')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${previewView === 'planning' ? 'bg-[var(--card)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                >
                  Planning
                </button>
                <button
                  onClick={() => setPreviewView('ai-tools')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${previewView === 'ai-tools' ? 'bg-[var(--card)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                >
                  AI
                </button>
              </div>
            </div>
            <div className="bg-[var(--card)]/90 backdrop-blur-xl p-2 rounded-2xl shadow-2xl border border-[var(--border)] relative">
              <div className="bg-[var(--card)] rounded-xl overflow-hidden flex flex-col md:flex-row relative" style={{ height: '75vh', minHeight: '500px' }}>
                {/* Sidebar - Hidden on mobile */}
                <div className="hidden md:flex w-64 bg-[var(--card)] border-r border-[var(--border)] flex-col flex-shrink-0">
                  {/* Sidebar Header */}
                  <div className="p-4 border-b border-gray-100">
                    <div className="text-xl font-bold text-[var(--glide-blue)]">Glide</div>
                  </div>

                  {/* Navigation Items */}
                  <nav className="flex-1 p-3 space-y-1">
                    <button
                      onClick={() => setPreviewView('class')}
                      className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer demo-snake-sequential demo-snake-delay-1 ${previewView === 'class' ? 'bg-blue-50 text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'}`}
                    >
                      <BookOpen className="w-5 h-5 mr-3" />
                      Class View
                    </button>
                    <button
                      onClick={() => setPreviewView('assignment')}
                      className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer demo-snake-sequential demo-snake-delay-2 ${previewView === 'assignment' ? 'bg-blue-50 text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'}`}
                    >
                      <FileText className="w-5 h-5 mr-3" />
                      Assignment View
                    </button>
                    <button
                      onClick={() => setPreviewView('calendar')}
                      className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer demo-snake-sequential demo-snake-delay-3 ${previewView === 'calendar' ? 'bg-blue-50 text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'}`}
                    >
                      <Calendar className="w-5 h-5 mr-3" />
                      Calendar View
                    </button>
                    <button
                      onClick={() => setPreviewView('planning')}
                      className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer demo-snake-sequential demo-snake-delay-4 ${previewView === 'planning' ? 'bg-blue-50 text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'}`}
                    >
                      <BarChart3 className="w-5 h-5 mr-3" />
                      Planning
                    </button>
                    <button
                      onClick={() => setPreviewView('ai-tools')}
                      className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors cursor-pointer demo-snake-sequential demo-snake-delay-5 ${previewView === 'ai-tools' ? 'bg-blue-50 text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'}`}
                    >
                      <Brain className="w-5 h-5 mr-3" />
                      AI Tools
                    </button>
                  </nav>

                  {/* Sidebar Footer */}
                  <div className="p-3 border-t border-gray-100">
                    <div className="flex items-center px-3 py-2">
                      <div className="w-8 h-8 rounded-full bg-[var(--glide-blue)] flex items-center justify-center text-white text-sm font-medium">
                        AK
                      </div>
                      <div className="ml-3">
                        <p className="text-sm font-medium text-[var(--text-primary)]">Alex Kim</p>
                        <p className="text-xs text-[var(--text-secondary)]">Student</p>
                      </div>
                    </div>
                  </div>
                </div>

{/* Main Content Area */}
                <div className="flex-1 bg-[var(--muted)] flex flex-col overflow-hidden rounded-tl-xl">
                  {previewView === 'class' && (
                    <>
                      {/* Course Header - EXACT replica of CourseHeader component */}
                      <div
                        className="course-header-container rounded-t-lg px-4 sm:px-6 py-4 sm:py-8 flex flex-col sm:flex-row justify-between items-start sm:items-start relative bg-[var(--card)]"
                        style={{ color: '#92400e' }}
                      >
                        {/* Background overlay - all screen sizes */}
                        <div
                          className="absolute inset-0 rounded-t-lg"
                          style={{ backgroundColor: '#FEF3C7' }}
                        />

                        <div className="flex-1 min-w-0 relative z-10">
                          <h1
                            className="text-lg sm:text-3xl font-semibold sm:font-bold mb-1 sm:mb-3 ml-0 sm:ml-10 mt-6 sm:mt-8 pb-1 leading-tight pr-36 sm:pr-0"
                            style={{ color: 'inherit' }}
                          >
                            Introduction to Psychology (PSY-101)
                          </h1>
                          <p
                            className="text-sm sm:text-base mb-2 sm:mb-1 ml-0 sm:ml-10 pb-1 leading-relaxed opacity-80"
                            style={{ color: 'inherit' }}
                          >
                            Fall 2025 • Dr. Sarah Mitchell
                          </p>

                          {/* Buttons row */}
                          <div className="flex flex-row items-center justify-start gap-2 sm:gap-3 ml-0 sm:ml-10">
                            <div className="flex flex-row gap-2 sm:gap-3">
                              <button
                                type="button"
                                className="bg-[var(--muted)] hover:bg-[var(--muted)] text-[var(--text-primary)] sm:bg-[var(--card)] sm:hover:bg-[var(--muted)] w-8 h-8 sm:w-auto sm:h-auto sm:px-3.5 sm:py-1.5 rounded-lg font-medium text-sm transition-all duration-200 disabled:opacity-50 shadow-sm border border-[var(--border)] sm:border-white/20 touch-manipulation flex items-center justify-center"
                              >
                                <span className="hidden sm:inline">Take Notes</span>
                                <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                className="bg-blue-600 hover:bg-blue-700 sm:bg-[var(--glide-blue)] sm:hover:bg-[var(--glide-blue)]/90 text-white w-8 h-8 sm:w-auto sm:h-auto sm:px-3.5 sm:py-1.5 rounded-lg font-medium text-sm transition-all duration-200 disabled:opacity-50 shadow-sm flex items-center justify-center gap-0 sm:gap-1.5 touch-manipulation"
                              >
                                <RefreshCw className="w-4 h-4" />
                                <span className="hidden sm:inline">Refresh Class</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Grade in top right corner - all screen sizes */}
                        <div className="absolute top-10 sm:top-8 right-4 sm:right-7 z-10">
                          <div
                            className="bg-[var(--card)] text-base sm:text-2xl font-bold px-3 py-1 sm:px-4 sm:py-2 rounded-full"
                            style={{ color: '#92400e' }}
                          >
                            92%
                          </div>
                        </div>
                      </div>

                      {/* Content Container - matches DataTable structure exactly */}
                      <div className="bg-[var(--muted)] rounded-b-lg shadow-lg overflow-hidden flex-1 flex flex-col relative pb-14 sm:pb-0">
                        {/* Tab Navigation - EXACT replica of CourseTabSlider */}
                        <div className="px-0 sm:px-4 md:px-6 pt-0 sm:pt-6 pb-0 sm:pb-4">
                          {/* Desktop Tabs */}
                          <div className="hidden sm:flex justify-center">
                            <div
                              className="rounded-full p-1.5 inline-flex border-2 overflow-x-auto scrollbar-hide demo-highlight"
                              style={{
                                backgroundColor: '#FEF3C7',
                                borderColor: '#FEF3C7',
                                maxWidth: '800px',
                                width: 'auto',
                                minWidth: 'fit-content'
                              }}
                            >
                              <button
                                onClick={() => setClassViewTab('assignments')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap flex-shrink-0 touch-manipulation cursor-pointer ${classViewTab === 'assignments' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:text-[var(--text-primary)]'}`}
                              >
                                Assignments
                              </button>
                              <button
                                onClick={() => setClassViewTab('tests')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap flex-shrink-0 touch-manipulation cursor-pointer ${classViewTab === 'tests' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:text-[var(--text-primary)]'}`}
                              >
                                Tests
                              </button>
                              <button
                                onClick={() => setClassViewTab('discussions')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap flex-shrink-0 touch-manipulation cursor-pointer ${classViewTab === 'discussions' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:text-[var(--text-primary)]'}`}
                              >
                                Discussions
                              </button>
                              <button
                                onClick={() => setClassViewTab('news')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap flex-shrink-0 touch-manipulation cursor-pointer ${classViewTab === 'news' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:text-[var(--text-primary)]'}`}
                              >
                                News
                              </button>
                              <button
                                onClick={() => setClassViewTab('materials')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap flex-shrink-0 touch-manipulation cursor-pointer ${classViewTab === 'materials' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:text-[var(--text-primary)]'}`}
                              >
                                Materials
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Content Area with padding - matches DataTable exactly */}
                        <div className="p-4 sm:p-8 flex-1 flex flex-col overflow-hidden">
                          {/* Search and Filters - EXACT replica of SearchAndFilter */}
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0 mb-4 pl-0 sm:pl-4">
                            {/* Search Bar */}
                            <div className="relative w-56 hidden sm:block">
                              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                              <input
                                type="text"
                                placeholder={`Search ${classViewTab}...`}
                                className="w-full pl-10 pr-10 py-1.5 text-sm border border-black rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--secondary-color)] focus:border-transparent transition-colors"
                                readOnly
                              />
                            </div>

                            {/* Controls Container - Desktop */}
                            <div className="hidden sm:flex flex-wrap items-center gap-4 w-auto justify-end">
                              {/* Sort Dropdown - only for assignments/tests */}
                              {(classViewTab === 'assignments' || classViewTab === 'tests') && (
                                <div className="relative flex-shrink-0">
                                  <ArrowUpDown className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)]" />
                                  <select className="appearance-none bg-[var(--card)] border border-black rounded-md pl-10 pr-8 py-1.5 text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--secondary-color)] focus:border-transparent transition-colors min-w-0">
                                    <option>Due Date (Earliest)</option>
                                  </select>
                                  <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)] pointer-events-none" />
                                </div>
                              )}

                              {/* Filter Dropdown - only for assignments/tests */}
                              {(classViewTab === 'assignments' || classViewTab === 'tests') && (
                                <div className="relative flex-shrink-0">
                                  <select className="appearance-none bg-[var(--card)] border border-black rounded-md px-3 py-1.5 pr-8 text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--secondary-color)] focus:border-transparent transition-colors min-w-0">
                                    <option>All Status</option>
                                  </select>
                                  <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)] pointer-events-none" />
                                </div>
                              )}

                              {/* Custom Button - only for assignments */}
                              {classViewTab === 'assignments' && (
                                <button
                                  type="button"
                                  className="bg-[var(--glide-blue)] text-white px-4 py-1.5 rounded-md text-sm font-medium hover:bg-[var(--glide-blue)]/90 focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-offset-2 transition-colors touch-manipulation flex-shrink-0"
                                >
                                  See Timeline
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Mobile Cards Layout */}
                          <div className="sm:hidden flex-1 overflow-hidden">
                            {/* Assignments Cards */}
                            {classViewTab === 'assignments' && (
                              <>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-700">ASSGN</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Chapter 1 Reading Response</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Sep 5</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />25/25</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Graded</span>
                                  </div>
                                </div>
                                <div
                                  className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-blue-50 cursor-pointer demo-card-pulse"
                                  onClick={() => setPreviewView('assignment')}
                                >
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-700">ASSGN</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Research Paper: Cognitive Development</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Dec 12</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />92/100</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Graded</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-700">ASSGN</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Cognitive Psychology Essay</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Sep 26</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />—/100</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Submitted</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-700">ASSGN</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Memory & Learning Lab Report</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Oct 3</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />—/75</span>
                                    </div>
                                    <span className="font-semibold text-xs text-amber-500">In Progress</span>
                                  </div>
                                </div>
                              </>
                            )}

                            {/* Tests Cards */}
                            {classViewTab === 'tests' && (
                              <>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-purple-100 text-purple-700">QUIZ</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Research Methods Quiz</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Sep 12</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />18/20</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Graded</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-purple-100 text-purple-700">EXAM</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Midterm Exam</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Oct 15</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />85/100</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Graded</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-purple-100 text-purple-700">EXAM</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Final Exam</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Dec 18</span>
                                      <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" />—/150</span>
                                    </div>
                                    <span className="font-semibold text-xs text-[var(--text-secondary)]">Upcoming</span>
                                  </div>
                                </div>
                              </>
                            )}

                            {/* Discussions Cards */}
                            {classViewTab === 'discussions' && (
                              <>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug">Week 1: Introduction to Psychology</h3>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" />24 replies</span>
                                      <span>Sep 8</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Participated</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug">Research Methods Discussion</h3>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" />18 replies</span>
                                      <span>Sep 15</span>
                                    </div>
                                    <span className="font-semibold text-xs text-green-600">Participated</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug">Memory & Learning Strategies</h3>
                                  </div>
                                  <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                      <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" />12 replies</span>
                                      <span>Oct 10</span>
                                    </div>
                                    <span className="font-semibold text-xs text-amber-500">Not Posted</span>
                                  </div>
                                </div>
                              </>
                            )}

                            {/* News Cards */}
                            {classViewTab === 'news' && (
                              <>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug">Welcome to PSY-101!</h3>
                                    <p className="text-xs text-[var(--text-secondary)] mt-1">Dr. Sarah Mitchell</p>
                                  </div>
                                  <div className="flex items-center text-xs text-[var(--text-secondary)]">
                                    <Calendar className="w-3.5 h-3.5 mr-1" />
                                    Aug 28, 9:00 AM
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug">Office Hours Update - New Times</h3>
                                    <p className="text-xs text-[var(--text-secondary)] mt-1">Dr. Sarah Mitchell</p>
                                  </div>
                                  <div className="flex items-center text-xs text-[var(--text-secondary)]">
                                    <Calendar className="w-3.5 h-3.5 mr-1" />
                                    Sep 5, 2:30 PM
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug">Midterm Study Guide Posted</h3>
                                    <p className="text-xs text-[var(--text-secondary)] mt-1">Dr. Sarah Mitchell</p>
                                  </div>
                                  <div className="flex items-center text-xs text-[var(--text-secondary)]">
                                    <Calendar className="w-3.5 h-3.5 mr-1" />
                                    Oct 8, 10:15 AM
                                  </div>
                                </div>
                              </>
                            )}

                            {/* Materials Cards */}
                            {classViewTab === 'materials' && (
                              <>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-red-100 text-red-700">PDF</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Course Syllabus Fall 2025.pdf</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                                    <span>Aug 25</span>
                                    <span>245 KB</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-orange-100 text-orange-700">PPTX</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Chapter 1 Slides.pptx</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                                    <span>Sep 2</span>
                                    <span>3.2 MB</span>
                                  </div>
                                </div>
                                <div className="bg-[var(--card)] border-b border-gray-100 p-4 active:bg-[var(--muted)]">
                                  <div className="mb-2.5">
                                    <div className="flex items-start gap-2 mb-1.5">
                                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-red-100 text-red-700">PDF</span>
                                      <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">Midterm Study Guide.pdf</h3>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                                    <span>Oct 8</span>
                                    <span>1.1 MB</span>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>

                          {/* Desktop Table Layout */}
                          <div className="hidden sm:block overflow-hidden pl-2 pr-2 sm:pl-4 sm:pr-4 flex-1">
                            {/* Assignments Table */}
                            {classViewTab === 'assignments' && (
                              <table className="w-full bg-[var(--muted)] min-w-full">
                                <thead>
                                  <tr className="border-b border-[var(--border)]">
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Title</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Points</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Due Date</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Status</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Grade</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Chapter 1 Reading Response</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">25/25</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 5, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Graded</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">100%</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Research Methods Quiz</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">18/20</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 12, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Graded</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">90%</td>
                                  </tr>
                                  <tr
                                    className="border-b border-[var(--border)] hover:bg-blue-50 active:bg-blue-100 cursor-pointer"
                                    onClick={() => setPreviewView('assignment')}
                                  >
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base font-medium demo-text-pulse">Research Paper: Cognitive Development</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base demo-text-pulse">92/100</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base demo-text-pulse">Dec 12, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base demo-text-pulse-green">Graded</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base demo-text-pulse">92%</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Cognitive Psychology Essay</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">—/100</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 26, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Submitted</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">—</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Memory & Learning Lab Report</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">—/75</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Oct 3, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-amber-500">In Progress</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">—</td>
                                  </tr>
                                </tbody>
                              </table>
                            )}

                            {/* Tests Table */}
                            {classViewTab === 'tests' && (
                              <table className="w-full bg-[var(--muted)] min-w-full">
                                <thead>
                                  <tr className="border-b border-[var(--border)]">
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Test Title</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Points</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Due Date</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Status</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Grade</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Research Methods Quiz</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">18/20</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 12, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Graded</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">90%</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Midterm Exam</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">85/100</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Oct 15, 2:00 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Graded</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">85%</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Chapter 3 Quiz</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">15/15</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 26, 11:59 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Graded</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">100%</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Final Exam</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">—/150</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Dec 18, 9:00 AM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-[var(--text-secondary)]">Upcoming</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">—</td>
                                  </tr>
                                </tbody>
                              </table>
                            )}

                            {/* Discussions Table */}
                            {classViewTab === 'discussions' && (
                              <table className="w-full bg-[var(--muted)] min-w-full">
                                <thead>
                                  <tr className="border-b border-[var(--border)]">
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Topic</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Replies</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Last Activity</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Week 1: Introduction to Psychology</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">24</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 8, 3:45 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Participated</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Research Methods Discussion</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">18</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 15, 11:20 AM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Participated</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Cognitive Development Theories</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">31</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Oct 2, 9:15 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-green-600">Participated</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Memory & Learning Strategies</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">12</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Oct 10, 4:30 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base text-amber-500">Not Posted</td>
                                  </tr>
                                </tbody>
                              </table>
                            )}

                            {/* News/Announcements Table */}
                            {classViewTab === 'news' && (
                              <table className="w-full bg-[var(--muted)] min-w-full">
                                <thead>
                                  <tr className="border-b border-[var(--border)]">
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Announcement</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Posted</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Author</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Welcome to PSY-101!</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Aug 28, 9:00 AM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Dr. Sarah Mitchell</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Office Hours Update - New Times</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 5, 2:30 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Dr. Sarah Mitchell</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Midterm Study Guide Posted</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Oct 8, 10:15 AM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Dr. Sarah Mitchell</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Research Paper Guidelines Updated</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Nov 1, 4:00 PM</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Dr. Sarah Mitchell</td>
                                  </tr>
                                </tbody>
                              </table>
                            )}

                            {/* Materials Table */}
                            {classViewTab === 'materials' && (
                              <table className="w-full bg-[var(--muted)] min-w-full">
                                <thead>
                                  <tr className="border-b border-[var(--border)]">
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">File Name</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Type</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Uploaded</th>
                                    <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight">Size</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Course Syllabus Fall 2025.pdf</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">PDF</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Aug 25</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">245 KB</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Chapter 1 Slides.pptx</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">PPTX</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 2</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">3.2 MB</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Research Methods Handout.pdf</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">PDF</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Sep 10</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">512 KB</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Midterm Study Guide.pdf</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">PDF</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Oct 8</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">1.1 MB</td>
                                  </tr>
                                  <tr className="border-b border-[var(--border)] hover:bg-[var(--muted)] active:bg-[var(--muted)]">
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">APA Citation Guide.pdf</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">PDF</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">Nov 1</td>
                                    <td className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">384 KB</td>
                                  </tr>
                                </tbody>
                              </table>
                            )}
                          </div>
                        </div>

                        {/* Mobile Bottom Tabs - Interactive */}
                        <div className="sm:hidden absolute bottom-0 left-0 right-0 bg-[var(--card)] border-t border-[var(--border)] px-2 py-2 flex items-center justify-around">
                          <button
                            onClick={() => setClassViewTab('assignments')}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${classViewTab === 'assignments' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                          >
                            <FileText className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Assignments</span>
                          </button>
                          <button
                            onClick={() => setClassViewTab('tests')}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${classViewTab === 'tests' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                          >
                            <ClipboardList className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Tests</span>
                          </button>
                          <button
                            onClick={() => setClassViewTab('discussions')}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${classViewTab === 'discussions' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                          >
                            <Users className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Discuss</span>
                          </button>
                          <button
                            onClick={() => setClassViewTab('news')}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${classViewTab === 'news' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                          >
                            <Bell className="w-5 h-5" />
                            <span className="text-[10px] font-medium">News</span>
                          </button>
                          <button
                            onClick={() => setClassViewTab('materials')}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${classViewTab === 'materials' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                          >
                            <Download className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Materials</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                  {previewView === 'calendar' && (
                    /* Calendar View - EXACT replica of Calendar.tsx modern-calendar styling */
                    <div className="flex-1 rounded-tl-xl flex flex-col overflow-hidden p-2 sm:p-4" style={{
                      background: 'linear-gradient(135deg, var(--white-grey) 0%, rgba(255, 255, 255, 0.95) 100%)'
                    }}>
                      {/* Mobile Calendar Toolbar */}
                      <div className="sm:hidden mb-3 p-2 rounded-xl flex items-center justify-between flex-shrink-0 bg-[var(--card)] border border-[var(--border)]">
                        <div className="flex items-center gap-2">
                          <button className="p-1.5 text-[var(--text-secondary)] rounded-lg hover:bg-[var(--muted)]">
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button className="p-1.5 text-[var(--text-secondary)] rounded-lg hover:bg-[var(--muted)]">
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                        <h2 className="text-base font-bold text-[var(--glide-blue)]">Dec 2025</h2>
                        <div className="flex items-center gap-1">
                          <button className="px-2 py-1 text-xs font-bold text-[var(--text-secondary)] rounded">M</button>
                          <button className="px-2 py-1 text-xs font-bold text-white rounded bg-[var(--glide-blue)]">W</button>
                          <button className="px-2 py-1 text-xs font-bold text-[var(--text-secondary)] rounded">D</button>
                        </div>
                      </div>

                      {/* Desktop Calendar Toolbar - matches .modern-calendar .fc-toolbar */}
                      <div className="hidden sm:flex mb-4 p-3 rounded-2xl items-center flex-shrink-0" style={{
                        background: 'linear-gradient(135deg, var(--white-grey) 0%, var(--lighter-grey) 100%)',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
                        border: '1px solid var(--border)'
                      }}>
                        {/* Left section - Navigation buttons */}
                        <div className="flex items-center gap-3 flex-1">
                          <div className="rounded-full p-1 flex border-2 border-[var(--border)]" style={{
                            background: 'linear-gradient(135deg, var(--white-grey) 0%, var(--lighter-grey) 100%)',
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)'
                          }}>
                            <button className="p-2 text-[var(--text-primary)] rounded-full hover:bg-[var(--glide-blue-10)] hover:text-[var(--glide-blue)] transition-colors">
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button className="p-2 text-[var(--text-primary)] rounded-full hover:bg-[var(--glide-blue-10)] hover:text-[var(--glide-blue)] transition-colors">
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-[var(--text-secondary)]">today</span>
                        </div>

                        {/* Center section - Month title */}
                        <h2 className="text-xl font-extrabold" style={{
                          background: 'linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          backgroundClip: 'text',
                          letterSpacing: '-0.025em'
                        }}>December 2025</h2>

                        {/* Right section - View selector */}
                        <div className="flex-1 flex justify-end">
                          <div className="rounded-full p-1 flex border-2 border-[var(--border)]" style={{
                            background: 'linear-gradient(135deg, var(--white-grey) 0%, var(--lighter-grey) 100%)',
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)'
                          }}>
                            <button className="px-5 py-2 text-sm font-bold text-white rounded-full" style={{
                              background: 'linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%)'
                            }}>month</button>
                            <button className="px-5 py-2 text-sm font-bold text-[var(--text-primary)] rounded-full hover:bg-[var(--glide-blue-10)] hover:text-[var(--glide-blue)] transition-colors">week</button>
                            <button className="px-5 py-2 text-sm font-bold text-[var(--text-primary)] rounded-full hover:bg-[var(--glide-blue-10)] hover:text-[var(--glide-blue)] transition-colors">day</button>
                          </div>
                        </div>
                      </div>

                      {/* Mobile Week View */}
                      <div className="sm:hidden flex-1 flex flex-col overflow-hidden">
                        {/* Week day headers */}
                        <div className="grid grid-cols-7 bg-[var(--card)] border border-[var(--border)] rounded-t-xl">
                          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
                            <div key={i} className={`py-2 text-center text-xs font-bold ${i === 3 ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)]'}`}>
                              {day}
                            </div>
                          ))}
                        </div>
                        {/* Week dates */}
                        <div className="grid grid-cols-7 bg-[var(--card)] border-x border-b border-[var(--border)] rounded-b-xl mb-3">
                          {[30, 1, 2, 3, 4, 5, 6].map((date, i) => (
                            <div
                              key={i}
                              className={`py-2 text-center ${
                                date === 3
                                  ? 'bg-[var(--glide-blue)] text-white rounded-full mx-1'
                                  : date === 30 ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              <span className="text-sm font-semibold">{date}</span>
                            </div>
                          ))}
                        </div>
                        {/* Day's events list */}
                        <div className="flex-1 overflow-hidden space-y-2">
                          <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide px-1 mb-2">Today's Events</div>
                          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-3">
                            <div className="flex items-start gap-3">
                              <div className="w-1 h-full bg-purple-500 rounded-full self-stretch min-h-[40px]" />
                              <div className="flex-1">
                                <h4 className="font-medium text-[var(--text-primary)] text-sm">Quiz: Chapter 5</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Psychology 101 • Due 11:59 PM</p>
                              </div>
                            </div>
                          </div>
                          <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide px-1 mt-3 mb-2">Friday, Dec 5</div>
                          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-3">
                            <div className="flex items-start gap-3">
                              <div className="w-1 h-full bg-blue-500 rounded-full self-stretch min-h-[40px]" />
                              <div className="flex-1">
                                <h4 className="font-medium text-[var(--text-primary)] text-sm">Essay Draft Due</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">English Comp • Due 11:59 PM</p>
                              </div>
                            </div>
                          </div>
                          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-3">
                            <div className="flex items-start gap-3">
                              <div className="w-1 h-full bg-green-500 rounded-full self-stretch min-h-[40px]" />
                              <div className="flex-1">
                                <h4 className="font-medium text-[var(--text-primary)] text-sm">Lab Report #3</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Biology 101 • Due 11:59 PM</p>
                              </div>
                            </div>
                          </div>
                          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-3">
                            <div className="flex items-start gap-3">
                              <div className="w-1 h-full bg-amber-500 rounded-full self-stretch min-h-[40px]" />
                              <div className="flex-1">
                                <h4 className="font-medium text-[var(--text-primary)] text-sm">Discussion Post</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Philosophy 102 • Due 11:59 PM</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Desktop Calendar Grid - matches .fc-scrollgrid */}
                      <div className="hidden sm:flex flex-1 flex-col border border-[var(--border)] rounded-[20px] overflow-hidden min-h-0" style={{
                        background: 'white',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                      }}>
                        {/* Day Headers - matches .fc-col-header-cell with NUMBER + DAY format */}
                        <div className="grid grid-cols-7 border-b border-[var(--border)]" style={{
                          background: 'linear-gradient(135deg, var(--white-grey) 0%, var(--lighter-grey) 100%)'
                        }}>
                          {[
                            { num: 30, day: 'SUN' },
                            { num: 1, day: 'MON' },
                            { num: 2, day: 'TUE' },
                            { num: 3, day: 'WED', isToday: true },
                            { num: 4, day: 'THU' },
                            { num: 5, day: 'FRI' },
                            { num: 6, day: 'SAT' }
                          ].map((col) => (
                            <div key={col.day} className={`py-3 text-center text-xs font-bold uppercase tracking-wider border-r border-[var(--border)] last:border-r-0 ${col.isToday ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)]'}`}>
                              {col.num} {col.day}
                            </div>
                          ))}
                        </div>

                        {/* Calendar Days - December 2025 - equal height rows with spread assignments */}
                        <div className="flex-1 grid grid-cols-7 bg-[var(--card)] min-h-0" style={{ gridTemplateRows: 'repeat(5, 1fr)' }}>
                          {/* Week 1 - Nov 30, Dec 1-6 */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-secondary)]">30</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">1</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">2</span>
                          </div>
                          {/* Today - Dec 3 */}
                          <div className="border-b border-r border-[var(--border)] p-2 transition-colors overflow-hidden" style={{ background: 'linear-gradient(135deg, var(--glide-blue-10) 0%, var(--glide-blue-20) 100%)' }}>
                            <span className="text-sm font-bold text-[var(--glide-blue)]">3</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Quiz: Chapter 5
                            </div>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">4</span>
                          </div>
                          {/* Friday - multiple due */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">5</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Essay Draft Due
                            </div>
                            <div className="mt-0.5 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Lab Report #3
                            </div>
                            <div className="mt-0.5 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Discussion Post
                            </div>
                          </div>
                          {/* Saturday */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">6</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Problem Set 4
                            </div>
                          </div>

                          {/* Week 2 - Dec 7-13 */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">7</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Reading Response
                            </div>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">8</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">9</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">10</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Midterm Exam
                            </div>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">11</span>
                          </div>
                          {/* Friday - multiple due */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">12</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Research Paper
                            </div>
                            <div className="mt-0.5 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Peer Review
                            </div>
                          </div>
                          {/* Saturday - multiple due */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">13</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Homework 6
                            </div>
                            <div className="mt-0.5 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Journal Entry
                            </div>
                          </div>

                          {/* Week 3 - Dec 14-20 */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">14</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">15</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">16</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">17</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">18</span>
                          </div>
                          {/* Friday - multiple due */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">19</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Final Project
                            </div>
                            <div className="mt-0.5 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Case Study
                            </div>
                          </div>
                          {/* Saturday */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">20</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Extra Credit
                            </div>
                          </div>

                          {/* Week 4 - Dec 21-27 (Finals week) */}
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">21</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">22</span>
                            <div className="mt-1 text-xs px-1.5 py-0.5 rounded border border-[var(--border)] truncate bg-[var(--card)]" style={{ fontSize: '0.6rem', color: '#475569' }}>
                              Final Exam
                            </div>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">23</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">24</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">25</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">26</span>
                          </div>
                          <div className="border-b border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">27</span>
                          </div>

                          {/* Week 5 - Dec 28-31, Jan 1-3 (Winter Break) */}
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">28</span>
                          </div>
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">29</span>
                          </div>
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">30</span>
                          </div>
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">31</span>
                          </div>
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-secondary)]">1</span>
                          </div>
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-secondary)]">2</span>
                          </div>
                          <div className="border-r border-[var(--border)] p-2 bg-[var(--card)] hover:bg-[var(--glide-blue-10)] transition-colors overflow-hidden">
                            <span className="text-sm font-semibold text-[var(--text-secondary)]">3</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  {previewView === 'assignment' && (
                    /* Assignment View - EXACT replica of assignment details page */
                    <div className="flex-1 flex flex-col overflow-hidden relative pb-14 sm:pb-0">
                      {/* Assignment Header - matches CourseHeader */}
                      <div
                        className="course-header-container px-4 sm:px-6 py-4 sm:py-8 flex flex-col sm:flex-row justify-between items-start sm:items-start relative bg-[var(--card)]"
                        style={{ color: '#1e40af' }}
                      >
                        <div
                          className="absolute inset-0"
                          style={{ backgroundColor: '#dbeafe' }}
                        />

                        <div className="flex-1 min-w-0 relative z-10">
                          <h1
                            className="text-lg sm:text-2xl font-semibold sm:font-bold mb-1 sm:mb-3 ml-0 sm:ml-10 mt-4 sm:mt-6 pb-1 leading-tight pr-24 sm:pr-0"
                            style={{ color: 'inherit' }}
                          >
                            Research Paper: Cognitive Development
                          </h1>
                          <p
                            className="text-sm sm:text-base mb-2 sm:mb-1 ml-0 sm:ml-10 pb-1 leading-relaxed opacity-80"
                            style={{ color: 'inherit' }}
                          >
                            Due: December 12, 2025 • 92/100
                          </p>
                        </div>

                        {/* Grade badge */}
                        <div className="absolute top-8 sm:top-6 right-4 sm:right-6 z-10">
                          <div
                            className="bg-[var(--card)] text-base sm:text-xl font-bold px-3 py-1 sm:px-4 sm:py-2 rounded-full"
                            style={{ color: '#1e40af' }}
                          >
                            92%
                          </div>
                        </div>
                      </div>

                      {/* Tab Slider - matches CourseTabSlider */}
                      <div className="bg-[var(--muted)] flex-1 flex flex-col overflow-hidden">
                        <div className="px-0 sm:px-4 md:px-6 pt-0 sm:pt-6 pb-0 sm:pb-4">
                          <div className="hidden sm:flex justify-center">
                            <div
                              className="rounded-full p-1.5 inline-flex border-2 overflow-x-auto scrollbar-hide demo-highlight"
                              style={{
                                backgroundColor: '#dbeafe',
                                borderColor: '#dbeafe'
                              }}
                            >
                              <button
                                onClick={() => setAssignmentTab('description')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all cursor-pointer ${assignmentTab === 'description' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                              >
                                Description
                              </button>
                              <button
                                onClick={() => setAssignmentTab('draft')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all cursor-pointer ${assignmentTab === 'draft' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                              >
                                Your Draft
                              </button>
                              <button
                                onClick={() => setAssignmentTab('submission')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all cursor-pointer ${assignmentTab === 'submission' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                              >
                                Submission
                              </button>
                              <button
                                onClick={() => setAssignmentTab('feedback')}
                                className={`py-2.5 px-8 rounded-full font-medium text-sm transition-all cursor-pointer ${assignmentTab === 'feedback' ? 'bg-[var(--card)] shadow-sm text-black' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                              >
                                Feedback
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Tab Content */}
                        <div className="px-6 pb-6 pt-4 sm:pt-0 flex-1 overflow-auto">
                          {/* Description Tab */}
                          {assignmentTab === 'description' && (
                            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
                              <div className="announcement-content space-y-4">
                                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Assignment Overview</h3>
                                <p className="text-[var(--text-primary)] leading-relaxed">
                                  Write a 2,000-word research paper exploring a topic related to cognitive development in children.
                                  Your paper should include at least 5 peer-reviewed sources and follow APA formatting guidelines.
                                </p>
                                <h4 className="text-md font-semibold text-[var(--text-primary)] mt-4">Requirements:</h4>
                                <ul className="list-disc list-inside text-[var(--text-primary)] space-y-1">
                                  <li>Minimum 2,000 words</li>
                                  <li>5+ peer-reviewed sources</li>
                                  <li>APA format (7th edition)</li>
                                  <li>Include abstract and references page</li>
                                </ul>
                              </div>
                            </div>
                          )}

                          {/* Your Draft Tab */}
                          {assignmentTab === 'draft' && (
                            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 sm:p-6">
                              <div className="mb-6">
                                <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-4">Your Drafts</h3>
                                <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-3 sm:p-4 hover:shadow-md transition-shadow">
                                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                    <div className="flex-1">
                                      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mb-2">
                                        <h4 className="font-medium text-[var(--text-primary)] text-sm sm:text-base">Research Paper - Draft 1</h4>
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800 w-fit">available</span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-[var(--text-secondary)]">Type: Google Doc (APA)</p>
                                      <p className="text-xs sm:text-sm text-[var(--text-secondary)]">Created: Dec 5, 2025</p>
                                    </div>
                                    <button className="px-3 py-1.5 bg-blue-600 text-white text-xs sm:text-sm rounded-lg hover:bg-blue-700 transition-colors w-full sm:w-auto">
                                      Continue Editing
                                    </button>
                                  </div>
                                </div>
                              </div>
                              <hr className="my-4 sm:my-6 border-[var(--border)]" />
                              <div className="text-center py-2 sm:py-4">
                                <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-3 sm:mb-4">Create New Draft</h3>
                                <div className="flex justify-center gap-2 sm:gap-4">
                                  <button className="px-4 sm:px-6 py-1.5 sm:py-2 border border-[var(--border)] rounded-full text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--muted)] transition-colors">
                                    MLA
                                  </button>
                                  <button className="px-4 sm:px-6 py-1.5 sm:py-2 border border-[var(--border)] rounded-full text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--muted)] transition-colors">
                                    APA
                                  </button>
                                  <button className="px-4 sm:px-6 py-1.5 sm:py-2 border border-[var(--border)] rounded-full text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--muted)] transition-colors">
                                    Chicago
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Submission Tab */}
                          {assignmentTab === 'submission' && (
                            <div className="space-y-6">
                              {/* Submission Status */}
                              <div className="flex items-center justify-between p-4 bg-[var(--muted)] rounded-lg border border-[var(--border)]">
                                <div className="flex items-center">
                                  <Calendar className="h-5 w-5 text-[var(--glide-blue)] mr-3" />
                                  <div>
                                    <p className="text-sm font-medium text-[var(--text-primary)]">
                                      Submitted on December 10, 2025, 11:45 PM
                                    </p>
                                    <p className="text-xs text-[var(--text-secondary)]">
                                      File Upload • Attempt 1
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Submitted Files */}
                              <div className="space-y-4">
                                <div className="flex items-center mb-3">
                                  <FileText className="h-4 w-4 text-[var(--glide-blue)] mr-2" />
                                  <span className="text-sm font-medium text-[var(--text-primary)]">
                                    Submitted Files (1)
                                  </span>
                                </div>
                                <div className="flex items-center justify-between p-4 bg-[var(--muted)] rounded-lg border border-[var(--border)]">
                                  <div className="flex items-center flex-1 min-w-0">
                                    <FileText className="h-4 w-4 text-[var(--text-secondary)] mr-3 flex-shrink-0" />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                                        Research_Paper_Cognitive_Development.pdf
                                      </div>
                                      <div className="text-xs text-[var(--text-secondary)]">
                                        2.4 MB
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    className="ml-3 flex items-center px-3 py-2 bg-[var(--glide-blue)] text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
                                  >
                                    <Download className="h-4 w-4 mr-1" />
                                    <span>Download</span>
                                  </button>
                                </div>
                              </div>

                              {/* New Attempt Button */}
                              <div className="pt-4 border-t border-[var(--border)]">
                                <button
                                  type="button"
                                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[var(--glide-blue)] text-white font-semibold rounded-lg hover:bg-blue-700 transition-all hover:shadow-md"
                                >
                                  <RefreshCw className="w-5 h-5" />
                                  <span>Submit New Attempt</span>
                                </button>
                                <p className="text-xs text-[var(--text-secondary)] text-center mt-2">
                                  Your previous submission will be saved as Attempt 1
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Feedback Tab */}
                          {assignmentTab === 'feedback' && (
                            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
                              <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Professor Feedback</h3>
                              <div className="space-y-4">
                                {/* Professor message */}
                                <div className="flex gap-3">
                                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                                    SM
                                  </div>
                                  <div className="bg-[var(--muted)] rounded-lg p-3 flex-1">
                                    <p className="text-xs text-[var(--text-secondary)] mb-1">Dr. Sarah Mitchell</p>
                                    <p className="text-sm text-[var(--text-primary)]">
                                      Excellent work on this research paper! Your thesis about cognitive development is clear and well-supported.
                                      I especially liked your use of Piaget's theory as a framework. A few areas to improve: consider adding more recent studies and strengthening the transitions in paragraphs 3-4.
                                    </p>
                                  </div>
                                </div>
                                {/* Student message */}
                                <div className="flex gap-3 justify-end">
                                  <div className="bg-blue-50 rounded-lg p-3 max-w-[80%]">
                                    <p className="text-sm text-[var(--text-primary)]">
                                      Thank you for the feedback! Could you clarify what you mean by strengthening the transitions?
                                    </p>
                                  </div>
                                  <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                                    AK
                                  </div>
                                </div>
                                {/* Professor response */}
                                <div className="flex gap-3">
                                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                                    SM
                                  </div>
                                  <div className="bg-[var(--muted)] rounded-lg p-3 flex-1">
                                    <p className="text-xs text-[var(--text-secondary)] mb-1">Dr. Sarah Mitchell</p>
                                    <p className="text-sm text-[var(--text-primary)]">
                                      In paragraphs 3-4, you cite Piaget's stages but don't explicitly connect them to your main argument.
                                      Try adding transition sentences like "This evidence supports..." or "These findings demonstrate..." to make the logical connection clearer.
                                    </p>
                                  </div>
                                </div>
                                {/* Student follow-up */}
                                <div className="flex gap-3 justify-end">
                                  <div className="bg-blue-50 rounded-lg p-3 max-w-[80%]">
                                    <p className="text-sm text-[var(--text-primary)]">
                                      That makes sense. I'll keep that in mind for my next paper. Thanks!
                                    </p>
                                  </div>
                                  <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                                    AK
                                  </div>
                                </div>
                              </div>
                              <div className="mt-4 flex gap-2">
                                <input
                                  type="text"
                                  placeholder="Send a message..."
                                  className="flex-1 px-4 py-2 border border-[var(--border)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <button className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg text-sm font-medium hover:opacity-90">
                                  Send
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Action buttons */}
                          <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6">
                            <button className="px-4 py-2 bg-[var(--card)] border border-[var(--glide-blue)] text-[var(--glide-blue)] rounded-md text-sm font-medium hover:bg-[var(--muted)] transition-colors flex items-center justify-center gap-2">
                              <ClipboardList className="h-4 w-4" />
                              View Rubric
                            </button>
                            <button className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-md text-sm font-medium hover:opacity-90 transition-opacity text-center">
                              View in Canvas
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Mobile Bottom Tabs - Instagram style */}
                      <div className="sm:hidden absolute bottom-0 left-0 right-0 bg-[var(--card)] border-t border-[var(--border)] px-2 py-2 flex items-center justify-around">
                        <button
                          onClick={() => setAssignmentTab('description')}
                          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${assignmentTab === 'description' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                        >
                          <FileText className="w-5 h-5" />
                          <span className="text-[10px] font-medium">Description</span>
                        </button>
                        <button
                          onClick={() => setAssignmentTab('draft')}
                          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${assignmentTab === 'draft' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                        >
                          <PenTool className="w-5 h-5" />
                          <span className="text-[10px] font-medium">Draft</span>
                        </button>
                        <button
                          onClick={() => setAssignmentTab('submission')}
                          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${assignmentTab === 'submission' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                        >
                          <Download className="w-5 h-5" />
                          <span className="text-[10px] font-medium">Submit</span>
                        </button>
                        <button
                          onClick={() => setAssignmentTab('feedback')}
                          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${assignmentTab === 'feedback' ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] demo-color-pulse'}`}
                        >
                          <Star className="w-5 h-5" />
                          <span className="text-[10px] font-medium">Feedback</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {previewView === 'planning' && (
                    /* Planning View - Matches todo/page.tsx structure */
                    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--muted)]">
                      <div className="px-3 sm:px-6 py-3 sm:py-6 flex-1 overflow-auto">
                        <div className="max-w-4xl mx-auto space-y-3 sm:space-y-4">
                          {/* Header Section */}
                          <div className="mb-2 sm:mb-4">
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 mb-2">
                              <div>
                                <h1 className="text-lg sm:text-2xl font-bold text-[var(--text-primary)] mb-0.5 sm:mb-1">
                                  My Plan for the Week
                                </h1>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                                  AI-powered personalized study schedule
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Goals & Tasks Section */}
                          <section className="bg-[var(--card)] rounded-lg border border-[var(--border)] shadow-sm">
                            <div className="p-3 sm:p-4 border-b border-[var(--border)]">
                              <div className="flex items-center justify-between">
                                <div>
                                  <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)]">Goals & Tasks</h2>
                                  <p className="text-xs text-[var(--text-secondary)] hidden sm:block">Personal tasks and goals separate from your study plan</p>
                                </div>
                                <button className="h-8 sm:h-9 px-2 sm:px-3 flex items-center gap-1 sm:gap-1.5 rounded-md border border-[var(--glide-blue)] text-[var(--glide-blue)] text-xs sm:text-sm font-medium hover:bg-blue-50">
                                  <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                  <span className="hidden sm:inline">Add Task</span>
                                  <span className="sm:hidden">Add</span>
                                </button>
                              </div>
                            </div>
                            <div className="p-3 sm:p-4">
                              <div className="space-y-1.5 sm:space-y-2">
                                {/* Task 1 */}
                                <button className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 hover:bg-blue-50 rounded-lg transition-all w-full text-left">
                                  <div className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-[var(--border)] flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs sm:text-sm text-[var(--text-primary)]">Finish lab report conclusion</p>
                                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">Due by Friday</p>
                                  </div>
                                </button>
                                {/* Task 2 */}
                                <button className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 hover:bg-blue-50 rounded-lg transition-all w-full text-left">
                                  <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-[var(--glide-blue)] flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs sm:text-sm line-through text-[var(--text-secondary)]">Email professor about research</p>
                                  </div>
                                </button>
                              </div>
                            </div>
                          </section>

                          {/* Main Content Area - Weekly Study Plan */}
                          <section className="bg-[var(--card)] rounded-lg border border-[var(--border)] shadow-sm min-h-[300px] sm:min-h-[400px]">
                            <div className="p-3 sm:p-4 border-b border-[var(--border)]">
                              <div className="flex items-center justify-between">
                                <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)]">My Weekly Study Plan</h2>
                                {planningState === 'complete' && (
                                  <div className="flex items-center gap-2">
                                    <button className="h-8 sm:h-9 px-2 sm:px-3 flex items-center gap-1.5 rounded-md border border-[var(--border)] text-[var(--text-secondary)] text-xs sm:text-sm font-medium hover:bg-[var(--muted)]">
                                      <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                      <span className="hidden sm:inline">AI Settings</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="p-3 sm:p-4">
                              {/* Empty State - Generate Plan Button */}
                              {planningState === 'empty' && (
                                <div className="flex flex-col items-center justify-center py-8 sm:py-12 text-center px-2">
                                  <Sparkles className="h-10 w-10 sm:h-12 sm:w-12 text-gray-300 mb-3 sm:mb-4" />
                                  <h3 className="text-base sm:text-lg font-medium text-[var(--text-primary)] mb-1.5 sm:mb-2">No weekly plan yet</h3>
                                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-4 sm:mb-6 max-w-sm">
                                    Let AI create a personalized study plan based on your assignments
                                  </p>
                                  <button
                                    onClick={handleGeneratePlanDemo}
                                    className="h-10 sm:h-11 px-4 sm:px-6 flex items-center gap-2 rounded-lg bg-[var(--glide-blue)] text-white font-medium text-sm sm:text-base hover:bg-[var(--glide-blue)]/90 transition-colors cursor-pointer demo-button-glow"
                                  >
                                    <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                                    <span className="hidden sm:inline">Generate Weekly Plan</span>
                                    <span className="sm:hidden">Generate Plan</span>
                                  </button>
                                </div>
                              )}

                              {/* Generating State - Progress Animation */}
                              {planningState === 'generating' && (
                                <div className="flex flex-col items-center justify-center py-8 sm:py-12 text-center">
                                  <div className="relative mb-4 sm:mb-6">
                                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-4 border-[var(--border)] flex items-center justify-center">
                                      <Sparkles className="h-6 w-6 sm:h-8 sm:w-8 text-[var(--glide-blue)] animate-pulse" />
                                    </div>
                                    <div
                                      className="absolute inset-0 rounded-full border-4 border-transparent border-t-[var(--glide-blue)] animate-spin"
                                      style={{ animationDuration: '1s' }}
                                    />
                                  </div>

                                  {/* Progress Bar */}
                                  <div className="w-full max-w-xs mb-3 sm:mb-4 px-4">
                                    <div className="w-full bg-[var(--muted)] rounded-full h-1.5 sm:h-2">
                                      <div
                                        className="bg-[var(--glide-blue)] h-1.5 sm:h-2 rounded-full transition-all duration-500 ease-out"
                                        style={{ width: `${planProgress}%` }}
                                      />
                                    </div>
                                  </div>

                                  {/* Progress Message */}
                                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-1">{planMessage}</p>
                                  <p className="text-xs text-[var(--text-secondary)]">{planProgress}% complete</p>
                                </div>
                              )}

                              {/* Complete State - Weekly Calendar */}
                              {planningState === 'complete' && (
                              <div className="space-y-3">
                                {/* Monday - Interactive with pulse animation */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)]">
                                  <div
                                    className="p-4 flex items-center justify-between cursor-pointer hover:bg-blue-50 transition-colors"
                                    onClick={() => toggleDayExpanded('Monday')}
                                  >
                                    <div className="flex items-center gap-3">
                                      {expandedDays.has('Monday') ? (
                                        <ChevronDown className="h-4 w-4 text-[var(--glide-blue)]" />
                                      ) : (
                                        <ChevronRight className="h-4 w-4 text-[var(--glide-blue)]" />
                                      )}
                                      <div>
                                        <h4 className="font-medium text-[var(--text-primary)] demo-text-pulse">Monday</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1 demo-text-pulse">
                                            <Clock className="h-3 w-3" />
                                            3h total
                                          </span>
                                          <span className="text-xs text-[var(--text-secondary)] demo-text-pulse">
                                            {[completedTasks.has('mon-1'), completedTasks.has('mon-2')].filter(Boolean).length}/2 completed
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {completedTasks.has('mon-1') && completedTasks.has('mon-2') ? (
                                        <>
                                          <CheckCircle className="w-4 h-4 text-green-500" />
                                          <span className="text-sm font-medium text-[var(--text-secondary)]">Complete</span>
                                        </>
                                      ) : (
                                        <>
                                          <div className="w-2 h-2 bg-orange-500 rounded-full" />
                                          <span className="text-sm font-medium text-[var(--text-secondary)] demo-text-pulse">2</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  {expandedDays.has('Monday') && (
                                    <div className="border-t border-gray-100 p-4 pt-3 space-y-3">
                                      {/* Task 1 */}
                                      <div
                                        className={`border rounded-lg p-3 cursor-pointer transition-all ${completedTasks.has('mon-1') ? 'bg-green-50 border-green-200 opacity-75' : 'bg-[var(--card)] border-[var(--border)] hover:shadow-sm'}`}
                                        onClick={() => toggleTaskComplete('mon-1')}
                                      >
                                        <div className="flex items-start gap-3">
                                          {completedTasks.has('mon-1') ? (
                                            <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                                          ) : (
                                            <div className="h-5 w-5 rounded-full border-2 border-[var(--border)] mt-0.5 flex-shrink-0 hover:border-blue-500" />
                                          )}
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                              <h5 className={`font-medium text-sm ${completedTasks.has('mon-1') ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>Read Biology Chapter 8</h5>
                                              <span className="px-2 py-1 text-xs font-medium rounded-full border text-orange-600 bg-orange-50 border-orange-200">Med</span>
                                            </div>
                                            <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                                              <div className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" />
                                                <span>1.5h estimated</span>
                                              </div>
                                              <div className="flex items-center gap-1">
                                                <BookOpen className="h-3 w-3" />
                                                <span>Biology 101</span>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      {/* Task 2 */}
                                      <div
                                        className={`border rounded-lg p-3 cursor-pointer transition-all ${completedTasks.has('mon-2') ? 'bg-green-50 border-green-200 opacity-75' : 'bg-[var(--card)] border-[var(--border)] hover:shadow-sm'}`}
                                        onClick={() => toggleTaskComplete('mon-2')}
                                      >
                                        <div className="flex items-start gap-3">
                                          {completedTasks.has('mon-2') ? (
                                            <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                                          ) : (
                                            <div className="h-5 w-5 rounded-full border-2 border-[var(--border)] mt-0.5 flex-shrink-0 hover:border-blue-500" />
                                          )}
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                              <h5 className={`font-medium text-sm ${completedTasks.has('mon-2') ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>Start Essay Draft</h5>
                                              <span className="px-2 py-1 text-xs font-medium rounded-full border text-orange-600 bg-orange-50 border-orange-200">Med</span>
                                            </div>
                                            <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                                              <div className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" />
                                                <span>1.5h estimated</span>
                                              </div>
                                              <div className="flex items-center gap-1">
                                                <BookOpen className="h-3 w-3" />
                                                <span>English Comp</span>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* Tuesday - Static (not interactive) */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)]">
                                  <div className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
                                      <div>
                                        <h4 className="font-medium text-[var(--text-primary)]">Tuesday</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            4h total
                                          </span>
                                          <span className="text-xs text-[var(--text-secondary)]">0/3 completed</span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="w-2 h-2 bg-red-500 rounded-full" title="High priority" />
                                      <span className="text-sm font-medium text-[var(--text-secondary)]">3</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Wednesday - Static (not interactive) */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)]">
                                  <div className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
                                      <div>
                                        <h4 className="font-medium text-[var(--text-primary)]">Wednesday</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            5h total
                                          </span>
                                          <span className="text-xs text-[var(--text-secondary)]">0/3 completed</span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="w-2 h-2 bg-red-500 rounded-full" title="High priority" />
                                      <div className="w-2 h-2 bg-orange-500 rounded-full" title="Medium priority" />
                                      <span className="text-sm font-medium text-[var(--text-secondary)]">3</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Thursday - Static (not interactive) */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)]">
                                  <div className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
                                      <div>
                                        <h4 className="font-medium text-[var(--text-primary)]">Thursday</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            3h total
                                          </span>
                                          <span className="text-xs text-[var(--text-secondary)]">0/2 completed</span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="w-2 h-2 bg-orange-500 rounded-full" />
                                      <span className="text-sm font-medium text-[var(--text-secondary)]">2</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Friday - Static (not interactive) */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)]">
                                  <div className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
                                      <div>
                                        <h4 className="font-medium text-[var(--text-primary)]">Friday</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            2h total
                                          </span>
                                          <span className="text-xs text-[var(--text-secondary)]">0/2 completed</span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="w-2 h-2 bg-orange-500 rounded-full" title="Medium priority" />
                                      <span className="text-sm font-medium text-[var(--text-secondary)]">2</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Saturday */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)] opacity-60">
                                  <div className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <div className="w-4 h-4" />
                                      <h4 className="font-medium text-[var(--text-primary)]">Saturday</h4>
                                    </div>
                                  </div>
                                  <div className="px-4 pb-4">
                                    <p className="text-xs text-[var(--text-secondary)] italic">No tasks scheduled</p>
                                  </div>
                                </div>

                                {/* Sunday */}
                                <div className="border border-[var(--border)] rounded-lg bg-[var(--card)] opacity-60">
                                  <div className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <div className="w-4 h-4" />
                                      <h4 className="font-medium text-[var(--text-primary)]">Sunday</h4>
                                    </div>
                                  </div>
                                  <div className="px-4 pb-4">
                                    <p className="text-xs text-[var(--text-secondary)] italic">No tasks scheduled</p>
                                  </div>
                                </div>
                              </div>
                              )}
                            </div>
                          </section>
                        </div>
                      </div>
                    </div>
                  )}
                  {previewView === 'ai-tools' && (
                    /* AI Tools View - Lecture Summarizer Demo */
                    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--muted)] pt-4 px-2 pb-2 sm:p-4">
                      {/* Lecture Summarizer Card */}
                      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] shadow-sm overflow-hidden flex-1 flex flex-col">
                          {/* Tool Header */}
                          <div className="border-b border-[var(--border)] px-3 sm:px-5 py-3 sm:py-4 flex items-center justify-between">
                            <div className="flex items-center gap-2 sm:gap-3">
                              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                                <Mic className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                              </div>
                              <div>
                                <h3 className="font-semibold text-[var(--text-primary)] text-sm sm:text-base">Lecture Summarizer</h3>
                                <p className="text-xs text-[var(--text-secondary)] hidden sm:block">AI-powered transcription & summarization</p>
                              </div>
                            </div>
                            {summarizerState === 'complete' && (
                              <button
                                onClick={() => {
                                  setSummarizerState('empty');
                                  setHighlightedSentences(new Set());
                                  setSummaryPoints([]);
                                  setSummarizerProgress(0);
                                }}
                                className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors rounded-md hover:bg-[var(--muted)]"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Reset</span>
                              </button>
                            )}
                          </div>

                          {/* Tool Content */}
                          <div className="p-3 sm:p-5 flex-1 flex flex-col min-h-0 overflow-hidden">
                            {/* Empty State */}
                            {summarizerState === 'empty' && (
                              <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-[var(--muted)] rounded-2xl flex items-center justify-center mb-3 sm:mb-4">
                                  <FileSearch className="h-6 w-6 sm:h-8 sm:w-8 text-[var(--text-secondary)]" />
                                </div>
                                <h3 className="text-base sm:text-lg font-medium text-[var(--text-primary)] mb-1 sm:mb-2">Upload a Lecture</h3>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-4 sm:mb-6 max-w-sm">
                                  Upload audio, video, or text and watch AI extract key concepts and generate a summary.
                                </p>
                                <button
                                  onClick={handleStartSummarizer}
                                  className="h-10 sm:h-11 px-4 sm:px-6 flex items-center gap-2 rounded-lg bg-[var(--glide-blue)] text-white font-medium text-sm sm:text-base hover:bg-[var(--glide-blue)]/90 transition-colors cursor-pointer demo-button-glow"
                                >
                                  <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                                  <span className="hidden sm:inline">Try Demo with Sample Lecture</span>
                                  <span className="sm:hidden">Try Demo</span>
                                </button>
                              </div>
                            )}

                            {/* Processing/Complete State */}
                            {(summarizerState === 'processing' || summarizerState === 'complete') && (
                              <div className="flex-1 flex flex-col sm:grid sm:grid-cols-2 gap-3 sm:gap-4 min-h-0 overflow-hidden">
                                {/* Left - Transcript */}
                                <div className="bg-[var(--muted)] rounded-lg p-3 sm:p-4 border border-[var(--border)] flex flex-col min-h-0 overflow-hidden flex-1 sm:flex-auto">
                                  <div className="flex items-center gap-2 mb-2 sm:mb-3">
                                    <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--text-secondary)]" />
                                    <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">Transcript</span>
                                    {summarizerState === 'processing' && highlightedSentences.size < lectureTranscript.filter(s => s.isKey).length && (
                                      <span className="text-xs text-blue-500 animate-pulse ml-auto">Analyzing...</span>
                                    )}
                                  </div>
                                  <div className="flex-1 space-y-1.5 sm:space-y-2 text-xs sm:text-sm overflow-y-auto pr-1 sm:pr-2">
                                    {lectureTranscript.map((sentence) => (
                                      <p
                                        key={sentence.id}
                                        className={`leading-relaxed transition-all duration-500 ${
                                          highlightedSentences.has(sentence.id)
                                            ? 'text-[var(--text-primary)] bg-blue-100 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded -mx-1.5 sm:-mx-2 border-l-2 border-blue-500'
                                            : 'text-[var(--text-secondary)]'
                                        }`}
                                      >
                                        {sentence.text}
                                      </p>
                                    ))}
                                  </div>
                                </div>

                                {/* Right - Summary */}
                                <div className="bg-[var(--muted)] rounded-lg p-3 sm:p-4 border border-[var(--border)] flex flex-col min-h-0 overflow-hidden flex-1 sm:flex-auto">
                                  <div className="flex items-center gap-2 mb-2 sm:mb-3">
                                    <Lightbulb className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-500" />
                                    <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">AI Summary</span>
                                    {summarizerState === 'processing' && summaryPoints.length > 0 && summaryPoints.length < fullSummaryPoints.length && (
                                      <span className="text-xs text-amber-500 animate-pulse ml-auto">Generating...</span>
                                    )}
                                  </div>

                                  <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
                                    {summaryPoints.length === 0 && summarizerState === 'processing' && (
                                      <div className="flex-1 flex flex-col items-center justify-center text-center">
                                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 border-[var(--border)] border-t-blue-500 animate-spin mb-2 sm:mb-3" />
                                        <p className="text-xs text-[var(--text-secondary)]">Extracting key concepts...</p>
                                      </div>
                                    )}

                                    {summaryPoints.filter(p => p).length > 0 && (
                                      <div className="flex-1 space-y-2 sm:space-y-2.5">
                                        <div className="text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-1.5 sm:mb-2">Key Points</div>
                                        {summaryPoints.filter(p => p).map((point, index) => (
                                          <div
                                            key={index}
                                            className="flex items-start gap-2 sm:gap-2.5 animate-in slide-in-from-bottom-2 duration-300"
                                          >
                                            <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                              <CheckCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-500" />
                                            </div>
                                            <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">{point}</p>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {summarizerState === 'complete' && (
                                      <div className="mt-auto pt-2 sm:pt-3 border-t border-[var(--border)]">
                                        <div className="flex items-center gap-2 text-xs text-emerald-600">
                                          <CheckCircle className="w-3.5 h-3.5" />
                                          <span>Summary complete</span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Progress Bar */}
                            {summarizerState === 'processing' && (
                              <div className="mt-3 sm:mt-4">
                                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1 sm:mb-1.5">
                                  <span>Processing...</span>
                                  <span>{summarizerProgress}%</span>
                                </div>
                                <div className="h-1 sm:h-1.5 bg-[var(--muted)] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-300"
                                    style={{ width: `${summarizerProgress}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                  )}
                </div>

                </div>
            </div>
          </div>
        </section>

        {/* AI Tools Section - Bold Redesign */}
        <section id="ai-tools" className="py-24 bg-gradient-to-b from-[var(--background)] to-slate-50 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Big Bold Header */}
            <div className="text-center mb-16">
              <h2 className="text-5xl md:text-7xl font-black mb-6 text-[var(--text-primary)]">
                AI That Actually Works.
              </h2>
              <p className="text-xl md:text-2xl text-[var(--text-secondary)] max-w-2xl mx-auto">
                15 AI tools. Zero setup. All built in.
              </p>
            </div>

          </div>

          {/* Floating Tool Pills - Full Width Edge to Edge */}
          <div className="relative py-12 overflow-hidden">
            {/* Gradient overlay for depth - edge fades */}
            <div className="absolute inset-y-0 left-0 w-24 md:w-40 bg-gradient-to-r from-[#f8fafc] to-transparent z-20 pointer-events-none" />
            <div className="absolute inset-y-0 right-0 w-24 md:w-40 bg-gradient-to-l from-[#f8fafc] to-transparent z-20 pointer-events-none" />

            {/* Row 1 - Scrolling left */}
            <div className="flex gap-4 mb-4 animate-marquee-slow">
              {['Learning Assistant', 'Lecture Notes', 'Study Guides', 'Practice Quizzes', 'Flashcards', 'Citation Generator', 'Document Analysis', 'Notes Chat', 'Learning Assistant', 'Lecture Notes', 'Study Guides', 'Practice Quizzes', 'Flashcards', 'Citation Generator', 'Document Analysis', 'Notes Chat'].map((tool, i) => (
                <div key={i} className="flex-shrink-0 px-6 py-3 bg-[var(--card)] rounded-full border border-[var(--border)] shadow-sm hover:shadow-md hover:border-[var(--blue-accent)] transition-all cursor-default">
                  <span className="text-sm font-medium text-[var(--text-primary)] whitespace-nowrap">{tool}</span>
                </div>
              ))}
            </div>

            {/* Row 2 - Scrolling right */}
            <div className="flex gap-4 mb-4 animate-marquee-slow-reverse">
              {['OCR Scanner', 'Outline Generator', 'Grade Predictor', 'Weekly Planner', 'Resource Finder', 'Video Recommender', 'Academic Analytics', 'GPA Tracker', 'OCR Scanner', 'Outline Generator', 'Grade Predictor', 'Weekly Planner', 'Resource Finder', 'Video Recommender', 'Academic Analytics', 'GPA Tracker'].map((tool, i) => (
                <div key={i} className="flex-shrink-0 px-6 py-3 bg-[var(--card)] rounded-full border border-[var(--border)] shadow-sm hover:shadow-md hover:border-[var(--blue-accent)] transition-all cursor-default">
                  <span className="text-sm font-medium text-[var(--text-primary)] whitespace-nowrap">{tool}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Notification System Showcase */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-20 pb-8">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              {/* Left side - iPhone mockup with SMS */}
              <div className="flex justify-center order-2 md:order-1">
                <div className="relative">
                  {/* iPhone frame */}
                  <div className="w-[280px] h-[580px] bg-[#1c1c1e] rounded-[50px] p-[12px] shadow-2xl">
                    {/* Dynamic Island */}
                    <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-[76px] h-[22px] bg-black rounded-full z-20"></div>

                    {/* Phone screen */}
                    <div className="w-full h-full bg-[var(--card)] rounded-[38px] overflow-hidden relative">
                      {/* Status bar */}
                      <div className="h-10 flex items-center justify-between px-6 pt-1">
                        <span className="text-black text-[15px] font-semibold">9:41</span>
                        <div className="flex items-center gap-[2px]">
                          <svg className="w-[14px] h-[10px]" viewBox="0 0 18 12" fill="black">
                            <path d="M1 4C1 3.44772 1.44772 3 2 3H3C3.55228 3 4 3.44772 4 4V11C4 11.5523 3.55228 12 3 12H2C1.44772 12 1 11.5523 1 11V4Z"/>
                            <path d="M5.5 2.5C5.5 1.94772 5.94772 1.5 6.5 1.5H7.5C8.05228 1.5 8.5 1.94772 8.5 2.5V11C8.5 11.5523 8.05228 12 7.5 12H6.5C5.94772 12 5.5 11.5523 5.5 11V2.5Z"/>
                            <path d="M10 1C10 0.447715 10.4477 0 11 0H12C12.5523 0 13 0.447715 13 1V11C13 11.5523 12.5523 12 12 12H11C10.4477 12 10 11.5523 10 11V1Z"/>
                            <path d="M14.5 2.5C14.5 1.94772 14.9477 1.5 15.5 1.5H16.5C17.0523 1.5 17.5 1.94772 17.5 2.5V11C17.5 11.5523 17.0523 12 16.5 12H15.5C14.9477 12 14.5 11.5523 14.5 11V2.5Z" fillOpacity="0.3"/>
                          </svg>
                          <svg className="w-[12px] h-[9px]" viewBox="0 0 15 11" fill="black">
                            <path d="M7.5 2.5C9.433 2.5 11.176 3.264 12.435 4.523L13.5 3.458C11.936 1.894 9.821 0.938 7.5 0.938C5.179 0.938 3.064 1.894 1.5 3.458L2.565 4.523C3.824 3.264 5.567 2.5 7.5 2.5Z"/>
                            <path d="M4.697 6.656L7.5 9.459L10.303 6.656C9.522 5.875 8.489 5.438 7.5 5.438C6.511 5.438 5.478 5.875 4.697 6.656Z"/>
                          </svg>
                          <div className="w-[20px] h-[10px] relative">
                            <div className="w-[18px] h-[9px] border-[1.5px] border-black rounded-[2px]">
                              <div className="w-[12px] h-[5px] bg-black rounded-[1px] m-[0.5px]"></div>
                            </div>
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[1px] h-[4px] bg-black rounded-r-sm"></div>
                          </div>
                        </div>
                      </div>

                      {/* Messages header */}
                      <div className="px-4 pt-2 pb-3 border-b border-gray-100">
                        <p className="text-center text-[var(--text-secondary)] text-[11px]">Text Message</p>
                        <p className="text-center font-semibold text-black text-[17px]">Glide</p>
                      </div>

                      {/* SMS Messages */}
                      <div className="p-4 space-y-4">
                        {/* Message 1 */}
                        <div className="animate-notification-1">
                          <div className="bg-[#e5e5ea] rounded-[18px] rounded-bl-[5px] px-4 py-3 max-w-[85%]">
                            <p className="text-[15px] text-black leading-snug">Reminder: Research Paper due tomorrow at 11:59 PM (ENG 201)</p>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 ml-3">Yesterday, 6:00 PM</p>
                        </div>

                        {/* Message 2 */}
                        <div className="animate-notification-2">
                          <div className="bg-[#e5e5ea] rounded-[18px] rounded-bl-[5px] px-4 py-3 max-w-[85%]">
                            <p className="text-[15px] text-black leading-snug">Reminder: Research Paper due today at 11:59 PM (ENG 201)</p>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 ml-3">Today, 9:00 AM</p>
                        </div>

                        {/* Message 3 */}
                        <div className="animate-notification-3">
                          <div className="bg-[#e5e5ea] rounded-[18px] rounded-bl-[5px] px-4 py-3 max-w-[85%]">
                            <p className="text-[15px] text-black leading-snug">Reminder: Problem Set 5 due in 3 hours (MATH 341)</p>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 ml-3">Today, 8:59 PM</p>
                        </div>
                      </div>

                      {/* Home indicator */}
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[120px] h-[5px] bg-black rounded-full"></div>
                    </div>
                  </div>

                  {/* Decorative glow */}
                  <div className="absolute -inset-6 bg-blue-500/20 rounded-[60px] blur-2xl -z-10"></div>
                </div>
              </div>

              {/* Right side - Text content */}
              <div className="order-1 md:order-2">
                <h3 className="text-3xl md:text-4xl font-bold text-[var(--text-primary)] mb-6">
                  Never Miss a Deadline Again.
                </h3>
                <p className="text-lg text-[var(--text-secondary)] mb-8">
                  Canvas notifications are a mess. Important due dates get buried under announcements, discussions, and grade updates.
                  <span className="text-[var(--text-primary)] font-medium"> Glide texts you what actually matters.</span>
                </p>

                <ul className="space-y-3 text-[var(--text-secondary)]">
                  <li className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span>SMS reminder the day before</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span>Another reminder the day of</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span>Disable per class if you want</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

        </section>

        {/* Unified UI/UX Section */}
        <section className="py-24 bg-slate-50 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Mobile Header - only shown on mobile */}
            <div className="text-center mb-16 md:hidden">
              <h2 className="text-5xl font-black mb-6 text-[var(--text-primary)]">
                One Interface. Everywhere.
              </h2>
              <p className="text-xl text-[var(--text-secondary)] max-w-3xl mx-auto">
                Same flow on phone and laptop. No learning curve. No context switching.
              </p>
            </div>

            {/* Visual - Side by side devices */}
            <div className="relative">
              {/* Desktop view */}
              <div className="hidden md:block">
                <div className="flex items-center justify-center gap-8 lg:gap-12">
                  {/* Laptop mockup with title */}
                  <div className="relative flex-shrink-0">
                    {/* "One Interface." title sitting on laptop */}
                    <h2 className="text-5xl lg:text-6xl font-black text-[var(--text-primary)] text-center mb-4">
                      One Interface.
                    </h2>
                    {/* Glow effect */}
                    <div className="absolute -inset-8 top-16 bg-[var(--glide-blue)]/10 rounded-[60px] blur-3xl"></div>
                    <div className="relative w-[520px] lg:w-[580px] bg-slate-900 rounded-t-xl p-2">
                      {/* Browser bar */}
                      <div className="bg-slate-800 rounded-lg px-4 py-2 flex items-center gap-3 mb-2">
                        <div className="flex gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-red-400"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-yellow-400"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-green-400"></div>
                        </div>
                        <div className="flex-1 bg-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-400 text-center">glide.study</div>
                      </div>
                      {/* Screen content - with sidebar */}
                      <div className="bg-[var(--card)] rounded-lg overflow-hidden flex min-h-[300px]">
                        {/* Sidebar */}
                        <div className="w-[130px] bg-slate-50 border-r border-slate-200 p-3 flex flex-col">
                          <div className="flex items-center gap-2 mb-5">
                            <div className="w-6 h-6 bg-gradient-to-br from-[var(--glide-blue)] to-indigo-600 rounded-lg"></div>
                            <span className="font-bold text-slate-800 text-sm">Glide</span>
                          </div>
                          <nav className="space-y-0.5">
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-slate-400 text-[11px]">
                              <div className="w-3.5 h-3.5 bg-slate-300 rounded"></div>
                              <span>Dashboard</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[var(--glide-blue)]/10 text-[var(--glide-blue)] text-[11px] font-medium">
                              <div className="w-3.5 h-3.5 bg-[var(--glide-blue)]/40 rounded"></div>
                              <span>Courses</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-slate-400 text-[11px]">
                              <div className="w-3.5 h-3.5 bg-slate-300 rounded"></div>
                              <span>Calendar</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-slate-400 text-[11px]">
                              <div className="w-3.5 h-3.5 bg-slate-300 rounded"></div>
                              <span>Planner</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-slate-400 text-[11px]">
                              <div className="w-3.5 h-3.5 bg-slate-300 rounded"></div>
                              <span>AI Tools</span>
                            </div>
                          </nav>
                        </div>
                        {/* Main content */}
                        <div className="flex-1 p-4 bg-[var(--card)]">
                          <div className="h-3 bg-slate-200 rounded w-1/5 mb-4"></div>
                          <div className="grid grid-cols-3 gap-3">
                            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                              <div className="w-6 h-6 bg-amber-200 rounded-lg mb-2"></div>
                              <div className="h-2 bg-slate-200 rounded w-3/4 mb-1"></div>
                              <div className="h-1.5 bg-slate-100 rounded w-1/2"></div>
                            </div>
                            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                              <div className="w-6 h-6 bg-blue-200 rounded-lg mb-2"></div>
                              <div className="h-2 bg-slate-200 rounded w-3/4 mb-1"></div>
                              <div className="h-1.5 bg-slate-100 rounded w-1/2"></div>
                            </div>
                            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                              <div className="w-6 h-6 bg-green-200 rounded-lg mb-2"></div>
                              <div className="h-2 bg-slate-200 rounded w-3/4 mb-1"></div>
                              <div className="h-1.5 bg-slate-100 rounded w-1/2"></div>
                            </div>
                          </div>
                          <div className="mt-3 bg-slate-50 rounded-xl p-3 border border-slate-100">
                            <div className="h-2 bg-slate-200 rounded w-1/5 mb-2"></div>
                            <div className="space-y-1.5">
                              <div className="h-7 bg-[var(--card)] rounded-lg border border-slate-100"></div>
                              <div className="h-7 bg-[var(--card)] rounded-lg border border-slate-100"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Laptop base */}
                    <div className="w-[560px] lg:w-[620px] h-4 bg-slate-800 rounded-b-xl mx-auto"></div>
                    <div className="w-[180px] h-2 bg-slate-700 rounded-b mx-auto"></div>
                  </div>

                  {/* Phone mockup with vertical title */}
                  <div className="flex items-center gap-4 flex-shrink-0">
                    {/* "Everywhere." vertical text */}
                    <h2 className="text-5xl lg:text-6xl font-black text-[var(--text-primary)] writing-mode-vertical rotate-180" style={{ writingMode: 'vertical-rl' }}>
                      Everywhere.
                    </h2>
                    <div className="relative">
                      {/* Glow effect */}
                      <div className="absolute -inset-6 bg-[var(--glide-blue)]/10 rounded-[50px] blur-2xl"></div>
                      <div className="relative w-[220px] h-[450px] bg-slate-900 rounded-[40px] p-2.5 shadow-2xl">
                      {/* Dynamic Island */}
                      <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[70px] h-[24px] bg-black rounded-full z-20"></div>
                      {/* Screen */}
                      <div className="w-full h-full bg-[var(--card)] rounded-[32px] overflow-hidden relative flex flex-col">
                        {/* Header */}
                        <div className="bg-[var(--card)] px-4 pt-10 pb-3 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 bg-gradient-to-br from-[var(--glide-blue)] to-indigo-600 rounded-lg"></div>
                            <span className="font-bold text-slate-800">Courses</span>
                          </div>
                        </div>
                        {/* Content */}
                        <div className="flex-1 p-3 bg-slate-50 overflow-hidden">
                          <div className="space-y-2.5">
                            <div className="bg-[var(--card)] rounded-xl p-3 border border-slate-200 shadow-sm">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-amber-200 rounded-lg"></div>
                                <div className="flex-1">
                                  <div className="h-2.5 bg-slate-200 rounded w-3/4 mb-1"></div>
                                  <div className="h-2 bg-slate-100 rounded w-1/2"></div>
                                </div>
                              </div>
                            </div>
                            <div className="bg-[var(--card)] rounded-xl p-3 border border-slate-200 shadow-sm">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-blue-200 rounded-lg"></div>
                                <div className="flex-1">
                                  <div className="h-2.5 bg-slate-200 rounded w-3/4 mb-1"></div>
                                  <div className="h-2 bg-slate-100 rounded w-1/2"></div>
                                </div>
                              </div>
                            </div>
                            <div className="bg-[var(--card)] rounded-xl p-3 border border-slate-200 shadow-sm">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-green-200 rounded-lg"></div>
                                <div className="flex-1">
                                  <div className="h-2.5 bg-slate-200 rounded w-3/4 mb-1"></div>
                                  <div className="h-2 bg-slate-100 rounded w-1/2"></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                        {/* Bottom Navigation */}
                        <div className="bg-[var(--card)] border-t border-slate-200 px-2 py-2 pb-6">
                          <div className="flex justify-around">
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="w-5 h-5 bg-slate-300 rounded"></div>
                              <span className="text-[9px] text-slate-400">Home</span>
                            </div>
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="w-5 h-5 bg-[var(--glide-blue)]/40 rounded"></div>
                              <span className="text-[9px] text-[var(--glide-blue)] font-medium">Courses</span>
                            </div>
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="w-5 h-5 bg-slate-300 rounded"></div>
                              <span className="text-[9px] text-slate-400">Calendar</span>
                            </div>
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="w-5 h-5 bg-slate-300 rounded"></div>
                              <span className="text-[9px] text-slate-400">AI</span>
                            </div>
                          </div>
                        </div>
                        {/* Home indicator */}
                        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[80px] h-1 bg-black rounded-full"></div>
                      </div>
                    </div>
                    </div>
                  </div>
                </div>

                {/* Subtitle - below mockups */}
                <p className="text-xl md:text-2xl text-[var(--text-secondary)] max-w-3xl mx-auto text-center mt-12">
                  Same flow on phone and laptop. No learning curve. No context switching.
                </p>

                {/* Benefits row - inline pills */}
                <div className="mt-10 flex justify-center gap-4">
                  <div className="flex items-center gap-3 bg-slate-100 rounded-full px-5 py-3">
                    <Layers className="w-5 h-5 text-[var(--glide-blue)]" />
                    <span className="font-medium text-[var(--text-primary)]">Intuitive Layout</span>
                  </div>
                  <div className="flex items-center gap-3 bg-slate-100 rounded-full px-5 py-3">
                    <RefreshCw className="w-5 h-5 text-[var(--glide-blue)]" />
                    <span className="font-medium text-[var(--text-primary)]">One Button Sync</span>
                  </div>
                  <div className="flex items-center gap-3 bg-slate-100 rounded-full px-5 py-3">
                    <Zap className="w-5 h-5 text-[var(--glide-blue)]" />
                    <span className="font-medium text-[var(--text-primary)]">Zero Learning Curve</span>
                  </div>
                </div>
              </div>

              {/* Mobile view */}
              <div className="md:hidden">
                <div className="flex flex-col items-center gap-6">
                  {/* Stacked device preview */}
                  <div className="relative">
                    {/* Mini laptop */}
                    <div className="w-[280px] bg-slate-900 rounded-t-lg p-1.5 shadow-xl">
                      <div className="bg-[var(--card)] rounded overflow-hidden">
                        <div className="bg-gradient-to-r from-[var(--glide-blue)] to-indigo-600 px-3 py-2">
                          <span className="text-white font-bold text-sm">Glide</span>
                        </div>
                        <div className="p-3 bg-slate-50 h-[100px]">
                          <div className="grid grid-cols-3 gap-2">
                            <div className="bg-[var(--card)] rounded p-2 border border-slate-200">
                              <div className="w-4 h-4 bg-amber-100 rounded mb-1"></div>
                              <div className="h-1.5 bg-slate-200 rounded"></div>
                            </div>
                            <div className="bg-[var(--card)] rounded p-2 border border-slate-200">
                              <div className="w-4 h-4 bg-blue-100 rounded mb-1"></div>
                              <div className="h-1.5 bg-slate-200 rounded"></div>
                            </div>
                            <div className="bg-[var(--card)] rounded p-2 border border-slate-200">
                              <div className="w-4 h-4 bg-green-100 rounded mb-1"></div>
                              <div className="h-1.5 bg-slate-200 rounded"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="w-[300px] h-2 bg-slate-800 rounded-b mx-auto"></div>

                    {/* Mini phone overlay */}
                    <div className="absolute -bottom-4 -right-4 w-[100px] h-[200px] bg-slate-900 rounded-[20px] p-1 shadow-2xl">
                      <div className="w-full h-full bg-[var(--card)] rounded-[16px] overflow-hidden">
                        <div className="bg-gradient-to-r from-[var(--glide-blue)] to-indigo-600 px-2 py-3">
                          <span className="text-white font-bold text-[10px]">Glide</span>
                        </div>
                        <div className="p-2 bg-slate-50">
                          <div className="space-y-1.5">
                            <div className="bg-[var(--card)] rounded p-1.5 border border-slate-200">
                              <div className="w-3 h-3 bg-amber-100 rounded mb-1"></div>
                              <div className="h-1 bg-slate-200 rounded"></div>
                            </div>
                            <div className="bg-[var(--card)] rounded p-1.5 border border-slate-200">
                              <div className="w-3 h-3 bg-blue-100 rounded mb-1"></div>
                              <div className="h-1 bg-slate-200 rounded"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mobile benefits - compact pills */}
                  <div className="mt-8 flex flex-wrap justify-center gap-2">
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full px-4 py-2">
                      <Layers className="w-4 h-4 text-[var(--glide-blue)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">Same layout</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full px-4 py-2">
                      <RefreshCw className="w-4 h-4 text-[var(--glide-blue)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">Real-time sync</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full px-4 py-2">
                      <Zap className="w-4 h-4 text-[var(--glide-blue)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">No learning curve</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works / Security Section */}
        <section id="how-it-works" className="py-16 bg-gradient-to-b from-slate-50 to-white overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="text-center mb-8">
              <h2 className="text-5xl lg:text-6xl font-black mb-4 text-[var(--text-primary)]">
                One Key. That&apos;s It.
              </h2>
              <p className="text-xl md:text-2xl text-[var(--text-secondary)] max-w-2xl mx-auto mb-2">
                One-time login per device. No more reauthentication.
              </p>
              <p className="text-base md:text-lg text-[var(--text-secondary)]/80 max-w-xl mx-auto">
                Passwordless phone authentication means only you can access your account — not even us.
              </p>
            </div>

            {/* The Visual - Layered abstraction */}
            <div className="relative">
              {/* Desktop */}
              <div className="hidden md:block">
                {/* Main container with subtle glow */}
                <div className="relative">
                  <div className="absolute inset-0 bg-[var(--glide-blue)]/5 rounded-[40px] blur-3xl scale-105"></div>

                  {/* The stack visualization */}
                  <div className="relative bg-[var(--card)] rounded-3xl border border-[var(--border)] shadow-2xl shadow-gray-200/50 overflow-hidden">
                    {/* Top bar - mimics app header */}
                    <div className="bg-[var(--muted)] border-b border-gray-100 px-8 py-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-400"></div>
                        <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                        <div className="w-3 h-3 rounded-full bg-green-400"></div>
                      </div>
                      <div className="text-sm font-medium text-[var(--text-secondary)]">glide.study/connect</div>
                      <div className="w-20"></div>
                    </div>

                    {/* Content area */}
                    <div className="p-10">
                      {/* The three layers */}
                      <div className="flex items-stretch gap-5">
                        {/* Layer 1: Your Input */}
                        <div className="flex-1 relative group">
                          <div className="absolute inset-0 bg-[var(--glide-blue)]/5 rounded-2xl scale-105 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                          <div className="relative bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl p-7 border border-slate-200 h-full">
                            <div className="w-12 h-12 bg-[var(--glide-blue)] rounded-xl flex items-center justify-center mb-5 shadow-lg shadow-[var(--glide-blue)]/20">
                              <Key className="w-6 h-6 text-white" />
                            </div>
                            <div className="text-xs font-bold text-[var(--glide-blue)] tracking-wider mb-2">YOU DO ONCE</div>
                            <h3 className="text-xl font-bold text-[var(--text-primary)] mb-3">Paste Your API Key</h3>
                            <p className="text-[var(--text-secondary)] text-sm leading-relaxed mb-5">
                              Generate from Canvas settings. Takes 30 seconds. Never do it again on this device.
                            </p>
                            {/* Fake input */}
                            <div className="bg-[var(--card)] rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
                              <span className="text-slate-300 text-sm font-mono">••••••••••••••••</span>
                              <CheckCircle className="w-5 h-5 text-[var(--glide-blue)] ml-auto" />
                            </div>
                          </div>
                        </div>

                        {/* Arrow */}
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-full bg-[var(--glide-blue)] flex items-center justify-center shadow-lg shadow-[var(--glide-blue)]/30">
                            <ChevronRight className="w-5 h-5 text-white" />
                          </div>
                        </div>

                        {/* Layer 2: Glide Does */}
                        <div className="flex-1 relative group">
                          <div className="absolute inset-0 bg-[var(--glide-blue)]/10 rounded-2xl scale-105 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                          <div className="relative bg-gradient-to-br from-[var(--glide-blue)] to-indigo-600 rounded-2xl p-7 h-full shadow-xl shadow-[var(--glide-blue)]/20">
                            <div className="w-12 h-12 bg-[var(--card)]/20 rounded-xl flex items-center justify-center mb-5 backdrop-blur-sm">
                              <Shield className="w-6 h-6 text-white" />
                            </div>
                            <div className="text-xs font-bold text-white/70 tracking-wider mb-2">GLIDE HANDLES</div>
                            <h3 className="text-xl font-bold text-white mb-3">Everything Else</h3>
                            <ul className="space-y-2.5">
                              <li className="flex items-center gap-2.5 text-white/90 text-sm">
                                <CheckCircle className="w-4 h-4 text-white/70 flex-shrink-0" />
                                Encrypt & store securely
                              </li>
                              <li className="flex items-center gap-2.5 text-white/90 text-sm">
                                <CheckCircle className="w-4 h-4 text-white/70 flex-shrink-0" />
                                Sync courses & grades
                              </li>
                              <li className="flex items-center gap-2.5 text-white/90 text-sm">
                                <CheckCircle className="w-4 h-4 text-white/70 flex-shrink-0" />
                                Easy submissions
                              </li>
                              <li className="flex items-center gap-2.5 text-white/90 text-sm">
                                <CheckCircle className="w-4 h-4 text-white/70 flex-shrink-0" />
                                Send deadline reminders
                              </li>
                            </ul>
                          </div>
                        </div>

                        {/* Arrow */}
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                            <ChevronRight className="w-5 h-5 text-slate-400" />
                          </div>
                        </div>

                        {/* Layer 3: Canvas - What you skip */}
                        <div className="flex-1 relative">
                          <div className="relative bg-slate-50 rounded-2xl p-7 border-2 border-dashed border-slate-200 h-full">
                            <div className="w-12 h-12 bg-slate-200 rounded-xl flex items-center justify-center mb-5">
                              <span className="text-lg font-bold text-slate-400">C</span>
                            </div>
                            <div className="text-xs font-bold text-slate-400 tracking-wider mb-2">YOU SKIP</div>
                            <h3 className="text-xl font-bold text-slate-400 mb-3">Canvas Hassle</h3>
                            <ul className="space-y-2.5">
                              <li className="flex items-center gap-2.5 text-slate-400 text-sm">
                                <span className="w-4 h-4 flex items-center justify-center text-slate-300">✕</span>
                                Slow page loads
                              </li>
                              <li className="flex items-center gap-2.5 text-slate-400 text-sm">
                                <span className="w-4 h-4 flex items-center justify-center text-slate-300">✕</span>
                                Confusing navigation
                              </li>
                              <li className="flex items-center gap-2.5 text-slate-400 text-sm">
                                <span className="w-4 h-4 flex items-center justify-center text-slate-300">✕</span>
                                Missed notifications
                              </li>
                              <li className="flex items-center gap-2.5 text-slate-400 text-sm">
                                <span className="w-4 h-4 flex items-center justify-center text-slate-300">✕</span>
                                Constant re-login
                              </li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobile */}
              <div className="md:hidden space-y-4">
                {/* Card 1 */}
                <div className="bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-lg">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[var(--glide-blue)] rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-[var(--glide-blue)]/20">
                      <Key className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[var(--glide-blue)] tracking-wider mb-1">YOU DO ONCE</div>
                      <h3 className="text-lg font-bold text-[var(--text-primary)] mb-1">Paste API Key</h3>
                      <p className="text-sm text-[var(--text-secondary)]">30 seconds. Never again on this device.</p>
                    </div>
                  </div>
                </div>

                {/* Arrow down */}
                <div className="flex justify-center">
                  <ChevronDown className="w-6 h-6 text-[var(--glide-blue)]" />
                </div>

                {/* Card 2 - Glide */}
                <div className="bg-gradient-to-br from-[var(--glide-blue)] to-indigo-600 rounded-2xl p-6 shadow-lg shadow-[var(--glide-blue)]/20">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[var(--card)]/20 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Shield className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white/70 tracking-wider mb-1">GLIDE HANDLES</div>
                      <h3 className="text-lg font-bold text-white mb-2">Everything Else</h3>
                      <ul className="space-y-1.5">
                        <li className="flex items-center gap-2 text-white/90 text-sm">
                          <CheckCircle className="w-3.5 h-3.5 text-white/70" />
                          Encrypt & sync
                        </li>
                        <li className="flex items-center gap-2 text-white/90 text-sm">
                          <CheckCircle className="w-3.5 h-3.5 text-white/70" />
                          Submit for you
                        </li>
                        <li className="flex items-center gap-2 text-white/90 text-sm">
                          <CheckCircle className="w-3.5 h-3.5 text-white/70" />
                          Send reminders
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Arrow down */}
                <div className="flex justify-center">
                  <ChevronDown className="w-6 h-6 text-slate-300" />
                </div>

                {/* Card 3 - Canvas */}
                <div className="bg-slate-50 rounded-2xl p-6 border-2 border-dashed border-slate-200">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-slate-200 rounded-xl flex items-center justify-center flex-shrink-0">
                      <span className="text-lg font-bold text-slate-400">C</span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400 tracking-wider mb-1">YOU SKIP</div>
                      <h3 className="text-lg font-bold text-slate-400 mb-2">Canvas Hassle</h3>
                      <ul className="space-y-1">
                        <li className="text-slate-400 text-sm">✕ Slow loads</li>
                        <li className="text-slate-400 text-sm">✕ Confusing UI</li>
                        <li className="text-slate-400 text-sm">✕ Constant re-login</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Security line - minimal */}
            <div className="mt-8 flex justify-center">
              <div className="flex flex-wrap justify-center items-center gap-4 md:gap-6 text-sm text-[var(--text-secondary)]">
                <span className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[var(--glide-blue)]" />
                  AES-256 encryption
                </span>
                <span className="hidden md:block w-1 h-1 rounded-full bg-slate-300"></span>
                <span>No password stored</span>
                <span className="hidden md:block w-1 h-1 rounded-full bg-slate-300"></span>
                <span>Revoke anytime</span>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-24 bg-[var(--card)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold mb-4 text-[var(--text-primary)]">
                Simple, Student-Friendly Pricing
              </h2>
              <p className="text-xl text-[var(--text-secondary)] max-w-2xl mx-auto">
                {SALE_CONFIG.enabled
                  ? `🎉 ${SALE_CONFIG.discountPercent}% off all plans! Limited time offer.`
                  : 'Less than a coffee. More than a grade boost.'}
              </p>
            </div>

            {/* Billing Toggle */}
            <div className="flex justify-center mb-12">
              <div className="inline-flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
                <button
                  onClick={() => setBillingInterval('month')}
                  className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
                    billingInterval === 'month'
                      ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  Monthly
                  {SALE_CONFIG.enabled && (
                    <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">
                      {SALE_CONFIG.discountPercent}% OFF
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setBillingInterval('year')}
                  className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
                    billingInterval === 'year'
                      ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  Annual
                  {SALE_CONFIG.enabled && (
                    <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">
                      {SALE_CONFIG.discountPercent}% OFF
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {/* Starter Plan */}
              <div className="bg-[var(--background)] rounded-2xl p-8 border border-[var(--nav-border)]">
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Glide</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    {(() => {
                      const pricing = billingInterval === 'month'
                        ? getSubscriptionPrice('glide', 'monthly')
                        : getSubscriptionPrice('glide', 'annual');
                      return pricing.onSale ? (
                        <>
                          <span className="text-5xl font-bold text-[var(--text-primary)]">${formatPrice(pricing.salePrice)}</span>
                          <span className="text-2xl text-[var(--text-secondary)] line-through ml-2">${pricing.basePrice}</span>
                          <span className="text-[var(--text-secondary)]">/{billingInterval === 'month' ? 'month' : 'year'}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-5xl font-bold text-[var(--text-primary)]">${pricing.basePrice}</span>
                          <span className="text-[var(--text-secondary)]">/{billingInterval === 'month' ? 'month' : 'year'}</span>
                        </>
                      );
                    })()}
                  </div>
                  {billingInterval === 'year' && (
                    <p className="text-xs text-green-600 font-medium mt-1">
                      Save with annual billing
                    </p>
                  )}
                  <p className="text-sm text-[var(--text-secondary)] mt-2">The essentials to stay on track</p>
                </div>

                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Full Canvas integration</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>SMS deadline reminders</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Smart calendar & planner</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Grade tracking</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Course management</span>
                  </li>
                </ul>

                <button
                  onClick={handleGetStarted}
                  className="w-full py-3 bg-[var(--nav-bg)] hover:bg-[var(--muted)] text-[var(--text-primary)] rounded-xl font-semibold transition-all border border-[var(--nav-border)] cursor-pointer"
                >
                  Get Started
                </button>
              </div>

              {/* Pro Plan */}
              <div className="bg-[var(--background)] rounded-2xl p-8 border-2 border-[var(--blue-accent)] relative">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-[var(--blue-accent)] text-white text-xs font-bold px-3 py-1 rounded-full">MOST POPULAR</span>
                </div>
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Pro</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    {(() => {
                      const pricing = billingInterval === 'month'
                        ? getSubscriptionPrice('pro', 'monthly')
                        : getSubscriptionPrice('pro', 'annual');
                      return pricing.onSale ? (
                        <>
                          <span className="text-5xl font-bold text-[var(--text-primary)]">${formatPrice(pricing.salePrice)}</span>
                          <span className="text-2xl text-[var(--text-secondary)] line-through ml-2">${pricing.basePrice}</span>
                          <span className="text-[var(--text-secondary)]">/{billingInterval === 'month' ? 'month' : 'year'}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-5xl font-bold text-[var(--text-primary)]">${pricing.basePrice}</span>
                          <span className="text-[var(--text-secondary)]">/{billingInterval === 'month' ? 'month' : 'year'}</span>
                        </>
                      );
                    })()}
                  </div>
                  {billingInterval === 'year' && (
                    <p className="text-xs text-green-600 font-medium mt-1">
                      Save with annual billing
                    </p>
                  )}
                  <p className="text-sm text-[var(--text-secondary)] mt-2">Unlock the AI advantage</p>
                </div>

                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Everything in Glide</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span className="font-medium text-[var(--text-primary)]">All 15+ AI tools</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>AI study guides & flashcards</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Learning assistant</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Priority support</span>
                  </li>
                </ul>

                <button
                  onClick={handleGetStarted}
                  className="w-full py-3 bg-[var(--blue-accent)] hover:bg-[var(--blue-accent-hover)] text-white rounded-xl font-semibold transition-all cursor-pointer"
                >
                  Get Pro
                </button>
              </div>

              {/* Ultimate Plan */}
              <div className="bg-[var(--background)] rounded-2xl p-8 border border-[var(--nav-border)]">
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Ultimate</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    {(() => {
                      const pricing = billingInterval === 'month'
                        ? getSubscriptionPrice('ultimate', 'monthly')
                        : getSubscriptionPrice('ultimate', 'annual');
                      return pricing.onSale ? (
                        <>
                          <span className="text-5xl font-bold text-[var(--text-primary)]">${formatPrice(pricing.salePrice)}</span>
                          <span className="text-2xl text-[var(--text-secondary)] line-through ml-2">${pricing.basePrice}</span>
                          <span className="text-[var(--text-secondary)]">/{billingInterval === 'month' ? 'month' : 'year'}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-5xl font-bold text-[var(--text-primary)]">${pricing.basePrice}</span>
                          <span className="text-[var(--text-secondary)]">/{billingInterval === 'month' ? 'month' : 'year'}</span>
                        </>
                      );
                    })()}
                  </div>
                  {billingInterval === 'year' && (
                    <p className="text-xs text-green-600 font-medium mt-1">
                      Save with annual billing
                    </p>
                  )}
                  <p className="text-sm text-[var(--text-secondary)] mt-2">The complete academic weapon</p>
                </div>

                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Everything in Pro</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Unlimited AI generations</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Exclusive features</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Direct developer access</span>
                  </li>
                  <li className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <CheckCircle className="w-5 h-5 text-[var(--blue-accent)] flex-shrink-0" />
                    <span>Shape our roadmap</span>
                  </li>
                </ul>

                <button
                  onClick={handleGetStarted}
                  className="w-full py-3 bg-[var(--nav-bg)] hover:bg-[var(--muted)] text-[var(--text-primary)] rounded-xl font-semibold transition-all border border-[var(--nav-border)] cursor-pointer"
                >
                  Get Ultimate
                </button>
              </div>
            </div>

            <p className="text-center text-[var(--text-secondary)] mt-8 text-sm">
              All plans include a 2-week free trial. Cancel anytime.
            </p>
          </div>
        </section>

        {/* Testimonials Section */}
        {/* <section id="testimonials" className="py-20 bg-[var(--nav-bg)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold text-[var(--text-primary)] mb-4">Loved by Students Everywhere</h2>
              <p className="text-xl text-[var(--text-secondary)] max-w-3xl mx-auto">
                Join thousands who've transformed their academic experience.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  name: 'Sarah Chen',
                  title: 'Imaginary Student',
                  school: 'MIT',
                  quote: "I used to spend 47 hours a day on Canvas. Now I spend only 23 hours thanks to Glide. My pet goldfish is also more productive.",
                  rating: 5
                },
                {
                  name: 'Marcus Johnson',
                  title: 'Fictional Undergrad',
                  school: 'Stanford University',
                  quote: "Before Glide, I forgot I was even in college. Now I remember! My GPA went from imaginary numbers to real ones.",
                  rating: 5
                },
                {
                  name: 'Emily Rodriguez',
                  title: 'Hypothetical Grad Student',
                  school: 'Harvard University',
                  quote: "Glide is so good, I'm considering getting a refund on my tuition. Why pay for professors when you have 20+ AI tools?",
                  rating: 5
                }
              ].map((testimonial) => (
                <div key={testimonial.name} className="bg-[var(--background)] p-6 rounded-2xl border border-[var(--nav-border)]">
                  <div className="flex mb-4">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-5 h-5 text-yellow-500 fill-current" />
                    ))}
                  </div>
                  <p className="text-[var(--text-primary)] mb-4 italic">"{testimonial.quote}"</p>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{testimonial.name}</p>
                    <p className="text-sm text-[var(--text-secondary)]">{testimonial.title}</p>
                    <p className="text-sm text-[var(--text-secondary)]">{testimonial.school}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section> */}

        {/* CTA Section */}
        <section className="py-24 bg-slate-50 border-y border-[var(--border)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-4xl md:text-5xl font-bold text-[var(--text-primary)] mb-6">
              Ready to Stop Surviving?
            </h2>
            <p className="text-xl text-[var(--text-secondary)] mb-10 max-w-2xl mx-auto">
              Join students who've already made the switch. Your first 2 weeks are free.
            </p>

            <button
              onClick={handleGetStarted}
              className="group px-10 py-4 bg-[var(--text-primary)] text-white rounded-full font-semibold text-lg transition-all hover:opacity-90 cursor-pointer"
            >
              <span className="flex items-center justify-center">
                Start Free Trial
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </span>
            </button>

            <p className="text-[var(--text-secondary)] text-sm mt-6">
              No credit card required • Cancel anytime
            </p>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-[var(--background)] py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="text-xl font-bold text-[var(--blue-accent)]">Glide</div>

              <div className="flex items-center gap-6 text-sm">
                <button onClick={() => smoothScrollTo('demo-preview')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Features</button>
                <button onClick={() => smoothScrollTo('pricing')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Pricing</button>
                <a href="/privacy" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Privacy</a>
                <a href="/terms" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Terms</a>
              </div>

              <p className="text-[var(--text-secondary)] text-sm">
                &copy; 2025 Glide Study LLC
              </p>
            </div>
          </div>
        </footer>

        {/* Feature Modal */}
        <FeatureModal
          isOpen={!!selectedFeature}
          onClose={() => setSelectedFeature(null)}
          feature={selectedFeature}
        />

        {/* Book Demo Modal */}
        <BookDemoModal
          isOpen={demoModalOpen}
          onClose={() => setDemoModalOpen(false)}
        />
      </div>
  );
};

export default GlideLandingPage;
