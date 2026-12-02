const { db } = require('../config/firebase');

/**
 * Waitlist Controller
 * Handles school waitlist email submissions
 */

const waitlistController = {
  /**
   * Add email to school waitlist
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  addToWaitlist: async (req, res) => {
    try {
      const { email, schoolId, schoolName, timestamp } = req.body;

      // Validate required fields
      if (!email || !email.trim()) {
        return res.status(400).json({
          success: false,
          error: 'Email is required',
        });
      }

      if (!schoolId || !schoolName) {
        return res.status(400).json({
          success: false,
          error: 'School information is required',
        });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid email format',
        });
      }

      // Store in Firestore
      const waitlistRef = db.collection('waitlist').doc();
      await waitlistRef.set({
        email: email.trim().toLowerCase(),
        schoolId,
        schoolName,
        timestamp: timestamp || new Date().toISOString(),
        createdAt: new Date(),
        notified: false,
      });

      // Log for tracking
      console.log('=== New Waitlist Submission ===');
      console.log('Email:', email);
      console.log('School:', schoolName);
      console.log('School ID:', schoolId);
      console.log('Timestamp:', timestamp || new Date().toISOString());
      console.log('==============================');

      res.status(200).json({
        success: true,
        message: 'Successfully added to waitlist',
      });
    } catch (error) {
      console.error('Error adding to waitlist:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to add to waitlist',
      });
    }
  },

  /**
   * Get waitlist entries for a specific school (admin only)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getWaitlistBySchool: async (req, res) => {
    try {
      const { schoolId } = req.params;

      if (!schoolId) {
        return res.status(400).json({
          success: false,
          error: 'School ID is required',
        });
      }

      const waitlistSnapshot = await db
        .collection('waitlist')
        .where('schoolId', '==', schoolId)
        .orderBy('createdAt', 'desc')
        .get();

      const waitlistEntries = [];
      waitlistSnapshot.forEach((doc) => {
        waitlistEntries.push({
          id: doc.id,
          ...doc.data(),
        });
      });

      res.status(200).json({
        success: true,
        count: waitlistEntries.length,
        entries: waitlistEntries,
      });
    } catch (error) {
      console.error('Error fetching waitlist:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch waitlist',
      });
    }
  },

  /**
   * Get all waitlist entries (admin only)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAllWaitlist: async (req, res) => {
    try {
      const waitlistSnapshot = await db
        .collection('waitlist')
        .orderBy('createdAt', 'desc')
        .get();

      const waitlistEntries = [];
      const schoolCounts = {};

      waitlistSnapshot.forEach((doc) => {
        const data = doc.data();
        waitlistEntries.push({
          id: doc.id,
          ...data,
        });

        // Count by school
        if (!schoolCounts[data.schoolId]) {
          schoolCounts[data.schoolId] = {
            schoolName: data.schoolName,
            count: 0,
          };
        }
        schoolCounts[data.schoolId].count++;
      });

      res.status(200).json({
        success: true,
        totalCount: waitlistEntries.length,
        schoolCounts,
        entries: waitlistEntries,
      });
    } catch (error) {
      console.error('Error fetching all waitlist:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch waitlist',
      });
    }
  },
};

module.exports = waitlistController;
