"use client"

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function DevNav() {
  const pathname = usePathname();

  const pages = [
    { name: 'Search', path: '/' },
    { name: 'Quiz', path: '/quiz' },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-700 py-2 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-center gap-4">
          <span className="text-xs text-gray-400 mr-2">Dev Nav:</span>
          {pages.map((page) => (
            <Link
              key={page.path}
              href={page.path}
              className={`px-4 py-1.5 text-xs font-medium rounded transition-colors ${
                pathname === page.path
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {page.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
