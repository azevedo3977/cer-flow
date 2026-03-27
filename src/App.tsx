import { useState } from 'react';
import { Layout } from './components/Layout';
import { ClientDatabase } from './components/ClientDatabase';
import { Leads } from './components/Leads';
import { Rapports } from './components/Rapports';
import { Devis } from './components/Devis';
import { Factures } from './components/Factures';
import { Rappels } from './components/Rappels';
import { AchatsMateriel } from './components/AchatsMateriel';
import { AnalyseReporting } from './components/AnalyseReporting';
import { UserManagement } from './components/UserManagement';
import Login from './components/Login';
import { AuthProvider, useAuth } from './contexts/AuthContext';

function AppContent() {
  const [currentPage, setCurrentPage] = useState('database');
  const { user, loading } = useAuth();

  const renderPage = () => {
    switch (currentPage) {
      case 'database':
        return <ClientDatabase />;
      case 'leads':
        return <Leads />;
      case 'rapports':
        return <Rapports />;
      case 'devis':
        return <Devis />;
      case 'factures':
        return <Factures />;
      case 'rappels':
        return <Rappels />;
      case 'achats-materiel':
        return <AchatsMateriel />;
      case 'reporting':
        return <AnalyseReporting />;
      case 'user-management':
        return <UserManagement />;
      default:
        return <ClientDatabase />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
      {renderPage()}
    </Layout>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
