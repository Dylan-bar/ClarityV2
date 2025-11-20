import { supabase } from '../lib/supabase-client';

const cardNamesByIssuer: Record<string, string[]> = {
  'American Express': [
    'The Platinum Card®',
    'American Express® Gold Card',
    'Marriott Bonvoy Bevy™',
    'Amex EveryDay® Preferred',
    'Hilton Honors American Express Aspire',
    'Blue Cash Preferred®',
    'American Express® Green Card',
    'Delta SkyMiles® Reserve American Express',
    'Delta SkyMiles® Platinum American Express',
    'Delta SkyMiles® Gold American Express',
    'Cash Magnet®',
    'Marriott Bonvoy Brilliant®',
    'Hilton Honors Card',
    'Delta SkyMiles® Blue American Express',
    'Amex EveryDay® Credit Card',
    'Blue Cash Everyday®',
    'Hilton Honors American Express Surpass®',
    'Business Platinum Card®',
    'Business Gold Card',
    'Blue Business CashTM',
    'Blue Business® Plus',
    'Plum Card®',
    'Business Green Rewards',
    'Delta SkyMiles® Platinum Business',
    'Delta SkyMiles® Reserve Business',
    'Hilton Honors Business',
    'Marriott Bonvoy Business®',
    'Lowe\'s Business Rewards',
    'Amazon Business Prime',
    'Delta SkyMiles® Gold Business',
    'Amazon Business Card',
  ],
  'Apple': [
    'Apple Card',
  ],
  'Barclays': [
    'Hawaiian Airlines®World Elite Business',
    'The AARP® Essential Rewards',
    'Gap Good Rewards',
    'JetBlueCard',
    'AAdvantage® Aviator®Red',
    'Athleta Rewards',
    'The AARP® Travel Rewards',
    'Banana Republic Rewards',
    'JetBluePlus Card',
    'Navyist Rewards',
    'Barnes & Noble',
    'Emirates Skywards Premium',
    'Emirates Skywards Rewards',
    'FRONTIER Airlines',
    'Holland America Line',
    'JetBlueBusiness Card',
    'Miles & More®',
    'Priceline VIP Rewards™',
    'Princess Cruises®',
    'RCI® Elite Rewards®',
    'Hawaiian Airlines®World Elite',
    'Upromise®',
    'Wyndham Rewards Earner®Business',
    'Wyndham Rewards Earner®Card',
    'Wyndham Rewards Earner®Plus',
  ],
  'Bank of America': [
    'Bank of America® Customized Cash Rewards',
    'Bank of America® Unlimited Cash Rewards',
    'BankAmericard®',
    'Bank of America® Travel Rewards',
    'Bank of America® Premium Rewards®',
    'Bank of America® Premium Rewards® Elite',
    'Bank of America® Customized Cash Rewards credit card for Students',
    'Bank of America® Unlimited Cash Rewards for Students',
    'BankAmericard® for Students',
    'Bank of America® Travel Rewards for Students',
    'Bank of America® Customized Cash Rewards Secured',
    'Bank of America® Unlimited Cash Rewards Secured',
    'BankAmericard® Secured',
    'Alaska Airlines Visa Signature®',
    'Susan G. Komen®',
    'Free Spirit® Travel More',
    'Allways Rewards Visa®',
    'Air France KLM',
    'Royal Caribbean Visa',
    'Norwegian Cruise Line®',
    'Celebrity Cruises Visa',
    'Business Advantage Customized',
    'Business Advantage Unlimited',
    'Business Advantage Travel',
    'Alaska Airlines Business',
    'Platinum Plus® Mastercard®',
    'Business Advantage Unlimited Cash Rewards Mastercard® Secured',
    'Platinum Mastercard®',
  ],
  'Capital One': [
    'Venture X Rewards',
    'Venture Rewards',
    'VentureOne Rewards',
    'VentureOne Rewards for Good Credit',
    'Quicksilver Rewards',
    'Quicksilver Rewards for Good Credit',
    'Savor Rewards',
    'SavorOne Rewards',
    'SavorOne Rewards for Good Credit',
    'QuicksilverOne Rewards',
    'SavorOne Rewards for Students',
    'Quicksilver Rewards for Students',
    'Quicksilver Secured',
    'Platinum Secured',
    'Capital One Walmart Rewards®',
    'Pottery Barn Key Rewards',
    'Williams Sonoma Key Rewards',
    'West Elm Key Rewards',
    'The Key Rewards',
    'Spark 2% Cash Plus',
    'Spark 1.5% Cash Select',
    'Spark 1% Classic',
    'Venture X Business',
    'Spark 2X Miles',
    'Spark 1.5X Miles',
    'Cabela\'s CLUB®',
    'Bass Pro Shops®',
    'CLUB Business Mastercard®',
    'BJ\'s One™',
    'BJ\'s One+™',
  ],
  'Chase': [
    'Chase Freedom Unlimited®',
    'Chase Freedom Flex®',
    'Chase Freedom RiseSM',
    'Slate EdgeSM',
    'Chase Sapphire Preferred®',
    'Chase Sapphire Reserve®',
    'Prime Visa',
    'Amazon Visa',
    'Southwest Rapid Rewards® Plus',
    'Southwest Rapid Rewards® Priority',
    'Southwest Rapid Rewards® Premier',
    'UnitedSM Explorer',
    'United QuestSM',
    'United GatewaySM',
    'United ClubSM Infinite',
    'Aeroplan® Card',
    'Marriott Bonvoy Boundless®',
    'Marriott Bonvoy Bountiful™',
    'Marriott Bonvoy Bold®',
    'IHG One Rewards Premier',
    'IHG One Rewards Traveler',
    'Disney® Premier Visa®',
    'Disney® Visa®',
    'World of Hyatt',
    'British Airways Visa',
    'Aer Lingus Visa',
    'Iberia Visa Signature®',
    'DoorDash Rewards Mastercard®',
    'Instacart Mastercard®',
    'Ink Business PremierSM',
    'Ink Business Unlimited®',
    'Ink Business Cash®',
    'Ink Business Preferred®',
    'UnitedSM Business',
    'United ClubSM Business',
    'Southwest Rapid Rewards® Performance Business',
    'Southwest Rapid Rewards® Premier Business',
    'IHG One Rewards Premier Business',
    'World of Hyatt Business',
  ],
  'Citi': [
    'Citi Double Cash®',
    'Citi Premier®',
    'Citi Simplicity®',
    'Citi® Diamond Preferred®',
    'Citi Custom Cash®',
    'Citi® / AAdvantage® Platinum Select®',
    'Citi Rewards+®',
    'Citi® / AAdvantage® Executive',
    'Costco Anywhere Visa®',
    'Costco Anywhere Visa® Business',
    'CitiBusiness® / AAdvantage®',
    'American Airlines AAdvantage® MileUp®',
    'AT&T Points Plus®',
    'Citi® Secured Mastercard®',
  ],
  'Credit One Bank': [
    'Platinum X5 Visa',
    'Credit One Bank American Express®',
    'Platinum Visa For Rebuilding',
    'Credit One Bank Wander®',
    'Platinum E3 Visa',
    'Platinum Rewards Visa with No Annual Fee',
    'Platinum Visa',
    'Secured Card',
    'NASCAR® American Express®',
    'WWE® Credit Card',
    'Vegas Golden Knights',
    'Best Friends®',
    'Cash Back Credit Card',
    'Student Cash Back',
    'Secured Credit Card',
    'Student Chrome Credit',
    'Travel Credit Card',
    'Gas & Restaurants',
    'NHL® Credit Card',
  ],
  'Fidelity': [
    'Fidelity® Rewards Visa Signature®',
  ],
  'HSBC': [
    'HSBC Premier Credit',
    'HSBC Elite Credit',
  ],
  'KeyBank': [
    'Key Cashback®',
    'KeyBank Latitude®',
    'Key Secured Credit',
    'Key2More Rewards®',
  ],
  'M&T Bank': [
    'M&T Visa® Signature',
    'M&T Visa® Credit Card with Rewards',
    'M&T Visa®Credit Card',
    'M&T SecuredCredit Card',
    'cashRewards',
  ],
  'Navy Federal': [
    'Navy Federal More Rewards',
    'Visa Signature® Flagship',
    'GO REWARDS®',
    'Platinum',
    'nRewards® Secured',
  ],
  'PNC': [
    'PNC Cash Rewards®',
    'PNC Core®',
    'PNC points®',
    'PNC Secured Visa®',
  ],
  'Regions Bank': [
    'Visa Cash Rewards',
    'Visa PREMIA®',
    'AAdvantage® Visa Signature Plus',
    'JetBlue Mastercard',
    'JetBlue Mastercard Eleva',
    'Black Dual',
  ],
  'Santander': [
    'Visa® Everyday Rewards+',
    'Visa® Platinum Card',
    'Visa® Reserve Rewards+',
    'Visa® Travel Rewards+',
    'Visa® Signature Max Cash Preferred',
    'Visa® College Real Rewards',
    'Visa® Max Cash Secured',
    'Visa® Secured Card',
  ],
  'TD Bank': [
    'TD Double UpSM',
    'TD Cash Credit',
    'TD FlexPay Credit',
    'TD Clear with $1,000',
    'TD Clear with $2,000',
    'TD First ClassSM',
    'TD Cash Secured',
    'TD Business Solutions',
  ],
  'U.S. Bank': [
    'U.S. BANK SHOPPER CASH REWARDS®',
    'U.S. BANK ALTITUDE® GO',
    'U.S. BANK CASH+®',
    'U.S. BANK ALTITUDE® CONNECT',
    'U.S. BANK VISA® PLATINUM',
    'U.S. BANK ALTITUDE® RESERVE',
    'U.S. BANK SECURED VISA®',
    'U.S. BANK ALTITUDE® GO SECURED',
    'U.S. BANK CASH+® SECURED',
  ],
  'USAA': [
    'USAA EAGLE NAVIGATOR™',
    'USAA REWARDS™ AMERICAN EXPRESS',
    'USAA REWARDS™ VISA SIGNATURE®',
    'CASHBACK REWARDS PLUS',
    'PREFERRED CASH REWARDS',
    'USAA RATE ADVANTAGE',
    'USAA SECURED VISA®',
    'USAA SECURED AMERICAN EXPRESS®',
  ],
  'Wells Fargo': [
    'Wells Fargo Active Cash®',
    'Bilt Mastercard®',
    'Wells Fargo Autograph',
    'Wells Fargo Reflect®',
    'Choice Privileges® Mastercard®',
    'Choice Privileges® Select',
  ],
};

function extractSearchPattern(fullName: string): string {
  const words = fullName.split(/\s+/);
  const firstThreeWords = words.slice(0, 3).join(' ');
  return firstThreeWords.replace(/[®™℠]+/g, '').trim();
}

async function importCardNames() {
  console.log('🚀 Starting card name import...\n');

  let totalInserted = 0;
  let totalSkipped = 0;

  for (const [issuerName, cardNames] of Object.entries(cardNamesByIssuer)) {
    console.log(`\n🏦 Processing ${issuerName} (${cardNames.length} cards)...`);

    for (const fullCardName of cardNames) {
      const searchPattern = extractSearchPattern(fullCardName);

      const { data: existing } = await supabase
        .from('issuer_card_names')
        .select('id')
        .eq('issuer_name', issuerName)
        .eq('full_card_name', fullCardName)
        .maybeSingle();

      if (existing) {
        totalSkipped++;
        continue;
      }

      const { error } = await supabase
        .from('issuer_card_names')
        .insert({
          issuer_name: issuerName,
          card_name_pattern: searchPattern,
          full_card_name: fullCardName,
          is_active: true,
          priority: 100,
        });

      if (error) {
        console.error(`   ❌ Failed to insert "${fullCardName}":`, error.message);
      } else {
        totalInserted++;
        console.log(`   ✓ Added: ${searchPattern} (${fullCardName})`);
      }
    }

    console.log(`   ✅ ${issuerName} complete`);
  }

  console.log('\n✅ Import complete!');
  console.log(`   - Total inserted: ${totalInserted}`);
  console.log(`   - Total skipped (already exist): ${totalSkipped}`);
  console.log(`   - Total issuers: ${Object.keys(cardNamesByIssuer).length}`);
}

importCardNames().catch(console.error);
