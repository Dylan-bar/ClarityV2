"use client"

import { User } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'

interface ProfileButtonProps {
  onClick: () => void
}

export function ProfileButton({ onClick }: ProfileButtonProps) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <button className="w-10 h-10 rounded-full bg-gray-200 animate-pulse" />
    )
  }

  const getInitials = () => {
    if (user?.user_metadata?.full_name) {
      return user.user_metadata.full_name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    }
    if (user?.email) {
      return user.email[0].toUpperCase()
    }
    return 'G'
  }

  const getProfileImage = () => {
    return user?.user_metadata?.avatar_url || null
  }

  return (
    <button
      onClick={onClick}
      className="group relative w-10 h-10 rounded-full bg-gradient-to-br from-[#386afc] to-[#5b7dff] flex items-center justify-center text-white font-semibold shadow-md hover:shadow-lg transition-all duration-200 hover:scale-105"
    >
      {getProfileImage() ? (
        <img
          src={getProfileImage()!}
          alt="Profile"
          className="w-full h-full rounded-full object-cover"
        />
      ) : user ? (
        <span className="text-sm">{getInitials()}</span>
      ) : (
        <User className="w-5 h-5" />
      )}
    </button>
  )
}
