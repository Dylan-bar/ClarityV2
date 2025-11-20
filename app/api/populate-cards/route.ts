import { NextResponse } from 'next/server';
import { getSpendBonusCategoryList, getCardsBySpendCategory, getCardDetails, getCardImage } from '@/lib/rapidapi-client';
import { supabase } from '@/lib/supabase-client';
import { parseRewardInfo } from '@/lib/reward-type-parser';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

interface PreferredIssuer {
  issuer_name: string;
  priority_score: number;
}

interface CardIssuerStats {
  issuer: string;
  count: number;
  priority: number;
}

async function getPreferredIssuers(): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from('preferred_issuers')
    .select('issuer_name, priority_score')
    .eq('has_affiliate_program', true)
    .order('priority_score', { ascending: false });

  if (error) {
    console.error('Error loading preferred issuers:', error);
    return new Map();
  }

  return new Map(
    (data || []).map((row: PreferredIssuer) => [row.issuer_name.toLowerCase(), row.priority_score])
  );
}

async function getCachedCardKeys(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('cached_cards')
    .select('card_key');

  if (error) {
    console.error('Error loading cached card keys:', error);
    return new Set();
  }

  return new Set((data || []).map(row => row.card_key));
}

function matchesPreferredIssuer(issuer: string, preferredIssuers: Map<string, number>): boolean {
  const issuerLower = issuer.toLowerCase();

  for (const [preferredName] of preferredIssuers.entries()) {
    if (issuerLower.includes(preferredName) || preferredName.includes(issuerLower)) {
      return true;
    }
  }

  return false;
}

function getIssuerPriority(issuer: string, preferredIssuers: Map<string, number>): number {
  const issuerLower = issuer.toLowerCase();

  for (const [preferredName, score] of preferredIssuers.entries()) {
    if (issuerLower.includes(preferredName) || preferredName.includes(issuerLower)) {
      return score;
    }
  }

  return 0;
}

function isSynchronyStoreCard(cardName: string): boolean {
  const storeCardPatterns = [
    'store card',
    'store credit',
    'walmart',
    'amazon',
    'target',
    'lowes',
    'home depot',
    'gap',
    'old navy',
    'banana republic',
    'belk',
    'care credit',
    'rooms to go',
    'ashley furniture',
    'sam\'s club',
    'jcpenney',
    'paypal',
  ];

  const nameLower = cardName.toLowerCase();
  return storeCardPatterns.some(pattern => nameLower.includes(pattern));
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const dryRun = url.searchParams.get('dryRun') === 'true';
    const skipSynchrony = url.searchParams.get('skipSynchrony') === 'true';
    const maxSynchronyCards = parseInt(url.searchParams.get('maxSynchronyCards') || '30');
    const preferredOnly = url.searchParams.get('preferredOnly') !== 'false';
    const maxTotalCards = parseInt(url.searchParams.get('maxCards') || '150');

    console.log('🚀 Starting card population process...');
    console.log('⚙️  Configuration:', {
      dryRun,
      skipSynchrony,
      maxSynchronyCards,
      preferredOnly,
      maxTotalCards
    });

    const preferredIssuers = await getPreferredIssuers();
    console.log(`✅ Loaded ${preferredIssuers.size} preferred issuers`);

    const cachedCardKeys = await getCachedCardKeys();
    console.log(`📦 Found ${cachedCardKeys.size} cards already cached`);

    console.log('📋 Fetching category list...');
    const categoriesResult = await getSpendBonusCategoryList();

    if (!categoriesResult.success || !Array.isArray(categoriesResult.data)) {
      console.error('❌ Failed to get categories:', categoriesResult.error);
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch categories',
        details: categoriesResult.error
      }, { status: 500 });
    }

    const categories = categoriesResult.data;
    console.log(`✅ Found ${categories.length} categories`);

    const cardsByIssuer = new Map<string, Set<string>>();
    let categoryCount = 0;

    for (const category of categories) {
      categoryCount++;
      const categoryId = category.CategoryID || category.id;
      const categoryName = category.CategoryName || category.name || `Category ${categoryId}`;

      console.log(`📦 [${categoryCount}/${categories.length}] Fetching cards for: ${categoryName}`);

      const cardsResult = await getCardsBySpendCategory(categoryId);

      if (cardsResult.success && Array.isArray(cardsResult.data)) {
        for (const card of cardsResult.data) {
          const cardKey = card.CardKey || card.cardKey || card.key;
          const issuer = card.CardIssuer || card.issuer || card.issuerName || 'Unknown';

          if (!cardKey) continue;

          if (cachedCardKeys.has(cardKey)) {
            continue;
          }

          if (preferredOnly && !matchesPreferredIssuer(issuer, preferredIssuers)) {
            continue;
          }

          if (!cardsByIssuer.has(issuer)) {
            cardsByIssuer.set(issuer, new Set());
          }
          cardsByIssuer.get(issuer)!.add(cardKey);
        }
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const issuerStats: CardIssuerStats[] = Array.from(cardsByIssuer.entries())
      .map(([issuer, cards]) => ({
        issuer,
        count: cards.size,
        priority: getIssuerPriority(issuer, preferredIssuers)
      }))
      .sort((a, b) => b.priority - a.priority);

    console.log('\n📊 Card Distribution by Issuer:');
    issuerStats.forEach(stat => {
      console.log(`   ${stat.issuer}: ${stat.count} cards (priority: ${stat.priority})`);
    });

    const totalCards = issuerStats.reduce((sum, stat) => sum + stat.count, 0);
    const estimatedAPICalls = totalCards * 2;

    console.log(`\n🎯 Total cards to process: ${totalCards}`);
    console.log(`💳 Estimated API calls: ${estimatedAPICalls} (${totalCards} × 2)`);
    console.log(`💰 Estimated credits: ~${estimatedAPICalls} credits`);

    if (dryRun) {
      console.log('\n🔍 DRY RUN MODE - No API calls will be made');
      return NextResponse.json({
        success: true,
        dryRun: true,
        preview: {
          issuerStats,
          totalCards,
          estimatedAPICalls,
          estimatedCredits: estimatedAPICalls,
          cachedCardsCount: cachedCardKeys.size
        }
      });
    }

    let totalAPICallsMade = 0;
    let successCount = 0;
    let errorCount = 0;
    let synchronyCount = 0;
    const resultsByIssuer = new Map<string, { success: number; errors: number }>();

    for (const { issuer } of issuerStats) {
      if (successCount >= maxTotalCards) {
        console.log(`\n🛑 Reached maximum card limit (${maxTotalCards} cards cached)`);
        break;
      }

      const cardKeys = Array.from(cardsByIssuer.get(issuer) || []);

      if (skipSynchrony && issuer.toLowerCase().includes('synchrony')) {
        console.log(`\n⏭️  Skipping Synchrony (${cardKeys.length} cards)`);
        continue;
      }

      const isSynchrony = issuer.toLowerCase().includes('synchrony');
      const issuerLimit = isSynchrony ? maxSynchronyCards : cardKeys.length;

      console.log(`\n🏦 Processing ${issuer} (${Math.min(issuerLimit, cardKeys.length)}/${cardKeys.length} cards)`);

      let issuerSuccess = 0;
      let issuerErrors = 0;
      let processedForIssuer = 0;

      for (const cardKey of cardKeys) {
        if (successCount >= maxTotalCards) {
          console.log(`   🛑 Total card limit reached (${maxTotalCards} cards)`);
          break;
        }

        if (isSynchrony && synchronyCount >= maxSynchronyCards) {
          console.log(`   ⏸️  Synchrony limit reached (${maxSynchronyCards} cards)`);
          break;
        }

        processedForIssuer++;
        console.log(`   💳 [${processedForIssuer}/${Math.min(issuerLimit, cardKeys.length)}] Processing: ${cardKey} (Total: ${successCount}/${maxTotalCards})`);

        totalAPICallsMade++;
        const detailsResult = await getCardDetails(cardKey);

        if (!detailsResult.success || !detailsResult.data) {
          issuerErrors++;
          errorCount++;
          console.log(`      ❌ Failed to get card details`);
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        }

        const cardName = detailsResult.data.cardName || detailsResult.data.name || '';

        if (isSynchrony && isSynchronyStoreCard(cardName)) {
          console.log(`      ⏭️  Skipping store card: ${cardName}`);
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        }

        totalAPICallsMade++;
        const imageResult = await getCardImage(cardKey);
        const imageUrl = imageResult.success ? imageResult.data?.imageUrl || '' : '';

        try {
          const slug = cardName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');

          // Parse reward info to classify redemption restriction
          const rewardInfo = parseRewardInfo(
            detailsResult.data.baseSpendEarnType,
            detailsResult.data.baseSpendEarnCurrency,
            detailsResult.data.spendBonusDesc
          );

          // Build redemption restriction string
          let redemptionRestriction = null;
          if (rewardInfo.restriction === 'store_locked' && rewardInfo.storeName) {
            redemptionRestriction = `store_locked:${rewardInfo.storeName}`;
          } else if (rewardInfo.restriction) {
            redemptionRestriction = rewardInfo.restriction;
          }

          const cacheData = {
            card_key: cardKey,
            issuer: detailsResult.data.issuer || issuer,
            name: cardName,
            slug,
            image_url: imageUrl,
            annual_fee: detailsResult.data.annualFee || '$0',
            signup_bonus: detailsResult.data.signupBonus || 'No bonus',
            rewards: detailsResult.data.rewardsStructure || '1% on all purchases',
            apr: detailsResult.data.apr || 'Variable',
            foreign_fee: detailsResult.data.foreignTransactionFee || 'None',
            credit_score_range: detailsResult.data.creditScoreRequired || '600-850',
            approval_odds: '70%',
            description: detailsResult.data.description || '',
            keywords: detailsResult.data.keywords || [],
            persona: detailsResult.data.bestFor || [],
            raw_data: detailsResult.data,
            redemption_restriction: redemptionRestriction,
            last_updated: new Date().toISOString(),
          };

          const { error } = await supabase
            .from('cached_cards')
            .upsert(cacheData, { onConflict: 'card_key' });

          if (error) {
            issuerErrors++;
            errorCount++;
            console.log(`      ❌ Cache error:`, error.message);
          } else {
            issuerSuccess++;
            successCount++;
            if (isSynchrony) synchronyCount++;
            console.log(`      ✓ Cached successfully`);
          }
        } catch (cacheError) {
          issuerErrors++;
          errorCount++;
          console.error(`      ❌ Cache exception:`, cacheError);
        }

        await new Promise(resolve => setTimeout(resolve, 125));
      }

      resultsByIssuer.set(issuer, { success: issuerSuccess, errors: issuerErrors });
      console.log(`   ✅ ${issuer} complete: ${issuerSuccess} success, ${issuerErrors} errors`);
    }

    console.log('\n✅ Population complete!');
    console.log(`   - Total API calls: ${totalAPICallsMade}`);
    console.log(`   - Successfully cached: ${successCount}`);
    console.log(`   - Errors: ${errorCount}`);
    console.log(`   - Synchrony cards cached: ${synchronyCount}`);

    const finalStats = Array.from(resultsByIssuer.entries()).map(([issuer, stats]) => ({
      issuer,
      success: stats.success,
      errors: stats.errors,
      total: stats.success + stats.errors
    }));

    return NextResponse.json({
      success: true,
      stats: {
        totalAPICalls: totalAPICallsMade,
        successfullyCached: successCount,
        errors: errorCount,
        synchronyCardsCached: synchronyCount,
        issuerBreakdown: finalStats
      }
    });

  } catch (error) {
    console.error('❌ Population process failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Population process failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
