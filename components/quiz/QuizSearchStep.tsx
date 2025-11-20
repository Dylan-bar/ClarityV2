import { useState, useEffect, useRef } from 'react';
import { Search, CreditCard } from 'lucide-react';

interface QuizSearchStepProps {
  onSearch: (query: string) => void;
  placeholder?: string;
}

export function QuizSearchStep({ onSearch, placeholder }: QuizSearchStepProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearch(searchQuery.trim());
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-6 animate-fadeIn">
      <div className="text-center mb-12">
        <h2 className="text-4xl font-bold text-gray-900 mb-4">
          What type of card are you looking for?
        </h2>
        <p className="text-gray-600 mb-2">
          Describe your ideal card or specific needs
        </p>
        <p className="text-gray-500">
          We'll find the best matches based on your preferences
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="relative">
          <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 w-6 h-6 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={placeholder || "e.g., travel rewards, dining cashback, gas stations"}
            className="w-full pl-16 pr-6 py-6 text-lg bg-white border-2 border-blue-500 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200 transition-all duration-200 placeholder:text-gray-400"
            autoFocus
          />
        </div>
        <button
          type="submit"
          disabled={!searchQuery.trim()}
          className="mt-6 w-full py-5 bg-blue-600 text-white text-lg font-semibold rounded-xl hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-[1.02] disabled:transform-none"
        >
          Find My Perfect Cards
        </button>
      </form>
    </div>
  );
}

interface QuizSearchLoadingProps {
  onComplete: () => void;
  searchComplete: boolean;
}

export function QuizSearchLoading({ onComplete, searchComplete }: QuizSearchLoadingProps) {
  const [cardsRemaining, setCardsRemaining] = useState(4000);
  const [isNarrowing, setIsNarrowing] = useState(true);
  const [showFinal, setShowFinal] = useState(false);

  const animationStateRef = useRef({
    startTime: Date.now(),
    currentProgress: 0,
    hasCompleted: false,
    searchComplete: false
  });

  // Update search complete status in ref without triggering re-render loop
  useEffect(() => {
    animationStateRef.current.searchComplete = searchComplete;
  }, [searchComplete]);

  useEffect(() => {
    let animationFrame: number;

    const animate = () => {
      const state = animationStateRef.current;

      if (state.hasCompleted) return;

      const elapsed = Date.now() - state.startTime;

      // Calculate target progress based on time and search status
      let targetProgress: number;

      if (state.searchComplete) {
        // Search done - complete quickly
        targetProgress = 1;
      } else if (elapsed < 4000) {
        // First 4 seconds: reach 85%
        targetProgress = (elapsed / 4000) * 0.85;
      } else {
        // After 4 seconds: slow down, approach 92% asymptotically
        const overtime = elapsed - 4000;
        const slowFactor = 1 - Math.exp(-overtime / 10000);
        targetProgress = 0.85 + (0.07 * slowFactor);
      }

      // Smooth interpolation - only move closer to target, never away
      if (targetProgress > state.currentProgress) {
        const progressDelta = targetProgress - state.currentProgress;
        state.currentProgress += progressDelta * 0.1;
      }

      // Calculate cards remaining - always decreasing
      const newCount = Math.round(4000 - (3997 * state.currentProgress));
      setCardsRemaining(Math.max(3, newCount));

      // Check if animation is complete
      if (state.currentProgress >= 0.99 && state.searchComplete) {
        state.hasCompleted = true;
        setIsNarrowing(false);
        setTimeout(() => {
          setShowFinal(true);
          setTimeout(() => {
            onComplete();
          }, 1500);
        }, 300);
        return;
      }

      animationFrame = requestAnimationFrame(animate);
    };

    animationFrame = requestAnimationFrame(animate);

    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    };
  }, [onComplete]);

  return (
    <div className="w-full max-w-3xl mx-auto px-6 text-center">
      <div className="mb-12 animate-fadeIn">
        <h2 className={`text-4xl font-bold text-gray-900 mb-4 transition-all duration-700 ${showFinal ? 'opacity-0' : 'opacity-100'}`}>
          {!showFinal && 'Finding Your Perfect Match'}
        </h2>
        <p className={`text-xl text-gray-600 transition-all duration-700 ${showFinal ? 'opacity-0' : 'opacity-100'}`}>
          {!showFinal && 'Analyzing 4,000 credit cards based on your preferences'}
        </p>

        <div className={`transition-all duration-700 ${showFinal ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 absolute'}`}>
          <h2 className="text-4xl font-bold text-gray-900 mb-3">
            Your Top 3 Matches Ready
          </h2>
          <p className="text-xl text-gray-600">
            We've narrowed down 4,000 cards to your perfect 3 based on your spending habits and preferences.
          </p>
        </div>
      </div>

      <div className="relative h-80 mb-12 flex items-center justify-center">
        <div className="relative w-full max-w-md">
          {isNarrowing && (
            <>
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="absolute inset-0 mx-auto w-64 h-40 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl border-2 border-gray-300 shadow-lg transition-all duration-300"
                  style={{
                    transform: `translateY(${i * -4}px) scale(${1 - i * 0.02})`,
                    opacity: Math.max(0, 1 - (cardsRemaining < 100 ? i * 0.15 : i * 0.08)),
                    zIndex: 20 - i,
                  }}
                />
              ))}
            </>
          )}

          <div className={`transition-all duration-700 ${showFinal ? 'opacity-100' : 'opacity-0'}`}>
            {[0, 1, 2].map((i) => (
              <div
                key={`final-${i}`}
                className="absolute inset-0 mx-auto w-64 h-40 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl border-2 border-blue-700 shadow-2xl flex items-center justify-center transition-all duration-700"
                style={{
                  transform: showFinal
                    ? `translateX(${(i - 1) * 200}px) translateY(${i * 8}px) rotate(${(i - 1) * 4}deg)`
                    : 'translateY(0px)',
                  zIndex: 30 - i,
                  transitionDelay: `${i * 150}ms`,
                }}
              >
                <CreditCard className="w-16 h-16 text-white opacity-90" />
              </div>
            ))}
          </div>

          <div className="absolute inset-0 flex items-center justify-center z-50">
            <div className={`transition-all duration-500 ${isNarrowing ? 'scale-100 opacity-100' : 'scale-75 opacity-0'}`}>
              <div className="bg-white/95 backdrop-blur-sm rounded-2xl px-8 py-6 shadow-xl border-2 border-gray-200">
                <div className="text-6xl font-bold text-gray-900 tabular-nums">
                  {cardsRemaining.toLocaleString()}
                </div>
                <div className="text-sm text-gray-500 mt-2 font-medium">
                  cards remaining
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
