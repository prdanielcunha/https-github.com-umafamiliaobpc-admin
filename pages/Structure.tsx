
import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge, Sheet, cn } from '../components/ui';
import { Building2, Layers, Plus, MapPin, Trash2, Edit3, Loader2, Database, AlertTriangle, Users } from 'lucide-react';
import { fetchUnits, fetchMinistries, createUnit, createMinistry, deleteMinistry, updateUnit, seedDatabase } from '../services/firebase';
import { Unit, Ministry } from '../types';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';

export const StructurePage = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'units' | 'ministries'>('units');
  const [units, setUnits] = useState<Unit[]>([]);
  const [ministries, setMinistries] = useState<Ministry[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  
  // Sheet State
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Unit | Ministry | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [scope, setScope] = useState('LOCAL'); // For ministries
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uData, mData] = await Promise.all([fetchUnits(), fetchMinistries()]);
      setUnits(uData);
      setMinistries(mData);
    } catch (e) {
      console.error("Failed to load structure data", e);
    } finally {
      setLoading(false);
    }
  };

  const handleSeedSystem = async () => {
    if (!userProfile?.globalRoles?.adminMaster) {
      alert("Acesso Negado: Apenas Master Admin pode inicializar o sistema.");
      return;
    }
    
    if (!confirm("ATENÇÃO: Isso irá restaurar a estrutura padrão (Unidades, Ministérios e Cargos). Dados existentes com os mesmos IDs serão atualizados. Continuar?")) return;
    
    setSeeding(true);
    try {
      const result = await seedDatabase(userProfile);
      await loadData();
      
      // Verification logic
      if (result) {
        alert(`Inicialização Concluída!\n\nVerificação:\n- Unidades: ${result.units} (Esperado: 2)\n- Ministérios: ${result.ministries} (Esperado: 16)\n- Cargos: ${result.roles} (Esperado: 11)`);
      }
    } catch (e) {
      console.error(e);
      alert("Erro crítico ao inicializar dados.");
    } finally {
      setSeeding(false);
    }
  };

  const openCreate = () => {
    setEditingItem(null);
    setName('');
    setCity('');
    setScope('LOCAL');
    setIsSheetOpen(true);
  };

  const openEdit = (item: Unit | Ministry) => {
    setEditingItem(item);
    setName(item.name);
    if ('city' in item) {
      setCity(item.city || '');
    }
    if ('unitScope' in item) {
      setScope(item.unitScope || 'LOCAL');
    }
    setIsSheetOpen(true);
  };

  const handleSave = async () => {
    if (!userProfile || !name) return;
    setSubmitting(true);
    try {
      if (activeTab === 'units') {
        if (editingItem) {
          await updateUnit(userProfile, editingItem.id, { name, city });
        } else {
          await createUnit(userProfile, { name, city });
        }
      } else {
        if (editingItem) {
          alert("Edição de ministério não disponível na demo. Remova e crie novamente.");
        } else {
          await createMinistry(userProfile, { name, unitScope: scope });
        }
      }
      await loadData();
      setIsSheetOpen(false);
      setName('');
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!userProfile) return;
    if (!confirm("Tem certeza?")) return;
    
    setLoading(true);
    try {
      if (activeTab === 'ministries') {
        await deleteMinistry(userProfile, id);
      } else {
        alert("Desativar unidades requer migração de dados.");
      }
      await loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
  
  const getUnitName = (id?: string) => {
     if (id === 'GLOBAL') return 'Global';
     return units.find(u => u.id === id)?.name || 'Local';
  };

  const isMaster = userProfile?.globalRoles?.adminMaster;

  return (
    <div className="space-y-8 md:space-y-12">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
        <div>
          <span className="text-[10px] font-black text-primary uppercase tracking-extreme block mb-2">Estrutura Organizacional</span>
          <h1 className="text-3xl md:text-5xl font-display font-black text-white uppercase tracking-tighter">Unidades e <span className="text-slate-700">Ministérios</span></h1>
        </div>
        <div className="flex gap-3">
          {isMaster && (
            <Button onClick={handleSeedSystem} variant="secondary" className="h-14 md:h-16 px-6 border-yellow-500/30 text-yellow-500 hover:bg-yellow-500/10">
               {seeding ? <Loader2 className="w-5 h-5 animate-spin" /> : <Database className="w-5 h-5" />}
            </Button>
          )}
          <Button onClick={openCreate} className="h-14 md:h-16 px-8 flex items-center gap-3">
            <Plus className="w-5 h-5" /> {activeTab === 'units' ? 'Nova Unidade' : 'Novo Ministério'}
          </Button>
        </div>
      </div>

      <div className="flex gap-2 p-1.5 bg-brand-900 rounded-2xl w-fit border border-white/5">
        <button 
          onClick={() => setActiveTab('units')}
          className={cn("px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", activeTab === 'units' ? "bg-primary text-brand-950 shadow-xl" : "text-slate-500 hover:text-slate-300")}
        >
          Unidades (Igrejas)
        </button>
        <button 
          onClick={() => setActiveTab('ministries')}
          className={cn("px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", activeTab === 'ministries' ? "bg-primary text-brand-950 shadow-xl" : "text-slate-500 hover:text-slate-300")}
        >
          Ministérios (Departamentos)
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-4 text-slate-600">
           <Loader2 className="w-8 h-8 animate-spin text-primary" />
           <span className="font-black uppercase tracking-extreme text-xs">Carregando...</span>
        </div>
      ) : units.length === 0 && ministries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4">
           <Card className="max-w-md w-full p-8 md:p-12 text-center border-yellow-500/20 bg-yellow-500/5 relative overflow-hidden">
              <div className="w-20 h-20 bg-brand-950 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl border border-white/10">
                <Database className="w-10 h-10 text-primary" />
              </div>
              <h3 className="text-2xl font-display font-black text-white uppercase tracking-tighter mb-3">Ambiente não Inicializado</h3>
              <p className="text-slate-400 text-xs md:text-sm font-medium leading-relaxed mb-8">
                O banco de dados está vazio. Deseja criar a estrutura padrão (Monte Castelo/Industrial) e os cargos básicos?
              </p>
              {isMaster ? (
                <Button onClick={handleSeedSystem} disabled={seeding} className="w-full h-14">
                  {seeding ? <Loader2 className="w-5 h-5 animate-spin" /> : 'INICIALIZAR DADOS PADRÃO'}
                </Button>
              ) : (
                <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs font-bold text-center">
                  Apenas Master Admin pode inicializar o sistema.
                </div>
              )}
           </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeTab === 'units' ? (
            units.map(unit => (
              <Card key={unit.id} className="p-8 group hover:border-primary/30 transition-all relative flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between mb-6">
                     <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-brand-950 transition-colors">
                       <Building2 className="w-7 h-7" />
                     </div>
                     <button onClick={() => openEdit(unit)} className="text-slate-700 hover:text-primary transition-colors"><Edit3 className="w-4 h-4" /></button>
                  </div>
                  <h3 className="text-xl font-display font-black text-white uppercase tracking-tight mb-2">{unit.name}</h3>
                  <p className="text-[10px] text-slate-500 font-bold tracking-widest uppercase mb-6 flex items-center gap-2">
                    <MapPin className="w-3 h-3" /> {unit.city || 'Cidade não definida'}
                  </p>
                </div>
                <div className="mt-4 pt-6 border-t border-white/5 flex items-center justify-between">
                   <div className="flex items-center gap-2">
                      {unit.isActive ? <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_#10B981]" /> : <div className="w-2 h-2 rounded-full bg-slate-700" />}
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{unit.isActive ? 'Ativa' : 'Inativa'}</span>
                   </div>
                   <button onClick={() => navigate('/users')} className="text-[9px] font-black text-slate-500 hover:text-primary uppercase tracking-widest flex items-center gap-2 transition-colors">
                     Ver Membros <Users className="w-3 h-3" />
                   </button>
                </div>
              </Card>
            ))
          ) : (
            ministries.map(min => (
              <Card key={min.id} className="p-8 group hover:border-blue-500/30 transition-all">
                <div className="flex items-start justify-between mb-6">
                   <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-blue-400 group-hover:bg-blue-400 group-hover:text-brand-950 transition-colors">
                     <Layers className="w-7 h-7" />
                   </div>
                   <button onClick={() => handleDelete(min.id)} className="text-slate-700 hover:text-rose-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                </div>
                <h3 className="text-xl font-display font-black text-white uppercase tracking-tight mb-2">{min.name}</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge variant={min.unitScope === 'GLOBAL' ? 'warning' : 'outline'}>{getUnitName(min.unitScope)}</Badge>
                  {min.category && <Badge variant="default" className="bg-slate-800">{min.category}</Badge>}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      <Sheet 
        isOpen={isSheetOpen} 
        onClose={() => setIsSheetOpen(false)} 
        title={editingItem ? 'Editar' : `Nova ${activeTab === 'units' ? 'Unidade' : 'Ministério'}`}
      >
        <div className="space-y-8">
           <div className="space-y-4">
             <div className="space-y-2">
               <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Nome</label>
               <Input placeholder="Nome..." value={name} onChange={e => setName(e.target.value)} />
             </div>
             {activeTab === 'units' && (
               <div className="space-y-2">
                 <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Cidade</label>
                 <Input placeholder="Cidade..." value={city} onChange={e => setCity(e.target.value)} />
               </div>
             )}
             {activeTab === 'ministries' && (
               <div className="space-y-2">
                 <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Escopo</label>
                 <select 
                   value={scope} 
                   onChange={e => setScope(e.target.value)}
                   className="w-full h-14 rounded-2xl border border-white/10 bg-brand-950 px-5 text-sm text-white font-bold"
                 >
                   <option value="LOCAL">Local (Genérico)</option>
                   <option value="GLOBAL">Global (Nacional/Sede)</option>
                   {units.map(u => (
                      <option key={u.id} value={u.id}>Unidade: {u.name}</option>
                   ))}
                 </select>
               </div>
             )}
           </div>
           <div className="pt-8 border-t border-white/5 flex flex-col gap-3">
             <Button onClick={handleSave} disabled={submitting || !name} className="h-16">
               {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'SALVAR'}
             </Button>
             <Button variant="ghost" onClick={() => setIsSheetOpen(false)}>CANCELAR</Button>
           </div>
        </div>
      </Sheet>
    </div>
  );
};

export default function Page() { return null; }
