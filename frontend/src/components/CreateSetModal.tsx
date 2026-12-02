import React, { useState } from 'react';
import { X, Loader2, BookOpen, Globe } from 'lucide-react';

interface Course {
    id: string;
    name: string;
    code: string;
}

interface CreateSetModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreate: (name: string, courseId: string, courseName: string) => Promise<void>;
    availableCourses: Course[];
}

export const CreateSetModal: React.FC<CreateSetModalProps> = ({
    isOpen,
    onClose,
    onCreate,
    availableCourses
}) => {
    const [name, setName] = useState('');
    const [selectedCourseId, setSelectedCourseId] = useState('');
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !selectedCourseId) return;

        const selectedCourse = availableCourses.find(c => c.id === selectedCourseId);
        if (!selectedCourse) return;

        try {
            setLoading(true);
            await onCreate(name, selectedCourseId, selectedCourse.name);
            setName('');
            setSelectedCourseId('');
            onClose();
        } catch (error) {
            console.error('Error creating set:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-[var(--card)] rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">Create New Set</h2>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-[var(--muted)] rounded-full transition-colors"
                    >
                        <X className="w-5 h-5 text-[var(--text-secondary)]" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                            Set Title
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g., Chapter 1: Introduction"
                            className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent outline-none transition-all"
                            autoFocus
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                            Course
                        </label>
                        <div className="relative">
                            <BookOpen className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-5 h-5" />
                            <select
                                value={selectedCourseId}
                                onChange={(e) => setSelectedCourseId(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)] outline-none transition-all"
                            >
                                <option value="">Select a course...</option>
                                {availableCourses.map((course) => (
                                    <option key={course.id} value={course.id}>
                                        {course.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Public notice */}
                    <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl text-sm text-[var(--glide-blue)]">
                        <Globe className="w-4 h-4 flex-shrink-0" />
                        <span>Your set will be shared with the community in the library</span>
                    </div>

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-5 py-2.5 text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-xl transition-colors font-medium"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!name.trim() || !selectedCourseId || loading}
                            className="flex items-center px-6 py-2.5 bg-[var(--glide-blue)] text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm font-semibold"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                    Creating...
                                </>
                            ) : (
                                'Create Set'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
