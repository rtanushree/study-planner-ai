const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  profile: {
    title: {
      type: String,
      trim: true
    },
    subject: {
      type: String,
      trim: true
    },
    grade: {
      type: String,
      trim: true
    },
    studyStartDate: {
      type: Date
    },
    studyEndDate: {
      type: Date
    },
    dailyStudyHours: {
      type: Number,
      default: 2,
      min: 0,
      max: 24
    },
    preferredStudyTime: {
      morning: { type: Boolean, default: true },
      afternoon: { type: Boolean, default: true },
      evening: { type: Boolean, default: true }
    }
  },
  syllabus: {
    originalFileName: String,
    extractedTopics: [{
      topic: String,
      subtopics: [String],
      estimatedHours: Number,
      difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium'
      },
      priority: {
        type: Number,
        min: 1,
        max: 5,
        default: 3
      }
    }],
    totalEstimatedHours: Number
  },
  studyPlan: {
    dailyPlans: [{
      date: Date,
      topics: [{
        topicId: mongoose.Schema.Types.ObjectId,
        allocatedHours: Number,
        status: {
          type: String,
          enum: ['pending', 'in-progress', 'completed', 'skipped'],
          default: 'pending'
        },
        actualHoursSpent: Number
      }],
      totalPlannedHours: Number,
      totalActualHours: Number
    }],
    overallProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  quizHistory: [{
    topicId: mongoose.Schema.Types.ObjectId,
    score: Number,
    totalQuestions: Number,
    correctAnswers: Number,
    difficulty: String,
    completedAt: Date,
    timeSpent: Number // in minutes
  }],
  settings: {
    notifications: {
      email: { type: Boolean, default: true },
      dailyReminders: { type: Boolean, default: true },
      quizReminders: { type: Boolean, default: true }
    },
    adaptiveDifficulty: { type: Boolean, default: true }
  }
}, {
  timestamps: true
});

// Index for better query performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ 'studyPlan.dailyPlans.date': 1 });

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Calculate overall progress
userSchema.methods.calculateProgress = function() {
  const completedTopics = this.syllabus.extractedTopics.filter(topic => 
    this.studyPlan.dailyPlans.some(plan => 
      plan.topics.some(t => t.topicId.equals(topic._id) && t.status === 'completed')
    )
  ).length;
  
  const totalTopics = this.syllabus.extractedTopics.length;
  this.studyPlan.overallProgress = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;
  return this.studyPlan.overallProgress;
};

// Remove sensitive data when converting to JSON
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  return user;
};

module.exports = mongoose.model('User', userSchema);