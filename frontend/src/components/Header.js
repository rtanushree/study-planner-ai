import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Bars3Icon, 
  BellIcon,
  UserCircleIcon
} from '@heroicons/react/24/outline';

const Header = ({ onMenuClick }) => {
  const { user } = useAuth();

  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4 md:justify-start md:space-x-10">
          {/* Mobile menu button */}
          <div className="flex justify-start lg:w-0 lg:flex-1">
            <button
              type="button"
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500"
              onClick={onMenuClick}
            >
              <span className="sr-only">Open menu</span>
              <Bars3Icon className="h-6 w-6" />
            </button>
          </div>

          {/* Welcome message */}
          <div className="hidden md:flex items-center">
            <h1 className="text-xl font-semibold text-gray-900">
              Welcome back, {user?.username}!
            </h1>
          </div>

          {/* Right side */}
          <div className="flex items-center justify-end space-x-4">
            {/* Notifications */}
            <button
              type="button"
              className="bg-white p-1 rounded-full text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              <span className="sr-only">View notifications</span>
              <BellIcon className="h-6 w-6" />
            </button>

            {/* Profile */}
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0">
                <UserCircleIcon className="h-8 w-8 text-gray-400" />
              </div>
              <div className="hidden md:block">
                <div className="text-sm font-medium text-gray-900">
                  {user?.username}
                </div>
                <div className="text-sm text-gray-500">
                  {user?.email}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;