# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page


class CartPage:
    path = "/cart"

    def __init__(self, page: Page) -> None:
        self.page = page
        self.email = page.get_by_label("Email")
        self.postcode = page.get_by_label("Postcode")
        self.check_address_button = page.get_by_role("button", name="Check address")
        self.place_order_button = page.get_by_role("button", name="Place order").or_(
            page.locator("[data-test=submit-order]")
        ).first

    def open(self) -> None:
        self.page.goto(self.path)
