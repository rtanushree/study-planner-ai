import React from 'react';
import { ChartBarIcon } from '@heroicons/react/24/outline';

const ProgressPage = () => {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center">
            <ChartBarIcon className="h-6 w-6 text-primary-600 mr-3" />
            <h1 className="text-xl font-semibold text-gray-900">Progress Tracking</h1>
          </div>
        </div>
        <div className="p-6">
          <div className="text-center py-12">
            <ChartBarIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">Learning Analytics</h3>
            <p className="mt-1 text-sm text-gray-500">
              This component will display progress charts, statistics, calendar view, and performance insights.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProgressPage;