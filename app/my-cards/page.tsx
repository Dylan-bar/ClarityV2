"use client"

import { useState, useEffect } from 'react'
import { ShoppingCart, Plane, Utensils, Fuel, ShoppingBag, Sparkles, CreditCard, TrendingUp, Percent, Info, X, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AddCardSearchModal } from '@/components/AddCardSearchModal'
import { AccountSidebar } from '@/components/AccountSidebar'
import { ProfileButton } from '@/components/ProfileButton'

interface UserCard {
  id: string
  card_key: string
  card_slug: string
  category: string
  name: string
  issuer: string
  annual_fee: string
  image_url: string
  signup_bonus: string
  rewards: string
  credit_score_range: string
  baseSpendAmount?: number
  baseSpendEarnCurrency?: string
  added_at: string
}

const CATEGORY_ICONS: Record<string, any> = {
  groceries: ShoppingCart,
  travel: Plane,
  dining: Utensils,
  gas: Fuel,
  online: ShoppingBag,
  entertainment: Sparkles,
  other: CreditCard
}

const CATEGORY_LABELS: Record<string, string> = {
  groceries: 'Groceries',
  travel: 'Travel',
  dining: 'Dining',
  gas: 'Gas Stations',
  online: 'Online Purchases',
  entertainment: 'Entertainment',
  other: 'Other'
}

function generateCardGradient(name: string): string {
  const gradients = [
    'from-gray-800 to-gray-900',
    'from-blue-700 to-blue-900',
    'from-gray-100 to-gray-300',
    'from-gray-900 to-black',
    'from-blue-900 to-blue-950',
    'from-yellow-400 via-yellow-500 to-yellow-600'
  ]

  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }

  return gradients[Math.abs(hash) % gradients.length]
}

export default function MyCardsPage() {
  const [userCards, setUserCards] = useState<UserCard[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [sessionId, setSessionId] = useState<string>('')
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null)
  const [showAccountSidebar, setShowAccountSidebar] = useState(false)

  useEffect(() => {
    const storedSessionId = localStorage.getItem('sessionId')
    if (!storedSessionId) {
      const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      localStorage.setItem('sessionId', newSessionId)
      setSessionId(newSessionId)
    } else {
      setSessionId(storedSessionId)
    }
  }, [])

  useEffect(() => {
    if (sessionId) {
      loadUserCards()
    }
  }, [sessionId])

  const loadUserCards = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/my-cards?sessionId=${sessionId}`)
      const data = await response.json()

      if (response.ok) {
        setUserCards(data.cards || [])
      } else {
        console.error('Failed to load cards:', data.error)
      }
    } catch (error) {
      console.error('Error loading cards:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddCard = async (card: any, category: string) => {
    try {
      const response = await fetch('/api/my-cards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId,
          cardKey: card.cardKey,
          cardSlug: card.slug,
          category
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add card')
      }

      await loadUserCards()
    } catch (error: any) {
      throw error
    }
  }

  const handleRemoveCard = async (cardId: string) => {
    if (!confirm('Are you sure you want to remove this card?')) {
      return
    }

    setDeletingCardId(cardId)
    try {
      const response = await fetch(`/api/my-cards?cardId=${cardId}&sessionId=${sessionId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to remove card')
      }

      await loadUserCards()
    } catch (error) {
      console.error('Error removing card:', error)
      alert('Failed to remove card. Please try again.')
    } finally {
      setDeletingCardId(null)
    }
  }

  const cardsByCategory = userCards.reduce((acc, card) => {
    const category = card.category || 'other'
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push(card)
    return acc
  }, {} as Record<string, UserCard[]>)

  const calculateAverageCashback = () => {
    if (userCards.length === 0) return '0.00'

    const total = userCards.reduce((sum, card) => {
      const amount = card.baseSpendAmount || 1
      return sum + amount
    }, 0)

    return (total / userCards.length).toFixed(2)
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-200 bg-white">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <ProfileButton onClick={() => setShowAccountSidebar(true)} />
          <a href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <div className="w-10 h-7 bg-[#386afc] rounded flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">Clarity</span>
          </a>
        </div>
      </header>

      <AccountSidebar
        isOpen={showAccountSidebar}
        onClose={() => setShowAccountSidebar(false)}
      />

      <main className="container mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold text-gray-900">My Cards</h1>
          <Button
            onClick={() => setIsModalOpen(true)}
            className="bg-white border border-gray-300 text-gray-900 hover:bg-gray-50"
          >
            Add a Card
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Your Cards</span>
              <CreditCard className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{userCards.length} {userCards.length === 1 ? 'card' : 'cards'} total</div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Categories Used</span>
              <TrendingUp className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{Object.keys(cardsByCategory).length} categories</div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Avg. Rewards Rate</span>
              <Percent className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl font-bold text-gray-900">
              <span className="border-b-4 border-[#386afc]">{calculateAverageCashback()}%</span>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600 flex items-center gap-1">
                Clarity Score
                <Info className="w-3 h-3" />
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold text-gray-900">{Math.min(5, Math.ceil(userCards.length / 2))}</span>
              <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#386afc] to-[#5b7dff] rounded-full transition-all"
                  style={{ width: `${Math.min(100, (userCards.length / 10) * 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#386afc]"></div>
          </div>
        ) : userCards.length === 0 ? (
          <div className="text-center py-20">
            <CreditCard className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">No cards yet</h2>
            <p className="text-gray-600 mb-6">Add your first credit card to get started</p>
            <Button
              onClick={() => setIsModalOpen(true)}
              className="bg-[#386afc] hover:bg-[#2855d6] text-white"
            >
              Add Your First Card
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            {userCards.map((card) => {
              const gradient = generateCardGradient(card.name)

              return (
                <div key={card.id} className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow relative group">
                  <button
                    onClick={() => handleRemoveCard(card.id)}
                    disabled={deletingCardId === card.id}
                    className="absolute top-4 right-4 w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 z-10"
                    title="Remove card"
                  >
                    {deletingCardId === card.id ? (
                      <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <Trash2 className="w-4 h-4 text-red-600" />
                    )}
                  </button>

                  <div className="bg-gray-50 relative overflow-hidden h-56 flex items-center justify-center">
                    <img
                      src={`/api/cards/images/${card.card_key}`}
                      alt={card.name}
                      className="w-full h-full object-contain p-4"
                      onError={(e) => {
                        const target = e.currentTarget
                        target.style.display = 'none'
                        const parent = target.parentElement
                        if (parent && !parent.querySelector('.fallback-content')) {
                          const fallback = document.createElement('div')
                          fallback.className = 'fallback-content text-center text-gray-400'
                          fallback.innerHTML = `
                            <div class="text-lg font-semibold mb-1">${card.issuer || 'Card'}</div>
                            <div class="text-sm">****</div>
                          `
                          parent.appendChild(fallback)
                        }
                      }}
                    />
                  </div>

                  <div className="p-4 space-y-2">
                    <h3 className="font-semibold text-gray-900 line-clamp-2 min-h-[3rem]">{card.name}</h3>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                      <span className="text-sm text-gray-600">{card.annual_fee}</span>
                      <span className="text-sm text-[#386afc] font-semibold">{card.rewards}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      <AddCardSearchModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onAddCard={handleAddCard}
        sessionId={sessionId}
      />
    </div>
  )
}
