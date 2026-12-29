# Generated from the test library. Do not edit: the next export replaces this file.
import re

import pytest
from playwright.sync_api import Page, expect

from flows.cart import add_item_to_cart
from pages.cart_page import CartPage
from pages.home_page import HomePage


@pytest.mark.critical
def test_guest_checkout(page: Page, env: dict, env_name: str) -> None:
    add_item_to_cart(page)
    home_page = HomePage(page)
    home_page.cart_link.click()
    cart_page = CartPage(page)
    cart_page.email.fill(env["guest_email"])
    # Submits a test order, so never use on Production
    if env_name != "production":
        cart_page.place_order_button.click()
        expect(page).to_have_url(re.compile(re.escape("/thank-you")))
