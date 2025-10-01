import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase'

// Create and export the context
export const AuthContext = createContext(null)

// Custom hook to use the auth context
export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

// Auth provider component
export const AuthProvider = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);          // CHANGED: we'll actually set this now
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Initialize auth state and set up listener
  useEffect(() => {
    console.log('🔧 Auth useEffect: Initializing auth state...');
    setLoading(true);

    let isMounted = true;                                     // NEW: guard against state updates after unmount

    const getCurrentUser = async () => {
      console.log('👤 Auth: Getting current user...');
      try {
        // Get both user and session to ensure proper authentication
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        console.log('👤 Auth: Current user result - user:', !!user, 'session:', !!session, 'userError:', !!userError, 'sessionError:', !!sessionError);

        if (userError || sessionError) {
          // Only log as error if it's not just a missing session (which is normal for logged out users)
          if (userError?.message !== 'Auth session missing!' && sessionError?.message !== 'Auth session missing!') {
            console.error('❌ Auth: Session error:', userError || sessionError);
          } else {
            console.log('ℹ️ Auth: No active session (user not logged in)');
          }
          if (!isMounted) return;                             // NEW
          setUser(null);
          setLoading(false);
          setAuthReady(true);                                  // NEW: auth system is initialized even if logged out
          return;
        }

        if (user && session) {
          console.log('✅ Auth: User and session found, user ID:', user.id);
          // Ensure the user object has all necessary properties
          const authenticatedUser = {
            ...user,
            access_token: session.access_token,
            refresh_token: session.refresh_token
          };
          if (!isMounted) return;                             // NEW
          setUser(authenticatedUser);
        } else {
          console.log('🚫 Auth: No user or session found');
          if (!isMounted) return;                             // NEW
          setUser(null);
        }
      } catch (error) {
        console.error('❌ Auth: Error getting current user:', error);
        if (!isMounted) return;                               // NEW
        setUser(null);
      } finally {
        console.log('✅ Auth: Finishing initial auth check');
        if (!isMounted) return;                               // NEW
        setLoading(false);
        setAuthReady(true);                                   // NEW: critical—unblocks your UI/data fetch gating
      }
    };

    getCurrentUser();

    console.log('👂 Auth: Setting up auth state change listener...');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔄 Auth: State change event:', event, 'session:', !!session, 'user:', !!session?.user);

        // Ensure auth is considered initialized after the first event, too
        if (!authReady) setAuthReady(true);                   // NEW: safety—should already be true from initial check

        if (event === 'SIGNED_IN' && session?.user) {
          console.log('✅ Auth: User signed in, user ID:', session.user.id);
          const authenticatedUser = {
            ...session.user,
            access_token: session.access_token,
            refresh_token: session.refresh_token
          };
          setUser(authenticatedUser);
        } else if (event === 'SIGNED_OUT') {
          console.log('🚫 Auth: User signed out');
          setUser(null);
        } else if (event === 'TOKEN_REFRESHED' && session?.user) {
          console.log('🔄 Auth: Token refreshed, updating user');
          const authenticatedUser = {
            ...session.user,
            access_token: session.access_token,
            refresh_token: session.refresh_token
          };
          setUser(authenticatedUser);
        }

        console.log('✅ Auth: Setting loading to false after state change');
        setLoading(false);
      }
    );

    return () => {
      console.log('🧹 Auth: Cleaning up auth state listener');
      isMounted = false;                                      // NEW
      subscription.unsubscribe();
    };
  }, [])                                                      // (no deps)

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
      document.cookie.split(";").forEach(function (c) {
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
    setLoading(true)
    setError(null)

    try {
      // Clear any existing session data before signing in
      await supabase.auth.signOut({ scope: 'local' })

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (signInError) {
        console.error('Sign in error:', signInError)
        throw signInError
      }

      // Verify session was established
      if (data.session && data.user) {
        console.log('Sign in successful, user ID:', data.user.id)
        // The auth state change listener will handle setting the user
        return data
      } else {
        throw new Error('Failed to establish session')
      }
    } catch (err) {
      console.error('Sign in failed:', err)
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
      setAuthReady(true)                                      // NEW: ensure UI unblocked even if something else awaits it
    }
  }

  // Sign out function with improved error handling
  const signOut = async () => {
    if (loading) return // Prevent multiple simultaneous logout attempts

    setLoading(true)
    setError(null)

    try {
      // Use signOut with scope: 'global' to ensure proper cleanup
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'global' })

      // Always clear browser storage regardless of signOut result
      clearBrowserStorage()

      if (signOutError) {
        // Handle specific error cases
        if (signOutError.message?.includes('Auth session missing')) {
          // Session already cleared, treat as success
          console.log('Session already cleared, logout successful')
          setUser(null)
          return
        }
        throw signOutError
      }

      // Explicitly set user to null to ensure immediate UI update
      setUser(null)
      console.log('Logout successful, user state cleared')

    } catch (err) {
      // Handle network errors gracefully
      if (err.name === 'AbortError' || err.message?.includes('ERR_ABORTED')) {
        // Request was aborted, but still clear local state
        console.warn('Logout request aborted, clearing local session')
        clearBrowserStorage()
        setUser(null)
      } else {
        console.error('Logout error:', err)
        // Still clear storage even on error to prevent auth conflicts
        clearBrowserStorage()
        setUser(null)
        setError(err.message)
      }
    } finally {
      setLoading(false)
      setAuthReady(true)                                      // NEW: app remains usable (shows logged-out UI)
    }
  }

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
          profile_picture: profileData.profilePicture || null,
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
        profilePicture: updatedProfile?.profile_picture || profileData.profilePicture,
        // Store additional profile data
        profile: {
          ...prev?.profile,
          name: updatedProfile?.name || profileData.name.trim(),
          profile_picture: updatedProfile?.profile_picture || profileData.profilePicture,
          updated_at: updatedProfile?.updated_at || new Date().toISOString()
        }
      }))

      console.log('Profile updated successfully:', {
        name: profileData.name.trim(),
        profilePicture: profileData.profilePicture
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
        const authenticatedUser = {
          ...user,
          access_token: session.access_token,
          refresh_token: session.refresh_token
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
      setAuthReady(true)                                      // NEW: keep ready after manual refresh
    }
  }

  // Optional helper so components can await readiness
  const waitForAuthReady = () =>
    new Promise(resolve => {                                  // NEW
      if (authReady) return resolve(true);
      const check = setInterval(() => {
        if (authReady) {
          clearInterval(check);
          resolve(true);
        }
      }, 20);
    });

  const value = {
    user,
    loading,
    error,
    authReady,                                                // NEW: expose to consumers
    waitForAuthReady,                                         // NEW (optional)
    signIn,
    signUp,
    signOut,
    updateProfile,
    refreshUser,
    clearError: () => setError(null)
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
