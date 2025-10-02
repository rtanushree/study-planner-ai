const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get user profile
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    res.json({
      profile: user.profile,
      settings: user.settings
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error while fetching profile' });
  }
});

// Update user profile
router.post('/setup', auth, [
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title is required and must be less than 100 characters'),
  body('subject')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Subject is required and must be less than 50 characters'),
  body('grade')
    .trim()
    .isLength({ min: 1, max: 20 })
    .withMessage('Grade is required and must be less than 20 characters'),
  body('studyStartDate')
    .isISO8601()
    .withMessage('Valid study start date is required'),
  body('studyEndDate')
    .isISO8601()
    .withMessage('Valid study end date is required')
    .custom((endDate, { req }) => {
      if (new Date(endDate) <= new Date(req.body.studyStartDate)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),
  body('dailyStudyHours')
    .isFloat({ min: 0.5, max: 24 })
    .withMessage('Daily study hours must be between 0.5 and 24'),
  body('preferredStudyTime.morning')
    .optional()
    .isBoolean()
    .withMessage('Morning preference must be a boolean'),
  body('preferredStudyTime.afternoon')
    .optional()
    .isBoolean()
    .withMessage('Afternoon preference must be a boolean'),
  body('preferredStudyTime.evening')
    .optional()
    .isBoolean()
    .withMessage('Evening preference must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const {
      title,
      subject,
      grade,
      studyStartDate,
      studyEndDate,
      dailyStudyHours,
      preferredStudyTime
    } = req.body;

    // Validate that at least one study time is selected
    const hasStudyTime = preferredStudyTime && (
      preferredStudyTime.morning || 
      preferredStudyTime.afternoon || 
      preferredStudyTime.evening
    );

    if (!hasStudyTime) {
      return res.status(400).json({ 
        message: 'At least one preferred study time must be selected' 
      });
    }

    const user = await User.findById(req.userId);
    
    // Update profile
    user.profile = {
      title,
      subject,
      grade,
      studyStartDate: new Date(studyStartDate),
      studyEndDate: new Date(studyEndDate),
      dailyStudyHours,
      preferredStudyTime: preferredStudyTime || {
        morning: true,
        afternoon: true,
        evening: true
      }
    };

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      profile: user.profile
    });
  } catch (error) {
    console.error('Profile setup error:', error);
    res.status(500).json({ message: 'Server error while updating profile' });
  }
});

// Update user settings
router.post('/settings', auth, [
  body('notifications.email')
    .optional()
    .isBoolean()
    .withMessage('Email notification preference must be a boolean'),
  body('notifications.dailyReminders')
    .optional()
    .isBoolean()
    .withMessage('Daily reminders preference must be a boolean'),
  body('notifications.quizReminders')
    .optional()
    .isBoolean()
    .withMessage('Quiz reminders preference must be a boolean'),
  body('adaptiveDifficulty')
    .optional()
    .isBoolean()
    .withMessage('Adaptive difficulty preference must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { notifications, adaptiveDifficulty } = req.body;
    const user = await User.findById(req.userId);

    // Update settings
    if (notifications) {
      user.settings.notifications = {
        ...user.settings.notifications,
        ...notifications
      };
    }

    if (typeof adaptiveDifficulty === 'boolean') {
      user.settings.adaptiveDifficulty = adaptiveDifficulty;
    }

    await user.save();

    res.json({
      message: 'Settings updated successfully',
      settings: user.settings
    });
  } catch (error) {
    console.error('Settings update error:', error);
    res.status(500).json({ message: 'Server error while updating settings' });
  }
});

// Get profile completion status
router.get('/completion-status', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('profile syllabus');
    
    const profileComplete = !!(
      user.profile.title && 
      user.profile.subject && 
      user.profile.grade &&
      user.profile.studyStartDate &&
      user.profile.studyEndDate
    );

    const syllabusUploaded = !!(
      user.syllabus.extractedTopics && 
      user.syllabus.extractedTopics.length > 0
    );

    res.json({
      profileComplete,
      syllabusUploaded,
      readyForStudyPlan: profileComplete && syllabusUploaded
    });
  } catch (error) {
    console.error('Profile completion status error:', error);
    res.status(500).json({ message: 'Server error while checking profile status' });
  }
});

module.exports = router;