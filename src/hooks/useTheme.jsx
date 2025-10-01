import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    // Get theme from localStorage or default to 'system'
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
  // const applyTheme = (themeToApply) => {
  //   const root = document.documentElement;
    
  //   if (themeToApply === 'dark') {
  //     root.classList.add('dark');
  //     root.classList.remove('light');
  //   } else {
  //     root.classList.add('light');
  //     root.classList.remove('dark');
  //   }
    
  //   setActualTheme(themeToApply);
  // };

  const applyTheme = (themeToApply) => {
    const root = document.documentElement;
  
    if (themeToApply === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  
    setActualTheme(themeToApply);
  };
  


  // Function to update theme
  const updateTheme = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('chatgpt-clone-theme', newTheme);
    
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

  // Initialize theme on mount
  useEffect(() => {
    let themeToApply;
    if (theme === 'system') {
      themeToApply = getSystemTheme();
    } else {
      themeToApply = theme;
    }
    applyTheme(themeToApply);
  }, []);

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