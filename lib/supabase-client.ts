import { createClient } from '@supabase/supabase-js';

// Bolt/WebContainers: Use explicit values since process.env may not work in all contexts
// These are the same values from your .env file
const supabaseUrl = 'https://qepughxqtljorvpwustg.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFlcHVnaHhxdGxqb3J2cHd1c3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA1NDUyMjMsImV4cCI6MjA3NjEyMTIyM30.C3vcRx8ukXzssMTDCXQkUAXMJKclmYc2h1v6wgAQRQE';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: typeof window !== 'undefined',
    autoRefreshToken: typeof window !== 'undefined',
  },
});
