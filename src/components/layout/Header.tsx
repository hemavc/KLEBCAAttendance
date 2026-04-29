import React from 'react';
import { GraduationCap, LogOut, UserCircle } from 'lucide-react';
import { User } from 'firebase/auth';

interface HeaderProps {
  user: User | null;
  role: string | null;
  onLogout: () => void;
}

export default function Header({ user, role, onLogout }: HeaderProps) {
  return (
    <header className="h-16 border-b border-gray-200 bg-white flex items-center justify-between px-6 sticky top-0 z-50">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="KLES Logo" className="h-10 w-auto object-contain" onError={(e) => e.currentTarget.src = 'https://placehold.co/40x40?text=KLES'} />
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight leading-tight">BCA Hubballi</h1>
          <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">Attendance System</p>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-100 italic font-serif">
          <UserCircle className="w-5 h-5 text-gray-400" />
          <div className="flex flex-col items-start leading-none">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-tighter">
              {role === 'admin' ? 'Administrator' : 'Faculty Member'}
            </span>
            <span className="text-xs font-medium text-gray-700 max-w-[120px] truncate">
              {user?.displayName || user?.email?.split('@')[0]}
            </span>
          </div>
        </div>
        <button 
          onClick={onLogout}
          className="text-gray-400 hover:text-red-600 transition-colors p-2 hover:bg-red-50 rounded-lg flex items-center gap-2 group"
          title="Sign Out"
        >
          <span className="text-[10px] uppercase font-bold tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">Sign Out</span>
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
}
