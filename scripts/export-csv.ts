process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://qepughxqtljorvpwustg.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFlcHVnaHhxdGxqb3J2cHd1c3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA1NDUyMjMsImV4cCI6MjA3NjEyMTIyM30.C3vcRx8ukXzssMTDCXQkUAXMJKclmYc2h1v6wgAQRQE';

import { supabase } from '../lib/supabase-client';
import * as fs from 'fs';

async function exportToCSV() {
  const { data, error } = await supabase
    .from('cached_cards')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching data:', error);
    return;
  }

  if (!data || data.length === 0) {
    console.log('No data found');
    return;
  }

  // Get column headers
  const headers = Object.keys(data[0]);
  
  // Create CSV content
  let csv = headers.join(',') + '\n';
  
  data.forEach(row => {
    const values = headers.map(header => {
      const value = row[header];
      if (value === null || value === undefined) return '';
      
      // Handle arrays and objects
      if (typeof value === 'object') {
        return '"' + JSON.stringify(value).replace(/"/g, '""') + '"';
      }
      
      // Handle strings with commas or quotes
      const stringValue = String(value);
      if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
        return '"' + stringValue.replace(/"/g, '""') + '"';
      }
      
      return stringValue;
    });
    csv += values.join(',') + '\n';
  });

  // Write to file
  fs.writeFileSync('./cached_cards.csv', csv);
  console.log(`✅ Exported ${data.length} cards to cached_cards.csv`);
}

exportToCSV();
