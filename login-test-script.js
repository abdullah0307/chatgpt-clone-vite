// Login Test Script for Supabase Authentication
// This script tests the login functionality with provided credentials

import { createClient } from '@supabase/supabase-js';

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
    persistSession: true,
    detectSessionInUrl: true
  }
});

// Test functions
async function testLogin() {
  console.log('🔐 Starting login test...');
  console.log('Email:', TEST_EMAIL);
  console.log('Password:', '*'.repeat(TEST_PASSWORD.length));
  console.log('---');

  try {
    // Clear any existing session first
    await supabase.auth.signOut({ scope: 'local' });
    console.log('✅ Cleared existing session');

    // Attempt login
    const { data, error } = await supabase.auth.signInWithPassword({
      email: TEST_EMAIL,
      password: TEST_PASSWORD
    });

    if (error) {
      console.error('❌ Login failed:', error.message);
      return false;
    }

    if (data.session && data.user) {
      console.log('✅ Login successful!');
      console.log('User ID:', data.user.id);
      console.log('Email:', data.user.email);
      console.log('Email confirmed:', data.user.email_confirmed_at ? 'Yes' : 'No');
      console.log('Session expires at:', new Date(data.session.expires_at * 1000).toLocaleString());
      
      // Test profile fetch
      await testProfileFetch(data.user.id);
      
      return true;
    } else {
      console.error('❌ Login failed: No session or user data returned');
      return false;
    }
  } catch (err) {
    console.error('❌ Login error:', err.message);
    return false;
  }
}

async function testProfileFetch(userId) {
  console.log('\n👤 Testing profile fetch...');
  
  try {
    const { data: profile, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.warn('⚠️ Profile fetch failed:', error.message);
      return null;
    }

    if (profile) {
      console.log('✅ Profile found:');
      console.log('Name:', profile.name || 'Not set');
      console.log('Theme preference:', profile.theme_preference || 'system');
      console.log('Profile picture:', profile.profile_picture_url || 'Not set');
      console.log('Created at:', new Date(profile.created_at).toLocaleString());
      console.log('Updated at:', new Date(profile.updated_at).toLocaleString());
      return profile;
    } else {
      console.warn('⚠️ No profile found for user');
      return null;
    }
  } catch (err) {
    console.error('❌ Profile fetch error:', err.message);
    return null;
  }
}

async function testLogout() {
  console.log('\n🚪 Testing logout...');
  
  try {
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    
    if (error) {
      console.error('❌ Logout failed:', error.message);
      return false;
    }
    
    console.log('✅ Logout successful');
    return true;
  } catch (err) {
    console.error('❌ Logout error:', err.message);
    return false;
  }
}

async function testConnectionHealth() {
  console.log('🏥 Testing Supabase connection health...');
  
  try {
    const { error } = await supabase
      .from('user_profiles')
      .select('count')
      .limit(1);
    
    if (error) {
      console.error('❌ Connection health check failed:', error.message);
      return false;
    }
    
    console.log('✅ Supabase connection is healthy');
    return true;
  } catch (err) {
    console.error('❌ Connection health check error:', err.message);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('🧪 Supabase Login Test Suite');
  console.log('============================\n');
  
  const results = {
    connectionHealth: false,
    login: false,
    logout: false
  };
  
  // Test 1: Connection Health
  results.connectionHealth = await testConnectionHealth();
  
  if (!results.connectionHealth) {
    console.log('\n❌ Stopping tests due to connection issues');
    return results;
  }
  
  console.log('\n---\n');
  
  // Test 2: Login
  results.login = await testLogin();
  
  if (results.login) {
    console.log('\n---\n');
    
    // Test 3: Logout
    results.logout = await testLogout();
  }
  
  // Summary
  console.log('\n📊 Test Results Summary:');
  console.log('========================');
  console.log('Connection Health:', results.connectionHealth ? '✅ PASS' : '❌ FAIL');
  console.log('Login Test:', results.login ? '✅ PASS' : '❌ FAIL');
  console.log('Logout Test:', results.logout ? '✅ PASS' : '❌ FAIL');
  
  const passedTests = Object.values(results).filter(Boolean).length;
  const totalTests = Object.keys(results).length;
  
  console.log(`\n🎯 Overall: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 All tests passed! Authentication is working correctly.');
  } else {
    console.log('⚠️ Some tests failed. Please check the error messages above.');
  }
  
  return results;
}

// Run the tests
runTests().catch(console.error);

// Export for use in other modules
export { testLogin, testProfileFetch, testLogout, testConnectionHealth, runTests };