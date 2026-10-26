from flask import Flask, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO

try:
    from .config import Config
    from .database import init_db
    from .routes import api
    from .socket_events import register_socket_events
except ImportError:
    from config import Config
    from database import init_db
    from routes import api
    from socket_events import register_socket_events

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    
    # Enable CORS for frontend clients
    CORS(app, resources={r"/*": {"origins": "*"}})
    
    # Initialize SQLite Database
    init_db(app)
    
    # Register REST API Blueprints
    app.register_blueprint(api)
    
    @app.route('/')
    def root():
        return jsonify({
            'name': 'PairMind API Service',
            'status': 'online',
            'version': '1.0.0',
            'description': 'Final Year Project - Real-Time Collaborative Coding Platform'
        })

    @app.route('/api/health')
    def health():
        return jsonify({'status': 'healthy', 'service': 'pairmind-backend'})
    
    # Initialize Socket.IO with threading engine for robust Windows Python 3.14 support
    socketio = SocketIO(
        app,
        cors_allowed_origins="*",
        async_mode="threading",
        ping_timeout=20,
        ping_interval=10
    )
    
    # Register real-time event listeners
    register_socket_events(socketio)
    
    return app, socketio

app, socketio = create_app()

if __name__ == '__main__':
    print("==================================================")
    print(" PAIRMIND BACKEND SERVER STARTING")
    print(" Listening on: http://localhost:5000")
    print(" SQLite Database: backend/pairmind.db")
    print("==================================================")
    socketio.run(app, host='0.0.0.0', port=5000, debug=False, allow_unsafe_werkzeug=True)
