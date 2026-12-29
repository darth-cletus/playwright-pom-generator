# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page, expect

from pages.create_account_page import CreateAccountPage
from pages.home_page import HomePage
from pages.sign_in_page import SignInPage


def sign_in(page: Page, email: str, password: str) -> None:
    home_page = HomePage(page)
    home_page.open()
    home_page.sign_in_link.click()
    sign_in_page = SignInPage(page)
    sign_in_page.email.fill(email)
    sign_in_page.password.fill(password)
    sign_in_page.sign_in_button.click()
    expect(page.get_by_text(f"Signed in as {email}")).to_be_visible()


def create_account(page: Page, email: str, password: str) -> None:
    home_page = HomePage(page)
    home_page.open()
    home_page.create_account_link.click()
    create_account_page = CreateAccountPage(page)
    create_account_page.email.fill(email)
    create_account_page.password.fill(password)
    create_account_page.create_account_button.click()
    expect(page.get_by_text(f"Signed in as {email}")).to_be_visible()
