"use client"

import { Search, History, ChevronDown, Info, CreditCard, DollarSign, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState, useEffect, useRef, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import useDebounce from "@/hooks/use-debounce"
import { FloatingCard } from "@/components/FloatingCard"
import { LoginForm } from "@/components/login-form"
import { SignupForm } from "@/components/signup-form"
import {
  searchCreditCardsWithAPI,
  fetchSpendBonusCategories,
  fetchCardDetailsBySlug,
  fetchPointTransferPrograms,
  SpendBonusCategory,
  PointTransferProgram,
  DetailedCreditCard
} from "@/lib/api"
import type { CreditCard } from "@/lib/mockData"
import { getUserCreditScore, calculateApprovalOdds } from "@/lib/approval-odds"
import { trackWishlistSave, trackCardView } from "@/lib/analytics"
import { DevNav } from "@/components/DevNav"
import { ProfileButton } from "@/components/ProfileButton"
import { AccountSidebar } from "@/components/AccountSidebar"

// Map credit score words to numeric ranges
const mapCreditScoreToRange = (creditScore: string): string => {
  if (!creditScore) return '600-850';

  const score = creditScore.toLowerCase();

  // If already a numeric range, return it
  if (/\d+-\d+/.test(score)) return creditScore;

  // Map words to ranges
  if (score.includes('poor')) return '300-579';
  if (score.includes('fair')) return '580-669';
  if (score.includes('good') && score.includes('excellent')) return '670-799';
  if (score.includes('good') && score.includes('very good')) return '670-799';
  if (score.includes('good')) return '670-739';
  if (score.includes('very good')) return '740-799';
  if (score.includes('excellent') || score.includes('exceptional')) return '740-850';

  return '600-850';
}

const getCategoryDescription = (categoryName: string): string => {
  const descriptions: { [key: string]: string } = {
    'Dining': 'Restaurants, fast food, cafes, bars, and food delivery services',
    'Grocery Stores': 'Supermarkets, grocery stores, and food markets (excludes wholesale clubs)',
    'Gas Stations': 'Fuel purchases at gas stations and charging at EV stations',
    'Travel': 'Airlines, hotels, car rentals, cruises, taxis, trains, and travel agencies',
    'Entertainment': 'Movie theaters, concerts, sporting events, and amusement parks',
    'Streaming Services': 'Video and music streaming subscriptions like Netflix, Spotify, etc.',
    'Transit': 'Public transportation including buses, subways, trains, and ride-sharing',
    'Amazon': 'Purchases made directly on Amazon.com',
    'Wholesale Clubs': 'Warehouse stores like Costco, Sam\'s Club, and BJ\'s',
    'Drugstores': 'Pharmacies and drugstores like CVS, Walgreens, and Rite Aid',
    'Home Improvement': 'Hardware stores like Home Depot, Lowe\'s, and building supply stores',
    'Department Stores': 'Large retail stores like Target, Walmart, Macy\'s, etc.',
    'Utilities': 'Electric, gas, water, internet, and phone bill payments',
    'Sporting Goods Stores': 'Sports equipment, athletic apparel, and outdoor gear retailers',
    'Fitness Clubs': 'Gym memberships, yoga studios, and fitness centers',
    'Book Stores': 'Bookstores and book retailers',
    'Charities': 'Donations to registered charitable organizations',
    'Taxi': 'Taxi services and ride-sharing apps like Uber and Lyft',
    'Hotel': 'Hotel stays and resort accommodations',
  };

  return descriptions[categoryName] || `Purchases in the ${categoryName} category`;
}

const InfoTooltip = ({
  text,
  id,
  hoveredTooltip,
  setHoveredTooltip
}: {
  text: string | React.ReactNode;
  id: string;
  hoveredTooltip: string | null;
  setHoveredTooltip: (id: string | null) => void;
}) => {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    timeoutRef.current = setTimeout(() => {
      setHoveredTooltip(id);
    }, 250);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setHoveredTooltip(null);
  };

  return (
    <div className="relative inline-block">
      <Info
        className="w-3 h-3 text-gray-400 hover:text-[#386afc] cursor-help ml-1"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      />
      {hoveredTooltip === id && (
        <div className="absolute bottom-full right-0 mb-2 w-80 bg-white text-gray-800 text-xs rounded-lg p-3 shadow-lg border border-gray-200 z-50">
          <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-white"></div>
          {text}
        </div>
      )}
    </div>
  );
}

export default function CreditCardSearch() {
  const [creditScoreOpen, setCreditScoreOpen] = useState(false)
  const [annualFeeOpen, setAnnualFeeOpen] = useState(false)
  const [creditScoreFocused, setCreditScoreFocused] = useState(false)
  const [annualFeeFocused, setAnnualFeeFocused] = useState(false)
  const [personaOpen, setPersonaOpen] = useState(false)
  const [personaFocused, setPersonaFocused] = useState(false)
  const [selectedCreditScore, setSelectedCreditScore] = useState("")
  const [selectedAnnualFees, setSelectedAnnualFees] = useState<string[]>([])
  const [selectedPersona, setSelectedPersona] = useState("")
  const [selectedBonusCategory, setSelectedBonusCategory] = useState("")
  const [selectedTransferProgram, setSelectedTransferProgram] = useState("")
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [hoveredTooltip, setHoveredTooltip] = useState<string | null>(null)
  const [hoveredBenefitIndex, setHoveredBenefitIndex] = useState<number | null>(null)
  const [selectedBenefit, setSelectedBenefit] = useState<{title: string, desc: string} | null>(null)
  const [currentPage, setCurrentPage] = useState<"search" | "recent">("search")
  const [selectedCard, setSelectedCard] = useState<CreditCard | null>(null)
  const [cardDetails, setCardDetails] = useState<DetailedCreditCard | null>(null)
  const [loadingCardDetails, setLoadingCardDetails] = useState(false)
  const [cardGradient, setCardGradient] = useState<string>('from-gray-700 to-gray-900')
  const [searchQuery, setSearchQuery] = useState("")
  const [showResults, setShowResults] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [searchResults, setSearchResults] = useState<CreditCard[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [quizResults, setQuizResults] = useState<CreditCard[]>([])
  const [showQuizResults, setShowQuizResults] = useState(false)
  // Start in loading state if coming from quiz
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(() => {
    if (typeof window === 'undefined') return false;
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('fromQuiz') === 'true';
  })
  const quizLoadedRef = useRef(false)
  const [mounted, setMounted] = useState(false)
  const [bonusCategories, setBonusCategories] = useState<SpendBonusCategory[]>([])
  const [transferPrograms, setTransferPrograms] = useState<PointTransferProgram[]>([])
  const [bonusCategoryOpen, setBonusCategoryOpen] = useState(false)
  const [transferProgramOpen, setTransferProgramOpen] = useState(false)
  const [activeSearchParams, setActiveSearchParams] = useState({
    query: "",
    creditScore: "",
    annualFees: [] as string[],
    persona: "",
    bonusCategory: "",
    transferProgram: ""
  })
  const [categorySpending, setCategorySpending] = useState<{[key: string]: number}>({})
  const [showCalculatorInputs, setShowCalculatorInputs] = useState(false)
  const [showDevPopup, setShowDevPopup] = useState(false)
  const [showSignupModal, setShowSignupModal] = useState(false)
  const [userSessionId, setUserSessionId] = useState<string>('')
  const [selectedSpendLimit, setSelectedSpendLimit] = useState<{period: string, amount: number, categories: any[]} | null>(null)
  const [showAccountSidebar, setShowAccountSidebar] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')

  // Helper functions for delayed tooltip display
  const handleTooltipMouseEnter = (id: string) => {
    tooltipTimeoutRef.current = setTimeout(() => {
      setHoveredTooltip(id);
    }, 250);
  };

  const handleTooltipMouseLeave = () => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
      tooltipTimeoutRef.current = null;
    }
    setHoveredTooltip(null);
  };

  // Debounce search query to avoid too many searches while typing
  const debouncedSearchQuery = useDebounce(searchQuery, 300)

  // Load session ID and quiz results from localStorage on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const fromQuiz = urlParams.get('fromQuiz');

    // Handle quiz results FIRST before anything else
    if (!quizLoadedRef.current && fromQuiz === 'true') {
      quizLoadedRef.current = true;
      console.log('🎯 Loading quiz results from localStorage');

      const quizData = localStorage.getItem('quizResults');
      const sessionId = localStorage.getItem('user_session_id');

      if (quizData) {
        try {
          const cards = JSON.parse(quizData);
          console.log('✅ Loaded quiz results:', cards.length, 'cards');

          // Batch ALL state updates together
          setQuizResults(cards);
          setShowQuizResults(true);
          setIsLoadingQuiz(false);
          setMounted(true);
          if (sessionId) {
            setUserSessionId(sessionId);
          }

          // Load credit score asynchronously but don't wait
          (async () => {
            try {
              const { createClient } = await import('@/lib/supabase-client');
              const supabase = createClient();
              const { data } = await supabase
                .from('user_profiles')
                .select('credit_score_range')
                .eq('session_id', sessionId)
                .maybeSingle();

              if (data?.credit_score_range) {
                setSelectedCreditScore(data.credit_score_range);
              }
            } catch (error) {
              console.error('Error loading credit score:', error);
            }
          })();

          // Clean up after render
          setTimeout(() => {
            console.log('🧹 Cleaning up localStorage and URL');
            localStorage.removeItem('quizResults');
            window.history.replaceState({}, '', '/');
          }, 100);
        } catch (e) {
          console.error('❌ Error parsing quiz results:', e);
          setIsLoadingQuiz(false);
          setMounted(true);
        }
      } else {
        console.warn('⚠️ No quiz results in localStorage');
        setIsLoadingQuiz(false);
        setMounted(true);
      }
      return; // Exit early to avoid other state updates
    }

    // Normal page load (not from quiz)
    setMounted(true);

    const sessionId = localStorage.getItem('user_session_id');
    if (sessionId) {
      setUserSessionId(sessionId);
      console.log('📋 Loaded session ID for personalized results:', sessionId);

      // Load credit score
      (async () => {
        try {
          const { createClient } = await import('@/lib/supabase-client');
          const supabase = createClient();
          const { data } = await supabase
            .from('user_profiles')
            .select('credit_score_range')
            .eq('session_id', sessionId)
            .maybeSingle();

          if (data?.credit_score_range) {
            setSelectedCreditScore(data.credit_score_range);
            console.log('✅ Loaded credit score from profile:', data.credit_score_range);
          }
        } catch (error) {
          console.error('Error loading credit score:', error);
        }
      })();
    }

    const selectedCardSlug = localStorage.getItem('selectedCardSlug');
    if (selectedCardSlug) {
      localStorage.removeItem('selectedCardSlug');
      fetchCardDetailsBySlug(selectedCardSlug).then(card => {
        if (card) {
          setSelectedCard(card);
        }
      });
    }
  }, [])

  const creditScoreRef = useRef<HTMLDivElement>(null)
  const annualFeeRef = useRef<HTMLDivElement>(null)
  const personaRef = useRef<HTMLDivElement>(null)
  const bonusCategoryRef = useRef<HTMLDivElement>(null)
  const transferProgramRef = useRef<HTMLDivElement>(null)

  // Load bonus categories and transfer programs on component mount
  useEffect(() => {
    const loadFilterOptions = async () => {
      try {
        const [categories, programs] = await Promise.all([
          fetchSpendBonusCategories(),
          fetchPointTransferPrograms()
        ])
        setBonusCategories(categories)
        setTransferPrograms(programs)
      } catch (error) {
        console.error('Failed to load filter options:', error)
      }
    }
    
    loadFilterOptions()
  }, [])

  // Load card details when a card is selected
  useEffect(() => {
    if (selectedCard && selectedCard.slug) {
      setLoadingCardDetails(true)
      fetchCardDetailsBySlug(selectedCard.slug)
        .then(details => {
          console.log('[Frontend] ===== CARD DETAILS RECEIVED =====')
          console.log('[Frontend] Full details object:', JSON.stringify(details, null, 2))
          console.log('[Frontend] cardUrl:', details?.cardUrl)
          console.log('[Frontend] baseSpendEarnCurrency:', details?.baseSpendEarnCurrency)
          console.log('[Frontend] baseSpendAmount:', details?.baseSpendAmount)
          console.log('[Frontend] Benefits:', details?.benefits)
          setCardDetails(details)
          setLoadingCardDetails(false)
        })
        .catch(error => {
          console.error('Failed to load card details:', error)
          setLoadingCardDetails(false)
        })

      // Extract color from card image
      const imageUrl = selectedCard.image || (selectedCard as any).imageUrl;
      if (imageUrl) {
        const img = new Image()
        img.crossOrigin = 'Anonymous'
        img.src = imageUrl
        img.onload = () => {
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          if (!ctx) return

          canvas.width = img.width
          canvas.height = img.height
          ctx.drawImage(img, 0, 0)

          // Sample center area
          const centerX = Math.floor(img.width / 2)
          const centerY = Math.floor(img.height / 2)
          const sampleSize = 20

          let r = 0, g = 0, b = 0, count = 0

          for (let x = centerX - sampleSize; x < centerX + sampleSize; x++) {
            for (let y = centerY - sampleSize; y < centerY + sampleSize; y++) {
              if (x >= 0 && x < img.width && y >= 0 && y < img.height) {
                const pixel = ctx.getImageData(x, y, 1, 1).data
                r += pixel[0]
                g += pixel[1]
                b += pixel[2]
                count++
              }
            }
          }

          r = Math.floor(r / count)
          g = Math.floor(g / count)
          b = Math.floor(b / count)

          // Calculate luminance to detect dark cards (0-255 scale)
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b

          // If card is predominantly dark (luminance < 80), use grayscale gradient
          if (luminance < 80) {
            const lighterGray = Math.min(120, Math.floor(luminance * 1.5))
            const darkerGray = Math.floor(luminance * 0.6)
            setCardGradient(`from-[rgb(${lighterGray},${lighterGray},${lighterGray})] to-[rgb(${darkerGray},${darkerGray},${darkerGray})]`)
          } else {
            // For lighter cards, use color-based gradient but desaturate if needed
            const saturation = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b))

            // If saturation is too high on a mid-tone card, reduce it
            let finalR = r, finalG = g, finalB = b
            if (saturation > 50 && luminance < 150) {
              const avgColor = (r + g + b) / 3
              finalR = Math.floor((r + avgColor) / 2)
              finalG = Math.floor((g + avgColor) / 2)
              finalB = Math.floor((b + avgColor) / 2)
            }

            // Adjust saturation and lightness for better gradients
            const lighterR = Math.min(255, Math.floor(finalR * 1.2))
            const lighterG = Math.min(255, Math.floor(finalG * 1.2))
            const lighterB = Math.min(255, Math.floor(finalB * 1.2))

            const darkerR = Math.floor(finalR * 0.8)
            const darkerG = Math.floor(finalG * 0.8)
            const darkerB = Math.floor(finalB * 0.8)

            setCardGradient(`from-[rgb(${lighterR},${lighterG},${lighterB})] to-[rgb(${darkerR},${darkerG},${darkerB})]`)
          }
        }
      }
    }
  }, [selectedCard])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (creditScoreRef.current && !creditScoreRef.current.contains(event.target as Node)) {
        setCreditScoreOpen(false)
      }
      if (annualFeeRef.current && !annualFeeRef.current.contains(event.target as Node)) {
        setAnnualFeeOpen(false)
      }
      if (personaRef.current && !personaRef.current.contains(event.target as Node)) {
        setPersonaOpen(false)
      }
      if (bonusCategoryRef.current && !bonusCategoryRef.current.contains(event.target as Node)) {
        setBonusCategoryOpen(false)
      }
      if (transferProgramRef.current && !transferProgramRef.current.contains(event.target as Node)) {
        setTransferProgramOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const handleSearch = () => {
    console.log('handleSearch called with:', {
      searchQuery,
      selectedCreditScore,
      selectedAnnualFees,
      selectedPersona
    })

    setActiveSearchParams({
      query: searchQuery,
      creditScore: selectedCreditScore,
      annualFees: selectedAnnualFees,
      persona: selectedPersona,
      bonusCategory: selectedBonusCategory,
      transferProgram: selectedTransferProgram
    })
  }

  // Auto-search when activeSearchParams change
  useEffect(() => {
    console.log('activeSearchParams changed:', activeSearchParams)

    const hasAnySearchParam =
      activeSearchParams.query.trim() ||
      activeSearchParams.creditScore ||
      activeSearchParams.annualFees.length > 0 ||
      activeSearchParams.persona ||
      activeSearchParams.bonusCategory ||
      activeSearchParams.transferProgram;

    if (!hasAnySearchParam) {
      console.log('All search params empty, not searching')
      return
    }

    console.log('Starting search with params:', activeSearchParams)
    if (userSessionId) {
      console.log('🎯 Using personalized recommendations with session ID:', userSessionId)
    }
    setIsSearching(true)
    setShowResults(true)

    searchCreditCardsWithAPI(
      activeSearchParams.query,
      activeSearchParams.creditScore,
      activeSearchParams.annualFees.join(','),
      activeSearchParams.persona,
      activeSearchParams.bonusCategory,
      activeSearchParams.transferProgram,
      userSessionId || undefined
    ).then(results => {
      console.log('Search results received:', results)
      setSearchResults(results)
      setIsSearching(false)
    }).catch(error => {
      console.error('Search failed:', error)
      setSearchResults([])
      setIsSearching(false)
    })
  }, [activeSearchParams, userSessionId])

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  const creditScoreOptions = [
    "I don't know",
    "Poor: Below 580",
    "Fair: 580–669",
    "Good: 670–739",
    "Very Good: 740–799",
    "Exceptional: 800–850",
  ]

  const annualFeeOptions = [
    { value: "any", label: "Any of these" },
    { value: "$0", label: "$0", subtitle: "No Annual Fee" },
    { value: "$99 or less", label: "$99 or less", subtitle: "Low Fee" },
    { value: "$100–$299", label: "$100–$299", subtitle: "Mid-Tier" },
    { value: "$300–$599", label: "$300–$599", subtitle: "Premium" },
    { value: "$600+", label: "$600+", subtitle: "Luxury" },
  ]

  const personaOptions = [
    "Cashback",
    "Points",
  ]

  const container = {
    hidden: { opacity: 0, height: 0 },
    show: {
      opacity: 1,
      height: "auto",
      transition: {
        height: {
          duration: 0.4,
        },
        staggerChildren: 0.1,
      },
    },
    exit: {
      opacity: 0,
      height: 0,
      transition: {
        height: {
          duration: 0.3,
        },
        opacity: {
          duration: 0.2,
        },
      },
    },
  }

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.3,
      },
    },
    exit: {
      opacity: 0,
      y: -10,
      transition: {
        duration: 0.2,
      },
    },
  }

  const renderCardDetails = () => {
    // Calculate card URL availability - check cardDetails first (from API), then fallback to raw_data
    const cardUrl = cardDetails?.cardUrl || '';
    const hasCardUrl = !!cardUrl;

    console.log('[Render Card Details] URL Check:', {
      cardDetails: cardDetails,
      cardDetailsUrl: cardDetails?.cardUrl,
      finalUrl: cardUrl,
      hasCardUrl
    });

    return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-end">
            <button
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-2 rounded-lg font-medium transition-colors flex items-center gap-2"
              onClick={() => setSelectedCard(null)}
            >
              ← Search Again
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column */}
            {loadingCardDetails ? (
              <div className="lg:col-span-2 flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#386afc]"></div>
                <span className="ml-3 text-gray-600">Loading card details...</span>
              </div>
            ) : (
              <div className="lg:col-span-2 space-y-6 overflow-visible">
                {/* Card Title */}
                <div>
                  {/* Header with Badges */}
                  <div className="flex items-center gap-3 mb-6">
                    <h1 className="text-3xl font-bold text-gray-900">
                      {cardDetails?.name || selectedCard?.name || 'Credit Card'}
                    </h1>
                    {cardDetails?.categories && cardDetails.categories.length > 0 && (
                      <>
                        <div className="bg-green-100 text-green-800 px-4 py-2 rounded-full text-base font-medium">
                          {cardDetails.categories[0]}
                        </div>
                        {cardDetails.categories[1] && (
                          <div className="bg-purple-100 text-purple-800 px-4 py-2 rounded-full text-base font-medium">
                            {cardDetails.categories[1]}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Cashback Benefits */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6 overflow-visible">
                    {/* Always show base spend as first box */}
                    {(() => {
                      const baseSpendAmount = cardDetails?.baseSpendAmount || 1;
                      const baseSpendEarnCurrency = (cardDetails?.baseSpendEarnCurrency || 'cashback').toLowerCase();
                      const isPoints = baseSpendEarnCurrency === 'points' || baseSpendEarnCurrency === 'miles' || baseSpendEarnCurrency === 'rewards';
                      const earnSymbol = isPoints ? 'X' : '%';

                      console.log('[Rewards Display] cardDetails:', cardDetails);
                      console.log('[Rewards Display] baseSpendAmount:', baseSpendAmount);
                      console.log('[Rewards Display] baseSpendEarnCurrency:', baseSpendEarnCurrency);
                      console.log('[Rewards Display] isPoints:', isPoints);
                      console.log('[Rewards Display] earnSymbol:', earnSymbol);

                      return (
                        <div
                          className="bg-white border border-gray-200 rounded-lg p-3 text-center shadow-sm relative"
                          onMouseEnter={() => handleTooltipMouseEnter('detail-base-earn')}
                          onMouseLeave={handleTooltipMouseLeave}
                        >
                          <h3 className="font-semibold text-gray-700 mb-1 text-xs line-clamp-2">Everything Else</h3>
                          <p className="text-gray-900 font-bold text-2xl">{baseSpendAmount}{earnSymbol}</p>
                          {hoveredTooltip === 'detail-base-earn' && (
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-50 pointer-events-none">
                              <div className="text-left">
                                Earn rate for all other purchases that don't fall into specific bonus categories
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {selectedCard?.spendBonusCategories && selectedCard.spendBonusCategories.length > 0 ? (
                      // Use search results (correctly sorted with matched category first)
                      selectedCard.spendBonusCategories
                        .slice(0, 3).map((category: any, index: number) => {
                        const baseSpendEarnCurrency = (cardDetails?.baseSpendEarnCurrency || (selectedCard as any)?.baseSpendEarnCurrency || 'cashback').toLowerCase();
                        const isPoints = baseSpendEarnCurrency === 'points' || baseSpendEarnCurrency === 'miles' || baseSpendEarnCurrency === 'rewards';
                        const earnSymbol = isPoints ? 'X' : '%';
                        return (
                        <div
                          key={index}
                          className="bg-white border border-gray-200 rounded-lg p-3 text-center shadow-sm relative"
                          onMouseEnter={() => handleTooltipMouseEnter(`detail-bonus-cat-${index}`)}
                          onMouseLeave={handleTooltipMouseLeave}
                        >
                          <h3 className="font-semibold text-gray-700 mb-1 text-xs line-clamp-2">{category.spendBonusCategoryName}</h3>
                          <p className="text-gray-900 font-bold text-2xl">{category.earnMultiplier}{earnSymbol}</p>
                          {hoveredTooltip === `detail-bonus-cat-${index}` && (
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-50 pointer-events-none">
                            <div className="text-left">
                              {getCategoryDescription(category.spendBonusCategoryName)}
                              {category.isSpendLimit === 1 && category.spendLimit > 0 && (
                                <div className="mt-2 pt-2 border-t border-[#386afc] text-red-600 font-semibold">
                                  {category.spendLimitResetPeriod}ly spend limit of ${category.spendLimit.toLocaleString()}
                                </div>
                              )}
                            </div>
                            </div>
                          )}
                        </div>
                        );
                      })
                    ) : cardDetails?.spendBonusCategories && cardDetails.spendBonusCategories.length > 0 ? (
                      // Fallback to cardDetails if selectedCard doesn't have categories
                      cardDetails.spendBonusCategories
                        .slice(0, 3).map((category: any, index: number) => {
                        const baseSpendEarnCurrency = (cardDetails?.baseSpendEarnCurrency || 'cashback').toLowerCase();
                        const isPoints = baseSpendEarnCurrency === 'points' || baseSpendEarnCurrency === 'miles' || baseSpendEarnCurrency === 'rewards';
                        const earnSymbol = isPoints ? 'X' : '%';
                        return (
                        <div
                          key={index}
                          className="bg-white border border-gray-200 rounded-lg p-3 text-center shadow-sm relative"
                          onMouseEnter={() => handleTooltipMouseEnter(`detail-fallback-cat-${index}`)}
                          onMouseLeave={handleTooltipMouseLeave}
                        >
                          <h3 className="font-semibold text-gray-700 mb-1 text-xs line-clamp-2">{category.spendBonusCategoryName}</h3>
                          <p className="text-gray-900 font-bold text-2xl">{category.earnMultiplier}{earnSymbol}</p>
                          {hoveredTooltip === `detail-fallback-cat-${index}` && (
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-50 pointer-events-none">
                              <div className="text-left">
                                {getCategoryDescription(category.spendBonusCategoryName)}
                                {category.isSpendLimit === 1 && category.spendLimit > 0 && (
                                  <div className="mt-2 pt-2 border-t border-[#386afc] text-red-600 font-semibold">
                                    {category.spendLimitResetPeriod}ly spend limit of ${category.spendLimit.toLocaleString()}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                        );
                      })
                    ) : null}
                  </div>

                  {/* Card Info Split */}
                  <div className="flex gap-3 mb-6">
                    <div className="bg-gray-100 rounded-lg p-3 border border-gray-200 flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        <div
                          className="relative cursor-pointer"
                          onMouseEnter={() => handleTooltipMouseEnter('detail-sub')}
                          onMouseLeave={handleTooltipMouseLeave}
                          onClick={() => {
                            const rawData = (cardDetails as any)?.raw_data || (selectedCard as any)?.rawData;
                            const rawDataObj = Array.isArray(rawData) && rawData.length > 0 ? rawData[0] : rawData || {};
                            const bonusDesc = (cardDetails as any)?.signupBonusDesc || rawDataObj.signupBonusDesc || '';
                            const requiredSpend = rawDataObj.signupBonusSpend || 0;
                            const timeframeLength = rawDataObj.signupBonusLength || 0;
                            const timeframePeriod = rawDataObj.signupBonusLengthPeriod || 'Days';

                            let detailsText = bonusDesc;
                            if (requiredSpend > 0 || timeframeLength > 0) {
                              detailsText += '\n\n';
                              if (requiredSpend > 0) {
                                detailsText += `Required Spend: $${requiredSpend.toLocaleString()}\n`;
                              }
                              if (timeframeLength > 0) {
                                detailsText += `Timeframe: ${timeframeLength} ${timeframePeriod}\n`;
                              }
                            }
                            detailsText += '\n\nA sign-up bonus (SUB) is a one-time reward you earn after meeting the spending requirement within the specified timeframe. This is typically one of the most valuable benefits of getting a new credit card.';

                            setSelectedBenefit({
                              title: 'Sign-Up Bonus (SUB)',
                              desc: detailsText
                            });
                          }}
                        >
                          <span className="text-gray-600 text-sm">SUB: </span>
                          <span className="font-bold text-base whitespace-nowrap">{cardDetails?.signupBonus || selectedCard?.sub || 'No SUB'}</span>
                          {hoveredTooltip === 'detail-sub' && (
                            <div className="absolute bottom-full left-0 mb-2 w-80 bg-white border-2 border-[#386afc] text-gray-800 text-xs rounded-lg p-4 shadow-xl z-50 pointer-events-none">
                            <div className="font-bold text-sm mb-2 text-[#386afc]">Sign-Up Bonus (SUB)</div>
                            <div className="space-y-1">
                              {(() => {
                                const rawData = (cardDetails as any)?.raw_data || (selectedCard as any)?.rawData;
                                const rawDataObj = Array.isArray(rawData) && rawData.length > 0 ? rawData[0] : rawData || {};
                                return (
                                  <>
                                    {rawDataObj.signupBonusSpend > 0 && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Required Spend:</span>
                                        <span className="font-semibold">${rawDataObj.signupBonusSpend.toLocaleString()}</span>
                                      </div>
                                    )}
                                    {rawDataObj.signupBonusLength > 0 && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Timeframe:</span>
                                        <span className="font-semibold">{rawDataObj.signupBonusLength} {rawDataObj.signupBonusLengthPeriod || 'Days'}</span>
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                              <div className="pt-2 mt-2 border-t border-gray-200 text-gray-600">
                                One-time reward earned after meeting the spending requirement
                              </div>
                              <div className="text-[#386afc] text-xs mt-2 font-medium">
                                Click for full details
                              </div>
                            </div>
                            </div>
                          )}
                        </div>
                        <div className="ml-auto text-right whitespace-nowrap">
                          <div
                            className="relative inline-block"
                            onMouseEnter={() => handleTooltipMouseEnter('detail-credit-score')}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            <span className="text-gray-600 text-sm">Credit Score: </span>
                            <span className="font-bold text-[#386afc] text-base">{mapCreditScoreToRange(cardDetails?.creditScoreRange || selectedCard?.creditScoreRange || '')}</span>
                            {hoveredTooltip === 'detail-credit-score' && (
                              <div className="absolute bottom-full right-0 mb-2 w-72 bg-white border-2 border-[#386afc] text-gray-800 text-xs rounded-lg p-4 shadow-xl z-50 whitespace-normal text-left pointer-events-none">
                                <div className="font-bold text-sm mb-2 text-[#386afc]">Credit Score Range</div>
                                <p className="leading-relaxed">The typical credit score range required for approval. Higher scores increase your approval odds.</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-100 rounded-lg p-3 border border-gray-200 flex-shrink-0">
                      <div className="flex items-center gap-3 whitespace-nowrap">
                        <div
                          className="relative inline-block"
                          onMouseEnter={() => handleTooltipMouseEnter('detail-annual-fee')}
                          onMouseLeave={handleTooltipMouseLeave}
                        >
                          <span className="text-gray-600 text-sm">Annual Fee: </span>
                          <span className="font-bold text-base">{cardDetails?.annualFee || selectedCard?.annualFee || '$0'}</span>
                          {hoveredTooltip === 'detail-annual-fee' && (
                            <div className="absolute bottom-full left-0 mb-2 w-72 bg-white border-2 border-[#386afc] text-gray-800 text-xs rounded-lg p-4 shadow-xl z-50 whitespace-normal pointer-events-none">
                              <div className="font-bold text-sm mb-2 text-[#386afc]">Annual Fee</div>
                              <p className="leading-relaxed">The yearly cost to keep this card active. Cards with higher fees often offer premium benefits and rewards.</p>
                            </div>
                          )}
                        </div>
                        <div
                          className="relative inline-block"
                          onMouseEnter={() => handleTooltipMouseEnter('detail-foreign-fee')}
                          onMouseLeave={handleTooltipMouseLeave}
                        >
                          <span className="text-gray-600 text-sm">Foreign Fee: </span>
                          <span className="font-bold text-base">{cardDetails?.foreignFee || selectedCard?.foreignFee || 'None'}</span>
                          {hoveredTooltip === 'detail-foreign-fee' && (
                            <div className="absolute bottom-full right-0 mb-2 w-72 bg-white border-2 border-[#386afc] text-gray-800 text-xs rounded-lg p-4 shadow-xl z-50 whitespace-normal text-left pointer-events-none">
                              <div className="font-bold text-sm mb-2 text-[#386afc]">Foreign Transaction Fee</div>
                              <p className="leading-relaxed">Fee charged for transactions made in foreign currencies or outside your home country. None means no extra charges abroad.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Web Summary */}
                <div className="bg-blue-50 rounded-lg p-6 border border-blue-200 mb-6">
                  <h3 className="font-semibold text-gray-900 mb-3 text-lg">About This Card</h3>
                  <p className="text-gray-700 text-sm leading-relaxed">
                    {cardDetails?.description || selectedCard?.description || 'Card description coming soon. This card offers valuable rewards and benefits for cardholders.'}
                  </p>
                </div>

                {/* Pros and Cons */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Pros */}
                  <div className="bg-white rounded-lg p-6 border-2 border-green-500">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <h3 className="font-semibold text-gray-900 text-lg">Pros</h3>
                    </div>
                    <ul className="space-y-3">
                      {cardDetails?.benefits && cardDetails.benefits.length > 0 ? (
                        cardDetails.benefits.map((benefit: any, index: number) => (
                          <li
                            key={index}
                            className="flex items-start gap-3 cursor-pointer transition-all"
                            onMouseEnter={() => setHoveredBenefitIndex(index)}
                            onMouseLeave={() => setHoveredBenefitIndex(null)}
                            onClick={() => {
                              console.log('[Click] Opening benefit:', benefit.benefitTitle);
                              setSelectedBenefit({ title: benefit.benefitTitle, desc: benefit.benefitDesc });
                            }}
                          >
                            <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                            <span className={`text-gray-700 text-sm ${hoveredBenefitIndex === index ? 'italic text-[#386afc]' : ''}`}>
                              {benefit.benefitTitle}
                            </span>
                          </li>
                        ))
                      ) : cardDetails?.pros && cardDetails.pros.length > 0 ? (
                        cardDetails.pros.map((pro, index) => (
                          <li key={index} className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                            <span className="text-gray-700 text-sm">{pro}</span>
                          </li>
                        ))
                      ) : (
                        <>
                          <li className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                            <span className="text-gray-700 text-sm">Competitive rewards program</span>
                          </li>
                          <li className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                            <span className="text-gray-700 text-sm">Good customer service</span>
                          </li>
                          <li className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                            <span className="text-gray-700 text-sm">Mobile app management</span>
                          </li>
                        </>
                      )}
                    </ul>
                  </div>

                  {/* Cons */}
                  <div className="bg-white rounded-lg p-6 border-2 border-red-500">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <h3 className="font-semibold text-gray-900 text-lg">Cons</h3>
                    </div>
                    <ul className="space-y-3">
                      {(() => {
                        const allCons: Array<{text: string, isSpendLimit: boolean, period?: string, amount?: number, categories?: any[]}> = [];
                        const rawData = (cardDetails as any)?.raw_data || (selectedCard as any)?.rawData;
                        const rawDataObj = Array.isArray(rawData) && rawData.length > 0 ? rawData[0] : rawData || {};
                        const spendBonusCategories = rawDataObj.spendBonusCategory || [];

                        // Add cons from cardDetails.cons if they exist
                        if (cardDetails?.cons && cardDetails.cons.length > 0) {
                          cardDetails.cons.forEach((con: string) => {
                            allCons.push({text: con, isSpendLimit: false});
                          });
                        }

                        // Group spend limit categories by period and amount
                        const spendLimitGroups: {[key: string]: any[]} = {};
                        spendBonusCategories.forEach((category: any) => {
                          if (category.isSpendLimit === 1 && category.spendLimit > 0) {
                            const normalizedPeriod = (category.spendLimitResetPeriod || '').toLowerCase();
                            const key = `${normalizedPeriod}_${category.spendLimit}`;
                            if (!spendLimitGroups[key]) {
                              spendLimitGroups[key] = [];
                            }
                            spendLimitGroups[key].push(category);
                          }
                        });

                        // Add spend limit cons
                        Object.entries(spendLimitGroups).forEach(([key, categories]) => {
                          const category = categories[0];
                          const period = category.spendLimitResetPeriod?.toLowerCase() || 'period';
                          const formattedPeriod = period.charAt(0).toUpperCase() + period.slice(1).toLowerCase();
                          const conText = `${formattedPeriod}ly spend limit of $${category.spendLimit.toLocaleString()}`;
                          allCons.push({
                            text: conText,
                            isSpendLimit: true,
                            period: formattedPeriod,
                            amount: category.spendLimit,
                            categories: categories
                          });
                        });

                        // If no cons at all, show a default message
                        if (allCons.length === 0) {
                          return (
                            <li className="flex items-start gap-3">
                              <div className="w-2 h-2 bg-gray-400 rounded-full mt-2 flex-shrink-0"></div>
                              <span className="text-gray-500 text-sm italic">No notable drawbacks</span>
                            </li>
                          );
                        }

                        return allCons.map((con, index) => (
                          <li key={index} className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></div>
                            {con.isSpendLimit ? (
                              <span
                                className="text-gray-700 text-sm hover:italic cursor-pointer"
                                onClick={() => setSelectedSpendLimit({
                                  period: con.period!,
                                  amount: con.amount!,
                                  categories: con.categories!
                                })}
                              >
                                {con.text}
                              </span>
                            ) : (
                              <span className="text-gray-700 text-sm">{con.text}</span>
                            )}
                          </li>
                        ));
                      })()}
                    </ul>
                  </div>
                </div>
              </div>
            )}

          {/* Right Column */}
          <div className="lg:col-span-1 space-y-6">
              {/* Card Image */}
              <div className="bg-white rounded-lg p-4 border border-gray-200 overflow-hidden min-h-[280px]">
                <FloatingCard 
                  imgSrc={cardDetails?.image || selectedCard?.image || "/placeholder.svg"}
                  creditCardName={cardDetails?.name || selectedCard?.name || "Credit Card"}
                />
                
                <button
                  className="w-full bg-gray-900 text-white py-3 rounded-lg font-medium hover:bg-gray-800 transition-colors mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={() => {
                    console.log('[Button Click] cardUrl:', cardUrl);
                    console.log('[Button Click] hasCardUrl:', hasCardUrl);
                    console.log('[Button Click] cardDetails:', cardDetails);
                    console.log('[Button Click] cardDetails.cardUrl:', cardDetails?.cardUrl);

                    if (cardUrl) {
                      window.open(cardUrl, '_blank', 'noopener,noreferrer');
                    } else {
                      alert('Card website URL not available for this card.');
                    }
                  }}
                  disabled={!hasCardUrl}
                >
                  Visit The Card's Site
                </button>
                
                <button
                  className="w-full bg-blue-50 text-[#386afc] py-3 rounded-lg font-medium hover:bg-blue-100 transition-colors mt-2 border border-blue-200"
                  onClick={async () => {
                    if (selectedCard) {
                      const cardKey = (selectedCard as any).cardKey || selectedCard.slug || '';
                      const approvalOdds = getApprovalOddsForCard(selectedCard);

                      try {
                        const response = await fetch('/api/wishlist', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json'
                          },
                          body: JSON.stringify({
                            sessionId: userSessionId,
                            cardKey,
                            cardSlug: selectedCard.slug || '',
                            userCreditScore: selectedCreditScore,
                            cardCreditScoreRange: selectedCard.creditScoreRange,
                            approvalOdds
                          })
                        });

                        if (response.ok) {
                          alert('Card saved to your wishlist!');
                          trackWishlistSave(
                            cardKey,
                            selectedCard.slug || '',
                            selectedCreditScore,
                            selectedCard.creditScoreRange,
                            approvalOdds
                          );
                        } else if (response.status === 409) {
                          alert('This card is already in your wishlist!');
                        } else {
                          alert('Failed to save card. Please try again.');
                        }
                      } catch (error) {
                        console.error('Error saving to wishlist:', error);
                        alert('Failed to save card. Please try again.');
                      }
                    }
                  }}
                >
                  Save this card for later
                </button>
                
                <div
                  className="mt-4 relative"
                  onMouseEnter={() => handleTooltipMouseEnter('detail-apr')}
                  onMouseLeave={handleTooltipMouseLeave}
                >
                  <div className="text-sm text-gray-900 font-semibold mb-1">
                    APR <span className="font-normal">{cardDetails?.apr || selectedCard?.apr || 'Variable'}</span>
                  </div>
                  {/* Green text reserved for 0% intro APR offers only */}
                  {(cardDetails?.introApr || selectedCard?.introApr) && (
                    <div className="text-sm text-green-600">
                      {cardDetails?.introApr || selectedCard?.introApr}
                    </div>
                  )}
                  {hoveredTooltip === 'detail-apr' && (
                    <div className="absolute bottom-full left-0 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-50 pointer-events-none">
                      Annual Percentage Rate (APR) is the interest rate charged on unpaid balances. Lower is better if you carry a balance
                    </div>
                  )}
                </div>
              </div>

              {/* Value Calculator */}
              <div className="bg-white rounded-lg p-4 border border-gray-200">
                <div className="text-center mb-4">
                  <h3 className="text-sm font-semibold text-gray-600 mb-2">
                    Calculate your annual card value
                  </h3>
                  <div className="relative inline-block">
                    <div
                      className="text-4xl font-bold text-green-500 mb-3 cursor-help inline-flex items-center gap-1"
                      id="calculated-value"
                      onMouseEnter={() => handleTooltipMouseEnter('value-total-tooltip')}
                      onMouseLeave={handleTooltipMouseLeave}
                    >
                      $0
                    </div>
                    {hoveredTooltip === 'value-total-tooltip' && cardDetails && (
                      <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-80 bg-white text-gray-800 text-xs rounded-lg p-3 shadow-lg border border-gray-200 z-50">
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-b-4 border-transparent border-b-white"></div>
                        {(() => {
                          const isPoints = cardDetails?.baseSpendEarnCurrency?.toLowerCase() === 'points';
                          const earnSymbol = isPoints ? 'x' : '%';
                          const annualFee = cardDetails?.annualFee ? parseInt(cardDetails.annualFee.replace(/[^0-9]/g, '')) || 0 : 0;
                          let calcBreakdown = [];
                          let totalRewards = 0;

                          if (cardDetails.spendBonusCategories && cardDetails.spendBonusCategories.length > 0) {
                            cardDetails.spendBonusCategories.forEach((cat: any) => {
                              const monthlySpending = categorySpending[cat.spendBonusCategoryName] || 0;
                              const multiplier = cat.earnMultiplier || 1;
                              const annualSpending = monthlySpending * 12; // Always monthly, multiply by 12
                              const catReward = isPoints
                                ? annualSpending * multiplier * 0.01
                                : annualSpending * (multiplier / 100);
                              totalRewards += catReward;
                              calcBreakdown.push(
                                `• ${cat.spendBonusCategoryName}: $${monthlySpending.toLocaleString()}/mo × 12 × ${multiplier}${earnSymbol} = $${Math.round(catReward).toLocaleString()}`
                              );
                            });
                          }

                          return (
                            <div className="text-left space-y-2">
                              <div className="font-semibold text-gray-900 mb-2">Calculation Breakdown:</div>
                              <div className="text-xs space-y-1">
                                <div className="font-medium text-gray-700 mb-1">Rewards Earned:</div>
                                {calcBreakdown.map((line, i) => <div key={i}>{line}</div>)}
                                <div className="border-t border-gray-300 my-2 pt-2">
                                  <div className="font-medium">Total Rewards: ${Math.round(totalRewards).toLocaleString()}</div>
                                  <div>Annual Fee: -${annualFee.toLocaleString()}</div>
                                  <div className="font-bold text-green-600 mt-1">Net Value: ${Math.max(0, Math.round(totalRewards - annualFee)).toLocaleString()}</div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Show placeholder input when not expanded */}
                  {!showCalculatorInputs ? (
                    <div className="mb-4">
                      <input
                        type="text"
                        placeholder="Click to enter monthly spending"
                        className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg text-center text-sm focus:outline-none focus:border-blue-500 bg-white cursor-pointer hover:border-blue-400 transition-colors"
                        onClick={() => setShowCalculatorInputs(true)}
                        readOnly
                      />
                    </div>
                  ) : (
                    /* Dynamic Category Inputs - Show when clicked */
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.4, ease: 'easeInOut' }}
                      className="space-y-3 mb-4 overflow-hidden"
                    >
                      <div className="flex justify-between items-center mb-3">
                        <div className="text-xs text-gray-500 italic">
                          Enter your monthly spending
                        </div>
                        <button
                          onClick={() => setShowCalculatorInputs(false)}
                          className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
                        >
                          Minimize
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                      </div>
                      {cardDetails?.spendBonusCategories && cardDetails.spendBonusCategories.length > 0 ? (
                        cardDetails.spendBonusCategories.map((category: any, index: number) => {
                          const isPoints = cardDetails?.baseSpendEarnCurrency?.toLowerCase() === 'points';
                          const earnSymbol = isPoints ? 'X' : '%';
                          return (
                            <div key={index} className="flex items-center gap-2">
                              <div className="flex-1">
                                <label className="text-xs text-gray-600 block text-left mb-1">
                                  {category.spendBonusCategoryName} ({category.earnMultiplier}{earnSymbol})
                                </label>
                                <input
                                  type="text"
                                  placeholder="$0"
                                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
                                  onChange={(e) => {
                                    const value = e.target.value.replace(/[^0-9]/g, '');
                                    const spending = value ? parseInt(value) : 0;

                                    setCategorySpending(prev => ({
                                      ...prev,
                                      [category.spendBonusCategoryName]: spending
                                    }));

                                    // Calculate total value
                                    const newSpending = {
                                      ...categorySpending,
                                      [category.spendBonusCategoryName]: spending
                                    };

                                    let totalValue = 0;
                                    cardDetails.spendBonusCategories.forEach((cat: any) => {
                                      const catSpending = newSpending[cat.spendBonusCategoryName] || 0;
                                      const multiplier = cat.earnMultiplier || 1;
                                      const annualSpending = catSpending * 12; // Always monthly, multiply by 12
                                      if (isPoints) {
                                        totalValue += annualSpending * multiplier * 0.01;
                                      } else {
                                        totalValue += annualSpending * (multiplier / 100);
                                      }
                                    });

                                    const annualFee = cardDetails?.annualFee ?
                                      parseInt(cardDetails.annualFee.replace(/[^0-9]/g, '')) || 0 : 0;

                                    totalValue = Math.max(0, totalValue - annualFee);

                                    document.getElementById('calculated-value')!.textContent = `$${Math.round(totalValue).toLocaleString()}`;
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <input
                          type="text"
                          placeholder="$4,000"
                          className="w-full px-3 py-2 border border-gray-300 rounded text-center text-sm focus:outline-none focus:border-blue-500 bg-white"
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^0-9]/g, '');
                            if (value) {
                              const spending = parseInt(value);
                              const annualSpending = spending * 12; // Always monthly, multiply by 12
                              const baseRate = cardDetails?.baseSpendAmount || 1;
                              const cashback = Math.round(annualSpending * (baseRate / 100));
                              const annualFee = cardDetails?.annualFee ?
                                parseInt(cardDetails.annualFee.replace(/[^0-9]/g, '')) || 0 : 0;
                              const totalValue = Math.max(0, cashback - annualFee);
                              document.getElementById('calculated-value')!.textContent = `$${totalValue.toLocaleString()}`;
                            } else {
                              document.getElementById('calculated-value')!.textContent = '$0';
                            }
                          }}
                        />
                      )}
                    </motion.div>
                  )}
                </div>

                <button
                  className="w-full bg-blue-500 text-white py-3 rounded-lg font-medium hover:bg-blue-600 transition-colors"
                  onClick={() => setShowDevPopup(true)}
                >
                  Compare Cards
                </button>
              </div>
          </div>
        </div>
          
        </div>
      </div>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-6">
          <div className="relative">
            <button
              onClick={() => setShowLoginModal(false)}
              className="absolute -top-2 -right-2 bg-white rounded-full w-8 h-8 flex items-center justify-center shadow-lg hover:bg-gray-100 z-10"
            >
              ×
            </button>
            <div className="w-full max-w-sm">
              <LoginForm
                onSuccess={() => setShowLoginModal(false)}
                onSwitchToSignup={() => {
                  setShowLoginModal(false)
                  setShowSignupModal(true)
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Signup Modal */}
      {showSignupModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-6">
          <div className="relative">
            <button
              onClick={() => setShowSignupModal(false)}
              className="absolute -top-2 -right-2 bg-white rounded-full w-8 h-8 flex items-center justify-center shadow-lg hover:bg-gray-100 z-10"
            >
              ×
            </button>
            <div className="w-full max-w-sm">
              <SignupForm
                onSuccess={() => setShowSignupModal(false)}
                onSwitchToLogin={() => {
                  setShowSignupModal(false)
                  setShowLoginModal(true)
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Development Popup */}
      {showDevPopup && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-6">
          <div className="bg-white rounded-lg p-8 max-w-md shadow-xl">
            <h3 className="text-xl font-bold text-gray-900 mb-3">Coming Soon</h3>
            <p className="text-gray-600 mb-6">
              This feature is still in development. Check back soon!
            </p>
            <button
              onClick={() => setShowDevPopup(false)}
              className="w-full bg-blue-500 text-white py-3 rounded-lg font-medium hover:bg-blue-600 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
  }

  const getApprovalOddsForCard = (card: CreditCard): string => {
    // Use the approval odds calculated by the API (which uses the user's quiz profile)
    // instead of recalculating on the frontend
    return card.approvalOdds || '70%';
  }

  const getCardGradient = (card: CreditCard, index: number): string => {
    // Generate gradient based on card name to match card colors
    const name = card.name?.toLowerCase() || '';
    const slug = (card as any).slug?.toLowerCase() || '';

    // Brand-specific overrides for co-branded retail cards
    if (name.includes('pottery barn') || slug.includes('potterybarn')) return 'from-gray-800 via-gray-900 to-black';
    if (name.includes('west elm') || slug.includes('westelm')) return 'from-gray-700 via-gray-800 to-gray-900';
    if (name.includes('williams sonoma') || slug.includes('williamssonoma')) return 'from-gray-700 via-gray-800 to-gray-900';
    if (name.includes('key rewards')) return 'from-gray-700 via-gray-800 to-gray-900';

    // American Express specific cards
    if (slug.includes('morganstanley') && (name.includes('blue') || slug.includes('blue'))) return 'from-blue-600 via-blue-700 to-blue-800';
    if (slug.includes('morganstanley') && slug.includes('platinum')) return 'from-blue-500 via-blue-600 to-blue-700';

    // Detect card color from name (check specific colors before general patterns)
    if (name.includes('black') || name.includes('onyx')) return 'from-gray-800 via-gray-900 to-black';
    if (name.includes('sapphire') || name.includes('blue cash') || name.includes('blue') && !name.includes('business')) return 'from-blue-500 via-blue-600 to-blue-700';
    if (name.includes('gold') || name.includes('premier')) return 'from-amber-400 via-yellow-500 to-amber-600';
    if (name.includes('platinum')) return 'from-slate-300 via-slate-400 to-slate-500';
    if (name.includes('green')) return 'from-green-500 via-green-600 to-green-700';
    if (name.includes('red')) return 'from-red-500 via-red-600 to-red-700';
    if (name.includes('silver') || name.includes('grey') || name.includes('gray')) return 'from-gray-400 via-gray-500 to-gray-600';
    if (name.includes('rose')) return 'from-rose-400 via-pink-500 to-rose-600';
    if (name.includes('venture')) return 'from-red-600 via-orange-600 to-red-700';
    if (name.includes('freedom')) return 'from-blue-600 via-indigo-600 to-blue-700';
    if (name.includes('quicksilver')) return 'from-slate-400 via-gray-400 to-slate-500';
    if (name.includes('spark')) return 'from-orange-500 via-red-500 to-orange-600';
    if (name.includes('ink')) return 'from-purple-600 via-indigo-700 to-purple-800';
    if (name.includes('marriott')) return 'from-red-600 via-purple-600 to-red-700';
    if (name.includes('hilton')) return 'from-slate-200 via-gray-300 to-slate-400';
    if (name.includes('hyatt')) return 'from-purple-600 via-fuchsia-600 to-purple-700';
    if (name.includes('custom cash')) return 'from-blue-500 via-cyan-500 to-blue-600';

    // Default varied gradients based on index
    const gradients = [
      'from-blue-500 via-cyan-500 to-blue-600',
      'from-purple-500 via-pink-500 to-purple-600',
      'from-green-500 via-teal-500 to-green-600',
      'from-orange-500 via-amber-500 to-orange-600',
      'from-indigo-500 via-purple-500 to-indigo-600',
      'from-teal-500 via-cyan-500 to-teal-600',
      'from-rose-500 via-pink-500 to-rose-600',
      'from-emerald-500 via-green-500 to-emerald-600',
    ];

    return gradients[index % gradients.length];
  }

  const recentSearches = [
    { query: "Best cashback cards for students", creditScore: "Fair: 580–669", annualFee: "$0 (No Annual Fee)" },
    { query: "No annual fee travel rewards cards", creditScore: "Good: 670–739", annualFee: "$0 (No Annual Fee)" },
    {
      query: "Credit cards for building credit history",
      creditScore: "Poor: Below 580",
      annualFee: "$99 or less (Low Fee)",
    },
    {
      query: "Premium cards with airport lounge access",
      creditScore: "Exceptional: 800–850",
      annualFee: "$300–$599 (Premium)",
    },
    {
      query: "Business credit cards with high limits",
      creditScore: "Very Good: 740–799",
      annualFee: "$100–$299 (Mid-Tier)",
    },
    { query: "Cards with 0% intro APR offers", creditScore: "Good: 670–739", annualFee: "$0 (No Annual Fee)" },
    { query: "Grocery store rewards credit cards", creditScore: "Fair: 580–669", annualFee: "$99 or less (Low Fee)" },
    { query: "Gas station cashback cards", creditScore: "Good: 670–739", annualFee: "$0 (No Annual Fee)" },
  ];

  const renderRecentSearches = () => (
    <div className="min-h-screen bg-white">
      <div className="container mx-auto px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-3xl font-semibold text-gray-800">Recent Searches</h1>
            <Button
              variant="ghost"
              onClick={() => setCurrentPage("search")}
              className="text-[#386afc] hover:bg-blue-50"
            >
              ← Search Again
            </Button>
          </div>

          <div className="space-y-4">
            {recentSearches.map((search, index) => (
              <div
                key={index}
                className="w-full bg-white border border-gray-200 rounded-lg p-6 hover:border-[#386afc] hover:shadow-md transition-all duration-200 cursor-pointer"
                onClick={() => setCurrentPage("search")}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <History className="w-5 h-5 text-gray-400 flex-shrink-0" />
                    <span className="text-gray-700 font-medium text-lg">{search.query}</span>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="bg-blue-50 text-[#386afc] px-3 py-1 rounded-full font-medium">
                      {search.creditScore}
                    </div>
                    <div className="bg-green-50 text-green-700 px-3 py-1 rounded-full font-medium">
                      {search.annualFee}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (currentPage === "recent") {
    return (
      <>
        {renderRecentSearches()}
        <AnimatePresence>
          {selectedBenefit && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
              onClick={() => {
                console.log('[Modal] Closing from backdrop');
                setSelectedBenefit(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-xl">
                  <h2 className="text-2xl font-bold text-gray-900">{selectedBenefit.title}</h2>
                  <button
                    onClick={() => setSelectedBenefit(null)}
                    className="text-[#386afc] hover:text-[#2d5ae6] transition-colors p-1 hover:bg-blue-50 rounded-full"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="px-6 py-6">
                  <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {selectedBenefit.desc}
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
          {selectedSpendLimit && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
              onClick={() => setSelectedSpendLimit(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-xl">
                  <h2 className="text-2xl font-bold text-gray-900">
                    {selectedSpendLimit.period}ly Spend Limit: ${selectedSpendLimit.amount.toLocaleString()}
                  </h2>
                  <button
                    onClick={() => setSelectedSpendLimit(null)}
                    className="text-[#386afc] hover:text-[#2d5ae6] transition-colors p-1 hover:bg-blue-50 rounded-full"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="px-6 py-6">
                  <p className="text-gray-700 mb-4">
                    The following categories are subject to this {selectedSpendLimit.period.toLowerCase()}ly spending limit:
                  </p>
                  <ul className="space-y-2">
                    {selectedSpendLimit.categories.map((category: any, index: number) => (
                      <li key={index} className="flex items-start gap-3 bg-gray-50 rounded-lg p-3">
                        <div className="w-2 h-2 bg-[#386afc] rounded-full mt-2 flex-shrink-0"></div>
                        <div>
                          <span className="font-semibold text-gray-900">{category.spendBonusCategoryName}</span>
                          <span className="text-gray-600 ml-2">
                            ({category.earnMultiplier}X earnings)
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  if (selectedCard) {
    return (
      <>
        {/* Profile Button - Fixed Position Top Left */}
        <div className="fixed top-6 left-6 z-30">
          <ProfileButton onClick={() => setShowAccountSidebar(true)} />
        </div>

        {/* Account Sidebar */}
        <AccountSidebar
          isOpen={showAccountSidebar}
          onClose={() => setShowAccountSidebar(false)}
        />

        {renderCardDetails()}
        <AnimatePresence>
          {selectedBenefit && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
              onClick={() => {
                console.log('[Modal] Closing from backdrop');
                setSelectedBenefit(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-xl">
                  <h2 className="text-2xl font-bold text-gray-900">{selectedBenefit.title}</h2>
                  <button
                    onClick={() => setSelectedBenefit(null)}
                    className="text-[#386afc] hover:text-[#2d5ae6] transition-colors p-1 hover:bg-blue-50 rounded-full"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="px-6 py-6">
                  <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {selectedBenefit.desc}
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
          {selectedSpendLimit && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
              onClick={() => setSelectedSpendLimit(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-xl">
                  <h2 className="text-2xl font-bold text-gray-900">
                    {selectedSpendLimit.period}ly Spend Limit: ${selectedSpendLimit.amount.toLocaleString()}
                  </h2>
                  <button
                    onClick={() => setSelectedSpendLimit(null)}
                    className="text-[#386afc] hover:text-[#2d5ae6] transition-colors p-1 hover:bg-blue-50 rounded-full"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="px-6 py-6">
                  <p className="text-gray-700 mb-4">
                    The following categories are subject to this {selectedSpendLimit.period.toLowerCase()}ly spending limit:
                  </p>
                  <ul className="space-y-2">
                    {selectedSpendLimit.categories.map((category: any, index: number) => (
                      <li key={index} className="flex items-start gap-3 bg-gray-50 rounded-lg p-3">
                        <div className="w-2 h-2 bg-[#386afc] rounded-full mt-2 flex-shrink-0"></div>
                        <div>
                          <span className="font-semibold text-gray-900">{category.spendBonusCategoryName}</span>
                          <span className="text-gray-600 ml-2">
                            ({category.earnMultiplier}X earnings)
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <>
      <DevNav />

      {/* Profile Button - Fixed Position Top Left */}
      <div className="fixed top-6 left-6 z-30">
        <ProfileButton onClick={() => setShowAccountSidebar(true)} />
      </div>

      {/* Account Sidebar */}
      <AccountSidebar
        isOpen={showAccountSidebar}
        onClose={() => setShowAccountSidebar(false)}
      />

      <div className="min-h-screen bg-white pb-16">
        <div className="container mx-auto px-6 py-8">
        {console.log('🖼️ Render state:', { mounted, isLoadingQuiz, showQuizResults, quizResultsCount: quizResults.length })}
        {(!mounted || isLoadingQuiz || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('fromQuiz') === 'true' && !showQuizResults)) ? (
          <div className="flex justify-center items-center py-32">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#386afc]"></div>
            <span className="ml-3 text-gray-600 text-lg">Loading your personalized results...</span>
          </div>
        ) : (
          <>
        {/* Main Title */}
        <div className="mb-8">
          {/* Centered Title */}
          <div className="text-center">
          <h1 className="text-3xl font-semibold text-gray-800 mb-8">What type of credit card are you looking for?</h1>
          </div>
        </div>

        {/* Search Interface */}
        <div className="max-w-7xl mx-auto mb-12">
          {/* Main Search Input with Gradient Border */}
          <div className="mb-6">
            <div className="relative">
              <div className="bg-gradient-to-r from-[#386afc] via-[#5b7dff] to-[#386afc] rounded-lg p-[2px]">
                <div className="bg-white rounded-[6px] flex items-center px-4 py-4">
                  <Search className="text-[#386afc] w-5 h-5 mr-3 flex-shrink-0" />
                  <input
                    type="text"
                    placeholder="Example: A free student credit card with good rewards for grocery shopping"
                    className="flex-1 text-base text-gray-900 placeholder:text-gray-400 bg-transparent border-0 outline-none focus:outline-none"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={handleKeyPress}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {/* Persona Dropdown - First */}
            <div className="relative flex flex-col" ref={personaRef}>
              <div className="relative">
                <div
                  className="flex items-center bg-white border border-gray-300 rounded-lg px-4 py-3 cursor-pointer hover:bg-gray-50 transition-all duration-200 focus-within:ring-2 focus-within:ring-[#386afc]/20 focus-within:border-[#386afc]"
                  onClick={() => {
                    setPersonaOpen(!personaOpen)
                    setPersonaFocused(true)
                  }}
                  onBlur={() => setTimeout(() => setPersonaFocused(false), 200)}
                >
                  <svg className="w-4 h-4 text-[#386afc] mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-gray-700 font-medium text-sm flex-1">
                    {selectedPersona || "How do you redeem?"}
                  </span>
                  <motion.div
                    animate={{ rotate: personaOpen ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </motion.div>
                </div>
              </div>

              <AnimatePresence>
                {personaOpen && (
                  <motion.div
                    className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden"
                    variants={container}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                  >
                    <motion.ul className="max-h-60 overflow-y-auto">
                      {personaOptions.map((option, index) => (
                        <motion.li
                          key={option}
                          className="px-4 py-3 hover:bg-blue-50 hover:text-[#386afc] cursor-pointer text-sm transition-all duration-100 flex items-center gap-3 hover:backdrop-blur-sm"
                          variants={item}
                          onClick={() => {
                            setSelectedPersona(option)
                            setPersonaOpen(false)
                            setPersonaFocused(false)
                          }}
                          whileHover={{ x: 4 }}
                        >
                          <div className="w-2 h-2 rounded-full bg-[#386afc] opacity-60"></div>
                          <span>{option}</span>
                        </motion.li>
                      ))}
                    </motion.ul>
                    <div className="px-4 py-2 border-t border-gray-100 bg-gray-50">
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Choose how you redeem rewards</span>
                        <span>ESC to cancel</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Annual Fee Dropdown - Second */}
            <div className="relative flex flex-col" ref={annualFeeRef}>
              <div className="relative">
                <div
                  className="flex items-center bg-white border border-gray-300 rounded-lg px-4 py-3 cursor-pointer hover:bg-gray-50 transition-all duration-200 focus-within:ring-2 focus-within:ring-[#386afc]/20 focus-within:border-[#386afc]"
                  onClick={() => {
                    setAnnualFeeOpen(!annualFeeOpen)
                    setAnnualFeeFocused(true)
                  }}
                  onBlur={() => setTimeout(() => setAnnualFeeFocused(false), 200)}
                >
                  <DollarSign className="w-4 h-4 text-[#386afc] mr-3" />
                  <span className="text-gray-700 font-medium text-sm flex-1">
                    {selectedAnnualFees.length === 0 ? "What annual fee do you want?" :
                     selectedAnnualFees.length === 1 ? annualFeeOptions.find(o => o.value === selectedAnnualFees[0])?.label :
                     `${selectedAnnualFees.length} ranges selected`}
                  </span>
                  <motion.div
                    animate={{ rotate: annualFeeOpen ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </motion.div>
                </div>
              </div>

              <AnimatePresence>
                {annualFeeOpen && (
                  <motion.div
                    className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden"
                    variants={container}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                  >
                    <motion.ul className="max-h-96 overflow-y-auto">
                      {annualFeeOptions.map((option, index) => {
                        const isSelected = option.value === 'any' ? selectedAnnualFees.length === 0 : selectedAnnualFees.includes(option.value);
                        return (
                          <motion.li
                            key={option.value}
                            className={`px-4 py-3 hover:bg-blue-50 cursor-pointer text-sm transition-all duration-200 flex items-center gap-3 ${
                              isSelected ? 'bg-blue-50 text-[#386afc]' : 'hover:text-[#386afc]'
                            }`}
                            variants={item}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (option.value === 'any') {
                                setSelectedAnnualFees([]);
                              } else {
                                setSelectedAnnualFees(prev =>
                                  prev.includes(option.value)
                                    ? prev.filter(v => v !== option.value)
                                    : [...prev, option.value]
                                );
                              }
                            }}
                            whileHover={{ x: 4 }}
                          >
                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                              isSelected ? 'bg-[#386afc] border-[#386afc]' : 'border-gray-300'
                            }`}>
                              {isSelected && (
                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                            <span className="flex-1">{option.label}</span>
                            {option.subtitle && (
                              <span className="text-xs text-gray-400">{option.subtitle}</span>
                            )}
                          </motion.li>
                        );
                      })}
                    </motion.ul>
                    <div className="px-4 py-2 border-t border-gray-100 bg-gray-50">
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Select multiple ranges</span>
                        <span>ESC to cancel</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Credit Score Dropdown - Third */}
            <div className="relative flex flex-col" ref={creditScoreRef}>
              <div className="relative">
                <div
                  className="flex items-center bg-white border border-gray-300 rounded-lg px-4 py-3 cursor-pointer hover:bg-gray-50 transition-all duration-200 focus-within:ring-2 focus-within:ring-[#386afc]/20 focus-within:border-[#386afc]"
                  onClick={() => {
                    setCreditScoreOpen(!creditScoreOpen)
                    setCreditScoreFocused(true)
                  }}
                  onBlur={() => setTimeout(() => setCreditScoreFocused(false), 200)}
                >
                  <CreditCard className="w-4 h-4 text-[#386afc] mr-3" />
                  <span className="text-gray-700 font-medium text-sm flex-1">
                    {selectedCreditScore || "What's your credit score?"}
                  </span>
                  <motion.div
                    animate={{ rotate: creditScoreOpen ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </motion.div>
                </div>
              </div>
              
              <AnimatePresence>
                {creditScoreOpen && (
                  <motion.div
                    className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden"
                    variants={container}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                  >
                    <motion.ul className="max-h-96 overflow-y-auto">
                      {creditScoreOptions.map((option, index) => (
                        <motion.li
                          key={option}
                          className="px-4 py-3 hover:bg-blue-50 hover:text-[#386afc] cursor-pointer text-sm transition-all duration-200 flex items-center gap-3"
                          variants={item}
                          onClick={() => {
                            setSelectedCreditScore(option)
                            setCreditScoreOpen(false)
                            setCreditScoreFocused(false)
                          }}
                          whileHover={{ x: 4 }}
                        >
                          <div className="w-2 h-2 rounded-full bg-[#386afc] opacity-60"></div>
                          <span className="flex-1">{option.includes(':') ? option.split(':')[1].trim() : option}</span>
                          <span className="text-xs text-gray-400">
                            {option.includes(':') ? option.split(':')[0] : ''}
                          </span>
                        </motion.li>
                      ))}
                    </motion.ul>
                    <div className="px-4 py-2 border-t border-gray-100 bg-gray-50">
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Choose your credit score range</span>
                        <span>ESC to cancel</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex justify-center gap-6 mb-16">
            <Button 
              className="bg-[#386afc] hover:bg-[#2d5ae6] text-white px-12 py-4 rounded-lg font-medium text-lg shadow-sm hover:shadow-md transition-all duration-200"
              onClick={handleSearch}
            >
              Find Cards
            </Button>

            <Button
              variant="ghost"
              className="text-gray-600 hover:text-[#386afc] hover:bg-blue-50 px-12 py-4 rounded-lg font-medium text-lg flex items-center gap-2 transition-all duration-200 hover:shadow-md"
              onClick={() => setCurrentPage("recent")}
            >
              <History className="w-4 h-4" />
              Recent Searches
            </Button>
          </div>
        </div>

        {showResults ? (
          <div className="max-w-7xl mx-auto">
            {isSearching ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#386afc]"></div>
                <span className="ml-3 text-gray-600">Searching for the best cards...</span>
              </div>
            ) : searchResults.length > 0 ? (
            <div className="flex justify-center items-end gap-12 overflow-visible">
                {searchResults.map((card, index) => {
                const hoverClass = "hover:scale-105 hover:-translate-y-1 hover:shadow-lg"
                const titleSize = "text-xl"
                const imageHeight = "h-60"

                return (
                  <motion.div
                    key={`${card.id}-${selectedCreditScore}`}
                    className={`bg-white rounded-lg shadow-lg border border-gray-200 w-80 ${hoverClass} cursor-pointer`}
                    onClick={() => {
                      setSelectedCard(card);
                      const cardKey = (card as any).cardKey || card.slug || '';
                      const approvalOdds = getApprovalOddsForCard(card);
                      trackCardView(
                        cardKey,
                        card.slug || '',
                        selectedCreditScore,
                        approvalOdds,
                        'click'
                      );
                    }}
                    layout
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 30,
                      duration: 0.6
                    }}
                    whileHover={{ scale: 1.05, y: -4 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="relative bg-white">
                      <img
                        src={card.image || "/placeholder.svg"}
                        alt={card.name}
                        className={`w-full ${imageHeight} object-contain p-4`}
                      />
                    </div>
                    <div className="border-t border-gray-200"></div>
                    <div className="p-6">
                      <div className="flex items-start justify-between gap-2 mb-4 h-14">
                        <h3 className={`${titleSize} font-semibold text-gray-800 line-clamp-2 flex-1`}>{card.name}</h3>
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
                            onMouseEnter={() => handleTooltipMouseEnter(`annual-fee-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            Annual Fee:
                            {hoveredTooltip === `annual-fee-${card.id}-${index}` && (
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
                            onMouseEnter={() => handleTooltipMouseEnter(`sub-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                            onClick={(e) => {
                              e.stopPropagation();
                              const rawData = (card as any).rawData;
                              if (rawData) {
                                setSelectedBenefit({
                                  title: 'Sign-Up Bonus (SUB)',
                                  desc: `${card.sub}\n\nRequired Spend: $${rawData.signupBonusSpend?.toLocaleString() || 'N/A'}\nTimeframe: ${rawData.signupBonusLength} ${rawData.signupBonusLengthPeriod || 'Days'}\n\nA sign-up bonus (SUB) is a one-time reward you earn after meeting the spending requirement within the specified timeframe. This is typically one of the most valuable benefits of getting a new credit card.`
                                });
                              }
                            }}
                          >
                            SUB:
                            {hoveredTooltip === `sub-${card.id}-${index}` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 bg-white border-2 border-[#386afc] text-gray-800 text-xs rounded-lg p-4 shadow-xl z-[60] pointer-events-none">
                                <div className="font-bold text-sm mb-2 text-[#386afc]">Sign-Up Bonus (SUB)</div>
                                <div className="space-y-1">
                                  {(card as any).rawData?.signupBonusSpend > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-gray-500">Required Spend:</span>
                                      <span className="font-semibold">${((card as any).rawData?.signupBonusSpend || 0).toLocaleString()}</span>
                                    </div>
                                  )}
                                  {(card as any).rawData?.signupBonusLength > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-gray-500">Timeframe:</span>
                                      <span className="font-semibold">{(card as any).rawData?.signupBonusLength} {(card as any).rawData?.signupBonusLengthPeriod || 'Days'}</span>
                                    </div>
                                  )}
                                  <div className="pt-2 mt-2 border-t border-gray-200 text-gray-600">
                                    One-time reward earned after meeting the spending requirement
                                  </div>
                                  <div className="text-[#386afc] text-xs mt-2 font-medium">
                                    Click for full details
                                  </div>
                                </div>
                              </div>
                            )}
                          </span>
                          <span className="font-medium text-right truncate ml-2" title={card.sub}>{card.sub}</span>
                        </div>
                        <div className="flex justify-between">
                          <span
                            className="text-gray-600 border-b border-dotted border-gray-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`cashback-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            {card.earnCurrency?.toLowerCase() === 'cashback' ? 'Cash Back:' : 'Points:'}
                            {hoveredTooltip === `cashback-${card.id}-${index}` && (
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
                            onMouseEnter={() => handleTooltipMouseEnter(`apr-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            APR:
                            {hoveredTooltip === `apr-${card.id}-${index}` && (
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
                            onMouseEnter={() => handleTooltipMouseEnter(`foreign-fee-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            Foreign Fee:
                            {hoveredTooltip === `foreign-fee-${card.id}-${index}` && (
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
                            onMouseEnter={() => handleTooltipMouseEnter(`credit-score-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            Credit Score:
                            {hoveredTooltip === `credit-score-${card.id}-${index}` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                300-850 rating; higher = better rates
                              </div>
                            )}
                          </span>
                          <span
                            className="font-medium text-[#386afc] border-b border-dotted border-blue-400 cursor-help relative"
                            onMouseEnter={() => handleTooltipMouseEnter(`approval-odds-${card.id}-${index}`)}
                            onMouseLeave={handleTooltipMouseLeave}
                          >
                            {getApprovalOddsForCard(card)} approval odds
                            {hoveredTooltip === `approval-odds-${card.id}-${index}` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                Likelihood of getting approved
                              </div>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </div>
            ) : (
              <div className="flex justify-center">
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center max-w-md">
                  <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Search className="w-8 h-8 text-[#386afc]" />
                  </div>
                  <h2 className="text-xl font-semibold text-gray-900 mb-3">No Cards Found</h2>
                  <p className="text-gray-600 text-sm leading-relaxed">
                    We couldn't find any cards matching your criteria. Try adjusting your filters or search terms.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : showQuizResults && quizResults.length > 0 ? (
          <div className="w-full">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Your Top {quizResults.length} Matches</h2>
              <p className="text-lg text-gray-600">Based on your quiz responses</p>
            </div>
            <div className="flex flex-wrap justify-center gap-6 overflow-visible">
              {quizResults.map((card, index) => {
                const cardId = `quiz-card-${index}`;
                return (
                  <motion.div
                    key={index}
                    className="bg-white rounded-lg shadow-lg border border-gray-200 w-80 hover:scale-105 hover:-translate-y-1 hover:shadow-xl cursor-pointer"
                    onClick={() => {
                      setSelectedCard(card);
                      const cardKey = (card as any).cardKey || card.slug || '';
                      const approvalOdds = getApprovalOddsForCard(card);
                      trackCardView(
                        cardKey,
                        card.slug || '',
                        selectedCreditScore,
                        approvalOdds,
                        'click'
                      );
                    }}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    whileHover={{ scale: 1.05, y: -4 }}
                    whileTap={{ scale: 0.98 }}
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
                            {getApprovalOddsForCard(card)} approval odds
                            {hoveredTooltip === `${cardId}-approval` && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white border border-[#386afc] text-gray-800 text-xs rounded-lg p-3 shadow-xl z-[60] pointer-events-none">
                                Likelihood of getting approved
                              </div>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto flex justify-center">
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center max-w-md">
              <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <Search className="w-8 h-8 text-[#386afc]" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-3">Ready to Search</h2>
              <p className="text-gray-600 text-sm leading-relaxed">
                Enter your search criteria above and click "Find Cards" to discover the perfect credit card for you.
              </p>
            </div>
          </div>
        )}
        </>
        )}
        </div>
      </div>

      {/* Benefit Detail Modal */}
      <AnimatePresence>
        {selectedBenefit && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
            onClick={() => {
              console.log('[Modal] Closing from backdrop');
              setSelectedBenefit(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-xl">
              <h2 className="text-2xl font-bold text-gray-900">{selectedBenefit.title}</h2>
              <button
                onClick={() => setSelectedBenefit(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1 hover:bg-gray-100 rounded-full"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="px-6 py-6">
              <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                {selectedBenefit.desc}
              </p>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}