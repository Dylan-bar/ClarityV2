"use client"

import { useState, useEffect } from 'react'
import { Search, X, Loader2, CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDebounce } from '@/hooks/use-debounce'

interface SearchResult {
  cardKey: string
  name: string
  slug: string
  issuer: string
  annualFee: string
  imageUrl: string
  signupBonus: string
  rewards: string
  creditScoreRange: string
  fromCache: boolean
}

interface AddCardSearchModalProps {
  isOpen: boolean
  onClose: () => void
  onAddCard: (card: SearchResult, category: string) => Promise<void>
  userId?: string
  sessionId?: string
}

const CATEGORIES = [
  { value: 'groceries', label: 'Groceries' },
  { value: 'travel', label: 'Travel' },
  { value: 'dining', label: 'Dining' },
  { value: 'gas', label: 'Gas Stations' },
  { value: 'online', label: 'Online Purchases' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'other', label: 'Other' }
]

export function AddCardSearchModal({ isOpen, onClose, onAddCard, userId, sessionId }: AddCardSearchModalProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [selectedCard, setSelectedCard] = useState<SearchResult | null>(null)
  const [selectedCategory, setSelectedCategory] = useState('other')
  const [isAdding, setIsAdding] = useState(false)
  const [error, setError] = useState('')

  const debouncedSearch = useDebounce(searchQuery, 500)

  useEffect(() => {
    if (debouncedSearch && debouncedSearch.length >= 2) {
      performSearch(debouncedSearch)
    } else {
      setSearchResults([])
    }
  }, [debouncedSearch])

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('')
      setSearchResults([])
      setSelectedCard(null)
      setSelectedCategory('other')
      setError('')
    }
  }, [isOpen])

  const performSearch = async (query: string) => {
    setIsSearching(true)
    setError('')

    try {
      const response = await fetch(`/api/my-cards/search?q=${encodeURIComponent(query)}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Search failed')
      }

      setSearchResults(data.cards || [])
    } catch (err) {
      console.error('Search error:', err)
      setError('Failed to search cards. Please try again.')
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }

  const handleAddCard = async () => {
    if (!selectedCard) return

    setIsAdding(true)
    setError('')

    try {
      await onAddCard(selectedCard, selectedCategory)
      onClose()
    } catch (err: any) {
      console.error('Add card error:', err)
      setError(err.message || 'Failed to add card. Please try again.')
    } finally {
      setIsAdding(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">Add a Card</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {!selectedCard ? (
            <>
              <div className="relative mb-6">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  type="text"
                  placeholder="Search by card name or issuer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-3 w-full border-gray-300 focus:border-[#386afc] focus:ring-[#386afc]"
                  autoFocus
                />
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {error}
                </div>
              )}

              {isSearching && (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-[#386afc] animate-spin" />
                </div>
              )}

              {!isSearching && searchResults.length === 0 && searchQuery.length >= 2 && (
                <div className="text-center py-12">
                  <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No cards found</p>
                  <p className="text-sm text-gray-400 mt-1">Try a different search term</p>
                </div>
              )}

              {!isSearching && searchResults.length === 0 && searchQuery.length < 2 && (
                <div className="text-center py-12">
                  <Search className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">Search for a credit card</p>
                  <p className="text-sm text-gray-400 mt-1">Enter at least 2 characters to search</p>
                </div>
              )}

              {!isSearching && searchResults.length > 0 && (
                <div className="space-y-3">
                  {searchResults.map((card) => (
                    <button
                      key={card.cardKey}
                      onClick={() => setSelectedCard(card)}
                      className="w-full p-4 border border-gray-200 rounded-lg hover:border-[#386afc] hover:bg-gray-50 transition-all text-left"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-10 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                          {card.imageUrl && card.imageUrl !== '/placeholder.svg' ? (
                            <img
                              src={card.imageUrl}
                              alt={card.name}
                              className="w-full h-full object-cover rounded"
                            />
                          ) : (
                            <CreditCard className="w-6 h-6 text-gray-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-gray-900 truncate">{card.name}</h3>
                          <p className="text-sm text-gray-600">{card.issuer}</p>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-sm text-gray-500">{card.annualFee} annual fee</span>
                            {card.signupBonus && (
                              <span className="text-sm text-[#386afc] font-medium">{card.signupBonus}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="mb-6">
                <button
                  onClick={() => setSelectedCard(null)}
                  className="text-sm text-[#386afc] hover:underline mb-4"
                >
                  ← Back to search
                </button>

                <div className="border border-gray-200 rounded-lg p-6">
                  <div className="flex items-start gap-4 mb-6">
                    <div className="w-24 h-16 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                      {selectedCard.imageUrl && selectedCard.imageUrl !== '/placeholder.svg' ? (
                        <img
                          src={selectedCard.imageUrl}
                          alt={selectedCard.name}
                          className="w-full h-full object-cover rounded"
                        />
                      ) : (
                        <CreditCard className="w-8 h-8 text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-xl font-bold text-gray-900 mb-1">{selectedCard.name}</h3>
                      <p className="text-gray-600 mb-2">{selectedCard.issuer}</p>
                      <div className="flex flex-wrap gap-3 text-sm">
                        <span className="text-gray-700">{selectedCard.annualFee} annual fee</span>
                        {selectedCard.rewards && (
                          <span className="text-gray-700">{selectedCard.rewards}</span>
                        )}
                        {selectedCard.signupBonus && (
                          <span className="text-[#386afc] font-medium">{selectedCard.signupBonus}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Category
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {CATEGORIES.map((category) => (
                        <button
                          key={category.value}
                          onClick={() => setSelectedCategory(category.value)}
                          className={`px-4 py-2 rounded-lg border transition-all ${
                            selectedCategory === category.value
                              ? 'border-[#386afc] bg-blue-50 text-[#386afc] font-medium'
                              : 'border-gray-300 text-gray-700 hover:border-gray-400'
                          }`}
                        >
                          {category.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {selectedCard && (
          <div className="p-6 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  This card will be added to your <span className="font-medium text-gray-900">{CATEGORIES.find(c => c.value === selectedCategory)?.label}</span> category
                </p>
              </div>
              <Button
                onClick={handleAddCard}
                disabled={isAdding}
                className="bg-[#386afc] hover:bg-[#2855d6] text-white px-6"
              >
                {isAdding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  'Add Card'
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
