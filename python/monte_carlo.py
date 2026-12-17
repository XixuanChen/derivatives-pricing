# %% [markdown]
# # Risk-neutral Monte Carlo
#
# Simulate geometric Brownian motion using NumPy. The stock pays a continuous dividend yield. Price European vanilla, arithmetic Asian, fixed-strike lookback and zero-rebate barrier contracts on discrete observation dates.

# %%
from math import isfinite
from numbers import Integral

import numpy as np


def _check_contract(strike, kind, product, barrier, knock):
    if not isfinite(strike) or strike <= 0 or kind not in ("call", "put"):
        raise ValueError("Use a finite positive strike and call or put.")
    if product not in ("asian", "lookback", "vanilla", "barrier"):
        raise ValueError("Unknown contract.")
    if product == "barrier":
        if barrier is None or not isfinite(barrier) or barrier <= 0:
            raise ValueError("Supply a finite positive barrier.")
        if knock not in ("up-out", "down-out", "up-in", "down-in"):
            raise ValueError("Supply a valid knock type.")


def path_payoff(stock, strike, kind, product, barrier=None, knock="up-out"):
    """Each row includes spot in column zero, then observations through expiry."""
    _check_contract(strike, kind, product, barrier, knock)
    stock = np.asarray(stock, dtype=float)
    if stock.ndim != 2 or stock.shape[1] < 2 or not np.isfinite(stock).all():
        raise ValueError("Supply finite paths with spot and at least one observation.")
    sign = {"call": 1, "put": -1}[kind]
    if product == "asian":
        underlying = stock[:, 1:].mean(axis=1)
    elif product == "lookback":
        underlying = stock.max(axis=1) if sign == 1 else stock.min(axis=1)
    else:
        underlying = stock[:, -1]
    payoff = np.maximum(sign * (underlying - strike), 0.0)
    if not np.isfinite(payoff).all():
        raise ValueError("Non-finite payoff. Check the input range.")
    if product == "barrier":
        hit = (stock.max(axis=1) >= barrier if knock.startswith("up")
               else stock.min(axis=1) <= barrier)
        payoff *= hit if knock.endswith("in") else ~hit
    return payoff

# %% [markdown]
# ## Antithetic paths and uncertainty
#
# The two paths in a pair share opposite shocks. Compute the standard error across independent pair averages. The normal interval measures sampling uncertainty under the assumed dynamics. No observed variation can indicate an undersampled rare event.

# %%
def simulate(spot=100, strike=105, time=0.25, rate=0.01, vol=0.2, dividend=0.0,
             kind="call", product="vanilla", paths=20000, dates=64, seed=42,
             antithetic=True, barrier=None, knock="up-out"):
    _check_contract(strike, kind, product, barrier, knock)
    if not all(map(isfinite, (spot, time, rate, dividend, vol))) or min(spot, time, vol) <= 0:
        raise ValueError("Use finite market inputs and positive spot, time and volatility.")
    if (any(isinstance(n, bool) or not isinstance(n, Integral) for n in (paths, dates))
            or paths < 4 or dates < 1):
        raise ValueError("Use integer counts with at least four paths and one observation.")
    paths, dates = int(paths), int(dates)
    if antithetic and paths % 2:
        raise ValueError("Antithetic simulation requires an even path count.")
    rng = np.random.default_rng(seed)
    dt = time / dates
    drift = (rate - dividend - 0.5 * vol * vol) * dt
    diffusion = vol * np.sqrt(dt)
    if not (isfinite(drift) and isfinite(diffusion)):
        raise ValueError("Simulation inputs exceed the numeric range.")
    independent = paths // 2 if antithetic else paths
    observations, terminals, payments, sample = [], [], [], []
    block = max(1, min(4096, 1000000 // dates))
    for offset in range(0, independent, block):
        size = min(block, independent - offset)
        shocks = rng.standard_normal((size, dates))
        results = []
        for sign in ((1, -1) if antithetic else (1,)):
            levels = np.empty((size, dates + 1))
            levels[:, 0] = spot
            with np.errstate(over="ignore", invalid="ignore"):
                levels[:, 1:] = spot * np.exp(np.cumsum(drift + sign * diffusion * shocks, axis=1))
            values = path_payoff(levels, strike, kind, product, barrier, knock)
            if offset == 0:
                sample.append(levels[:12].copy())
            terminals.append(levels[:, -1].copy())
            payments.append(values)
            results.append(values)
        observations.append(np.mean(results, axis=0))
    with np.errstate(over="ignore", invalid="ignore"):
        discounted = np.concatenate(observations) * np.exp(-rate * time)
        estimate = discounted.mean()
        se = discounted.std(ddof=1) / np.sqrt(independent)
        running_mean = discounted.cumsum() / np.arange(1, independent + 1)
    if not (isfinite(estimate) and isfinite(se) and np.isfinite(running_mean).all()):
        raise ValueError("Non-finite simulation result. Check the input range.")
    interval = (estimate - 1.96 * se, estimate + 1.96 * se) if se > 0 else None
    return dict(price=estimate, se=se, interval=interval,
                terminal=np.concatenate(terminals), payoff=np.concatenate(payments),
                paths=np.vstack(sample), running_mean=running_mean)

# %% [markdown]
# ## Compare payoffs with common random numbers
#
# Reusing the seed keeps the underlying paths identical for this comparison. Up-in and up-out payoffs sum to the corresponding vanilla payoff on each simulated path.

# %%
if __name__ == "__main__":
    for product in ("vanilla", "asian", "lookback", "barrier"):
        result = simulate(product=product, barrier=115)
        print(f"{product:10} price {result['price']:.5f}   SE {result['se']:.5f}")
    inside = simulate(product="barrier", barrier=115, knock="up-in")
    assert np.allclose(inside["payoff"] + result["payoff"], simulate()["payoff"])
    print("Terminal price percentiles", np.percentile(result["terminal"], [5, 50, 95]))
