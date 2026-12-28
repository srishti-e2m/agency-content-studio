"""Run once with real keys: python check_setup.py (uses a dedicated smoke-test namespace)."""
from dotenv import load_dotenv

from app.server import add_client, create_post

TEST_CLIENT = "setup-smoke-test"

load_dotenv()
print(add_client(TEST_CLIENT, "Setup Smoke Test", "warm and friendly",
                 "test audience", ["No emojis"], category="Internal Test"))
print(create_post(TEST_CLIENT, "Short hello world post"))
