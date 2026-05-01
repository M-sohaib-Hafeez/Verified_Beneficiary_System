from pymongo import MongoClient
import gridfs
from bson import ObjectId
import os
import re
import secrets
import string
import base64
import io
import qrcode
import mysql.connector
from datetime import datetime, date
from mysql.connector import Error
from flask import current_app, g
from extensions import mail
from flask_mail import Message
import uuid

def get_db():
    """Returns a database connection, reusing it if already opened for the current request."""
    if 'db' not in g:
        g.db = mysql.connector.connect(**current_app.config['DB_CONFIG'])
    return g.db

def get_mongo_db():
    """Returns MongoDB database, reusing connection per request."""
    if 'mongo_db' not in g:
        client = MongoClient(current_app.config['MONGO_URI'])
        g.mongo_db = client[current_app.config['MONGO_DB_NAME']]
        g.mongo_client = client
    return g.mongo_db

def save_to_gridfs(base64_data, filename, content_type):
    """Save base64-encoded file to MongoDB GridFS. Returns string ObjectId."""
    db = get_mongo_db()
    fs = gridfs.GridFS(db)
    file_bytes = base64.b64decode(base64_data)
    file_id = fs.put(file_bytes, filename=filename, content_type=content_type)
    return str(file_id)

def get_from_gridfs(mongo_file_id):
    """Retrieve file from MongoDB GridFS by string ID."""
    db = get_mongo_db()
    fs = gridfs.GridFS(db)
    grid_out = fs.get(ObjectId(mongo_file_id))
    return grid_out.read(), grid_out.content_type

def serialize_data(data):
    """Serialize database data (especially datetime objects) to JSON-serializable format."""
    if isinstance(data, list):
        return [serialize_data(item) for item in data]
    if isinstance(data, dict):
        return {k: serialize_data(v) for k, v in data.items()}
    if isinstance(data, datetime):
        return data.isoformat()
    if isinstance(data, date):
        return data.isoformat()
    if isinstance(data, bytes):
        return base64.b64encode(data).decode('utf-8')
    return data

def detect_fraud_risk(beneficiary_data):
    """Calculates risk score and flags based on beneficiary data."""
    risk_score = 0
    flags = []
    
    connection = get_db()
    cursor = connection.cursor(dictionary=True)
    
    # Check 1: CNIC already exists
    cursor.execute("SELECT id, email FROM beneficiaries WHERE cnic = %s", (beneficiary_data['cnic'],))
    existing_cnic = cursor.fetchone()
    if existing_cnic:
        risk_score += 4
        flags.append(f"CNIC already registered with email: {existing_cnic['email']}")
    
    # Check 2: Same phone number
    cursor.execute("SELECT COUNT(*) as count FROM beneficiaries WHERE phone = %s", (beneficiary_data['phone'],))
    phone_count = cursor.fetchone()['count']
    if phone_count > 0:
        risk_score += 2
        flags.append(f"Phone number already used ({phone_count} times)")
    
    # Check 3: Salary vs dependents ratio
    if float(beneficiary_data['salary']) < 10000 and int(beneficiary_data['num_dependents']) > 5:
        risk_score += 2
        flags.append("Unusually low salary with high number of dependents")
    
    # Check 4: Same address
    cursor.execute("SELECT COUNT(*) as count FROM beneficiaries WHERE address = %s", (beneficiary_data['address'],))
    address_count = cursor.fetchone()['count']
    if address_count > 0:
        risk_score += 1
        flags.append(f"Address already registered ({address_count} times)")
    
    cursor.close()
    return {'risk_score': min(risk_score, 10), 'flags': flags}

def send_email(to, subject, body):
    """Sends a basic email notification."""
    try:
        sender = current_app.config.get('MAIL_USERNAME') or current_app.config.get('MAIL_DEFAULT_SENDER')
        msg = Message(subject=subject, sender=sender, recipients=[to], body=body)
        mail.send(msg)
        current_app.logger.info(f"Email sent to {to}: {subject}")
        return True
    except Exception as e:
        current_app.logger.error(f"Failed to send email to {to}: {e}")
        return False

def generate_qr_code(tracking_id):
    """Generate QR code for tracking ID in base64 format."""
    try:
        qr = qrcode.QRCode(version=1, box_size=10, border=4)
        qr.add_data(tracking_id)
        qr.make(fit=True)
        
        img = qr.make_image(fill_color="black", back_color="white")
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        return f"data:image/png;base64,{base64.b64encode(img_bytes.getvalue()).decode('utf-8')}"
    except Exception as e:
        current_app.logger.error(f"QR code generation failed: {e}")
        return None
