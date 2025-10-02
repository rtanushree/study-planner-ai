const express = require('express');
const axios = require('axios');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Generate new study plan
router.post('/generate', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    // Check if profile and syllabus are complete
    if (!user.profile.title || !user.profile.subject || !user.profile.grade) {
      return res.status(400).json({ 
        message: 'Please complete your profile setup before generating a study plan' 
      });
    }

    if (!user.syllabus.extractedTopics || user.syllabus.extractedTopics.length === 0) {
      return res.status(400).json({ 
        message: 'Please upload and process your syllabus before generating a study plan' 
      });
    }

    if (!user.profile.studyStartDate || !user.profile.studyEndDate) {
      return res.status(400).json({ 
        message: 'Please set your study start and end dates in your profile' 
      });
    }

    // Prepare data for AI service
    const planData = {
      topics: user.syllabus.extractedTopics.map(topic => ({
        _id: topic._id,
        topic: topic.topic,
        subtopics: topic.subtopics,
        estimatedHours: topic.estimatedHours,
        difficulty: topic.difficulty,
        priority: topic.priority
      })),
      start_date: user.profile.studyStartDate.toISOString(),
      end_date: user.profile.studyEndDate.toISOString(),
      daily_hours: user.profile.dailyStudyHours,
      preferred_times: user.profile.preferredStudyTime,
      user_progress: {}
    };

    // Include existing progress if available
    if (user.studyPlan.dailyPlans && user.studyPlan.dailyPlans.length > 0) {
      user.studyPlan.dailyPlans.forEach(plan => {
        plan.topics.forEach(topic => {
          planData.user_progress[topic.topicId] = {
            status: topic.status,
            actualHoursSpent: topic.actualHoursSpent
          };
        });
      });
    }

    // Call AI service to generate study plan
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:5001';
    const response = await axios.post(`${aiServiceUrl}/generate-study-plan`, planData, {
      timeout: 60000 // 60 second timeout
    });

    if (!response.data.success) {
      throw new Error(response.data.error || 'Failed to generate study plan');
    }

    // Update user's study plan
    user.studyPlan = {
      dailyPlans: response.data.studyPlan.dailyPlans,
      overallProgress: 0
    };

    await user.save();

    res.json({
      message: 'Study plan generated successfully',
      studyPlan: response.data.studyPlan
    });

  } catch (error) {
    console.error('Generate study plan error:', error);
    
    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({ 
        message: 'AI service is currently unavailable. Please try again later.' 
      });
    }

    res.status(500).json({ 
      message: 'Error generating study plan',
      error: error.message 
    });
  }
});

// Get current study plan
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan profile');
    
    if (!user.studyPlan.dailyPlans || user.studyPlan.dailyPlans.length === 0) {
      return res.status(404).json({ message: 'No study plan found' });
    }

    // Calculate current progress
    const totalTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => acc + plan.topics.length, 0);
    const completedTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => {
      return acc + plan.topics.filter(t => t.status === 'completed').length;
    }, 0);

    const overallProgress = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;
    
    // Update progress in database
    user.studyPlan.overallProgress = Math.round(overallProgress);
    await user.save();

    res.json({
      studyPlan: {
        dailyPlans: user.studyPlan.dailyPlans,
        overallProgress: user.studyPlan.overallProgress,
        summary: {
          totalDays: user.studyPlan.dailyPlans.length,
          totalTopics: totalTopics,
          completedTopics: completedTopics,
          remainingTopics: totalTopics - completedTopics
        }
      }
    });
  } catch (error) {
    console.error('Get study plan error:', error);
    res.status(500).json({ message: 'Error retrieving study plan' });
  }
});

// Get today's study plan
router.get('/today', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan');
    
    if (!user.studyPlan.dailyPlans || user.studyPlan.dailyPlans.length === 0) {
      return res.status(404).json({ message: 'No study plan found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find today's plan
    const todaysPlan = user.studyPlan.dailyPlans.find(plan => {
      const planDate = new Date(plan.date);
      planDate.setHours(0, 0, 0, 0);
      return planDate.getTime() === today.getTime();
    });

    if (!todaysPlan) {
      return res.status(404).json({ message: 'No study plan for today' });
    }

    res.json({
      todaysPlan: todaysPlan
    });
  } catch (error) {
    console.error('Get today\'s plan error:', error);
    res.status(500).json({ message: 'Error retrieving today\'s study plan' });
  }
});

// Update topic status in study plan
router.put('/topic/:planId/:topicId', auth, async (req, res) => {
  try {
    const { planId, topicId } = req.params;
    const { status, actualHoursSpent } = req.body;

    if (!['pending', 'in-progress', 'completed', 'skipped'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const user = await User.findById(req.userId);
    const plan = user.studyPlan.dailyPlans.id(planId);

    if (!plan) {
      return res.status(404).json({ message: 'Study plan not found' });
    }

    const topic = plan.topics.find(t => t.topicId.toString() === topicId);

    if (!topic) {
      return res.status(404).json({ message: 'Topic not found in study plan' });
    }

    // Update topic status
    topic.status = status;
    if (actualHoursSpent !== undefined) {
      topic.actualHoursSpent = Math.max(0, actualHoursSpent);
    }

    // Update plan's total actual hours
    plan.totalActualHours = plan.topics.reduce((total, t) => total + (t.actualHoursSpent || 0), 0);

    // Recalculate overall progress
    const totalTopics = user.studyPlan.dailyPlans.reduce((acc, p) => acc + p.topics.length, 0);
    const completedTopics = user.studyPlan.dailyPlans.reduce((acc, p) => {
      return acc + p.topics.filter(t => t.status === 'completed').length;
    }, 0);

    user.studyPlan.overallProgress = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    await user.save();

    res.json({
      message: 'Topic updated successfully',
      topic: topic,
      overallProgress: user.studyPlan.overallProgress
    });
  } catch (error) {
    console.error('Update topic status error:', error);
    res.status(500).json({ message: 'Error updating topic status' });
  }
});

// Update entire study plan
router.put('/update', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    if (!user.studyPlan.dailyPlans || user.studyPlan.dailyPlans.length === 0) {
      return res.status(404).json({ message: 'No existing study plan found' });
    }

    // Calculate remaining days from today
    const today = new Date();
    const endDate = new Date(user.profile.studyEndDate);
    const remainingDays = Math.max(0, Math.ceil((endDate - today) / (1000 * 60 * 60 * 24)));

    if (remainingDays <= 0) {
      return res.status(400).json({ message: 'Study period has ended' });
    }

    // Get completed topics
    const completedTopics = [];
    user.studyPlan.dailyPlans.forEach(plan => {
      plan.topics.forEach(topic => {
        if (topic.status === 'completed') {
          completedTopics.push(topic.topicId.toString());
        }
      });
    });

    // Prepare data for AI service
    const updateData = {
      current_plan: {
        dailyPlans: user.studyPlan.dailyPlans
      },
      completed_topics: completedTopics,
      remaining_days: remainingDays,
      daily_hours: user.profile.dailyStudyHours
    };

    // Call AI service to update study plan
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:5001';
    const response = await axios.post(`${aiServiceUrl}/update-study-plan`, updateData, {
      timeout: 60000
    });

    if (!response.data.success) {
      throw new Error(response.data.error || 'Failed to update study plan');
    }

    // Update user's study plan with new data
    const updatedPlans = response.data.updatedPlan.dailyPlans;
    
    // Keep completed days and update future days
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const finalPlans = [];
    
    // Add past and today's plans
    user.studyPlan.dailyPlans.forEach(plan => {
      const planDate = new Date(plan.date);
      planDate.setHours(0, 0, 0, 0);
      
      if (planDate <= today) {
        finalPlans.push(plan);
      }
    });
    
    // Add updated future plans
    finalPlans.push(...updatedPlans);

    user.studyPlan.dailyPlans = finalPlans;
    await user.save();

    res.json({
      message: 'Study plan updated successfully',
      updatedPlan: response.data.updatedPlan
    });

  } catch (error) {
    console.error('Update study plan error:', error);
    
    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({ 
        message: 'AI service is currently unavailable. Please try again later.' 
      });
    }

    res.status(500).json({ 
      message: 'Error updating study plan',
      error: error.message 
    });
  }
});

// Get study plan statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan profile');
    
    if (!user.studyPlan.dailyPlans || user.studyPlan.dailyPlans.length === 0) {
      return res.status(404).json({ message: 'No study plan found' });
    }

    const plans = user.studyPlan.dailyPlans;
    const today = new Date();
    
    // Calculate statistics
    const totalDays = plans.length;
    const totalTopics = plans.reduce((acc, plan) => acc + plan.topics.length, 0);
    const totalPlannedHours = plans.reduce((acc, plan) => acc + plan.totalPlannedHours, 0);
    const totalActualHours = plans.reduce((acc, plan) => acc + (plan.totalActualHours || 0), 0);
    
    // Status counts
    const statusCounts = {
      pending: 0,
      'in-progress': 0,
      completed: 0,
      skipped: 0
    };
    
    plans.forEach(plan => {
      plan.topics.forEach(topic => {
        statusCounts[topic.status] = (statusCounts[topic.status] || 0) + 1;
      });
    });

    // Days completed (days where all topics are completed or skipped)
    const completedDays = plans.filter(plan => 
      plan.topics.every(topic => ['completed', 'skipped'].includes(topic.status))
    ).length;

    // Current streak (consecutive days with all topics completed)
    let currentStreak = 0;
    const sortedPlans = plans.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    for (const plan of sortedPlans) {
      const planDate = new Date(plan.date);
      if (planDate > today) continue; // Skip future dates
      
      const allCompleted = plan.topics.every(topic => ['completed', 'skipped'].includes(topic.status));
      if (allCompleted) {
        currentStreak++;
      } else {
        break;
      }
    }

    res.json({
      statistics: {
        totalDays,
        totalTopics,
        totalPlannedHours: Math.round(totalPlannedHours * 10) / 10,
        totalActualHours: Math.round(totalActualHours * 10) / 10,
        overallProgress: user.studyPlan.overallProgress,
        statusCounts,
        completedDays,
        currentStreak,
        efficiency: totalPlannedHours > 0 ? Math.round((totalActualHours / totalPlannedHours) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get study plan stats error:', error);
    res.status(500).json({ message: 'Error retrieving study plan statistics' });
  }
});

module.exports = router;