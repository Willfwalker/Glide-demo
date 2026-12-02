'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Header } from '../../../components/Header';
import { TrendingUp, Target, CheckCircle, AlertCircle, Info, ArrowLeft } from 'lucide-react';
import { getAvailableCoursesForGradeImprovement, calculateGradeTargets } from '../../../services/api';

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
}

interface GradeTarget {
  achievable: boolean;
  alreadyAchieved: boolean;
  requiredPercentage?: number;
  currentGrade: number;
  targetGrade: number;
  message: string;
  upcomingAssignmentCount?: number;
  pointsNeeded?: number;
  pointsAvailable?: number;
  shortfall?: number;
}

interface GradeTargets {
  hasUpcomingWork: boolean;
  currentGrade: number;
  upcomingAssignmentCount?: number;
  totalUpcomingPoints?: number;
  message?: string;
  targets: {
    A: GradeTarget;
    B: GradeTarget;
    C: GradeTarget;
  };
}

interface UpcomingAssignment {
  id: number;
  name: string;
  dueDate: string | null;
  pointsPossible: number;
}

export default function ImproveMyGradePage() {
  const searchParams = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [gradeTargets, setGradeTargets] = useState<GradeTargets | null>(null);
  const [upcomingAssignments, setUpcomingAssignments] = useState<UpcomingAssignment[]>([]);
  const [maxAchievableGrade, setMaxAchievableGrade] = useState<number | null>(null);
  const [selectedTargetGrade, setSelectedTargetGrade] = useState<'A' | 'B' | 'C'>('A');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCourses();
  }, []);

  // Auto-select course if courseId is in URL
  useEffect(() => {
    const courseId = searchParams.get('courseId');
    if (courseId && courses.length > 0 && !selectedCourse) {
      const course = courses.find(c => c.id === courseId);
      if (course) {
        handleCourseSelect(course);
      }
    }
  }, [searchParams, courses, selectedCourse]);

  const loadCourses = async () => {
    try {
      setLoading(true);
      const response = await getAvailableCoursesForGradeImprovement() as any;
      if (response.success) {
        setCourses(response.courses || []);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setError('Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  const handleCourseSelect = async (course: Course) => {
    try {
      setLoading(true);
      setError(null);
      setSelectedCourse(course);
      setGradeTargets(null);
      setUpcomingAssignments([]);
      setMaxAchievableGrade(null);

      const response = await calculateGradeTargets(parseInt(course.id)) as any;

      if (response.success) {
        setGradeTargets(response.gradeTargets);
        setUpcomingAssignments(response.upcomingAssignments || []);
        setMaxAchievableGrade(response.maxAchievableGrade || null);
      } else {
        throw new Error('Failed to calculate grade targets');
      }
    } catch (error) {
      console.error('Error calculating grade targets:', error);
      setError('Failed to calculate grade targets. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetSelection = () => {
    setSelectedCourse(null);
    setGradeTargets(null);
    setUpcomingAssignments([]);
    setMaxAchievableGrade(null);
    setError(null);
  };

  // Calculate what score is needed on each assignment for the selected target grade
  const calculateAssignmentScores = (targetGrade: 'A' | 'B' | 'C') => {
    if (!gradeTargets || !upcomingAssignments.length) return [];

    const target = gradeTargets.targets[targetGrade];

    if (!target.achievable || target.alreadyAchieved) {
      return upcomingAssignments.map(assignment => ({
        ...assignment,
        requiredScore: null,
        requiredPercentage: null
      }));
    }

    // Each assignment needs approximately the same percentage
    const requiredPercentage = target.requiredPercentage || 0;

    return upcomingAssignments.map(assignment => ({
      ...assignment,
      requiredScore: Math.round((requiredPercentage / 100) * assignment.pointsPossible),
      requiredPercentage: Math.round(requiredPercentage)
    }));
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'text-green-600';
      case 'B': return 'text-blue-600';
      case 'C': return 'text-yellow-600';
      default: return 'text-[var(--text-secondary)]';
    }
  };

  const getGradeBgColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'bg-green-50 border-green-200';
      case 'B': return 'bg-blue-50 border-blue-200';
      case 'C': return 'bg-yellow-50 border-yellow-200';
      default: return 'bg-[var(--muted)] border-[var(--border)]';
    }
  };

  const renderGradeTargetCard = (gradeLetter: 'A' | 'B' | 'C', target: GradeTarget) => {
    const isSelected = selectedTargetGrade === gradeLetter;
    return (
      <button
        key={gradeLetter}
        onClick={() => setSelectedTargetGrade(gradeLetter)}
        className={`p-6 rounded-lg border-2 transition-all text-left w-full ${
          isSelected
            ? `${getGradeBgColor(gradeLetter)} ring-2 ring-offset-2 ${gradeLetter === 'A' ? 'ring-green-400' : gradeLetter === 'B' ? 'ring-blue-400' : 'ring-yellow-400'}`
            : `${getGradeBgColor(gradeLetter)} hover:shadow-md`
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <div className={`text-3xl font-bold ${getGradeColor(gradeLetter)} mr-3`}>
              {gradeLetter}
            </div>
            <div className="text-sm text-[var(--text-secondary)]">
              ({target.targetGrade}%+)
            </div>
          </div>
          {target.alreadyAchieved && (
            <CheckCircle className="w-6 h-6 text-green-600" />
          )}
          {!target.achievable && !target.alreadyAchieved && (
            <AlertCircle className="w-6 h-6 text-red-600" />
          )}
        </div>

        <div className="space-y-2">
          {target.alreadyAchieved ? (
            <div className="text-green-700 font-medium">
              ✓ Already Achieved
            </div>
          ) : target.achievable ? (
            <>
              <div className="text-2xl font-bold text-[var(--text-primary)]">
                {Math.round(target.requiredPercentage || 0)}%
              </div>
              <div className="text-sm text-[var(--text-secondary)]">
                Average needed on remaining work
              </div>
              <div className="mt-3 pt-3 border-t border-[var(--border)]">
                <div className="text-xs text-[var(--text-secondary)]">
                  {target.upcomingAssignmentCount} assignment{target.upcomingAssignmentCount !== 1 ? 's' : ''} remaining
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="text-red-700 font-medium mb-2">
                Not Achievable
              </div>
              {maxAchievableGrade !== null && (
                <div className="text-sm text-[var(--text-secondary)]">
                  Max possible: {Math.round(maxAchievableGrade)}%
                </div>
              )}
            </>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--muted)]">
      <Header />
      
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <TrendingUp className="w-8 h-8 text-[var(--glide-blue)] mr-3" />
            <h1 className="text-3xl font-bold text-[var(--primary-color)]">
              Improve My Grade
            </h1>
          </div>
          <p className="text-[var(--secondary-color)]">
            Calculate what scores you need on upcoming assignments to achieve your target grade
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Course Selection */}
        {!selectedCourse && (
          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6">
            <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-4">
              Select a Course
            </h2>
            
            {loading ? (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)]"></div>
                <p className="mt-2 text-[var(--secondary-color)]">Loading courses...</p>
              </div>
            ) : courses.length === 0 ? (
              <div className="text-center py-8 text-[var(--secondary-color)]">
                No courses found
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {courses.map((course) => (
                  <button
                    key={course.id}
                    onClick={() => handleCourseSelect(course)}
                    className="p-4 text-left border border-[var(--border)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-blue-50 transition-all"
                  >
                    <div className="font-semibold text-[var(--primary-color)]">
                      {course.name}
                    </div>
                    <div className="text-sm text-[var(--secondary-color)] mt-1">
                      {course.code}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Grade Targets Display */}
        {selectedCourse && gradeTargets && (
          <div className="space-y-6">
            {/* Course Header */}
            <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-[var(--primary-color)]">
                    {selectedCourse.name}
                  </h2>
                  <p className="text-[var(--secondary-color)] mt-1">
                    {selectedCourse.code}
                  </p>
                </div>
                <button
                  onClick={resetSelection}
                  className="flex items-center text-[var(--glide-blue)] hover:text-blue-600 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Change Course
                </button>
              </div>

              {/* Current Grade */}
              <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-[var(--text-secondary)]">Current Grade</div>
                  <div className="text-3xl font-bold text-[var(--glide-blue)]">
                    {Math.round(gradeTargets.currentGrade)}%
                  </div>
                </div>
              </div>
            </div>

            {/* No Upcoming Work Message */}
            {!gradeTargets.hasUpcomingWork && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
                <div className="flex items-start">
                  <Info className="w-5 h-5 text-yellow-600 mr-3 mt-0.5" />
                  <div>
                    <div className="font-semibold text-yellow-900 dark:text-[var(--text-primary)] mb-1">
                      No Upcoming Assignments
                    </div>
                    <div className="text-yellow-700 dark:text-[var(--text-secondary)]">
                      {gradeTargets.message || 'Your current grade is final.'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Grade Target Cards */}
            {gradeTargets.hasUpcomingWork && (
              <>
                <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6">
                  <div className="flex items-center mb-4">
                    <Target className="w-5 h-5 text-[var(--glide-blue)] mr-2" />
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                      Target Grades
                    </h3>
                  </div>
                  <p className="text-sm text-[var(--secondary-color)] mb-6">
                    Here&apos;s what you need to score on your {gradeTargets.upcomingAssignmentCount} remaining assignment{gradeTargets.upcomingAssignmentCount !== 1 ? 's' : ''}:
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {renderGradeTargetCard('A', gradeTargets.targets.A)}
                    {renderGradeTargetCard('B', gradeTargets.targets.B)}
                    {renderGradeTargetCard('C', gradeTargets.targets.C)}
                  </div>
                </div>

                {/* Assignment Breakdown */}
                {upcomingAssignments.length > 0 && (() => {
                  const target = gradeTargets.targets[selectedTargetGrade];
                  const assignmentScores = calculateAssignmentScores(selectedTargetGrade);

                  return (
                    <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                          Upcoming Assignments - Grade {selectedTargetGrade} Target
                        </h3>
                        <div className={`px-3 py-1 rounded-full text-sm font-medium ${getGradeBgColor(selectedTargetGrade)}`}>
                          <span className={getGradeColor(selectedTargetGrade)}>
                            {target.alreadyAchieved ? 'Already Achieved' : target.achievable ? `${Math.round(target.requiredPercentage || 0)}% Average Needed` : 'Not Achievable'}
                          </span>
                        </div>
                      </div>

                      {target.achievable && !target.alreadyAchieved ? (
                        <>
                          <p className="text-sm text-[var(--secondary-color)] mb-4">
                            Here&apos;s what you need to score on each assignment to achieve a {selectedTargetGrade}:
                          </p>
                          <div className="space-y-3">
                            {assignmentScores.map((assignment) => (
                              <div
                                key={assignment.id}
                                className="flex items-center justify-between p-4 bg-[var(--muted)] rounded-lg border border-[var(--border)]"
                              >
                                <div className="flex-1">
                                  <div className="font-medium text-[var(--primary-color)]">
                                    {assignment.name}
                                  </div>
                                  {assignment.dueDate && (
                                    <div className="text-sm text-[var(--secondary-color)] mt-1">
                                      Due: {new Date(assignment.dueDate).toLocaleDateString('en-US', {
                                        month: 'short',
                                        day: 'numeric',
                                        year: 'numeric'
                                      })}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right ml-4">
                                  <div className="text-lg font-bold text-[var(--glide-blue)]">
                                    {assignment.requiredScore}/{assignment.pointsPossible}
                                  </div>
                                  <div className="text-sm text-[var(--secondary-color)]">
                                    ({assignment.requiredPercentage}%)
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : target.alreadyAchieved ? (
                        <div className="text-center py-8 text-green-700">
                          <CheckCircle className="w-12 h-12 mx-auto mb-3" />
                          <p className="font-medium">You&apos;ve already achieved a {selectedTargetGrade}!</p>
                          <p className="text-sm text-[var(--secondary-color)] mt-2">
                            Keep up the great work on your remaining assignments.
                          </p>
                        </div>
                      ) : (
                        <div className="py-8">
                          <div className="text-center mb-6">
                            <AlertCircle className="w-12 h-12 mx-auto mb-3 text-red-600" />
                            <p className="font-medium text-red-700 mb-2">A {selectedTargetGrade} is not achievable</p>
                            <p className="text-sm text-[var(--secondary-color)]">
                              Even with perfect scores on all remaining work, you cannot reach this grade.
                            </p>
                          </div>

                          {maxAchievableGrade !== null && (
                            <>
                              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
                                <div className="text-center">
                                  <div className="text-sm text-[var(--text-secondary)] mb-2">Maximum Achievable Grade</div>
                                  <div className="text-4xl font-bold text-[var(--glide-blue)] mb-2">
                                    {Math.round(maxAchievableGrade)}%
                                  </div>
                                  <div className="text-sm text-[var(--text-secondary)]">
                                    With perfect scores on all remaining assignments
                                  </div>
                                </div>
                              </div>

                              {/* Show what perfect scores look like */}
                              <div className="border-t border-[var(--border)] pt-6">
                                <p className="text-sm text-[var(--secondary-color)] mb-4 text-center">
                                  To reach {Math.round(maxAchievableGrade)}%, you would need:
                                </p>
                                <div className="space-y-3">
                                  {upcomingAssignments.map((assignment) => (
                                    <div
                                      key={assignment.id}
                                      className="flex items-center justify-between p-4 bg-[var(--muted)] rounded-lg border border-[var(--border)]"
                                    >
                                      <div className="flex-1">
                                        <div className="font-medium text-[var(--primary-color)]">
                                          {assignment.name}
                                        </div>
                                        {assignment.dueDate && (
                                          <div className="text-sm text-[var(--secondary-color)] mt-1">
                                            Due: {new Date(assignment.dueDate).toLocaleDateString('en-US', {
                                              month: 'short',
                                              day: 'numeric',
                                              year: 'numeric'
                                            })}
                                          </div>
                                        )}
                                      </div>
                                      <div className="text-right ml-4">
                                        <div className="text-lg font-bold text-[var(--glide-blue)]">
                                          {assignment.pointsPossible}/{assignment.pointsPossible}
                                        </div>
                                        <div className="text-sm text-[var(--secondary-color)]">
                                          (100%)
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Tips Section */}
                <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6">
                  <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                    Tips for Success
                  </h3>
                  <ul className="space-y-2 text-[var(--secondary-color)]">
                    <li className="flex items-start">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
                      <span>Focus on completing all remaining assignments on time</span>
                    </li>
                    <li className="flex items-start">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
                      <span>Review assignment rubrics carefully before submitting</span>
                    </li>
                    <li className="flex items-start">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
                      <span>Attend office hours if you need help understanding material</span>
                    </li>
                    <li className="flex items-start">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
                      <span>Start assignments early to allow time for revisions</span>
                    </li>
                  </ul>
                </div>
              </>
            )}
          </div>
        )}

        {/* Loading State */}
        {selectedCourse && loading && !gradeTargets && (
          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-12">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--glide-blue)]"></div>
              <p className="mt-4 text-[var(--secondary-color)]">Calculating grade targets...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
