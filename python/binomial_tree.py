# %% [markdown]
# # Binomial pricing and replication
#
# Use a Cox–Ross–Rubinstein tree or enter a pair of per-step multipliers. The input rates are continuously compounded in decimal units. Dividend yield is continuous. Rows enumerate nodes from the highest stock price to the lowest.

# %%
from math import exp, sqrt


def tree(spot=100, strike=105, time=0.25, rate=0.01, vol=0.2, dividend=0.0,
         kind="call", steps=100, american=False, factors=None, keep_tree=False):
    """Return root value and hedge, with optional node-level details."""
    if min(spot, strike, time) <= 0 or not isinstance(steps, int) or steps < 1:
        raise ValueError("Use positive prices, time and integer step count.")
    if kind not in ("call", "put"):
        raise ValueError("Use call or put.")
    dt = time / steps
    if factors is None:
        up = exp(vol * sqrt(dt))
        down = 1 / up
    else:
        up, down = factors
    growth = exp((rate - dividend) * dt)
    if not 0 < down < growth < up:
        raise ValueError("Require 0 < down < exp((rate - dividend) * dt) < up.")
    prob = (growth - down) / (up - down)
    discount = exp(-rate * dt)
    carry = exp(-dividend * dt)
    sign = 1 if kind == "call" else -1
    levels = {}
    values = []
    for i in range(steps, -1, -1):
        new_values = []
        nodes = []
        for j in range(i + 1):
            stock = spot * up**(i - j) * down**j
            immediate = max(sign * (stock - strike), 0.0)
            continuation = delta = bond = None
            exercise = False
            value = immediate
            if i < steps:
                high, low = values[j], values[j + 1]
                continuation = discount * (prob * high + (1 - prob) * low)
                value = max(immediate, continuation) if american else continuation
                exercise = american and immediate > continuation + 1e-11
                if keep_tree or i == 0:
                    delta = carry * (high - low) / (stock * (up - down))
                    bond = discount * (up * low - down * high) / (up - down)
            new_values.append(value)
            if keep_tree or i == 0:
                nodes.append(dict(stock=stock, value=value, intrinsic=immediate,
                                  hold=continuation, exercise=exercise,
                                  continuation_delta=delta, bond=bond))
        values = new_values
        if nodes:
            levels[i] = nodes
    root = levels[0][0]
    delta = sign if root["exercise"] else root["continuation_delta"]
    return dict(price=root["value"], delta=delta, up=up, down=down,
                probability=prob, discount=discount, levels=levels)

# %% [markdown]
# ## Inspect a small tree
#
# At expiry the option is worth its payoff. Work backwards by discounting the expected next-step value using risk-neutral probabilities. At American nodes compare continuation with immediate exercise. The hedge shown at a node replicates continuation, even when exercise is better.

# %%
if __name__ == "__main__":
    example = tree(steps=3, kind="put", american=True, keep_tree=True)
    for i in range(4):
        for j, node in enumerate(example["levels"][i]):
            print(i, j, "spot", round(node["stock"], 3),
                  "value", round(node["value"], 3), "exercise", node["exercise"])
    root = example["levels"][0][0]
    print("Replicated hold value", root["stock"] * root["continuation_delta"] + root["bond"])
    print("Manual tree", tree(steps=2, factors=(1.1, 0.9))["price"])

# %% [markdown]
# ## Convergence and early exercise premium
#
# Compare American and European prices using the same tree. More steps can improve precision, though odd and even step counts can oscillate around the limit.

# %%
if __name__ == "__main__":
    for n in (10, 25, 50, 100, 250, 500):
        eur = tree(steps=n, kind="put")["price"]
        am = tree(steps=n, kind="put", american=True)["price"]
        print(f"{n:4} steps   European {eur:.6f}   American {am:.6f}   premium {am-eur:.6f}")
