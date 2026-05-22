import React, { useState } from 'react';
import { Plus, Package, Calendar, DollarSign, ChevronDown, ChevronUp, Trash2, Box } from 'lucide-react';
import { Product, StockBatch } from '../types';

interface InventoryManagerProps {
  products: Product[];
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
}

const InventoryManager: React.FC<InventoryManagerProps> = ({ 
  products, 
  onAddProduct, 
  onUpdateProduct, 
  onDeleteProduct 
}) => {
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);

  // State for adding a batch
  const [newBatch, setNewBatch] = useState<{quantity: string, cost: string, date: string}>({
    quantity: '',
    cost: '',
    date: new Date().toISOString().split('T')[0]
  });

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (newProductName.trim()) {
      onAddProduct({
        id: Math.random().toString(36).substr(2, 9),
        name: newProductName.trim(),
        batches: []
      });
      setNewProductName('');
      setIsAddingProduct(false);
    }
  };

  const handleAddBatch = (productId: string) => {
    if (newBatch.quantity && newBatch.cost) {
      const product = products.find(p => p.id === productId);
      if (product) {
        const qty = parseInt(newBatch.quantity);
        const batch: StockBatch = {
          id: Math.random().toString(36).substr(2, 9),
          date: newBatch.date,
          quantity: qty,
          costPerUnit: parseFloat(newBatch.cost),
          remainingQuantity: qty
        };
        
        onUpdateProduct({
          ...product,
          batches: [...product.batches, batch].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        });

        setNewBatch({
          quantity: '',
          cost: '',
          date: new Date().toISOString().split('T')[0]
        });
      }
    }
  };

  const handleRemoveBatch = (productId: string, batchId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      onUpdateProduct({
        ...product,
        batches: product.batches.filter(b => b.id !== batchId)
      });
    }
  };

  const getTotalStock = (p: Product) => p.batches.reduce((sum, b) => sum + b.remainingQuantity, 0);
  
  const getAverageCost = (p: Product) => {
    const totalQty = getTotalStock(p);
    if (totalQty === 0) return 0;
    const totalValue = p.batches.reduce((sum, b) => sum + (b.remainingQuantity * b.costPerUnit), 0);
    return totalValue / totalQty;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center mb-6">
        <div>
           <h2 className="text-xl font-bold text-slate-900">Inventory Management</h2>
           <p className="text-sm text-slate-500">Add products and stock batches for accurate COGS calculation (FIFO)</p>
        </div>
        <button 
          onClick={() => setIsAddingProduct(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      {isAddingProduct && (
        <form onSubmit={handleAddProduct} className="bg-white p-4 rounded-xl border border-indigo-100 shadow-sm mb-6 flex gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Product Name (Must match CSV Description)</label>
            <input 
              autoFocus
              type="text" 
              placeholder="e.g., Mini Fan (., .)"
              value={newProductName}
              onChange={(e) => setNewProductName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700">
            Save
          </button>
          <button type="button" onClick={() => setIsAddingProduct(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">
            Cancel
          </button>
        </form>
      )}

      <div className="grid gap-4">
        {products.length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No products added yet.</p>
          </div>
        )}
        
        {products.map(product => {
          const isExpanded = expandedProductId === product.id;
          const totalStock = getTotalStock(product);
          const avgCost = getAverageCost(product);

          return (
            <div key={product.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm transition-all">
              <div 
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50"
                onClick={() => setExpandedProductId(isExpanded ? null : product.id)}
              >
                <div className="flex items-center gap-4">
                  <div className={`p-2 rounded-lg ${totalStock > 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                    <Box className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-800">{product.name}</h3>
                    <div className="flex gap-4 text-xs text-slate-500 mt-1">
                      <span>In Stock: <span className="font-medium text-slate-700">{totalStock}</span></span>
                      <span>Avg Cost: <span className="font-medium text-slate-700">LKR {avgCost.toFixed(2)}</span></span>
                      <span>Batches: {product.batches.length}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={(e) => { e.stopPropagation(); onDeleteProduct(product.id); }}
                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-slate-100 bg-slate-50 p-4">
                  {/* Batch List */}
                  <div className="space-y-2 mb-4">
                    {product.batches.length === 0 && <p className="text-sm text-slate-400 italic">No stock batches added.</p>}
                    {product.batches.map(batch => (
                      <div key={batch.id} className="flex justify-between items-center bg-white p-3 rounded-lg border border-slate-200 text-sm">
                        <div className="flex gap-6">
                           <div className="flex items-center gap-2 w-32">
                             <Calendar className="w-4 h-4 text-slate-400" />
                             <span>{batch.date}</span>
                           </div>
                           <div className="flex items-center gap-2 w-24">
                             <Box className="w-4 h-4 text-slate-400" />
                             <span className="font-medium">{batch.remainingQuantity} left</span>
                           </div>
                           <div className="flex items-center gap-2">
                             <span className="font-bold text-slate-400 text-xs">LKR</span>
                             <span className="font-medium">{batch.costPerUnit.toFixed(2)} /unit</span>
                           </div>
                        </div>
                        <button 
                          onClick={() => handleRemoveBatch(product.id, batch.id)}
                          className="text-red-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Batch Form */}
                  <div className="bg-indigo-50/50 p-3 rounded-lg border border-indigo-100 flex gap-3 items-end">
                    <div className="w-32">
                      <label className="block text-[10px] uppercase font-bold text-indigo-800 mb-1">Date</label>
                      <input 
                        type="date" 
                        value={newBatch.date}
                        onChange={e => setNewBatch({...newBatch, date: e.target.value})}
                        className="w-full px-2 py-1.5 text-sm border border-indigo-200 rounded focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-[10px] uppercase font-bold text-indigo-800 mb-1">Quantity</label>
                      <input 
                        type="number" 
                        placeholder="Qty"
                        value={newBatch.quantity}
                        onChange={e => setNewBatch({...newBatch, quantity: e.target.value})}
                        className="w-full px-2 py-1.5 text-sm border border-indigo-200 rounded focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-[10px] uppercase font-bold text-indigo-800 mb-1">Cost / Unit</label>
                      <input 
                        type="number" 
                        placeholder="Cost"
                        value={newBatch.cost}
                        onChange={e => setNewBatch({...newBatch, cost: e.target.value})}
                        className="w-full px-2 py-1.5 text-sm border border-indigo-200 rounded focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                    <button 
                      onClick={() => handleAddBatch(product.id)}
                      className="px-3 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded hover:bg-indigo-700 transition-colors"
                    >
                      Add Stock
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default InventoryManager;
