# %% [markdown]
# # Black–Scholes with continuous dividend yield
#
# This European example prices one unit. Set rate, yield and volatility in annual decimal units and expiry in years. Vega and rho use one percentage point. Theta uses one calendar day. The standard library is sufficient.

# %%
from math import erfc, exp, log, pi, sqrt


def cdf(x):
    return erfc(-x / sqrt(2)) / 2


def price(spot=100, strike=105, time=0.25, rate=0.01, vol=0.2,
          dividend=0.0, kind="call"):
    """European price, ITM probability under Q, and sensitivities."""
    if min(spot, strike, time, vol) <= 0 or kind not in ("call", "put"):
        raise ValueError("Use positive spot, strike, time and volatility, and call or put.")
    sign = 1 if kind == "call" else -1
    z = vol * sqrt(time)
    d1 = (log(spot / strike) + (rate - dividend + vol**2 / 2) * time) / z
    d2 = d1 - z
    discount = exp(-rate * time)
    carry = exp(-dividend * time)
    density = exp(-d1**2 / 2) / sqrt(2 * pi)
    itm = cdf(sign * d2)
    delta = sign * carry * cdf(sign * d1)
    strike_pv = strike * discount
    value = spot * delta - sign * strike_pv * itm
    intrinsic = max(0.0, sign * (spot - strike))
    return dict(
        price=value, intrinsic=intrinsic, time_value=value - intrinsic,
        d1=d1, d2=d2, N1=cdf(d1), N2=cdf(d2), itm=itm, delta=delta,
        gamma=carry * density / (spot * z),
        vega=spot * carry * density * sqrt(time) / 100,
        theta=(-spot * carry * density * vol / (2 * sqrt(time))
               + dividend * spot * delta - sign * rate * strike_pv * itm) / 365,
        rho=sign * strike_pv * time * itm / 100,
    )

# %% [markdown]
# ## Invert an observed premium
#
# Premium increases with volatility for a single European vanilla option. Bisect the interval until the repriced premium matches the observation. Reject prices outside the search range.

# %%
def implied_volatility(premium, **contract):
    contract = dict(contract)
    contract.pop("vol", None)
    low, high = 1e-8, 10.0

    def model(sigma):
        return price(vol=sigma, **contract)["price"]

    if not model(low) < premium < model(high):
        raise ValueError("Premium outside the positive IV search range.")
    for _ in range(75):
        mid = (low + high) / 2
        if model(mid) < premium:
            low = mid
        else:
            high = mid
    return (low + high) / 2

# %% [markdown]
# ## Aggregate legs and hedge the position
#
# A strategy is a sequence of (signed quantity, option type, strike). Use the same expiry for every leg. Supply signed underlying units, including the position multiplier, when computing a hedge. Fractional hedge sizes are idealized.

# %%
def strategy(legs, **market):
    total = dict.fromkeys(("price", "delta", "gamma", "theta", "vega", "rho"), 0.0)
    for quantity, kind, strike in legs:
        leg = price(kind=kind, strike=strike, **market)
        for key in total:
            total[key] += quantity * leg[key]
    return total


def hedge(book, units, hedge_option, multiplier=100):
    gamma = hedge_option["gamma"] * multiplier
    if abs(gamma) < 1e-10:
        raise ValueError("Hedge contract gamma is too close to zero.")
    contracts = -book["gamma"] * units / gamma
    stock = -book["delta"] * units
    return dict(delta_only_shares=stock, hedge_contracts=contracts,
                remaining_shares=stock - contracts * multiplier * hedge_option["delta"])

# %% [markdown]
# ## Worked example
#
# Check put–call parity, recover 20% volatility, then hedge a call butterfly with another maturity.

# %%
if __name__ == "__main__":
    call, put = price(), price(kind="put")
    print("Call", round(call["price"], 6), "Put", round(put["price"], 6))
    print("Parity residual", call["price"] - put["price"] - 100 + 105 * exp(-0.01 * 0.25))
    print("Implied volatility", implied_volatility(call["price"]))
    butterfly = strategy([(1, "call", 95), (-2, "call", 105), (1, "call", 115)])
    print("Butterfly", butterfly)
    print("Hedge", hedge(butterfly, 100, price(strike=100, time=0.5)))
