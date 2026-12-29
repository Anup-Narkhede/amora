'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adjustStock, createInventoryItem, defaultExpiryDate, newBatchCode } from '@/features/inventory/logic';
import { inventoryStore } from '@/features/inventory/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

export default function InventoryPage() {
  const router = useRouter();
  const session = useSession('inventory');
  const activeHospitalId = session?.hospitalId ?? '';
  const canEditInventory = can(session?.user, 'inventory', 'edit');
  const { data: medicines, loading, error: loadError, reload } = useCollection(session?.hospitalId ?? null, inventoryStore);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [actionNotice, setStatusNotice] = useState('');
  const statusNotice = actionNotice || loadError;

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Taila / Oil');
  const [stockQuantity, setStockQuantity] = useState('100');
  const [unit, setUnit] = useState('Liters');
  const [unitPrice, setUnitPrice] = useState('150');
  const [reorderLevel, setReorderLevel] = useState('20');
  const [batchNumber, setBatchNumber] = useState(() => newBatchCode());
  const [expiryDate, setExpiryDate] = useState(() => defaultExpiryDate());

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditInventory) {
      setError('Your role does not have edit privileges for Pharmacy Inventory.');
      return;
    }
    setSubmitting(true);
    setError('');
    setStatusNotice('');
    try {
      const input = { name, category, unit, stockQuantity, unitPrice, reorderLevel, batchNumber, expiryDate };
      await inventoryStore.create((existing) => createInventoryItem(input, existing));
      await reload();
      setShowModal(false);
      setName('');
      setStockQuantity('100');
      setUnitPrice('150');
      setReorderLevel('20');
      setBatchNumber(newBatchCode());
      setExpiryDate(defaultExpiryDate());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustStock = async (id: string, delta: number) => {
    if (!canEditInventory) {
      setStatusNotice('Stock adjustment blocked: your role has view-only privileges for Pharmacy Inventory.');
      return;
    }
    setStatusNotice('');
    try {
      await inventoryStore.update(id, (item) => adjustStock(item, delta));
      await reload();
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

  if (!session) {
    return <div className="bg-[#070b14] min-h-screen" />;
  }

  return (
    <div className="p-8 space-y-8 bg-[#070b14] min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <button
            onClick={() => router.push('/')}
            className="text-emerald-400 text-xs font-semibold hover:underline mb-2 block uppercase tracking-wider"
          >
            &larr; Back to Main Dashboard
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            💊 Pharmacy & Stock Inventory
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Classical Medicine Stocks & NABH Material Control • Isolated per Hospital Facility
          </p>
        </div>
        {canEditInventory ? (
          <button
            onClick={() => {
              setError('');
              setShowModal(true);
            }}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-colors shadow-lg"
          >
            + Add New Formulation / Oil
          </button>
        ) : (
          <span className="px-4 py-2 bg-slate-800 text-slate-400 border border-slate-700 rounded-xl text-xs font-bold">
            🔒 View-Only Inventory Access
          </span>
        )}
      </div>

      {statusNotice && (
        <div className="p-3 bg-amber-950/70 border border-amber-700 text-amber-200 text-xs font-semibold rounded-xl">
          {statusNotice}
        </div>
      )}

      {/* Stock Table */}
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 font-semibold text-xs uppercase tracking-wider text-slate-400">
          In-Stock Formulations ({medicines.length})
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading pharmacy stock...</div>
        ) : medicines.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No medicine stock registered for this facility. Click &quot;Add New Formulation / Oil&quot; to populate inventory.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#1e293b] text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="p-4">Medicine / Formulation</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Batch No.</th>
                  <th className="p-4">Stock Level</th>
                  <th className="p-4">Unit Price</th>
                  <th className="p-4 text-right">Quick Stock Adjustment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {medicines.map((m) => {
                  const isLowStock = m.stockQuantity <= m.reorderLevel;
                  return (
                    <tr key={m.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-4 font-semibold text-white">
                        {m.name}
                        {isLowStock && (
                          <span className="ml-2 px-2 py-0.5 rounded text-[9px] bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold uppercase">
                            Low Stock
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-emerald-400 font-medium">{m.category}</td>
                      <td className="p-4 text-slate-400 font-mono">{m.batchNumber || 'N/A'}</td>
                      <td className="p-4 font-mono">
                        <span className={`font-bold ${isLowStock ? 'text-rose-400' : 'text-slate-200'}`}>
                          {m.stockQuantity}
                        </span>{' '}
                        <span className="text-slate-500 text-[11px]">{m.unit}</span>
                      </td>
                      <td className="p-4 font-mono text-slate-300">₹{m.unitPrice}</td>
                      <td className="p-4 text-right">
                        {canEditInventory ? (
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={() => handleAdjustStock(m.id, -1)}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-rose-950 hover:text-rose-400 text-slate-300 rounded font-mono font-bold transition-colors"
                            >
                              -1
                            </button>
                            <button
                              onClick={() => handleAdjustStock(m.id, 10)}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-emerald-950 hover:text-emerald-400 text-slate-300 rounded font-mono font-bold transition-colors"
                            >
                              +10
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 italic">View Only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && canEditInventory && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Add Formulation to Pharmacy Stock
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-200 text-sm">
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleAddMedicine} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1">Medicine Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Narayan Oil / Mahanarayana Taila"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Taila / Oil">Taila / Oil</option>
                    <option value="Vati / Tablet">Vati / Tablet</option>
                    <option value="Churna / Powder">Churna / Powder</option>
                    <option value="Asava / Arishta">Asava / Arishta</option>
                    <option value="Kwath / Decoction">Kwath / Decoction</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">Stock Unit *</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Liters">Liters</option>
                    <option value="Tablets">Tablets</option>
                    <option value="Bottles">Bottles</option>
                    <option value="Packs (Grams)">Packs (Grams)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Stock Qty *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">Unit Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">Reorder Alert *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={reorderLevel}
                    onChange={(e) => setReorderLevel(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Batch Number</label>
                  <input
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold"
                >
                  {submitting ? 'Saving...' : 'Save Formulation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}