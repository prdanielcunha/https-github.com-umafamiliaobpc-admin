import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-brand-950 p-8 text-center">
          <div className="w-20 h-20 bg-rose-500/10 rounded-3xl flex items-center justify-center mb-6 border border-rose-500/20">
            <AlertTriangle className="w-10 h-10 text-rose-500" />
          </div>
          <h1 className="text-2xl font-display font-black text-white uppercase tracking-tighter mb-2">
            Algo deu errado
          </h1>
          <p className="text-slate-400 max-w-md text-sm mb-8 font-medium">
            Ocorreu um erro inesperado na interface. Tente recarregar a página.
          </p>
          <div className="bg-black/30 p-4 rounded-xl border border-white/10 mb-8 max-w-lg w-full overflow-auto">
            <code className="text-[10px] text-rose-300 font-mono">
              {this.state.error?.message || "Erro desconhecido"}
            </code>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="h-14 px-8 rounded-full bg-primary text-brand-950 font-black uppercase tracking-widest flex items-center gap-3 hover:bg-yellow-400 transition-all"
          >
            <RefreshCw className="w-4 h-4" /> Recarregar Sistema
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}