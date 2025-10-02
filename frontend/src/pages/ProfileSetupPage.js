import React from 'react';
import { UserIcon } from '@heroicons/react/24/outline';

const ProfileSetupPage = () => {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center">
            <UserIcon className="h-6 w-6 text-primary-600 mr-3" />
            <h1 className="text-xl font-semibold text-gray-900">Profile Setup</h1>
          </div>
        </div>
        <div className="p-6">
          <div className="text-center py-12">
            <UserIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">Profile Setup</h3>
            <p className="mt-1 text-sm text-gray-500">
              This component will contain the profile setup form with fields for title, subject, grade, study dates, and preferences.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSetupPage;