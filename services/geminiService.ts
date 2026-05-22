import { GoogleGenAI } from "@google/genai";
import { FinancialReport, ProfitSplit } from '../types';

export const analyzeFinancials = async (report: FinancialReport, split: ProfitSplit): Promise<string> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      return "API Key not found. Please verify your environment variables.";
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
      You are a senior financial analyst for an e-commerce brand.
      Analyze the following monthly Profit & Loss statement.
      
      Data:
      - Total Orders: ${report.orderCount}
      - RTO (Return) Count: ${report.rtoCount}
      - Total Revenue: LKR ${report.totalRevenue.toFixed(2)}
      - Total Return Charges: LKR ${report.totalReturnCharges.toFixed(2)}
      - Total Product Costs (COGS): LKR ${report.totalProductCost.toFixed(2)}
      - Fixed Expenses: LKR ${report.totalFixedExpenses.toFixed(2)}
      - Net Profit: LKR ${report.netProfit.toFixed(2)}
      
      Profit Split:
      - Investor Share (50%): LKR ${split.investorShare.toFixed(2)}
      - Workers Pool (50%): LKR ${split.workerPoolShare.toFixed(2)} (Split among 3 workers: LKR ${split.perWorkerShare.toFixed(2)} each)

      Please provide a concise, strategic executive summary (max 150 words).
      Focus on:
      1. Profitability health (Net Profit Margin).
      2. The impact of RTO/Returns on the bottom line.
      3. One actionable recommendation to improve the investor and worker payouts next month.
      
      Use professional formatting with bullet points.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text || "No analysis could be generated.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "An error occurred while generating the AI analysis. Please try again.";
  }
};