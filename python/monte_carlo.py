# %% [markdown]
# # Risk-neutral Monte Carlo
#
# Simulate geometric Brownian motion using NumPy. The stock pays a continuous dividend yield. Price European vanilla, arithmetic Asian, fixed-strike lookback and zero-rebate barrier contracts on discrete observation dates.

# %%
import numpy as np


def path_payoff(stock, strike, kind, product, barrier=None, knock="up-out"):
    """Each row includes spot in column zero, then observations through expiry."""
    sign = {"call": 1, "put": -1}[kind]
    if product == "asian":
        underlying = stock[:, 1:].mean(axis=1)
    elif product == "lookback":
        underlying = stock.max(axis=1) if sign == 1 else stock.min(axis=1)
    elif product in ("vanilla", "barrier"):
        underlying = stock[:, -1]
    else:
        raise ValueError("Unknown contract.")
    payoff = np.maximum(sign * (underlying - strike), 0.0)
    if product == "barrier":
        if barrier is None or barrier <= 0 or knock not in ("up-out", "down-out", "up-in", "down-in"):
            raise ValueError("Supply a positive barrier and a valid knock type.")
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
    if min(spot, strike, time, vol, dates) <= 0 or paths < 4 or kind not in ("call", "put"):
        raise ValueError("Invalid input. Use at least four paths and one observation.")
    if antithetic and paths % 2:
        raise ValueError("Antithetic simulation requires an even path count.")
    rng = np.random.default_rng(seed)
    dt = time / dates
    drift = (rate - dividend - 0.5 * vol**2) * dt
    diffusion = vol * np.sqrt(dt)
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
            levels[:, 1:] = spot * np.exp(np.cumsum(drift + sign * diffusion * shocks, axis=1))
            values = path_payoff(levels, strike, kind, product, barrier, knock)
            if offset == 0:
                sample.append(levels[:12].copy())
            terminals.append(levels[:, -1].copy())
            payments.append(values)
            results.append(values)
        observations.append(np.mean(results, axis=0))
    discounted = np.concatenate(observations) * np.exp(-rate * time)
    estimate = discounted.mean()
    se = discounted.std(ddof=1) / np.sqrt(independent)
    interval = (estimate - 1.96 * se, estimate + 1.96 * se) if se > 0 else None
    return dict(price=estimate, se=se, interval=interval,
                terminal=np.concatenate(terminals), payoff=np.concatenate(payments),
                paths=np.vstack(sample), running_mean=discounted.cumsum() / np.arange(1, independent + 1))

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
