// ============================================================================
// UNIVERSAL ACADEMIC COURSE CLASSIFICATION ALGORITHM
// ============================================================================
//
// Priority Order (highest to lowest):
// 1. Term Year - If term year is clearly future/past, that's definitive
// 2. Term Season - If same year, compare seasons
// 3. Course Dates - If reliable dates exist
// 4. Fallback Signals - Activity, grades, enrollment state (OPTIONAL)
//
// MINIMAL USAGE (no grades needed):
//   const { classifyCourse, bucketCourses } = require('./courseClassifier');
//   const buckets = bucketCourses(courses);
//
// WITH GRADES (for display in UI):
//   const { bucketCourses, prepareCoursesWithGrades } = require('./courseClassifier');
//   prepareCoursesWithGrades(courses);  // Extracts grades from enrollments
//   const buckets = bucketCourses(courses);
//
// ============================================================================

// Season patterns for multi-language support
const SEASON_PATTERNS = {
  fall: /\b(fall|autumn|herbst|otoño|automne|秋季)\b/i,
  spring: /\b(spring|frühjahr|primavera|printemps|春季)\b/i,
  winter: /\b(winter|invierno|hiver|冬季)\b/i,
  summer: /\b(summer|sommer|verano|été|夏季)\b/i
};

// Season order for comparison (academic year order)
const SEASON_ORDER = { spring: 1, summer: 2, fall: 3, winter: 4 };

// Season date ranges (month indices: 0=Jan, 11=Dec)
const SEASON_MONTHS = {
  spring: { start: 0, end: 4 },   // Jan-May
  summer: { start: 4, end: 7 },   // May-Aug
  fall: { start: 7, end: 11 },    // Aug-Dec
  winter: { start: 11, end: 2 }   // Dec-Feb (wraps)
};

// ============================================================================
// MEANINGLESS TERM PATTERNS - Terms that provide no useful classification info
// ============================================================================

const MEANINGLESS_TERM_PATTERNS = [
  /^default\s*term$/i,
  /^default$/i,
  /^tbd$/i,
  /^tba$/i,
  /^pending$/i,
  /^n\/?a$/i,
  /^none$/i,
  /^unknown$/i,
  /^unassigned$/i,
  /^general$/i,
  /^other$/i,
  /^misc(ellaneous)?$/i
];

function isMeaninglessTerm(termName) {
  if (!termName) return true;
  const cleaned = termName.trim();
  return MEANINGLESS_TERM_PATTERNS.some(pattern => pattern.test(cleaned));
}

// ============================================================================
// TERM EXTRACTION - Extract year and season from any term format
// ============================================================================

function extractTermInfo(termName) {
  if (!termName) return null;

  // Check for meaningless terms first
  if (isMeaninglessTerm(termName)) return null;

  let year = null;
  let season = null;

  // --- Extract Year ---

  // Numeric term codes: YYYYTT (e.g., 202530 = Fall 2025)
  let match = termName.match(/\b(20\d{2})(10|20|30|40|50|60|70|80)\b/);
  if (match) {
    year = parseInt(match[1]);
    const termCode = match[2];
    const codeToSeason = {
      '10': 'spring', '15': 'spring', '50': 'spring',
      '20': 'summer', '25': 'summer', '60': 'summer',
      '30': 'fall', '35': 'fall', '70': 'fall',
      '40': 'winter', '45': 'winter', '80': 'winter'
    };
    season = codeToSeason[termCode];
    if (year && season) return { year, season };
  }

  // YYYYMM format (e.g., 202501)
  match = termName.match(/\b(20\d{2})(0[1-9]|1[0-2])\b/);
  if (match && !season) {
    year = parseInt(match[1]);
    const month = parseInt(match[2]);
    if (month >= 1 && month <= 4) season = 'spring';
    else if (month >= 5 && month <= 7) season = 'summer';
    else if (month >= 8 && month <= 11) season = 'fall';
    else season = 'winter';
    if (year && season) return { year, season };
  }

  // Standard 4-digit year
  match = termName.match(/\b(20\d{2})\b/);
  if (match) year = parseInt(match[1]);

  // 2-digit year with season prefix/suffix (FA22, 22FA, etc.)
  // Dynamic century detection: assumes years within 20 years of current year
  if (!year) {
    const currentYear = new Date().getFullYear();
    const currentCentury = Math.floor(currentYear / 100) * 100;
    const currentTwoDigit = currentYear % 100;

    match = termName.match(/(?:FA|SP|SU|WI|FALL|SPRING|SUMMER|WINTER)[\s-]?(\d{2})\b/i);
    if (match) {
      const twoDigit = parseInt(match[1]);
      if (twoDigit <= currentTwoDigit + 20) {
        year = currentCentury + twoDigit;
      } else {
        year = currentCentury - 100 + twoDigit;
      }
    }

    if (!year) {
      match = termName.match(/\b(\d{2})[\s-]?(?:FA|SP|SU|WI)\b/i);
      if (match) {
        const twoDigit = parseInt(match[1]);
        if (twoDigit <= currentTwoDigit + 20) {
          year = currentCentury + twoDigit;
        } else {
          year = currentCentury - 100 + twoDigit;
        }
      }
    }
  }

  // --- Extract Season ---

  if (!season) {
    // Compact codes
    if (/\bFA\b/i.test(termName) || /fall/i.test(termName)) season = 'fall';
    else if (/\bSP\b/i.test(termName) || /spring/i.test(termName)) season = 'spring';
    else if (/\bSU\b/i.test(termName) || /summer/i.test(termName)) season = 'summer';
    else if (/\bWI\b/i.test(termName) || /winter/i.test(termName)) season = 'winter';

    // Multi-language patterns
    if (!season) {
      for (const [s, pattern] of Object.entries(SEASON_PATTERNS)) {
        if (pattern.test(termName)) {
          season = s;
          break;
        }
      }
    }
  }

  return (year || season) ? { year, season } : null;
}

// ============================================================================
// CORE CLASSIFICATION - Single function to classify a course
// ============================================================================

function classifyByTerm(year, season, now = new Date()) {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Determine current academic season (dynamic based on current date)
  // IMPORTANT: December (month 11) is still part of Fall semester for most schools!
  // Academic calendar typically: Spring (Jan-May), Summer (Jun-Jul), Fall (Aug-Dec)
  let currentSeason;
  if (currentMonth >= 0 && currentMonth <= 4) currentSeason = 'spring';   // Jan-May
  else if (currentMonth >= 5 && currentMonth <= 6) currentSeason = 'summer'; // Jun-Jul
  else currentSeason = 'fall';  // Aug-Dec (months 7-11)

  // No year = can't classify by term
  if (!year) {
    return { status: 'UNKNOWN', confidence: 0 };
  }

  // --- SPECIAL HANDLING FOR WINTER (rarely used, mostly J-term/intersession) ---
  // With our simplified calendar (Spring/Summer/Fall), Winter terms are treated as:
  // - Part of Spring if in Jan-Feb
  // - Upcoming in late Fall if it's a Winter term
  if (season === 'winter') {
    // Winter term usually means January term or Winter intersession
    if (currentSeason === 'fall' && currentMonth >= 10) {
      // Nov-Dec: Winter term starting soon
      if (year === currentYear + 1) return { status: 'UPCOMING', confidence: 0.85 };
      if (year === currentYear) return { status: 'UPCOMING', confidence: 0.80 };
    }
    if (currentSeason === 'spring' && currentMonth <= 1) {
      // Jan-Feb: Winter term likely current or just ended
      if (year === currentYear) return { status: 'CURRENT', confidence: 0.80 };
    }
    // Otherwise treat winter like spring of that year for comparison
    if (year > currentYear) return { status: 'FUTURE', confidence: 0.90 };
    if (year < currentYear) return { status: 'PAST', confidence: 0.90 };
  }

  // --- STANDARD YEAR COMPARISONS ---

  if (year > currentYear) {
    if (year === currentYear + 1 && season === 'spring' && currentMonth >= 10) {
      return { status: 'UPCOMING', confidence: 0.90 };
    }
    return { status: 'FUTURE', confidence: 0.90 };
  }

  if (year < currentYear - 1) {
    return { status: 'PAST', confidence: 0.95 };
  }

  if (year === currentYear - 1) {
    if (season === 'fall' && currentMonth <= 1) {
      return { status: 'RECENTLY_ENDED', confidence: 0.80 };
    }
    return { status: 'PAST', confidence: 0.90 };
  }

  // CURRENT YEAR - compare seasons
  if (year === currentYear && season) {
    const courseSeasonOrder = SEASON_ORDER[season] || 0;
    const currentSeasonOrder = SEASON_ORDER[currentSeason] || 0;

    if (courseSeasonOrder < currentSeasonOrder) {
      return { status: 'PAST', confidence: 0.85 };
    }
    if (courseSeasonOrder === currentSeasonOrder) {
      return { status: 'CURRENT', confidence: 0.90 };
    }
    const monthsUntil = (courseSeasonOrder - currentSeasonOrder) * 3;
    if (monthsUntil <= 2) {
      return { status: 'UPCOMING', confidence: 0.85 };
    }
    return { status: 'FUTURE', confidence: 0.80 };
  }

  return { status: 'CURRENT', confidence: 0.60 };
}

function classifyByDates(course, now = new Date()) {
  const startDate = course.start_at ? new Date(course.start_at) :
                    (course.term?.start_at ? new Date(course.term.start_at) : null);
  let endDate = course.end_at ? new Date(course.end_at) :
                (course.term?.end_at ? new Date(course.term.end_at) : null);

  // Detect fake far-future dates (>2 years from now)
  const twoYearsFromNow = new Date(now.getTime() + 2 * 365 * 24 * 60 * 60 * 1000);
  if (endDate && endDate > twoYearsFromNow) {
    endDate = null;
  }

  if (!startDate && !endDate) {
    return { status: 'UNKNOWN', confidence: 0 };
  }

  if (startDate && startDate > now) {
    const daysUntil = Math.floor((startDate - now) / (1000 * 60 * 60 * 24));
    if (daysUntil <= 14) {
      return { status: 'UPCOMING', confidence: 0.95 };
    }
    return { status: 'FUTURE', confidence: 0.90 };
  }

  if (endDate && endDate < now) {
    const daysSince = Math.floor((now - endDate) / (1000 * 60 * 60 * 24));
    if (daysSince <= 14) {
      return { status: 'RECENTLY_ENDED', confidence: 0.85 };
    }
    return { status: 'PAST', confidence: 0.95 };
  }

  if (!endDate) {
    return { status: 'UNKNOWN', confidence: 0.50, note: 'no_end_date' };
  }

  return { status: 'CURRENT', confidence: 0.90 };
}

function classifyByFallbackSignals(course, now = new Date()) {
  const signals = [];

  // --- Enrollment State Signal (HIGH priority) ---
  const studentEnrollment = course.enrollments?.find(e => e.type === 'student');
  if (studentEnrollment?.enrollment_state) {
    const state = studentEnrollment.enrollment_state;
    if (state === 'completed') {
      signals.push({ status: 'PAST', confidence: 0.90, signal: 'enrollment_state', detail: state });
    } else if (state === 'active') {
      signals.push({ status: 'CURRENT', confidence: 0.85, signal: 'enrollment_state', detail: state });
    } else if (state === 'invited') {
      signals.push({ status: 'UPCOMING', confidence: 0.80, signal: 'enrollment_state', detail: state });
    } else if (state === 'inactive') {
      signals.push({ status: 'PAST', confidence: 0.70, signal: 'enrollment_state', detail: state });
    }
  }

  // --- Workflow State Signal (HIGH priority) ---
  if (course.workflow_state) {
    const state = course.workflow_state;
    if (state === 'completed') {
      signals.push({ status: 'PAST', confidence: 0.90, signal: 'workflow_state', detail: state });
    } else if (state === 'available') {
      signals.push({ status: 'CURRENT', confidence: 0.60, signal: 'workflow_state', detail: state });
    } else if (state === 'unpublished') {
      signals.push({ status: 'FUTURE', confidence: 0.75, signal: 'workflow_state', detail: state });
    }
  }

  // --- Activity Signal (MEDIUM priority) ---
  if (course.last_activity_at) {
    const daysSince = Math.floor((now - new Date(course.last_activity_at)) / (1000 * 60 * 60 * 24));
    if (daysSince < 14) {
      signals.push({ status: 'CURRENT', confidence: 0.75, signal: 'activity' });
    } else if (daysSince < 60) {
      signals.push({ status: 'CURRENT', confidence: 0.60, signal: 'activity' });
    } else {
      signals.push({ status: 'PAST', confidence: 0.55, signal: 'activity' });
    }
  }

  // --- Grade Finalization Signal (MEDIUM priority) ---
  const grades = course.grades || {};
  if (grades.final_grade || (grades.final_score !== null && grades.final_score !== undefined)) {
    signals.push({ status: 'PAST', confidence: 0.80, signal: 'grades' });
  } else if (grades.current_score !== null && grades.current_score !== undefined) {
    signals.push({ status: 'CURRENT', confidence: 0.60, signal: 'grades' });
  }

  if (signals.length === 0) {
    return { status: 'UNKNOWN', confidence: 0 };
  }

  signals.sort((a, b) => b.confidence - a.confidence);
  return signals[0];
}

// ============================================================================
// MAIN CLASSIFICATION FUNCTION
// ============================================================================

function classifyCourse(course, now = new Date()) {
  const canvasTerm = extractTermInfo(course.term?.name);
  const inferredTerm = extractTermInfo(course.course_code) || extractTermInfo(course.name);
  const termInfo = canvasTerm || inferredTerm;

  if (!course.term && inferredTerm) {
    const seasonNames = { fall: 'Fall', spring: 'Spring', summer: 'Summer', winter: 'Winter' };
    course._inferredTerm = {
      name: inferredTerm.year ? `${seasonNames[inferredTerm.season] || ''} ${inferredTerm.year}`.trim() : null,
      year: inferredTerm.year,
      season: inferredTerm.season
    };
  }

  let termResult = { status: 'UNKNOWN', confidence: 0 };

  if (termInfo?.year) {
    termResult = classifyByTerm(termInfo.year, termInfo.season, now);
  }

  const dateResult = classifyByDates(course, now);

  // TERM TAKES PRIORITY for FUTURE/UPCOMING
  if (termResult.confidence >= 0.80 && ['FUTURE', 'UPCOMING'].includes(termResult.status)) {
    return {
      status: termResult.status,
      confidence: termResult.confidence,
      signals: [
        { ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season },
        ...(dateResult.confidence > 0 ? [{ ...dateResult, signal: 'date' }] : [])
      ],
      _primarySignal: 'term'
    };
  }

  // PAST terms from previous years
  if (termResult.confidence >= 0.85 && termResult.status === 'PAST' && termInfo?.year < now.getFullYear()) {
    return {
      status: termResult.status,
      confidence: termResult.confidence,
      signals: [{ ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season }],
      _primarySignal: 'term'
    };
  }

  // CURRENT terms (dates can override if ended)
  if (termResult.confidence >= 0.85 && termResult.status === 'CURRENT') {
    if (dateResult.confidence >= 0.85 && ['PAST', 'RECENTLY_ENDED'].includes(dateResult.status)) {
      return {
        status: dateResult.status,
        confidence: dateResult.confidence,
        signals: [
          { ...dateResult, signal: 'date' },
          { ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season }
        ],
        _primarySignal: 'date',
        _note: 'dates_override_term_for_ended'
      };
    }
    return {
      status: termResult.status,
      confidence: termResult.confidence,
      signals: [
        { ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season },
        ...(dateResult.confidence > 0 ? [{ ...dateResult, signal: 'date' }] : [])
      ],
      _primarySignal: 'term'
    };
  }

  // Both have confidence - combine
  if (termResult.confidence > 0 && dateResult.confidence > 0) {
    if (termResult.status === dateResult.status) {
      return {
        status: termResult.status,
        confidence: Math.min(0.98, Math.max(termResult.confidence, dateResult.confidence) + 0.05),
        signals: [
          { ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season },
          { ...dateResult, signal: 'date' }
        ],
        _primarySignal: 'term+date'
      };
    }

    if (termResult.confidence >= dateResult.confidence) {
      return {
        status: termResult.status,
        confidence: termResult.confidence,
        signals: [
          { ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season },
          { ...dateResult, signal: 'date' }
        ],
        _primarySignal: 'term'
      };
    } else {
      return {
        status: dateResult.status,
        confidence: dateResult.confidence,
        signals: [
          { ...dateResult, signal: 'date' },
          { ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season }
        ],
        _primarySignal: 'date'
      };
    }
  }

  if (termResult.confidence > 0) {
    return {
      status: termResult.status,
      confidence: termResult.confidence,
      signals: [{ ...termResult, signal: 'term', year: termInfo?.year, season: termInfo?.season }],
      _primarySignal: 'term'
    };
  }

  if (dateResult.confidence > 0) {
    return {
      status: dateResult.status,
      confidence: dateResult.confidence,
      signals: [{ ...dateResult, signal: 'date' }],
      _primarySignal: 'date'
    };
  }

  // Fallback signals
  const fallbackResult = classifyByFallbackSignals(course, now);
  if (fallbackResult.confidence > 0) {
    return {
      status: fallbackResult.status,
      confidence: fallbackResult.confidence,
      signals: [fallbackResult],
      _primarySignal: 'fallback'
    };
  }

  return {
    status: 'UNKNOWN',
    confidence: 0,
    signals: [],
    _primarySignal: null
  };
}

// ============================================================================
// BUCKETING - Group courses by status
// ============================================================================

function getTermSortValue(termName) {
  const info = extractTermInfo(termName);
  if (!info?.year) return 0;
  const seasonValue = SEASON_ORDER[info.season] || 0;
  return info.year * 10 + seasonValue;
}

function bucketCourses(courses, now = new Date()) {
  const buckets = {
    current: [],
    upcoming: [],
    recentlyEnded: [],
    past: {},
    unknown: []
  };

  for (const course of courses) {
    if (!course._classification) {
      course._classification = classifyCourse(course, now);
    }

    const status = course._classification.status;
    const termName = course.term?.name || course._inferredTerm?.name || 'Unknown Term';

    switch (status) {
      case 'CURRENT':
        buckets.current.push(course);
        break;
      case 'UPCOMING':
      case 'FUTURE':
        buckets.upcoming.push(course);
        break;
      case 'RECENTLY_ENDED':
        buckets.recentlyEnded.push(course);
        break;
      case 'PAST':
        if (!buckets.past[termName]) buckets.past[termName] = [];
        buckets.past[termName].push(course);
        break;
      default:
        buckets.unknown.push(course);
    }
  }

  const sortedPastTerms = Object.keys(buckets.past)
    .sort((a, b) => getTermSortValue(b) - getTermSortValue(a));

  const pastArray = sortedPastTerms.map(term => ({
    term,
    courses: buckets.past[term]
  }));

  return {
    current: buckets.current,
    upcoming: buckets.upcoming,
    recentlyEnded: buckets.recentlyEnded,
    past: pastArray,
    unknown: buckets.unknown
  };
}

// ============================================================================
// CROSS-COURSE VALIDATION - Ensure term consistency across courses
// ============================================================================

function crossValidateTermClassifications(courses, now = new Date()) {
  const termGroups = {};
  for (const course of courses) {
    const termName = course.term?.name;
    if (!termName || isMeaninglessTerm(termName)) continue;

    if (!termGroups[termName]) {
      termGroups[termName] = [];
    }
    termGroups[termName].push(course);
  }

  for (const [termName, termCourses] of Object.entries(termGroups)) {
    if (termCourses.length < 2) continue;

    const statusCounts = { CURRENT: 0, PAST: 0, UPCOMING: 0, FUTURE: 0, RECENTLY_ENDED: 0, UNKNOWN: 0 };
    for (const course of termCourses) {
      const status = course._classification?.status || 'UNKNOWN';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    }

    const totalWithClassification = termCourses.length - statusCounts.UNKNOWN;
    if (totalWithClassification < 2) continue;

    let dominantStatus = null;
    let dominantCount = 0;

    for (const [status, count] of Object.entries(statusCounts)) {
      if (status === 'UNKNOWN') continue;
      if (count > dominantCount) {
        dominantCount = count;
        dominantStatus = status;
      }
    }

    const dominantRatio = dominantCount / totalWithClassification;

    if (dominantRatio >= 0.75 && dominantStatus) {
      for (const course of termCourses) {
        const currentStatus = course._classification?.status;
        const currentConfidence = course._classification?.confidence || 0;

        if (currentStatus !== dominantStatus && currentConfidence < 0.85) {
          course._classification._originalStatus = currentStatus;
          course._classification._originalConfidence = currentConfidence;
          course._classification.status = dominantStatus;
          course._classification.confidence = Math.max(currentConfidence, 0.70);
          course._classification._reclassifiedBy = 'term_consensus';
          course._classification.signals.push({
            signal: 'term_consensus',
            status: dominantStatus,
            confidence: 0.70,
            detail: `${Math.round(dominantRatio * 100)}% of ${termName} courses are ${dominantStatus}`
          });
        }
      }
    }
  }

  return courses;
}

// ============================================================================
// EXPLANATION - Human-readable classification explanation
// ============================================================================

function explainClassification(classification) {
  if (!classification.signals || classification.signals.length === 0) {
    return { primary: 'Unable to classify', details: [], confidence: 'low' };
  }

  const signal = classification.signals[0];
  let primary = '';

  switch (signal.signal) {
    case 'term':
      const termStr = signal.season && signal.year
        ? `${signal.season.charAt(0).toUpperCase() + signal.season.slice(1)} ${signal.year}`
        : 'term info';
      primary = `Classified by ${termStr}`;
      break;
    case 'date':
      primary = `Classified by course dates`;
      break;
    case 'enrollment_state':
      primary = `Enrollment: ${signal.detail}`;
      break;
    case 'workflow_state':
      primary = `Course state: ${signal.detail}`;
      break;
    case 'term_consensus':
      primary = `Term consensus: ${signal.detail}`;
      break;
    case 'activity':
      primary = `Based on recent activity`;
      break;
    case 'grades':
      primary = signal.status === 'PAST' ? 'Final grade posted' : 'Grades in progress';
      break;
    default:
      primary = `${signal.signal}: ${signal.status}`;
  }

  return {
    primary,
    details: classification.signals.map(s => `${s.signal}: ${s.status} (${Math.round(s.confidence * 100)}%)`),
    confidence: classification.confidence >= 0.8 ? 'high' :
                classification.confidence >= 0.6 ? 'medium' : 'low'
  };
}

// ============================================================================
// SHELL DETECTION - Detect empty placeholder courses
// ============================================================================

function detectCourseShell(course, assignments = []) {
  let shellScore = 0;
  const indicators = [];

  if (!assignments || assignments.length === 0) {
    indicators.push('no_assignments');
    shellScore += 0.3;
  }

  if (!course.start_at && !course.end_at && !course.term?.start_at) {
    indicators.push('no_dates');
    shellScore += 0.2;
  }

  if (!course.term && !course.enrollment_term_id) {
    indicators.push('no_term');
    shellScore += 0.15;
  }

  if (!course.grades?.current_score && !course.grades?.final_score) {
    indicators.push('no_grades');
    shellScore += 0.15;
  }

  if (course.total_students === 0) {
    indicators.push('no_students');
    shellScore += 0.15;
  }

  return {
    isShell: shellScore >= 0.5,
    shellScore: Math.min(1, shellScore),
    indicators
  };
}

// ============================================================================
// CALENDAR TYPE DETECTION
// ============================================================================

function detectCalendarType(courses) {
  const coursesWithDates = courses.filter(c => c.start_at && c.end_at);
  if (coursesWithDates.length < 3) {
    return { type: 'UNKNOWN', confidence: 0.50 };
  }

  const durations = coursesWithDates.map(c => {
    const start = new Date(c.start_at);
    const end = new Date(c.end_at);
    return Math.floor((end - start) / (1000 * 60 * 60 * 24));
  }).filter(d => d > 0 && d < 400);

  if (durations.length === 0) return { type: 'UNKNOWN', confidence: 0.50 };

  const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;

  if (avgDuration <= 60) return { type: 'QUARTER', confidence: 0.85, avgDuration };
  if (avgDuration <= 100) return { type: 'TRIMESTER', confidence: 0.80, avgDuration };
  if (avgDuration <= 140) return { type: 'SEMESTER', confidence: 0.90, avgDuration };
  return { type: 'YEAR_LONG', confidence: 0.70, avgDuration };
}

// ============================================================================
// GRADE EXTRACTION - Extract grades from Canvas enrollments
// ============================================================================

function extractGradesFromEnrollments(course) {
  // Canvas returns grades nested in enrollments - extract them to course.grades
  const studentEnrollment = course.enrollments?.find(e => e.type === 'student');
  if (studentEnrollment?.grades) {
    course.grades = studentEnrollment.grades;
  }
  return course;
}

function prepareCoursesWithGrades(courses) {
  // Process all courses to extract grades from enrollments
  for (const course of courses) {
    extractGradesFromEnrollments(course);
  }
  return courses;
}

// ============================================================================
// FILTER FUNCTIONS - Replace old semesterFilter functionality
// ============================================================================

/**
 * Filter courses to only current semester courses (replaces filterCoursesToCurrentAndLastSemester)
 * @param {Array} courses - Array of courses from Canvas API
 * @param {Object} options - Options for filtering
 * @returns {Array} - Filtered courses
 */
function filterToCurrentCourses(courses, options = {}) {
  const {
    includeUpcoming = false,
    includeRecentlyEnded = false,
    now = new Date()
  } = options;

  // First, prepare grades and classify all courses
  prepareCoursesWithGrades(courses);

  for (const course of courses) {
    course._classification = classifyCourse(course, now);
  }

  // Apply cross-validation for term consistency
  crossValidateTermClassifications(courses, now);

  // Filter to desired statuses
  return courses.filter(course => {
    const status = course._classification?.status;

    if (status === 'CURRENT') return true;
    if (includeUpcoming && (status === 'UPCOMING' || status === 'FUTURE')) return true;
    if (includeRecentlyEnded && status === 'RECENTLY_ENDED') return true;

    return false;
  });
}

/**
 * Get all courses with classification info attached
 * @param {Array} courses - Array of courses from Canvas API
 * @param {Date} now - Current date for classification
 * @returns {Array} - Courses with _classification attached
 */
function classifyAllCourses(courses, now = new Date()) {
  prepareCoursesWithGrades(courses);

  for (const course of courses) {
    course._classification = classifyCourse(course, now);
  }

  crossValidateTermClassifications(courses, now);

  return courses;
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
  // Constants
  SEASON_PATTERNS,
  SEASON_ORDER,
  SEASON_MONTHS,
  MEANINGLESS_TERM_PATTERNS,

  // Core functions
  isMeaninglessTerm,
  extractTermInfo,
  classifyByTerm,
  classifyByDates,
  classifyByFallbackSignals,
  classifyCourse,

  // Bucketing & validation
  bucketCourses,
  crossValidateTermClassifications,
  getTermSortValue,

  // Utilities
  explainClassification,
  detectCourseShell,
  detectCalendarType,

  // Grade helpers
  extractGradesFromEnrollments,
  prepareCoursesWithGrades,

  // Filter functions (replacements for semesterFilter)
  filterToCurrentCourses,
  classifyAllCourses
};
