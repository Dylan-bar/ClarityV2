import { useState } from 'react';
import { Question, QuizAnswer } from '../../types/quiz';
import { Search } from 'lucide-react';

interface QuizQuestionProps {
  question: Question;
  selectedAnswers: string[];
  onAnswerChange: (answers: string[]) => void;
  onSkip: () => void;
  allAnswers: QuizAnswer[];
}

export function QuizQuestion({ question, selectedAnswers, onAnswerChange, onSkip, allAnswers }: QuizQuestionProps) {
  const [expandedOption, setExpandedOption] = useState<string | null>(null);
  const [textInput, setTextInput] = useState(selectedAnswers[0] || '');

  const handleOptionClick = (optionText: string) => {
    if (question.multiSelect) {
      if (selectedAnswers.includes(optionText)) {
        onAnswerChange(selectedAnswers.filter(a => a !== optionText));
      } else {
        onAnswerChange([...selectedAnswers, optionText]);
      }
    } else {
      onAnswerChange([optionText]);
      if (question.options?.find(o => o.text === optionText)?.description) {
        setExpandedOption(optionText);
      }
    }
  };

  const handleTextInputChange = (value: string) => {
    setTextInput(value);
    onAnswerChange([value]);
  };

  const isSelected = (optionText: string) => selectedAnswers.includes(optionText);

  const questionText = typeof question.question === 'function'
    ? question.question(allAnswers)
    : question.question;

  const subtitleText = question.subtitle
    ? typeof question.subtitle === 'function'
      ? question.subtitle(allAnswers)
      : question.subtitle
    : undefined;

  return (
    <div className="w-full max-w-2xl mx-auto px-6 animate-fadeIn">
      <div className="text-center mb-12">
        <h2 className="text-4xl font-bold text-gray-900 mb-4">
          {questionText}
        </h2>
        {subtitleText && !question.multiSelect && (
          <p className="text-gray-600 mb-2">
            {subtitleText}
          </p>
        )}
        {!question.isTextInput && (
          <p className="text-gray-500">
            {question.multiSelect ? 'Select all that apply' : 'Choose the option that best describes you'}
          </p>
        )}
      </div>

      {question.isTextInput ? (
        <div className="mb-8">
          <div className="relative">
            <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type={question.placeholder?.toLowerCase().includes('enter amount') ? 'number' : 'text'}
              value={textInput}
              onChange={(e) => handleTextInputChange(e.target.value)}
              placeholder={question.placeholder}
              min={question.placeholder?.toLowerCase().includes('enter amount') ? '0' : undefined}
              step={question.placeholder?.toLowerCase().includes('enter amount') ? '1' : undefined}
              className="w-full pl-14 pr-6 py-5 text-lg bg-white border-2 border-blue-500 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200 transition-all duration-200 placeholder:text-gray-400"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4 mb-8">
          {question.options?.map((option, index) => {
            const selected = isSelected(option.text);
            const isExpanded = expandedOption === option.text;

            return (
              <div key={index}>
                <button
                  onClick={() => handleOptionClick(option.text)}
                  className={`w-full p-6 text-left text-lg font-medium bg-white border-2 rounded-xl transition-all duration-200 transform hover:scale-[1.02] ${
                    selected
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-gray-200 text-gray-700 hover:border-blue-600 hover:bg-blue-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{option.text}</span>
                    {question.multiSelect && selected && (
                      <svg className="w-6 h-6 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                </button>
                {option.description && isExpanded && (
                  <div className="mt-2 px-6 py-3 bg-blue-50 border-l-4 border-blue-600 rounded-r animate-fadeIn">
                    <p className="text-gray-700">{option.description}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="text-center">
        <button
          onClick={onSkip}
          className="text-gray-400 hover:text-gray-600 font-medium transition-colors duration-200"
        >
          {question.isTextInput ? "I don't know" : "Skip this question"}
        </button>
      </div>
    </div>
  );
}
