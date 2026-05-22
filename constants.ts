import { FixedExpense } from './types';

export const SAMPLE_EXPENSES: FixedExpense[] = [
  { id: '1', name: 'Facebook Ads', amount: 1200, category: 'Ads' },
  { id: '2', name: 'Shopify Subscription', amount: 29, category: 'Software' },
  { id: '3', name: 'Packaging Materials', amount: 150, category: 'Operations' },
];

export const CSV_TEMPLATE = `"WAYBILL ID","ORDER DATE","DELIVERY STATUS",AMOUNT,"DELIVERY FEE"
API2996414," 2026-02-06 16:33:44 ",Delivered,"1,350.00",350.00
API2996407," 2026-02-06 16:33:35 ",Delivered,"1,350.00",350.00
API0000001," 2026-02-06 10:00:00 ",RTO,"0.00",350.00
`;
