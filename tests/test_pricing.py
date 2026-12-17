"""Regression and cross-model checks. Run with python -m unittest discover -s tests."""
import sys
import unittest
from math import exp
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
from binomial_tree import tree
from black_scholes import price, implied_volatility, hedge, strategy
from monte_carlo import simulate, path_payoff


class PricingTests(unittest.TestCase):
    def test_nonfinite_inputs(self):
        for bad in (float("nan"), float("inf"), -float("inf")):
            for model in (price, tree, simulate):
                for name in ("spot", "strike", "time", "rate", "vol", "dividend"):
                    with self.subTest(model=model.__name__, field=name, value=bad):
                        with self.assertRaises(ValueError):
                            model(**{name: bad})
            with self.assertRaises(ValueError):
                implied_volatility(bad)
            with self.assertRaises(ValueError):
                strategy([(bad, "call", 105)])
            with self.assertRaises(ValueError):
                hedge(price(), 100, price(), multiplier=bad)
            with self.assertRaises(ValueError):
                tree(factors=(bad, .9))
            for knock in ("up-out", "up-in", "down-out", "down-in"):
                with self.assertRaises(ValueError):
                    simulate(product="barrier", barrier=bad, knock=knock, paths=4)
                with self.assertRaises(ValueError):
                    path_payoff([[100, 110]], 105, "call", "barrier", bad, knock)
            with self.assertRaises(ValueError):
                path_payoff([[100, bad, 110]], 105, "call", "barrier", 115)

    def test_invalid_counts(self):
        for bad in (True, 0, 4.5, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                tree(steps=bad)
            with self.assertRaises(ValueError):
                simulate(paths=bad, antithetic=False)
            with self.assertRaises(ValueError):
                simulate(paths=4, dates=bad)

    def test_extreme_ranges(self):
        with self.assertRaises(ValueError):
            price(rate=-4000)
        with self.assertRaises(ValueError):
            price(spot=1e308, dividend=-20)
        with self.assertRaises(ValueError):
            tree(spot=200, steps=1500, factors=(1.6, .9))
        with self.assertRaises(ValueError):
            tree(steps=179, factors=(50, .001), keep_tree=True)
        with self.assertRaises(ValueError):
            simulate(paths=4, dates=1, rate=4000)
        with self.assertRaises(ValueError):
            simulate(paths=4, dates=1, rate=-4000, kind="put")

    def test_benchmark_and_iv(self):
        for kind, target in [("call", 2.14258032), ("put", 6.880408172)]:
            self.assertAlmostEqual(price(kind=kind)["price"], target, places=7)
            self.assertAlmostEqual(implied_volatility(target, kind=kind), .2, places=7)
        with self.assertRaises(ValueError):
            implied_volatility(110)

    def test_parity_and_replication(self):
        market = dict(time=.5, rate=.035, dividend=.018)
        c, p = price(**market), price(**market, kind="put")
        self.assertAlmostEqual(c["price"] - p["price"],
                               100 * exp(-.018 * .5) - 105 * exp(-.035 * .5))
        result = tree(steps=8, keep_tree=True, **market)
        for level in range(8):
            for n in result["levels"][level]:
                self.assertAlmostEqual(n["hold"], n["continuation_delta"] * n["stock"] + n["bond"])

    def test_american_and_manual(self):
        self.assertGreater(tree(kind="put", american=True)["price"], tree(kind="put")["price"])
        self.assertAlmostEqual(tree(american=True)["price"], tree()["price"])
        self.assertAlmostEqual(tree(rate=0, strike=100, steps=1, factors=(1.2, .9))["price"], 20/3)
        with self.assertRaises(ValueError):
            tree(factors=(1.4, 1.1))

    def test_convergence_and_sampling(self):
        target = price()["price"]
        self.assertAlmostEqual(tree(steps=500)["price"], target, delta=.01)
        for antithetic in (False, True):
            sim = simulate(antithetic=antithetic)
            self.assertAlmostEqual(sim["price"], target, delta=4*sim["se"])
        with self.assertRaises(ValueError):
            simulate(paths=101)

    def test_exotic_payoffs(self):
        paths = np.array([[100, 120, 110], [100, 90, 105]])
        for product, result in [("asian", [15, 0]), ("lookback", [20, 5])]:
            np.testing.assert_allclose(path_payoff(paths, 100, "call", product), result)
        barrier = lambda k: path_payoff(paths, 100, "call", "barrier", 120, k)
        np.testing.assert_allclose(barrier("up-in") + barrier("up-out"), [10, 5])
        np.testing.assert_allclose(barrier("up-out"), [0, 5])

    def test_two_instrument_hedge(self):
        book = strategy([(1, "call", 105), (1, "put", 105)])
        option = price(time=.5, strike=100)
        for invalid in (0, -1):
            with self.assertRaises(ValueError):
                hedge(book, -300, option, multiplier=invalid)
        h = hedge(book, -300, option)
        q = 100 * h["hedge_contracts"]
        self.assertAlmostEqual(q * option["gamma"] - 300 * book["gamma"], 0)
        self.assertAlmostEqual(q * option["delta"] + h["remaining_shares"] - 300 * book["delta"], 0)


if __name__ == "__main__":
    unittest.main()
