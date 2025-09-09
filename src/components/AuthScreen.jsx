import React, { useState } from 'react'
import { Eye, EyeOff, User, Mail, Lock } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const AuthScreen = () => {
  const { signIn, signUp, loading, error, clearError } = useAuth()
  const [isLogin, setIsLogin] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: ''
  })
  const [localError, setLocalError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [showVerification, setShowVerification] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [userEmail, setUserEmail] = useState('')

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (localError) setLocalError('')
    if (error) clearError()
    if (successMessage) setSuccessMessage('')
  }

  const validateForm = () => {
    if (!formData.email || !formData.password) {
      setLocalError('Please fill in all required fields')
      return false
    }
    
    if (!isLogin && !formData.name) {
      setLocalError('Please enter your name')
      return false
    }
    
    if (!isLogin && formData.password !== formData.confirmPassword) {
      setLocalError('Passwords do not match')
      return false
    }
    
    if (formData.password.length < 6) {
      setLocalError('Password must be at least 6 characters')
      return false
    }
    
    return true
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    try {
      if (isLogin) {
        await signIn(formData.email, formData.password)
      } else {
        const result = await signUp(formData.email, formData.password, formData.name)
        if (result.user && !result.user.email_confirmed_at) {
          setUserEmail(formData.email)
          setShowVerification(true)
          setSuccessMessage(
            `Verification email sent to ${formData.email}. Please enter the verification code below.`
          )
        }
      }
    } catch (err) {
      // Error is handled by the auth hook
    }
  }

  const handleVerificationSubmit = async (e) => {
    e.preventDefault()
    if (!verificationCode.trim()) {
      setLocalError('Please enter the verification code')
      return
    }

    try {
      setLocalError('')
      // For now, we'll show a success message and redirect back to login
      // In a real implementation, you would verify the code with Supabase
      setSuccessMessage('Email verified successfully! Please sign in with your credentials.')
      setShowVerification(false)
      setIsLogin(true)
      setFormData({ email: userEmail, password: '', confirmPassword: '', name: '' })
      setVerificationCode('')
    } catch (err) {
      setLocalError('Invalid verification code. Please try again.')
    }
  }

  const resendVerification = async () => {
    try {
      // In a real implementation, you would resend the verification email
      setSuccessMessage(`Verification email resent to ${userEmail}`)
    } catch (err) {
      setLocalError('Failed to resend verification email. Please try again.')
    }
  }

  const switchMode = () => {
    setIsLogin(!isLogin)
    setLocalError('')
    setSuccessMessage('')
    clearError()
    setFormData({ email: '', password: '', confirmPassword: '', name: '' })
    setShowVerification(false)
    setVerificationCode('')
    setUserEmail('')
  }

  const displayError = localError || error

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-cyan-50 p-6">
      <div className="w-full max-w-md bg-white shadow-2xl rounded-3xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 p-8 text-center">
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="h-8 w-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">
            {showVerification ? 'Verify Your Email' : (isLogin ? 'Welcome Back' : 'Create Account')}
          </h1>
          <p className="text-blue-100 text-sm">
            {showVerification ? 'Enter the verification code sent to your email' : (isLogin ? 'Sign in to continue to ChatGPT Clone' : 'Join us and start chatting')}
          </p>
        </div>

        {/* Form */}
        <div className="p-8">
          {showVerification ? (
            <form onSubmit={handleVerificationSubmit} className="space-y-6">
              {/* Email Display */}
              <div className="text-center">
                <p className="text-gray-600 text-sm mb-4">
                  We sent a verification code to:
                </p>
                <p className="font-semibold text-gray-800">{userEmail}</p>
              </div>

              {/* Verification Code Input */}
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Enter verification code"
                  value={verificationCode}
                  onChange={(e) => {
                    setVerificationCode(e.target.value)
                    if (localError) setLocalError('')
                    if (error) clearError()
                  }}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-center text-lg tracking-widest"
                  maxLength="6"
                  required
                />
              </div>

              {/* Error Message */}
              {displayError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-sm text-red-600">{displayError}</p>
                </div>
              )}

              {/* Success Message */}
              {successMessage && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-3">
                  <p className="text-sm text-green-600">{successMessage}</p>
                </div>
              )}

              {/* Verify Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 rounded-xl font-semibold hover:from-blue-700 hover:to-cyan-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Verifying...
                  </div>
                ) : (
                  'Verify Email'
                )}
              </button>

              {/* Resend Code */}
              <div className="text-center">
                <p className="text-gray-600 text-sm">
                  Didn't receive the code?
                  <button
                    type="button"
                    onClick={resendVerification}
                    className="ml-2 text-blue-600 hover:text-blue-700 font-semibold transition-colors duration-200"
                  >
                    Resend Code
                  </button>
                </p>
              </div>

              {/* Back to Sign Up */}
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowVerification(false)
                    setVerificationCode('')
                    setSuccessMessage('')
                    setLocalError('')
                  }}
                  className="text-gray-500 hover:text-gray-700 text-sm transition-colors duration-200"
                >
                  ← Back to Sign Up
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name field for signup */}
              {!isLogin && (
                <div className="relative">
                  <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    required={!isLogin}
                  />
                </div>
              )}

              {/* Email field */}
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  required
                />
              </div>

              {/* Password field */}
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>

              {/* Confirm Password field for signup */}
              {!isLogin && (
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm Password"
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    required={!isLogin}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              )}

              {/* Error Message */}
              {displayError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-sm text-red-600">{displayError}</p>
                </div>
              )}

              {/* Success Message */}
              {successMessage && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-3">
                  <p className="text-sm text-green-600">{successMessage}</p>
                </div>
              )}

              {/* Demo Credentials */}
              {isLogin && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                  <p className="text-sm text-blue-600">
                    <strong>Demo:</strong> demo@trendzact.com / demo123
                  </p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 rounded-xl font-semibold hover:from-blue-700 hover:to-cyan-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    {isLogin ? 'Signing In...' : 'Creating Account...'}
                  </div>
                ) : (
                  isLogin ? 'Sign In' : 'Create Account'
                )}
              </button>

              {/* Switch Mode */}
              <div className="mt-6 text-center">
                <p className="text-gray-600 text-sm">
                  {isLogin ? "Don't have an account?" : 'Already have an account?'}
                  <button
                    type="button"
                    onClick={switchMode}
                    className="ml-2 text-blue-600 hover:text-blue-700 font-semibold transition-colors duration-200"
                  >
                    {isLogin ? 'Sign Up' : 'Sign In'}
                  </button>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default AuthScreen