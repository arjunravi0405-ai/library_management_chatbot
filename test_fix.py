"""Test script to verify inventory and double-borrow fixes."""

import requests
import json
from time import sleep

BASE_URL = 'http://localhost:5000'

# Create a session to handle cookies/session persistence
session = requests.Session()

# Test credentials
username = 'johndoe'
password = 'password'

print("=" * 60)
print("TESTING AI CHATBOT FIXES")
print("=" * 60)

# 1. Check initial inventory
print("\n[STEP 1] Checking initial inventory...")
with open('database/books.json', 'r') as f:
    initial_books = json.load(f)
    test_book = [b for b in initial_books['books'] if b['availablecopies'] > 0][0]
    print(f"  Test Book: {test_book['title']} (ID: {test_book['bookid']})")
    print(f"  Initial Available Copies: {test_book['availablecopies']}")
    initial_copies = test_book['availablecopies']
    test_book_id = test_book['bookid']
    test_book_title = test_book['title']

# 2. Login
print("\n[STEP 2] Logging in as 'johndoe'...")
login_response = session.post(f'{BASE_URL}/login', json={
    'username': username,
    'password': password
})
if login_response.status_code == 200:
    print("  ✓ Login successful")
else:
    print(f"  ✗ Login failed: {login_response.status_code}")
    exit(1)

# Wait a moment
sleep(1)

# 3. Navigate to home (to establish session properly)
print("\n[STEP 3] Accessing home page to establish session...")
home_response = session.get(f'{BASE_URL}/home')
if home_response.status_code == 200:
    print("  ✓ Home page accessed")
else:
    print(f"  ✗ Home page failed: {home_response.status_code}")

# 4. Send "Borrow book" command
print("\n[STEP 4] Sending 'Borrow book' command...")
chat_response1 = session.post(f'{BASE_URL}/api/chat', json={
    'message': 'Borrow book',
    'context': ''
})
if chat_response1.status_code == 200:
    result1 = chat_response1.json()
    print(f"  ✓ Response received")
    print(f"    Intent: {result1.get('intent')}")
    print(f"    Context set to: {result1.get('context')}")
    context_after_borrow_cmd = result1.get('context')
    print(f"    Response starts with: {result1.get('response')[:80]}...")
else:
    print(f"  ✗ Chat API failed: {chat_response1.status_code}")
    exit(1)

# 5. Send book name (THIS SHOULD WORK IN ONE MESSAGE - THE FIX)
print(f"\n[STEP 5] Sending book name '{test_book_title}' to borrow...")
sleep(0.5)
chat_response2 = session.post(f'{BASE_URL}/api/chat', json={
    'message': test_book_title,
    'context': context_after_borrow_cmd
})

if chat_response2.status_code == 200:
    result2 = chat_response2.json()
    print(f"  ✓ Response received")
    print(f"    Intent: {result2.get('intent')}")
    print(f"    Context: {result2.get('context')}")
    print(f"    Response message: {result2.get('response')[:100]}...")
    
    if 'Book borrowed successfully' in result2.get('response', ''):
        print("  ✓ Book borrow was SUCCESSFUL!")
    elif 'not currently available' in result2.get('response', ''):
        print("  ⚠ Book not available")
    else:
        print("  ? Unclear response")
        print(f"     Full: {result2.get('response')}")
else:
    print(f"  ✗ Chat API failed: {chat_response2.status_code}")
    exit(1)

# 6. Check final inventory
print("\n[STEP 6] Checking final inventory...")
sleep(1)  # Wait for file to be saved
with open('database/books.json', 'r') as f:
    final_books = json.load(f)
    final_book = [b for b in final_books['books'] if b['bookid'] == test_book_id][0]
    print(f"  Final Available Copies: {final_book['availablecopies']}")
    
    if final_book['availablecopies'] == initial_copies - 1:
        print("  ✓✓✓ INVENTORY WAS UPDATED CORRECTLY! ✓✓✓")
        print(f"      Decreased from {initial_copies} to {final_book['availablecopies']}")
    else:
        print(f"  ✗ INVENTORY WAS NOT UPDATED!")
        print(f"    Expected: {initial_copies - 1}")
        print(f"    Got: {final_book['availablecopies']}")

print("\n" + "=" * 60)
print("TEST COMPLETE")
print("=" * 60)
