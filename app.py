"""
Library Management System with AI Chatbot
Main Flask Application
"""

from flask import Flask, render_template, redirect, url_for, session, request
from flask_cors import CORS
from config import Config
from api import api_bp
import os

# Initialize Flask app
app = Flask(__name__)
app.config.from_object(Config)

# Enable CORS
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Register blueprints
app.register_blueprint(api_bp)

# Routes
@app.route('/')
def index():
    """Redirect to home if logged in, otherwise to login"""
    if 'userid' in session:
        return redirect(url_for('home'))
    return redirect(url_for('login'))

@app.route('/login', methods=['GET'])
def login():
    """Login page"""
    if 'userid' in session:
        return redirect(url_for('home'))
    return render_template('login.html')

@app.route('/home', methods=['GET'])
def home():
    """Home page - requires login"""
    if 'userid' not in session:
        return redirect(url_for('login'))
    return render_template('home.html')

# Error Handlers
@app.errorhandler(404)
def not_found(error):
    return {'success': False, 'message': 'Resource not found'}, 404

@app.errorhandler(500)
def internal_error(error):
    return {'success': False, 'message': 'Internal server error'}, 500

@app.errorhandler(401)
def unauthorized(error):
    return {'success': False, 'message': 'Unauthorized access'}, 401

# Context processors
@app.context_processor
def inject_user():
    """Make user info available in templates"""
    return {
        'userid': session.get('userid'),
        'username': session.get('username'),
        'fullname': session.get('fullname')
    }

# CLI Commands
@app.cli.command()
def init_db():
    """Initialize database with sample data"""
    from database_init import init_databases
    init_databases()
    print('Database initialized successfully!')

if __name__ == '__main__':
    # Create necessary directories
    os.makedirs(Config.DATABASE_PATH, exist_ok=True)
    
    # Run the app
    app.run(
        debug=Config.DEBUG,
        host='0.0.0.0',
        port=5000,
        threaded=True
    )
