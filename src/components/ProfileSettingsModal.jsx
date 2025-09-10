import React, { useState } from 'react';
import { X, User, Camera, Save, Upload, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import { storage } from '../supabase';

const ProfileSettingsModal = ({ isOpen, onClose }) => {
  const { user, updateProfile, refreshUser, loading } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    profilePicture: user?.profile_picture_url || ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear messages when user starts typing
    if (error) setError('');
    if (success) setSuccess('');
  };

  const validateForm = () => {
    const errors = [];
    
    if (!formData.name.trim()) {
      errors.push('Display name is required');
    } else if (formData.name.trim().length < 2) {
      errors.push('Display name must be at least 2 characters long');
    } else if (formData.name.trim().length > 50) {
      errors.push('Display name must be less than 50 characters');
    } else if (!/^[a-zA-Z0-9\s._-]+$/.test(formData.name.trim())) {
      errors.push('Display name can only contain letters, numbers, spaces, dots, underscores, and hyphens');
    }
    
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate form
    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setError(validationErrors.join('. '));
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await updateProfile({
        name: formData.name.trim(),
        profile_picture_url: formData.profilePicture.trim()
      });
      
      // Refresh user data to update UI immediately
      await refreshUser();
      
      setSuccess('Profile updated successfully!');
      setTimeout(() => {
        setSuccess('');
        onClose();
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Clear previous messages
    setError('');
    setSuccess('');
    
    // Validate file before upload
    const validation = storage.validateImage(file);
    if (!validation.isValid) {
      setError(validation.error);
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 100);

      // Delete old profile image if exists
      if (user?.profile_picture_url && user.profile_picture_url.includes('profile-images/')) {
        await storage.deleteProfileImage(user.profile_picture_url);
      }

      // Upload new image
      const uploadResult = await storage.uploadProfileImage(user.id, file);
      
      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!uploadResult.success) {
        throw new Error(uploadResult.error);
      }

      // Update form data with new image URL
      setFormData(prev => ({
        ...prev,
        profilePicture: uploadResult.url
      }));

      setSuccess('Image uploaded successfully! Don\'t forget to save your changes.');
      
      // Reset progress after a delay
      setTimeout(() => {
        setUploadProgress(0);
      }, 1000);

    } catch (err) {
      console.error('Upload error:', err);
      
      // Provide specific error messages for common issues
      let errorMessage = 'Failed to upload image';
      if (err.message.includes('row-level security policy')) {
        errorMessage = 'Storage permissions not configured. Please check the Supabase setup guide.';
      } else if (err.message.includes('Authentication required')) {
        errorMessage = 'Please log in again to upload images.';
      } else if (err.message.includes('File too large')) {
        errorMessage = 'Image file is too large. Please use an image under 5MB.';
      } else if (err.message.includes('Invalid file type')) {
        errorMessage = 'Please use a valid image format (JPEG, PNG, or WebP).';
      } else {
        errorMessage = `Upload failed: ${err.message}`;
      }
      
      setError(errorMessage);
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
            <User className="h-5 w-5" />
            Profile Settings
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Profile Picture Section */}
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700">
              Profile Picture
            </label>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-lg">
                {formData.profilePicture ? (
                  <img
                    src={formData.profilePicture}
                    alt="Profile"
                    className="w-full h-full rounded-full object-cover"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                ) : (
                  user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'
                )}
              </div>
              <div className="flex-1 space-y-2">
                <input
                  type="url"
                  name="profilePicture"
                  value={formData.profilePicture}
                  onChange={handleInputChange}
                  placeholder="Enter image URL"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="profile-upload"
                      disabled={isUploading || isSubmitting}
                    />
                    <label
                      htmlFor="profile-upload"
                      className={`flex items-center gap-1 px-3 py-1 text-xs rounded cursor-pointer transition-colors ${
                        isUploading || isSubmitting
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                      }`}
                    >
                      {isUploading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Camera className="h-3 w-3" />
                      )}
                      {isUploading ? 'Uploading...' : 'Upload'}
                    </label>
                    <span className="text-xs text-gray-500">or use URL above</span>
                  </div>
                  
                  {/* Upload Progress Bar */}
                  {isUploading && uploadProgress > 0 && (
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div 
                        className="bg-blue-600 h-1.5 rounded-full transition-all duration-300 ease-out"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                    </div>
                  )}
                  
                  {/* File Requirements */}
                  <p className="text-xs text-gray-400">
                    Max 5MB • JPEG, PNG, WebP • Recommended: 400x400px
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Name Section */}
          <div className="space-y-2">
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">
              Display Name
            </label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter your display name"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          {/* Error/Success Messages */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}
          {success && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md">
              <p className="text-sm text-green-600">{success}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || loading || isUploading}
              className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileSettingsModal;