const express = require('express');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get overall progress summary
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan syllabus quizHistory profile');

    if (!user.studyPlan.dailyPlans || user.studyPlan.dailyPlans.length === 0) {
      return res.status(404).json({ message: 'No study plan found' });
    }

    const now = new Date();
    const startDate = new Date(user.profile.studyStartDate);
    const endDate = new Date(user.profile.studyEndDate);

    // Calculate time-based progress
    const totalStudyDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
    const elapsedDays = Math.max(0, Math.ceil((now - startDate) / (1000 * 60 * 60 * 24)));
    const remainingDays = Math.max(0, Math.ceil((endDate - now) / (1000 * 60 * 60 * 24)));
    const timeProgress = totalStudyDays > 0 ? Math.min(100, (elapsedDays / totalStudyDays) * 100) : 0;

    // Calculate topic-based progress
    const totalTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => acc + plan.topics.length, 0);
    const completedTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => {
      return acc + plan.topics.filter(t => t.status === 'completed').length;
    }, 0);
    const inProgressTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => {
      return acc + plan.topics.filter(t => t.status === 'in-progress').length;
    }, 0);
    const topicProgress = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;

    // Calculate hours-based progress
    const totalPlannedHours = user.studyPlan.dailyPlans.reduce((acc, plan) => acc + plan.totalPlannedHours, 0);
    const totalActualHours = user.studyPlan.dailyPlans.reduce((acc, plan) => acc + (plan.totalActualHours || 0), 0);
    const hoursProgress = totalPlannedHours > 0 ? (totalActualHours / totalPlannedHours) * 100 : 0;

    // Calculate streak
    let currentStreak = 0;
    const sortedPlans = user.studyPlan.dailyPlans
      .filter(plan => new Date(plan.date) <= now)
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    for (const plan of sortedPlans) {
      const hasActivity = plan.topics.some(topic => 
        ['completed', 'in-progress'].includes(topic.status) || 
        (topic.actualHoursSpent && topic.actualHoursSpent > 0)
      );
      
      if (hasActivity) {
        currentStreak++;
      } else {
        break;
      }
    }

    // Quiz performance summary
    const quizStats = {
      totalQuizzes: user.quizHistory.length,
      averageScore: 0,
      recentAverageScore: 0
    };

    if (user.quizHistory.length > 0) {
      quizStats.averageScore = user.quizHistory.reduce((sum, quiz) => sum + quiz.score, 0) / user.quizHistory.length;
      
      const recentQuizzes = user.quizHistory
        .filter(quiz => new Date() - new Date(quiz.completedAt) <= 7 * 24 * 60 * 60 * 1000)
        .slice(-5);
      
      if (recentQuizzes.length > 0) {
        quizStats.recentAverageScore = recentQuizzes.reduce((sum, quiz) => sum + quiz.score, 0) / recentQuizzes.length;
      }
    }

    res.json({
      progress: {
        overall: {
          percentage: Math.round(user.studyPlan.overallProgress),
          status: getProgressStatus(user.studyPlan.overallProgress, timeProgress)
        },
        time: {
          totalDays: totalStudyDays,
          elapsedDays: elapsedDays,
          remainingDays: remainingDays,
          percentage: Math.round(timeProgress)
        },
        topics: {
          total: totalTopics,
          completed: completedTopics,
          inProgress: inProgressTopics,
          pending: totalTopics - completedTopics - inProgressTopics,
          percentage: Math.round(topicProgress)
        },
        hours: {
          planned: Math.round(totalPlannedHours * 10) / 10,
          actual: Math.round(totalActualHours * 10) / 10,
          percentage: Math.round(hoursProgress),
          efficiency: totalPlannedHours > 0 ? Math.round((totalActualHours / totalPlannedHours) * 100) : 0
        },
        streak: {
          current: currentStreak,
          best: calculateBestStreak(user.studyPlan.dailyPlans)
        },
        quiz: {
          ...quizStats,
          averageScore: Math.round(quizStats.averageScore),
          recentAverageScore: Math.round(quizStats.recentAverageScore)
        }
      }
    });

  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ message: 'Error retrieving progress data' });
  }
});

// Get weekly progress chart data
router.get('/weekly', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan quizHistory');
    const weeksBack = parseInt(req.query.weeks) || 4;

    const weeklyData = [];
    const now = new Date();
    
    for (let i = weeksBack - 1; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - (i * 7) - now.getDay());
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);

      // Calculate metrics for this week
      const weekPlans = user.studyPlan.dailyPlans.filter(plan => {
        const planDate = new Date(plan.date);
        return planDate >= weekStart && planDate <= weekEnd;
      });

      const weekQuizzes = user.quizHistory.filter(quiz => {
        const quizDate = new Date(quiz.completedAt);
        return quizDate >= weekStart && quizDate <= weekEnd;
      });

      const completedTopics = weekPlans.reduce((acc, plan) => 
        acc + plan.topics.filter(t => t.status === 'completed').length, 0
      );

      const totalHours = weekPlans.reduce((acc, plan) => 
        acc + (plan.totalActualHours || 0), 0
      );

      const averageQuizScore = weekQuizzes.length > 0 
        ? weekQuizzes.reduce((sum, quiz) => sum + quiz.score, 0) / weekQuizzes.length 
        : 0;

      weeklyData.push({
        week: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`,
        completedTopics,
        studyHours: Math.round(totalHours * 10) / 10,
        quizzes: weekQuizzes.length,
        averageScore: Math.round(averageQuizScore)
      });
    }

    res.json({ weeklyProgress: weeklyData });

  } catch (error) {
    console.error('Get weekly progress error:', error);
    res.status(500).json({ message: 'Error retrieving weekly progress data' });
  }
});

// Get daily progress for calendar view
router.get('/daily', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan quizHistory');
    const { year, month } = req.query;
    
    // Default to current month if not specified
    const targetYear = parseInt(year) || new Date().getFullYear();
    const targetMonth = parseInt(month) || new Date().getMonth() + 1;

    const monthStart = new Date(targetYear, targetMonth - 1, 1);
    const monthEnd = new Date(targetYear, targetMonth, 0);

    // Get plans for the month
    const monthPlans = user.studyPlan.dailyPlans.filter(plan => {
      const planDate = new Date(plan.date);
      return planDate >= monthStart && planDate <= monthEnd;
    });

    // Get quizzes for the month
    const monthQuizzes = user.quizHistory.filter(quiz => {
      const quizDate = new Date(quiz.completedAt);
      return quizDate >= monthStart && quizDate <= monthEnd;
    });

    // Build daily data
    const dailyData = {};
    
    monthPlans.forEach(plan => {
      const dateKey = new Date(plan.date).toISOString().split('T')[0];
      const completedTopics = plan.topics.filter(t => t.status === 'completed').length;
      const totalTopics = plan.topics.length;
      const studyHours = plan.totalActualHours || 0;

      dailyData[dateKey] = {
        date: dateKey,
        completedTopics,
        totalTopics,
        studyHours: Math.round(studyHours * 10) / 10,
        quizzes: 0,
        averageQuizScore: 0,
        status: getDateStatus(completedTopics, totalTopics, studyHours)
      };
    });

    // Add quiz data
    monthQuizzes.forEach(quiz => {
      const dateKey = new Date(quiz.completedAt).toISOString().split('T')[0];
      if (dailyData[dateKey]) {
        dailyData[dateKey].quizzes++;
        dailyData[dateKey].averageQuizScore = 
          (dailyData[dateKey].averageQuizScore * (dailyData[dateKey].quizzes - 1) + quiz.score) / dailyData[dateKey].quizzes;
      } else {
        // Quiz on a day without study plan
        dailyData[dateKey] = {
          date: dateKey,
          completedTopics: 0,
          totalTopics: 0,
          studyHours: 0,
          quizzes: 1,
          averageQuizScore: quiz.score,
          status: 'quiz-only'
        };
      }
    });

    res.json({ 
      dailyProgress: Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date))
    });

  } catch (error) {
    console.error('Get daily progress error:', error);
    res.status(500).json({ message: 'Error retrieving daily progress data' });
  }
});

// Get progress by topic
router.get('/topics', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('studyPlan syllabus quizHistory');

    const topicProgress = [];

    user.syllabus.extractedTopics.forEach(topic => {
      // Find topic in study plans
      let totalAllocatedHours = 0;
      let totalActualHours = 0;
      let status = 'not-started';
      let lastStudied = null;

      user.studyPlan.dailyPlans.forEach(plan => {
        const planTopic = plan.topics.find(t => t.topicId.toString() === topic._id.toString());
        if (planTopic) {
          totalAllocatedHours += planTopic.allocatedHours;
          totalActualHours += planTopic.actualHoursSpent || 0;
          
          if (planTopic.status === 'completed') {
            status = 'completed';
          } else if (planTopic.status === 'in-progress' && status !== 'completed') {
            status = 'in-progress';
          } else if (planTopic.status === 'pending' && status === 'not-started') {
            status = 'pending';
          }

          if (planTopic.actualHoursSpent > 0) {
            const studyDate = new Date(plan.date);
            if (!lastStudied || studyDate > lastStudied) {
              lastStudied = studyDate;
            }
          }
        }
      });

      // Get quiz statistics for this topic
      const topicQuizzes = user.quizHistory.filter(quiz => 
        quiz.topicId.toString() === topic._id.toString()
      );

      const quizStats = {
        totalQuizzes: topicQuizzes.length,
        averageScore: 0,
        bestScore: 0,
        lastQuizDate: null
      };

      if (topicQuizzes.length > 0) {
        quizStats.averageScore = Math.round(
          topicQuizzes.reduce((sum, quiz) => sum + quiz.score, 0) / topicQuizzes.length
        );
        quizStats.bestScore = Math.max(...topicQuizzes.map(quiz => quiz.score));
        quizStats.lastQuizDate = new Date(Math.max(...topicQuizzes.map(quiz => new Date(quiz.completedAt))));
      }

      const progressPercentage = totalAllocatedHours > 0 
        ? Math.min(100, (totalActualHours / totalAllocatedHours) * 100)
        : 0;

      topicProgress.push({
        topicId: topic._id,
        topicName: topic.topic,
        difficulty: topic.difficulty,
        priority: topic.priority,
        status,
        progress: Math.round(progressPercentage),
        hours: {
          allocated: Math.round(totalAllocatedHours * 10) / 10,
          actual: Math.round(totalActualHours * 10) / 10,
          estimated: topic.estimatedHours
        },
        lastStudied,
        quiz: quizStats
      });
    });

    // Sort by priority and then by progress
    topicProgress.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority; // Higher priority first
      }
      return a.progress - b.progress; // Lower progress first for same priority
    });

    res.json({ topicProgress });

  } catch (error) {
    console.error('Get topic progress error:', error);
    res.status(500).json({ message: 'Error retrieving topic progress data' });
  }
});

// Helper functions
function getProgressStatus(topicProgress, timeProgress) {
  const diff = topicProgress - timeProgress;
  
  if (diff > 10) return 'ahead';
  if (diff < -10) return 'behind';
  return 'on-track';
}

function getDateStatus(completedTopics, totalTopics, studyHours) {
  if (totalTopics === 0) return 'no-plan';
  
  const completionRate = completedTopics / totalTopics;
  
  if (completionRate === 1) return 'excellent';
  if (completionRate >= 0.8) return 'good';
  if (completionRate >= 0.5 || studyHours > 0) return 'partial';
  return 'missed';
}

function calculateBestStreak(dailyPlans) {
  let bestStreak = 0;
  let currentStreak = 0;
  
  const sortedPlans = dailyPlans
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  sortedPlans.forEach((plan, index) => {
    const hasActivity = plan.topics.some(topic => 
      ['completed', 'in-progress'].includes(topic.status) || 
      (topic.actualHoursSpent && topic.actualHoursSpent > 0)
    );
    
    if (hasActivity) {
      currentStreak++;
      bestStreak = Math.max(bestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  });
  
  return bestStreak;
}

module.exports = router;