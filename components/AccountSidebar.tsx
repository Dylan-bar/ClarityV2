"use client"

import { X, User, CreditCard, Heart, Settings, LogOut, Mail, ArrowLeft } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from './ui/button'
import { LoginForm } from './login-form'
import { SignupForm } from './signup-form'
import { useState } from 'react'

interface AccountSidebarProps {
  isOpen: boolean
  onClose: () => void
  onShowAuth?: (mode: 'login' | 'signup') => void
}

export function AccountSidebar({ isOpen, onClose }: AccountSidebarProps) {
  const { user, session, signOut, loading } = useAuth()
  const [showAuthForm, setShowAuthForm] = useState<'login' | 'signup' | null>(null)

  const handleSignOut = async () => {
    await signOut()
    onClose()
  }

  const handleAuthSuccess = () => {
    setShowAuthForm(null)
  }

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/5 z-40"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed left-0 top-0 bottom-0 w-96 bg-white shadow-2xl z-50 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              {showAuthForm ? (
                <button
                  onClick={() => setShowAuthForm(null)}
                  className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span className="font-medium">Back</span>
                </button>
              ) : (
                <h2 className="text-xl font-semibold text-gray-900">Your Account</h2>
              )}
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {showAuthForm ? (
                <div className="p-6">
                  {showAuthForm === 'login' ? (
                    <LoginForm
                      onSuccess={handleAuthSuccess}
                      onSwitchToSignup={() => setShowAuthForm('signup')}
                    />
                  ) : (
                    <SignupForm
                      onSuccess={handleAuthSuccess}
                      onSwitchToLogin={() => setShowAuthForm('login')}
                    />
                  )}
                </div>
              ) : loading ? (
                <div className="p-6 space-y-4">
                  <div className="h-20 bg-gray-200 rounded-lg animate-pulse" />
                  <div className="h-12 bg-gray-200 rounded-lg animate-pulse" />
                  <div className="h-12 bg-gray-200 rounded-lg animate-pulse" />
                </div>
              ) : user ? (
                <div className="p-6 space-y-6">
                  {/* Profile Section */}
                  <div className="flex items-center gap-4 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#386afc] to-[#5b7dff] flex items-center justify-center text-white font-bold text-xl shadow-md">
                      {user.user_metadata?.avatar_url ? (
                        <img
                          src={user.user_metadata.avatar_url}
                          alt="Profile"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <span>
                          {user.user_metadata?.full_name
                            ? user.user_metadata.full_name
                                .split(' ')
                                .map((n: string) => n[0])
                                .join('')
                                .toUpperCase()
                                .slice(0, 2)
                            : user.email?.[0].toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-gray-900 truncate">
                        {user.user_metadata?.full_name || 'User'}
                      </div>
                      <div className="text-sm text-gray-600 truncate flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {user.email}
                      </div>
                    </div>
                  </div>

                  {/* Menu Items */}
                  <nav className="space-y-1">
                    <a href="/my-cards" className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                      <CreditCard className="w-5 h-5 text-[#386afc]" />
                      <span className="font-medium">My Cards</span>
                    </a>
                    <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                      <Heart className="w-5 h-5 text-[#386afc]" />
                      <span className="font-medium">Saved Cards</span>
                    </button>
                    <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                      <User className="w-5 h-5 text-[#386afc]" />
                      <span className="font-medium">Profile Settings</span>
                    </button>
                    <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                      <Settings className="w-5 h-5 text-[#386afc]" />
                      <span className="font-medium">Preferences</span>
                    </button>
                  </nav>
                </div>
              ) : (
                <div className="p-6 space-y-4">
                  <div className="text-center py-8">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <User className="w-10 h-10 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Sign in to your account
                    </h3>
                    <p className="text-sm text-gray-600">
                      Save your favorite cards and access personalized recommendations
                    </p>
                  </div>
                  <Button
                    onClick={() => setShowAuthForm('login')}
                    className="w-full bg-[#386afc] hover:bg-[#2d5ae6] text-white"
                  >
                    Sign In
                  </Button>
                  <Button
                    onClick={() => setShowAuthForm('signup')}
                    variant="outline"
                    className="w-full border-[#386afc] text-[#386afc] hover:bg-[#386afc] hover:text-white"
                  >
                    Create Account
                  </Button>
                </div>
              )}
            </div>

            {/* Footer */}
            {user && !showAuthForm && (
              <div className="p-6 border-t border-gray-200">
                <Button
                  onClick={handleSignOut}
                  variant="outline"
                  className="w-full border-red-300 text-red-600 hover:bg-red-50 hover:border-red-400"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
