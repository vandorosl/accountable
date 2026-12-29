from datetime import timedelta

from conftest import TODAY

from accountable.rules import follow_up_state, is_late


def test_late_only_for_open_stages_with_past_close_date():
    yesterday = TODAY - timedelta(days=1)
    assert is_late("proposal", yesterday, TODAY)
    assert not is_late("proposal", TODAY, TODAY)
    assert not is_late("won", yesterday, TODAY)
    assert not is_late("lost", yesterday, TODAY)
    assert not is_late("new", None, TODAY)


def test_follow_up_states():
    assert follow_up_state(TODAY - timedelta(days=1), False, TODAY) == "overdue"
    assert follow_up_state(TODAY, False, TODAY) == "upcoming"
    assert follow_up_state(TODAY + timedelta(days=14), False, TODAY) == "upcoming"
    assert follow_up_state(TODAY + timedelta(days=15), False, TODAY) == "later"
    assert follow_up_state(TODAY - timedelta(days=3), True, TODAY) is None
    assert follow_up_state(None, False, TODAY) is None


def test_late_flag_in_api(make):
    assert make.deal(close_date=(TODAY - timedelta(days=2)).isoformat())["late"] is True
    assert make.deal(close_date=(TODAY + timedelta(days=2)).isoformat())["late"] is False
