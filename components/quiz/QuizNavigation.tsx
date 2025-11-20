interface QuizNavigationProps {
  onPrevious: () => void;
  onNext: () => void;
  canGoBack: boolean;
  canGoNext: boolean;
}

export function QuizNavigation({ onPrevious, onNext, canGoBack, canGoNext }: QuizNavigationProps) {
  return (
    <div className="flex items-center justify-center gap-4 mt-8">
      <button
        onClick={onPrevious}
        disabled={!canGoBack}
        className={`px-6 py-3 font-medium rounded-lg border-2 transition-colors duration-200 ${
          canGoBack
            ? 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
            : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
        }`}
      >
        Previous
      </button>
      <button
        onClick={onNext}
        disabled={!canGoNext}
        className={`px-8 py-4 text-lg font-semibold rounded-lg transition-all duration-200 ${
          canGoNext
            ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md hover:shadow-lg'
            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
        }`}
      >
        Next
      </button>
    </div>
  );
}
