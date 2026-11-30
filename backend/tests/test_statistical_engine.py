import unittest

from statistical_engine import _km_median


class KaplanMeierMedianTests(unittest.TestCase):
    def test_censoring_before_later_events_changes_median(self):
        records = [
            {"duration_hours": 1.0, "event_observed": False},
            {"duration_hours": 2.0, "event_observed": False},
            {"duration_hours": 3.0, "event_observed": True},
            {"duration_hours": 4.0, "event_observed": True},
        ]
        self.assertEqual(_km_median(records), 3.0)

    def test_median_not_reached_when_fewer_than_half_are_reviewed(self):
        records = [
            {"duration_hours": 1.0, "event_observed": True},
            {"duration_hours": 2.0, "event_observed": False},
            {"duration_hours": 3.0, "event_observed": False},
            {"duration_hours": 4.0, "event_observed": False},
        ]
        self.assertIsNone(_km_median(records))

    def test_tied_event_times_are_handled_together(self):
        records = [
            {"duration_hours": 2.0, "event_observed": True},
            {"duration_hours": 2.0, "event_observed": True},
            {"duration_hours": 8.0, "event_observed": False},
            {"duration_hours": 8.0, "event_observed": False},
        ]
        self.assertEqual(_km_median(records), 2.0)

    def test_missing_durations_are_ignored(self):
        records = [
            {"duration_hours": None, "event_observed": True},
            {"duration_hours": 5.0, "event_observed": True},
            {"duration_hours": 6.0, "event_observed": False},
        ]
        self.assertEqual(_km_median(records), 5.0)


if __name__ == "__main__":
    unittest.main()
