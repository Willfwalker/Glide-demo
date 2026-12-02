'use client';

import React, { useEffect, useState } from 'react';
import { getPendingInvitations, acceptCourseInvitation, declineCourseInvitation } from '../services/api';
import { Check, X, Mail } from 'lucide-react';

interface Teacher {
  id: number;
  display_name: string;
}

interface Invitation {
  id: number;
  name: string;
  course_code: string;
  teachers?: Teacher[];
  enrollment_id: number;
}

interface PendingInvitationsProps {
  onAccepted?: () => void;
}

export function PendingInvitations({ onAccepted }: PendingInvitationsProps) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<Record<number, 'accepting' | 'declining'>>({});

  useEffect(() => {
    const fetchInvitations = async () => {
      try {
        const result = await getPendingInvitations();
        setInvitations(result?.invitations || []);
      } catch (error) {
        console.error('Error fetching invitations:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchInvitations();
  }, []);

  const handleAccept = async (invitation: Invitation) => {
    setActionLoading(prev => ({ ...prev, [invitation.id]: 'accepting' }));
    try {
      await acceptCourseInvitation(invitation.id, invitation.enrollment_id);
      setInvitations(prev => prev.filter(inv => inv.id !== invitation.id));
      onAccepted?.();
    } catch (error) {
      console.error('Error accepting invitation:', error);
    } finally {
      setActionLoading(prev => {
        const next = { ...prev };
        delete next[invitation.id];
        return next;
      });
    }
  };

  const handleDecline = async (invitation: Invitation) => {
    setActionLoading(prev => ({ ...prev, [invitation.id]: 'declining' }));
    try {
      await declineCourseInvitation(invitation.id, invitation.enrollment_id);
      setInvitations(prev => prev.filter(inv => inv.id !== invitation.id));
    } catch (error) {
      console.error('Error declining invitation:', error);
    } finally {
      setActionLoading(prev => {
        const next = { ...prev };
        delete next[invitation.id];
        return next;
      });
    }
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="mb-6">
        <div className="h-5 w-40 bg-[var(--muted)] rounded animate-pulse mb-3" />
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[var(--muted)] rounded-lg animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-48 bg-[var(--muted)] rounded animate-pulse" />
              <div className="h-3 w-32 bg-[var(--muted)] rounded animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Don't render if no invitations
  if (invitations.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-3">
        <Mail className="w-4 h-4 text-[var(--glide-blue)]" />
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Course Invitations
        </h2>
        <span className="text-xs text-[var(--text-secondary)] bg-[var(--muted)] px-2 py-0.5 rounded-full">
          {invitations.length}
        </span>
      </div>

      <div className="space-y-2">
        {invitations.map(invitation => {
          const teacherName = invitation.teachers?.[0]?.display_name;
          const action = actionLoading[invitation.id];

          return (
            <div
              key={invitation.id}
              className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 flex items-center gap-3 transition-all duration-200"
            >
              <div className="w-10 h-10 rounded-lg bg-[var(--glide-blue)]/10 flex items-center justify-center flex-shrink-0">
                <Mail className="w-5 h-5 text-[var(--glide-blue)]" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                  {invitation.name}
                </p>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  {invitation.course_code}
                  {teacherName && ` · ${teacherName}`}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleDecline(invitation)}
                  disabled={!!action}
                  className="p-2 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-50"
                  title="Decline"
                >
                  {action === 'declining' ? (
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <X className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => handleAccept(invitation)}
                  disabled={!!action}
                  className="p-2 rounded-lg bg-[var(--glide-blue)] text-white hover:opacity-90 transition-colors disabled:opacity-50"
                  title="Accept"
                >
                  {action === 'accepting' ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
