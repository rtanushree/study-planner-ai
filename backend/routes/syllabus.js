const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/syllabus';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `syllabus-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.pdf', '.txt', '.doc', '.docx', '.md'];
    const fileExt = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(fileExt)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, TXT, DOC, DOCX, and MD files are allowed.'));
    }
  }
});

// Upload and process syllabus
router.post('/upload', auth, upload.single('syllabus'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const user = await User.findById(req.userId);
    if (!user.profile.subject || !user.profile.grade) {
      return res.status(400).json({ 
        message: 'Please complete your profile setup before uploading syllabus' 
      });
    }

    // Prepare form data for AI service
    const formData = new FormData();
    formData.append('file', fs.createReadStream(req.file.path));
    formData.append('subject', user.profile.subject);
    formData.append('grade', user.profile.grade);

    // Call AI service to process syllabus
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:5001';
    const response = await axios.post(`${aiServiceUrl}/process-syllabus`, formData, {
      headers: formData.getHeaders(),
      timeout: 60000 // 60 second timeout
    });

    if (!response.data.success) {
      throw new Error(response.data.error || 'Failed to process syllabus');
    }

    // Update user's syllabus data
    user.syllabus = {
      originalFileName: req.file.originalname,
      extractedTopics: response.data.topics,
      totalEstimatedHours: response.data.totalEstimatedHours
    };

    await user.save();

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      message: 'Syllabus processed successfully',
      syllabus: {
        topics: response.data.topics,
        totalEstimatedHours: response.data.totalEstimatedHours,
        summary: response.data.summary
      }
    });

  } catch (error) {
    console.error('Syllabus upload error:', error);
    
    // Clean up uploaded file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({ 
        message: 'AI service is currently unavailable. Please try again later.' 
      });
    }

    res.status(500).json({ 
      message: 'Error processing syllabus',
      error: error.message 
    });
  }
});

// Get current syllabus
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('syllabus');
    
    if (!user.syllabus.extractedTopics || user.syllabus.extractedTopics.length === 0) {
      return res.status(404).json({ message: 'No syllabus found' });
    }

    res.json({
      syllabus: user.syllabus
    });
  } catch (error) {
    console.error('Get syllabus error:', error);
    res.status(500).json({ message: 'Error retrieving syllabus' });
  }
});

// Update topic details
router.put('/topic/:topicId', auth, async (req, res) => {
  try {
    const { topicId } = req.params;
    const { estimatedHours, difficulty, priority } = req.body;

    const user = await User.findById(req.userId);
    const topic = user.syllabus.extractedTopics.id(topicId);

    if (!topic) {
      return res.status(404).json({ message: 'Topic not found' });
    }

    // Update topic properties
    if (estimatedHours !== undefined) {
      topic.estimatedHours = Math.max(0.5, Math.min(estimatedHours, 50));
    }
    if (difficulty !== undefined && ['easy', 'medium', 'hard'].includes(difficulty)) {
      topic.difficulty = difficulty;
    }
    if (priority !== undefined) {
      topic.priority = Math.max(1, Math.min(priority, 5));
    }

    // Recalculate total estimated hours
    user.syllabus.totalEstimatedHours = user.syllabus.extractedTopics.reduce(
      (total, topic) => total + topic.estimatedHours, 0
    );

    await user.save();

    res.json({
      message: 'Topic updated successfully',
      topic: topic
    });
  } catch (error) {
    console.error('Update topic error:', error);
    res.status(500).json({ message: 'Error updating topic' });
  }
});

// Delete topic
router.delete('/topic/:topicId', auth, async (req, res) => {
  try {
    const { topicId } = req.params;
    const user = await User.findById(req.userId);

    const topicIndex = user.syllabus.extractedTopics.findIndex(
      topic => topic._id.toString() === topicId
    );

    if (topicIndex === -1) {
      return res.status(404).json({ message: 'Topic not found' });
    }

    // Remove topic
    user.syllabus.extractedTopics.splice(topicIndex, 1);

    // Recalculate total estimated hours
    user.syllabus.totalEstimatedHours = user.syllabus.extractedTopics.reduce(
      (total, topic) => total + topic.estimatedHours, 0
    );

    await user.save();

    res.json({ message: 'Topic deleted successfully' });
  } catch (error) {
    console.error('Delete topic error:', error);
    res.status(500).json({ message: 'Error deleting topic' });
  }
});

// Add custom topic
router.post('/topic', auth, async (req, res) => {
  try {
    const { topic, subtopics, estimatedHours, difficulty, priority } = req.body;

    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      return res.status(400).json({ message: 'Topic name is required' });
    }

    const user = await User.findById(req.userId);

    // Create new topic
    const newTopic = {
      topic: topic.trim(),
      subtopics: Array.isArray(subtopics) ? subtopics.filter(s => s.trim()) : [],
      estimatedHours: Math.max(0.5, Math.min(estimatedHours || 2, 50)),
      difficulty: ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium',
      priority: Math.max(1, Math.min(priority || 3, 5))
    };

    user.syllabus.extractedTopics.push(newTopic);

    // Recalculate total estimated hours
    user.syllabus.totalEstimatedHours = user.syllabus.extractedTopics.reduce(
      (total, topic) => total + topic.estimatedHours, 0
    );

    await user.save();

    res.status(201).json({
      message: 'Topic added successfully',
      topic: newTopic
    });
  } catch (error) {
    console.error('Add topic error:', error);
    res.status(500).json({ message: 'Error adding topic' });
  }
});

// Get syllabus statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('syllabus studyPlan');
    
    if (!user.syllabus.extractedTopics || user.syllabus.extractedTopics.length === 0) {
      return res.status(404).json({ message: 'No syllabus found' });
    }

    const topics = user.syllabus.extractedTopics;
    const totalTopics = topics.length;
    const totalHours = user.syllabus.totalEstimatedHours;

    // Difficulty distribution
    const difficultyDistribution = {
      easy: topics.filter(t => t.difficulty === 'easy').length,
      medium: topics.filter(t => t.difficulty === 'medium').length,
      hard: topics.filter(t => t.difficulty === 'hard').length
    };

    // Priority distribution
    const priorityDistribution = {};
    for (let i = 1; i <= 5; i++) {
      priorityDistribution[i] = topics.filter(t => t.priority === i).length;
    }

    // Progress statistics if study plan exists
    let progressStats = null;
    if (user.studyPlan.dailyPlans && user.studyPlan.dailyPlans.length > 0) {
      const completedTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => {
        return acc + plan.topics.filter(t => t.status === 'completed').length;
      }, 0);

      progressStats = {
        completedTopics,
        remainingTopics: totalTopics - completedTopics,
        overallProgress: user.studyPlan.overallProgress
      };
    }

    res.json({
      statistics: {
        totalTopics,
        totalHours,
        averageHoursPerTopic: totalTopics > 0 ? Math.round((totalHours / totalTopics) * 10) / 10 : 0,
        difficultyDistribution,
        priorityDistribution,
        progressStats
      }
    });
  } catch (error) {
    console.error('Get syllabus stats error:', error);
    res.status(500).json({ message: 'Error retrieving syllabus statistics' });
  }
});

module.exports = router;