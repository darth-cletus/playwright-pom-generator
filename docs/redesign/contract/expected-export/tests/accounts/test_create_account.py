# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page

from flows.account import create_account, sign_in
from pages.create_account_page import CreateAccountPage


def test_create_account(page: Page, new_account: dict) -> None:
    create_account(page, email=new_account["email"], password=new_account["password"])
    create_account_page = CreateAccountPage(page)
    create_account_page.sign_out_button.click()
    sign_in(page, email=new_account["email"], password=new_account["password"])
