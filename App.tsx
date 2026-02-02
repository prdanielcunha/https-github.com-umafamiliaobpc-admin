
import React, { createContext, useContext, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, getUserProfile, logout, isFirebaseConfigured, syncMasterUser } from './services/firebase';
import { UserProfile } from './types';
import { Layout } from './components/Layout';
import { Dashboard } from './views/Dashboard';
import { UsersPage } from './views/Users';
import { GovernancePage } from './views/Governance';
import { AppPermissionsPage } from './views/AppPermissions';
import { MigrationPage } from './views/Migration';
import { StructurePage } from './views/Structure';
import { RolesPage } from './views/Roles';
import { AssignmentsPage } from './views/Assignments';
import { LoginPage } from './views/Login';
import { ShieldAlert, Info } from 'lucide-react';

// --- Auth Context ---
interface AuthContextType {
  userProfile: UserProfile | null;
  loading: boolean;
  signOut: () => void;
  isDemo: boolean;
  demoLogin: () => void;
  hasPerm: (perm: string) => boolean;
  isMaster: () => boolean;
}

const AuthContext = createContext<AuthContextType>({ 
  userProfile: null, 
  loading: true, 
  signOut: () => {}, 
  isDemo: !isFirebaseConfigured,
  demoLogin: () => {},
  hasPerm: () => false,
  isMaster: () => false
});

export const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }: { children?: React.ReactNode }) => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(!isFirebaseConfigured);

  useEffect(() => {
    if (!auth) {
      setLoading(false); 
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // 1. Get Token Claims (Source of Truth for Security)
        const tokenResult = await firebaseUser.getIdTokenResult(true); // force refresh
        const claims = {
          adminMaster: !!tokenResult.claims.adminMaster,
          perms: (tokenResult.claims.perms as string[]) || []
        };

        // 2. Get DB Profile (Source of Truth for Display Info)
        const profile = await getUserProfile(firebaseUser.uid);
        let finalProfile: UserProfile;

        if (profile) {
          finalProfile = { ...profile, claims };
        } else {
           finalProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || 'Usuário OBPC',
            photoURL: firebaseUser.photoURL,
            globalRoles: { adminMaster: claims.adminMaster }, // Fallback from claims
            claims
          };
        }

        setUserProfile(finalProfile);
        setIsDemo(false);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const demoLogin = () => {
    setUserProfile({
      uid: "demo-admin-uid",
      email: "demo@familiaobpc.com.br",
      displayName: "Administrador Demo",
      photoURL: null,
      globalRoles: { adminMaster: true },
      claims: { adminMaster: true, perms: ['view_dashboard', 'manage_users', 'manage_structure', 'manage_roles', 'manage_finance', 'audit_logs'] }
    });
    setIsDemo(true);
  };

  const hasPerm = (perm: string) => {
    if (userProfile?.claims?.adminMaster) return true;
    return userProfile?.claims?.perms?.includes(perm) || false;
  };

  const isMaster = () => {
    return !!userProfile?.claims?.adminMaster;
  };

  return (
    <AuthContext.Provider value={{ userProfile, loading, signOut: logout, isDemo, demoLogin, hasPerm, isMaster }}>
      {children}
    </AuthContext.Provider>
  );
};

const ProtectedRoute: React.FC<{ children: React.ReactNode; requiredPerm?: string }> = ({ children, requiredPerm }) => {
  const { userProfile, loading, signOut, isDemo, hasPerm, isMaster } = useAuth();
  const location = useLocation();

  if (loading) return (
    <div className="h-screen flex flex-col items-center justify-center bg-brand-950 gap-4">
      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      <p className="text-[10px] font-black text-slate-500 uppercase tracking-extreme">Sincronizando Ecossistema...</p>
    </div>
  );

  if (!userProfile) return <Navigate to="/login" state={{ from: location }} replace />;

  // Basic Access Check
  const hasBasicAccess = isMaster() || (userProfile.claims?.perms && userProfile.claims.perms.length > 0) || isDemo;

  if (!hasBasicAccess) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-brand-950 p-8 text-center">
        <div className="glass-card p-12 rounded-[40px] border border-rose-500/20 max-w-lg shadow-[0_0_100px_rgba(244,63,94,0.1)]">
           <ShieldAlert className="w-20 h-20 text-rose-500 mx-auto mb-8 animate-pulse" />
           <h2 className="text-4xl font-display font-black text-white uppercase tracking-tighter mb-4">Acesso Pendente</h2>
           <p className="text-slate-400 mb-10 font-medium">Sua conta ({userProfile.email}) foi criada, mas aguarda atribuição de perfil de acesso pelo Administrador.</p>
           <button onClick={signOut} className="h-16 px-10 rounded-full bg-rose-500 text-white font-black text-[11px] uppercase tracking-widest">Sair</button>
        </div>
      </div>
    );
  }

  if (requiredPerm && !hasPerm(requiredPerm)) {
    return <Navigate to="/" replace />;
  }

  return (
    <>
      {isDemo && (
        <div className="fixed top-0 left-0 right-0 h-1 bg-primary/20 z-[100]">
          <div className="bg-primary h-full w-1/3 animate-[slide_3s_infinite_linear]" />
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-primary rounded-full flex items-center gap-2 shadow-2xl border border-white/20">
             <Info className="w-3 h-3 text-brand-950" />
             <span className="text-[9px] font-black text-brand-950 uppercase tracking-widest">DEMO MODE</span>
          </div>
        </div>
      )}
      <Layout userProfile={userProfile} signOut={signOut}>{children}</Layout>
    </>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          
          <Route path="/" element={<ProtectedRoute requiredPerm="view_dashboard"><Dashboard /></ProtectedRoute>} />
          
          <Route path="/users" element={<ProtectedRoute requiredPerm="view_dashboard"><UsersPage /></ProtectedRoute>} />
          
          <Route path="/structure" element={<ProtectedRoute requiredPerm="manage_structure"><StructurePage /></ProtectedRoute>} />
          
          <Route path="/roles" element={<ProtectedRoute requiredPerm="manage_roles"><RolesPage /></ProtectedRoute>} />
          
          <Route path="/assignments" element={<ProtectedRoute requiredPerm="manage_roles"><AssignmentsPage /></ProtectedRoute>} />
          
          {/* Governance is restricted to Admin Master internally via component logic, but route accessible to see logs if audit permission exists */}
          <Route path="/governance" element={<ProtectedRoute requiredPerm="audit_logs"><GovernancePage /></ProtectedRoute>} />
          
          <Route path="/apps" element={<ProtectedRoute><AppPermissionsPage /></ProtectedRoute>} />
          <Route path="/migration" element={<ProtectedRoute><MigrationPage /></ProtectedRoute>} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
};

export default App;
