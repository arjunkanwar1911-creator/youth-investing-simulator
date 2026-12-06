// Myth or fact? The statements for the Sunday daily challenge.
//
// Pretend money only. Educational, not financial advice.
//
// Each one: text (what the learner reads), isFact (true = fact, false = myth), why (shown after).
// Arjun decides each one.

export const MYTHS = [
  { id: 'start-small', text: 'You need a lot of money to start investing.', isFact: false,
    why: 'You can start with a small amount. Many funds let you begin with a few hundred rupees a month.' },
  { id: 'start-early', text: 'Starting early can beat investing more money later.', isFact: true,
    why: 'Money that has more years to grow earns growth on its growth. Time is the secret ingredient.' },
  { id: 'index-many', text: 'An index fund holds many companies in a single purchase.', isFact: true,
    why: 'One index fund share is a tiny slice of lots of companies, so one bad company hurts much less.' },
  { id: 'fall-bargain', text: 'If a share price has fallen, it is always a bargain.', isFact: false,
    why: 'A price can fall because the company is in real trouble. Cheaper is not the same as good value.' },
  { id: 'winner-again', text: 'A stock that rose a lot last year will rise again this year.', isFact: false,
    why: 'Last year\'s winners often cool off. Past results do not promise the future.' },
  { id: 'same-as-gambling', text: 'Investing and gambling are exactly the same thing.', isFact: false,
    why: 'Investing means owning a piece of real businesses over years. Guessing short-term moves is closer to gambling.' },
  { id: 'love-one', text: 'Putting all your money in one company you love is the safest plan.', isFact: false,
    why: 'Even loved companies can fall. Spreading your money out protects you when one of them has a bad time.' },
  { id: 'sectors-help', text: 'Spreading money across different sectors can lower your risk.', isFact: true,
    why: 'Different sectors do well at different times, so they smooth each other out.' },
  { id: 'risk-reward', text: 'Chances of higher returns usually come with bigger ups and downs.', isFact: true,
    why: 'Risk and reward travel together. Nobody can offer high returns with no bumps.' },
  { id: 'news-predict', text: 'You can predict next month\'s market by watching the news.', isFact: false,
    why: 'By the time news reaches you, prices have usually already moved. Even experts cannot predict it.' },
  { id: 'small-fees', text: 'A fee of 2% a year is too small to matter.', isFact: false,
    why: 'Fees are taken every year, so over 20 years they can eat a huge slice of your growth.' },
  { id: 'crashes-recover', text: 'After past big crashes, the S&P 500 has eventually recovered, though it sometimes took years.', isFact: true,
    why: 'It has bounced back every time so far. That is why staying calm and patient helps, but it is not a promise.' },
  { id: 'influencer-safe', text: 'If a famous influencer recommends a stock, it is safe.', isFact: false,
    why: 'Being famous does not make a stock safe. Some people are paid to promote things.' },
  { id: 'inflation', text: 'Cash kept under the mattress buys less and less when prices rise.', isFact: true,
    why: 'Prices go up over time (inflation), so the same note buys less each year.' },
  { id: 'trade-daily', text: 'You are only a real investor if you trade every day.', isFact: false,
    why: 'Most good investors buy and hold. Trading all the time usually costs more and does not help.' },
];
