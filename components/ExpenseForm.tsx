import React, { useState } from 'react';
import { Plus, Trash2, DollarSign } from 'lucide-react';
import { FixedExpense } from '../types';

interface ExpenseFormProps {
  expenses: FixedExpense[];
  onAddExpense: (expense: FixedExpense) => void;
  onRemoveExpense: (id: string) => void;
}

const ExpenseForm: React.FC<ExpenseFormProps> = ({ expenses, onAddExpense, onRemoveExpense }) => {
  const [newExpense, setNewExpense] = useState({ name: '', amount: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newExpense.name && newExpense.amount) {
      onAddExpense({
        id: Math.random().toString(36).substr(2, 9),
        name: newExpense.name,
        amount: parseFloat(newExpense.amount),
        category: 'Other'
      });
      setNewExpense({ name: '', amount: '' });
    }
  };

  const totalFixed = expenses.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-full">
      <h3 className="text-lg font-semibold text-slate-800 mb-4">Monthly Fixed Expenses</h3>
      
      {/* List */}
      <div className="space-y-3 mb-6 max-h-60 overflow-y-auto pr-2">
        {expenses.length === 0 && (
          <p className="text-sm text-slate-400 italic text-center py-4">No fixed expenses added yet.</p>
        )}
        {expenses.map((expense) => (
          <div key={expense.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100 group">
             <div className="flex items-center gap-3">
               <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold">
                 {expense.name.charAt(0).toUpperCase()}
               </div>
               <div>
                 <p className="text-sm font-medium text-slate-900">{expense.name}</p>
                 <p className="text-xs text-slate-500">{expense.category}</p>
               </div>
             </div>
             <div className="flex items-center gap-4">
               <span className="font-semibold text-slate-700">LKR {expense.amount.toFixed(2)}</span>
               <button 
                onClick={() => onRemoveExpense(expense.id)}
                className="text-slate-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
               >
                 <Trash2 className="w-4 h-4" />
               </button>
             </div>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-slate-100 mb-6">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-slate-600">Total Fixed Costs</span>
          <span className="text-lg font-bold text-slate-900">LKR {totalFixed.toFixed(2)}</span>
        </div>
      </div>

      {/* Add Form */}
      <form onSubmit={handleSubmit} className="bg-slate-50 p-4 rounded-xl border border-slate-200">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Add New Expense</p>
        <div className="space-y-3">
          <div>
            <input 
              type="text" 
              placeholder="Expense Name (e.g., Ads)"
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={newExpense.name}
              onChange={(e) => setNewExpense({ ...newExpense, name: e.target.value })}
            />
          </div>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">LKR</span>
            <input 
              type="number" 
              placeholder="0.00"
              className="w-full pl-10 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={newExpense.amount}
              onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
            />
          </div>
          <button 
            type="submit"
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 rounded-lg text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Expense
          </button>
        </div>
      </form>
    </div>
  );
};

export default ExpenseForm;
