import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './useAuth';

const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const { user, updateThemePreference } = useAuth();
  const [theme, setTheme] = useState(() => {
    // Get theme from localStorage or default to 'system' on initial load
    // User theme preference will be synced via useEffect after user loads
    const savedTheme = localStorage.getItem('chatgpt-clone-theme');
    return savedTheme || 'system';
  });

  const [actualTheme, setActualTheme] = useState('light');

  // Available themes
  const availableThemes = [
    { id: 'light', name: 'Light' },
    { id: 'dark', name: 'Dark' },
    { id: 'system', name: 'System' }
  ];

  // Function to get system theme preference
  const getSystemTheme = () => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  };

  // Function to apply theme to document
  const applyTheme = (themeToApply) => {
    const root = document.documentElement;
    
    // Remove all theme classes first
    root.classList.remove('dark', 'light');
    
    // Apply the appropriate theme class
    if (themeToApply === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.add('light');
    }
    
    // Update body background for seamless theme transition
    document.body.style.backgroundColor = themeToApply === 'dark' ? '#0f172a' : '#ffffff';
    
    setActualTheme(themeToApply);
  };

  // Function to update theme
  const updateTheme = async (newTheme) => {
    setTheme(newTheme);
    
    // Save to database if user is authenticated, otherwise use localStorage
    if (user && updateThemePreference) {
      try {
        await updateThemePreference(newTheme);
      } catch (error) {
        console.error('Failed to save theme preference to database:', error);
        // Fallback to localStorage if database update fails
        localStorage.setItem('chatgpt-clone-theme', newTheme);
      }
    } else {
      localStorage.setItem('chatgpt-clone-theme', newTheme);
    }
    
    let themeToApply;
    if (newTheme === 'system') {
      themeToApply = getSystemTheme();
    } else {
      themeToApply = newTheme;
    }
    
    applyTheme(themeToApply);
  };

  // Listen for system theme changes
  useEffect(() => {
    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      
      const handleChange = (e) => {
        applyTheme(e.matches ? 'dark' : 'light');
      };
      
      mediaQuery.addEventListener('change', handleChange);
      
      // Apply initial system theme
      applyTheme(getSystemTheme());
      
      return () => {
        mediaQuery.removeEventListener('change', handleChange);
      };
    } else {
      // Apply the selected theme directly
      applyTheme(theme);
    }
  }, [theme]);

  // Sync theme with user preference when user changes
  useEffect(() => {
    if (user?.theme_preference && user.theme_preference !== theme) {
      setTheme(user.theme_preference);
    } else if (!user && theme !== 'system') {
      // If user logs out, check localStorage or default to system
      const savedTheme = localStorage.getItem('chatgpt-clone-theme');
      setTheme(savedTheme || 'system');
    }
  }, [user?.theme_preference, user?.id]); // Only depend on theme_preference and user id, not entire user object

  // Initialize theme on mount
  useEffect(() => {
    let themeToApply;
    if (theme === 'system') {
      themeToApply = getSystemTheme();
    } else {
      themeToApply = theme;
    }
    applyTheme(themeToApply);
  }, []); // Empty dependency array is correct for initialization

  const value = {
    theme,
    actualTheme,
    availableThemes,
    setTheme: updateTheme,
    isDark: actualTheme === 'dark',
    isLight: actualTheme === 'light',
    isSystem: theme === 'system'
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeProvider;