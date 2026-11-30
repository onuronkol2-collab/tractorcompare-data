#!/usr/bin/env python3
"""No-network preflight shared by the trusted photo-research entrypoints."""
import os

REPOSITORY = "onuronkol2-collab/tractorcompare-data"
EVENTS = frozenset(("schedule", "workflow_dispatch"))
MODES = frozenset(("bootstrap", "restore", "research"))


def require_trusted_context(environ):
    expected = {
        "GITHUB_REPOSITORY": REPOSITORY,
        "GITHUB_REF": "refs/heads/main",
        "GITHUB_RUN_ATTEMPT": "1",
        "TRACTORVS_SHARED_COMMONS_LANE": "1",
    }
    if any(environ.get(key) != value for key, value in expected.items()) or environ.get("GITHUB_EVENT_NAME") not in EVENTS:
        raise ValueError("trusted serialized main first attempt required")
    return environ["GITHUB_EVENT_NAME"]


def preflight(environ):
    event = require_trusted_context(environ)
    requested = environ.get("REQUESTED_MODE", "")
    if event == "schedule":
        if requested != "":
            raise ValueError("unexpected scheduled input")
    elif requested not in MODES:
        raise ValueError("invalid manual research mode")


if __name__ == "__main__":
    try:
        preflight(os.environ)
    except ValueError:
        # Fixed diagnostic only: never echo environment values or credentials.
        print("PHOTO_RESEARCH_PREFLIGHT_FAILED: unsupported trusted context or mode")
        raise SystemExit(1)
    print("PHOTO_RESEARCH_PREFLIGHT_OK")
