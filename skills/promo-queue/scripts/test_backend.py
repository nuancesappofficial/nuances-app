"""python3 -m unittest discover -s skills/promo-queue/scripts -p 'test_*.py'（不連網）"""
import pathlib
import unittest
from unittest import mock

import backend as B

OK = [{"name": "登入", "code": 200, "ok": True}]


def raw(storage=400, db=70, grow=40, dup=0, users=0, cron=0):
    return {"db": db * B.MB, "dup_bytes": dup * B.MB, "tables": [], "top_errors": [], "cron_failed": cron,
            "errors": {"n": users, "users": users},
            "buckets": [{"b": "cached-images", "n": 1, "bytes": storage * B.MB, "d30": grow * B.MB}]}


def titles(r):
    return [(a["level"], a["title"]) for a in r["alerts"]]


class Alerts(unittest.TestCase):
    def test_healthy_is_quiet(self):
        r = B.evaluate(raw(), OK)
        self.assertEqual(r["alerts"], [])
        self.assertEqual(r["days_left"], 450)

    def test_december_incident(self):
        r = B.evaluate(raw(storage=1577, dup=790), [{"name": "登入", "code": 402, "ok": False}])
        t = titles(r)
        self.assertEqual(t[0][0], "bad")
        self.assertIn("402", t[0][1])
        self.assertTrue(any("158%" in x for _, x in t))
        self.assertTrue(any("重複" in x for _, x in t))

    def test_warns_before_the_limit(self):
        self.assertEqual(B.evaluate(raw(storage=699, grow=1), OK)["alerts"], [])
        self.assertEqual(titles(B.evaluate(raw(storage=700, grow=1), OK))[0][0], "warn")
        self.assertEqual(titles(B.evaluate(raw(storage=900, grow=1), OK))[0][0], "bad")
        self.assertEqual(titles(B.evaluate(raw(db=350), OK))[0][0], "warn")

    def test_fast_growth_warns_early(self):
        self.assertIn("天後會滿", titles(B.evaluate(raw(storage=400, grow=400), OK))[0][1])

    def test_no_growth(self):
        self.assertIsNone(B.evaluate(raw(grow=0), OK)["days_left"])

    def test_errors_and_cron(self):
        self.assertEqual(len(B.evaluate(raw(users=5, cron=1), OK)["alerts"]), 2)

    def test_failed_query_is_not_silent(self):
        with mock.patch.object(B, "probe", return_value=OK), mock.patch.object(B.A, "sql", side_effect=RuntimeError("boom")):
            self.assertIn("讀不到用量", B.state({})["alerts"][0]["title"])

    def test_phone_alerts_use_the_same_thresholds(self):
        sql = (pathlib.Path(__file__).parents[1] / "assets" / "backend_alerts.sql").read_text()
        for x in (f"{B.FREE['storage']}::numeric", f"{B.FREE['db']}::numeric", f"lim * {B.WARN}", f"lim * {B.BAD}",
                  f"* 30 <= {B.SOON_DAYS}", f">= {B.DUP_WARN}", f"::int >= {B.ERR_USERS}"):
            self.assertIn(x, sql)


if __name__ == "__main__":
    unittest.main()
