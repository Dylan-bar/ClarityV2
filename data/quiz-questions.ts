import { Question, QuizAnswer } from '../types/quiz';

export const questions: Question[] = [
  {
    id: 1,
    question: "What are your top spending categories?",
    subtitle: "Enter monthly amounts for your biggest expenses",
    isTextInput: true,
    placeholder: "e.g., Groceries: $600, Dining: $400, Gas: $150"
  },
  {
    id: 2,
    question: "What type of rewards do you prefer?",
    options: [
      { text: "Cashback", description: "Simple cash back I can use anywhere" },
      { text: "Points", description: "Flexible points I can transfer or redeem" },
      { text: "Miles", description: "Airline miles for travel" },
      { text: "Flexible", description: "I'm open to any type of rewards" }
    ]
  },
  {
    id: 3,
    question: "What matters most to you?",
    subtitle: "Select all that apply",
    multiSelect: true,
    options: [
      { text: "High Rewards" },
      { text: "Low or No Fees" },
      { text: "Travel Benefits" },
      { text: "Large Signup Bonuses" }
    ]
  },
  {
    id: 4,
    question: "What's your credit score range?",
    options: [
      { text: "Poor (300-579)" },
      { text: "Fair (580-669)" },
      { text: "Good (670-739)" },
      { text: "Very Good (740-799)" },
      { text: "Exceptional (800-850)" },
      { text: "I don't know" }
    ]
  },
  {
    id: 5,
    question: "What's the maximum annual fee you'd consider?",
    options: [
      { text: "$0 - I want no annual fee" },
      { text: "Up to $95" },
      { text: "Up to $250" },
      { text: "Up to $550" },
      { text: "$550+" }
    ]
  },
  {
    id: 6,
    question: "What type of card are you looking for?",
    subtitle: "Describe your ideal card or specific needs",
    isTextInput: true,
    isSearchInput: true,
    placeholder: "e.g., travel rewards, dining cashback, gas stations"
  }
];
