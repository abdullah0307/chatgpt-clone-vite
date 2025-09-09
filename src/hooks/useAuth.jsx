import { useState, useEffect, createContext, useContext } from 'react'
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
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Initialize auth state and set up listener
  useEffect(() => {
    console.log('🔧 Auth useEffect: Initializing auth state...');
    setLoading(true);
    
    const getCurrentUser = async () => {
      console.log('👤 Auth: Getting current user...');
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        console.log('👤 Auth: Current user result - user:', !!user, 'error:', !!error);
        
        if (error) {
          console.error('❌ Auth: Session error:', error);
          setUser(null);
          setLoading(false);
          return;
        }
        
        if (user) {
          console.log('✅ Auth: User found, setting user directly without profile fetch');
          // Set user directly without profile fetch to avoid blocking
          setUser(user);
        } else {
          console.log('🚫 Auth: No user found');
          setUser(null);
        }
      } catch (error) {
        console.error('❌ Auth: Error getting current user:', error);
        setUser(null);
      } finally {
        console.log('✅ Auth: Setting loading to false');
        setLoading(false);
      }
    };
    
    getCurrentUser();
    
    console.log('👂 Auth: Setting up auth state change listener...');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔄 Auth: State change event:', event, 'session:', !!session);
        
        if (event === 'SIGNED_IN' && session?.user) {
          console.log('✅ Auth: User signed in');
          setUser(session.user);
        } else if (event === 'SIGNED_OUT') {
          console.log('🚫 Auth: User signed out');
          setUser(null);
        }
        
        console.log('✅ Auth: Setting loading to false after state change');
        setLoading(false);
      }
    );
    
    return () => {
      console.log('🧹 Auth: Cleaning up auth state listener');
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
    setLoading(true)
    setError(null)
    
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (signInError) throw signInError
      
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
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
      if (signOutError) {
        // Handle specific error cases
        if (signOutError.message?.includes('Auth session missing')) {
          // Session already cleared, treat as success
          setUser(null)
          return
        }
        throw signOutError
      }
      // User will be set to null by the auth state change listener
    } catch (err) {
      // Handle network errors gracefully
      if (err.name === 'AbortError' || err.message?.includes('ERR_ABORTED')) {
        // Request was aborted, but still clear local state
        console.warn('Logout request aborted, clearing local session')
        setUser(null)
      } else {
        console.error('Logout error:', err)
        setError(err.message)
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
      
      // Update user_profiles table
      const { error: updateError } = await supabase
        .from('user_profiles')
        .upsert({
          id: currentUser.id,
          name: profileData.name,
          profile_picture: profileData.profilePicture || null,
          updated_at: new Date().toISOString()
        })
      
      if (updateError) throw updateError
      
      // Update local user state
      setUser(prev => ({
        ...prev,
        name: profileData.name,
        profilePicture: profileData.profilePicture
      }))
      
      return { success: true }
    } catch (err) {
      console.error('Error updating profile:', err)
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const value = {
    user,
    loading,
    error,
    signIn,
    signUp,
    signOut,
    updateProfile,
    clearError: () => setError(null)
  }
  
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}