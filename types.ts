export interface PricingTier {
  limit: number;
  cost: number;
}

export interface SellingTier {
  limit: number;
  price: number;
}

export interface PricingItem {
  selling: number;
  sellingTiers?: SellingTier[];
  tiers: PricingTier[];
}

export interface PartnerDeductions {
  loan: number;
  epf: number;
  etf: number;
  other: number;
}

export interface Partner {
  id: string;
  shortName: string;
  fullName: string;
  code: string;
  idNumber: string;
  role: string;
  designation: string;
  department: string;
  bankName: string;
  accountNo: string;
  deductions: PartnerDeductions;
}

export interface Expense {
  id: string | number;
  date: string;
  category: string;
  description: string;
  amount: number;
}

export interface FixedExpense {
  id: string;
  name: string;
  amount: number;
  category: string;
}

export interface PricingConfig {
  [key: string]: PricingItem;
}

export interface PartnerConfig {
  [key: string]: Partner;
}

export interface OrderRecord {
  orderId: string;
  date: string;
  status: string;
  saleAmount: number;
  shippingCost: number;
  returnCost: number;
  productCost: number;
  productName: string;
}

export interface StockBatch {
  id: string;
  date: string;
  quantity: number;
  costPerUnit: number;
  remainingQuantity: number;
}

export interface Product {
  id: string;
  name: string;
  batches: StockBatch[];
  defaultCost?: number;
}

export interface ProfitSplit {
  investorShare: number;
  workerPoolShare: number;
  perWorkerShare: number;
}

export interface FinancialReport {
  orderCount: number;
  rtoCount: number;
  totalRevenue: number;
  totalReturnCharges: number;
  totalProductCost: number;
  totalFixedExpenses: number;
  netProfit: number;
  grossMargin: number;
}
