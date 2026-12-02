'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Video,
  Calculator,
  Clock,
  FileText,
  Brain,
  FolderOpen,
  BookOpen,
  GraduationCap,
  Library,
  HelpCircle,
  FileSearch,
  TrendingUp,
  Quote,
  MessageCircle,
  Star,
  Lock,
  Camera,
  Mic,
  FileEdit
} from 'lucide-react';
import { useStudyCenterFavorites } from '@/hooks/useStudyCenterFavorites';
import { getToolTokenCost } from '@/utils/tokenCosts';

interface WidgetCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  onClick?: () => void;
  iconBgColor?: string;
  iconColor?: string;
  provider?: string;
  toolId: string;
  isLocked?: boolean;
  lockMessage?: string;
}

const WidgetCard = ({ title, description, icon, onClick, iconBgColor, iconColor, provider, toolId, isLocked = false, lockMessage }: WidgetCardProps) => {
  const { isFavorite, toggleFavorite, loading } = useStudyCenterFavorites();
  const [isToggling, setIsToggling] = React.useState(false);
  const [isDarkMode, setIsDarkMode] = React.useState(false);
  const isToolFavorited = isFavorite(toolId);
  const tokenCost = getToolTokenCost(toolId);

  // Detect dark mode
  React.useEffect(() => {
    const checkDarkMode = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    };

    checkDarkMode();

    // Watch for theme changes
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => observer.disconnect();
  }, []);

  const handleStarClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering the card's onClick
    if (isToggling || loading || isLocked) return; // Prevent multiple clicks and clicks on locked features

    setIsToggling(true);
    try {
      await toggleFavorite(toolId);
    } catch (error) {
      console.error('Failed to toggle favorite:', error);
      // Could add a toast notification here in the future
    } finally {
      setIsToggling(false);
    }
  };

  const handleCardClick = () => {
    if (isLocked) {
      // Show a simple alert for locked features
      alert(lockMessage || 'This feature is currently unavailable.');
      return;
    }
    if (onClick) {
      onClick();
    }
  };

  // Adjust colors for dark mode
  const getIconStyles = () => {
    const baseBgColor = iconBgColor || '#e0f2fe';
    const baseIconColor = iconColor || '#0277bd';

    if (!isDarkMode) {
      return {
        backgroundColor: baseBgColor,
        color: baseIconColor
      };
    }

    // In dark mode, use subtle semi-transparent backgrounds with lighter, desaturated icons
    // Parse the base color to create a lighter version for dark mode
    const lightenColorForDarkMode = (hexColor: string) => {
      // Remove the # if present
      const hex = hexColor.replace('#', '');

      // Parse RGB
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);

      // Lighten by mixing with white (increase brightness and reduce saturation)
      const lightenAmount = 0.6; // 60% lighter
      const newR = Math.round(r + (255 - r) * lightenAmount);
      const newG = Math.round(g + (255 - g) * lightenAmount);
      const newB = Math.round(b + (255 - b) * lightenAmount);

      return `rgb(${newR}, ${newG}, ${newB})`;
    };

    return {
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      color: lightenColorForDarkMode(baseIconColor)
    };
  };

  return (
    <div
      className={`bg-[var(--card)] rounded-xl border border-[var(--border)] p-6 sm:p-8 transition-all duration-200 group relative shadow-sm mobile-card touch-manipulation ${
        isLocked
          ? 'opacity-75 cursor-not-allowed'
          : 'hover:shadow-lg hover:border-[var(--glide-blue)] cursor-pointer active:scale-[0.98]'
      }`}
      onClick={handleCardClick}
      style={{
        animation: 'spring-in 0.4s ease-out'
      }}
    >
      {/* Lock Icon for locked features */}
      {isLocked && (
        <div className="absolute top-3 sm:top-4 left-3 sm:left-4 p-1.5 bg-[var(--muted)] rounded-full z-10">
          <Lock className="w-4 h-4 text-[var(--text-secondary)]" />
        </div>
      )}

      {/* Star Icon */}
      <button
        onClick={handleStarClick}
        disabled={isToggling || loading || isLocked}
        className={`absolute top-3 sm:top-4 right-3 sm:right-4 p-1.5 rounded-full transition-all duration-200 z-10 touch-manipulation min-w-[40px] min-h-[40px] flex items-center justify-center ${
          isToggling || loading || isLocked
            ? 'cursor-not-allowed opacity-50'
            : 'hover:bg-[var(--muted)] hover:scale-110 active:scale-95'
        }`}
        aria-label={isToolFavorited ? 'Remove from favorites' : 'Add to favorites'}
      >
        <Star
          className={`w-5 h-5 transition-all duration-200 ${
            isToggling
              ? 'animate-pulse'
              : isToolFavorited
                ? 'fill-yellow-400 text-yellow-400 hover:fill-yellow-500 hover:text-yellow-500'
                : 'text-[var(--border)] hover:text-yellow-400'
          }`}
        />
      </button>

      <div className="flex flex-col space-y-3 sm:space-y-4">
        <div className="flex items-start space-x-3 sm:space-x-4">
          <div
            className={`p-3 sm:p-4 rounded-xl flex-shrink-0 transition-all duration-300 ${isLocked ? 'opacity-60' : 'group-hover:scale-110'}`}
            style={getIconStyles()}
          >
            {icon}
          </div>
          <div className="flex-1 min-w-0 pr-10 sm:pr-12">
            <h3 className={`text-base sm:text-lg font-semibold mb-1.5 sm:mb-2 transition-colors ${
              isLocked
                ? 'text-[var(--text-secondary)]'
                : 'text-[var(--primary-color)] group-hover:text-[var(--glide-blue)]'
            }`}>
              {title}
              {isLocked && <span className="text-sm text-[var(--text-tertiary)] ml-2 font-normal">(Locked)</span>}
            </h3>
            <div className="flex items-center gap-2 flex-wrap">
              {provider && (
                <span className="hidden sm:inline-block text-xs font-medium text-[var(--text-secondary)] bg-[var(--muted)] px-2.5 py-1 rounded-full">
                  {provider}
                </span>
              )}
              {tokenCost > 0 && (
                <span className="inline-block text-xs font-medium text-[var(--glide-blue)] bg-[var(--glide-blue-10)] px-2.5 py-1 rounded-full">
                  {tokenCost} {tokenCost === 1 ? 'token' : 'tokens'}
                </span>
              )}
            </div>
          </div>
        </div>
        <p className={`text-sm leading-relaxed ${isLocked ? 'text-[var(--text-secondary)]' : 'text-[var(--secondary-color)]'}`}>
          {isLocked && lockMessage ? lockMessage : description}
        </p>
      </div>
    </div>
  );
};

interface CategorySectionProps {
  title: string;
  description?: string;
  widgets: Array<{
    title: string;
    description: string;
    icon: React.ReactNode;
    onClick?: () => void;
    iconBgColor?: string;
    iconColor?: string;
    provider?: string;
  }>;
  showViewAll?: boolean;
  totalCount?: number;
}

const CategorySection = ({ title, description, widgets }: CategorySectionProps) => {
  if (widgets.length === 0) return null;

  return (
    <div className="sm:bg-[var(--white-grey)] sm:rounded-xl sm:shadow-lg pt-6 px-0 pb-0 sm:p-10 mb-8" style={{ animation: 'smooth-slide-up 0.5s ease-out' }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 sm:mb-8 gap-3 px-4 sm:px-0">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--primary-color)] mb-1 sm:mb-2">{title}</h2>
          {description && (
            <p className="text-[var(--secondary-color)] text-sm sm:text-base">{description}</p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 px-4 sm:px-0 sm:gap-8">
        {widgets.map((widget, index) => (
          <WidgetCard
            key={index}
            toolId={(widget as any).toolId}
            title={widget.title}
            description={widget.description}
            icon={widget.icon}
            onClick={widget.onClick}
            iconBgColor={widget.iconBgColor}
            iconColor={widget.iconColor}
            provider={widget.provider}
            isLocked={(widget as any).isLocked}
            lockMessage={(widget as any).lockMessage}
          />
        ))}
      </div>
    </div>
  );
};

interface StudyCenterDashboardProps {
  searchQuery?: string;
  loading?: boolean;
}

// Loading Skeleton Component
const LoadingSkeleton = () => {
  return (
    <div className="space-y-0">
      {[1, 2, 3].map((section) => (
        <div key={section} className="bg-[var(--white-grey)] rounded-xl shadow-lg p-10 mb-8">
          {/* Section Header Skeleton */}
          <div className="mb-8">
            <div className="h-9 w-64 bg-[var(--muted)] rounded animate-pulse mb-3"></div>
            <div className="h-5 w-96 bg-[var(--muted)] rounded animate-pulse"></div>
          </div>

          {/* Cards Grid Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((card) => (
              <div key={card} className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-8 shadow-sm">
                <div className="flex items-start space-x-4 mb-4">
                  <div className="w-16 h-16 bg-[var(--muted)] rounded-xl animate-pulse flex-shrink-0"></div>
                  <div className="flex-1 pr-8">
                    <div className="h-6 w-32 bg-[var(--muted)] rounded animate-pulse mb-3"></div>
                    <div className="h-5 w-20 bg-[var(--muted)] rounded-full animate-pulse"></div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-4 bg-[var(--muted)] rounded animate-pulse"></div>
                  <div className="h-4 bg-[var(--muted)] rounded animate-pulse w-5/6"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export function StudyCenterDashboard({ searchQuery = '', loading = false }: StudyCenterDashboardProps) {
  const router = useRouter();

  // Get favorites (must be called before any early returns)
  const { isFavorite } = useStudyCenterFavorites();

  // Show loading skeleton if loading
  if (loading) {
    return <LoadingSkeleton />;
  }

  const aiPoweredToolsWidgets = [
    {
      toolId: 'learn',
      title: 'Learn',
      description: 'AI-guided lessons with YouTube video recommendations and interactive learning paths.',
      icon: <GraduationCap className="w-6 h-6" />,
      iconBgColor: '#e8f5e8',
      iconColor: '#2e7d32',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/learn')
    },
    // Resource Finder removed from UI (backend logic kept intact)
    // {
    //   toolId: 'resource-finder',
    //   title: 'Resource Finder',
    //   description: 'Find high-quality academic resources including research papers, studies, and scholarly articles.',
    //   icon: <Search className="w-6 h-6" />,
    //   iconBgColor: '#e8f5e8',
    //   iconColor: '#2e7d32',
    //   provider: 'Glide AI',
    //   onClick: () => router.push('/study-center/resource-finder')
    // },
    {
      toolId: 'video-recommender',
      title: 'Video Recommender',
      description: 'Get personalized video recommendations from educational platforms based on your learning needs.',
      icon: <Video className="w-6 h-6" />,
      iconBgColor: '#fff3e0',
      iconColor: '#f57c00',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/video-recommender')
    },

    // Document Analyzer removed from UI (backend logic kept intact)
    // {
    //   toolId: 'document-analyzer',
    //   title: 'Document Analyzer',
    //   description: 'Analyze document structure, identify content gaps, and improve flow with AI insights.',
    //   icon: <FileSearch className="w-6 h-6" />,
    //   iconBgColor: '#f3e5f5',
    //   iconColor: '#7b1fa2',
    //   provider: 'Glide AI',
    //   onClick: () => router.push('/study-center/document-analyzer')
    // },
    {
      toolId: 'proof-reader',
      title: 'Proof Reader',
      description: 'Upload an essay to get AI-powered proofreading with inline critiques, grading, and a rubric breakdown.',
      icon: <FileEdit className="w-6 h-6" />,
      iconBgColor: '#e8f5e9',
      iconColor: '#2e7d32',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/proof-reader')
    },
    {
      toolId: 'improve-my-grade',
      title: 'Improve My Grade',
      description: 'Analyze your academic performance and get personalized improvement plans.',
      icon: <TrendingUp className="w-6 h-6" />,
      iconBgColor: '#e8f5e8',
      iconColor: '#2e7d32',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/improve-my-grade')
    },
    {
      toolId: 'chat-about-notes',
      title: 'Chat About Notes',
      description: 'Have AI-powered conversations about your notes and documents with interactive Q&A.',
      icon: <MessageCircle className="w-6 h-6" />,
      iconBgColor: '#f0f9ff',
      iconColor: '#0369a1',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/chat-about-notes')
    }
  ];

  const studyCreationToolsWidgets = [
    {
      toolId: 'flashcard-maker',
      title: 'Flashcards',
      description: 'Create interactive flashcards from your notes and study materials with spaced repetition.',
      icon: <Brain className="w-6 h-6" />,
      iconBgColor: '#fce4ec',
      iconColor: '#c2185b',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/flashcard-maker')
    },
    {
      toolId: 'lecture-notetaker',
      title: 'Lecture Notetaker',
      description: 'Record or upload lectures to get AI-generated notes with summaries and key points.',
      icon: <Mic className="w-6 h-6" />,
      iconBgColor: '#fff8e1',
      iconColor: '#ff8f00',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/lecture-notes')
    },
    {
      toolId: 'practice-quiz-maker',
      title: 'Practice Quiz Maker',
      description: 'Create custom practice quizzes from your study materials with various question types.',
      icon: <HelpCircle className="w-6 h-6" />,
      iconBgColor: '#fff3e0',
      iconColor: '#f57c00',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/practice-quiz-maker')
    },
    {
      toolId: 'study-guide-maker',
      title: 'Study Guide Maker',
      description: 'Generate comprehensive study guides tailored to your courses and upcoming exams.',
      icon: <BookOpen className="w-6 h-6" />,
      iconBgColor: '#e8f5e8',
      iconColor: '#388e3c',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/study-guide-maker')
    },
    {
      toolId: 'guided-notes',
      title: 'Guided Notes',
      description: 'Create structured notes with templates like Cornell Notes, outlines, and Q&A formats.',
      icon: <FileText className="w-6 h-6" />,
      iconBgColor: '#f0f9ff',
      iconColor: '#0369a1',
      provider: 'Glide',
      onClick: () => router.push('/study-center/guided-notes')
    },
    {
      toolId: 'math-notes',
      title: 'LaTeX Renderer',
      description: 'LaTeX editor with AI-powered equation writing (Cmd+B), real-time rendering, and intelligent code completion.',
      icon: <Calculator className="w-6 h-6" />,
      iconBgColor: '#fef3c7',
      iconColor: '#d97706',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/math-notes')
    },
    {
      toolId: 'outline-builder',
      title: 'Outline Builder',
      description: 'Create structured outlines for essays, research papers, and presentations.',
      icon: <FileText className="w-6 h-6" />,
      iconBgColor: '#e1f5fe',
      iconColor: '#0277bd',
      provider: 'Glide AI',
      onClick: () => router.push('/study-center/outline-builder')
    },
    {
      toolId: 'timeline-builder',
      title: 'Timeline Builder',
      description: 'Create visual timelines for historical events, project milestones, and course content.',
      icon: <Clock className="w-6 h-6" />,
      iconBgColor: '#fff8e1',
      iconColor: '#f57f17',
      provider: 'Glide',
      onClick: () => router.push('/study-center/timeline-builder')
    },
    {
      toolId: 'citation-generator',
      title: 'Citation Generator',
      description: 'Generate properly formatted citations and build bibliographies for your research.',
      icon: <Quote className="w-6 h-6" />,
      iconBgColor: '#e3f2fd',
      iconColor: '#1976d2',
      provider: 'Glide',
      onClick: () => router.push('/study-center/citation-generator')
    }
  ];

  const studyTechniquesWidgets = [
    {
      toolId: 'study-techniques',
      title: 'Study Techniques',
      description: 'Explore research-backed study methods including Pomodoro, Active Recall, and Spaced Repetition.',
      icon: <GraduationCap className="w-6 h-6" />,
      iconBgColor: '#e8eaf6',
      iconColor: '#5e35b1',
      provider: 'Glide',
      onClick: () => router.push('/study-center/study-techniques')
    },
    {
      toolId: 'ocr-scanner',
      title: 'Scan Your Notes',
      description: 'Scan your notes into Glide and save them to Google Drive.',
      icon: <Camera className="w-6 h-6" />,
      iconBgColor: '#fce4ec',
      iconColor: '#c2185b',
      provider: 'Glide',
      onClick: () => router.push('/study-center/ocr-scanner')
    },
    {
      toolId: 'graphing-calculator',
      title: 'Graphing Calculator',
      description: 'Advanced mathematical calculations and graphing capabilities for STEM courses.',
      icon: <Calculator className="w-6 h-6" />,
      iconBgColor: '#e3f2fd',
      iconColor: '#1565c0',
      provider: 'Glide',
      onClick: () => router.push('/study-center/graphing-calculator')
    }
  ];

  const savedContentWidgets = [
    {
      toolId: 'saved-study-guides',
      title: 'Saved Study Guides',
      description: 'View and manage your collection of AI-generated study guides.',
      icon: <Library className="w-6 h-6" />,
      iconBgColor: '#f3e5f5',
      iconColor: '#7b1fa2',
      provider: 'Glide',
      onClick: () => router.push('/study-center/saved-study-guides')
    },
    {
      toolId: 'saved-practice-quizzes',
      title: 'Saved Practice Quizzes',
      description: 'Access and review your collection of AI-generated practice quizzes.',
      icon: <HelpCircle className="w-6 h-6" />,
      iconBgColor: '#e3f2fd',
      iconColor: '#1976d2',
      provider: 'Glide',
      onClick: () => router.push('/study-center/saved-practice-quizzes')
    },
    {
      toolId: 'saved-flashcards',
      title: 'Saved Flashcards',
      description: 'Review and practice with your collection of saved flashcards.',
      icon: <Brain className="w-6 h-6" />,
      iconBgColor: '#fce4ec',
      iconColor: '#c2185b',
      provider: 'Glide',
      onClick: () => router.push('/study-center/flashcards')
    },
    {
      toolId: 'saved-outlines',
      title: 'Saved Outlines',
      description: 'Access and manage your collection of saved outlines and essay structures.',
      icon: <FileText className="w-6 h-6" />,
      iconBgColor: '#e1f5fe',
      iconColor: '#0277bd',
      provider: 'Glide',
      onClick: () => router.push('/study-center/saved-outlines')
    },
    {
      toolId: 'past-notes-viewer',
      title: 'Past Notes Viewer',
      description: 'Access and organize all your previous notes with intelligent search and categorization.',
      icon: <FolderOpen className="w-6 h-6" />,
      iconBgColor: '#f1f8e9',
      iconColor: '#689f38',
      provider: 'Glide',
      onClick: () => router.push('/study-center/past-notes-viewer')
    },
    {
      toolId: 'saved-bibliographies',
      title: 'Saved Bibliographies',
      description: 'View and manage your collection of saved citation bibliographies.',
      icon: <Quote className="w-6 h-6" />,
      iconBgColor: '#e8f5e8',
      iconColor: '#388e3c',
      provider: 'Glide',
      onClick: () => router.push('/study-center/saved-bibliographies')
    }
  ];

  // Filter widgets based on search query
  const filterWidgets = (widgets: any[]) => {
    if (!searchQuery.trim()) return widgets;

    return widgets.filter(widget =>
      widget.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      widget.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (widget.provider && widget.provider.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  };

  const filteredAiToolsWidgets = filterWidgets(aiPoweredToolsWidgets);
  const filteredCreationToolsWidgets = filterWidgets(studyCreationToolsWidgets);
  const filteredTechniquesWidgets = filterWidgets(studyTechniquesWidgets);
  const filteredSavedContentWidgets = filterWidgets(savedContentWidgets);

  // Get favorited widgets from all categories
  const getFavoriteWidgets = () => {
    const allWidgets = [
      ...aiPoweredToolsWidgets,
      ...studyCreationToolsWidgets,
      ...studyTechniquesWidgets,
      ...savedContentWidgets
    ];

    return allWidgets.filter(widget => isFavorite(widget.toolId));
  };

  const favoriteWidgets = getFavoriteWidgets();
  const filteredFavoriteWidgets = filterWidgets(favoriteWidgets);

  // If searching, show all results in one section
  if (searchQuery.trim()) {
    const allFilteredWidgets = [
      ...filteredAiToolsWidgets,
      ...filteredCreationToolsWidgets,
      ...filteredTechniquesWidgets,
      ...filteredSavedContentWidgets
    ];

    if (allFilteredWidgets.length === 0) {
      return (
        <div className="bg-[var(--white-grey)] rounded-xl shadow-lg p-16 text-center">
          <Search className="w-16 h-16 text-[var(--text-secondary)] mx-auto mb-6" />
          <h3 className="text-2xl font-bold text-[var(--primary-color)] mb-3">No results found</h3>
          <p className="text-[var(--secondary-color)] text-lg">Try adjusting your search terms or browse our categories below.</p>
        </div>
      );
    }

    return (
      <CategorySection
        title={`Search Results (${allFilteredWidgets.length})`}
        widgets={allFilteredWidgets}
      />
    );
  }

  return (
    <div className="space-y-0">
      {/* Favorites Section - Only show if user has favorites */}
      {filteredFavoriteWidgets.length > 0 && (
        <CategorySection
          title="Favorites"
          description="Your most frequently used study tools"
          widgets={filteredFavoriteWidgets}
        />
      )}

      <CategorySection
        title="Study Creation Tools"
        description="Create study materials, outlines, and practice content"
        widgets={filteredCreationToolsWidgets}
      />

      <CategorySection
        title="AI-Powered Tools"
        description="Advanced AI tools for learning, analysis, and academic improvement"
        widgets={filteredAiToolsWidgets}
      />

      <CategorySection
        title="Study Techniques & Utilities"
        description="Research-backed study methods and helpful utilities"
        widgets={filteredTechniquesWidgets}
      />

      <CategorySection
        title="Saved Content & History"
        description="Access and manage your previously created study materials"
        widgets={filteredSavedContentWidgets}
      />
    </div>
  );
}
