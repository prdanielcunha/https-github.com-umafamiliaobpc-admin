
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '../components/ui';
import { signInWithGoogle, signInEmail, resetPassword, isFirebaseConfigured } from '../services/firebase';
import { useAuth } from '../App';
import { 
  ShieldCheck, 
  Globe, 
  Mail, 
  Lock, 
  Loader2, 
  Eye, 
  EyeOff, 
  ArrowLeft,
  AlertCircle
} from 'lucide-react';

export const LoginPage = () => {
  const { userProfile, demoLogin } = useAuth();
  const navigate = useNavigate();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  const [showPassword, setShowPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (userProfile) {
      navigate('/');
    }
  }, [userProfile, navigate]);

  const handleGoogleLogin = async () => {
    if (!isFirebaseConfigured) {
      demoLogin();
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      setError("Falha na autenticação Google.");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      demoLogin();
      return;
    }
    if (!email || !password) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await signInEmail(email, password);
    } catch (error: any) {
      setError("E-mail ou senha inválidos.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Informe seu e-mail.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await resetPassword(email);
      setSuccess("E-mail de recuperação enviado.");
      setIsResetting(false);
    } catch (error: any) {
      setError("Erro ao enviar recuperação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8 relative overflow-hidden bg-brand-950">
      {/* Immersive Background */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[800px] md:w-[1200px] h-[300px] sm:h-[800px] md:h-[1200px] bg-primary/10 rounded-full blur-[60px] md:blur-[160px] pointer-events-none animate-pulse-slow" />
      
      <div className="w-full max-w-lg relative z-10 flex flex-col items-center">
        {!isFirebaseConfigured && (
          <div className="mb-6 w-full glass-card border-yellow-500/20 bg-yellow-500/5 p-3 md:p-4 rounded-xl flex items-center gap-3">
             <AlertCircle className="w-4 h-4 md:w-5 h-5 text-yellow-500 shrink-0" />
             <p className="text-[8px] md:text-[10px] font-black text-yellow-500/80 uppercase tracking-widest leading-relaxed">
               Ambiente Local • Configure as API Keys para produção.
             </p>
          </div>
        )}

        <div className="mb-8 md:mb-10 flex flex-col items-center text-center">
          <div className="w-20 h-20 md:w-24 md:h-24 bg-primary rounded-[24px] md:rounded-[28px] flex items-center justify-center shadow-2xl mb-4 md:mb-6 transform -rotate-6">
            <ShieldCheck className="w-10 h-10 md:w-12 md:h-12 text-brand-950" />
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-black text-white uppercase tracking-tighter leading-none mb-2 md:mb-3">
            Admin <span className="text-primary">Central</span>
          </h1>
          <p className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase tracking-extreme">
            Control Plane Premium OBPC
          </p>
        </div>

        <Card className="w-full p-6 md:p-10 backdrop-blur-3xl bg-brand-950/60 border border-white/10 rounded-[32px] md:rounded-[40px] shadow-2xl">
          {!isResetting ? (
            <form onSubmit={handleEmailLogin} className="space-y-6">
              <div className="space-y-3">
                <div className="relative group">
                  {/* Ícone posicionado a 16px (left-4) da esquerda */}
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors pointer-events-none" />
                  <Input 
                    type="email" 
                    placeholder="E-MAIL INSTITUCIONAL" 
                    // Reduzindo para 48px para equilibrar
                    style={{ paddingLeft: '48px' }}
                    className="h-12 md:h-14 text-xs" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="relative group">
                  {/* Ícone posicionado a 16px (left-4) da esquerda */}
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors pointer-events-none" />
                  <Input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="SENHA DE ACESSO" 
                    // Reduzindo para 48px para equilibrar
                    style={{ paddingLeft: '48px', paddingRight: '3.5rem' }}
                    className="h-12 md:h-14 text-xs" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-primary transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                 <button 
                  type="button"
                  onClick={() => setIsResetting(true)}
                  className="text-[8px] md:text-[9px] font-black text-slate-500 hover:text-primary uppercase tracking-widest"
                 >
                   Recuperar acesso
                 </button>
              </div>

              {error && <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest text-center">{error}</p>}
              {success && <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest text-center">{success}</p>}

              <Button type="submit" disabled={loading} className="w-full h-14 md:h-16">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : isFirebaseConfigured ? 'ENTRAR' : 'MODO DEMO'}
              </Button>

              <div className="relative flex items-center justify-center py-2">
                <div className="w-full border-t border-white/5"></div>
                <span className="absolute px-4 bg-brand-950/0 text-[8px] font-black text-slate-700 uppercase tracking-widest">OU</span>
              </div>

              <Button onClick={handleGoogleLogin} variant="secondary" disabled={loading} className="w-full h-14 md:h-16">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4" /> SSO GOOGLE
                </div>
              </Button>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-6">
              <div className="text-center">
                <h3 className="text-lg md:text-xl font-display font-black text-white uppercase tracking-tight mb-2">Recuperar Senha</h3>
                <p className="text-[10px] text-slate-500 uppercase font-black">Enviaremos as instruções por e-mail.</p>
              </div>
              <Input 
                type="email" 
                placeholder="E-MAIL CADASTRADO" 
                className="h-12 md:h-14"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" disabled={loading} className="w-full h-14 md:h-16">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'ENVIAR INSTRUÇÕES'}
              </Button>
              <button onClick={() => setIsResetting(false)} className="w-full text-[9px] font-black text-slate-500 uppercase flex items-center justify-center gap-2">
                <ArrowLeft className="w-3 h-3" /> Voltar ao Login
              </button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};

export default function Page() { return null; }
