'use client';

import { X } from 'lucide-react';
import { useState, useEffect } from 'react';

const BookDemoModal = ({ isOpen, onClose }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    organization: '',
    role: '',
    contactMethod: 'email',
    reason: '',
    additionalInfo: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (!formData.name || !formData.email || !formData.reason) {
      setSubmitStatus({ type: 'error', message: 'Please fill in all required fields' });
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      const API_URL = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
      const response = await fetch(`${API_URL}/api/demo-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to submit demo request');
      }

      setSubmitStatus({ type: 'success', message: 'Demo request submitted successfully! We\'ll be in touch soon.' });

      // Reset form
      setFormData({
        name: '',
        email: '',
        organization: '',
        role: '',
        contactMethod: 'email',
        reason: '',
        additionalInfo: ''
      });

      // Close modal after 2 seconds
      setTimeout(() => {
        onClose();
        setSubmitStatus(null);
      }, 2000);
    } catch (error) {
      console.error('Error submitting demo request:', error);
      setSubmitStatus({ type: 'error', message: 'Failed to submit request. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-hidden"
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative bg-[var(--nav-bg)] rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden border border-[var(--nav-border)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-blue-600 to-purple-600 p-8 flex-shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[var(--card)]/20 backdrop-blur-sm hover:bg-[var(--card)]/30 transition-all flex items-center justify-center group"
            aria-label="Close modal"
          >
            <X className="w-5 h-5 text-white group-hover:rotate-90 transition-transform duration-300" />
          </button>

          <div className="text-center text-white">
            <h2 className="text-3xl font-bold mb-2">Schedule a Demo</h2>
            <p className="text-white/90">Let's show you how Glide can transform your academic experience</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-8 overflow-y-auto flex-1 min-h-0">
          <div className="space-y-6">
            {/* Name */}
            <div>
              <label htmlFor="name" className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--blue-accent)] text-[var(--text-primary)]"
                placeholder="John Doe"
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--blue-accent)] text-[var(--text-primary)]"
                placeholder="john@university.edu"
              />
            </div>

            {/* Organization */}
            <div>
              <label htmlFor="organization" className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                University/Organization
              </label>
              <input
                type="text"
                id="organization"
                name="organization"
                value={formData.organization}
                onChange={handleChange}
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--blue-accent)] text-[var(--text-primary)]"
                placeholder="Stanford University"
              />
            </div>

            {/* Role */}
            <div>
              <label htmlFor="role" className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                Who are you?
              </label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--blue-accent)] text-[var(--text-primary)]"
              >
                <option value="">Select your role</option>
                <option value="student">Student</option>
                <option value="educator">Educator/Professor</option>
                <option value="administrator">University Administrator</option>
                <option value="investor">Investor</option>
                <option value="parent">Parent</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Contact Method */}
            <div>
              <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                Preferred Contact Method
              </label>
              <div className="flex gap-4">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="contactMethod"
                    value="email"
                    checked={formData.contactMethod === 'email'}
                    onChange={handleChange}
                    className="w-4 h-4 text-[var(--blue-accent)] focus:ring-[var(--blue-accent)]"
                  />
                  <span className="ml-2 text-[var(--text-secondary)]">Email</span>
                </label>
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="contactMethod"
                    value="phone"
                    checked={formData.contactMethod === 'phone'}
                    onChange={handleChange}
                    className="w-4 h-4 text-[var(--blue-accent)] focus:ring-[var(--blue-accent)]"
                  />
                  <span className="ml-2 text-[var(--text-secondary)]">Phone</span>
                </label>
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="contactMethod"
                    value="video"
                    checked={formData.contactMethod === 'video'}
                    onChange={handleChange}
                    className="w-4 h-4 text-[var(--blue-accent)] focus:ring-[var(--blue-accent)]"
                  />
                  <span className="ml-2 text-[var(--text-secondary)]">Video Call</span>
                </label>
              </div>
            </div>

            {/* Reason */}
            <div>
              <label htmlFor="reason" className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                Why do you want a demo? <span className="text-red-500">*</span>
              </label>
              <textarea
                id="reason"
                name="reason"
                value={formData.reason}
                onChange={handleChange}
                required
                rows="3"
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--blue-accent)] text-[var(--text-primary)] resize-none"
                placeholder="Tell us what you're looking for..."
              />
            </div>

            {/* Additional Info */}
            <div>
              <label htmlFor="additionalInfo" className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                Additional Information
              </label>
              <textarea
                id="additionalInfo"
                name="additionalInfo"
                value={formData.additionalInfo}
                onChange={handleChange}
                rows="3"
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--blue-accent)] text-[var(--text-primary)] resize-none"
                placeholder="Any specific features you'd like to see or questions you have?"
              />
            </div>
          </div>

          {/* Status Message */}
          {submitStatus && (
            <div className={`mt-6 p-4 rounded-lg ${
              submitStatus.type === 'success'
                ? 'bg-green-500/10 border border-green-500/20 text-green-600'
                : 'bg-red-500/10 border border-red-500/20 text-red-600'
            }`}>
              {submitStatus.message}
            </div>
          )}

          {/* Submit Button */}
          <div className="mt-8 flex gap-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-[var(--nav-border)] text-[var(--text-secondary)] rounded-full font-semibold hover:bg-[var(--nav-hover)] transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-[var(--blue-accent)] to-purple-600 text-white rounded-full font-semibold hover:from-[var(--blue-accent-hover)] hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Submitting...' : 'Book Demo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BookDemoModal;
