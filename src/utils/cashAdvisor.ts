import {
  AccountSummary,
  MonthlyMetric,
  Transaction,
} from '../types/finance';
import { normalizeAccountKey } from './analytics';

export interface AdvisorRules {
  checkingBufferMonths: number; // e.g., 1.5 months of avg monthly expenses per spending account
  runwayTargetMonths: number; // e.g., 6 months total emergency runway
  targetSavingsRate: number; // e.g., 20 (%)
}

export const DEFAULT_ADVISOR_RULES: AdvisorRules = {
  checkingBufferMonths: 1.5,
  runwayTargetMonths: 6,
  targetSavingsRate: 20,
};

const ADVISOR_RULES_KEY = 'ledgerline_advisor_rules_v1';

export function loadAdvisorRules(): AdvisorRules {
  try {
    const raw = localStorage.getItem(ADVISOR_RULES_KEY);
    if (!raw) return DEFAULT_ADVISOR_RULES;
    const parsed = JSON.parse(raw) as Partial<AdvisorRules>;
    return {
      checkingBufferMonths:
        typeof parsed.checkingBufferMonths === 'number' &&
        parsed.checkingBufferMonths >= 0.5 &&
        parsed.checkingBufferMonths <= 6
          ? parsed.checkingBufferMonths
          : DEFAULT_ADVISOR_RULES.checkingBufferMonths,
      runwayTargetMonths:
        typeof parsed.runwayTargetMonths === 'number' &&
        parsed.runwayTargetMonths >= 1 &&
        parsed.runwayTargetMonths <= 24
          ? parsed.runwayTargetMonths
          : DEFAULT_ADVISOR_RULES.runwayTargetMonths,
      targetSavingsRate:
        typeof parsed.targetSavingsRate === 'number' &&
        parsed.targetSavingsRate >= 5 &&
        parsed.targetSavingsRate <= 80
          ? parsed.targetSavingsRate
          : DEFAULT_ADVISOR_RULES.targetSavingsRate,
    };
  } catch {
    return DEFAULT_ADVISOR_RULES;
  }
}

export function saveAdvisorRules(rules: AdvisorRules): void {
  try {
    localStorage.setItem(ADVISOR_RULES_KEY, JSON.stringify(rules));
  } catch {
    // Ignore storage quota errors
  }
}

export type RecommendationSeverity = 'action' | 'opportunity' | 'watch' | 'healthy';

export interface TransferPrefill {
  fromAccount: string;
  toAccount: string;
  amount: number;
  description: string;
}

export interface AdvisorRecommendation {
  id: string;
  severity: RecommendationSeverity;
  categoryLabel: string;
  title: string;
  summary: string;
  formulaDetail: string;
  impactAmount?: number;
  transferPrefill?: TransferPrefill;
  actionNavigateTo?: 'accounts' | 'transactions';
  actionNavigateLabel?: string;
}

export type BufferStatus =
  | 'low'
  | 'healthy'
  | 'excess'
  | 'reserve'
  | 'debt';

export interface AccountBufferHealth {
  accountName: string;
  institution: string;
  accountType: string;
  currentBalance: number;
  avgMonthlyExpenses: number;
  requiredBuffer: number;
  bufferMonthsCovered: number | null; // null if no expenses on this account
  excessOrShortfall: number; // positive = excess above buffer, negative = shortfall below buffer
  status: BufferStatus;
  suggestedAction: string;
  transferPrefill?: TransferPrefill;
}

export interface CategorySpikeItem {
  category: string;
  latestMonthLabel: string;
  latestAmount: number;
  priorAverage: number;
  percentIncrease: number;
  dollarIncrease: number;
}

export interface CashAdvisorReport {
  totalLiquidBalance: number;
  totalCreditDebt: number;
  avgMonthlyBurn: number;
  avgMonthlyRevenue: number;
  avgMonthlyNet: number;
  runwayMonths: number | null; // null when burn === 0
  actualSavingsRate: number;
  totalSuggestedMoves: number;
  totalBankFees: number;
  transferCount: number;
  avgTransferSize: number;
  monthlyTransferFrequency: number;
  activeMonthsCount: number;
  recommendations: AdvisorRecommendation[];
  accountHealth: AccountBufferHealth[];
  categorySpikes: CategorySpikeItem[];
  primarySavingsAccount: string | null;
  primaryCheckingAccount: string | null;
}

export interface DepositSplitLine {
  accountName: string;
  role: string;
  amount: number;
  sharePercent: number;
  rationale: string;
}

function isSavingsLike(accountType: string, name: string): boolean {
  const combined = `${accountType} ${name}`.toLowerCase();
  return /(saving|reserve|vault|emergency|invest|brokerage|treasury|money market)/.test(
    combined
  );
}

function isCreditCardLike(accountType: string, name: string): boolean {
  const combined = `${accountType} ${name}`.toLowerCase();
  return /(credit|card|loan|debt|line of credit)/.test(combined);
}

function roundMoney(val: number): number {
  return Math.round(val * 100) / 100;
}

export function computeCashAdvisorReport(
  accountSummaries: AccountSummary[],
  allTransactions: Transaction[],
  monthlyMetrics: MonthlyMetric[],
  rules: AdvisorRules
): CashAdvisorReport {
  const activeMonthsSet = new Set(allTransactions.map((t) => t.date.slice(0, 7)));
  const activeMonthsCount = Math.max(activeMonthsSet.size, 1);

  const totalRevenue = allTransactions
    .filter((t) => t.type === 'revenue')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = allTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const avgMonthlyRevenue = totalRevenue / activeMonthsCount;
  const avgMonthlyBurn = totalExpenses / activeMonthsCount;
  const avgMonthlyNet = avgMonthlyRevenue - avgMonthlyBurn;
  const actualSavingsRate =
    totalRevenue > 0 ? ((totalRevenue - totalExpenses) / totalRevenue) * 100 : 0;

  // Classify accounts into Liquid Spending, Reserve/Savings, and Credit/Debt
  const liquidAccounts = accountSummaries.filter(
    (a) => !isCreditCardLike(a.account.accountType, a.account.name)
  );
  const creditAccounts = accountSummaries.filter((a) =>
    isCreditCardLike(a.account.accountType, a.account.name)
  );

  const totalLiquidBalance = roundMoney(
    liquidAccounts.reduce((sum, a) => sum + a.currentBalance, 0)
  );
  const totalCreditDebt = roundMoney(
    creditAccounts.reduce(
      (sum, a) => sum + (a.currentBalance < 0 ? Math.abs(a.currentBalance) : 0),
      0
    )
  );

  const runwayMonths =
    avgMonthlyBurn > 0 ? roundMoney(totalLiquidBalance / avgMonthlyBurn) : null;

  // Identify primary Savings / Reserve destination and primary Checking / Operating account
  const savingsCandidates = liquidAccounts.filter((a) =>
    isSavingsLike(a.account.accountType, a.account.name)
  );
  const spendingCandidates = liquidAccounts.filter(
    (a) => !isSavingsLike(a.account.accountType, a.account.name)
  );

  const primarySavings = savingsCandidates[0] ?? null;
  const primaryChecking =
    [...spendingCandidates].sort((a, b) => b.totalExpenses - a.totalExpenses)[0] ??
    liquidAccounts[0] ??
    null;

  // Transfer & Bank Fee telemetry
  const transfers = allTransactions.filter((t) => t.type === 'transfer');
  const transferCount = transfers.length;
  const totalTransferVolume = transfers.reduce((s, t) => s + t.amount, 0);
  const avgTransferSize = transferCount > 0 ? totalTransferVolume / transferCount : 0;
  const monthlyTransferFrequency = transferCount / activeMonthsCount;

  const totalBankFees = roundMoney(
    allTransactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          /(bank fee|transfer fee|wire fee|atm fee|maintenance fee|overdraft)/i.test(
            `${t.category} ${t.description}`
          )
      )
      .reduce((sum, t) => sum + t.amount, 0)
  );

  // Per-account buffer & excess math
  const accountHealth: AccountBufferHealth[] = accountSummaries.map((item) => {
    const { account } = item;
    const avgOut = item.totalExpenses / activeMonthsCount;
    const isCredit = isCreditCardLike(account.accountType, account.name);
    const isReserve = isSavingsLike(account.accountType, account.name);

    if (isCredit) {
      const owed = item.currentBalance < 0 ? Math.abs(item.currentBalance) : 0;
      return {
        accountName: account.name,
        institution: account.institution,
        accountType: account.accountType,
        currentBalance: item.currentBalance,
        avgMonthlyExpenses: roundMoney(avgOut),
        requiredBuffer: 0,
        bufferMonthsCovered: null,
        excessOrShortfall: roundMoney(item.currentBalance),
        status: owed > 0 ? 'debt' : 'healthy',
        suggestedAction: owed > 0 ? 'Pay down balance' : 'Zero balance',
      };
    }

    if (isReserve) {
      return {
        accountName: account.name,
        institution: account.institution,
        accountType: account.accountType,
        currentBalance: item.currentBalance,
        avgMonthlyExpenses: roundMoney(avgOut),
        requiredBuffer: 0,
        bufferMonthsCovered:
          avgMonthlyBurn > 0 ? roundMoney(item.currentBalance / avgMonthlyBurn) : null,
        excessOrShortfall: roundMoney(item.currentBalance),
        status: 'reserve',
        suggestedAction: 'Emergency / savings reserve',
      };
    }

    // Spending / Operating account (Checking, Business, Digital Wallet, Cash)
    const requiredBuffer = roundMoney(avgOut * rules.checkingBufferMonths);
    const bufferMonthsCovered =
      avgOut > 0 ? roundMoney(item.currentBalance / avgOut) : null;
    const diff = roundMoney(item.currentBalance - requiredBuffer);

    let status: BufferStatus = 'healthy';
    let suggestedAction = 'Buffer on target';

    if (item.currentBalance < 0 || (requiredBuffer > 0 && diff < -10)) {
      status = 'low';
      suggestedAction = 'Top up buffer';
    } else if (
      (requiredBuffer > 0 && item.currentBalance > requiredBuffer * 1.25 && diff >= 50) ||
      (requiredBuffer === 0 && item.currentBalance >= 250 && primarySavings !== null)
    ) {
      status = 'excess';
      suggestedAction = primarySavings
        ? `Sweep excess to ${primarySavings.account.name}`
        : 'Excess cash available for savings';
    }

    return {
      accountName: account.name,
      institution: account.institution,
      accountType: account.accountType,
      currentBalance: item.currentBalance,
      avgMonthlyExpenses: roundMoney(avgOut),
      requiredBuffer,
      bufferMonthsCovered,
      excessOrShortfall: diff,
      status,
      suggestedAction,
    };
  });

  // Build prioritized formula-based recommendations
  const recommendations: AdvisorRecommendation[] = [];
  let totalSuggestedMoves = 0;

  // Helper to find best funded source account for a top-up or debt paydown
  const findBestDonor = (excludeName: string, needed: number) => {
    const excludeKey = normalizeAccountKey(excludeName);
    const candidates = accountHealth
      .filter(
        (h) =>
          normalizeAccountKey(h.accountName) !== excludeKey &&
          h.status !== 'debt' &&
          h.status !== 'low' &&
          h.currentBalance > 0
      )
      .map((h) => ({
        accountName: h.accountName,
        available:
          h.status === 'reserve'
            ? h.currentBalance
            : Math.max(h.currentBalance - h.requiredBuffer, 0),
      }))
      .filter((c) => c.available >= 10)
      .sort((a, b) => b.available - a.available);

    const donor = candidates[0];
    if (!donor) return null;
    return {
      accountName: donor.accountName,
      transferAmount: roundMoney(Math.min(needed, donor.available)),
    };
  };

  // Rule 1: Low Buffer / Negative Balance Top-Ups
  for (const health of accountHealth) {
    if (health.status !== 'low') continue;
    const shortfall = roundMoney(
      health.currentBalance < 0
        ? Math.abs(health.currentBalance) + health.requiredBuffer
        : Math.abs(health.excessOrShortfall)
    );
    if (shortfall <= 0) continue;

    const donor = findBestDonor(health.accountName, shortfall);
    const prefill: TransferPrefill | undefined = donor
      ? {
          fromAccount: donor.accountName,
          toAccount: health.accountName,
          amount: donor.transferAmount,
          description: `Buffer top-up: ${donor.accountName} → ${health.accountName}`,
        }
      : undefined;

    if (prefill) {
      health.transferPrefill = prefill;
      totalSuggestedMoves += prefill.amount;
    }

    recommendations.push({
      id: `low-buffer-${normalizeAccountKey(health.accountName)}`,
      severity: 'action',
      categoryLabel: 'Buffer Protection',
      title: donor
        ? `Top up ${health.accountName} from ${donor.accountName}`
        : `${health.accountName} is below your ${rules.checkingBufferMonths}× buffer`,
      summary: donor
        ? `Move ${donor.transferAmount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} from ${donor.accountName} to restore ${rules.checkingBufferMonths} months of operating cushion in ${health.accountName}.`
        : `${health.accountName} needs additional funding to maintain ${rules.checkingBufferMonths} months of average monthly outflows.`,
      formulaDetail: `Live balance (${health.currentBalance.toFixed(
        2
      )}) < Target buffer (${rules.checkingBufferMonths} × ${health.avgMonthlyExpenses.toFixed(
        2
      )}/mo = ${health.requiredBuffer.toFixed(2)})`,
      impactAmount: prefill ? prefill.amount : shortfall,
      transferPrefill: prefill,
    });
  }

  // Rule 2: Credit Card Paydown from Excess Cash
  for (const health of accountHealth) {
    if (health.status !== 'debt') continue;
    const owed = roundMoney(Math.abs(health.currentBalance));
    const donor = findBestDonor(health.accountName, owed);
    if (!donor) continue;

    const prefill: TransferPrefill = {
      fromAccount: donor.accountName,
      toAccount: health.accountName,
      amount: donor.transferAmount,
      description: `Credit card payment: ${donor.accountName} → ${health.accountName}`,
    };
    health.transferPrefill = prefill;
    totalSuggestedMoves += prefill.amount;

    recommendations.push({
      id: `credit-paydown-${normalizeAccountKey(health.accountName)}`,
      severity: 'action',
      categoryLabel: 'Debt Reduction',
      title: `Pay down ${health.accountName} using excess cash in ${donor.accountName}`,
      summary: `${donor.accountName} has excess cash above its buffer that can reduce your ${health.accountName} balance without hurting operating liquidity.`,
      formulaDetail: `Balance owed (${owed.toFixed(2)}) · Available excess in ${
        donor.accountName
      } → Recommended payment ${donor.transferAmount.toFixed(2)}`,
      impactAmount: donor.transferAmount,
      transferPrefill: prefill,
    });
  }

  // Rule 3: Idle Cash Sweep to Savings / Investment
  for (const health of accountHealth) {
    if (health.status !== 'excess') continue;
    const sweepAmount = roundMoney(health.excessOrShortfall);
    if (sweepAmount < 50) continue;

    if (primarySavings) {
      const prefill: TransferPrefill = {
        fromAccount: health.accountName,
        toAccount: primarySavings.account.name,
        amount: sweepAmount,
        description: `Idle cash sweep: ${health.accountName} → ${primarySavings.account.name}`,
      };
      health.transferPrefill = prefill;
      totalSuggestedMoves += sweepAmount;

      recommendations.push({
        id: `sweep-${normalizeAccountKey(health.accountName)}`,
        severity: 'opportunity',
        categoryLabel: 'Idle Cash Sweep',
        title: `Sweep idle cash from ${health.accountName} to ${primarySavings.account.name}`,
        summary: `${health.accountName} currently holds more than ${rules.checkingBufferMonths} months of its average spending. Moving the surplus keeps daily spending disciplined and grows your reserve.`,
        formulaDetail: `Live balance (${health.currentBalance.toFixed(
          2
        )}) − Target buffer (${health.requiredBuffer.toFixed(
          2
        )}) = ${sweepAmount.toFixed(2)} idle surplus`,
        impactAmount: sweepAmount,
        transferPrefill: prefill,
      });
    } else {
      recommendations.push({
        id: `sweep-no-savings-${normalizeAccountKey(health.accountName)}`,
        severity: 'opportunity',
        categoryLabel: 'Idle Cash Sweep',
        title: `Create a Savings account to sweep surplus from ${health.accountName}`,
        summary: `${health.accountName} holds excess cash above its ${rules.checkingBufferMonths}× spending buffer, but no Savings or Reserve bank account is configured yet.`,
        formulaDetail: `Live balance (${health.currentBalance.toFixed(
          2
        )}) − Target buffer (${health.requiredBuffer.toFixed(
          2
        )}) = ${sweepAmount.toFixed(2)} surplus`,
        impactAmount: sweepAmount,
        actionNavigateTo: 'accounts',
        actionNavigateLabel: 'Add Savings Account',
      });
    }
  }

  // Rule 4: Emergency Runway Assessment
  if (runwayMonths !== null && runwayMonths < rules.runwayTargetMonths) {
    const targetReserveTotal = roundMoney(avgMonthlyBurn * rules.runwayTargetMonths);
    const runwayGap = roundMoney(Math.max(targetReserveTotal - totalLiquidBalance, 0));
    const monthsToGoal =
      avgMonthlyNet > 0 ? Math.ceil(runwayGap / avgMonthlyNet) : null;

    recommendations.push({
      id: 'runway-gap',
      severity: runwayMonths < 2 ? 'action' : 'watch',
      categoryLabel: 'Emergency Runway',
      title: `Build ${rules.runwayTargetMonths}-month emergency runway (${runwayMonths.toFixed(
        1
      )} mo covered)`,
      summary: monthsToGoal
        ? `At your current net surplus pace, you are about ${monthsToGoal} ${
            monthsToGoal === 1 ? 'month' : 'months'
          } away from covering ${rules.runwayTargetMonths} months of expenses.`
        : `Your current combined bank balances cover ${runwayMonths.toFixed(
            1
          )} months of average spending. Increase monthly net surplus to build toward ${
            rules.runwayTargetMonths
          } months.`,
      formulaDetail: `Liquid balances (${totalLiquidBalance.toFixed(
        2
      )}) ÷ Avg burn (${avgMonthlyBurn.toFixed(2)}/mo) = ${runwayMonths.toFixed(
        1
      )} mo · Gap: ${runwayGap.toFixed(2)}`,
      impactAmount: runwayGap,
    });
  }

  // Rule 5: Savings Rate Target Gap
  if (totalRevenue > 0 && actualSavingsRate < rules.targetSavingsRate) {
    const requiredMonthlyNet = (rules.targetSavingsRate / 100) * avgMonthlyRevenue;
    const monthlyGap = roundMoney(Math.max(requiredMonthlyNet - avgMonthlyNet, 0));

    recommendations.push({
      id: 'savings-rate-gap',
      severity: actualSavingsRate < 0 ? 'action' : 'watch',
      categoryLabel: 'Savings Pace',
      title: `Savings rate (${actualSavingsRate.toFixed(1)}%) trails your ${
        rules.targetSavingsRate
      }% target`,
      summary: `Trim monthly expenses or grow monthly revenue by this amount to hit your ${rules.targetSavingsRate}% savings goal.`,
      formulaDetail: `Target net (${rules.targetSavingsRate}% × ${avgMonthlyRevenue.toFixed(
        2
      )} = ${requiredMonthlyNet.toFixed(2)}/mo) − Actual net (${avgMonthlyNet.toFixed(
        2
      )}/mo) = ${monthlyGap.toFixed(2)}/mo gap`,
      impactAmount: monthlyGap,
    });
  }

  // Rule 6: Transfer Fee Drag & Fragmentation Audit
  if (totalBankFees > 0 || (monthlyTransferFrequency >= 6 && transferCount >= 6)) {
    recommendations.push({
      id: 'transfer-friction',
      severity: 'watch',
      categoryLabel: 'Transfer Friction',
      title:
        totalBankFees > 0
          ? 'Consolidate interbank transfers to reduce bank fees'
          : 'High interbank transfer frequency detected',
      summary:
        totalBankFees > 0
          ? `You have logged ${transferCount} interbank transfers and paid bank/transfer fees. Batching moves into 1–2 scheduled sweeps per month lowers fee drag.`
          : `You average ${monthlyTransferFrequency.toFixed(
              1
            )} interbank transfers per month. Batching smaller moves into weekly or payday sweeps simplifies cash tracking.`,
      formulaDetail: `${transferCount} transfers across ${activeMonthsCount} mo (${monthlyTransferFrequency.toFixed(
        1
      )}/mo) · Avg transfer ${avgTransferSize.toFixed(2)} · Fees ${totalBankFees.toFixed(
        2
      )}`,
      impactAmount: totalBankFees > 0 ? totalBankFees : undefined,
      actionNavigateTo: 'transactions',
      actionNavigateLabel: 'Inspect Transfers',
    });
  }

  // Rule 7: Spending Spike Detection (Latest Month vs. Prior Months Average by Category)
  const categorySpikes: CategorySpikeItem[] = [];
  if (monthlyMetrics.length >= 2) {
    const latestMonth = monthlyMetrics[monthlyMetrics.length - 1];
    const priorMonthKeys = new Set(
      monthlyMetrics.slice(0, -1).map((m) => m.monthKey)
    );
    const priorCount = Math.max(priorMonthKeys.size, 1);

    const latestByCat = new Map<string, number>();
    const priorByCat = new Map<string, number>();

    for (const tx of allTransactions) {
      if (tx.type !== 'expense') continue;
      const mKey = tx.date.slice(0, 7);
      if (mKey === latestMonth.monthKey) {
        latestByCat.set(tx.category, (latestByCat.get(tx.category) ?? 0) + tx.amount);
      } else if (priorMonthKeys.has(mKey)) {
        priorByCat.set(tx.category, (priorByCat.get(tx.category) ?? 0) + tx.amount);
      }
    }

    for (const [category, latestAmount] of latestByCat.entries()) {
      const priorTotal = priorByCat.get(category) ?? 0;
      const priorAvg = priorTotal / priorCount;
      if (priorAvg < 20) continue;
      const dollarIncrease = latestAmount - priorAvg;
      const pctIncrease = (dollarIncrease / priorAvg) * 100;
      if (pctIncrease >= 25 && dollarIncrease >= 25) {
        categorySpikes.push({
          category,
          latestMonthLabel: latestMonth.label,
          latestAmount: roundMoney(latestAmount),
          priorAverage: roundMoney(priorAvg),
          percentIncrease: roundMoney(pctIncrease),
          dollarIncrease: roundMoney(dollarIncrease),
        });
      }
    }

    categorySpikes.sort((a, b) => b.dollarIncrease - a.dollarIncrease);
  }

  // If everything is healthy and there are no alerts/opportunities yet, add a clear affirmative status
  if (recommendations.length === 0 && allTransactions.length > 0) {
    recommendations.push({
      id: 'all-healthy',
      severity: 'healthy',
      categoryLabel: 'Cash Allocation Healthy',
      title: 'All bank buffers, runway, and savings targets are on track',
      summary:
        'Your checking accounts sit comfortably within their target buffers, your emergency runway meets your goal, and your savings rate is on pace.',
      formulaDetail: `Runway ${
        runwayMonths !== null ? `${runwayMonths.toFixed(1)} mo` : 'N/A'
      } ≥ ${rules.runwayTargetMonths} mo · Savings rate ${actualSavingsRate.toFixed(
        1
      )}% ≥ ${rules.targetSavingsRate}%`,
    });
  }

  // Sort recommendations: action -> opportunity -> watch -> healthy
  const severityRank: Record<RecommendationSeverity, number> = {
    action: 0,
    opportunity: 1,
    watch: 2,
    healthy: 3,
  };
  recommendations.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return {
    totalLiquidBalance,
    totalCreditDebt,
    avgMonthlyBurn: roundMoney(avgMonthlyBurn),
    avgMonthlyRevenue: roundMoney(avgMonthlyRevenue),
    avgMonthlyNet: roundMoney(avgMonthlyNet),
    runwayMonths,
    actualSavingsRate: roundMoney(actualSavingsRate),
    totalSuggestedMoves: roundMoney(totalSuggestedMoves),
    totalBankFees,
    transferCount,
    avgTransferSize: roundMoney(avgTransferSize),
    monthlyTransferFrequency: roundMoney(monthlyTransferFrequency),
    activeMonthsCount,
    recommendations,
    accountHealth,
    categorySpikes: categorySpikes.slice(0, 5),
    primarySavingsAccount: primarySavings?.account.name ?? null,
    primaryCheckingAccount: primaryChecking?.account.name ?? null,
  };
}

export function computeNextDepositSplit(
  depositAmount: number,
  report: CashAdvisorReport,
  rules: AdvisorRules
): DepositSplitLine[] {
  if (depositAmount <= 0 || report.accountHealth.length === 0) return [];

  let remaining = roundMoney(depositAmount);
  const lines: DepositSplitLine[] = [];

  // Step 1: Allocate Target Savings Rate % to Savings/Reserve first (Pay Yourself First)
  if (report.primarySavingsAccount) {
    const savingsShare = roundMoney(
      Math.min(remaining, (depositAmount * rules.targetSavingsRate) / 100)
    );
    if (savingsShare > 0) {
      remaining = roundMoney(remaining - savingsShare);
      lines.push({
        accountName: report.primarySavingsAccount,
        role: 'Savings Reserve',
        amount: savingsShare,
        sharePercent: roundMoney((savingsShare / depositAmount) * 100),
        rationale: `${rules.targetSavingsRate}% target savings allocation`,
      });
    }
  }

  // Step 2: Top up any low-buffer spending accounts
  const lowAccounts = report.accountHealth.filter((h) => h.status === 'low');
  for (const low of lowAccounts) {
    if (remaining <= 0) break;
    const needed = roundMoney(
      low.currentBalance < 0
        ? Math.abs(low.currentBalance) + low.requiredBuffer
        : Math.abs(low.excessOrShortfall)
    );
    const alloc = roundMoney(Math.min(remaining, needed));
    if (alloc > 0) {
      remaining = roundMoney(remaining - alloc);
      lines.push({
        accountName: low.accountName,
        role: 'Buffer Top-Up',
        amount: alloc,
        sharePercent: roundMoney((alloc / depositAmount) * 100),
        rationale: `Restores ${rules.checkingBufferMonths}× monthly expense cushion`,
      });
    }
  }

  // Step 3: Reduce any open credit card balance (up to 50% of remaining after savings & buffers)
  const debtAccounts = report.accountHealth.filter((h) => h.status === 'debt');
  for (const debt of debtAccounts) {
    if (remaining <= 0) break;
    const owed = Math.abs(debt.currentBalance);
    const alloc = roundMoney(Math.min(remaining * 0.5, owed));
    if (alloc >= 1) {
      remaining = roundMoney(remaining - alloc);
      lines.push({
        accountName: debt.accountName,
        role: 'Balance Paydown',
        amount: alloc,
        sharePercent: roundMoney((alloc / depositAmount) * 100),
        rationale: 'Applies surplus toward credit card balance',
      });
    }
  }

  // Step 4: Route remaining operating cash to Primary Checking (or split across spending accounts by expense weight)
  if (remaining > 0) {
    const targetOperating =
      report.primaryCheckingAccount ?? report.accountHealth[0].accountName;
    const existingLine = lines.find(
      (l) => normalizeAccountKey(l.accountName) === normalizeAccountKey(targetOperating)
    );

    if (existingLine) {
      existingLine.amount = roundMoney(existingLine.amount + remaining);
      existingLine.sharePercent = roundMoney(
        (existingLine.amount / depositAmount) * 100
      );
      existingLine.rationale = `${existingLine.rationale} + remaining operating cash`;
    } else {
      lines.push({
        accountName: targetOperating,
        role: 'Operating Cash',
        amount: remaining,
        sharePercent: roundMoney((remaining / depositAmount) * 100),
        rationale: 'Covers upcoming monthly bills & daily expenses',
      });
    }
  }

  return lines;
}
