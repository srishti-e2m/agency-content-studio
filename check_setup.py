"""Run once with real keys: python check_setup.py"""
from dotenv import load_dotenv

from app.server import add_client, create_post

load_dotenv()
print(add_client("chai-corner", "Chai Corner", "warm and friendly",
                 "college students", ["No emojis"]))
print(create_post("chai-corner", "Instagram post for our Diwali sale"))
