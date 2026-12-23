(function (root) {
  'use strict';
  const DENOMINATOR = 10000;
  function markupBpsForMonths(months) {
    safeInt(months, 'months');
    if (months < 1) throw new RangeError('months must be at least 1');
    if (months === 10) return 4800;
    if (months === 11) return 5000;
    return months * 500;
  }
  const DEMO = Object.freeze({ minKop: 1000000, maxKop: 300000000, minMonths: 1, maxMonths: 12,
    markupBase: 'principal', depositBase: 'cost', minDepositBps: 0, maxDepositBps: 10000,
    terms: Object.freeze([3, 6, 9, 12].map(m => Object.freeze({ months: m, markupBps: markupBpsForMonths(m) }))) });
  function safeInt(x, name) {
    if (!Number.isSafeInteger(x)) throw new TypeError(name + ' must be a safe integer');
    return x;
  }
  // Integer half-up rounding, matching the calculator's kopiyka/basis-point arithmetic.
  function mulDivRound(value, numerator, denominator = DENOMINATOR) {
    safeInt(value, 'value'); safeInt(numerator, 'numerator'); safeInt(denominator, 'denominator');
    if (denominator <= 0) throw new RangeError('denominator must be positive');
    return Number((BigInt(value) * BigInt(numerator) + BigInt(denominator) / 2n) / BigInt(denominator));
  }
  function salePrice(costKop, markupBps) { return costKop + mulDivRound(costKop, markupBps); }
  function quote(costKop, months, markupBps = markupBpsForMonths(months), minDepositBps = 0, maxDepositBps = DENOMINATOR) {
    safeInt(costKop, 'costKop'); safeInt(months, 'months');
    if (costKop < 0 || months <= 0 || markupBps < 0 || markupBps > DENOMINATOR) throw new RangeError('invalid quote inputs');
    const sale = salePrice(costKop, markupBps);
    return { cost: costKop, months, markup: sale - costKop, sale,
      minDeposit: mulDivRound(costKop, minDepositBps), maxDeposit: mulDivRound(costKop, maxDepositBps) };
  }
  function calculate({ cost, months, deposit, markupBps = markupBpsForMonths(months), minDepositBps = 0, maxDepositBps = DENOMINATOR }) {
    safeInt(cost, 'cost'); safeInt(months, 'months'); safeInt(deposit, 'deposit'); safeInt(markupBps, 'markupBps');
    if (cost < 0 || months <= 0 || markupBps < 0 || markupBps > DENOMINATOR) throw new RangeError('invalid calculate inputs');
    const minDeposit = mulDivRound(cost, minDepositBps), maxDeposit = mulDivRound(cost, maxDepositBps);
    if (deposit < minDeposit || deposit > maxDeposit) throw new RangeError('deposit outside allowed range');
    const principal = cost - deposit;
    const markup = mulDivRound(principal, markupBps);
    const remaining = principal + markup;
    const sale = cost + markup;
    const count = remaining === 0 ? 0 : months;
    const regular = count ? Math.floor(remaining / count) : 0;
    if (count && regular === 0) throw new RangeError('remaining amount below one kopeck per month');
    const last = count ? remaining - regular * (count - 1) : 0;
    return { cost, months, deposit, principal, markup, markupBps, sale, minDeposit, maxDeposit, remaining, count, regular, last,
      schedule: Array.from({ length: count }, (_, i) => ({ number: i + 1, amount: i + 1 === count ? last : regular, balance: i + 1 === count ? 0 : remaining - regular * (i + 1) })) };
  }
  function parseMoney(text, decimals = 2) {
    if (typeof text !== 'string') return NaN;
    const s = text.replace(/[ \u00a0\u202f]/g, '').replace(',', '.');
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return NaN;
    const [whole, fraction = ''] = s.split('.');
    if (fraction.length > decimals) return NaN;
    const result = Number((whole || '0') + fraction.padEnd(decimals, '0'));
    return Number.isSafeInteger(result) ? result : NaN;
  }
  function defaults() {
    const cost = Math.min(DEMO.maxKop, Math.max(DEMO.minKop, 10000000));
    const months = 12;
    const minDeposit = mulDivRound(cost, DEMO.minDepositBps), maxDeposit = mulDivRound(cost, DEMO.maxDepositBps);
    return { product: '', cost, months, deposit: Math.min(maxDeposit, Math.max(minDeposit, mulDivRound(cost, 2500))), unit: 'rub' };
  }
  root.FinMath = Object.freeze({ DENOMINATOR, DEMO, markupBpsForMonths, mulDivRound, salePrice, quote, calculate, parseMoney, defaults });
})(globalThis);
