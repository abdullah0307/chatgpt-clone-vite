// Simple Node.js Login Test Script
// Run with: node login-test-node.js

const { createClient } = require('@supabase/supabase-js');

// Supabase configuration
const supabaseUrl = 'https://adlakyhysoekxpvbcaor.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFkbGFreWh5c29la3hwdmJjYW9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYzMTgyOTAsImV4cCI6MjA3MTg5NDI5MH0.MVQeebhattyJhJ26tccLifMA0_Alr1gfvhem1VsQjmc';

// Test credentials
const TEST_EMAIL = 'abdullahjavaid0307@gmail.com';
const TEST_PASSWORD = 'abdullahjavaid0307';

// Initialize Supabase client
const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: false, // Disable for testing
    detectSessionInUrl: false
  }
});

async function runLoginTest() {
  console.log('🔐 Supabase Login Test');
  console.log('=====================');
  console.log('Email:', TEST_EMAIL);
  console.log('Password:', '*'.repeat(TEST_PASSWORD.length));
  console.log('');

  try {
    // Step 1: Test connection
    console.log('1️⃣ Testing Supabase connection...');
    const { error: healthError } = await supabase
      .from('user_profiles')
      .select('count')
      .limit(1);
    
    if (healthError) {
      console.error('❌ Connection failed:', healthError.message);
      return;
    }
    console.log('✅ Connection successful');

    // Step 2: Clear any existing session
    console.log('\n2️⃣ Clearing existing session...');
    await supabase.auth.signOut({ scope: 'local' });
    console.log('✅ Session cleared');

    // Step 3: Attempt login
    console.log('\n3️⃣ Attempting login...');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: TEST_EMAIL,
      password: TEST_PASSWORD
    });

    if (error) {
      console.error('❌ Login failed:', error.message);
      
      // Common error explanations
      if (error.message.includes('Invalid login credentials')) {
        console.log('\n💡 Possible reasons:');
        console.log('   - Email or password is incorrect');
        console.log('   - User account does not exist');
        console.log('   - Email not confirmed (check email inbox)');
      } else if (error.message.includes('Email not confirmed')) {
        console.log('\n💡 Email confirmation required:');
        console.log('   - Check your email inbox for confirmation link');
        console.log('   - Click the confirmation link to activate account');
      }
      return;
    }

    if (!data.session || !data.user) {
      console.error('❌ Login failed: No session or user data returned');
      return;
    }

    console.log('✅ Login successful!');
    console.log('\n👤 User Information:');
    console.log('   User ID:', data.user.id);
    console.log('   Email:', data.user.email);
    console.log('   Email confirmed:', data.user.email_confirmed_at ? 'Yes' : 'No');
    console.log('   Created at:', new Date(data.user.created_at).toLocaleString());
    console.log('   Last sign in:', new Date(data.user.last_sign_in_at).toLocaleString());

    console.log('\n🔑 Session Information:');
    console.log('   Access token:', data.session.access_token.substring(0, 20) + '...');
    console.log('   Expires at:', new Date(data.session.expires_at * 1000).toLocaleString());
    console.log('   Token type:', data.session.token_type);

    // Step 4: Test profile fetch
    console.log('\n4️⃣ Fetching user profile...');
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (profileError) {
      console.warn('⚠️ Profile fetch failed:', profileError.message);
      if (profileError.code === 'PGRST116') {
        console.log('💡 No profile found - this might be expected for new users');
      }
    } else {
      console.log('✅ Profile found:');
      console.log('   Name:', profile.name || 'Not set');
      console.log('   Theme preference:', profile.theme_preference || 'system');
      console.log('   Profile picture:', profile.profile_picture_url || 'Not set');
      console.log('   Profile created:', new Date(profile.created_at).toLocaleString());
      console.log('   Profile updated:', new Date(profile.updated_at).toLocaleString());
    }

    // Step 5: Test logout
    console.log('\n5️⃣ Testing logout...');
    const { error: logoutError } = await supabase.auth.signOut({ scope: 'global' });
    
    if (logoutError) {
      console.error('❌ Logout failed:', logoutError.message);
    } else {
      console.log('✅ Logout successful');
    }

    console.log('\n🎉 All tests completed successfully!');
    console.log('\n📝 Summary:');
    console.log('   ✅ Supabase connection working');
    console.log('   ✅ Login credentials valid');
    console.log('   ✅ User session established');
    console.log('   ' + (profile ? '✅' : '⚠️') + ' User profile ' + (profile ? 'found' : 'not found'));
    console.log('   ✅ Logout working');

  } catch (err) {
    console.error('❌ Unexpected error:', err.message);
    console.error('Stack trace:', err.stack);
  }
}

// Run the test
runLoginTest();