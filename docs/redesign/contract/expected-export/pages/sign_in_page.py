# Generated from the test library. Do not edit: the next export replaces this file.
from playwright.sync_api import Page


class SignInPage:
    path = "/sign-in"

    def __init__(self, page: Page) -> None:
        self.page = page
        self.email = page.get_by_label("Email")
        self.password = page.get_by_label("Password")
        self.sign_in_button = page.get_by_role("button", name="Sign in")

    def open(self) -> None:
        self.page.goto(self.path)
