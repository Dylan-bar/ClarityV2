import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

interface ConversionRate {
  program_name: string;
  program_type: 'credit_card_rewards' | 'airline_miles' | 'hotel_points' | 'cashback';
  issuer?: string;
  min_cents_per_point: number;
  max_cents_per_point: number;
  default_cents_per_point: number;
  notes?: string;
}

const conversionRates: ConversionRate[] = [
  // Cashback (special entry for consistency)
  {
    program_name: 'Cashback',
    program_type: 'cashback',
    min_cents_per_point: 1.0,
    max_cents_per_point: 1.0,
    default_cents_per_point: 1.0,
    notes: 'Direct 1:1 cashback conversion'
  },

  // Credit Card Rewards Programs
  {
    program_name: 'American Express Membership Rewards',
    program_type: 'credit_card_rewards',
    issuer: 'American Express',
    min_cents_per_point: 0.4,
    max_cents_per_point: 2.0,
    default_cents_per_point: 1.2,
    notes: 'Transferable to airline and hotel partners'
  },
  {
    program_name: 'Bilt Rewards',
    program_type: 'credit_card_rewards',
    issuer: 'Wells Fargo',
    min_cents_per_point: 0.6,
    max_cents_per_point: 2.2,
    default_cents_per_point: 1.4,
    notes: 'Transferable points with rent earning capability'
  },
  {
    program_name: 'Capital One Miles',
    program_type: 'credit_card_rewards',
    issuer: 'Capital One',
    min_cents_per_point: 0.5,
    max_cents_per_point: 2.0,
    default_cents_per_point: 1.25,
    notes: 'Transferable to airline partners'
  },
  {
    program_name: 'Chase Ultimate Rewards',
    program_type: 'credit_card_rewards',
    issuer: 'Chase',
    min_cents_per_point: 0.6,
    max_cents_per_point: 2.1,
    default_cents_per_point: 1.35,
    notes: 'Transferable to airline and hotel partners'
  },
  {
    program_name: 'Citi ThankYou Points',
    program_type: 'credit_card_rewards',
    issuer: 'Citi',
    min_cents_per_point: 0.5,
    max_cents_per_point: 2.0,
    default_cents_per_point: 1.25,
    notes: 'Transferable to airline partners'
  },

  // Airline Programs
  {
    program_name: 'Alaska Mileage Plan',
    program_type: 'airline_miles',
    issuer: 'Alaska Airlines',
    min_cents_per_point: 1.5,
    max_cents_per_point: 1.5,
    default_cents_per_point: 1.5,
    notes: 'Fixed value from screenshot'
  },
  {
    program_name: 'American AAdvantage',
    program_type: 'airline_miles',
    issuer: 'American Airlines',
    min_cents_per_point: 0.6,
    max_cents_per_point: 2.0,
    default_cents_per_point: 1.3,
    notes: 'American Airlines loyalty program'
  },
  {
    program_name: 'Delta SkyMiles',
    program_type: 'airline_miles',
    issuer: 'Delta Air Lines',
    min_cents_per_point: 0.41,
    max_cents_per_point: 1.3,
    default_cents_per_point: 0.855,
    notes: 'Delta Airlines loyalty program'
  },
  {
    program_name: 'Spirit Free Spirit',
    program_type: 'airline_miles',
    issuer: 'Spirit Airlines',
    min_cents_per_point: 1.0,
    max_cents_per_point: 1.0,
    default_cents_per_point: 1.0,
    notes: 'Fixed value from screenshot'
  },
  {
    program_name: 'Frontier Miles',
    program_type: 'airline_miles',
    issuer: 'Frontier Airlines',
    min_cents_per_point: 1.0,
    max_cents_per_point: 1.0,
    default_cents_per_point: 1.0,
    notes: 'Fixed value from screenshot'
  },
  {
    program_name: 'JetBlue TrueBlue',
    program_type: 'airline_miles',
    issuer: 'JetBlue Airways',
    min_cents_per_point: 0.75,
    max_cents_per_point: 1.5,
    default_cents_per_point: 1.125,
    notes: 'JetBlue loyalty program'
  },
  {
    program_name: 'Southwest Rapid Rewards',
    program_type: 'airline_miles',
    issuer: 'Southwest Airlines',
    min_cents_per_point: 0.25,
    max_cents_per_point: 1.3,
    default_cents_per_point: 0.775,
    notes: 'Southwest Airlines loyalty program'
  },
  {
    program_name: 'United MileagePlus',
    program_type: 'airline_miles',
    issuer: 'United Airlines',
    min_cents_per_point: 0.3,
    max_cents_per_point: 2.0,
    default_cents_per_point: 1.15,
    notes: 'United Airlines loyalty program'
  },
  {
    program_name: 'Allegiant Allways Rewards',
    program_type: 'airline_miles',
    issuer: 'Allegiant Air',
    min_cents_per_point: 1.0,
    max_cents_per_point: 1.0,
    default_cents_per_point: 1.0,
    notes: 'Fixed value from screenshot'
  },

  // Hotel Programs
  {
    program_name: 'Best Western Rewards',
    program_type: 'hotel_points',
    issuer: 'Best Western',
    min_cents_per_point: 0.313,
    max_cents_per_point: 0.5,
    default_cents_per_point: 0.4065,
    notes: 'Best Western hotel loyalty program'
  },
  {
    program_name: 'Choice Privileges',
    program_type: 'hotel_points',
    issuer: 'Choice Hotels',
    min_cents_per_point: 0.2,
    max_cents_per_point: 0.6,
    default_cents_per_point: 0.4,
    notes: 'Choice Hotels loyalty program'
  },
  {
    program_name: 'Hilton Honors',
    program_type: 'hotel_points',
    issuer: 'Hilton',
    min_cents_per_point: 0.2,
    max_cents_per_point: 1.0,
    default_cents_per_point: 0.6,
    notes: 'Hilton hotel loyalty program'
  },
  {
    program_name: 'World of Hyatt',
    program_type: 'hotel_points',
    issuer: 'Hyatt',
    min_cents_per_point: 1.0,
    max_cents_per_point: 2.2,
    default_cents_per_point: 1.6,
    notes: 'Hyatt hotel loyalty program - high value'
  },
  {
    program_name: 'IHG One Rewards',
    program_type: 'hotel_points',
    issuer: 'IHG',
    min_cents_per_point: 0.19,
    max_cents_per_point: 0.7,
    default_cents_per_point: 0.445,
    notes: 'IHG hotel loyalty program'
  },
  {
    program_name: 'Marriott Bonvoy',
    program_type: 'hotel_points',
    issuer: 'Marriott',
    min_cents_per_point: 0.2,
    max_cents_per_point: 1.5,
    default_cents_per_point: 0.85,
    notes: 'Marriott hotel loyalty program'
  },
  {
    program_name: 'Wyndham Rewards',
    program_type: 'hotel_points',
    issuer: 'Wyndham',
    min_cents_per_point: 0.2,
    max_cents_per_point: 1.0,
    default_cents_per_point: 0.6,
    notes: 'Wyndham hotel loyalty program'
  }
];

async function populateConversionRates() {
  console.log('Starting to populate conversion rates...\n');

  for (const rate of conversionRates) {
    console.log(`Inserting: ${rate.program_name}`);

    const { data, error } = await supabase
      .from('reward_conversion_rates')
      .upsert(rate, {
        onConflict: 'program_name',
        ignoreDuplicates: false
      })
      .select();

    if (error) {
      console.error(`Error inserting ${rate.program_name}:`, error);
    } else {
      console.log(`✓ Successfully inserted ${rate.program_name}`);
    }
  }

  console.log('\n✅ Finished populating conversion rates!');

  // Verify the data
  const { data: allRates, error: fetchError } = await supabase
    .from('reward_conversion_rates')
    .select('*')
    .order('program_type, program_name');

  if (fetchError) {
    console.error('Error fetching rates:', fetchError);
  } else {
    console.log(`\nTotal rates in database: ${allRates?.length}`);
    console.log('\nAll programs:');
    allRates?.forEach(rate => {
      console.log(`  - ${rate.program_name} (${rate.program_type}): ${rate.default_cents_per_point} cpp`);
    });
  }
}

populateConversionRates().catch(console.error);
