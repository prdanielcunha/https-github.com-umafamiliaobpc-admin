
import React, { useEffect, useState } from 'react';
import { Card, Badge, cn } from '../components/ui';
import { Users, ShieldCheck, MapPin, Activity, ArrowUpRight, Plus, ExternalLink } from 'lucide-react';
import { fetchUsers, fetchAuditLogs } from '../services/firebase';
import { UserProfile, AuditLog } from '../types';
import { BarChart, Bar, ResponsiveContainer, Cell, Tooltip, XAxis } from 'recharts';

export const Dashboard = () => {
  const [stats, setStats] = useState({ total: 0, admins: 0, byUnit: [] as any[] });
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const users = await fetchUsers();
        const auditLogs = await fetchAuditLogs();

        const total = users.length;
        const admins = users.filter(u => u.globalRoles?.adminMaster || u.appRoles?.master === 'Administrador').length;
        
        const unitsMap = users.reduce((acc, user) => {
          // Fix: unitId -> primaryUnitId
          const unit = user.primaryUnitId || 'Outros';
          acc[unit] = (acc[unit] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        const byUnit = Object.entries(unitsMap).map(([name, count]) => ({ name, count }));

        setStats({ total, admins, byUnit });
        setLogs(auditLogs);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  return (
    <div className="space-y-6 md:space-y-12 pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <span className="text-[9px] md:text-[10px] font-black text-primary uppercase tracking-extreme block mb-1 md:mb-2">Visão Geral do Ecossistema</span>
          <h1 className="text-3xl md:text-5xl font-display font-black text-white uppercase tracking-tighter">Control <span className="text-slate-700">Plane</span></h1>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
           <button className="flex-1 md:flex-none h-12 md:h-14 px-6 md:px-8 rounded-full bg-white/5 border border-white/10 text-[9px] md:text-[11px] font-black uppercase tracking-widest text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2">
             <Plus className="w-4 h-4 text-primary" /> Novo Usuário
           </button>
        </div>
      </div>

      {/* Bento Grid Stats - Responsive columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-8">
        {/* Total Users */}
        <Card className="p-6 md:p-10 flex flex-col justify-between h-48 md:h-64 relative group overflow-hidden">
          <div className="absolute top-0 right-0 p-4 md:p-8 text-white/5 opacity-50 group-hover:scale-125 transition-transform duration-700">
            <Users className="w-20 md:w-32 h-20 md:h-32 rotate-12" />
          </div>
          <div className="flex items-center gap-3 relative z-10">
             <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-white/5 flex items-center justify-center text-primary">
               <Users className="w-5 h-5 md:w-6 h-6" />
             </div>
             <span className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Membros</span>
          </div>
          <div className="relative z-10">
            <h3 className="text-4xl md:text-7xl font-display font-black text-white tracking-tighter leading-none mb-2 md:mb-4">{loading ? '--' : stats.total}</h3>
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-[10px] uppercase tracking-widest">
               <ArrowUpRight className="w-3 h-3 md:w-4 h-4" /> Ativos
            </div>
          </div>
        </Card>

        {/* Admin Masters */}
        <Card className="p-6 md:p-10 flex flex-col justify-between h-48 md:h-64 relative group overflow-hidden">
          <div className="absolute top-0 right-0 p-4 md:p-8 text-primary/5 opacity-50 group-hover:scale-125 transition-transform duration-700">
            <ShieldCheck className="w-20 md:w-32 h-20 md:h-32 -rotate-12" />
          </div>
          <div className="flex items-center gap-3 relative z-10">
             <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
               <ShieldCheck className="w-5 h-5 md:w-6 h-6" />
             </div>
             <span className="text-[8px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">Masters</span>
          </div>
          <div className="relative z-10">
            <h3 className="text-4xl md:text-7xl font-display font-black text-white tracking-tighter leading-none mb-2 md:mb-4">{loading ? '--' : stats.admins}</h3>
            <div className="flex items-center gap-2 text-primary font-bold text-[10px] uppercase tracking-widest">
               Administradores
            </div>
          </div>
        </Card>

        {/* Units Chart - Spans 2 cols on tablet and desktop */}
        <Card className="sm:col-span-2 p-6 md:p-10 h-48 md:h-64 flex flex-col justify-between group">
          <div className="flex justify-between items-center mb-2 md:mb-4">
             <div className="flex items-center gap-3">
               <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-white/5 flex items-center justify-center text-blue-400">
                 <MapPin className="w-5 h-5 md:w-6 h-6" />
               </div>
               <span className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Geografia</span>
             </div>
             <button className="text-[8px] md:text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2 hover:underline">
               Unidades <ExternalLink className="w-3 h-3" />
             </button>
          </div>
          <div className="h-20 md:h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byUnit.slice(0, 8)}>
                <XAxis dataKey="name" hide />
                <Tooltip 
                  cursor={{fill: 'rgba(255,255,255,0.05)'}}
                  contentStyle={{ backgroundColor: '#020617', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontWeight: '900' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {stats.byUnit.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#EAB308' : '#1e293b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        {/* Recent Audit */}
        <Card className="lg:col-span-2 flex flex-col">
          <div className="p-6 md:p-10 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-3 md:gap-4">
               <Activity className="w-5 h-5 md:w-6 h-6 text-primary" />
               <h3 className="text-lg md:text-xl font-display font-black text-white uppercase tracking-tighter">Atividade Recente</h3>
            </div>
            <Badge variant="outline" className="hidden sm:inline-flex">Realtime</Badge>
          </div>
          <div className="p-2 md:p-4 divide-y divide-white/5">
            {loading ? (
              <div className="py-20 text-center text-[10px] font-black text-slate-600 uppercase tracking-extreme">Carregando feed...</div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="p-4 md:p-6 hover:bg-white/[0.02] transition-all flex items-start gap-4 md:gap-6 group rounded-2xl">
                  <div className="w-10 h-10 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-brand-900 border border-white/5 flex items-center justify-center text-xs font-black text-slate-500 group-hover:text-primary shrink-0">
                    {log.actorName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:justify-between items-start mb-1 gap-1">
                       <p className="text-xs md:text-sm font-bold text-white tracking-wide truncate w-full">
                        {log.actorName} <span className="text-slate-600 hidden sm:inline px-2">—</span> <span className="text-primary/80 uppercase text-[8px] md:text-[10px] tracking-widest">{log.action}</span>
                      </p>
                      <span className="text-[8px] md:text-[10px] font-black text-slate-700 uppercase tracking-widest shrink-0">
                        {log.timestamp ? new Date(log.timestamp.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                      </span>
                    </div>
                    <p className="text-[10px] md:text-xs text-slate-400 font-medium leading-relaxed truncate md:whitespace-normal">{log.details}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Quick Config */}
        <div className="space-y-6 md:space-y-8">
           <Card className="p-6 md:p-10 bg-gradient-to-br from-primary to-yellow-600 border-none relative overflow-hidden">
              <div className="relative z-10">
                <h3 className="text-2xl md:text-3xl font-display font-black text-brand-950 uppercase tracking-tighter mb-4 md:mb-6">Ações Rápidas</h3>
                <div className="space-y-2 md:space-y-3">
                   <button className="w-full h-12 md:h-14 px-4 md:px-6 rounded-xl md:rounded-2xl bg-brand-950/20 hover:bg-brand-950/40 border border-brand-950/20 text-brand-950 font-black text-[9px] md:text-[10px] uppercase tracking-widest flex items-center justify-between transition-all">
                     Pausar Cadastros <div className="w-1.5 h-1.5 rounded-full bg-brand-950/40" />
                   </button>
                   <button className="w-full h-12 md:h-14 px-4 md:px-6 rounded-xl md:rounded-2xl bg-brand-950/20 hover:bg-brand-950/40 border border-brand-950/20 text-brand-950 font-black text-[9px] md:text-[10px] uppercase tracking-widest flex items-center justify-between transition-all">
                     Sessões Ativas <div className="w-1.5 h-1.5 rounded-full bg-brand-950/40" />
                   </button>
                </div>
              </div>
           </Card>

           <Card className="p-6 md:p-10 border-white/5 bg-brand-950/40">
              <h4 className="text-[9px] md:text-[10px] font-black text-slate-600 uppercase tracking-extreme mb-6">Status dos Serviços</h4>
              <div className="space-y-4 md:space-y-6">
                 {[
                   { label: 'Cloud Auth', status: 'OK', color: 'bg-emerald-500' },
                   { label: 'API Gateway', status: 'OK', color: 'bg-emerald-500' },
                   { label: 'Workers', status: 'Idle', color: 'bg-blue-500' }
                 ].map((svc, i) => (
                    <div key={i} className="flex justify-between items-center">
                       <span className="text-[10px] md:text-[11px] font-bold text-slate-400 tracking-wide uppercase">{svc.label}</span>
                       <div className="flex items-center gap-2">
                          <span className="text-[8px] md:text-[9px] font-black text-slate-600 uppercase tracking-widest">{svc.status}</span>
                          <div className={cn("w-1.5 h-1.5 md:w-2 md:h-2 rounded-full", svc.color)} />
                       </div>
                    </div>
                 ))}
              </div>
           </Card>
        </div>
      </div>
    </div>
  );
};

// Next.js Pages Router requirement satisfaction
export default function Page() { return null; }
