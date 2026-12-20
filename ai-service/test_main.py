import unittest

import main
from fastapi import HTTPException


class PredictableModel:
    classes_ = [0, 1]

    def predict(self, frame):
        return [1 if value >= 20 else 0 for value in frame["stock_available"]]

    def predict_proba(self, frame):
        return [[0.2, 0.8] if value >= 20 else [0.9, 0.1] for value in frame["stock_available"]]


class StockRiskBatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original_model = main.model
        main.model = PredictableModel()

    @classmethod
    def tearDownClass(cls):
        main.model = cls.original_model

    def test_batch_preserves_item_identity_and_returns_seven_day_probability(self):
        data = main.StockBatchInput(items=[
            {
                "item_id": 12, "item_name": "Classic", "stock_available": 10,
                "avg_daily_sales": 1.2, "lead_time_days": 3, "incoming_quantity": 0,
                "is_promotion": 0, "season": "hiver", "category": "burger",
            },
            {
                "item_id": 24, "item_name": "Tiramisu", "stock_available": 30,
                "avg_daily_sales": 2.0, "lead_time_days": 4, "incoming_quantity": 10,
                "is_promotion": 1, "season": "ete", "category": "dessert",
            },
        ])
        predictions = main.predict_stock_risk_batch(data)["predictions"]
        self.assertEqual([row["item_id"] for row in predictions], [12, 24])
        self.assertEqual([row["risk_class"] for row in predictions], [0, 1])
        self.assertEqual([row["risk_label"] for row in predictions], ["LOW_RISK", "HIGH_RISK"])
        self.assertEqual([row["risk_probability"] for row in predictions], [0.1, 0.8])
        self.assertTrue(all(row["forecast_horizon_days"] == 7 for row in predictions))

    def test_single_prediction_endpoint_remains_available(self):
        data = main.StockInput(**{
            "stock_available": 10, "avg_daily_sales": 1.2, "lead_time_days": 3,
            "incoming_quantity": 0, "is_promotion": 0, "season": "hiver", "category": "burger",
        })
        self.assertEqual(main.predict_stock_risk(data)["risk_label"], "LOW_RISK")
        self.assertIn("/predict", [route.path for route in main.app.routes])
        self.assertIn("/predict/batch", [route.path for route in main.app.routes])

    def test_empty_batch_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            main.predict_stock_risk_batch(main.StockBatchInput(items=[]))
        self.assertEqual(error.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
