# Generated from the test library. Do not edit: the next export replaces this file.
import json
import os
import secrets
from pathlib import Path

import pytest

ENVIRONMENTS = json.loads((Path(__file__).parent / "environments.json").read_text(encoding="utf-8"))


class Values(dict):
    """Values read once from environment variables. A missing one fails only the tests that use it."""

    def __init__(self, env_name, names):
        super().__init__({key: os.environ[name] for key, name in names.items() if os.environ.get(name)})
        self.env_name = env_name
        self.names = names

    def __missing__(self, key):
        name = self.names.get(key)
        problem = f"set the environment variable {name}" if name else "no environment variable is named"
        pytest.fail(f"{key} on {self.env_name}: {problem}", pytrace=False)


def pytest_addoption(parser):
    parser.addoption("--env", choices=ENVIRONMENTS, default="staging")


@pytest.fixture(scope="session")
def env_name(pytestconfig):
    return pytestconfig.getoption("--env")


@pytest.fixture(scope="session")
def env(env_name):
    return Values(env_name, ENVIRONMENTS[env_name])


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
