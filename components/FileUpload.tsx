import React, { useCallback, useState } from 'react';
import Papa from 'papaparse';
import { Upload, FileText, AlertCircle, CheckCircle2, Settings, HelpCircle, AlertTriangle } from 'lucide-react';
import { OrderRecord, Product, StockBatch } from '../types';
import { CSV_TEMPLATE } from '../constants';

interface FileUploadProps {
  onDataLoaded: (data: OrderRecord[]) => void;
  products: Product[];
}

const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded, products }) => {
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Configuration State for Missing CSV Columns
  const [cogsPercent, setCogsPercent] = useState<string>('35');
  const [rtoCharge, setRtoCharge] = useState<string>('150');

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const parseCSV = (file: File) => {
    setFileName(file.name);
    setError(null);

    // Create a deep copy of products to simulate stock depletion (FIFO) without mutating app state
    // We only simulate this for the report generation.
    // In a real DB app, we would update the DB. Here we simulate to get the report numbers.
    const inventoryMap = new Map<string, StockBatch[]>();
    products.forEach(p => {
       // Deep copy batches
       inventoryMap.set(p.name, p.batches.map(b => ({...b})));
    });

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().replace(/^"|"$/g, ''), // Clean extra quotes from headers
      complete: (results) => {
        try {
          const defaultCogsMultiplier = parseFloat(cogsPercent) / 100;
          const rtoFee = parseFloat(rtoCharge);

          if (isNaN(defaultCogsMultiplier) || isNaN(rtoFee)) {
            throw new Error("Invalid Cost Configuration. Please check COGS % and RTO Charge values.");
          }

          const parsedData: OrderRecord[] = results.data
            .filter((row: any) => {
              // Basic validation to ensure row has data
              return row['WAYBILL ID'] || row['ORDER ID'] || row['OrderID']; 
            })
            .map((row: any) => {
              // Helper to clean currency strings "1,350.00" -> 1350.00
              const cleanNumber = (val: any) => {
                if (typeof val === 'number') return val;
                if (!val) return 0;
                return parseFloat(val.toString().replace(/,/g, '').trim()) || 0;
              };

              // Determine format (User's Courier Format vs Standard)
              const isCourierFormat = row['WAYBILL ID'] !== undefined;

              let orderId, date, status, saleAmount, shippingCost, returnCost, productCost;
              let productName = 'Unknown Product';

              if (isCourierFormat) {
                // Mapping based on user provided CSV
                orderId = row['WAYBILL ID'];
                date = row['ORDER DATE']?.trim().replace(/"/g, '') || new Date().toISOString();
                productName = row['PARCEL DESCRIPTION']?.trim().replace(/^"|"$/g, '') || 'Unknown';
                
                // Normalize Status
                const rawStatus = row['DELIVERY STATUS']?.trim() || 'Unknown';
                status = rawStatus;
                
                // Financials
                saleAmount = cleanNumber(row['AMOUNT']);
                shippingCost = cleanNumber(row['DELIVERY FEE']);
                
                // Logic for Derived Costs
                const isRto = rawStatus.toLowerCase().includes('rto') || rawStatus.toLowerCase().includes('return') || rawStatus.toLowerCase().includes('cancelled');
                
                // If RTO: We assume Revenue is 0 (or refunded), and we apply the RTO Charge
                returnCost = isRto ? rtoFee : 0;
                
                // COGS Logic:
                // 1. Check if product exists in inventory simulation
                // 2. If yes, use FIFO to determine cost
                // 3. If no, use default percentage
                
                productCost = 0;
                
                if (!isRto) {
                   // Try to find batches for this product
                   const batches = inventoryMap.get(productName);
                   
                   if (batches && batches.length > 0) {
                     // FIFO Logic
                     // Find the first batch with remaining quantity
                     let costFound = false;
                     
                     // We loop to find available stock. 
                     // NOTE: This logic assumes 1 unit per order row. 
                     // If 'PARCEL WEIGHT' implies qty, we might need logic, but usually these rows are single shipments.
                     
                     for (let i = 0; i < batches.length; i++) {
                       if (batches[i].remainingQuantity > 0) {
                         productCost = batches[i].costPerUnit;
                         batches[i].remainingQuantity -= 1; // Deplete 1 unit
                         costFound = true;
                         break;
                       }
                     }
                     
                     // If we ran out of stock in simulation, fall back to last known batch cost or 0? 
                     // Let's fallback to percentage if stock runs out, to avoid $0 cost anomalies.
                     if (!costFound) {
                        // Stock exhausted, using fallback percentage
                        productCost = saleAmount > 0 ? (saleAmount * defaultCogsMultiplier) : 0;
                     }
                   } else {
                     // No inventory record found, use default percentage
                     productCost = saleAmount > 0 ? (saleAmount * defaultCogsMultiplier) : 0;
                   }
                }

              } else {
                // Fallback to Standard/Template Format
                orderId = row['OrderID'] || row['ORDER ID'];
                date = row['Date'] || row['ORDER DATE'];
                status = row['Status'] || row['DELIVERY STATUS'];
                saleAmount = cleanNumber(row['SaleAmount']);
                shippingCost = cleanNumber(row['ShippingCost']);
                returnCost = cleanNumber(row['ReturnCost']);
                productCost = cleanNumber(row['ProductCost']);
              }

              return {
                orderId,
                date,
                status,
                saleAmount,
                shippingCost,
                returnCost,
                productCost,
                productName
              };
            });

          if (parsedData.length === 0) {
            throw new Error("No valid records found. Please check your CSV format.");
          }
          
          onDataLoaded(parsedData);
        } catch (err: any) {
          setError(err.message || "Invalid CSV format.");
          console.error(err);
        }
      },
      error: (err) => {
        setError(`Parsing error: ${err.message}`);
      }
    });
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      parseCSV(e.dataTransfer.files[0]);
    }
  }, [cogsPercent, rtoCharge, products]); // Re-create function if config or products change

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      parseCSV(e.target.files[0]);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'courier_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full space-y-6">
      {/* Configuration Section */}
      <div className="bg-indigo-50/50 p-5 rounded-xl border border-indigo-100">
        <div className="flex items-center gap-2 mb-4 text-indigo-900 font-medium">
          <Settings className="w-4 h-4" />
          Import Configuration
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5 flex items-center gap-1">
              Fallback Product Cost (COGS) <HelpCircle className="w-3 h-3 text-slate-400" />
            </label>
            <div className="relative">
               <input 
                 type="number" 
                 value={cogsPercent}
                 onChange={(e) => setCogsPercent(e.target.value)}
                 className="w-full pl-3 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
               />
               <span className="absolute right-3 top-2 text-slate-400 text-sm font-medium">%</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">Used if product not found in Inventory</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
              RTO / Return Charge
            </label>
            <div className="relative">
               <span className="absolute left-3 top-2 text-slate-400 text-sm font-bold">LKR</span>
               <input 
                 type="number" 
                 value={rtoCharge}
                 onChange={(e) => setRtoCharge(e.target.value)}
                 className="w-full pl-10 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
               />
            </div>
             <p className="text-xs text-slate-400 mt-1">Fixed fee per returned order</p>
          </div>
        </div>
      </div>

      {/* Upload Area */}
      <div>
        <div 
          className={`relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl transition-all duration-300 ease-in-out ${
            dragActive 
              ? 'border-indigo-500 bg-indigo-50' 
              : 'border-slate-300 bg-white hover:bg-slate-50'
          }`}
          onDragEnter={handleDrag} 
          onDragLeave={handleDrag} 
          onDragOver={handleDrag} 
          onDrop={handleDrop}
        >
          <input 
            id="dropzone-file" 
            type="file" 
            accept=".csv"
            className="hidden" 
            onChange={handleChange}
          />
          
          <label 
            htmlFor="dropzone-file" 
            className="flex flex-col items-center justify-center w-full h-full cursor-pointer"
          >
            <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center">
              {fileName ? (
                <>
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mb-3" />
                  <p className="text-lg font-medium text-slate-700">{fileName}</p>
                  <p className="text-sm text-slate-500 mt-1">Click to replace or drag new file</p>
                </>
              ) : (
                <>
                  <Upload className="w-12 h-12 text-slate-400 mb-3" />
                  <p className="mb-2 text-lg text-slate-700"><span className="font-semibold">Click to upload</span> or drag and drop</p>
                  <p className="text-xs text-slate-500">Supports your Courier CSV format</p>
                </>
              )}
            </div>
          </label>
        </div>

        {products.length > 0 && (
          <div className="mt-4 flex items-start gap-2 p-3 bg-emerald-50 text-emerald-700 rounded-lg text-sm border border-emerald-100">
             <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
             <div>
               <p className="font-semibold">Inventory Active</p>
               <p className="text-emerald-600/80 text-xs">COGS will be calculated using FIFO logic from your {products.length} inventory products.</p>
             </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-lg flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        <div className="mt-4 flex justify-between items-center">
          <button 
            onClick={downloadTemplate}
            className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800 font-medium transition-colors"
          >
            <FileText className="w-4 h-4" />
            Download Sample Template
          </button>
        </div>
      </div>
    </div>
  );
};

export default FileUpload;
