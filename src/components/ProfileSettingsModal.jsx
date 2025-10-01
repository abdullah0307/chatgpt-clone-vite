import React, { useEffect, useState } from 'react';
import { X, User, Camera, Save, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import { storage } from '../supabase';

const ProfileSettingsModal = ({ isOpen, onClose }) => {
  const { user, updateProfile, refreshUser, loading } = useAuth();

  // Use the same field names as your context/DB mapping:
  // user.name and user.profilePicture
  const [formData, setFormData] = useState({
    name: user?.name || '',
    profilePicture: user?.profilePicture || '',
  });
  const displayName = user?.name || 'User';
  const avatarUrl = user?.profilePicture || null;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  // Keep form in sync when the modal opens or user changes
  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: user?.name || '',
        profilePicture: user?.profilePicture || '',
      });
      setError('');
      setSuccess('');
      setUploadProgress(0);
      setIsSubmitting(false);
      setIsUploading(false);
    }
  }, [isOpen, user]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError('');
    if (success) setSuccess('');
  };

  const validateForm = () => {
    const errs = [];
    const n = formData.name.trim();

    if (!n) errs.push('Display name is required');
    else if (n.length < 2) errs.push('Display name must be at least 2 characters long');
    else if (n.length > 50) errs.push('Display name must be less than 50 characters');
    else if (!/^[a-zA-Z0-9\s._-]+$/.test(n)) {
      errs.push('Display name can only contain letters, numbers, spaces, dots, underscores, and hyphens');
    }

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setError(validationErrors.join('. '));
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      // IMPORTANT: pass `profilePicture`, not `profile_picture_url`
      await updateProfile({
        name: formData.name.trim(),
        profilePicture: formData.profilePicture.trim(),
      });

      // Refresh user to reflect latest DB values in UI
      await refreshUser();

      setSuccess('Profile updated successfully!');
      setTimeout(() => {
        setSuccess('');
        onClose();
      }, 1200);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSuccess('');

    const validation = storage.validateImage(file);
    if (!validation.isValid) {
      setError(validation.error);
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Fake progress while uploading
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 100);

      // If user already has a profile image, delete it first
      if (formData.profilePicture) {
        await storage.deleteProfileImage(formData.profilePicture);
      }

      // Upload new image to "profile-pictures" bucket
      const upload = await storage.uploadProfileImage(user.id, file);

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!upload.success) {
        throw new Error(upload.error);
      }

      // Save new public URL locally; user still needs to "Save Changes"
      setFormData((prev) => ({
        ...prev,
        profilePicture: upload.url,
      }));

      setSuccess("Image uploaded successfully! Don't forget to save your changes.");

      // Reset the progress bar after a moment
      setTimeout(() => setUploadProgress(0), 1000);
    } catch (err) {
      console.error('Upload error:', err);
      let message = 'Failed to upload image';
      if (err.message?.toLowerCase().includes('row-level security')) {
        message = 'Storage permissions not configured. Please check the Supabase storage policies.';
      } else if (err.message?.toLowerCase().includes('authentication')) {
        message = 'Please log in again to upload images.';
      } else if (err.message?.toLowerCase().includes('too large')) {
        message = 'Image file is too large. Please use an image under 5MB.';
      } else if (err.message?.toLowerCase().includes('invalid file type')) {
        message = 'Please upload JPEG, PNG, or WebP.';
      } else {
        message = `Upload failed: ${err.message}`;
      }
      setError(message);
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-300">
          <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <User className="h-5 w-5 text-gray-600" />
            Profile Settings
          </h2>
          <button
            onClick={onClose}
            className="text-gray-600 hover:text-gray-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Profile Picture */}
          <div className="space-y-4">
            <label className="block text-base font-medium text-gray-700">
              Profile Picture
            </label>

            <div className="flex items-center gap-4">
              <div className="w-20 h-20 bg-gray-300 rounded-full flex items-center justify-center text-gray-800 font-semibold text-xl overflow-hidden">
                {formData.profilePicture ? (
                  <img
                    src={formData.profilePicture}
                    alt="Profile"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      // Hide broken image and show initial instead
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  (formData.name?.charAt(0) ||
                    user?.email?.charAt(0) ||
                    'U'
                  ).toUpperCase()
                )}
              </div>

              <div className="flex-1 space-y-3">
                <input
                  type="url"
                  name="profilePicture"
                  value={formData.profilePicture}
                  onChange={handleInputChange}
                  placeholder="Enter image URL"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-transparent text-gray-800"
                />

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      id="profile-upload"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                      disabled={isUploading || isSubmitting}
                    />
                    <label
                      htmlFor="profile-upload"
                      className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded cursor-pointer transition-colors ${isUploading || isSubmitting
                          ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                          : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        }`}
                    >
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-gray-600" />
                      ) : (
                        <Camera className="h-4 w-4 text-gray-600" />
                      )}
                      {isUploading ? 'Uploading...' : 'Upload'}
                    </label>
                    <span className="text-sm text-gray-500">or use URL above</span>
                  </div>

                  {isUploading && uploadProgress > 0 && (
                    <div className="w-full bg-gray-300 rounded-full h-2">
                      <div
                        className="bg-gray-400 h-2 rounded-full transition-all duration-300 ease-out"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  )}

                  <p className="text-sm text-gray-500">
                    Max 5MB • JPEG, PNG, WebP • Recommended: 400×400px
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Name */}
          <div className="space-y-2">
            <label htmlFor="name" className="block text-base font-medium text-gray-700">
              Display Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter your display name"
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-transparent text-gray-800"
              required
            />
          </div>

          {/* Messages */}
          {error && (
            <div className="p-3 bg-gray-100 border border-gray-300 rounded-md">
              <p className="text-sm text-gray-700">{error}</p>
            </div>
          )}
          {success && (
            <div className="p-3 bg-gray-100 border border-gray-300 rounded-md">
              <p className="text-sm text-gray-600">{success}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-5 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || loading || isUploading}
              className="flex-1 px-5 py-2.5 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-md transition-colors shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save className="h-5 w-5 text-gray-600" />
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
