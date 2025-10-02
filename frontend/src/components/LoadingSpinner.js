import React from 'react';
import classNames from 'classnames';

const LoadingSpinner = ({ 
  size = 'md', 
  color = 'primary', 
  className = '',
  text = '',
  center = false 
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-2',
    lg: 'w-12 h-12 border-4',
    xl: 'w-16 h-16 border-4'
  };

  const colorClasses = {
    primary: 'border-primary-200 border-t-primary-600',
    white: 'border-gray-200 border-t-white',
    gray: 'border-gray-200 border-t-gray-600',
    success: 'border-success-200 border-t-success-600',
    warning: 'border-warning-200 border-t-warning-600',
    error: 'border-error-200 border-t-error-600'
  };

  const spinnerClasses = classNames(
    'inline-block rounded-full animate-spin',
    sizeClasses[size],
    colorClasses[color],
    className
  );

  const containerClasses = classNames(
    'flex items-center gap-3',
    {
      'justify-center': center,
      'flex-col': text && (size === 'lg' || size === 'xl')
    }
  );

  if (text) {
    return (
      <div className={containerClasses}>
        <div className={spinnerClasses}></div>
        <span className={classNames(
          'text-gray-600',
          {
            'text-sm': size === 'sm' || size === 'md',
            'text-base': size === 'lg' || size === 'xl'
          }
        )}>
          {text}
        </span>
      </div>
    );
  }

  return <div className={spinnerClasses}></div>;
};

export default LoadingSpinner;