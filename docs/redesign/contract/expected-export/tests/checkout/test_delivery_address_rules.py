# Generated from the test library. Do not edit: the next export replaces this file.
import csv
from pathlib import Path

import pytest
from playwright.sync_api import Page, expect

from pages.cart_page import CartPage

DATA = Path(__file__).parents[2] / "data" / "delivery_addresses.csv"
with DATA.open(newline="", encoding="utf-8") as file:
    ROWS = list(csv.DictReader(file))


@pytest.mark.address
@pytest.mark.parametrize("row", ROWS)
def test_delivery_address_rules(page: Page, row: dict) -> None:
    cart_page = CartPage(page)
    cart_page.open()
    cart_page.postcode.fill(row["postcode"])
    cart_page.check_address_button.click()
    expect(page.get_by_text(row["expected_message"])).to_be_visible()
