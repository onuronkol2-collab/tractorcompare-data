"""Trigger regression fixtures; no real credentials, HTTP or archive writes."""
import importlib.util
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


preflight = load("preflight_fixture", "photo-research-preflight.py")
recovery = load("recovery_entrypoint_fixture", "photo-trusted-original-recovery.py")
sync = load("sync_entrypoint_fixture", "photo-private-research-sync.py")


def context(event="workflow_dispatch", mode="research"):
    return {
        "GITHUB_REPOSITORY": "onuronkol2-collab/tractorcompare-data",
        "GITHUB_REF": "refs/heads/main",
        "GITHUB_RUN_ATTEMPT": "1",
        "GITHUB_RUN_ID": "123",
        "GITHUB_EVENT_NAME": event,
        "TRACTORVS_SHARED_COMMONS_LANE": "1",
        "REQUESTED_MODE": mode,
    }


class ReachedLogin(Exception):
    """A mocked boundary, never a network operation."""


class ResearchPreflight(unittest.TestCase):
    def test_scheduled_and_explicit_manual_modes_remain_supported(self):
        preflight.preflight(context("schedule", ""))
        for mode in ("bootstrap", "restore", "research"):
            with self.subTest(mode=mode):
                preflight.preflight(context(mode=mode))

    def test_retired_push_and_untrusted_contexts_fail_before_any_work(self):
        cases = [
            {"GITHUB_EVENT_NAME": event}
            for event in ("push", "pull_request", "pull_request_target", "workflow_run", "repository_dispatch", "")
        ] + [
            {"GITHUB_REPOSITORY": "other/tractorcompare-data"},
            {"GITHUB_REF": "refs/heads/feature"},
            {"GITHUB_RUN_ATTEMPT": "2"},
            {"TRACTORVS_SHARED_COMMONS_LANE": "0"},
        ]
        for changed in cases:
            with self.subTest(changed=changed):
                with self.assertRaises(ValueError):
                    preflight.preflight({**context(), **changed})

    def test_mode_validation_happens_before_checkpoint_and_provider_work(self):
        for event, mode in (("schedule", "research"), ("schedule", "bootstrap"), ("workflow_dispatch", ""), ("workflow_dispatch", "deferred")):
            with self.subTest(event=event, mode=mode):
                with self.assertRaises(ValueError):
                    preflight.preflight(context(event, mode))

    def test_real_private_entrypoints_reject_push_and_retries_before_login(self):
        for entrypoint, login_owner in ((recovery, recovery.sync.pilot), (sync, sync.pilot)):
            for changed in ({"GITHUB_EVENT_NAME": "push"}, {"GITHUB_RUN_ATTEMPT": "2"}, {"TRACTORVS_SHARED_COMMONS_LANE": "0"}):
                with self.subTest(entrypoint=entrypoint.__name__, changed=changed):
                    with patch.dict(os.environ, {**context(), **changed}, clear=True), patch.object(sys, "argv", ["photo-private-research-sync.py", "sync", "123", "research-state"]), patch.object(login_owner, "login", side_effect=AssertionError("No login before context validation")) as login:
                        with self.assertRaises(ValueError):
                            entrypoint.main()
                        login.assert_not_called()

    def test_real_private_entrypoints_accept_supported_events_up_to_mocked_login(self):
        credentials = {
            "TRACTORVS_ARCHIVE_PUBLISHABLE_KEY": "sb_publishable_fixture",
            "TRACTORVS_ARCHIVE_EMAIL": "archive@example.invalid",
            "TRACTORVS_ARCHIVE_PASSWORD": "fixture-only",
        }
        for entrypoint, login_owner in ((recovery, recovery.sync.pilot), (sync, sync.pilot)):
            for event, mode in (("schedule", ""), ("workflow_dispatch", "research")):
                with self.subTest(entrypoint=entrypoint.__name__, event=event):
                    with patch.dict(os.environ, {**context(event, mode), **credentials}, clear=True), patch.object(sys, "argv", ["photo-private-research-sync.py", "sync", "123", "research-state"]), patch.object(login_owner, "login", side_effect=ReachedLogin) as login:
                        with self.assertRaises(ReachedLogin):
                            entrypoint.main()
                        login.assert_called_once()

    def test_workflow_preflights_before_secrets_and_keeps_latest_push_checkpoint(self):
        workflow = (ROOT.parent / ".github/workflows/batch-photo-research.yml").read_text()
        triggers = workflow.split("\npermissions:", 1)[0]
        self.assertRegex(triggers, r"(?m)^  workflow_dispatch:")
        self.assertRegex(triggers, r"(?m)^  schedule:")
        self.assertNotRegex(triggers, r"(?m)^  (push|pull_request|pull_request_target):")
        guard = workflow.index("run: python site/scripts/photo-research-preflight.py")
        self.assertLess(guard, workflow.index("TRACTORVS_ARCHIVE_EMAIL:"))
        self.assertLess(guard, workflow.index("run: bash site/scripts/photo-restore-research-state.sh"))
        self.assertLess(guard, workflow.index("run: node site/scripts/archive-brand-photo-discovery.mjs"))
        # Retiring the trigger must not discard reservations from the failed #875 run.
        restore = (ROOT / "scripts/photo-restore-research-state.sh").read_text()
        self.assertIn('.event=="push"', restore)


if __name__ == "__main__":
    unittest.main()
