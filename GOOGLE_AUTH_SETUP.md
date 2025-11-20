# Google OAuth Setup Guide

## Setting up Google OAuth in Supabase

To enable Google sign-in, you need to configure OAuth in your Supabase dashboard:

### 1. Get Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services** > **Credentials**
4. Click **Create Credentials** > **OAuth client ID**
5. Select **Web application** as the application type
6. Add the following **Authorized JavaScript origins**:
   - Your app URL (e.g., `https://yourdomain.com`)
   - `https://qepughxqtljorvpwustg.supabase.co`
7. Add the following **Authorized redirect URIs** (COPY THESE EXACTLY):
   - `https://qepughxqtljorvpwustg.supabase.co/auth/v1/callback`
   - `https://yourdomain.com/auth/callback` (replace with your actual domain)
8. Copy the **Client ID** and **Client Secret**

**CRITICAL STEPS TO FIX "REFUSED TO CONNECT" ERROR:**

The error happens because Google Console needs BOTH URLs:
1. The Supabase callback URL (for OAuth handshake)
2. Your app's callback URL (for final redirect)

**Example if your app is at `https://myapp.vercel.app`:**
- Authorized redirect URIs must include:
  - `https://qepughxqtljorvpwustg.supabase.co/auth/v1/callback`
  - `https://myapp.vercel.app/auth/callback`

**Common mistakes:**
- ❌ Only adding the Supabase URL
- ❌ Forgetting to add `/auth/callback` to your app URL
- ❌ Using `http://` instead of `https://` for production

### 2. Configure Supabase

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project: **qepughxqtljorvpwustg**
3. Navigate to **Authentication** > **Providers**
4. Find **Google** in the list and enable it
5. Enter your **Client ID** and **Client Secret** from Google
6. Save the changes

### 3. Test the Setup

1. Open your deployed app in a browser
2. Click on the profile button in the top left
3. Click "Sign In" in the sidebar
4. Click "Login with Google"
5. You should be redirected to Google's sign-in page
6. After authentication, you'll be redirected back to your app

**Troubleshooting "Refused to Connect" Error:**
- Make sure your actual app URL (e.g., `https://yourdomain.com`) is added to Google Console's authorized redirect URIs
- Check that BOTH the Supabase callback URL AND your app URL are listed
- Wait a few minutes after adding URLs to Google Console for changes to take effect
- Clear your browser cache if the issue persists

## Features Implemented

### Account Infrastructure

✅ **Google OAuth Sign-In**
- One-click sign-in with Google account
- Automatic profile creation with Google info
- Profile picture from Google account

✅ **Persistent Sessions**
- Users stay signed in across page refreshes
- Sessions persist until user explicitly signs out
- Automatic session refresh

✅ **Profile Button**
- Fixed position in top left corner
- Shows user's initials or profile picture when signed in
- Shows generic user icon when signed out
- Opens account sidebar on click

✅ **Account Sidebar**
- Slides out from the left side
- Shows user profile information when signed in
- Shows sign-in options when signed out
- Menu items for:
  - My Cards (coming soon)
  - Saved Cards
  - Profile Settings
  - Preferences
- Sign out button at the bottom

✅ **No Sign-Up Wall**
- Users can browse and search cards without signing in
- Sign-up prompts only appear when trying to save a card
- Seamless experience for anonymous users

✅ **Email/Password Authentication**
- Traditional email/password sign-up still available
- Password requirements: minimum 6 characters
- Error handling for common issues
- Easy switching between login and signup forms

## User Flow

1. **First Visit (Anonymous)**
   - User lands on search page
   - Profile button shows generic icon
   - User can search and view cards freely
   - No authentication required

2. **Saving a Card (Triggers Auth)**
   - User clicks "Save this card for later"
   - Sign-up modal appears
   - User can choose Google or email/password
   - After sign-up, card is saved to their account

3. **Returning User**
   - Profile button shows user's initials/photo
   - Click profile button to open sidebar
   - View account info and settings
   - Access saved cards and preferences

4. **Account Management**
   - Open sidebar from profile button
   - View email and profile info
   - Navigate to different sections
   - Sign out when done

## Technical Details

### Authentication State Management
- Global auth context using React Context API
- Automatic session refresh via Supabase
- Persists across page reloads
- Clean separation of authenticated vs anonymous state

### Security
- All auth handled by Supabase
- Secure OAuth flow with PKCE
- No passwords stored in app
- Row Level Security (RLS) enforced in database

### Components
- `AuthProvider` - Global auth state management
- `ProfileButton` - Top-left profile trigger
- `AccountSidebar` - Sliding account panel
- `LoginForm` - Email/password + Google login
- `SignupForm` - Registration with Google option
