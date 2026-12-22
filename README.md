# FuturesFolio — personal futures trading journal

An independent, browser-only futures version of SwingFolio with the same midnight-violet dashboard, local storage, review workflow, playbook and journal. No third-party libraries, analytics, network calls, user accounts or backend are required. Source files contain no personal trade data.

## Quick start

- Open `FuturesFolio.html` in your browser for a self-contained journal. The single HTML file includes all CSS and JavaScript.
- For a permanent URL, create a **separate** GitHub repository named `futuresfolio`, upload the extracted source files to its root, and enable GitHub Pages from the main branch/root. Open the resulting Pages URL. Do not overwrite SwingFolio.
- Data is stored under `futuresfolio-v1` in browser local storage. It is separate from SwingFolio even at the same origin. Browser storage is origin/device-specific; data entered in the local file will not automatically move to a published URL. Use Settings → Export JSON backup and Restore backup to transfer it. Keep periodic backups, particularly if using screenshots.

## NinjaTrader Performance CSV (tested against actual export)

1. Export your Performance CSV. It should include symbol, quantity, buy/sell fill IDs, buy/sell prices, P&L, bought and sold timestamps. No need to edit the CSV.
2. Click Import NinjaTrader, choose a consistent account label, and select the original CSV. If an account is included in the file, that account takes precedence.
3. Leave P&L basis on auto-detect unless you know your export is gross or net. If fees are not supplied, set total round-turn cost per contract (including any costs you want included) in Settings. A blank rate means unknown.
4. Reconcile imported totals with your broker statement; no real trade records are embedded in this app.

Also supports NinjaTrader Desktop Trade Performance → Trades → Currency CSV with Instrument, Account, Market pos., Qty, Entry price, Exit price, Entry time, Exit time, Profit and Commission. This secondary format was tested with synthetic rows, not the user's live desktop export. Orders/Executions and summary reports are not supported.

## Performance semantics

- A trade is one matched buy/sell row from the export, including individual scaled-out matches. It is not an automatically reconstructed flat-to-flat position; trade win rate can therefore differ from an episode-level journal.
- Long/short direction for matched buy/sell reports comes from chronological timestamps. Equal timestamps are skipped and explicitly reported because direction cannot be inferred reliably. Desktop Trades uses the reported side.
- Buy/sell fill-pair IDs, account, instrument and quantity identify matched rows. Reimporting overlapping history in the same format and same account deduplicates while retaining review IDs. Distinct duplicate-looking rows within one export preserve multiplicity. Different export formats for the same trades can double count.
- P&L is imported in dollars, not points. Auto-detection compares reported P&L with known contract point values when possible to distinguish gross from net. A gross row's exported commission (if provided) or configured per-contract round-turn rate is deducted once. Uncertain basis and missing costs are flagged. Commissions might not include exchange, routing or other fees; broker statements are authoritative. Rates are applied retroactively to gross imports missing exported commission and are global by contract root.
- Point and tick movements are per contract, signed in trade direction; P&L is total dollars. Initial R uses price stop × point value × quantity, or a user-entered initial dollar-risk override. It excludes slippage and actual fee changes unless included in the override; R is unavailable without recorded initial risk.
- Calendar and daily aggregation use the exit date and timestamp exactly as represented in the export. They do not automatically shift to an exchange trade date or translate time zones. Session tags are manually assigned. Max closed drawdown is calculated using ordered matched-trade P&L, not live equity or intratrade risk.
- Edge score is the original SwingFolio diagnostic: equal-weight average of available win%, day win%, discipline, payoff, profit factor and daily recovery factors. Missing factors are excluded; it is not predictive.
- Contract specifications for common futures are included for point/stop risk calculations; unknown symbols can use a manually entered point value in review or sizing. Always verify specs and actual commission with the broker. Sizing is a stop-based estimate, not a margin or buying-power calculation.
- No live position tracking: Performance CSV represents completed matched trades. No order placement or broker connection.

## Tests

`node test.js` verifies parsing of synthetic NinjaTrader Performance and desktop Trades files, gross/net treatment, commission configuration, duplicate handling, R, review, report, dashboard and settings rendering in a minimal browser-like runtime. `node test.js /path/to/export.csv` adds validation of your own file without storing or distributing it. The supplied actual Performance CSV successfully parsed all rows and deduplicated a second import. A full visual browser test was unavailable in the build environment.

Documentation: [NinjaTrader Trade Performance](https://static.ninjatrader.com/support/helpGuides/nt8/using_trade_performance.htm), [CME MNQ contract specs](https://www.cmegroup.com/markets/equities/nasdaq/micro-e-mini-nasdaq-100/specs).
