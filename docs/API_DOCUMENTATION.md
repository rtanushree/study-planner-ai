# API Documentation

## Overview

The Study Planner API provides endpoints for user authentication, profile management, syllabus processing, study plan generation, quiz management, and progress tracking.

**Base URL:** `http://localhost:5000/api`

## Authentication

All protected endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer <token>
```

## Response Format

All API responses follow this structure:

```json
{
  "message": "Success message",
  "data": {}, // Response data
  "error": "Error message (if applicable)"
}
```

## Endpoints

### Authentication

#### POST /auth/register
Register a new user.

**Request Body:**
```json
{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "token": "jwt_token_here",
  "user": {
    "id": "user_id",
    "username": "john_doe",
    "email": "john@example.com"
  }
}
```

#### POST /auth/login
Authenticate user and get token.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "message": "Login successful",
  "token": "jwt_token_here",
  "user": {
    "id": "user_id",
    "username": "john_doe",
    "email": "john@example.com",
    "hasProfile": false
  }
}
```

#### GET /auth/me
Get current user information.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "user": {
    "id": "user_id",
    "username": "john_doe",
    "email": "john@example.com",
    "profile": {},
    "hasProfile": true,
    "overallProgress": 45
  }
}
```

### Profile Management

#### GET /profile
Get user profile information.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "profile": {
    "title": "Computer Science Student",
    "subject": "Computer Science",
    "grade": "Undergraduate",
    "studyStartDate": "2024-01-01T00:00:00.000Z",
    "studyEndDate": "2024-06-01T00:00:00.000Z",
    "dailyStudyHours": 4,
    "preferredStudyTime": {
      "morning": true,
      "afternoon": true,
      "evening": false
    }
  },
  "settings": {
    "notifications": {
      "email": true,
      "dailyReminders": true,
      "quizReminders": true
    },
    "adaptiveDifficulty": true
  }
}
```

#### POST /profile/setup
Setup or update user profile.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "title": "Computer Science Student",
  "subject": "Computer Science",
  "grade": "Undergraduate",
  "studyStartDate": "2024-01-01",
  "studyEndDate": "2024-06-01",
  "dailyStudyHours": 4,
  "preferredStudyTime": {
    "morning": true,
    "afternoon": true,
    "evening": false
  }
}
```

### Syllabus Management

#### POST /syllabus/upload
Upload and process syllabus file.

**Headers:** 
- `Authorization: Bearer <token>`
- `Content-Type: multipart/form-data`

**Form Data:**
- `syllabus`: File (PDF, TXT, DOC, DOCX, MD)

**Response:**
```json
{
  "message": "Syllabus processed successfully",
  "syllabus": {
    "topics": [
      {
        "topic": "Introduction to Programming",
        "subtopics": ["Variables", "Functions", "Loops"],
        "estimatedHours": 8,
        "difficulty": "easy",
        "priority": 3
      }
    ],
    "totalEstimatedHours": 120,
    "summary": {
      "totalTopics": 15,
      "averageHoursPerTopic": 8,
      "difficultyDistribution": {
        "easy": 5,
        "medium": 7,
        "hard": 3
      }
    }
  }
}
```

#### GET /syllabus
Get current syllabus.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "syllabus": {
    "originalFileName": "cs_syllabus.pdf",
    "extractedTopics": [
      {
        "_id": "topic_id",
        "topic": "Introduction to Programming",
        "subtopics": ["Variables", "Functions"],
        "estimatedHours": 8,
        "difficulty": "easy",
        "priority": 3
      }
    ],
    "totalEstimatedHours": 120
  }
}
```

#### PUT /syllabus/topic/:topicId
Update topic details.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "estimatedHours": 10,
  "difficulty": "medium",
  "priority": 4
}
```

### Study Plan Management

#### POST /study-plan/generate
Generate a new study plan.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "message": "Study plan generated successfully",
  "studyPlan": {
    "dailyPlans": [
      {
        "date": "2024-01-01T00:00:00.000Z",
        "topics": [
          {
            "topicId": "topic_id",
            "topic": "Introduction to Programming",
            "allocatedHours": 2,
            "difficulty": "easy",
            "status": "pending",
            "recommendedTimeSlot": "morning",
            "recommendedStartTime": "09:00",
            "recommendedEndTime": "11:00"
          }
        ],
        "totalPlannedHours": 4,
        "totalActualHours": 0
      }
    ],
    "summary": {
      "totalDays": 30,
      "totalTopics": 15,
      "totalPlannedHours": 120,
      "averageHoursPerDay": 4
    },
    "studyTips": [
      "Take regular breaks between study sessions",
      "Use active learning techniques for difficult topics"
    ]
  }
}
```

#### GET /study-plan
Get current study plan.

**Headers:** `Authorization: Bearer <token>`

#### GET /study-plan/today
Get today's study plan.

**Headers:** `Authorization: Bearer <token>`

#### PUT /study-plan/topic/:planId/:topicId
Update topic status in study plan.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "status": "completed",
  "actualHoursSpent": 2.5
}
```

### Quiz Management

#### POST /quiz/generate
Generate a quiz for a topic.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "topicId": "topic_id",
  "difficulty": "medium",
  "numQuestions": 10
}
```

**Response:**
```json
{
  "message": "Quiz generated successfully",
  "quiz": {
    "id": "quiz_id",
    "topic": "Introduction to Programming",
    "difficulty": "medium",
    "questions": [
      {
        "id": "q1",
        "type": "multiple_choice",
        "question": "What is a variable?",
        "options": [
          "A storage location",
          "A function",
          "A loop",
          "A condition"
        ],
        "correct_answer": 0
      }
    ],
    "estimatedTime": 15,
    "totalQuestions": 10
  }
}
```

#### POST /quiz/submit
Submit quiz answers.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "quizId": "quiz_id",
  "topicId": "topic_id",
  "answers": {
    "q1": 0,
    "q2": "Variables store data"
  },
  "timeSpent": 12
}
```

**Response:**
```json
{
  "message": "Quiz submitted successfully",
  "results": {
    "score": 80,
    "correctAnswers": 8,
    "totalQuestions": 10,
    "passed": true,
    "nextDifficulty": "hard"
  }
}
```

#### GET /quiz/history
Get quiz history.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `topicId` (optional): Filter by topic
- `limit` (optional): Number of results (default: 10)
- `skip` (optional): Number to skip for pagination (default: 0)

### Progress Tracking

#### GET /progress
Get overall progress summary.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "progress": {
    "overall": {
      "percentage": 65,
      "status": "on-track"
    },
    "time": {
      "totalDays": 30,
      "elapsedDays": 15,
      "remainingDays": 15,
      "percentage": 50
    },
    "topics": {
      "total": 15,
      "completed": 8,
      "inProgress": 3,
      "pending": 4,
      "percentage": 53
    },
    "hours": {
      "planned": 120,
      "actual": 65,
      "percentage": 54,
      "efficiency": 108
    },
    "streak": {
      "current": 5,
      "best": 12
    },
    "quiz": {
      "totalQuizzes": 25,
      "averageScore": 78,
      "recentAverageScore": 82
    }
  }
}
```

#### GET /progress/weekly
Get weekly progress data.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `weeks` (optional): Number of weeks to retrieve (default: 4)

#### GET /progress/daily
Get daily progress for calendar view.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `year` (optional): Target year
- `month` (optional): Target month

#### GET /progress/topics
Get progress by topic.

**Headers:** `Authorization: Bearer <token>`

## Error Handling

### HTTP Status Codes

- `200`: Success
- `201`: Created
- `400`: Bad Request (validation errors)
- `401`: Unauthorized (invalid/missing token)
- `403`: Forbidden (access denied)
- `404`: Not Found
- `500`: Internal Server Error
- `503`: Service Unavailable (AI service down)

### Error Response Format

```json
{
  "message": "Error description",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

## Rate Limiting

API endpoints are rate-limited to 100 requests per 15-minute window per IP address.

## File Upload Limits

- Maximum file size: 10MB
- Supported formats: PDF, TXT, DOC, DOCX, MD
- Upload timeout: 60 seconds

## AI Service Integration

The API integrates with Python AI services for:

- Syllabus text extraction and topic identification
- Study plan generation and optimization
- Adaptive quiz generation
- Difficulty adjustment based on performance

AI service endpoints are called internally and may have longer response times (30-60 seconds).