# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page, expect

from pages.product_page import ProductPage


def add_item_to_cart(page: Page, product_path: str = "/products/cup-planter") -> None:
    product_page = ProductPage(page)
    product_page.open(product_path)
    product_page.add_to_cart_button.click()
    expect(product_page.added_message).to_be_visible()
