import Constants from "expo-constants";
import { auth } from "./firebase";

const API_URL = Constants.expoConfig?.extra?.apiUrl || "http://localhost:3001";

class ApiService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_URL;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      headers["Authorization"] = `Bearer ${token}`;
    }

    return headers;
  }

  async sendVerificationCode(phoneNumber: string): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${this.baseUrl}/api/auth/send-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to send verification code");
    }

    return data;
  }

  async verifyPhoneCode(
    phoneNumber: string,
    code: string,
    existingUid?: string
  ): Promise<{
    success: boolean;
    customToken: string;
    uid: string;
    isNewUser: boolean;
  }> {
    const response = await fetch(`${this.baseUrl}/api/auth/verify-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber, code, existingUid }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to verify code");
    }

    return data;
  }

  async getUserCourses(): Promise<any[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/auth/courses`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get courses");
    }

    return data;
  }

  async ensureUserHasCourses(): Promise<{ courseCount: number }> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/auth/courses/ensure`, {
      method: "POST",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to ensure courses");
    }

    return data;
  }

  async getCanvasCredentials(): Promise<{
    canvasUrl: string;
    hasCanvasCredentials: boolean;
  }> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/auth/canvas-credentials`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 404) {
        return { canvasUrl: "", hasCanvasCredentials: false };
      }
      throw new Error(data.error || "Failed to get Canvas credentials");
    }

    return { ...data, hasCanvasCredentials: true };
  }

  async getDashboardData(): Promise<{
    courses: Course[];
    assignments: Assignment[];
    announcements: Announcement[];
  }> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/dashboard`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get dashboard data");
    }

    return data;
  }

  async getAssignments(limit?: number): Promise<Assignment[]> {
    const headers = await this.getAuthHeaders();
    const url = limit
      ? `${this.baseUrl}/api/assignments?limit=${limit}`
      : `${this.baseUrl}/api/assignments`;
    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get assignments");
    }

    // Handle both array response and { assignments: [...] } response
    const assignments = Array.isArray(data) ? data : (data.assignments || []);

    // Transform to match our Assignment interface with string IDs
    // Filter out discussions and quizzes - they have their own tabs
    return assignments
      .map((a: any) => {
        const submissionTypes = a.submission_types || [];
        const isDiscussion = submissionTypes.includes('discussion_topic') || !!a.discussion_topic;
        const isQuiz = submissionTypes.includes('online_quiz') || !!a.quiz_id;

        return {
          id: String(a.id),
          name: a.name,
          dueAt: a.due_at || a.dueAt || null,
          courseId: String(a.course_id || a.courseId),
          courseName: a.course_name || a.courseName || "",
          courseColor: a.course_color || a.courseColor,
          pointsPossible: a.points_possible || a.pointsPossible,
          submissionStatus: a.submission_status || a.submissionStatus,
          htmlUrl: a.html_url || a.htmlUrl,
          description: a.description,
          submissionTypes,
          isDiscussion,
          isQuiz,
        };
      })
      .filter((a: any) => !a.isDiscussion); // Filter out discussions
  }

  async getAnnouncements(limit?: number): Promise<Announcement[]> {
    const headers = await this.getAuthHeaders();
    const url = limit
      ? `${this.baseUrl}/api/announcements?limit=${limit}`
      : `${this.baseUrl}/api/announcements`;
    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get announcements");
    }

    // Backend returns { announcements: [...], count, status, ... }
    const announcements = data.announcements || [];

    // Transform to match our Announcement interface
    return announcements.map((a: any) => ({
      id: String(a.id),
      title: a.title,
      message: a.message || "",
      postedAt: a.posted_at || a.postedAt,
      courseId: String(a.course_id || a.courseId),
      courseName: a.course_name || a.courseName || "",
      courseColor: a.course_color || a.courseColor,
      authorName: a.author?.display_name || a.authorName,
    }));
  }

  async getCourseAssignments(courseId: string): Promise<Assignment[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/courses/${courseId}/assignments`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get course assignments");
    }

    // Handle both array response and { assignments: [...] } response
    const assignments = Array.isArray(data) ? data : (data.assignments || []);

    // Transform to match our Assignment interface with string IDs
    // Filter out discussions - they have their own tab
    return assignments
      .map((a: any) => {
        const submission = a.submission || {};
        const gradeInfo = a.grade_info || {};
        const submissionTypes = a.submission_types || [];
        const isDiscussion = submissionTypes.includes('discussion_topic') || !!a.discussion_topic;
        const isQuiz = submissionTypes.includes('online_quiz') || !!a.quiz_id;

        return {
          id: String(a.id),
          name: a.name,
          dueAt: a.due_at || a.dueAt || null,
          courseId: String(a.course_id || a.courseId || courseId),
          courseName: a.course_name || a.courseName || "",
          courseColor: a.course_color || a.courseColor,
          pointsPossible: a.points_possible || a.pointsPossible,
          submissionStatus: submission.workflow_state || gradeInfo.workflow_state || a.submission_status,
          htmlUrl: a.html_url || a.htmlUrl,
          description: a.description,
          submissionTypes,
          isDiscussion,
          isQuiz,
          // Grade information
          score: submission.score ?? gradeInfo.score ?? null,
          grade: submission.grade ?? gradeInfo.grade ?? null,
          gradeInfo: {
            score: gradeInfo.score ?? submission.score ?? null,
            grade: gradeInfo.grade ?? submission.grade ?? null,
            percentage: gradeInfo.percentage ?? null,
            late: gradeInfo.late ?? submission.late ?? false,
            missing: gradeInfo.missing ?? submission.missing ?? false,
            graded: gradeInfo.graded ?? (submission.workflow_state === 'graded'),
            submitted: gradeInfo.effectively_submitted ?? gradeInfo.has_traditional_submission ?? (submission.workflow_state === 'submitted' || submission.workflow_state === 'graded'),
          },
        };
      })
      .filter((a: any) => !a.isDiscussion); // Filter out discussions
  }

  async getCourseAnnouncements(courseId: string): Promise<Announcement[]> {
    const headers = await this.getAuthHeaders();
    // Use the general announcements endpoint and filter, or use course-specific if available
    const response = await fetch(`${this.baseUrl}/api/announcements?courseId=${courseId}`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get course announcements");
    }

    // Backend returns { announcements: [...], count, status, ... }
    const announcements = data.announcements || [];

    // Transform and filter to this course
    return announcements
      .filter((a: any) => String(a.course_id || a.courseId) === courseId)
      .map((a: any) => ({
        id: String(a.id),
        title: a.title,
        message: a.message || "",
        postedAt: a.posted_at || a.postedAt,
        courseId: String(a.course_id || a.courseId),
        courseName: a.course_name || a.courseName || "",
        courseColor: a.course_color || a.courseColor,
        authorName: a.author?.display_name || a.authorName,
      }));
  }

  async getCourseDiscussions(courseId: string): Promise<DiscussionTopic[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/courses/${courseId}/discussions/topics`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get course discussions");
    }

    // Backend returns { success: true, data: [...] }
    const discussions = Array.isArray(data) ? data : (data.data || data.discussions || []);

    // Transform to match our DiscussionTopic interface
    return discussions.map((d: any) => {
      const assignment = d.assignment || {};
      const submission = assignment.submission || {};
      const gradeInfo = assignment.grade_info || {};

      return {
        id: String(d.id),
        title: d.title,
        message: d.message || "",
        postedAt: d.posted_at || d.postedAt,
        courseId: String(d.course_id || d.courseId || courseId),
        courseName: d.course_name || d.courseName || "",
        courseColor: d.course_color || d.courseColor,
        authorName: d.author?.display_name || d.authorName,
        discussionType: d.discussion_type,
        locked: d.locked,
        pinned: d.pinned,
        requireInitialPost: d.require_initial_post,
        htmlUrl: d.html_url || d.htmlUrl,
        // Assignment-related fields (for graded discussions)
        assignmentId: d.assignment_id ? String(d.assignment_id) : undefined,
        dueAt: assignment.due_at || d.due_at || null,
        pointsPossible: assignment.points_possible || d.points_possible,
        submissionStatus: submission.workflow_state || gradeInfo.workflow_state,
        score: submission.score ?? gradeInfo.score ?? null,
        gradeInfo: d.assignment_id ? {
          score: gradeInfo.score ?? submission.score ?? null,
          grade: gradeInfo.grade ?? submission.grade ?? null,
          percentage: gradeInfo.percentage ?? null,
          late: gradeInfo.late ?? submission.late ?? false,
          missing: gradeInfo.missing ?? submission.missing ?? false,
          graded: gradeInfo.graded ?? (submission.workflow_state === 'graded'),
          submitted: gradeInfo.effectively_submitted ?? gradeInfo.has_traditional_submission ?? (submission.workflow_state === 'submitted' || submission.workflow_state === 'graded'),
        } : undefined,
      };
    });
  }

  async getFavoriteCourses(): Promise<Course[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/favorite-courses`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get favorite courses");
    }

    return data;
  }

  async addFavoriteCourse(courseId: string): Promise<void> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/favorite-courses`, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ courseId }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to add favorite course");
    }
  }

  async updateCourseColor(courseId: string, color: string): Promise<void> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/favorite-courses/${courseId}/color`, {
      method: "PATCH",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ color }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to update course color");
    }
  }

  async getCoursesWithGrades(): Promise<Course[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/combined-course-data`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get courses with grades");
    }

    // Transform the data to match our Course interface
    if (data.courses && Array.isArray(data.courses)) {
      return data.courses.map((course: any) => ({
        id: String(course.id),
        name: course.name,
        courseCode: course.course_code,
        course_code: course.course_code,
        term: course.term,
        teachers: course.teachers || [],
        teacherName: course.teachers?.[0]?.display_name,
        grade: course.grade,
      }));
    }

    return [];
  }

  async getUserProfile(): Promise<{ displayName: string | null; email: string | null }> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/user`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      return { displayName: null, email: null };
    }

    // Canvas returns name field from getUserInfo
    return {
      displayName: data.name || data.short_name || null,
      email: data.primary_email || data.email || null,
    };
  }

  async getSubmissionDetails(courseId: string, assignmentId: string, userId: string = 'self'): Promise<SubmissionDetails | null> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(
      `${this.baseUrl}/api/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/details`,
      {
        method: "GET",
        headers,
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      const data = await response.json();
      throw new Error(data.error || "Failed to get submission details");
    }

    const data = await response.json();

    // Transform the response
    const submission = data.submission || data;
    const comments = (submission.submission_comments || data.comments || []).map((c: any) => ({
      id: String(c.id),
      authorId: String(c.author_id || c.authorId),
      authorName: c.author_name || c.authorName || c.author?.display_name || 'Unknown',
      comment: c.comment,
      createdAt: c.created_at || c.createdAt,
      avatarUrl: c.author?.avatar_image_url || c.avatarUrl,
    }));

    const attachments = (submission.attachments || []).map((a: any) => ({
      id: String(a.id),
      displayName: a.display_name || a.displayName || a.filename,
      filename: a.filename,
      url: a.url,
      size: a.size,
      contentType: a.content_type || a.contentType || 'application/octet-stream',
    }));

    // Process submission history
    const submissionHistory = (submission.submission_history || []).map((h: any) => ({
      attempt: h.attempt,
      submittedAt: h.submitted_at || h.submittedAt,
      late: h.late || false,
      missing: h.missing || false,
      score: h.score ?? null,
      grade: h.grade ?? null,
      body: h.body,
      url: h.url,
      submissionType: h.submission_type || h.submissionType,
      attachments: (h.attachments || []).map((a: any) => ({
        id: String(a.id),
        displayName: a.display_name || a.displayName || a.filename,
        filename: a.filename,
        url: a.url,
        size: a.size,
        contentType: a.content_type || a.contentType || 'application/octet-stream',
      })),
    }));

    return {
      id: String(submission.id),
      assignmentId: String(submission.assignment_id || assignmentId),
      userId: String(submission.user_id || userId),
      submittedAt: submission.submitted_at || submission.submittedAt,
      attempt: submission.attempt || 1,
      late: submission.late || false,
      missing: submission.missing || false,
      score: submission.score ?? null,
      grade: submission.grade ?? null,
      workflowState: submission.workflow_state || submission.workflowState || 'unsubmitted',
      body: submission.body,
      url: submission.url,
      submissionType: submission.submission_type || submission.submissionType,
      attachments,
      comments,
      submissionHistory,
    };
  }

  async addSubmissionComment(
    courseId: string,
    assignmentId: string,
    comment: string,
    userId: string = 'self',
    attempt?: number
  ): Promise<SubmissionComment> {
    const headers = await this.getAuthHeaders();
    const body: any = { comment: comment.trim() };
    if (attempt) body.attempt = attempt;

    const response = await fetch(
      `${this.baseUrl}/api/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/comments`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to add comment");
    }

    const c = data.comment || data;
    return {
      id: String(c.id),
      authorId: String(c.author_id || c.authorId),
      authorName: c.author_name || c.authorName || c.author?.display_name || 'You',
      comment: c.comment,
      createdAt: c.created_at || c.createdAt || new Date().toISOString(),
      avatarUrl: c.author?.avatar_image_url || c.avatarUrl,
    };
  }

  async getDiscussionDetails(courseId: string, topicId: string): Promise<DiscussionTopic | null> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(
      `${this.baseUrl}/api/courses/${courseId}/discussions/${topicId}`,
      {
        method: "GET",
        headers,
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      const data = await response.json();
      throw new Error(data.error || "Failed to get discussion details");
    }

    const responseData = await response.json();
    // Backend returns { success: true, data: ... }
    const d = responseData.data || responseData;
    const assignment = d.assignment || {};
    const submission = assignment.submission || {};
    const gradeInfo = assignment.grade_info || {};

    return {
      id: String(d.id),
      title: d.title,
      message: d.message || "",
      postedAt: d.posted_at || d.postedAt,
      courseId: String(d.course_id || d.courseId || courseId),
      courseName: d.course_name || d.courseName || "",
      courseColor: d.course_color || d.courseColor,
      authorName: d.author?.display_name || d.authorName,
      discussionType: d.discussion_type,
      locked: d.locked,
      pinned: d.pinned,
      requireInitialPost: d.require_initial_post,
      htmlUrl: d.html_url || d.htmlUrl,
      assignmentId: d.assignment_id ? String(d.assignment_id) : undefined,
      dueAt: assignment.due_at || d.due_at || null,
      pointsPossible: assignment.points_possible || d.points_possible,
      submissionStatus: submission.workflow_state || gradeInfo.workflow_state,
      score: submission.score ?? gradeInfo.score ?? null,
      gradeInfo: d.assignment_id ? {
        score: gradeInfo.score ?? submission.score ?? null,
        grade: gradeInfo.grade ?? submission.grade ?? null,
        percentage: gradeInfo.percentage ?? null,
        late: gradeInfo.late ?? submission.late ?? false,
        missing: gradeInfo.missing ?? submission.missing ?? false,
        graded: gradeInfo.graded ?? (submission.workflow_state === 'graded'),
        submitted: gradeInfo.effectively_submitted ?? gradeInfo.has_traditional_submission ?? (submission.workflow_state === 'submitted' || submission.workflow_state === 'graded'),
      } : undefined,
    };
  }

  async getDiscussionView(courseId: string, topicId: string): Promise<DiscussionView> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(
      `${this.baseUrl}/api/courses/${courseId}/discussions/${topicId}/view`,
      {
        method: "GET",
        headers,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      // Check for initial post requirement
      if (data.code === 'REQUIRE_INITIAL_POST') {
        return {
          participants: {},
          entries: [],
          requireInitialPost: true,
        };
      }
      throw new Error(data.error || "Failed to get discussion view");
    }

    // Backend returns { success: true, data: ... }
    const viewData = data.data || data;

    const participants: Record<string, DiscussionParticipant> = {};
    (viewData.participants || []).forEach((p: any) => {
      participants[String(p.id)] = {
        id: String(p.id),
        displayName: p.display_name || p.name,
        avatarUrl: p.avatar_image_url,
      };
    });

    const formatEntry = (e: any): DiscussionEntry => ({
      id: String(e.id),
      userId: String(e.user_id),
      userName: participants[String(e.user_id)]?.displayName || e.user_name || 'Unknown',
      message: e.message || "",
      createdAt: e.created_at,
      updatedAt: e.updated_at,
      ratingSum: e.rating_sum || 0,
      ratingCount: e.rating_count || 0,
      replies: (e.replies || []).map(formatEntry),
      readState: e.read_state,
      attachments: (e.attachments || []).map((a: any) => ({
        id: String(a.id),
        displayName: a.display_name || a.filename,
        filename: a.filename,
        url: a.url,
        size: a.size,
        contentType: a.content_type || 'application/octet-stream',
      })),
    });

    const entries = (viewData.view || []).map(formatEntry);

    return {
      participants,
      entries,
      requireInitialPost: false,
    };
  }

  async createDiscussionEntry(
    courseId: string,
    topicId: string,
    message: string
  ): Promise<DiscussionEntry> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(
      `${this.baseUrl}/api/courses/${courseId}/discussions/${topicId}/entries`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ message: message.trim() }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to create discussion entry");
    }

    // Backend returns { success: true, data: ... }
    const e = data.data || data.entry || data;
    return {
      id: String(e.id),
      userId: String(e.user_id),
      userName: e.user_name || 'You',
      message: e.message || message,
      createdAt: e.created_at || new Date().toISOString(),
      updatedAt: e.updated_at,
      ratingSum: 0,
      ratingCount: 0,
      replies: [],
      attachments: [],
    };
  }

  async createDiscussionReply(
    courseId: string,
    topicId: string,
    entryId: string,
    message: string
  ): Promise<DiscussionEntry> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(
      `${this.baseUrl}/api/courses/${courseId}/discussions/${topicId}/entries/${entryId}/replies`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ message: message.trim() }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to create reply");
    }

    // Backend returns { success: true, data: ... }
    const e = data.data || data.reply || data;
    return {
      id: String(e.id),
      userId: String(e.user_id),
      userName: e.user_name || 'You',
      message: e.message || message,
      createdAt: e.created_at || new Date().toISOString(),
      updatedAt: e.updated_at,
      ratingSum: 0,
      ratingCount: 0,
      replies: [],
      attachments: [],
    };
  }

  async getCourseMaterials(courseId: string): Promise<CourseMaterial[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/classes/${courseId}/materials`, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get course materials");
    }

    // Transform materials to our interface
    const materials = data.materials || data || [];
    return materials.map((m: any) => ({
      id: String(m.id),
      name: m.name || m.display_name || m.filename || "Untitled",
      type: m.type || (m.files_count !== undefined ? "folder" : "file"),
      size: m.size,
      contentType: m.content_type || m.contentType,
      mimeClass: m.mime_class || m.mimeClass,
      filename: m.filename,
      url: m.url,
      filesCount: m.files_count,
      foldersCount: m.folders_count,
      fullName: m.full_name,
    }));
  }

  async getFolderContents(courseId: string, folderId: string, forceRefresh = false): Promise<CourseMaterial[]> {
    const headers = await this.getAuthHeaders();
    const url = forceRefresh
      ? `${this.baseUrl}/api/classes/${courseId}/materials/folders/${folderId}/contents?force_refresh=true`
      : `${this.baseUrl}/api/classes/${courseId}/materials/folders/${folderId}/contents`;
    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to get folder contents");
    }

    // Transform materials to our interface
    const materials = data.materials || data || [];
    return materials.map((m: any) => ({
      id: String(m.id),
      name: m.name || m.display_name || m.filename || "Untitled",
      type: m.type || (m.files_count !== undefined ? "folder" : "file"),
      size: m.size,
      contentType: m.content_type || m.contentType,
      mimeClass: m.mime_class || m.mimeClass,
      filename: m.filename,
      url: m.url,
      filesCount: m.files_count,
      foldersCount: m.folders_count,
      fullName: m.full_name,
    }));
  }

  async getMaterialDownloadUrl(courseId: string, materialId: string): Promise<string> {
    const headers = await this.getAuthHeaders();
    const token = await auth.currentUser?.getIdToken();
    // Return the download URL with auth token as query param for direct download
    return `${this.baseUrl}/api/classes/${courseId}/materials/${materialId}/download?token=${encodeURIComponent(token || '')}`;
  }
}

// Types
export interface CourseGrade {
  score: number | null;
  letter: string | null;
  has_grade: boolean;
}

export interface CourseTeacher {
  id: number;
  display_name: string;
  avatar_image_url?: string;
}

export interface Course {
  id: string;
  name: string;
  courseCode?: string;
  course_code?: string;
  term?: string;
  color?: string;
  teacherName?: string;
  teachers?: CourseTeacher[];
  enrollmentType?: string;
  grade?: CourseGrade;
  displayName?: string;
}

export interface AssignmentGradeInfo {
  score: number | null;
  grade: string | null;
  percentage: string | null;
  late: boolean;
  missing: boolean;
  graded: boolean;
  submitted: boolean;
}

export interface Assignment {
  id: string;
  name: string;
  dueAt: string | null;
  courseId: string;
  courseName: string;
  courseColor?: string;
  pointsPossible?: number;
  submissionStatus?: string;
  htmlUrl?: string;
  description?: string;
  submissionTypes?: string[];
  isDiscussion?: boolean;
  isQuiz?: boolean;
  // Grade information
  score?: number | null;
  grade?: string | null;
  gradeInfo?: AssignmentGradeInfo;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  postedAt: string;
  courseId: string;
  courseName: string;
  courseColor?: string;
  authorName?: string;
}

export interface DiscussionTopic {
  id: string;
  title: string;
  message: string;
  postedAt: string;
  courseId: string;
  courseName: string;
  courseColor?: string;
  authorName?: string;
  discussionType?: string;
  locked?: boolean;
  pinned?: boolean;
  requireInitialPost?: boolean;
  htmlUrl?: string;
  // Assignment-related fields (for graded discussions)
  assignmentId?: string;
  dueAt?: string | null;
  pointsPossible?: number;
  submissionStatus?: string;
  score?: number | null;
  gradeInfo?: AssignmentGradeInfo;
}

export interface SubmissionComment {
  id: string;
  authorId: string;
  authorName: string;
  comment: string;
  createdAt: string;
  avatarUrl?: string;
}

export interface SubmissionAttachment {
  id: string;
  displayName: string;
  filename: string;
  url: string;
  size: number;
  contentType: string;
}

export interface SubmissionAttempt {
  attempt: number;
  submittedAt: string;
  late: boolean;
  missing: boolean;
  score?: number | null;
  grade?: string | null;
  body?: string;
  url?: string;
  attachments: SubmissionAttachment[];
  submissionType?: string;
}

export interface SubmissionDetails {
  id: string;
  assignmentId: string;
  userId: string;
  submittedAt?: string;
  attempt: number;
  late: boolean;
  missing: boolean;
  score?: number | null;
  grade?: string | null;
  workflowState: string;
  body?: string;
  url?: string;
  attachments: SubmissionAttachment[];
  submissionType?: string;
  comments: SubmissionComment[];
  submissionHistory: SubmissionAttempt[];
}

export interface DiscussionParticipant {
  id: string;
  displayName: string;
  avatarUrl?: string;
}

export interface DiscussionEntry {
  id: string;
  userId: string;
  userName: string;
  message: string;
  createdAt: string;
  updatedAt?: string;
  ratingSum: number;
  ratingCount: number;
  replies: DiscussionEntry[];
  readState?: string;
  attachments: SubmissionAttachment[];
}

export interface DiscussionView {
  participants: Record<string, DiscussionParticipant>;
  entries: DiscussionEntry[];
  requireInitialPost: boolean;
}

export interface CourseMaterial {
  id: string;
  name: string;
  type: "file" | "folder";
  size?: number;
  contentType?: string;
  mimeClass?: string;
  filename?: string;
  url?: string;
  filesCount?: number;
  foldersCount?: number;
  fullName?: string;
}

export const apiService = new ApiService();
