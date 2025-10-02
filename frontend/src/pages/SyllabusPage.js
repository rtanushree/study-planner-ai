import React from 'react';
import { DocumentTextIcon } from '@heroicons/react/24/outline';

const SyllabusPage = () => {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center">
            <DocumentTextIcon className="h-6 w-6 text-primary-600 mr-3" />
            <h1 className="text-xl font-semibold text-gray-900">Syllabus Management</h1>
          </div>
        </div>
        <div className="p-6">
          <div className="text-center py-12">
            <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">Syllabus Upload & Management</h3>
            <p className="mt-1 text-sm text-gray-500">
              This component will contain file upload functionality, topic extraction display, and topic management features.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SyllabusPage;