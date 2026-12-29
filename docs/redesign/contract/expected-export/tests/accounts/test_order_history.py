# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page, expect

from flows.account import sign_in
from pages.home_page import HomePage


def test_order_history(page: Page, env: dict) -> None:
    sign_in(page, email=env["customer_email"], password=env["customer_password"])
    home_page = HomePage(page)
    home_page.open()
    home_page.order_history_link.click()
    expect(page.get_by_text("No orders yet")).to_be_visible()
