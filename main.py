from flask import Flask, jsonify, g
from flask_cors import CORS
import os
import sys
import logging
from logging.handlers import RotatingFileHandler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import Config
from extensions import mail
from routes import bp as main_bp
from auth import AuthError

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app)
    mail.init_app(app)
    app.register_blueprint(main_bp)

    if not os.path.exists('logs'):
        os.makedirs('logs')

    file_handler = RotatingFileHandler('logs/beneficiary_system.log', maxBytes=10485760, backupCount=10)
    file_handler.setFormatter(logging.Formatter(
        '%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]'
    ))
    file_handler.setLevel(logging.INFO)
    app.logger.addHandler(file_handler)
    app.logger.setLevel(logging.INFO)

    @app.teardown_appcontext
    def teardown_db(exception):
        db = g.pop('db', None)
        if db is not None:
            try:
                db.close()
            except Exception:
                pass

        mongo_client = g.pop('mongo_client', None)
        if mongo_client is not None:
            try:
                mongo_client.close()
            except Exception:
                pass

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({'error': 'Endpoint not found'}), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify({'error': 'Method not allowed'}), 405

    @app.errorhandler(500)
    def internal_error(error):
        app.logger.error(f"Server error: {error}")
        return jsonify({'error': 'Internal server error'}), 500

    @app.errorhandler(AuthError)
    def handle_auth_error(ex):
        response = jsonify(ex.error)
        response.status_code = ex.status_code
        return response

    return app

if __name__ == '__main__':
    app = create_app()
    print("=" * 60)
    print("  VERIFIED BENEFICIARY SYSTEM - BACKEND SERVER")
    print("=" * 60)
    print("  Server:       http://localhost:5000")
    print("  Health Check: http://localhost:5000/health")
    print("=" * 60)
    app.run(debug=True, host='0.0.0.0', port=5000)
