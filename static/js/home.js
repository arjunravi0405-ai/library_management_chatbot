// API Base URL
const API_BASE_URL = '/api';

// DOM Elements
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const chatMessages = document.getElementById('chatMessages');
const logoutBtn = document.getElementById('logoutBtn');
const userName = document.getElementById('userName');
const quickActionButtons = document.querySelectorAll('.action-btn');
const bookModal = document.getElementById('bookModal');
const booksList = document.getElementById('booksList');
const modalTitle = document.getElementById('modalTitle');
const modalAction = document.getElementById('modalAction');
const modalClose = document.querySelector('.modal-close');
const loadingSpinner = document.getElementById('loadingSpinner');

// State Management
let currentAction = null;
let selectedBookId = null;
let allBooks = [];
let conversationContext = '';  // Track conversation context (e.g., waiting_for_book)

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    const userid = localStorage.getItem('userid');
    const fullname = localStorage.getItem('fullname');
    
    if (!userid) {
        window.location.href = '/login';
        return;
    }
    
    userName.textContent = `Welcome, ${fullname}!`;
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    sendBtn.addEventListener('click', sendMessage);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    logoutBtn.addEventListener('click', logout);
    
    quickActionButtons.forEach(btn => {
        btn.addEventListener('click', handleQuickAction);
    });
    
    modalClose.addEventListener('click', closeModal);
    modalAction.addEventListener('click', confirmModalAction);
}

// Send Chat Message
async function sendMessage() {
    const message = chatInput.value.trim();
    
    if (!message) return;
    
    // Remove focus and clear input
    chatInput.value = '';
    chatInput.focus();
    
    // Add user message to chat
    addMessageToChat(message, 'user');
    
    // Show loading
    showLoading(true);
    
    try {
        const userid = localStorage.getItem('userid');
        const response = await fetch(`${API_BASE_URL}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                userid, 
                message,
                context: conversationContext  // Send current context
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Update context for next message
            conversationContext = data.context || '';
            
            // Add bot response
            addMessageToChat(data.response, 'bot', data.data, data.suggestions);
            
            // Store books if returned
            if (data.data && data.data.length > 0) {
                allBooks = data.data;
            }
        } else {
            addMessageToChat('Sorry, something went wrong. Please try again.', 'bot');
        }
    } catch (error) {
        console.error('Chat error:', error);
        addMessageToChat('Network error. Please try again.', 'bot');
    } finally {
        showLoading(false);
    }
}

// Add Message to Chat
function addMessageToChat(message, sender, data = [], suggestions = []) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}-message`;
    
    let content = `<div class="message-content">${escapeHtml(message)}</div>`;
    
    // Add data items if present
    if (data && data.length > 0) {
        content += '<div class="message-data">';
        data.forEach(item => {
            const title = item.title || item.bookid || 'Unknown';
            const author = item.author ? ` by ${item.author}` : '';
            const status = item.status ? ` (${item.status})` : '';
            const copies = item.availablecopies !== undefined ? ` - ${item.availablecopies} copies available` : '';
            const duedate = item.duedate ? ` | Due: ${item.duedate}` : '';
            const returndate = item.returndate ? ` | Returned: ${item.returndate}` : '';
            const borrowedby = item.borrowedby ? ` | Borrowed by: ${item.borrowedby}` : '';
            const returnedby = item.returnedby ? ` | Returned by: ${item.returnedby}` : '';
            
            content += `<div class="data-item">
                <strong>${escapeHtml(title)}</strong>
                ${author}${status}${copies}${duedate}${returndate}${borrowedby}${returnedby}
            </div>`;
        });
        content += '</div>';
    }
    
    // Add suggestions if present
    if (suggestions && suggestions.length > 0) {
        content += '<div class="suggestions">';
        suggestions.forEach(suggestion => {
            content += `<button class="suggestion-btn" onclick="chatInput.value='${escapeHtml(suggestion)}'; sendMessage();">
                ${escapeHtml(suggestion)}
            </button>`;
        });
        content += '</div>';
    }
    
    messageDiv.innerHTML = content;
    chatMessages.appendChild(messageDiv);
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Handle Quick Actions
function handleQuickAction(e) {
    const action = e.currentTarget.getAttribute('data-action');
    conversationContext = '';  // Reset context for new action
    
    // Update active button
    quickActionButtons.forEach(btn => btn.classList.remove('active'));
    e.currentTarget.classList.add('active');
    
    switch (action) {
        case 'show-all':
            chatInput.value = 'Show all books';
            sendMessage();
            break;
        case 'search':
            chatInput.focus();
            chatInput.placeholder = 'Search for a book (e.g., "Python")...';
            break;
        case 'borrow':
            chatInput.value = 'Borrow book';
            sendMessage();
            break;
        case 'return':
            chatInput.value = 'Return book';
            sendMessage();
            break;
        case 'my-books':
            showMyBooks();
            break;
        case 'status':
            chatInput.value = 'Check book status';
            sendMessage();
            break;
    }
}

// Show Return Modal
async function showReturnModal() {
    currentAction = 'return';
    conversationContext = '';  // Reset context
    modalTitle.textContent = 'Select a Book to Return';
    booksList.innerHTML = '';
    
    showLoading(true);
    
    try {
        const userid = localStorage.getItem('userid');
        const response = await fetch(`${API_BASE_URL}/books/user/${userid}/borrowed`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        const data = await response.json();
        
        if (data.success && data.borrowedbooks) {
            if (data.borrowedbooks.length === 0) {
                booksList.innerHTML = '<p>You have no borrowed books to return.</p>';
            } else {
                data.borrowedbooks.forEach(book => {
                    const bookDiv = document.createElement('div');
                    bookDiv.className = 'book-item';
                    bookDiv.innerHTML = `
                        <input type="radio" name="book" value="${book.bookid}">
                        <span class="book-title">${escapeHtml(book.title)}</span>
                        <div class="book-author">${escapeHtml(book.author)} - Due: ${book.duedate}</div>
                    `;
                    booksList.appendChild(bookDiv);
                });
            }
        }
        
        openModal();
    } catch (error) {
        console.error('Error loading borrowed books:', error);
        booksList.innerHTML = '<p>Error loading your books. Please try again.</p>';
        openModal();
    } finally {
        showLoading(false);
    }
}

// Show My Books
async function showMyBooks() {
    conversationContext = '';  // Reset context
    const userid = localStorage.getItem('userid');
    
    addMessageToChat('Loading your borrowed books...', 'bot');
    
    try {
        const response = await fetch(`${API_BASE_URL}/books/user/${userid}/borrowed`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        const data = await response.json();
        
        if (data.success && data.borrowedbooks) {
            if (data.borrowedbooks.length === 0) {
                addMessageToChat('You currently have no borrowed books.', 'bot');
            } else {
                const message = `You have ${data.borrowedbooks.length} borrowed book(s):`;
                addMessageToChat(message, 'bot', data.borrowedbooks, ['Borrow another book', 'Return a book']);
            }
        }
    } catch (error) {
        console.error('Error loading borrowed books:', error);
        addMessageToChat('Error loading your books. Please try again.', 'bot');
    }
}

// Confirm Modal Action
async function confirmModalAction() {
    const selectedRadio = document.querySelector('input[name="book"]:checked');
    
    if (!selectedRadio) {
        alert('Please select a book');
        return;
    }
    
    const bookId = selectedRadio.value;
    const userid = localStorage.getItem('userid');
    
    showLoading(true);
    closeModal();
    
    try {
        const endpoint = currentAction === 'borrow' ? '/books/borrow' : '/books/return';
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ userid, bookid: bookId })
        });
        
        const data = await response.json();
        
        if (data.success) {
            const action = currentAction === 'borrow' ? 'borrowed' : 'returned';
            const bookTitle = selectedRadio.nextElementSibling.textContent;
            addMessageToChat(`Successfully ${action} "${bookTitle}"!`, 'bot', [], ['Show all books', 'View my books']);
        } else {
            addMessageToChat(`Error: ${data.message}`, 'bot');
        }
    } catch (error) {
        console.error('Action error:', error);
        addMessageToChat('Error processing request. Please try again.', 'bot');
    } finally {
        showLoading(false);
    }
}

// Modal Functions
function openModal() {
    bookModal.style.display = 'flex';
}

function closeModal() {
    bookModal.style.display = 'none';
    selectedBookId = null;
}

// Logout
function logout() {
    fetch(`${API_BASE_URL}/logout`, { method: 'POST' })
        .then(() => {
            localStorage.removeItem('userid');
            localStorage.removeItem('username');
            localStorage.removeItem('fullname');
            window.location.href = '/login';
        })
        .catch(error => {
            console.error('Logout error:', error);
            window.location.href = '/login';
        });
}

// Show/Hide Loading
function showLoading(show) {
    loadingSpinner.style.display = show ? 'flex' : 'none';
}

// Escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Close modal when clicking outside
bookModal.addEventListener('click', (e) => {
    if (e.target === bookModal) {
        closeModal();
    }
});
