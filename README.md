# Options Desk

**[Open the pricing dashboard](https://xixuanchen.github.io/derivatives-pricing/)** · [Binomial tree](https://xixuanchen.github.io/derivatives-pricing/#tree) · [Monte Carlo](https://xixuanchen.github.io/derivatives-pricing/#mc) · [Black–Scholes](https://xixuanchen.github.io/derivatives-pricing/#bs) · [Sensitivity](https://xixuanchen.github.io/derivatives-pricing/#risk) · [Hedging](https://xixuanchen.github.io/derivatives-pricing/#hedge)

Compare option values, explore how volatility and maturity affect a position, and trace a hedge back to its inputs. The dashboard runs in a browser and includes independent Python implementations for further analysis.

[![Options Desk showing three price estimates, a payoff profile, a convergence chart and the Greeks](assets/overview.png)](https://xixuanchen.github.io/derivatives-pricing/)

## Explore the dashboard guide

Select **?** in the upper right of any view. Each guide topic pairs a chart with a slider and a worked example. Try changing the barrier in **Monte Carlo** to $100. All six example paths start at $100, so every up-and-out contract knocks out immediately. In **Binomial tree**, move the starting spot to $95 and compare the early payoff with the value of waiting.

The examples have their own inputs. **Go to** opens the corresponding dashboard view with your settings intact. Expand **Inputs, strategies & assumptions** for the reference, or use **Assumptions & methods** at the bottom of the dashboard.

## Try the benchmark

Open **Overview**. The dashboard calculates the default example on first load. To return to it later, choose **Reset** and then **Recalculate** if inputs have changed. The default European call uses a $100 spot, $105 strike, 0.25 years, 20% annual volatility, a 1% continuously compounded risk-free rate and zero dividends. One long contract represents 100 units.

| Model | Default estimate per unit | What to inspect |
| --- | ---: | --- |
| Black–Scholes | $2.142580 | Change the call to a put to get $6.880408. Enter a market premium to solve for implied volatility. |
| Binomial tree | $2.150603 | Vary the 100 steps. Odd and even trees can approach the benchmark from different sides. |
| Monte Carlo | $2.133669 | The browser uses 20,000 paths, 64 intervals, 10,000 independent antithetic pairs and seed 42. The estimated standard error is $0.028578. |

**Apply changes together.** Edit any number of pricing or hedge inputs, then select **Recalculate** once. Changed inputs have a gold outline. Until you apply them, the results show the previous calculation, even when you switch tabs. **Discard changes** restores those inputs. **Export CSV** is available once the inputs and results agree. View controls such as chart selectors and tree navigation still respond immediately.

**Replay a simulation.** In **Monte Carlo**, select **Replay** to watch the same 36 sample paths unfold together. The step counter and vertical line track time. Select **Replay** again to restart. Playback uses the displayed results without running a new simulation or applying pending changes. To draw a new sample, change **Seed** and select **Recalculate**. With reduced motion enabled, playback starts only when requested.

## Choose a method

| Contract | Black–Scholes | Binomial tree | Monte Carlo |
| --- | :---: | :---: | :---: |
| European call or put | ✓ | ✓ | ✓ |
| American call or put | — | ✓ | — |
| European vertical, straddle, strangle or butterfly | ✓ | ✓ | ✓ |
| Arithmetic Asian, fixed-strike lookback or barrier | — | — | ✓ |

**Inspect early exercise.** Choose an American put, lower spot to $90 and increase the rate to 10%. Compare the American and European values on the same tree. In **Binomial tree**, click a node to see its immediate payoff, continuation value, replicating shares and bond position. Green nodes indicate that early exercise is strictly better. The view shows up to five transitions at once. Use the starting step and down-move fields to inspect any branch. CSV includes every node through 150 steps, then the root and displayed levels for larger trees.

**Compare path-dependent payoffs.** Keep the same seed and observation count when comparing knock-in and knock-out options. The two payoffs sum to the vanilla payoff if all other contract terms match. The Asian average excludes today and includes maturity. Barrier and lookback monitoring includes today and all observation dates. Barrier touches count, rebates are zero, and events between observations are unobserved. Lookback calls use the maximum and puts the minimum.

**Explore strategies.** The long straddle buys a put and a call at the center strike. A strangle moves them out by one spacing on each side. The vertical buys at the input strike and sells a higher call or lower put. A butterfly buys both wings and sells two center options. Selecting Short reverses the package. P&L uses the supplied entry premium, or the selected model price if blank. It excludes financing, fees and any prior exercise.

**Check the strategy total.** Overview values the legs with Black–Scholes. The Binomial tree tab uses the same step count and factors for each leg and the package. Add the signed net values to check the package price, allowing for display rounding. The tree CSV labels both sets of prices.

**Stress the position.** The heatmap and draggable surface vary spot and volatility. The outlined cell uses the exact input spot and volatility. American grids start with the smaller of the selected step count and 120. The grid can increase this count to 1,500 to keep risk-neutral probabilities valid across the volatility range. Unavailable cells appear as dashes, gaps in the surface and blank prices in CSV. Path-dependent grids share random draws and use up to 3,000 paths per cell. Differences in steps or sample size can move the center price away from the main estimate. The grid and CSV report the settings used. Cells show per-unit values for the long contract.

**Size a hedge.** The hedging tab offsets position delta with shares, then uses a second European option on the same asset to offset gamma. It shows both fractional and rounded contract quantities. The local P&L chart keeps time and volatility fixed. For an American option, delta and gamma come from early tree levels. Gamma requires at least two steps. The dashboard omits path-dependent hedge ratios.

## Inputs and calculation conventions

- Enter percentages such as `20` for 20% volatility in the browser. Python accepts decimals such as `0.20`. Rates and continuous dividend yield are annualized. Time is in years.
- The Black–Scholes view shows the substituted formula, risk-neutral probability of finishing in the money, parity residual and Greeks. Vega and rho are per percentage point. Theta is per calendar day. The implied-volatility solver accepts a single European option with a premium inside the positive volatility search range, up to 1,000%.
- CRR uses `u = exp(σ√Δt)`, `d = 1/u` and `p = (exp((r − q)Δt) − d)/(u − d)`. Here `q` is the dividend yield. The manual setting takes gross per-step multipliers such as 1.1 and 0.9. It fixes a different model, so the CRR convergence graph is disabled.
- Monte Carlo simulates exact risk-neutral geometric Brownian motion at the observation dates. The normal interval uses ±1.96 standard errors from independent paths or pair means. It quantifies sampling error only. Rare events can produce zero sampled variance. The browser limits one run to 24 million path steps.
- Interpret outputs as educational estimates under constant inputs. Risk-neutral paths do not forecast actual prices. Real trading involves liquidity, transaction costs, model risk and discrete rebalancing.

## Optional market data

Type **AAPL** and press Enter to request the latest available daily price and estimated 30-session historical volatility from [Twelve Data](https://twelvedata.com/docs). For other US tickers, use **Add API key** with your own provider key. Availability, delays and usage limits depend on the provider. All pricing features work with manual inputs.

The browser reads 31 daily closing values, computes the sample standard deviation of 30 daily log returns and multiplies by √252. Check the displayed date and corporate actions. This is a historical volatility estimate. The market premium field drives the separate implied-volatility calculation. Lookup fills spot and volatility while preserving the strike, rates and maturity. Optionally choose **Set strike to spot**, then select **Recalculate** to apply the new values.

Only an explicit lookup contacts the data provider. The token goes directly to Twelve Data and is kept in tab memory. The app does not save it in the repository, persistent browser storage or CSV files.

## Reuse the models

| Topic | Python script | Notebook |
| --- | --- | --- |
| Pricing, Greeks, implied volatility, strategies and hedges | [black_scholes.py](python/black_scholes.py) | [black_scholes.ipynb](python/black_scholes.ipynb) |
| Replication, backward induction and American exercise | [binomial_tree.py](python/binomial_tree.py) | [binomial_tree.ipynb](python/binomial_tree.ipynb) |
| Simulation, antithetic sampling and exotic payoffs | [monte_carlo.py](python/monte_carlo.py) | [monte_carlo.ipynb](python/monte_carlo.ipynb) |

The Python scripts run independently. Only the simulation needs NumPy. Python uses NumPy's default generator, while the browser uses Mulberry32 and Box–Muller. Each environment reproduces its own draw sequence. Compare estimates using sampling errors.

```bash
python -m pip install -r requirements.txt
python python/black_scholes.py
python python/binomial_tree.py
python python/monte_carlo.py
```

To serve the dashboard locally from the repository root, run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000). The static site needs no JavaScript packages or build step. GitHub Pages serves the root of `main`.

### Verify calculations

```bash
node --test
python -m unittest discover -s tests
```

The tests cover price benchmarks, finite-difference Greeks, implied volatility, parity, node replication, exercise, simulated uncertainty, exotic payoffs and hedge residuals. Regression cases include exact barrier touches, tree leg totals, adaptive American grids, non-finite inputs and overflow.

Dashboard tests cover pending edits, validation, simulation reuse, late results and replay timing.

## Further reading

- [Columbia University · The Black–Scholes Model](https://www.columbia.edu/~mh2078/FoundationsFE/BlackScholes.pdf)
- [University of California, Santa Barbara · Financial economics and binomial pricing](https://www.pstat.ucsb.edu/sites/secure.lsit.ucsb.edu.stat.d7/files/sitefiles/Resources/Actuary/DFEM.pdf)
- [Columbia Business School · Monte Carlo methods](https://business.columbia.edu/sites/default/files-efs/pubfiles/1843/monte%20carlo.pdf)
