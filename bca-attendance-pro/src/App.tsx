import React, { useState, useEffect } from 'react';
import Header from './components/layout/Header';
import Dashboard from './pages/Dashboard';
import AttendanceEntry from './pages/AttendanceEntry';
import Reports from './pages/Reports';
import DailyTracking from './pages/DailyTracking';
import { LayoutDashboard, ClipboardCheck, FileBarChart, Users, Lock, LogIn, Loader2, CalendarRange } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { auth } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, User, signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseService } from './lib/firebaseService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFacultyLogin, setShowFacultyLogin] = useState(false);
  const [facultyPass, setFacultyPass] = useState('');
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        let userRole = await firebaseService.getUserRole(u.uid);
        
        // Auto-assign admin to the provided email if not already set
        if (!userRole && u.email === 'hemavc@gmail.com') {
          await firebaseService.createUserProfile(u.uid, u.email, 'admin');
          userRole = 'admin';
        } else if (!userRole && u.email === 'faculty@app.local') {
          await firebaseService.createUserProfile(u.uid, u.email, 'faculty');
          userRole = 'faculty';
        }
        
        setRole(userRole);
        firebaseService.seedInitialData();
      } else {
        setRole(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    try {
      setLoginError('');
      setIsLoggingIn(true);
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed:", error);
      if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
        setLoginError('Google login failed. Please try again.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleFacultyLogin = async () => {
    if (isLoggingIn) return;
    try {
      setLoginError('');
      setIsLoggingIn(true);
      // Using a dummy email for the faculty user requested
      await signInWithEmailAndPassword(auth, 'faculty@app.local', facultyPass);
    } catch (error: any) {
      console.error("Faculty login failed:", error);
      if (error.code === 'auth/user-not-found') {
          setLoginError('Faculty account not yet initialized. Please contact Admin.');
      } else if (error.code === 'auth/wrong-password') {
          setLoginError('Invalid Faculty password.');
      } else if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
          setLoginError('Login failed: ' + error.message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'attendance', label: 'Mark Attendance', icon: <ClipboardCheck className="w-5 h-5" /> },
    { id: 'tracking', label: 'Daily Tracking', icon: <CalendarRange className="w-5 h-5" />, adminOnly: true },
    { id: 'reports', label: 'Detailed Reports', icon: <FileBarChart className="w-5 h-5" /> },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFDFB]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FDFDFB] flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-3xl shadow-xl border border-gray-100 text-center">
          <div className="flex justify-center mb-6">
            <img src="/logo.png" alt="KLES Logo" className="h-20 w-auto object-contain" onError={(e) => e.currentTarget.src = 'https://placehold.co/80x80?text=KLES'} />
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-bold text-gray-900 tracking-tight font-serif italic italic">KLES Attendance</h1>
            <p className="text-gray-500 font-medium max-w-[280px] mx-auto">
              {showFacultyLogin 
                ? "Enter Faculty credentials to continue." 
                : "Please sign in with your Google account to access attendance records."}
            </p>
          </div>

            {!showFacultyLogin ? (
              <div className="space-y-4">
                <Button 
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl py-7 text-lg font-bold group shadow-lg shadow-indigo-100 transition-all active:scale-[0.98] disabled:opacity-70"
                >
                  {isLoggingIn ? <Loader2 className="w-6 h-6 mr-3 animate-spin" /> : <LogIn className="w-6 h-6 mr-3 group-hover:translate-x-1 transition-transform" />}
                  Continue with Google
                </Button>
                <button 
                  onClick={() => setShowFacultyLogin(true)}
                  disabled={isLoggingIn}
                  className="text-sm font-bold text-gray-400 hover:text-indigo-600 transition-colors uppercase tracking-widest disabled:opacity-50"
                >
                  Faculty Login
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-left">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-bold text-gray-400 tracking-widest px-1">User Name</label>
                  <Input 
                    disabled 
                    value="Faculty" 
                    className="rounded-xl border-gray-200 bg-gray-50 font-medium"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-bold text-gray-400 tracking-widest px-1">Password</label>
                  <Input 
                    type="password"
                    placeholder="Enter Password"
                    disabled={isLoggingIn}
                    value={facultyPass}
                    onChange={(e) => setFacultyPass(e.target.value)}
                    className="rounded-xl border-gray-200 focus:ring-indigo-500 font-medium"
                  />
                </div>
                {loginError && <p className="text-xs text-red-500 font-bold px-1">{loginError}</p>}
                <div className="flex flex-col gap-3 pt-2">
                  <Button 
                    onClick={handleFacultyLogin}
                    disabled={isLoggingIn}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl py-6 font-bold shadow-lg shadow-indigo-100 disabled:opacity-70"
                  >
                    {isLoggingIn && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Log In as Faculty
                  </Button>
                  <button 
                    onClick={() => setShowFacultyLogin(false)}
                    disabled={isLoggingIn}
                    className="text-center text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
                  >
                    Back to Admin Login
                  </button>
                </div>
              </div>
            )}

          <p className="text-[10px] uppercase font-bold text-gray-400 tracking-widest mt-8">
            Internal Portal • {showFacultyLogin ? "Faculty" : "Admin"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFDFB] text-gray-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      <Header user={user} role={role} onLogout={handleLogout} />
      
      <div className="flex">
        {/* Sidebar */}
        <aside className="w-64 border-r border-gray-100 bg-white min-h-[calc(100vh-64px)] hidden lg:block sticky top-16">
          <nav className="p-4 space-y-2">
            <p className="text-[10px] uppercase font-bold text-gray-400 tracking-widest px-3 mb-4">Main Menu</p>
            {navItems.filter(item => !item.adminOnly || role === 'admin').map((item) => (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-sm font-medium",
                  activePage === item.id 
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" 
                    : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <span className={cn(
                  "transition-colors",
                  activePage === item.id ? "text-white" : "text-gray-400 group-hover:text-indigo-500"
                )}>
                  {item.icon}
                </span>
                {item.label}
              </button>
            ))}
          </nav>
          
          <div className="absolute bottom-8 left-4 right-4">
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
              <p className="text-xs font-bold text-gray-900 mb-1">System Health</p>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] text-gray-500 uppercase tracking-tighter">Database Online</span>
              </div>
              <div className="w-full bg-gray-200 h-1 rounded-full overflow-hidden">
                <div className="bg-indigo-500 h-full w-[85%]" />
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Storage: 85% used</p>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              {activePage === 'dashboard' && <Dashboard onNavigate={setActivePage} isAdmin={role === 'admin'} />}
              {activePage === 'attendance' && <AttendanceEntry />}
              {activePage === 'tracking' && <DailyTracking />}
              {activePage === 'reports' && <Reports />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

