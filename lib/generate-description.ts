import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

interface CardData {
  cardName: string;
  annualFee: number;
  signupBonusDesc?: string;
  creditRange?: string;
  cardType?: string;
  spendBonusCategory?: Array<{
    spendBonusCategoryName: string;
    earnMultiplier: number;
    spendBonusDesc: string;
  }>;
  benefit?: Array<{
    benefitTitle: string;
    benefitDesc: string;
  }>;
  baseSpendAmount?: number;
  foreignTransactionFee?: number;
}

/**
 * Generates a natural language "About This Card" description using OpenAI
 * based on structured credit card data from the API
 */
export async function generateCardDescription(cardData: CardData | any): Promise<string> {
  try {
    // Handle case where cardData might be an array (extract first element)
    const data = Array.isArray(cardData) ? cardData[0] : cardData;

    // Ensure cardName exists, fallback to empty string to prevent "undefined"
    const cardName = data?.cardName || data?.name || '';

    if (!cardName) {
      console.error('Cannot generate description: cardName is missing');
      throw new Error('Card name is required for description generation');
    }

    // Build the prompt with card details
    const rewardsInfo = data.spendBonusCategory
      ?.slice(0, 4)
      .map((cat: any) => `${cat.earnMultiplier}x ${cat.spendBonusCategoryName}`)
      .join(', ') || `${data.baseSpendAmount || 1}x on all purchases`;

    const annualFeeText = data.annualFee === 0
      ? 'no annual fee'
      : `$${data.annualFee} annual fee`;

    const signupBonus = data.signupBonusDesc || 'Welcome offer available';

    const topBenefits = data.benefit
      ?.slice(0, 3)
      .map((b: any) => b.benefitTitle)
      .join(', ') || '';

    const prompt = `Write a concise, user-friendly 3-4 sentence description for the "${cardName}" credit card.

Card Details:
- Annual Fee: ${annualFeeText}
- Rewards: ${rewardsInfo}
- Sign-up Bonus: ${signupBonus}
- Credit Required: ${data.creditRange || 'Good to Excellent'}
- Card Type: ${data.cardType || 'Personal'}
${topBenefits ? `- Key Benefits: ${topBenefits}` : ''}

Write in a friendly, informative tone that explains what makes this card unique and who it's best for. Focus on the value proposition and main benefits. Start with what the card is designed for, then mention key rewards/benefits, and end with who would benefit most from it.

Example style: "The [Card Name] is designed specifically for [target audience] looking to [primary benefit]. This [fee status] card offers [key rewards structure], making it ideal for [use cases]. With [notable feature/benefit] and [another benefit], it's an excellent [type] card for [who benefits most]."

Do NOT use marketing jargon or excessive enthusiasm. Keep it factual and helpful.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful financial assistant that writes clear, concise credit card descriptions for consumers. Write in a professional but approachable tone.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 200,
    });

    const description = completion.choices[0]?.message?.content?.trim() || '';

    if (!description) {
      throw new Error('OpenAI returned empty description');
    }

    console.log(`✅ Generated description for ${cardName}`);
    return description;
  } catch (error) {
    console.error('Error generating card description:', error);

    // Handle case where cardData might be an array
    const data = Array.isArray(cardData) ? cardData[0] : cardData;
    const cardName = data?.cardName || data?.name || 'this card';

    // Fallback to a basic description if OpenAI fails
    const fallback = generateFallbackDescription(data);
    console.log(`⚠️ Using fallback description for ${cardName}`);
    return fallback;
  }
}

/**
 * Generates a basic fallback description if OpenAI is unavailable
 */
function generateFallbackDescription(cardData: any): string {
  // Handle case where cardData might be an array
  const data = Array.isArray(cardData) ? cardData[0] : cardData;

  // Safely extract cardName with fallback
  const cardName = data?.cardName || data?.name || 'This credit card';
  const annualFeeText = data.annualFee === 0 ? 'no annual fee' : `$${data.annualFee || 0} annual fee`;

  // Format credit range properly
  let creditText = 'good to excellent credit';
  if (data.creditRange) {
    const range = data.creditRange.toLowerCase();
    if (range === 'excellent' || range === 'exceptional') {
      creditText = 'excellent credit';
    } else if (range === 'good') {
      creditText = 'good to excellent credit';
    } else if (range === 'fair') {
      creditText = 'fair to good credit';
    } else if (range === 'poor') {
      creditText = 'fair credit or better';
    } else {
      creditText = `${data.creditRange.toLowerCase()} credit`;
    }
  }

  const rewards = data.spendBonusCategory && Array.isArray(data.spendBonusCategory) && data.spendBonusCategory.length > 0
    ? `${data.spendBonusCategory[0].earnMultiplier}x rewards on ${data.spendBonusCategory[0].spendBonusCategoryName.toLowerCase()}`
    : `${data.baseSpendAmount || 1}x rewards on all purchases`;

  let description = `${cardName} `;

  if (data.cardType === 'Business') {
    description += 'is a business credit card ';
  } else if (cardName.toLowerCase().includes('student')) {
    description += 'is designed for students ';
  } else {
    description += 'is a credit card ';
  }

  description += `with ${annualFeeText}. `;
  description += `Cardholders can earn ${rewards}. `;

  if (data.signupBonusDesc) {
    description += `New cardmembers can take advantage of a welcome bonus offer. `;
  }

  description += `This card is best suited for those with ${creditText}.`;

  return description;
}
