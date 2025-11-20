import { config } from 'dotenv';
import { generateCardDescription } from '../lib/generate-description';

config();

// Sample card data from Chase Sapphire Reserve
const sampleCardData = {
  cardName: 'The Chase Sapphire Reserve® Credit Card',
  cardType: 'Personal',
  annualFee: 795,
  signupBonusDesc: 'Earn 125,000 points after you spend $6,000 in purchases in the first 3 months from account opening.',
  creditRange: 'Good to Excellent',
  baseSpendAmount: 1,
  foreignTransactionFee: 0,
  spendBonusCategory: [
    {
      spendBonusCategoryName: 'Chase Travel',
      earnMultiplier: 8,
      spendBonusDesc: '8x points on Chase Travel'
    },
    {
      spendBonusCategoryName: 'Airfare',
      earnMultiplier: 4,
      spendBonusDesc: '4x points on flights purchased direct'
    },
    {
      spendBonusCategoryName: 'Hotels',
      earnMultiplier: 4,
      spendBonusDesc: '4x points on hotels purchased direct'
    },
    {
      spendBonusCategoryName: 'Dining',
      earnMultiplier: 3,
      spendBonusDesc: '3x points on dining worldwide'
    }
  ],
  benefit: [
    {
      benefitTitle: '$300 Annual Travel Credit',
      benefitDesc: 'Get up to $300 in statement credits each anniversary year for travel purchases.'
    },
    {
      benefitTitle: 'Priority Pass Lounge Access',
      benefitDesc: 'Enjoy complimentary access to 1,300+ airport lounges worldwide.'
    },
    {
      benefitTitle: 'Global Entry or TSA PreCheck Credit',
      benefitDesc: 'Receive one statement credit of up to $120 every four years.'
    }
  ]
};

async function testDescriptionGeneration() {
  console.log('🧪 Testing card description generation...\n');
  console.log(`Card: ${sampleCardData.cardName}\n`);

  try {
    const description = await generateCardDescription(sampleCardData);

    console.log('✅ Description generated successfully!\n');
    console.log('📝 Generated Description:');
    console.log('─'.repeat(80));
    console.log(description);
    console.log('─'.repeat(80));
    console.log(`\n📊 Character count: ${description.length}`);

  } catch (error) {
    console.error('❌ Error generating description:', error);
    process.exit(1);
  }
}

testDescriptionGeneration()
  .then(() => {
    console.log('\n✨ Test complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Test failed:', error);
    process.exit(1);
  });
