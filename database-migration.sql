-- Add theme_preference column to user_profiles table
-- Run this SQL in your Supabase SQL Editor

-- Add the theme_preference column to user_profiles table
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS theme_preference VARCHAR(20) DEFAULT 'system';

-- Add a check constraint to ensure only valid theme values
ALTER TABLE user_profiles 
ADD CONSTRAINT check_theme_preference 
CHECK (theme_preference IN ('light', 'dark', 'system'));

-- Update existing users to have the default theme preference
UPDATE user_profiles 
SET theme_preference = 'system' 
WHERE theme_preference IS NULL;

-- Verify the column was added successfully
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'user_profiles' AND column_name = 'theme_preference';