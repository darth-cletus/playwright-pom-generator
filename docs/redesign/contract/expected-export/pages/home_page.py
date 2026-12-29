# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page


class HomePage:
    path = "/"

    def __init__(self, page: Page) -> None:
        self.page = page
        self.sign_in_link = page.get_by_role("link", name="Sign in")
        self.create_account_link = page.get_by_role("link", name="Create account")
        self.cart_link = page.get_by_role("link", name="Cart")
        self.order_history_link = page.get_by_role("link", name="Order history")

    def open(self) -> None:
        self.page.goto(self.path)
