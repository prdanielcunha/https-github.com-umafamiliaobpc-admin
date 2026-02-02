
import React, { useState } from 'react';
import { Card, Button, Badge } from '../components/ui';
import { RefreshCw, AlertTriangle, CheckCircle } from 'lucide-react';
import { fetchUsers, updateUserGlobalRoles, updateUserAppRoles } from '../services/firebase';
import { useAuth } from '../App';
import { UserProfile } from '../types';

export const MigrationPage = () => {
  const { userProfile: currentUser } = useAuth();
  const [progress, setProgress] = useState(0);
  const [migrating, setMigrating] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [totalProcessed, setTotalProcessed] = useState(0);

  const startMigration = async () => {
    if (!currentUser) return;
    if (!confirm("Tem certeza que deseja iniciar a migração? Isso alterará permissões de usuários.")) return;

    setMigrating(true);
    setLogs([]);
    setProgress(0);

    try {
      setLogs(prev => [...prev, "Iniciando leitura de usuários..."]);
      const users = await fetchUsers();
      const total = users.length;
      let count = 0;

      for (const user of users) {
        if (!user.appRoles) {
          count++;
          continue; 
        }

        const legacy = user.appRoles;
        const globalUpdates: any = {};
        const appUpdates: any = {};

        if (legacy['master'] === 'Administrador') {
          if (!user.globalRoles?.adminMaster) {
            globalUpdates.adminMaster = true;
          }
        }

        if (legacy['calendar']) {
          const role = legacy['calendar'];
          if (role === 'Administrador') {
            appUpdates['calendar'] = { appAdmin: true, editor: true, member: true };
          } else if (role === 'Líder') {
            appUpdates['calendar'] = { editor: true, member: true };
          } else if (role === 'Membro') {
            appUpdates['calendar'] = { member: true };
          }
        }

        if (Object.keys(globalUpdates).length > 0) {
          await updateUserGlobalRoles(currentUser, user, { ...user.globalRoles, ...globalUpdates });
          setLogs(prev => [...prev, `[GLOBAL] ${user.email}: Set adminMaster=true`]);
        }

        if (Object.keys(appUpdates).length > 0) {
          for (const [appId, roles] of Object.entries(appUpdates)) {
            await updateUserAppRoles(currentUser, user, appId, roles as any);
             setLogs(prev => [...prev, `[APP-${appId}] ${user.email}: Migrated roles`]);
          }
        }

        count++;
        setProgress(Math.round((count / total) * 100));
        setTotalProcessed(count);
        await new Promise(r => setTimeout(r, 50)); 
      }
      setLogs(prev => [...prev, "Migração concluída com sucesso."]);
    } catch (error) {
      console.error(error);
      setLogs(prev => [...prev, "ERRO CRÍTICO: Migração interrompida."]);
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pt-10">
      <div className="text-center">
        <div className="w-20 h-20 bg-primary/10 text-primary rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(234,179,8,0.2)]">
          <RefreshCw className={`w-10 h-10 ${migrating ? 'animate-spin-slow' : ''}`} />
        </div>
        <h1 className="text-4xl font-display font-black text-white uppercase tracking-tighter">Migração de Legado</h1>
        <p className="text-slate-400 mt-3 max-w-lg mx-auto font-medium">
          Ferramenta de conversão de permissões legadas para o novo sistema granular.
        </p>
      </div>

      <Card className="p-10 border border-white/5">
        <div className="flex items-center gap-5 bg-primary/5 p-6 rounded-3xl border border-primary/10 mb-10">
          <AlertTriangle className="w-8 h-8 text-primary shrink-0" />
          <div>
            <h3 className="font-bold text-primary uppercase tracking-wide">Atenção Necessária</h3>
            <p className="text-sm text-primary/80 mt-1">
              Execute esta ação apenas uma vez. O processo é irreversível e afeta diretamente o acesso dos usuários.
            </p>
          </div>
        </div>

        {!migrating && progress === 0 && (
          <div className="text-center">
            <Button onClick={startMigration} size="lg" className="px-12 py-6 text-sm">
              Iniciar Migração
            </Button>
          </div>
        )}

        {(migrating || progress > 0) && (
          <div className="space-y-6">
            <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <span>Progresso</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-brand-900 rounded-full h-4 overflow-hidden border border-white/5">
              <div 
                className="bg-primary h-full transition-all duration-300 shadow-[0_0_15px_#EAB308]"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-center text-xs font-bold text-slate-500 uppercase tracking-widest">Processando usuário {totalProcessed}...</p>
          </div>
        )}

        {logs.length > 0 && (
          <div className="mt-10 bg-black/50 rounded-3xl p-6 font-mono text-[10px] text-emerald-400 h-64 overflow-y-auto border border-white/5 shadow-inner">
            {logs.map((log, i) => (
              <div key={i} className="mb-2 border-b border-white/5 pb-2 last:border-0 last:pb-0">
                <span className="text-slate-600 mr-2">[{new Date().toLocaleTimeString()}]</span>
                {log}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export default function Page() { return null; }
