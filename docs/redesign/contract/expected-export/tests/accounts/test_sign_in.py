# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page

from flows.account import sign_in


def test_sign_in(page: Page, env: dict) -> None:
    sign_in(page, email=env["customer_email"], password=env["customer_password"])
