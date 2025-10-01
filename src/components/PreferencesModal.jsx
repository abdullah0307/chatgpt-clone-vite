import React, { useState } from 'react';
import { X, Settings, Palette, Monitor, Sun, Moon } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

const PreferencesModal = ({ isOpen, onClose }) => {
  const { theme, setTheme, availableThemes } = useTheme();
  const [selectedTheme, setSelectedTheme] = useState(theme);
  const [success, setSuccess] = useState('');

  const themeOptions = [
    {
      id: 'light',
      name: 'Light',
      description: 'Clean and bright interface',
      icon: Sun,
      preview: 'bg-white border-gray-200 text-gray-900'
    },
    {
      id: 'dark',
      name: 'Dark',
      description: 'Easy on the eyes in low light',
      icon: Moon,
      preview: 'bg-gray-900 border-gray-700 text-white'
    },
    {
      id: 'system',
      name: 'System',
      description: 'Matches your device settings',
      icon: Monitor,
      preview: 'bg-gradient-to-r from-white to-gray-900 border-gray-400 text-gray-600'
    }
  ];

  const handleThemeChange = (themeId) => {
    setSelectedTheme(themeId);
  };

  const handleSave = () => {
    setTheme(selectedTheme);
    setSuccess('Theme updated successfully!');
    setTimeout(() => {
      setSuccess('');
      onClose();
    }, 1500);
  };

  const handleCancel = () => {
    setSelectedTheme(theme); // Reset to current theme
    onClose();
  };

  if (!isOpen) return null;

 return (
  <div className="fixed inset-0 bg-gray-500/50 flex items-center justify-center z-50">
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-lg mx-4">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-gray-300 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Settings className="h-5 w-5 text-gray-600 dark:text-gray-400" />
          Preferences
        </h2>
        <button
          onClick={onClose}
          className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Content */}
      <div className="p-6 space-y-6">
        {/* Theme Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-gray-600 dark:text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Theme
            </h3>
          </div>
          
          <div className="space-y-3">
            {themeOptions.map((option) => {
              const IconComponent = option.icon;
              const isSelected = selectedTheme === option.id;
              
              return (
                <div
                  key={option.id}
                  onClick={() => handleThemeChange(option.id)}
                  className={`
                    relative p-4 rounded-lg border-2 cursor-pointer transition-all duration-200
                    ${isSelected 
                      ? 'border-gray-300 dark:border-gray-500 bg-gray-100 dark:bg-gray-700' 
                      : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }
                  `}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-8 rounded border-2 ${option.preview} flex items-center justify-center`}>
                      <IconComponent className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-gray-900 dark:text-white">
                          {option.name}
                        </h4>
                        {isSelected && (
                          <span className="text-xs text-gray-100 dark:text-gray-800">✓</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {option.description}
                      </p>
                    </div>
                  </div>
                  
                  {/* Radio button indicator */}
                  <div className={`
                    absolute top-4 right-4 w-4 h-4 rounded-full border-2 transition-all
                    ${isSelected 
                      ? 'border-gray-700 dark:border-gray-400 bg-gray-700 dark:bg-gray-400' 
                      : 'border-gray-200 dark:border-gray-600'
                    }
                  `}>
                    {isSelected && (
                      <span className="text-xs text-gray-100 dark:text-gray-800">✓</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Future preferences can be added here */}
        <div className="border-t border-gray-300 dark:border-gray-700 pt-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
            More preferences coming soon...
          </p>
        </div>

        {/* Success Message */}
        {success && (
          <div className="p-3 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md">
            <p className="text-sm text-gray-700 dark:text-gray-300">{success}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-6">
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 px-5 py-2.5 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-md transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={selectedTheme === theme}
            className="flex-1 px-5 py-2.5 bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-200 rounded-md transition-colors shadow-md disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <Settings className="h-4 w-4 text-gray-600 dark:text-gray-400" />
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  </div>
);
};

export default PreferencesModal;