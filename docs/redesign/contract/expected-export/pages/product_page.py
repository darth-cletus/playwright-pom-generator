# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page


class ProductPage:
    def __init__(self, page: Page) -> None:
        self.page = page
        self.add_to_cart_button = page.get_by_role("button", name="Add to cart")
        self.added_message = page.get_by_text("Added to cart")

    def open(self, path: str) -> None:
        self.page.goto(path)
