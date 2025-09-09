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
    console.log('🔐 Auth useEffect: Initializing auth state...');
    
    // Get current user on mount
    const getCurrentUser = async () => {
      try {
        console.log('🔐 Auth: Setting loading to true, getting current user...');
        setLoading(true)
        
        const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser()
        console.log('🔐 Auth: getUser result - user:', !!currentUser, 'error:', !!userError);
        
        // Handle session missing error gracefully - this is normal when not logged in
        if (userError && userError.message?.includes('Auth session missing')) {
          console.log('🔐 Auth: Session missing (normal when not logged in)');
          setUser(null)
          setError(null) // Clear any previous errors
          return
        }
        
        if (userError) throw userError
        
        if (currentUser) {
          console.log('🔐 Auth: Current user found, fetching profile for:', currentUser.id);
          // Get user profile if user exists
          const { data: profile, error: profileError } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', currentUser.id)
            .maybeSingle()
          
          console.log('🔐 Auth: Profile fetch result - profile:', !!profile, 'error:', !!profileError);
          
          setUser({
            id: currentUser.id,
            email: currentUser.email,
            name: profile?.name || currentUser.user_metadata?.name || 'User',
            emailConfirmed: !!currentUser.email_confirmed_at
          })
          console.log('🔐 Auth: User set in state');
        } else {
          console.log('🔐 Auth: No current user found');
          setUser(null)
        }
        
        setError(null) // Clear any previous errors on successful operation
        console.log('🔐 Auth: getCurrentUser completed successfully');
      } catch (err) {
        console.error('🔐 Auth: Error getting current user:', err)
        setError(err.message)
        setUser(null) // Ensure user is null on error
      } finally {
        console.log('🔐 Auth: Setting loading to false');
        setLoading(false)
      }
    }
    
    getCurrentUser()
    
    // Set up auth state change listener
    console.log('🔐 Auth: Setting up auth state change listener');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔐 Auth: State change event:', event, 'session:', !!session);
        setLoading(true)
        
        try {
          if (event === 'SIGNED_IN' && session?.user) {
            // Get user profile when signed in
            const { data: profile } = await supabase
              .from('user_profiles')
              .select('*')
              .eq('id', session.user.id)
              .maybeSingle()
            
            setUser({
              id: session.user.id,
              email: session.user.email,
              name: profile?.name || session.user.user_metadata?.name || 'User',
              emailConfirmed: !!session.user.email_confirmed_at
            })
          } else if (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED' && !session) {
            setUser(null)
          }
          
          setError(null)
        } catch (err) {
          // Handle auth session errors gracefully
          if (err.message?.includes('Auth session missing')) {
            setUser(null)
            setError(null)
          } else {
            console.error('Auth state change error:', err)
            setError(err.message)
            setUser(null)
          }
        } finally {
          setLoading(false)
        }
      }
    )
    
    // Cleanup subscription on unmount
    return () => {
      subscription?.unsubscribe()
    }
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