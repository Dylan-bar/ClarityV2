"use client"

import { useState } from 'react';
import { X } from 'lucide-react';
import { ProgressBar } from '@/components/quiz/ProgressBar';
import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import { QuizNavigation } from '@/components/quiz/QuizNavigation';
import { QuizSearchStep, QuizSearchLoading } from '@/components/quiz/QuizSearchStep';
import { questions } from '@/data/quiz-questions';
import { QuizAnswer } from '@/types/quiz';
import type { CreditCard } from '@/lib/mockData';

export default function QuizPage() {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<CreditCard[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [hoveredTooltip, setHoveredTooltip] = useState<string | null>(null);
  const [searchComplete, setSearchComplete] = useState(false);

  const getCurrentAnswers = (): string[] => {
    const currentAnswer = answers.find(a => a.questionId === questions[currentQuestionIndex].id);
    if (!currentAnswer) return [];
    return Array.isArray(currentAnswer.answer) ? currentAnswer.answer : [currentAnswer.answer];
  };

  const handleAnswerChange = (newAnswers: string[]) => {
    const otherAnswers = answers.filter(a => a.questionId !== questions[currentQuestionIndex].id);
    const newAnswer: QuizAnswer = {
      questionId: questions[currentQuestionIndex].id,
      answer: questions[currentQuestionIndex].multiSelect ? newAnswers : newAnswers[0] || ''
    };
    setAnswers([...otherAnswers, newAnswer]);
  };

  const saveProfile = async () => {
    setIsSaving(true);
    try {
      const q1 = answers.find(a => a.questionId === 1);
      const q2 = answers.find(a => a.questionId === 2);
      const q3 = answers.find(a => a.questionId === 3);
      const q4 = answers.find(a => a.questionId === 4);
      const q5 = answers.find(a => a.questionId === 5);
      const q6 = answers.find(a => a.questionId === 6);

      const parseSpendingText = (text: string | string[] | undefined): {
        groceries: number;
        dining: number;
        gas: number;
        travel: number;
        online: number;
        entertainment: number;
        drugstores: number;
        utilities: number;
        other: number;
      } => {
        const defaults = {
          groceries: 0,
          dining: 0,
          gas: 0,
          travel: 0,
          online: 0,
          entertainment: 0,
          drugstores: 0,
          utilities: 0,
          other: 0
        };

        if (!text || typeof text !== 'string') return defaults;

        const result = { ...defaults };
        const lowerText = text.toLowerCase();

        const patterns = [
          { keys: ['groceries', 'grocery', 'supermarket'], field: 'groceries' as const },
          { keys: ['dining', 'restaurant', 'food', 'delivery'], field: 'dining' as const },
          { keys: ['gas', 'fuel'], field: 'gas' as const },
          { keys: ['travel', 'flight', 'hotel'], field: 'travel' as const },
          { keys: ['online', 'amazon', 'shopping'], field: 'online' as const },
          { keys: ['entertainment', 'streaming', 'movie'], field: 'entertainment' as const },
          { keys: ['drugstore', 'pharmacy', 'cvs', 'walgreens'], field: 'drugstores' as const },
          { keys: ['utilities', 'utility', 'bills', 'electric', 'internet'], field: 'utilities' as const }
        ];

        patterns.forEach(({ keys, field }) => {
          keys.forEach(key => {
            const regex = new RegExp(`${key}[^\\d]*\\$?([\\d,]+)`, 'i');
            const match = lowerText.match(regex);
            if (match) {
              const amount = parseFloat(match[1].replace(/,/g, ''));
              if (!isNaN(amount)) {
                result[field] = Math.max(result[field], amount);
              }
            }
          });
        });

        return result;
      };

      const parseCreditScore = (score: string): string => {
        if (score.includes('Poor')) return '300-579';
        if (score.includes('Fair')) return '580-669';
        if (score.includes('Good') && !score.includes('Very')) return '670-739';
        if (score.includes('Very Good')) return '740-799';
        if (score.includes('Exceptional')) return '800-850';
        return '670-739';
      };

      const parseMaxFee = (fee: string): number | undefined => {
        if (fee.includes('$0')) return 0;
        if (fee.includes('$95')) return 95;
        if (fee.includes('$250')) return 250;
        if (fee.includes('$550') && !fee.includes('+')) return 550;
        if (fee.includes('$550+')) return 999;
        return undefined;
      };

      const spending = parseSpendingText(q1?.answer);
      const rewardPref = typeof q2?.answer === 'string' ? q2.answer.toLowerCase() : 'flexible';
      const priorities = Array.isArray(q3?.answer) ? q3.answer : [];
      const creditScore = typeof q4?.answer === 'string' ? q4.answer : '';
      const maxFee = typeof q5?.answer === 'string' ? q5.answer : '';

      const profileData = {
        spending_groceries: spending.groceries,
        spending_dining: spending.dining,
        spending_gas: spending.gas,
        spending_travel: spending.travel,
        spending_online: spending.online,
        spending_entertainment: spending.entertainment,
        spending_drugstores: spending.drugstores,
        spending_utilities: spending.utilities,
        spending_other: spending.other,
        redemption_preference: rewardPref === 'cashback' ? 'cashback' :
                              rewardPref === 'miles' ? 'miles' :
                              rewardPref === 'points' ? 'points' : 'flexible',
        card_usage_level: priorities.includes('Large Signup Bonuses') ? 'advanced' :
                         priorities.includes('Low or No Fees') ? 'beginner' : 'intermediate',
        travel_frequency: priorities.includes('Travel Benefits') ? 'monthly' : 'rarely',
        credit_score_range: creditScore ? parseCreditScore(creditScore) : '670-739',
        priority_rewards: priorities.includes('High Rewards'),
        priority_low_fees: priorities.includes('Low or No Fees'),
        priority_travel_benefits: priorities.includes('Travel Benefits'),
        priority_signup_bonus: priorities.includes('Large Signup Bonuses'),
        existing_card_count: 2,
        max_annual_fee: maxFee ? parseMaxFee(maxFee) : undefined,
        session_id: `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        quiz_answers: JSON.stringify({ q1, q2, q3, q4, q5, q6 })
      };

      const response = await fetch('/api/profile/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData),
      });

      if (response.ok) {
        localStorage.setItem('user_session_id', profileData.session_id);
      }
    } catch (error) {
      console.error('Error saving profile:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleNext = async () => {
    if (currentQuestionIndex < questions.length - 2) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else if (currentQuestionIndex === questions.length - 2) {
      // Don't wait for saveProfile, let it run in background
      saveProfile();
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      // Don't wait for saveProfile, let it run in background
      saveProfile();
      setIsComplete(true);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleSkip = async () => {
    if (currentQuestionIndex < questions.length - 2) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else if (currentQuestionIndex === questions.length - 2) {
      // Don't wait for saveProfile, let it run in background
      saveProfile();
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      // Don't wait for saveProfile, let it run in background
      saveProfile();
      setIsComplete(true);
    }
  };

  const handleRestart = () => {
    setCurrentQuestionIndex(0);
    setAnswers([]);
    setIsComplete(false);
    setIsSearching(false);
    setSearchResults([]);
    setShowResults(false);
    setSearchComplete(false);
  };

  const handleClose = () => {
    if (window.confirm('Are you sure you want to exit? Your progress will be lost.')) {
      window.location.href = '/';
    }
  };

  const handleSearch = async (query: string) => {
    setIsSearching(true);
    setSearchComplete(false);
    const searchStartTime = Date.now();

    try {
      const sessionId = localStorage.getItem('user_session_id');
      const q2 = answers.find(a => a.questionId === 2);
      const q5 = answers.find(a => a.questionId === 5);

      const redemptionPref = typeof q2?.answer === 'string' ? q2.answer.toLowerCase() : '';
      const maxFeeAnswer = typeof q5?.answer === 'string' ? q5.answer : '';

      let annualFeeFilter = '';
      if (maxFeeAnswer.includes('$0')) {
        annualFeeFilter = '$0';
      } else if (maxFeeAnswer.includes('$95')) {
        annualFeeFilter = '$0,$1–$94';
      } else if (maxFeeAnswer.includes('$250')) {
        annualFeeFilter = '$0,$1–$94,$95–$299';
      } else if (maxFeeAnswer.includes('$550') && !maxFeeAnswer.includes('+')) {
        annualFeeFilter = '$0,$1–$94,$95–$299,$300–$599';
      }

      const params = new URLSearchParams({
        q: query || 'best rewards',
        sessionId: sessionId || '',
        quizMode: 'true'
      });

      if (annualFeeFilter) {
        params.append('annualFee', annualFeeFilter);
      }

      if (redemptionPref && redemptionPref !== 'flexible') {
        params.append('persona', redemptionPref);
      }

      const response = await fetch(`/api/search?${params.toString()}`);
      const data = await response.json();

      const results = data.cards || [];
      setSearchResults(results);

      const elapsedTime = Date.now() - searchStartTime;
      console.log(`✅ Search completed in ${elapsedTime}ms`);

      // Signal that search is complete
      setSearchComplete(true);

      if (results.length > 0) {
        const topCards = results.slice(0, 3);
        localStorage.setItem('quizResults', JSON.stringify(topCards));

        // Wait for animation to fully complete before redirecting
        const minTotalTime = 9000; // 9 seconds total minimum
        const remainingTime = Math.max(0, minTotalTime - elapsedTime);

        setTimeout(() => {
          setIsRedirecting(true);
          window.location.href = '/?fromQuiz=true';
        }, remainingTime);
      }
    } catch (error) {
      console.error('Error searching cards:', error);
      setSearchResults([]);
      setSearchComplete(true);
    }
  };

  const handleSearchComplete = () => {
    if (searchResults.length === 0) {
      setIsSearching(false);
      setShowResults(true);
    }
  };

  const handleSearchAgain = () => {
    window.location.href = '/';
  };

  const handleTooltipMouseEnter = (id: string) => {
    setHoveredTooltip(id);
  };

  const handleTooltipMouseLeave = () => {
    setHoveredTooltip(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="w-full px-6 py-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex-1">
            <ProgressBar
              current={currentQuestionIndex + 1}
              total={questions.length}
              label="Card Persona Quiz"
            />
          </div>
          <button
            onClick={handleClose}
            className="ml-8 p-2 text-gray-400 hover:text-gray-600 transition-colors duration-200"
            aria-label="Close quiz"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center py-12">
        {isSearching || isRedirecting ? (
          <QuizSearchLoading onComplete={handleSearchComplete} searchComplete={searchComplete} />
        ) : showResults ? (
          <div className="w-full max-w-6xl mx-auto px-6 text-center">
            <h2 className="text-4xl font-bold text-gray-900 mb-6">
              Your Top {Math.min(searchResults.length, 3)} Matches
            </h2>
            <p className="text-xl text-gray-600 mb-12">
              Based on your preferences and spending habits
            </p>
            <div className="flex flex-wrap justify-center gap-6 mb-12">
              {searchResults.slice(0, 3).map((card, idx) => {
                const cardId = `quiz-card-${idx}`;
                return (
                  <div
                    key={idx}
                    className="bg-white rounded-lg shadow-lg border border-gray-200 w-80 hover:scale-105 hover:-translate-y-1 hover:shadow-xl cursor-pointer overflow-hidden transition-all duration-200"
                    onClick={() => {
                      if (card.slug) {
                        localStorage.setItem('selectedCardSlug', card.slug);
                        window.location.href = '/';
                      }
                    }}
                  >
                    <div className="relative bg-white">
                      <img
                        src={card.image || "/placeholder.svg"}
                        alt={card.name}
                        className="w-full h-60 object-contain p-4"
                      />
                    </div>
                    <div className="border-t border-gray-200"></div>
                    <div className="p-6">
                      <div className="flex items-start justify-between gap-2 mb-4 h-14">
                        <h3 className="text-xl font-semibold text-gray-800 line-clamp-2 flex-1">{card.name}</h3>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(card.name);
                            const btn = e.currentTarget;
                            btn.textContent = '✓';
                            setTimeout(() => {
                              btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>';
                            }, 1500);
                          }}
                          className="flex-shrink-0 p-1.5 hover:bg-gray-100 rounded transition-colors text-gray-500 hover:text-[#386afc]"
                          title="Copy card name"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </button>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-annual-fee`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            Annual Fee:
                            {hoveredTooltip === `${cardId}-annual-fee` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                Yearly cost to keep the card open
                              </div>
                            )}
                          </span>
                          <span className="font-medium">{card.annualFee}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative flex-shrink-0"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-sub`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            SUB:
                            {hoveredTooltip === `${cardId}-sub` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 bg-white border-2 border-[#386afc] text-gray-800 text-xs rounded-lg p-4 shadow-xl z-[60] pointer-events-none">
                                <div className="font-bold text-sm mb-2 text-[#386afc]">Sign-Up Bonus (SUB)</div>
                                <div className="text-gray-600">
                                  One-time reward earned after meeting the spending requirement
                                </div>
                              </div>
                            )}
                          </span>
                          <span className="font-medium text-right truncate ml-2" title={card.sub}>{card.sub}</span>
                        </div>
                        <div className="flex justify-between">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-cashback`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            {card.earnCurrency?.toLowerCase() === 'cashback' ? 'Cash Back:' : 'Points:'}
                            {hoveredTooltip === `${cardId}-cashback` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                {card.earnCurrency?.toLowerCase() === 'cashback' ? '% of what you spend (2% = $2 per $100)' : 'Points earned on purchases'}
                              </div>
                            )}
                          </span>
                          <span className="font-medium">{card.cashBack}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-apr`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            APR:
                            {hoveredTooltip === `${cardId}-apr` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                Interest rate if you carry a balance
                              </div>
                            )}
                          </span>
                          <span className="font-medium">{card.apr}</span>
                        </div>
                        <div className="flex justify-between">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-foreign`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            Foreign Fee:
                            {hoveredTooltip === `${cardId}-foreign` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                Extra charge on international purchases
                              </div>
                            )}
                          </span>
                          <span className="font-medium">{card.foreignFee}</span>
                        </div>
                        <div className="flex justify-between">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-credit`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            Credit Score:
                            {hoveredTooltip === `${cardId}-credit` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                300-850 rating; higher = better rates
                              </div>
                            )}
                          </span>
                          <span
                            className="font-medium text-[#386afc] border-b border-dotted border-blue-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`${cardId}-approval`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            {card.approvalOdds} approval odds
                            {hoveredTooltip === `${cardId}-approval` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                Likelihood of getting approved
                              </div>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-center">
              <button
                onClick={handleSearchAgain}
                className="px-10 py-4 bg-blue-600 text-white text-lg font-semibold rounded-lg hover:bg-blue-700 transition-colors duration-200 shadow-lg hover:shadow-xl"
              >
                Search Again
              </button>
            </div>
          </div>
        ) : currentQuestionIndex === questions.length - 1 && !isComplete ? (
          <QuizSearchStep
            onSearch={handleSearch}
            placeholder={questions[currentQuestionIndex].placeholder}
          />
        ) : !isComplete ? (
          <>
            <QuizQuestion
              question={questions[currentQuestionIndex]}
              selectedAnswers={getCurrentAnswers()}
              onAnswerChange={handleAnswerChange}
              onSkip={handleSkip}
              allAnswers={answers}
            />
            <QuizNavigation
              onPrevious={handlePrevious}
              onNext={handleNext}
              canGoBack={currentQuestionIndex > 0}
              canGoNext={!isSaving && getCurrentAnswers().length > 0}
            />
          </>
        ) : null}
      </main>
    </div>
  );
}
