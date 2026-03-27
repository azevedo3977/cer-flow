import { ReactNode } from 'react';
import {
  FileText,
  FileBarChart,
  Receipt,
  Menu,
  X,
  Database,
  LogOut,
  User,
  Users,
  Package,
  TrendingUp,
  ClipboardList,
  Bell,
  BarChart3
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from './Logo';

interface LayoutProps {
  children: ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
}

export function Layout({ children, currentPage, onNavigate }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, signOut } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const baseMenuItems = [
    { id: 'database', label: 'Clients', icon: Database },
    { id: 'leads', label: 'Leads', icon: TrendingUp },
    { id: 'rapports', label: 'Rapports', icon: ClipboardList },
    { id: 'devis', label: 'Devis', icon: FileText },
    { id: 'factures', label: 'Factures', icon: Receipt },
    { id: 'rappels', label: 'Rappels', icon: Bell },
    { id: 'achats-materiel', label: 'Achats Materiel', icon: Package },
    { id: 'reporting', label: 'Analyse & Reporting', icon: BarChart3 },
  ];

  const adminMenuItem = { id: 'user-management', label: 'Gestion utilisateurs', icon: Users };

  const menuItems = profile?.is_admin
    ? [...baseMenuItems, adminMenuItem]
    : baseMenuItems;

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-emerald-700 to-teal-800 text-white transition-transform duration-300 ease-in-out shadow-xl`}>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-4 lg:p-6 border-b border-emerald-600/30">
            <div className="flex items-center gap-3">
              <div className="bg-white/10 p-2 rounded-lg backdrop-blur-sm">
                <Logo className="text-white" size={28} />
              </div>
              <div>
                <h1 className="text-lg lg:text-xl font-bold tracking-wide">CER-FLOW</h1>
                <p className="text-xs text-emerald-200">Gestion SAV</p>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white hover:bg-white/10 p-2 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-3 lg:p-4 space-y-1 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 lg:px-4 py-2.5 lg:py-3 rounded-lg transition-all duration-200 ${
                    isActive
                      ? 'bg-white/15 text-white shadow-lg backdrop-blur-sm'
                      : 'text-emerald-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  <span className="font-medium text-sm lg:text-base">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-emerald-600/30 bg-black/10">
            <div className="text-xs text-emerald-200">
              <p className="font-medium text-white mb-1">Certec Service</p>
              <p>Route du Moulin 73</p>
              <p>3977 Granges, Valais</p>
              <p className="mt-2 text-emerald-300">+41 76 542 57 83</p>
            </div>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-3 sm:px-4 lg:px-6 py-3 lg:py-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden text-gray-600 hover:text-emerald-600 hover:bg-emerald-50 p-2 rounded-lg transition-colors flex-shrink-0"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 truncate">
                {menuItems.find(item => item.id === currentPage)?.label || 'Clients'}
              </h2>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
              <div className="hidden sm:flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs lg:text-sm font-medium text-gray-900 flex items-center gap-2">
                    <User size={14} className="lg:w-4 lg:h-4" />
                    <span className="hidden md:inline">{profile?.full_name || 'Utilisateur'}</span>
                  </p>
                  <p className="text-xs text-gray-500 hidden lg:block">{profile?.role || 'Technicien'}</p>
                </div>
              </div>
              <button
                onClick={handleSignOut}
                className="text-gray-600 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"
                title="Se déconnecter"
              >
                <LogOut size={18} className="sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
