import axios from 'axios';
import toast from 'react-hot-toast';

// Create axios instance with default config
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 30000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const message = error.response?.data?.message || error.message || 'An error occurred';
    
    // Handle specific error cases
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      toast.error('Session expired. Please login again.');
    } else if (error.response?.status === 403) {
      toast.error('Access denied.');
    } else if (error.response?.status === 404) {
      toast.error('Resource not found.');
    } else if (error.response?.status >= 500) {
      toast.error('Server error. Please try again later.');
    } else {
      toast.error(message);
    }
    
    return Promise.reject(error);
  }
);

// Auth API functions
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getMe: () => api.get('/auth/me'),
  changePassword: (passwordData) => api.post('/auth/change-password', passwordData),
};

// Profile API functions
export const profileAPI = {
  getProfile: () => api.get('/profile'),
  setupProfile: (profileData) => api.post('/profile/setup', profileData),
  updateSettings: (settings) => api.post('/profile/settings', settings),
  getCompletionStatus: () => api.get('/profile/completion-status'),
};

// Syllabus API functions
export const syllabusAPI = {
  uploadSyllabus: (formData) => api.post('/syllabus/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 60000, // 60 seconds for file upload
  }),
  getSyllabus: () => api.get('/syllabus'),
  updateTopic: (topicId, topicData) => api.put(`/syllabus/topic/${topicId}`, topicData),
  deleteTopic: (topicId) => api.delete(`/syllabus/topic/${topicId}`),
  addTopic: (topicData) => api.post('/syllabus/topic', topicData),
  getStats: () => api.get('/syllabus/stats'),
};

// Study Plan API functions
export const studyPlanAPI = {
  generatePlan: () => api.post('/study-plan/generate'),
  getPlan: () => api.get('/study-plan'),
  getTodaysPlan: () => api.get('/study-plan/today'),
  updateTopicStatus: (planId, topicId, statusData) => 
    api.put(`/study-plan/topic/${planId}/${topicId}`, statusData),
  updatePlan: () => api.put('/study-plan/update'),
  getStats: () => api.get('/study-plan/stats'),
};

// Quiz API functions
export const quizAPI = {
  generateQuiz: (quizData) => api.post('/quiz/generate', quizData),
  submitQuiz: (submissionData) => api.post('/quiz/submit', submissionData),
  getHistory: (params) => api.get('/quiz/history', { params }),
  getStats: () => api.get('/quiz/stats'),
  getRecommendations: () => api.get('/quiz/recommendations'),
};

// Progress API functions
export const progressAPI = {
  getProgress: () => api.get('/progress'),
  getWeeklyProgress: (weeks) => api.get('/progress/weekly', { params: { weeks } }),
  getDailyProgress: (year, month) => api.get('/progress/daily', { params: { year, month } }),
  getTopicProgress: () => api.get('/progress/topics'),
};

// Utility functions
export const handleApiError = (error, fallbackMessage = 'An error occurred') => {
  const message = error.response?.data?.message || error.message || fallbackMessage;
  console.error('API Error:', error);
  return message;
};

export const formatApiResponse = (response) => {
  return response.data;
};

export const createFormData = (data) => {
  const formData = new FormData();
  
  Object.keys(data).forEach(key => {
    if (data[key] !== null && data[key] !== undefined) {
      if (data[key] instanceof File) {
        formData.append(key, data[key]);
      } else if (typeof data[key] === 'object') {
        formData.append(key, JSON.stringify(data[key]));
      } else {
        formData.append(key, data[key]);
      }
    }
  });
  
  return formData;
};

// Export the configured axios instance as default
export default api;