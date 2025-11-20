import { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';

interface ResultsPageProps {
  onRestart: () => void;
  onViewMatches: () => void;
}

export function ResultsPage({ onRestart, onViewMatches }: ResultsPageProps) {
  const [cardsRemaining, setCardsRemaining] = useState(4000);
  const [isNarrowing, setIsNarrowing] = useState(true);
  const [showFinal, setShowFinal] = useState(false);

  useEffect(() => {
    const duration = 2500;
    const steps = 60;
    const interval = duration / steps;
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;

      const easeOut = 1 - Math.pow(1 - progress, 3);
      const newCount = Math.round(4000 - (3997 * easeOut));

      setCardsRemaining(Math.max(3, newCount));

      if (currentStep >= steps) {
        clearInterval(timer);
        setIsNarrowing(false);
        setTimeout(() => setShowFinal(true), 300);
      }
    }, interval);

    return () => clearInterval(timer);
  }, []);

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

      <div className={`transition-all duration-700 ${showFinal ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={onRestart}
            className="px-8 py-3 bg-white text-gray-700 font-medium rounded-lg border-2 border-gray-200 hover:border-gray-300 transition-colors duration-200"
          >
            Start Over
          </button>
          <button
            onClick={onViewMatches}
            className="px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors duration-200 shadow-lg hover:shadow-xl"
          >
            View Your Matches
          </button>
        </div>
      </div>
    </div>
  );
}
