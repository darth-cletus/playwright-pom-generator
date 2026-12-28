# Generated from the test library. Do not edit: the next export replaces this file.
import json
import secrets
from pathlib import Path

import pytest

ENVIRONMENTS = json.loads((Path(__file__).parent / "environments.json").read_text(encoding="utf-8"))


def pytest_addoption(parser):
    parser.addoption("--env", choices=ENVIRONMENTS, default="staging")


@pytest.fixture(scope="session")
def env_name(pytestconfig):
    return pytestconfig.getoption("--env")


@pytest.fixture(scope="session")
def env(env_name):
    return ENVIRONMENTS[env_name]


@pytest.fixture(scope="session")
def base_url(pytestconfig, env):
    return pytestconfig.getoption("base_url") or env["base_url"]


@pytest.fixture
def new_account():
    """New values for each test, so repeated runs never clash."""
    return {
        "email": f"test-{secrets.token_hex(4)}@example.com",
        "password": f"Aa1-{secrets.token_urlsafe(12)}",
    }
