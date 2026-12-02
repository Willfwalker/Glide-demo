'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Calendar, Clock, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getFavoriteCourses } from '@/services/api';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CourseHeader } from '@/components/shared/CourseHeader';
import { CourseTabSlider } from '@/components/CourseTabSlider';

import { DiscussionEntryComposer } from '@/components/discussions/DiscussionEntryComposer';
import { DiscussionEntries } from '@/components/discussions/DiscussionEntries';
import {
  getDiscussionDetails,
  getDiscussionView,
  createDiscussionEntry,
  createDiscussionReply,
  formatDiscussionTopic,
  formatDiscussionEntry
} from '@/services/discussionService';
import Link from 'next/link';

// Define interfaces
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout: () => Promise<void>;
}

interface DiscussionTopic {
  id: number;
  title: string;
  message?: string;
  posted_at?: string;
  author?: {
    id: number;
    display_name: string;
  };
  assignment?: {
    id: number;
    name: string;
    due_at?: string;
    points_possible?: number;
  };
  permissions?: {
    attach?: boolean;
    update?: boolean;
    reply?: boolean;
  };
  group_context?: {
    isGroupDiscussion: boolean;
    groupId: number | null;
    groupName: string | null;
    childTopicId: number | null;
  } | null;
}

interface DiscussionEntry {
  id: number;
  message: string;
  user_name: string;
  created_at: string;
  updated_at?: string;
  rating_sum?: number;
  rating_count?: number;
  replies?: DiscussionEntry[];
  user_id: number;
  read_state?: 'read' | 'unread';
  attachments?: Array<{
    id: number;
    display_name: string;
    filename: string;
    url: string;
    content_type: string;
    size: number;
  }>;
}

export default function DiscussionPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const { user } = useAuth() as AuthContextType;
  const courseId = params.courseId as string;
  const topicId = params.topicId as string;
  const fromContext = searchParams.get('from');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [discussion, setDiscussion] = useState<DiscussionTopic | null>(null);
  const [activeTab, setActiveTab] = useState<'description' | 'discussion'>('description');
  const [courseColor, setCourseColor] = useState<string>('var(--glide-blue)');
  const [discussionEntries, setDiscussionEntries] = useState<DiscussionEntry[]>([]);
  const [requiresInitialPost, setRequiresInitialPost] = useState(false);
  const [canvasUser, setCanvasUser] = useState<{id: number, name: string, display_name: string} | null>(null);

  // State persistence for user's work
  const [draftContent, setDraftContent] = useState<string>('');
  const [hasUnsavedWork, setHasUnsavedWork] = useState(false);

  useEffect(() => {
    const loadDiscussionAndCourseData = async () => {
      if (!user) return;

      try {
        setLoading(true);
        setError(null);

        // Load favorite courses for color
        const favorites = await getFavoriteCourses();

        // Find course color
        const courseIdNum = parseInt(courseId);
        const favoriteCourse = favorites.find(fav => fav.id === courseIdNum);
        if (favoriteCourse?.color) {
          setCourseColor(favoriteCourse.color);
        }

        // Fetch discussion details from Canvas API
        const discussionData = await getDiscussionDetails(courseId, topicId);
        const formattedDiscussion = formatDiscussionTopic(discussionData) as DiscussionTopic;
        setDiscussion(formattedDiscussion);

        // Fetch discussion view (complete threaded structure) from Canvas API
        try {
          const discussionViewData = await getDiscussionView(courseId, topicId);

          // Extract entries from the view data - Canvas returns them in different formats
          let entriesData = [];
          let participants = {};

          const viewData = discussionViewData as { participants?: Record<string, any>; view?: any[]; entries?: any[]; current_user?: any };

          // Store current Canvas user info
          if (viewData.current_user) {
            setCanvasUser({
              id: viewData.current_user.id,
              name: viewData.current_user.name,
              display_name: viewData.current_user.display_name || viewData.current_user.name
            });
          }

          if (viewData.participants && viewData.view) {
            // Canvas view format has participants and view structure
            entriesData = viewData.view || [];
            participants = viewData.participants || {};


          } else if (Array.isArray(discussionViewData)) {
            // Fallback to array format
            entriesData = discussionViewData;
          } else if (viewData.entries) {
            // Alternative format with entries property
            entriesData = viewData.entries;
          }

          const formattedEntries = entriesData.map((entry: any) => formatDiscussionEntry(entry, participants)) as DiscussionEntry[];
          setDiscussionEntries(formattedEntries);
          setRequiresInitialPost(false);
        } catch (viewError: unknown) {
          if ((viewError as any).code === 'REQUIRE_INITIAL_POST') {
            // This is expected - user needs to make initial post first
            setRequiresInitialPost(true);
            setDiscussionEntries([]);
          } else if ((viewError as any).code === 'NOT_IN_GROUP') {
            setError('You are not assigned to any group for this discussion. Please contact your instructor.');
            setDiscussionEntries([]);
          } else {
            // Re-throw other errors
            throw viewError;
          }
        }

        setLoading(false);

      } catch (err) {
        console.error('Error loading discussion:', err);
        setError('Failed to load discussion from Canvas API. Please check your connection and try again.');

        // Fallback to placeholder data if API fails
        setDiscussion({
          id: parseInt(topicId),
          title: 'Discussion Topic (API Error)',
          message: '<p>Unable to load discussion from Canvas API. Please check your connection and try again.</p>',
          posted_at: new Date().toISOString(),
          author: {
            id: 1,
            display_name: 'Unknown'
          },
          assignment: undefined
        });

        setDiscussionEntries([]);
        setLoading(false);
      }
    };

    loadDiscussionAndCourseData();
  }, [courseId, topicId, user]);

  // Discussion posting functions
  const handlePostEntry = async (content: string, attachments?: File[]) => {
    try {

      // Create discussion entry via Canvas API
      const newEntry = await createDiscussionEntry(courseId, topicId, content, { attachment: attachments?.[0] });
      const formattedEntry = formatDiscussionEntry(newEntry) as DiscussionEntry;

      // Add the new entry to the beginning of the list
      setDiscussionEntries(prev => [formattedEntry, ...prev]);

      // If this was an initial post, try to reload discussion entries
      if (requiresInitialPost) {
        setRequiresInitialPost(false);
        try {
          // Try to fetch discussion entries now that initial post is made
          const discussionViewData = await getDiscussionView(courseId, topicId);
          let entriesData = [];
          let participants = {};

          const viewData = discussionViewData as { participants?: Record<string, any>; view?: any[]; entries?: any[] };
          if (viewData.participants && viewData.view) {
            entriesData = viewData.view || [];
            participants = viewData.participants || {};
          } else if (Array.isArray(discussionViewData)) {
            entriesData = discussionViewData;
          } else if (viewData.entries) {
            entriesData = viewData.entries;
          }

          const formattedEntries = entriesData.map((entry: any) => formatDiscussionEntry(entry, participants)) as DiscussionEntry[];
          setDiscussionEntries(formattedEntries);
        } catch (reloadError) {
          console.error('Error reloading discussion entries after initial post:', reloadError);
          // Keep the fallback entry we already added
        }
      }

      // Clear draft content after successful post
      setDraftContent('');
      setHasUnsavedWork(false);

    } catch (error) {
      console.error('Failed to post discussion entry:', error);

      // Fallback: Add entry locally if API fails
      const fallbackEntry = {
        id: Date.now(),
        message: `<p>${content}</p>`,
        user_name: user?.displayName || user?.email || 'Current User',
        created_at: new Date().toISOString(),
        user_id: parseInt(user?.uid || '0'),
        rating_sum: 0,
        rating_count: 0,
        read_state: 'read' as const,
        replies: []
      };

      setDiscussionEntries(prev => [fallbackEntry, ...prev]);
      throw error;
    }
  };

  // Content change handler for draft persistence
  const handleContentChange = (content: string) => {
    setDraftContent(content);
    setHasUnsavedWork(content.trim().length > 0);
  };

  // Helper function to recursively find and update an entry (including nested replies)
  const updateEntryRecursively = (entries: DiscussionEntry[], targetId: number, newReply: DiscussionEntry): DiscussionEntry[] => {
    return entries.map(entry => {
      if (entry.id === targetId) {
        // Found the target entry, add the reply
        return { ...entry, replies: [...(entry.replies || []), newReply] };
      } else if (entry.replies && entry.replies.length > 0) {
        // Recursively search in replies
        return { ...entry, replies: updateEntryRecursively(entry.replies, targetId, newReply) };
      }
      return entry;
    });
  };

  const handleReply = async (entryId: number, content: string) => {
    try {

      // Create reply via Canvas API
      const newReply = await createDiscussionReply(courseId, topicId, entryId.toString(), content);
      const formattedReply = formatDiscussionEntry(newReply) as DiscussionEntry;

      // Add the new reply to the correct entry (supports nested replies)
      setDiscussionEntries(prev => updateEntryRecursively(prev, entryId, formattedReply));


    } catch (error) {
      console.error('Failed to post reply:', error);

      // Create fallback reply for immediate UI feedback
      const fallbackReply = {
        id: Date.now(),
        message: `<p>${content}</p>`,
        user_name: user?.displayName || user?.email || 'Current User',
        created_at: new Date().toISOString(),
        user_id: parseInt(user?.uid || '0'),
        read_state: 'read' as const,
        replies: []
      };

      // Add fallback reply using the same recursive logic
      setDiscussionEntries(prev => updateEntryRecursively(prev, entryId, fallbackReply));

      throw error;
    }
  };

  // Helper functions
  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return 'No due date';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return 'Invalid date';
    }
  };

  if (!user) return null;

  // Determine header title based on where we came from
  const headerTitle = fromContext === 'planning' ? 'Planning' : 'Dashboard';

  return (
    <div>
      <Header title={headerTitle} />
      <Breadcrumb />
      <div className="px-6 py-6">
        {/* Loading State */}
        {loading && (
          <div className="bg-[var(--course-surface)] p-10 rounded-lg shadow-lg flex flex-col items-center justify-center py-12 border border-[var(--border)]">
            <Loader2 className="h-8 w-8 text-[var(--glide-blue)] animate-spin mb-4" />
            <p className="text-[var(--secondary-color)]">Loading discussion details...</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="bg-[var(--course-surface)] p-10 rounded-lg shadow-lg border border-[var(--border)]">
            <div className="bg-[var(--muted)] text-[var(--primary-color)] p-4 rounded-md mb-4 border border-[var(--secondary-color)] border-opacity-20">
              <p className="font-medium">Error loading discussion details</p>
              <p className="text-sm mt-1 text-[var(--secondary-color)]">{error}</p>
            </div>
            <Link href={`/courses/${courseId}`} className="text-[var(--glide-blue)] hover:underline cursor-pointer">
              Return to course page
            </Link>
          </div>
        )}

        {/* Discussion Content */}
        {discussion && !loading && (
          <div className="shadow-lg overflow-hidden">
            {/* Course Header */}
            <CourseHeader
              title={discussion.title}
              subtitle={
                discussion.group_context?.groupName
                  ? `Due: ${formatDate(discussion.assignment?.due_at)}  ·  Group: ${discussion.group_context.groupName}`
                  : `Due: ${formatDate(discussion.assignment?.due_at)}`
              }
              customColor={courseColor}
              {...(() => {
                const totalPoints = discussion.assignment?.points_possible;
                if (totalPoints) {
                  return { gradeText: `${totalPoints} points` };
                }
                return {};
              })()}
            />

            {/* Content Container - seamlessly connected */}
            <div className="bg-[var(--course-surface)] rounded-b-lg">
              {/* Tab Slider */}
              <CourseTabSlider
                tabs={[
                  { id: 'description', label: 'Description' },
                  {
                    id: 'discussion',
                    label: hasUnsavedWork ? 'Discussion •' : 'Discussion'
                  }
                ]}
                activeTab={activeTab}
                onTabChange={(tabId) => setActiveTab(tabId as 'description' | 'discussion')}
                customColor={courseColor}
              />

              {/* Tab Content */}
              <div className="px-6 pb-6 pt-4 sm:pt-0">
                {activeTab === 'description' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
                    {/* Discussion Description */}
                    {discussion?.message && (
                      <div className="announcement-content mb-6" dangerouslySetInnerHTML={{ __html: discussion.message }} />
                    )}

                    {/* Discussion Information Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                      <div className="flex items-center">
                        <Calendar className="h-5 w-5 text-[var(--secondary-color)] mr-3" />
                        <div>
                          <p className="text-sm font-medium text-[var(--primary-color)]">Due Date</p>
                          <p className="text-sm text-[var(--secondary-color)]">{formatDate(discussion?.assignment?.due_at)}</p>
                        </div>
                      </div>
                      <div className="flex items-center">
                        <div className="h-5 w-5 bg-[var(--glide-blue)] rounded-full flex items-center justify-center mr-3">
                          <span className="text-white text-xs font-bold">P</span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[var(--primary-color)]">Points</p>
                          <p className="text-sm text-[var(--secondary-color)]">{discussion?.assignment?.points_possible || 'Not specified'} points</p>
                        </div>
                      </div>
                      <div className="flex items-center">
                        <Clock className="h-5 w-5 text-[var(--secondary-color)] mr-3" />
                        <div>
                          <p className="text-sm font-medium text-[var(--primary-color)]">Posted</p>
                          <p className="text-sm text-[var(--secondary-color)]">{formatDate(discussion?.posted_at)}</p>
                        </div>
                      </div>
                    </div>

                    {/* Discussion Settings - Clean White Cards */}
                    <div className="space-y-4">
                      <h4 className="text-lg font-medium text-[var(--primary-color)] mb-4">Discussion Settings</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Discussion Type Card */}
                        <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6 flex items-center min-h-[80px]">
                          <div className="w-10 h-10 bg-[var(--muted)] rounded-full flex items-center justify-center mr-3">
                            <span className="text-[var(--text-secondary)] text-sm font-semibold">T</span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[var(--text-secondary)]">Discussion Type</p>
                            <p className="text-base font-semibold text-[var(--primary-color)]">Graded Discussion</p>
                          </div>
                        </div>

                        {/* Replies Required Card */}
                        <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6 flex items-center min-h-[80px]">
                          <div className="w-10 h-10 bg-[var(--muted)] rounded-full flex items-center justify-center mr-3">
                            <span className="text-[var(--text-secondary)] text-sm font-semibold">R</span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[var(--text-secondary)]">Replies Required</p>
                            <p className="text-base font-semibold text-[var(--primary-color)]">Yes</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'discussion' && (
                  <div className="space-y-6">
                    {/* Initial Post Required Notice */}
                    {requiresInitialPost && (
                      <div className="bg-blue-50 dark:bg-blue-900/15 border border-blue-200 dark:border-blue-700/50 rounded-xl p-6">
                        <div className="flex items-start">
                          <div className="flex-shrink-0">
                            <div className="w-8 h-8 bg-blue-100 dark:bg-blue-800/30 rounded-full flex items-center justify-center">
                              <span className="text-blue-600 dark:text-blue-400 text-sm font-semibold">!</span>
                            </div>
                          </div>
                          <div className="ml-4">
                            <h3 className="text-lg font-medium text-blue-900 dark:text-blue-300 mb-2">Initial Post Required</h3>
                            <p className="text-blue-700 dark:text-blue-400/90 mb-4">
                              You must create an initial post before you can view other students&apos; posts in this discussion.
                            </p>
                            <p className="text-sm text-blue-600 dark:text-blue-400">
                              Use the composer below to share your thoughts and join the discussion.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Entry Composer */}
                    <DiscussionEntryComposer
                      onSubmit={handlePostEntry}
                      placeholder={requiresInitialPost ? "Write your initial post to join the discussion..." : "Share your thoughts on this discussion topic..."}
                      initialPostRequired={requiresInitialPost}
                      value={draftContent}
                      onContentChange={handleContentChange}
                    />

                    {/* Discussion Entries */}
                    <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-6">
                      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
                        Discussion Posts
                      </h3>
                      {requiresInitialPost ? (
                        <div className="text-center py-8">
                          <div className="w-16 h-16 bg-[var(--muted)] rounded-full mx-auto mb-4 flex items-center justify-center">
                            <span className="text-[var(--text-secondary)] text-2xl">🔒</span>
                          </div>
                          <h4 className="text-lg font-medium text-[var(--text-secondary)] mb-2">Posts are locked</h4>
                          <p className="text-[var(--text-secondary)] max-w-md mx-auto">
                            Create your initial post above to unlock and view all discussion posts from your classmates.
                          </p>
                        </div>
                      ) : (
                        <DiscussionEntries
                          entries={discussionEntries}
                          loading={loading}
                          onReply={handleReply}
                          currentUserId={canvasUser?.id}
                          currentUserName={canvasUser?.display_name || canvasUser?.name}
                        />
                      )}
                    </div>
                  </div>
                )}


              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
