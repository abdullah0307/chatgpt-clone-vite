import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
})

// Add this line to fix the import error
export const auth = supabase.auth

// Enhanced Auth Service
export class AuthService {
  static async signUp(email, password, name) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name },
          // Disable email confirmation for development
          emailRedirectTo: undefined
        }
      })
      
      if (error) throw error
      
      // Create user profile and await its completion
      if (data.user) {
        try {
          // FIXED: Await profile creation and only pass valid fields
          await this.createUserProfile(data.user.id, { name })
          console.log('User profile created successfully during signup')
        } catch (profileError) {
          console.error('Failed to create user profile during signup:', profileError.message)
          // We still continue with signup even if profile creation fails
        }
      }
      
      // For development: if user exists but isn't confirmed, treat as success
      if (data.user && !data.user.email_confirmed_at) {
        console.log('User created but email not confirmed - this is normal in development')
      }
      
      return { user: data.user, session: data.session }
    } catch (error) {
      throw new Error(error.message || 'Signup failed')
    }
  }

  static async signIn(email, password) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (error) throw error
      return { user: data.user, session: data.session }
    } catch (error) {
      throw new Error(error.message || 'Login failed')
    }
  }

  static async signOut() {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } catch (error) {
      throw new Error(error.message || 'Logout failed')
    }
  }

  static async getCurrentUser() {
    try {
      const { data: { user }, error } = await supabase.auth.getUser()
      if (error) throw error
      return user
    } catch (error) {
      console.error('Error getting current user:', error)
      return null
    }
  }

  // supabase.js
  static async getUserProfile(userId) {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();           // <- safer than .single() during first run

      if (error) {
        // Undefined table => Postgres code 42P01
        if (error.code === '42P01') {
          throw new Error('Table "user_profiles" does not exist. Run the SQL migration.');
        }
        // 0 rows is fine; just return null
        if (error.code !== 'PGRST116') throw error;
      }
      return { data };
    } catch (error) {
      console.error('Error getting user profile:', error);
      return { data: null, error };
    }
  }


  static async createUserProfile(userId, profileData) {
    try {
      console.log('Creating user profile for:', userId, profileData)
      
      const { data, error } = await supabase
        .from('user_profiles')
        .insert({
          id: userId,
          ...profileData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
      
      if (error) {
        console.error('Database error creating user profile:', error)
        throw error
      }
      
      console.log('User profile created successfully:', data)
      return data
    } catch (error) {
      console.error('Error creating user profile:', error)
      throw error
    }
  }

  static onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange(callback)
  }
}

// Database helpers remain the same
export const db = {
  getUserProfile: async (userId) => {
    return await AuthService.getUserProfile(userId);
  },
  
  getUserConversations: async (userId) => {
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    return { data, error }
  },

  createConversation: async (userId, conversationData) => {
    console.log('🔄 DB: Creating conversation for user:', userId);
    
    // Ensure we have a valid session before making the request
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('❌ DB: Session error:', sessionError);
      return { data: null, error: { message: 'Session validation failed: ' + sessionError.message } };
    }
    
    if (!session || !session.user) {
      console.error('❌ DB: No active session for conversation creation');
      // Try to refresh the session once
      const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshedSession) {
        console.error('❌ DB: Session refresh failed:', refreshError);
        return { data: null, error: { message: 'No active authentication session' } };
      }
      console.log('✅ DB: Session refreshed successfully');
    }
    
    // Verify the userId matches the session user
    const currentSession = session || (await supabase.auth.getSession()).data.session;
    if (currentSession?.user?.id !== userId) {
      console.error('❌ DB: User ID mismatch - session:', currentSession?.user?.id, 'provided:', userId);
      return { data: null, error: { message: 'User authentication mismatch' } };
    }
    
    const { data, error } = await supabase
      .from('conversations')
      .insert({
        user_id: userId,
        ...conversationData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()
    
    if (error) {
      console.error('❌ DB: Error creating conversation:', error);
    } else {
      console.log('✅ DB: Conversation created successfully:', data?.id);
    }
    
    return { data, error }
  },

  updateConversation: async (conversationId, updates) => {
    console.log('🔄 DB: Updating conversation:', conversationId);
    
    // Ensure we have a valid session before making the request
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('❌ DB: Session error:', sessionError);
      return { data: null, error: { message: 'Session validation failed: ' + sessionError.message } };
    }
    
    if (!session || !session.user) {
      console.error('❌ DB: No active session for conversation update');
      return { data: null, error: { message: 'No active authentication session' } };
    }
    
    const { data, error } = await supabase
      .from('conversations')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', conversationId)
    
    if (error) {
      console.error('❌ DB: Error updating conversation:', error);
    } else {
      console.log('✅ DB: Conversation updated successfully:', conversationId);
    }
    
    return { data, error }
  },

  deleteConversation: async (conversationId) => {
    console.log('🔄 DB: Deleting conversation:', conversationId);
    
    // Ensure we have a valid session before making the request
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('❌ DB: Session error:', sessionError);
      return { error: { message: 'Session validation failed: ' + sessionError.message } };
    }
    
    if (!session || !session.user) {
      console.error('❌ DB: No active session for conversation deletion');
      return { error: { message: 'No active authentication session' } };
    }
    
    const { error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', conversationId)
    
    if (error) {
      console.error('❌ DB: Error deleting conversation:', error);
    } else {
      console.log('✅ DB: Conversation deleted successfully:', conversationId);
    }
    
    return { error }
  },

  getConversationMessages: async (conversationId) => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
    return { data, error }
  },

  createMessage: async (conversationId, messageData) => {
    console.log('🔄 DB: Creating message for conversation:', conversationId);
    
    // Ensure we have a valid session before making the request
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('❌ DB: Session error:', sessionError);
      return { data: null, error: { message: 'Session validation failed: ' + sessionError.message } };
    }
    
    if (!session || !session.user) {
      console.error('❌ DB: No active session for message creation');
      return { data: null, error: { message: 'No active authentication session' } };
    }
    
    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        ...messageData,
        created_at: new Date().toISOString()
      })
      .select()
      .single()
    
    if (error) {
      console.error('❌ DB: Error creating message:', error);
    } else {
      console.log('✅ DB: Message created successfully:', data?.id);
    }
    
    return { data, error }
  }
}

// Storage helpers for profile image management
export const storage = {
  // Upload profile image to Supabase Storage
  uploadProfileImage: async (userId, file) => {
    try {
      // Check if user is authenticated
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error('User must be authenticated to upload images');
      }

      // Validate file
      const validation = storage.validateImage(file)
      if (!validation.isValid) {
        throw new Error(validation.error)
      }

      // Compress image if needed
      const processedFile = await storage.compressImage(file)
      
      // Generate unique filename with user ID path
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}-${Date.now()}.${fileExt}`
      const filePath = `${user.id}/${fileName}`

      // Upload to Supabase Storage with proper headers
      const { data, error } = await supabase.storage
        .from('profile-images')
        .upload(filePath, processedFile, {
          cacheControl: '3600',
          upsert: true,
          contentType: processedFile.type
        })

      if (error) {
        console.error('Storage upload error:', error);
        throw new Error(`Upload failed: ${error.message}`);
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('profile-images')
        .getPublicUrl(data.path)

      return {
        success: true,
        url: publicUrl,
        path: data.path
      }
    } catch (error) {
      console.error('Error uploading profile image:', error)
      return {
        success: false,
        error: error.message
      }
    }
  },

  // Delete old profile image
  deleteProfileImage: async (imagePath) => {
    try {
      if (!imagePath) return { success: true }
      
      // Check if user is authenticated
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        console.warn('User not authenticated for image deletion');
        return { success: false, error: 'Authentication required' };
      }
      
      // Extract the file path from URL or use as-is if it's already a path
      let filePath = imagePath;
      if (imagePath.includes('/storage/v1/object/public/')) {
        // Extract path from public URL
        const urlParts = imagePath.split('/storage/v1/object/public/profile-images/');
        if (urlParts.length > 1) {
          filePath = urlParts[1];
        }
      } else if (imagePath.startsWith('profile-images/')) {
        // Remove the bucket prefix if present
        filePath = imagePath.replace('profile-images/', '');
      }
      
      // Ensure the file belongs to the current user
      if (!filePath.startsWith(user.id + '/')) {
        console.warn('User attempting to delete file not owned by them');
        return { success: false, error: 'Unauthorized file access' };
      }
      
      const { error } = await supabase.storage
        .from('profile-images')
        .remove([filePath])

      if (error) {
        console.error('Error deleting image:', error);
        return { success: false, error: error.message };
      }
      
      return { success: true }
    } catch (error) {
      console.error('Error deleting profile image:', error)
      return { success: false, error: error.message }
    }
  },

  // Validate image file
  validateImage: (file) => {
    const maxSize = 5 * 1024 * 1024 // 5MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    
    if (!file) {
      return { isValid: false, error: 'No file selected' }
    }
    
    if (!allowedTypes.includes(file.type)) {
      return { 
        isValid: false, 
        error: 'Invalid file type. Please upload JPEG, PNG, or WebP images only.' 
      }
    }
    
    if (file.size > maxSize) {
      return { 
        isValid: false, 
        error: 'File size too large. Please upload images smaller than 5MB.' 
      }
    }
    
    return { isValid: true }
  },

  // Compress image before upload
  compressImage: async (file, maxWidth = 400, quality = 0.8) => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      const img = new Image()
      
      img.onload = () => {
        // Calculate new dimensions
        const ratio = Math.min(maxWidth / img.width, maxWidth / img.height)
        const newWidth = img.width * ratio
        const newHeight = img.height * ratio
        
        // Set canvas dimensions
        canvas.width = newWidth
        canvas.height = newHeight
        
        // Draw and compress
        ctx.drawImage(img, 0, 0, newWidth, newHeight)
        
        canvas.toBlob(
          (blob) => {
            resolve(new File([blob], file.name, {
              type: file.type,
              lastModified: Date.now()
            }))
          },
          file.type,
          quality
        )
      }
      
      img.src = URL.createObjectURL(file)
    })
  },

  // Get public URL for stored image
  getPublicUrl: (path) => {
    const { data } = supabase.storage
      .from('profile-images')
      .getPublicUrl(path)
    return data.publicUrl
  }
}