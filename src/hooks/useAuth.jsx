import { useState, useEffect, createContext, useContext } from 'react'
import { supabase } from '../supabase'

// Profile caching constants
const PROFILE_CACHE_KEY = 'user_profile_cache'
const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

// Circuit breaker for database operations
const circuitBreaker = {
  failures: 0,
  threshold: 3,
  timeout: 30000, // 30 seconds
  lastFailTime: null,
  
  async call(fn) {
    if (this.isOpen()) {
      throw new Error('Circuit breaker is open - database temporarily unavailable')
    }
    
    try {
      const result = await fn()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      throw error
    }
  },
  
  isOpen() {
    return this.failures >= this.threshold && 
           (Date.now() - this.lastFailTime) < this.timeout
  },
  
  onSuccess() {
    this.failures = 0
  },
  
  onFailure() {
    this.failures++
    this.lastFailTime = Date.now()
  }
}

// Profile caching functions
const getCachedProfile = (userId) => {
  try {
    const cached = localStorage.getItem(`${PROFILE_CACHE_KEY}_${userId}`)
    if (cached) {
      const { data, timestamp } = JSON.parse(cached)
      if (Date.now() - timestamp < CACHE_DURATION) {
        return data
      }
    }
  } catch (error) {
    console.warn('⚠️ Auth: Error reading profile cache:', error)
  }
  return null
}

const setCachedProfile = (userId, profile) => {
  try {
    localStorage.setItem(`${PROFILE_CACHE_KEY}_${userId}`, JSON.stringify({
      data: profile,
      timestamp: Date.now()
    }))
  } catch (error) {
    console.warn('⚠️ Auth: Error caching profile:', error)
  }
}

// Database health check
const checkDatabaseHealth = async () => {
  try {
    const { error } = await supabase
      .from('user_profiles')
      .select('count')
      .limit(1)
    
    return !error
  } catch (error) {
    return false
  }
}

// Retry logic with faster timeouts to prevent blocking
const fetchProfileWithRetry = async (userId, maxRetries = 1) => {
  // Check if we're online first
  if (!navigator.onLine) {
    console.log('📱 Auth: Offline mode - skipping profile fetch')
    return null
  }
  
  // Check database health
  const isHealthy = await checkDatabaseHealth()
  if (!isHealthy) {
    console.warn('🔧 Auth: Database health check failed - skipping profile fetch')
    return null
  }
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`🔄 Auth: Profile fetch attempt ${attempt}/${maxRetries}`);
      
      const result = await circuitBreaker.call(async () => {
        const profilePromise = supabase
          .from('user_profiles')
          .select('*')
          .eq('id', userId)
          .single()
        
        // Set timeout to 5 seconds for login consistency
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Profile fetch timeout')), 5000)
        )
        
        return await Promise.race([profilePromise, timeoutPromise])
      })
      
      const { data: profile, error: profileError } = result
      
      console.log('📊 Auth: Profile fetch result - profile:', !!profile, 'error:', !!profileError)
      
      if (profileError) {
        if (attempt === maxRetries) {
          console.warn('⚠️ Auth: Could not fetch user profile after all retries:', profileError.message)
          return null
        }
        throw profileError
      } else {
        console.log('✅ Auth: User profile fetched successfully')
        // Cache the successful result
        setCachedProfile(userId, profile)
        return profile
      }
    } catch (error) {
      if (attempt === maxRetries) {
        console.warn('⚠️ Auth: Error fetching user profile after all retries (continuing without profile):', error.message)
        return null
      }
      
      // Reduced backoff delay to prevent exceeding initialization timeout
      const backoffDelay = 300 // Shorter delay: 300ms
      console.log(`⏳ Auth: Retrying in ${backoffDelay}ms...`)
      await new Promise(resolve => setTimeout(resolve, backoffDelay))
    }
  }
  
  return null
}

// Create and export the context
export const AuthContext = createContext(null)

// Custom hook to use the auth context
export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  const { user, loading, error, isOnline, signIn, signUp, signOut, updateProfile, updateThemePreference, refreshUser, clearError } = context
  return { user, loading, error, isOnline, signIn, signUp, signOut, updateProfile, updateThemePreference, refreshUser, clearError }
}

// Auth provider component
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isOnline, setIsOnline] = useState(navigator.onLine)

  // Online/offline detection
  useEffect(() => {
    const handleOnline = () => {
      console.log('🌐 Auth: Connection restored')
      setIsOnline(true)
    }
    const handleOffline = () => {
      console.log('📱 Auth: Connection lost - entering offline mode')
      setIsOnline(false)
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Initialize auth state and set up listener
  useEffect(() => {
    console.log('🔧 Auth useEffect: Initializing auth state...');
    setLoading(true);
    
    // Set timeout for login initialization
    const timeoutId = setTimeout(() => {
      console.warn('⚠️ Auth: Initialization timeout - setting loading to false');
      setLoading(false);
    }, 3000); // Reduced from 5000 to 3000 for faster response
    
    // Add additional emergency safeguard
    const emergencyTimeoutId = setTimeout(() => {
      console.error('🚨 Auth: Emergency timeout - forcing app to continue');
      setLoading(false);
      setUser(null);
    }, 5000); // Reduced from 8000 to 5000
    
    const getCurrentUser = async () => {
      console.log('👤 Auth: Getting current user...');
      try {
        // First, try to get the session to check if it's valid
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        // If there's a session error related to refresh token, clear the session and start fresh
        if (sessionError && (sessionError.message.includes('Invalid Refresh Token') || sessionError.message.includes('Refresh Token Not Found'))) {
          console.log('🧹 Auth: Clearing invalid session data due to refresh token error');
          await supabase.auth.signOut({ scope: 'local' });
          setUser(null);
          setLoading(false);
          return;
        }
        
        // Get both user and session to ensure proper authentication
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        console.log('👤 Auth: Current user result - user:', !!user, 'session:', !!session, 'userError:', !!userError, 'sessionError:', !!sessionError);
        
        if (user && session) {
          console.log('📊 Auth: Authentication details:', {
            userId: user.id,
            email: user.email,
            emailConfirmed: !!user.email_confirmed_at,
            sessionValid: !!session.access_token,
            expiresAt: new Date(session.expires_at * 1000).toLocaleString()
          });
        }
        
        if (userError || sessionError) {
          // Only log as error if it's not just a missing session (which is normal for logged out users)
          if (userError?.message !== 'Auth session missing!' && sessionError?.message !== 'Auth session missing!') {
            console.error('❌ Auth: Session error:', userError || sessionError);
          } else {
            console.log('ℹ️ Auth: No active session (user not logged in)');
          }
          setUser(null);
          setLoading(false);
          return;
        }
        
        if (user && session) {
          console.log('✅ Auth: User and session found, user ID:', user.id);
          
          console.log('⚡ Auth: Fast-tracking user setup for initialization');
          
          // Set user immediately with basic info to prevent loading hang
          const basicUser = {
            ...user,
            access_token: session.access_token,
            refresh_token: session.refresh_token,
            name: user.user_metadata?.name || null,
            profile_picture_url: null,
            theme_preference: 'system',
            profile: null
          };
          
          console.log('👤 Auth: Setting basic authenticated user immediately');
          setUser(basicUser);
          
          // Clear timeouts immediately when user is found
          clearTimeout(timeoutId);
          clearTimeout(emergencyTimeoutId);
          setLoading(false);
          
          // Fetch profile in background (non-blocking)
          const fetchProfileInBackground = async () => {
            try {
              // Check cache first
              const cachedProfile = getCachedProfile(user.id);
              let profileData = cachedProfile;
              
              if (!profileData) {
                console.log('🔍 Auth: Fetching profile in background');
                profileData = await fetchProfileWithRetry(user.id);
              } else {
                console.log('💾 Auth: Using cached profile data');
              }
              
              if (profileData) {
                console.log('🔄 Auth: Updating user with profile data');
                setUser(prev => prev ? {
                  ...prev,
                  name: profileData.name || prev.name,
                  profile_picture_url: profileData.profile_picture_url || prev.profile_picture_url,
                  theme_preference: profileData.theme_preference || prev.theme_preference,
                  profile: profileData
                } : null);
              }
            } catch (err) {
              console.log('⚠️ Auth: Background profile fetch failed:', err.message);
            }
          };
          
          // Start background fetch without awaiting
          fetchProfileInBackground();
        } else {
          console.log('🚫 Auth: No user or session found');
          setUser(null);
          clearTimeout(timeoutId);
          clearTimeout(emergencyTimeoutId);
          setLoading(false);
        }
      } catch (error) {
        console.error('❌ Auth: Error getting current user:', error);
        setUser(null);
        clearTimeout(timeoutId);
        clearTimeout(emergencyTimeoutId);
        setLoading(false);
      }
    };
    
    getCurrentUser();
    
    console.log('👂 Auth: Setting up auth state change listener...');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔄 Auth: State change event:', event, 'session:', !!session, 'user:', !!session?.user);
        if (session?.user) {
          console.log('👤 Auth: User details in state change:', {
            id: session.user.id,
            email: session.user.email,
            emailConfirmed: !!session.user.email_confirmed_at,
            lastSignIn: session.user.last_sign_in_at
          })
        }
        
        try {
          if (event === 'SIGNED_IN' && session?.user) {
            console.log('✅ Auth: User signed in successfully!');
            console.log('📋 Auth: Sign in details:', {
              userId: session.user.id,
              email: session.user.email,
              signInMethod: session.user.app_metadata?.provider || 'email',
              sessionExpires: new Date(session.expires_at * 1000).toLocaleString()
            });
            
            // Fetch user profile data with retry logic and caching
            let profileData = null;
            
            // Check cache first
            const cachedProfile = getCachedProfile(session.user.id);
            if (cachedProfile) {
              console.log('💾 Auth: Using cached profile data on sign in');
              profileData = cachedProfile;
            } else {
              // Fetch with retry logic
              profileData = await fetchProfileWithRetry(session.user.id);
            }
            
            // Include session tokens and profile data for proper authentication
            const authenticatedUser = {
              ...session.user,
              access_token: session.access_token,
              refresh_token: session.refresh_token,
              // Add profile data to user object
              name: profileData?.name || session.user.user_metadata?.name || null,
              profile_picture_url: profileData?.profile_picture_url || null,
              theme_preference: profileData?.theme_preference || 'system',
              profile: profileData
            };
            setUser(authenticatedUser);
          } else if (event === 'SIGNED_OUT') {
            console.log('🚫 Auth: User signed out successfully');
            console.log('🧹 Auth: Clearing user state and cached data');
            setUser(null);
          } else if (event === 'TOKEN_REFRESHED' && session?.user) {
            console.log('🔄 Auth: Token refreshed, updating user');
            
            // Use cached profile data first, then fetch with retry logic if needed
            let profileData = getCachedProfile(session.user.id);
            if (!profileData) {
              profileData = await fetchProfileWithRetry(session.user.id);
            } else {
              console.log('💾 Auth: Using cached profile data on token refresh');
            }
            
            const authenticatedUser = {
              ...session.user,
              access_token: session.access_token,
              refresh_token: session.refresh_token,
              // Add profile data to user object
              name: profileData?.name || session.user.user_metadata?.name || null,
              profile_picture_url: profileData?.profile_picture_url || null,
              theme_preference: profileData?.theme_preference || 'system',
              profile: profileData
            };
            setUser(authenticatedUser);
          } else if (event === 'TOKEN_REFRESH_FAILED') {
          console.warn('⚠️ Auth: Token refresh failed - clearing session');
          // Clear any cached profile data for this user
          if (session?.user?.id) {
            try {
              localStorage.removeItem(`${PROFILE_CACHE_KEY}_${session.user.id}`);
            } catch (error) {
              console.warn('Error clearing cached profile:', error);
            }
          }
          // Clear the invalid session completely
          await supabase.auth.signOut({ scope: 'local' });
          setUser(null);
          setError('Session expired. Please sign in again.');
          } else {
            // Handle other events or cases where there's no valid session
            console.log('🔄 Auth: Other auth event or no valid session, clearing user');
            setUser(null);
          }
        } catch (error) {
          console.error('❌ Auth: Error in auth state change handler:', error);
          setUser(null);
        }
        // Note: Not setting loading to false here to avoid race conditions with initialization
      }
    );
    
    return () => {
      console.log('🧹 Auth: Cleaning up auth state listener and timeouts');
      clearTimeout(timeoutId);
      clearTimeout(emergencyTimeoutId);
      subscription.unsubscribe();
    };
  }, [])
  
  // Sign up function
  const signUp = async (email, password, name) => {
    setLoading(true)
    setError(null)
    
    try {
      // Create the user in Supabase Auth
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name },
          emailRedirectTo: window.location.origin
        }
      })
      
      if (signUpError) throw signUpError
      
      // Create user profile if signup successful
      if (data.user) {
        try {
          await supabase
            .from('user_profiles')
            .insert({
              id: data.user.id,
              name,
              theme_preference: 'system',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
        } catch (profileError) {
          console.error('Failed to create user profile:', profileError)
          // Continue even if profile creation fails
        }
      }
      
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }
  
  // Clear browser storage function
  const clearBrowserStorage = () => {
    try {
      // Clear localStorage
      localStorage.clear()
      
      // Clear sessionStorage
      sessionStorage.clear()
      
      // Clear all cookies
      document.cookie.split(";").forEach(function(c) {
        document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/")
      })
      
      // Clear Supabase specific storage
      const supabaseKeys = Object.keys(localStorage).filter(key => 
        key.startsWith('sb-') || key.includes('supabase')
      )
      supabaseKeys.forEach(key => localStorage.removeItem(key))
      
      console.log('Browser storage cleared successfully')
    } catch (error) {
      console.warn('Error clearing browser storage:', error)
    }
  }

  // Sign in function
  const signIn = async (email, password) => {
    console.log('🔐 Auth: Starting sign in process...')
    console.log('📧 Auth: Email:', email)
    console.log('🔑 Auth: Password length:', password ? password.length : 0, 'characters')
    
    setLoading(true)
    setError(null)
    
    try {
      // Clear any existing session data before signing in
      await supabase.auth.signOut({ scope: 'local' })
      
      console.log('📡 Auth: Sending login request to Supabase...')
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (signInError) {
        console.error('❌ Auth: Login failed with error:', signInError.message)
        console.log('🔍 Auth: Error details:', {
          code: signInError.status,
          message: signInError.message,
          email: email
        })
        throw signInError
      }
      
      // Verify session was established
      if (data.session && data.user) {
        console.log('✅ Auth: Login successful!')
        console.log('👤 Auth: User data received:', {
          id: data.user?.id,
          email: data.user?.email,
          emailConfirmed: !!data.user?.email_confirmed_at,
          hasSession: !!data.session
        })
        // The auth state change listener will handle setting the user
        return data
      } else {
        throw new Error('Failed to establish session')
      }
    } catch (err) {
      console.error('💥 Auth: Sign in error:', err.message)
      setError(err.message)
      throw err
    } finally {
      console.log('🏁 Auth: Sign in process completed, setting loading to false')
      setLoading(false)
    }
  }
  
  // Sign out function with improved error handling
  const signOut = async () => {
    if (loading) return // Prevent multiple simultaneous logout attempts
    
    setLoading(true)
    setError(null)
    
    try {
      // Clear local state immediately for better UX
      setUser(null)
      clearBrowserStorage()
      
      // Try to sign out from server with timeout
      const signOutPromise = supabase.auth.signOut({ scope: 'global' })
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Logout timeout')), 5000)
      )
      
      const { error: signOutError } = await Promise.race([signOutPromise, timeoutPromise])
      
      if (signOutError) {
        // Handle specific error cases
        if (signOutError.message?.includes('Auth session missing')) {
          // Session already cleared, treat as success
          console.log('Session already cleared, logout successful')
          return
        }
        // Log error but don't throw since local state is already cleared
        console.warn('Server logout error (local state cleared):', signOutError.message)
      } else {
        console.log('Logout successful, server and local state cleared')
      }
      
    } catch (err) {
      // Handle network errors gracefully
      if (err.name === 'AbortError' || err.message?.includes('ERR_ABORTED') || err.message?.includes('timeout')) {
        // Request was aborted or timed out, but local state is already cleared
        console.warn('Logout request failed, but local session cleared:', err.message)
      } else {
        console.error('Logout error (local state cleared):', err)
        // Don't set error since logout functionally succeeded locally
      }
    } finally {
      setLoading(false)
    }
  }
  
  // Context value
  // Function to update user profile
  const updateProfile = async (profileData) => {
    try {
      setLoading(true)
      setError(null)
      
      const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError
      if (!currentUser) throw new Error('No authenticated user found')
      
      // Validate profile data
      if (!profileData.name || profileData.name.trim().length < 2) {
        throw new Error('Display name must be at least 2 characters long')
      }
      
      if (profileData.name.trim().length > 50) {
        throw new Error('Display name must be less than 50 characters')
      }
      
      if (!/^[a-zA-Z0-9\s._-]+$/.test(profileData.name.trim())) {
        throw new Error('Display name can only contain letters, numbers, spaces, dots, underscores, and hyphens')
      }
      
      // Update user_profiles table
      const { error: updateError } = await supabase
        .from('user_profiles')
        .upsert({
          id: currentUser.id,
          name: profileData.name.trim(),
          profile_picture_url: profileData.profile_picture_url || profileData.profilePicture || null,
          updated_at: new Date().toISOString()
        })
      
      if (updateError) {
        console.error('Database update error:', updateError)
        throw new Error(`Failed to update profile: ${updateError.message}`)
      }
      
      // Fetch updated profile to ensure consistency
      const { data: updatedProfile, error: fetchError } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', currentUser.id)
        .single()
      
      if (fetchError) {
        console.warn('Could not fetch updated profile:', fetchError)
      }
      
      // Update local user state with the latest data
      setUser(prev => ({
        ...prev,
        name: updatedProfile?.name || profileData.name.trim(),
        profile_picture_url: updatedProfile?.profile_picture_url || profileData.profile_picture_url || profileData.profilePicture,
        // Store additional profile data
        profile: {
          ...prev?.profile,
          name: updatedProfile?.name || profileData.name.trim(),
          profile_picture_url: updatedProfile?.profile_picture_url || profileData.profile_picture_url || profileData.profilePicture,
          updated_at: updatedProfile?.updated_at || new Date().toISOString()
        }
      }))
      
      console.log('Profile updated successfully:', {
        name: profileData.name.trim(),
        profile_picture_url: profileData.profile_picture_url || profileData.profilePicture
      })
      
      return { success: true }
    } catch (err) {
      console.error('Error updating profile:', err)
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  // Function to update theme preference
  const updateThemePreference = async (themePreference) => {
    try {
      setLoading(true)
      setError(null)
      
      const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError
      if (!currentUser) throw new Error('No authenticated user found')
      
      // Update user_profiles table with new theme preference
      const { error: updateError } = await supabase
        .from('user_profiles')
        .upsert({
          id: currentUser.id,
          theme_preference: themePreference,
          updated_at: new Date().toISOString()
        })
      
      if (updateError) {
        console.error('Theme preference update error:', updateError)
        throw new Error(`Failed to update theme preference: ${updateError.message}`)
      }
      
      // Update local user state
      setUser(prev => ({
        ...prev,
        theme_preference: themePreference,
        profile: {
          ...prev?.profile,
          theme_preference: themePreference,
          updated_at: new Date().toISOString()
        }
      }))
      
      console.log('Theme preference updated successfully:', themePreference)
      return { success: true }
    } catch (err) {
      console.error('Error updating theme preference:', err)
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  // Function to refresh user data
  const refreshUser = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      
      if (userError || sessionError) {
        console.log('No active session during refresh')
        setUser(null)
        return
      }
      
      if (user && session) {
        // Fetch user profile data from user_profiles table
        let profileData = null;
        try {
          const { data: profile, error: profileError } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', user.id)
            .single();
          
          if (profileError) {
            console.warn('⚠️ Auth: Could not fetch user profile during refresh:', profileError.message);
          } else {
            profileData = profile;
            console.log('✅ Auth: User profile fetched during refresh');
          }
        } catch (profileError) {
          console.warn('⚠️ Auth: Error fetching user profile during refresh:', profileError);
        }
        
        const authenticatedUser = {
          ...user,
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          // Add profile data to user object
          name: profileData?.name || user.user_metadata?.name || null,
          profile_picture_url: profileData?.profile_picture_url || null,
          theme_preference: profileData?.theme_preference || 'system',
          profile: profileData
        }
        setUser(authenticatedUser)
      } else {
        setUser(null)
      }
    } catch (error) {
      console.error('Error refreshing user:', error)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  const value = {
    user,
    loading,
    error,
    isOnline,
    signIn,
    signUp,
    signOut,
    updateProfile,
    updateThemePreference,
    refreshUser,
    clearError: () => setError(null)
  }
  
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}