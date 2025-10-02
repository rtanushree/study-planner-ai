const express = require('express');
const axios = require('axios');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Generate quiz for a topic
router.post('/generate', auth, async (req, res) => {
  try {
    const { topicId, difficulty, numQuestions } = req.body;

    if (!topicId) {
      return res.status(400).json({ message: 'Topic ID is required' });
    }

    const user = await User.findById(req.userId);
    const topic = user.syllabus.extractedTopics.id(topicId);

    if (!topic) {
      return res.status(404).json({ message: 'Topic not found' });
    }

    // Determine difficulty
    let quizDifficulty = difficulty;
    if (!quizDifficulty) {
      // Auto-determine based on user's adaptive setting and history
      if (user.settings.adaptiveDifficulty) {
        const recentQuizzes = user.quizHistory
          .filter(quiz => quiz.topicId.toString() === topicId)
          .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
          .slice(0, 3);

        if (recentQuizzes.length > 0) {
          const avgScore = recentQuizzes.reduce((sum, quiz) => sum + quiz.score, 0) / recentQuizzes.length;
          
          if (avgScore >= 85) {
            quizDifficulty = 'hard';
          } else if (avgScore >= 65) {
            quizDifficulty = 'medium';
          } else {
            quizDifficulty = 'easy';
          }
        } else {
          quizDifficulty = topic.difficulty || 'medium';
        }
      } else {
        quizDifficulty = topic.difficulty || 'medium';
      }
    }

    // Prepare data for AI service
    const quizData = {
      topic: {
        topic: topic.topic,
        subtopics: topic.subtopics || []
      },
      difficulty: quizDifficulty,
      num_questions: Math.min(Math.max(numQuestions || 10, 5), 20),
      quiz_history: user.quizHistory.filter(quiz => quiz.topicId.toString() === topicId)
    };

    // Call AI service to generate quiz
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:5001';
    const response = await axios.post(`${aiServiceUrl}/generate-quiz`, quizData, {
      timeout: 30000
    });

    if (!response.data.success) {
      throw new Error(response.data.error || 'Failed to generate quiz');
    }

    const quiz = response.data.quiz;
    quiz.topicId = topicId;

    res.json({
      message: 'Quiz generated successfully',
      quiz: quiz
    });

  } catch (error) {
    console.error('Generate quiz error:', error);
    
    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({ 
        message: 'AI service is currently unavailable. Please try again later.' 
      });
    }

    res.status(500).json({ 
      message: 'Error generating quiz',
      error: error.message 
    });
  }
});

// Submit quiz answers and get results
router.post('/submit', auth, async (req, res) => {
  try {
    const { quizId, topicId, answers, timeSpent } = req.body;

    if (!quizId || !topicId || !answers) {
      return res.status(400).json({ message: 'Quiz ID, topic ID, and answers are required' });
    }

    const user = await User.findById(req.userId);
    const topic = user.syllabus.extractedTopics.id(topicId);

    if (!topic) {
      return res.status(404).json({ message: 'Topic not found' });
    }

    // For this demo, we'll implement a simple scoring system
    // In a real application, you might want to store the original quiz questions
    // and use the AI service's scoring functionality
    
    // Calculate score based on submitted answers
    const totalQuestions = Object.keys(answers).length;
    let correctAnswers = 0;

    // Simple scoring logic (you would implement proper answer checking here)
    // For demo purposes, we'll assume some answers are correct based on patterns
    Object.values(answers).forEach(answer => {
      // This is a simplified scoring - in reality you'd compare with correct answers
      if (answer && (typeof answer === 'string' ? answer.length > 2 : answer !== null)) {
        // Randomly assign correctness for demo (replace with actual scoring logic)
        if (Math.random() > 0.3) { // 70% chance of being correct for demo
          correctAnswers++;
        }
      }
    });

    const score = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;

    // Create quiz history entry
    const quizHistoryEntry = {
      topicId: topicId,
      score: score,
      totalQuestions: totalQuestions,
      correctAnswers: correctAnswers,
      difficulty: 'medium', // You'd get this from the original quiz
      completedAt: new Date(),
      timeSpent: timeSpent || 0
    };

    user.quizHistory.push(quizHistoryEntry);

    // Update topic progress if quiz score is good
    if (score >= 70) {
      // Find the topic in study plan and update its status
      user.studyPlan.dailyPlans.forEach(plan => {
        const planTopic = plan.topics.find(t => t.topicId.toString() === topicId);
        if (planTopic && planTopic.status !== 'completed') {
          planTopic.status = 'completed';
        }
      });

      // Recalculate overall progress
      const totalTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => acc + plan.topics.length, 0);
      const completedTopics = user.studyPlan.dailyPlans.reduce((acc, plan) => {
        return acc + plan.topics.filter(t => t.status === 'completed').length;
      }, 0);

      user.studyPlan.overallProgress = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    }

    await user.save();

    // Determine next difficulty level if adaptive is enabled
    let nextDifficulty = null;
    if (user.settings.adaptiveDifficulty) {
      const recentQuizzes = user.quizHistory
        .filter(quiz => quiz.topicId.toString() === topicId)
        .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
        .slice(0, 3);

      const avgScore = recentQuizzes.reduce((sum, quiz) => sum + quiz.score, 0) / recentQuizzes.length;
      
      if (avgScore >= 85) {
        nextDifficulty = 'hard';
      } else if (avgScore >= 65) {
        nextDifficulty = 'medium';
      } else {
        nextDifficulty = 'easy';
      }
    }

    res.json({
      message: 'Quiz submitted successfully',
      results: {
        score: score,
        correctAnswers: correctAnswers,
        totalQuestions: totalQuestions,
        passed: score >= 70,
        nextDifficulty: nextDifficulty,
        completedAt: quizHistoryEntry.completedAt,
        overallProgress: user.studyPlan.overallProgress
      }
    });

  } catch (error) {
    console.error('Submit quiz error:', error);
    res.status(500).json({ 
      message: 'Error submitting quiz',
      error: error.message 
    });
  }
});

// Get quiz history for user
router.get('/history', auth, async (req, res) => {
  try {
    const { topicId, limit = 10, skip = 0 } = req.query;
    const user = await User.findById(req.userId).select('quizHistory syllabus');

    let quizHistory = user.quizHistory.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

    // Filter by topic if specified
    if (topicId) {
      quizHistory = quizHistory.filter(quiz => quiz.topicId.toString() === topicId);
    }

    // Apply pagination
    const paginatedHistory = quizHistory.slice(parseInt(skip), parseInt(skip) + parseInt(limit));

    // Enhance with topic information
    const enhancedHistory = paginatedHistory.map(quiz => {
      const topic = user.syllabus.extractedTopics.id(quiz.topicId);
      return {
        ...quiz.toObject(),
        topicName: topic ? topic.topic : 'Unknown Topic'
      };
    });

    res.json({
      quizHistory: enhancedHistory,
      total: quizHistory.length,
      hasMore: parseInt(skip) + parseInt(limit) < quizHistory.length
    });

  } catch (error) {
    console.error('Get quiz history error:', error);
    res.status(500).json({ message: 'Error retrieving quiz history' });
  }
});

// Get quiz statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('quizHistory syllabus');

    if (user.quizHistory.length === 0) {
      return res.json({
        statistics: {
          totalQuizzes: 0,
          averageScore: 0,
          totalTimeSpent: 0,
          difficultyDistribution: { easy: 0, medium: 0, hard: 0 },
          topicPerformance: [],
          recentTrend: []
        }
      });
    }

    const quizHistory = user.quizHistory;
    const totalQuizzes = quizHistory.length;
    const averageScore = quizHistory.reduce((sum, quiz) => sum + quiz.score, 0) / totalQuizzes;
    const totalTimeSpent = quizHistory.reduce((sum, quiz) => sum + (quiz.timeSpent || 0), 0);

    // Difficulty distribution
    const difficultyDistribution = {
      easy: quizHistory.filter(q => q.difficulty === 'easy').length,
      medium: quizHistory.filter(q => q.difficulty === 'medium').length,
      hard: quizHistory.filter(q => q.difficulty === 'hard').length
    };

    // Topic performance
    const topicPerformance = {};
    quizHistory.forEach(quiz => {
      const topicId = quiz.topicId.toString();
      if (!topicPerformance[topicId]) {
        const topic = user.syllabus.extractedTopics.id(quiz.topicId);
        topicPerformance[topicId] = {
          topicName: topic ? topic.topic : 'Unknown Topic',
          scores: [],
          totalQuizzes: 0,
          averageScore: 0
        };
      }
      topicPerformance[topicId].scores.push(quiz.score);
      topicPerformance[topicId].totalQuizzes++;
    });

    // Calculate average scores for each topic
    Object.values(topicPerformance).forEach(topic => {
      topic.averageScore = topic.scores.reduce((sum, score) => sum + score, 0) / topic.scores.length;
    });

    // Recent trend (last 10 quizzes)
    const recentQuizzes = quizHistory
      .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt))
      .slice(-10);

    const recentTrend = recentQuizzes.map(quiz => ({
      date: quiz.completedAt,
      score: quiz.score
    }));

    res.json({
      statistics: {
        totalQuizzes,
        averageScore: Math.round(averageScore * 10) / 10,
        totalTimeSpent: Math.round(totalTimeSpent),
        difficultyDistribution,
        topicPerformance: Object.values(topicPerformance),
        recentTrend
      }
    });

  } catch (error) {
    console.error('Get quiz stats error:', error);
    res.status(500).json({ message: 'Error retrieving quiz statistics' });
  }
});

// Get recommended quiz topics based on performance
router.get('/recommendations', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('quizHistory syllabus studyPlan settings');

    const recommendations = [];

    if (user.settings.adaptiveDifficulty && user.quizHistory.length > 0) {
      // Analyze performance by topic
      const topicPerformance = {};
      user.quizHistory.forEach(quiz => {
        const topicId = quiz.topicId.toString();
        if (!topicPerformance[topicId]) {
          topicPerformance[topicId] = [];
        }
        topicPerformance[topicId].push(quiz.score);
      });

      // Find topics that need more practice (low average scores)
      for (const [topicId, scores] of Object.entries(topicPerformance)) {
        const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
        
        if (averageScore < 75) {
          const topic = user.syllabus.extractedTopics.id(topicId);
          if (topic) {
            recommendations.push({
              topicId: topicId,
              topicName: topic.topic,
              reason: 'Low performance',
              averageScore: Math.round(averageScore),
              recommendedDifficulty: averageScore < 50 ? 'easy' : 'medium',
              priority: averageScore < 50 ? 'high' : 'medium'
            });
          }
        }
      }
    }

    // Also recommend topics that haven't been quizzed recently
    const recentlyQuizzedTopics = new Set(
      user.quizHistory
        .filter(quiz => new Date() - new Date(quiz.completedAt) < 7 * 24 * 60 * 60 * 1000) // Last 7 days
        .map(quiz => quiz.topicId.toString())
    );

    user.syllabus.extractedTopics.forEach(topic => {
      if (!recentlyQuizzedTopics.has(topic._id.toString()) && 
          !recommendations.some(rec => rec.topicId === topic._id.toString())) {
        
        // Check if topic is in current study plan
        const isInCurrentPlan = user.studyPlan.dailyPlans.some(plan => 
          plan.topics.some(planTopic => 
            planTopic.topicId.toString() === topic._id.toString() &&
            ['completed', 'in-progress'].includes(planTopic.status)
          )
        );

        if (isInCurrentPlan) {
          recommendations.push({
            topicId: topic._id.toString(),
            topicName: topic.topic,
            reason: 'Not practiced recently',
            recommendedDifficulty: topic.difficulty,
            priority: 'low'
          });
        }
      }
    });

    // Sort by priority
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    recommendations.sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]);

    res.json({
      recommendations: recommendations.slice(0, 5) // Return top 5 recommendations
    });

  } catch (error) {
    console.error('Get quiz recommendations error:', error);
    res.status(500).json({ message: 'Error getting quiz recommendations' });
  }
});

module.exports = router;