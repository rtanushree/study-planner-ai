import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  ChartBarIcon, 
  DocumentTextIcon, 
  CalendarDaysIcon,
  AcademicCapIcon,
  ClockIcon,
  FireIcon,
  TrophyIcon,
  ArrowRightIcon
} from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';

const DashboardPage = () => {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState({
    progress: null,
    todaysPlan: null,
    recentQuizzes: [],
    loading: true
  });

  useEffect(() => {
    // Simulate API call for dashboard data
    const loadDashboardData = async () => {
      try {
        // In a real app, you would make actual API calls here
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate loading
        
        setDashboardData({
          progress: {
            overall: 65,
            streak: 5,
            totalHours: 42,
            completedTopics: 8
          },
          todaysPlan: {
            topics: [
              { name: 'Data Structures', allocatedHours: 2, status: 'pending' },
              { name: 'Algorithms', allocatedHours: 1.5, status: 'completed' }
            ],
            totalHours: 3.5
          },
          recentQuizzes: [
            { topic: 'Arrays', score: 85, date: '2024-01-15' },
            { topic: 'Linked Lists', score: 92, date: '2024-01-14' }
          ],
          loading: false
        });
      } catch (error) {
        console.error('Error loading dashboard data:', error);
        setDashboardData(prev => ({ ...prev, loading: false }));
      }
    };

    loadDashboardData();
  }, []);

  if (dashboardData.loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoadingSpinner size="lg" text="Loading dashboard..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-lg p-6 text-white">
        <h1 className="text-2xl font-bold mb-2">
          Welcome back, {user?.username}! 👋
        </h1>
        <p className="text-primary-100">
          Ready to continue your learning journey? Here's your overview for today.
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ChartBarIcon className="h-8 w-8 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Overall Progress</p>
              <p className="text-2xl font-semibold text-gray-900">
                {dashboardData.progress?.overall || 0}%
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <FireIcon className="h-8 w-8 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Study Streak</p>
              <p className="text-2xl font-semibold text-gray-900">
                {dashboardData.progress?.streak || 0} days
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ClockIcon className="h-8 w-8 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Hours Studied</p>
              <p className="text-2xl font-semibold text-gray-900">
                {dashboardData.progress?.totalHours || 0}h
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrophyIcon className="h-8 w-8 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Topics Completed</p>
              <p className="text-2xl font-semibold text-gray-900">
                {dashboardData.progress?.completedTopics || 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Study Plan */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Today's Study Plan</h2>
              <Link 
                to="/study-plan"
                className="text-primary-600 hover:text-primary-500 text-sm font-medium"
              >
                View all
              </Link>
            </div>
            
            {dashboardData.todaysPlan?.topics?.length > 0 ? (
              <div className="space-y-3">
                {dashboardData.todaysPlan.topics.map((topic, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center">
                      <div className={`w-3 h-3 rounded-full mr-3 ${
                        topic.status === 'completed' ? 'bg-green-500' : 'bg-gray-300'
                      }`} />
                      <div>
                        <p className="font-medium text-gray-900">{topic.name}</p>
                        <p className="text-sm text-gray-500">{topic.allocatedHours}h allocated</p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      topic.status === 'completed' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {topic.status}
                    </span>
                  </div>
                ))}
                
                <Link 
                  to="/study-plan"
                  className="flex items-center justify-center w-full mt-4 p-3 border border-primary-300 text-primary-700 rounded-lg hover:bg-primary-50 transition-colors duration-200"
                >
                  <span>Start Studying</span>
                  <ArrowRightIcon className="ml-2 h-4 w-4" />
                </Link>
              </div>
            ) : (
              <div className="text-center py-6">
                <CalendarDaysIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No study plan for today</h3>
                <p className="mt-1 text-sm text-gray-500">Create a study plan to get started</p>
                <Link
                  to="/study-plan"
                  className="mt-3 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700"
                >
                  Create Study Plan
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Recent Quiz Results */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Recent Quizzes</h2>
              <Link 
                to="/quiz"
                className="text-primary-600 hover:text-primary-500 text-sm font-medium"
              >
                Take Quiz
              </Link>
            </div>
            
            {dashboardData.recentQuizzes?.length > 0 ? (
              <div className="space-y-3">
                {dashboardData.recentQuizzes.map((quiz, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">{quiz.topic}</p>
                      <p className="text-sm text-gray-500">{quiz.date}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-lg font-semibold ${
                        quiz.score >= 80 ? 'text-green-600' : 
                        quiz.score >= 60 ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {quiz.score}%
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <AcademicCapIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No quizzes taken yet</h3>
                <p className="mt-1 text-sm text-gray-500">Test your knowledge with adaptive quizzes</p>
                <Link
                  to="/quiz"
                  className="mt-3 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700"
                >
                  Take Your First Quiz
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/syllabus"
            className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors duration-200"
          >
            <DocumentTextIcon className="h-8 w-8 text-primary-600 mr-3" />
            <div>
              <h3 className="font-medium text-gray-900">Upload Syllabus</h3>
              <p className="text-sm text-gray-500">Add topics to study</p>
            </div>
          </Link>
          
          <Link
            to="/study-plan"
            className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors duration-200"
          >
            <CalendarDaysIcon className="h-8 w-8 text-primary-600 mr-3" />
            <div>
              <h3 className="font-medium text-gray-900">Generate Plan</h3>
              <p className="text-sm text-gray-500">Create study schedule</p>
            </div>
          </Link>
          
          <Link
            to="/progress"
            className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors duration-200"
          >
            <ChartBarIcon className="h-8 w-8 text-primary-600 mr-3" />
            <div>
              <h3 className="font-medium text-gray-900">View Progress</h3>
              <p className="text-sm text-gray-500">Track your learning</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;