import React, { createContext, useContext, useState, useEffect } from "react";
import { apiService, DiscussionTopic, DiscussionView, DiscussionEntry } from "../../../../config/api";

interface DiscussionContextType {
  courseId: string;
  topicId: string;
  courseColor: string;
  discussion: DiscussionTopic | null;
  discussionView: DiscussionView | null;
  loading: boolean;
  entriesLoading: boolean;
  error: string | null;
  refreshDiscussion: () => Promise<void>;
  refreshEntries: () => Promise<void>;
  postEntry: (message: string) => Promise<DiscussionEntry | null>;
  postReply: (entryId: string, message: string) => Promise<DiscussionEntry | null>;
}

const DiscussionContext = createContext<DiscussionContextType | undefined>(undefined);

interface DiscussionProviderProps {
  courseId: string;
  topicId: string;
  courseName: string;
  courseColor: string;
  children: React.ReactNode;
}

export function DiscussionProvider({
  courseId,
  topicId,
  courseName,
  courseColor,
  children,
}: DiscussionProviderProps) {
  const [discussion, setDiscussion] = useState<DiscussionTopic | null>(null);
  const [discussionView, setDiscussionView] = useState<DiscussionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDiscussion = async () => {
    try {
      setLoading(true);
      setError(null);

      const details = await apiService.getDiscussionDetails(courseId, topicId);

      if (details) {
        setDiscussion({
          ...details,
          courseName: courseName || details.courseName,
          courseColor: courseColor || details.courseColor,
        });
      } else {
        setError("Discussion not found");
      }
    } catch (err) {
      console.error("Error fetching discussion:", err);
      setError("Failed to load discussion");
    } finally {
      setLoading(false);
    }
  };

  const fetchEntries = async () => {
    try {
      setEntriesLoading(true);
      const view = await apiService.getDiscussionView(courseId, topicId);
      setDiscussionView(view);
    } catch (err) {
      console.error("Error fetching discussion entries:", err);
    } finally {
      setEntriesLoading(false);
    }
  };

  const postEntry = async (message: string): Promise<DiscussionEntry | null> => {
    try {
      const newEntry = await apiService.createDiscussionEntry(courseId, topicId, message);
      // Add the new entry to the local state
      if (discussionView) {
        setDiscussionView({
          ...discussionView,
          entries: [...discussionView.entries, newEntry],
          requireInitialPost: false,
        });
      }
      return newEntry;
    } catch (err) {
      console.error("Error posting entry:", err);
      return null;
    }
  };

  const postReply = async (entryId: string, message: string): Promise<DiscussionEntry | null> => {
    try {
      const newReply = await apiService.createDiscussionReply(courseId, topicId, entryId, message);
      // Update the local state with the new reply
      if (discussionView) {
        const updatedEntries = discussionView.entries.map((entry) => {
          if (entry.id === entryId) {
            return {
              ...entry,
              replies: [...entry.replies, newReply],
            };
          }
          return entry;
        });
        setDiscussionView({
          ...discussionView,
          entries: updatedEntries,
        });
      }
      return newReply;
    } catch (err) {
      console.error("Error posting reply:", err);
      return null;
    }
  };

  useEffect(() => {
    if (courseId && topicId) {
      fetchDiscussion();
      fetchEntries();
    }
  }, [courseId, topicId]);

  return (
    <DiscussionContext.Provider
      value={{
        courseId,
        topicId,
        courseColor,
        discussion,
        discussionView,
        loading,
        entriesLoading,
        error,
        refreshDiscussion: fetchDiscussion,
        refreshEntries: fetchEntries,
        postEntry,
        postReply,
      }}
    >
      {children}
    </DiscussionContext.Provider>
  );
}

export function useDiscussionContext() {
  const context = useContext(DiscussionContext);
  if (context === undefined) {
    throw new Error("useDiscussionContext must be used within a DiscussionProvider");
  }
  return context;
}
