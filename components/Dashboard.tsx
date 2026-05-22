import React, { useState, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Users, Briefcase, 
  Sparkles, ArrowRight, Activity, FileDown, FileText, PackageCheck, Save
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FixedExpense, OrderRecord, FinancialReport, ProfitSplit, Product } from '../types';
import { analyzeFinancials } from '../services/geminiService';

interface DashboardProps {
  data: OrderRecord[];
  expenses: FixedExpense[];
  report: FinancialReport;
  split: ProfitSplit;
  products: Product[];
  onUpdateProductCost: (productName: string, cost: number) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ 
  data, expenses, report, split, products, onUpdateProductCost 
}) => {
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [editingCost, setEditingCost] = useState<{name: string, value: string} | null>(null);

  // Generate chart data
  const revenueData = [
    { name: 'Revenue', value: report.totalRevenue, color: '#10b981' }, // Emerald
    // Removed totalShipping from Expenses value
    { name: 'Expenses', value: report.totalFixedExpenses + report.totalReturnCharges + report.totalProductCost, color: '#ef4444' }, // Red
    { name: 'Net Profit', value: report.netProfit, color: '#6366f1' }, // Indigo
  ];

  const costBreakdownData = [
    { name: 'Product Cost', value: report.totalProductCost },
    // Removed Shipping from breakdown
    { name: 'Returns/RTO', value: report.totalReturnCharges },
    { name: 'Fixed Ops', value: report.totalFixedExpenses },
  ];
  
  // Updated colors to match remaining 3 categories: Blue, Red, Purple
  const COLORS = ['#3b82f6', '#ef4444', '#8b5cf6'];

  // Calculate Delivered Product Counts
  const productPerformance = useMemo(() => {
    const stats: Record<string, number> = {};
    let totalDelivered = 0;

    data.forEach(order => {
      // Check for delivered status specifically (case-insensitive)
      if (order.status.toLowerCase().includes('delivered')) {
        const name = order.productName?.trim() || 'Unknown Product';
        stats[name] = (stats[name] || 0) + 1;
        totalDelivered++;
      }
    });

    const sortedList = Object.entries(stats)
      .map(([name, count]) => {
        // Find existing product to get current cost
        const existingProduct = products.find(p => p.name.toLowerCase() === name.toLowerCase());
        // Determine current cost used (Logic matches App.tsx roughly: defaultCost > batchAvg > 0)
        let currentCost = 0;
        if (existingProduct?.defaultCost) {
          currentCost = existingProduct.defaultCost;
        } else if (existingProduct?.batches.length) {
             const totalQty = existingProduct.batches.reduce((sum, b) => sum + b.remainingQuantity, 0);
             if (totalQty > 0) {
                 const totalVal = existingProduct.batches.reduce((sum, b) => sum + (b.remainingQuantity * b.costPerUnit), 0);
                 currentCost = totalVal / totalQty;
             }
        }
        
        return { name, count, currentCost };
      })
      .sort((a, b) => b.count - a.count);

    return { list: sortedList, total: totalDelivered };
  }, [data, products]);

  const handleAiAnalysis = async () => {
    setLoadingAi(true);
    const result = await analyzeFinancials(report, split);
    setAiAnalysis(result);
    setLoadingAi(false);
  };

  const saveCost = (name: string, val: string) => {
      const num = parseFloat(val);
      if (!isNaN(num)) {
          onUpdateProductCost(name, num);
      }
      setEditingCost(null);
  };

  const generatePnLReport = () => {
    const doc = new jsPDF();
    const currency = 'LKR';

    // Header
    doc.setFillColor(79, 70, 229); // Indigo 600
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text("Profit Manager", 14, 20);
    doc.setFontSize(14);
    doc.text("Monthly PnL Statement", 14, 30);
    
    doc.setTextColor(100);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 150, 30);

    // Summary Section
    doc.setTextColor(0);
    doc.setFontSize(12);
    doc.text(`Orders Processed: ${report.orderCount}`, 14, 50);
    doc.text(`Returns (RTO): ${report.rtoCount}`, 80, 50);

    // Main Financial Table
    autoTable(doc, {
      startY: 60,
      head: [['Financial Category', `Amount (${currency})`, 'Notes']],
      body: [
        ['Total Revenue', report.totalRevenue.toLocaleString(undefined, {minimumFractionDigits: 2}), 'Gross Sales (Delivered)'],
        ['Total Product Cost (COGS)', report.totalProductCost.toLocaleString(undefined, {minimumFractionDigits: 2}), 'Includes FIFO Stock'],
        // Removed Shipping Fees Row
        ['Return/RTO Charges', report.totalReturnCharges.toLocaleString(undefined, {minimumFractionDigits: 2}), 'Penalty for undelivered'],
        ['Fixed Expenses', report.totalFixedExpenses.toLocaleString(undefined, {minimumFractionDigits: 2}), 'Ads, Software, Ops'],
        ['', '', ''], // Spacer
        ['NET PROFIT', report.netProfit.toLocaleString(undefined, {minimumFractionDigits: 2}), 'Bottom Line'],
      ],
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
      columnStyles: {
        0: { fontStyle: 'bold' },
        1: { halign: 'right' }
      },
      didParseCell: function (data: any) {
        if (data.row.index === 5) { // Net Profit Row (Shifted index due to removal)
          data.cell.styles.fillColor = report.netProfit >= 0 ? [220, 252, 231] : [254, 226, 226];
          data.cell.styles.textColor = report.netProfit >= 0 ? [22, 163, 74] : [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });

    // Profit Split Table
    const lastY = (doc as any).lastAutoTable.finalY + 20;
    doc.text("Profit Distribution", 14, lastY - 5);
    
    autoTable(doc, {
      startY: lastY,
      head: [['Beneficiary', `Share (${currency})`, 'Percentage']],
      body: [
        ['Investor', split.investorShare.toLocaleString(undefined, {minimumFractionDigits: 2}), '50%'],
        ['Worker Pool (Total)', split.workerPoolShare.toLocaleString(undefined, {minimumFractionDigits: 2}), '50%'],
        ['   - Worker 1', split.perWorkerShare.toLocaleString(undefined, {minimumFractionDigits: 2}), '16.66%'],
        ['   - Worker 2', split.perWorkerShare.toLocaleString(undefined, {minimumFractionDigits: 2}), '16.66%'],
        ['   - Worker 3', split.perWorkerShare.toLocaleString(undefined, {minimumFractionDigits: 2}), '16.66%'],
      ],
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129] }, // Emerald
      columnStyles: { 1: { halign: 'right' } }
    });

    doc.save(`ProfitManager_PnL_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const generateSalarySlips = () => {
    const doc = new jsPDF();
    const workers = ['Worker 1', 'Worker 2', 'Worker 3'];
    const currency = 'LKR';

    workers.forEach((worker, index) => {
      if (index > 0) doc.addPage();
      
      // Border
      doc.setDrawColor(200);
      doc.rect(10, 10, 190, 130);
      
      // Title
      doc.setFontSize(18);
      doc.setTextColor(30);
      doc.text("PAYSLIP", 105, 25, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text("Profit Manager E-Commerce", 105, 32, { align: 'center' });

      doc.setDrawColor(220);
      doc.line(20, 40, 190, 40);

      // Employee Details
      doc.setFontSize(11);
      doc.setTextColor(0);
      doc.text(`Employee Name: ${worker}`, 20, 55);
      doc.text(`Date: ${new Date().toLocaleDateString()}`, 140, 55);
      doc.text(`Payment Type: Profit Share`, 20, 65);
      doc.text(`Currency: ${currency}`, 140, 65);

      // Earnings Table
      autoTable(doc, {
        startY: 75,
        margin: { left: 20, right: 20 },
        head: [['Description', 'Amount']],
        body: [
          ['Monthly Base Salary', '0.00'],
          ['Profit Share Distribution', split.perWorkerShare.toLocaleString(undefined, {minimumFractionDigits: 2})],
          ['Performance Bonus', '0.00'],
          ['', ''], // Space
          ['TOTAL PAYABLE', split.perWorkerShare.toLocaleString(undefined, {minimumFractionDigits: 2})]
        ],
        theme: 'plain',
        headStyles: { fillColor: [241, 245, 249], textColor: 50, fontStyle: 'bold' },
        columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
        didParseCell: function (data: any) {
           if (data.row.index === 4) { // Total Row
              data.cell.styles.fillColor = [240, 253, 244];
              data.cell.styles.textColor = [21, 128, 61];
           }
        }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 30;

      // Footer / Signatures
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text("Employer Signature", 40, finalY, { align: 'center' });
      doc.line(20, finalY - 5, 60, finalY - 5);
      
      doc.text("Employee Signature", 160, finalY, { align: 'center' });
      doc.line(140, finalY - 5, 180, finalY - 5);
      
      doc.setFontSize(8);
      doc.text("This is a computer-generated document.", 105, finalY + 20, { align: 'center' });
    });

    doc.save(`Salary_Slips_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row justify-end gap-3">
         <button 
           onClick={generatePnLReport}
           className="flex items-center gap-2 bg-white text-slate-700 border border-slate-200 px-4 py-2 rounded-lg hover:bg-slate-50 hover:text-indigo-600 transition-colors shadow-sm font-medium text-sm"
         >
           <FileText className="w-4 h-4" />
           Download PnL Report
         </button>
         <button 
           onClick={generateSalarySlips}
           className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm font-medium text-sm"
         >
           <FileDown className="w-4 h-4" />
           Download Salary Slips
         </button>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Total Revenue</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                LKR {report.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 bg-emerald-50 rounded-lg">
              <span className="font-bold text-emerald-600 text-lg">Rs</span>
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-slate-500">{report.orderCount} total orders processed</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Net Profit</p>
              <h3 className={`text-2xl font-bold mt-1 ${report.netProfit >= 0 ? 'text-indigo-600' : 'text-red-600'}`}>
                LKR {report.netProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className={`p-2 rounded-lg ${report.netProfit >= 0 ? 'bg-indigo-50' : 'bg-red-50'}`}>
              {report.netProfit >= 0 ? <TrendingUp className="w-5 h-5 text-indigo-600" /> : <TrendingDown className="w-5 h-5 text-red-600" />}
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="font-medium text-slate-700">{(report.grossMargin * 100).toFixed(1)}%</span>
            <span className="text-slate-500 ml-1">Profit Margin</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">RTO Charges</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                LKR {report.totalReturnCharges.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 bg-orange-50 rounded-lg">
              <Activity className="w-5 h-5 text-orange-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-red-500 font-medium">{report.rtoCount}</span>
            <span className="text-slate-500 ml-1">orders returned/undelivered</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Fixed Expenses</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                LKR {report.totalFixedExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg">
              <Briefcase className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-slate-500">{expenses.length} active recurring costs</span>
          </div>
        </div>
      </div>

      {/* Delivered Product Volume Table */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-emerald-500" />
          Delivered Product Volume & Costs
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-medium">Product Name</th>
                <th className="px-4 py-3 font-medium text-right">Units Delivered</th>
                <th className="px-4 py-3 font-medium text-right">Est. Cost/Unit (LKR)</th>
                <th className="px-4 py-3 font-medium text-right">% of Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {productPerformance.list.map((item, index) => (
                <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-700">{item.name}</td>
                  <td className="px-4 py-3 text-right text-slate-600 font-semibold">{item.count}</td>
                  
                  {/* Editable Cost Column */}
                  <td className="px-4 py-3 text-right">
                    {editingCost?.name === item.name ? (
                      <div className="flex justify-end gap-2 items-center">
                        <input 
                           autoFocus
                           type="number" 
                           className="w-20 px-2 py-1 text-right border border-indigo-300 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
                           value={editingCost.value}
                           onChange={(e) => setEditingCost({ ...editingCost, value: e.target.value })}
                           onKeyDown={(e) => e.key === 'Enter' && saveCost(item.name, editingCost.value)}
                           onBlur={() => saveCost(item.name, editingCost.value)}
                        />
                      </div>
                    ) : (
                      <button 
                        onClick={() => setEditingCost({ name: item.name, value: item.currentCost.toString() })}
                        className={`font-medium hover:text-indigo-600 hover:underline decoration-dashed underline-offset-4 ${item.currentCost === 0 ? 'text-red-400' : 'text-slate-600'}`}
                        title="Click to edit cost"
                      >
                         {item.currentCost > 0 ? item.currentCost.toLocaleString() : "Set Cost"}
                      </button>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right text-slate-400">
                    {productPerformance.total > 0 
                      ? ((item.count / productPerformance.total) * 100).toFixed(1)
                      : 0}%
                  </td>
                </tr>
              ))}
              {productPerformance.list.length === 0 && (
                 <tr>
                   <td colSpan={4} className="px-4 py-8 text-center text-slate-400 italic">
                     No delivered products found in data.
                   </td>
                 </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Financial Overview</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                <Tooltip 
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {revenueData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Cost Breakdown</h3>
          <div className="h-64 flex items-center justify-center">
             <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={costBreakdownData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  fill="#8884d8"
                  paddingAngle={5}
                  dataKey="value"
                >
                  {costBreakdownData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                   contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
           <div className="flex flex-wrap justify-center gap-4 mt-2">
              {costBreakdownData.map((entry, index) => (
                <div key={index} className="flex items-center gap-1.5 text-xs">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <span className="text-slate-600">{entry.name}</span>
                </div>
              ))}
            </div>
        </div>
      </div>

      {/* AI & Split Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profit Split Visualization */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex flex-col">
          <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" />
            Profit Distribution
          </h3>
          
          <div className="flex-1 flex flex-col justify-center space-y-6">
             {/* Investor */}
            <div className="relative overflow-hidden bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100">
              <div className="flex justify-between items-center z-10 relative">
                <div>
                   <h4 className="font-semibold text-blue-900">Investor Share (50%)</h4>
                   <p className="text-xs text-blue-600 mt-1">Capital Partner</p>
                </div>
                <span className="text-xl font-bold text-blue-700">
                  LKR {split.investorShare.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Workers */}
             <div className="relative overflow-hidden bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-xl border border-emerald-100">
              <div className="flex justify-between items-center z-10 relative">
                <div>
                   <h4 className="font-semibold text-emerald-900">Worker Pool (50%)</h4>
                   <p className="text-xs text-emerald-600 mt-1">Split among 3 team members</p>
                </div>
                <span className="text-xl font-bold text-emerald-700">
                  LKR {split.workerPoolShare.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              
              <div className="mt-4 pt-4 border-t border-emerald-200/50 flex justify-between items-center">
                 <div className="flex items-center gap-2 text-sm text-emerald-800">
                   <Users className="w-4 h-4" />
                   <span>Per Worker Payout</span>
                 </div>
                 <span className="font-semibold text-emerald-700">
                   LKR {split.perWorkerShare.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                 </span>
              </div>
            </div>
          </div>
        </div>

        {/* AI Analysis */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex flex-col">
           <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-500" />
              AI Financial Analyst
            </h3>
            <button 
              onClick={handleAiAnalysis}
              disabled={loadingAi}
              className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {loadingAi ? 'Analyzing...' : (
                <>
                  Analyze Report <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
           </div>
           
           <div className="flex-1 bg-slate-50 rounded-xl p-5 text-slate-700 text-sm leading-relaxed border border-slate-200 overflow-y-auto">
             {aiAnalysis ? (
               <div className="prose prose-sm max-w-none text-slate-700">
                  <pre className="whitespace-pre-wrap font-sans">{aiAnalysis}</pre>
               </div>
             ) : (
               <div className="h-full flex flex-col items-center justify-center text-slate-400">
                 <Sparkles className="w-8 h-8 mb-3 opacity-30" />
                 <p>Click "Analyze Report" to get Gemini AI insights on your PnL.</p>
               </div>
             )}
           </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;