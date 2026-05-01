import os
import uuid
import jwt
import secrets
import re
from datetime import datetime, timedelta
from functools import wraps
from flask import Blueprint, request, jsonify, current_app, g, Response
from mysql.connector import Error
from email_validator import validate_email, EmailNotValidError
from utils import (
    get_db, generate_qr_code, 
    serialize_data, detect_fraud_risk, send_email, 
    save_to_gridfs, get_from_gridfs, get_mongo_db
)
from auth import generate_token, decode_token, hash_password, check_password, AuthError

bp = Blueprint('api', __name__)

def beneficiary_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            if auth_header.startswith('Bearer '):
                token = auth_header.split(' ')[1]
        
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        
        try:
            payload = decode_token(token)
            if payload.get('role') != 'beneficiary':
                return jsonify({'error': 'Unauthorized access'}), 403
            g.beneficiary_id = payload.get('sub')
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Invalid token'}), 401
        
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        role = request.headers.get('X-Admin-Role')
        if not role or role not in ['admin', 'super_admin', 'verifier', 'viewer']:
            return jsonify({'error': 'Admin access required'}), 403
        return f(*args, **kwargs)
    return decorated

@bp.route('/register', methods=['POST'])
def register_beneficiary():
    """Register a new beneficiary and submit application."""
    try:
        data = request.json
        required_fields = ['full_name', 'email', 'phone', 'cnic', 'password', 'address', 'salary', 'num_dependents', 'category_id']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing field: {field}'}), 400

        try:
            valid = validate_email(data['email'], check_deliverability=False)
            data['email'] = valid.normalized  # Use normalized form
        except EmailNotValidError as e:
            return jsonify({'error': f'Invalid email address: {str(e)}'}), 400

        phone = data['phone'].replace(' ', '').replace('-', '')
        if not re.match(r'^(\+92|0)[0-9]{10}$', phone):
            return jsonify({'error': 'Invalid phone number. Use format: +923001234567 or 03001234567'}), 400

        if not re.match(r'^\d{5}-\d{7}-\d$', data['cnic']):
            return jsonify({'error': 'Invalid CNIC format. Use: 42101-1234567-1'}), 400

        if len(data['password']) < 8:
            return jsonify({'error': 'Password must be at least 8 characters'}), 400

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT id FROM beneficiaries WHERE email = %s OR cnic = %s", (data['email'], data['cnic']))
        if cursor.fetchone():
            return jsonify({'error': 'Email or CNIC already registered'}), 400

        tracking_id = f"BEN-{uuid.uuid4().hex[:6].upper()}"
        hashed_pw = hash_password(data['password'])

        # Detect Fraud Risk
        fraud_analysis = detect_fraud_risk(data)
        risk_score = fraud_analysis['risk_score']
        fraud_flags = ",".join(fraud_analysis['flags'])

        query = """
            INSERT INTO beneficiaries (
                tracking_id, full_name, email, phone, cnic, password, address, 
                salary, num_dependents, category_id, reason, risk_score, fraud_flags, status
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'pending')
        """
        params = (
            tracking_id, data['full_name'], data['email'], data['phone'], 
            data['cnic'], hashed_pw, data['address'], data['salary'], 
            data['num_dependents'], data['category_id'], data.get('reason', ''),
            risk_score, fraud_flags
        )
        
        cursor.execute(query, params)
        beneficiary_id = cursor.lastrowid
        
        # Initial History Entry
        cursor.execute("""
            INSERT INTO application_history (beneficiary_id, action, notes)
            VALUES (%s, 'Submitted', 'Application submitted for review')
        """, (beneficiary_id,))
        
        connection.commit()

        token = generate_token(beneficiary_id, 'beneficiary')

        try:
            send_email(
                data['email'],
                'Application Submitted - Verified Donations',
                f"""Dear {data['full_name']},

Your application has been submitted successfully.

Your Tracking ID: {tracking_id}

You can use this Tracking ID to check your application status at any time.
We will review your application within 3-5 working days and notify you of any updates.

Best regards,
Verified Donations Team"""
            )
        except Exception as email_err:
            current_app.logger.warning(f"Registration email failed: {email_err}")

        return jsonify({
            'message': 'Application submitted successfully',
            'tracking_id': tracking_id,
            'token': token
        }), 201

    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Registration failed due to server error'}), 500
    except Exception as e:
        current_app.logger.error(f"Generic error: {e}")
        return jsonify({'error': 'An unexpected error occurred'}), 500

@bp.route('/beneficiary/login', methods=['POST'])
def beneficiary_login():
    """Login for beneficiaries."""
    try:
        data = request.json
        email = data.get('email')
        password = data.get('password')

        if not email or not password:
            return jsonify({'error': 'Email and password are required'}), 400

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT id, password, full_name FROM beneficiaries WHERE email = %s", (email,))
        beneficiary = cursor.fetchone()

        if not beneficiary or not check_password(beneficiary['password'], password):
            return jsonify({'error': 'Invalid email or password'}), 401

        token = generate_token(beneficiary['id'], 'beneficiary')

        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': {'name': beneficiary['full_name']}
        }), 200

    except Error as e:
        current_app.logger.error(f"Database error on login: {e}")
        return jsonify({'error': 'Login failed due to a server error'}), 500
    except Exception as e:
        current_app.logger.error(f"Generic error on login: {e}")
        return jsonify({'error': 'An unexpected error occurred'}), 500

@bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    """Send password reset email."""
    try:
        data = request.json
        email = data.get('email', '').strip().lower()
        if not email:
            return jsonify({'error': 'Email is required'}), 400

        try:
            valid = validate_email(email, check_deliverability=False)
            email = valid.normalized
        except EmailNotValidError:
            return jsonify({'message': 'If this email exists, a reset link has been sent.'}), 200

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT id, full_name FROM beneficiaries WHERE email = %s", (email,))
        beneficiary = cursor.fetchone()

        if not beneficiary:
            return jsonify({'message': 'If this email exists, a reset link has been sent.'}), 200

        token = secrets.token_urlsafe(48)
        expires_at = datetime.now() + timedelta(hours=1)

        cursor.execute("DELETE FROM password_reset_tokens WHERE beneficiary_id = %s AND used = FALSE",
                       (beneficiary['id'],))

        cursor.execute("""
            INSERT INTO password_reset_tokens (beneficiary_id, token, expires_at)
            VALUES (%s, %s, %s)
        """, (beneficiary['id'], token, expires_at))
        connection.commit()

        reset_link = f"http://localhost:5000/index.html?token={token}"

        body = f"""Dear {beneficiary['full_name']},

You requested a password reset for your Verified Donations account.

Click the link below to reset your password (valid for 1 hour):

{reset_link}

If you did not request this, please ignore this email. Your password will not change.

Best regards,
Verified Donations Team"""

        send_email(email, "Password Reset Request - Verified Donations", body)

        return jsonify({'message': 'If this email exists, a reset link has been sent.'}), 200

    except Exception as e:
        current_app.logger.error(f"Forgot password error: {e}")
        return jsonify({'error': 'Failed to process request'}), 500

@bp.route('/reset-password', methods=['POST'])
def reset_password():
    """Reset password using token."""
    try:
        data = request.json
        token = data.get('token', '').strip()
        new_password = data.get('new_password', '')

        if not token or not new_password:
            return jsonify({'error': 'Token and new password are required'}), 400

        if len(new_password) < 8:
            return jsonify({'error': 'Password must be at least 8 characters'}), 400

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT prt.id, prt.beneficiary_id, prt.expires_at, prt.used
            FROM password_reset_tokens prt
            WHERE prt.token = %s
        """, (token,))
        record = cursor.fetchone()

        if not record:
            return jsonify({'error': 'Invalid or expired reset link.'}), 400
        if record['used']:
            return jsonify({'error': 'This reset link has already been used.'}), 400
        if datetime.now() > record['expires_at']:
            return jsonify({'error': 'This reset link has expired. Please request a new one.'}), 400

        hashed = hash_password(new_password)
        cursor.execute("UPDATE beneficiaries SET password = %s WHERE id = %s",
                       (hashed, record['beneficiary_id']))

        cursor.execute("UPDATE password_reset_tokens SET used = TRUE WHERE id = %s",
                       (record['id'],))

        cursor.execute("""
            INSERT INTO application_history (beneficiary_id, action, notes)
            VALUES (%s, 'Password Reset', 'Password reset via email link')
        """, (record['beneficiary_id'],))

        connection.commit()
        return jsonify({'message': 'Password reset successfully. You can now log in.'}), 200

    except Exception as e:
        current_app.logger.error(f"Reset password error: {e}")
        return jsonify({'error': 'Failed to reset password'}), 500

@bp.route('/beneficiary/me', methods=['GET'])
@beneficiary_required
def get_beneficiary_profile():
    """Get the profile of the currently logged-in beneficiary."""
    try:
        beneficiary_id = g.beneficiary_id

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT b.id, b.tracking_id, b.full_name, b.email, b.phone, b.address, b.cnic,
                   b.salary, b.num_dependents, b.reason, b.status, b.document_status,
                   b.risk_score, b.fraud_flags, b.submitted_at, b.updated_at,
                   b.rejection_reason, c.name as category_name
            FROM beneficiaries b
            LEFT JOIN categories c ON b.category_id = c.id
            WHERE b.id = %s
        """, (beneficiary_id,))

        beneficiary = cursor.fetchone()
        
        if not beneficiary:
            return jsonify({'error': 'Beneficiary profile not found'}), 404

        cursor.execute("""
            SELECT id, document_type, verification_status, upload_date, verification_notes, file_name, file_type, mongo_file_id
            FROM documents
            WHERE beneficiary_id = %s
            ORDER BY upload_date DESC
        """, (beneficiary_id,))
        documents = cursor.fetchall()

        return jsonify({
            'application': serialize_data(beneficiary),
            'documents': serialize_data(documents)
        }), 200

    except AuthError as e:
        return jsonify(e.error), e.status_code
    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Failed to fetch profile'}), 500
    except Exception as e:
        current_app.logger.error(f"Error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

@bp.route('/beneficiary/change-password', methods=['POST'])
@beneficiary_required
def change_beneficiary_password():
    """Beneficiary changes their password."""
    try:
        beneficiary_id = g.beneficiary_id
        data = request.json
        current_password = data.get('current_password')
        new_password = data.get('new_password')

        if not current_password or not new_password:
            return jsonify({'error': 'Current password and new password are required'}), 400

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT password FROM beneficiaries WHERE id = %s", (beneficiary_id,))
        beneficiary = cursor.fetchone()

        if not beneficiary or not check_password(beneficiary['password'], current_password):
            return jsonify({'error': 'Invalid current password'}), 401

        hashed_new_password = hash_password(new_password)
        cursor.execute("UPDATE beneficiaries SET password = %s WHERE id = %s", (hashed_new_password, beneficiary_id))
        
        cursor.execute("""
            INSERT INTO application_history (beneficiary_id, action, notes)
            VALUES (%s, 'Password Changed', 'Beneficiary changed their password')
        """, (beneficiary_id,))
        connection.commit()

        return jsonify({'message': 'Password updated successfully'}), 200

    except AuthError as e:
        return jsonify(e.error), e.status_code
    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Failed to update password'}), 500
    except Exception as e:
        current_app.logger.error(f"Error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

@bp.route('/beneficiary/upload-document', methods=['POST'])
@beneficiary_required
def upload_document():
    """Upload a document for a beneficiary."""
    try:
        beneficiary_id = g.beneficiary_id
        data = request.json
        
        if not data.get('fileData'):
            return jsonify({'error': 'No file data provided'}), 400
            
        mongo_file_id = save_to_gridfs(
            data['fileData'], 
            data['fileName'], 
            data.get('fileType', 'application/octet-stream')
        )
        
        connection = get_db()
        cursor = connection.cursor()
        
        cursor.execute("""
            INSERT INTO documents (beneficiary_id, document_type, file_name, file_type, mongo_file_id, upload_date)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (beneficiary_id, data.get('documentType', 'other'), data['fileName'], data.get('fileType'), mongo_file_id, datetime.now()))
        
        connection.commit()
        return jsonify({'message': 'File uploaded successfully', 'mongo_file_id': mongo_file_id}), 201
            
    except AuthError as e:
        return jsonify(e.error), e.status_code
    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Upload failed'}), 500
    except Exception as e:
        current_app.logger.error(f"Error: {e}")
        try:
            get_db().rollback()
        except Exception:
            pass
        return jsonify({'error': 'Internal server error'}), 500

@bp.route('/beneficiary/reupload-document/<int:doc_id>', methods=['POST'])
@beneficiary_required
def reupload_document(doc_id):
    """Replace a rejected document with a new one."""
    try:
        beneficiary_id = g.beneficiary_id
        data = request.json

        if not data.get('fileData'):
            return jsonify({'error': 'No file data provided'}), 400

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT d.id, d.verification_status, d.mongo_file_id, b.status as app_status
            FROM documents d
            JOIN beneficiaries b ON d.beneficiary_id = b.id
            WHERE d.id = %s AND d.beneficiary_id = %s
        """, (doc_id, beneficiary_id))
        doc = cursor.fetchone()

        if not doc:
            return jsonify({'error': 'Document not found'}), 404
        if doc['verification_status'] != 'rejected':
            return jsonify({'error': 'Only rejected documents can be re-uploaded'}), 400
        if doc['app_status'] == 'rejected':
            return jsonify({'error': 'Cannot re-upload documents for a rejected application'}), 400

        new_mongo_id = save_to_gridfs(
            data['fileData'],
            data['fileName'],
            data.get('fileType', 'application/octet-stream')
        )

        cursor.execute("""
            UPDATE documents
            SET mongo_file_id = %s,
                file_name = %s,
                file_type = %s,
                verification_status = 'pending',
                verification_notes = NULL,
                verified_by = NULL,
                verified_at = NULL,
                upload_date = %s
            WHERE id = %s
        """, (new_mongo_id, data['fileName'],
              data.get('fileType', 'application/octet-stream'),
              datetime.now(), doc_id))

        cursor.execute("""
            INSERT INTO application_history (beneficiary_id, action, notes)
            VALUES (%s, 'Document Re-uploaded', %s)
        """, (beneficiary_id, f"Document ID {doc_id} re-uploaded after rejection"))

        connection.commit()
        return jsonify({'message': 'Document re-uploaded successfully. Status reset to pending.'}), 200

    except Exception as e:
        current_app.logger.error(f"Reupload error: {e}")
        try:
            connection = get_db()
            connection.rollback()
        except Exception:
            pass
        return jsonify({'error': 'Re-upload failed'}), 500

@bp.route('/document/<mongo_file_id>', methods=['GET'])
def serve_document(mongo_file_id):
    """Serve a document file from MongoDB GridFS."""
    try:
        file_bytes, content_type = get_from_gridfs(mongo_file_id)
        return Response(file_bytes, mimetype=content_type, 
                        headers={'Content-Disposition': 'inline'})
    except Exception as e:
        current_app.logger.error(f"Document serve error: {e}")
        return jsonify({'error': 'Document not found'}), 404

@bp.route('/track/<tracking_id>', methods=['GET'])
def track_application(tracking_id):
    """Track application status with detailed information"""
    try:
        if not tracking_id or not tracking_id.strip():
            return jsonify({'error': 'Tracking ID is required'}), 400
        
        connection = get_db()
        cursor = connection.cursor(dictionary=True)
        
        cursor.execute("""
            SELECT b.id, b.tracking_id, b.full_name, b.email, b.phone, b.address, b.cnic,
                   b.salary, b.num_dependents, b.status, 
                   b.document_status, b.submitted_at, b.updated_at, b.reason,
                   b.risk_score, b.rejection_reason, c.name as category_name
            FROM beneficiaries b
            LEFT JOIN categories c ON b.category_id = c.id
            WHERE b.tracking_id = %s
        """, (tracking_id.strip().upper(),))
        
        beneficiary = cursor.fetchone()
        
        if not beneficiary:
            return jsonify({
                'found': False,
                'message': 'No application found with this tracking ID'
            }), 404
        
        cursor.execute("""
            SELECT id, document_type, verification_status, upload_date, verification_notes, file_name, file_type, mongo_file_id
            FROM documents
            WHERE beneficiary_id = %s
            ORDER BY upload_date DESC
        """, (beneficiary['id'],))
        documents = cursor.fetchall()
        
        qr_code = generate_qr_code(beneficiary['tracking_id'])
        
        return jsonify({
            'found': True,
            'application': serialize_data(beneficiary),
            'documents': serialize_data(documents),
            'qr_code': qr_code
        }), 200
            
    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Failed to track application'}), 500
    except Exception as e:
        current_app.logger.error(f"Error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

@bp.route('/categories', methods=['GET'])
def get_categories():
    """Get all active categories"""
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id, name, description, max_amount FROM categories WHERE active = TRUE ORDER BY name")
        categories = cursor.fetchall()
        return jsonify({'categories': serialize_data(categories)}), 200
    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Failed to fetch categories'}), 500
    except Exception as e:
        current_app.logger.error(f"Error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

# ADMIN ROUTES

@bp.route('/admin/login', methods=['POST'])
def admin_login():
    """Admin login"""
    try:
        data = request.json
        username = data.get('username')
        password = data.get('password')

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT id, username, password, role FROM admin WHERE username = %s", (username,))
        admin = cursor.fetchone()

        if not admin or not check_password(admin['password'], password):
            return jsonify({'error': 'Invalid username or password'}), 401

        return jsonify({
            'message': 'Admin login successful',
            'admin': {'id': admin['id'], 'username': admin['username'], 'role': admin['role']}
        }), 200

    except Error as e:
        current_app.logger.error(f"Database error: {e}")
        return jsonify({'error': 'Login failed'}), 500

@bp.route('/admin/statistics', methods=['GET'])
@admin_required
def get_admin_statistics():
    """Get overall statistics + chart data for dashboard"""
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                COUNT(*) as total_applications,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END) as under_review,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
                SUM(CASE WHEN risk_score >= 7 THEN 1 ELSE 0 END) as high_risk
            FROM beneficiaries
        """)
        overall = cursor.fetchone()

        cursor.execute("""
            SELECT
                DATE_FORMAT(submitted_at, '%b %Y') as month,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected
            FROM beneficiaries
            WHERE submitted_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(submitted_at, '%Y-%m'), DATE_FORMAT(submitted_at, '%b %Y')
            ORDER BY MIN(submitted_at) ASC
        """)
        monthly = cursor.fetchall()

        cursor.execute("""
            SELECT
                c.name as category,
                COUNT(b.id) as total,
                SUM(CASE WHEN b.status = 'approved' THEN 1 ELSE 0 END) as approved
            FROM categories c
            LEFT JOIN beneficiaries b ON c.id = b.category_id
            WHERE c.active = TRUE
            GROUP BY c.id, c.name
            ORDER BY total DESC
        """)
        by_category = cursor.fetchall()

        return jsonify({
            'overall': overall,
            'monthly': serialize_data(monthly),
            'by_category': serialize_data(by_category)
        }), 200

    except Error as e:
        return jsonify({'error': str(e)}), 500

@bp.route('/admin/beneficiaries', methods=['GET'])
@admin_required
def get_all_beneficiaries():
    """Get paginated list of beneficiaries"""
    try:
        page = int(request.args.get('page', 1))
        per_page = int(request.args.get('per_page', 10))
        offset = (page - 1) * per_page
        search = request.args.get('search', '')
        status = request.args.get('status', '')
        
        connection = get_db()
        cursor = connection.cursor(dictionary=True)
        
        query = "SELECT id, tracking_id, full_name, status, risk_score FROM beneficiaries WHERE 1=1"
        params = []
        
        if search:
            query += " AND (full_name LIKE %s OR tracking_id LIKE %s)"
            params.extend([f"%{search}%", f"%{search}%"])
        
        if status:
            query += " AND status = %s"
            params.append(status)

        risk_level = request.args.get('risk_level', '')
        if risk_level == 'high':
            query += " AND risk_score >= 7"
        elif risk_level == 'medium':
            query += " AND risk_score >= 4 AND risk_score < 7"
        elif risk_level == 'low':
            query += " AND risk_score < 4"
            
        query += " ORDER BY submitted_at DESC LIMIT %s OFFSET %s"
        params.extend([per_page, offset])
        
        cursor.execute(query, params)
        beneficiaries = cursor.fetchall()
        
        count_query = "SELECT COUNT(*) as total FROM beneficiaries WHERE 1=1"
        count_params = []
        if search:
            count_query += " AND (full_name LIKE %s OR tracking_id LIKE %s)"
            count_params.extend([f"%{search}%", f"%{search}%"])
        if status:
            count_query += " AND status = %s"
            count_params.append(status)
            
        cursor.execute(count_query, count_params)
        total = cursor.fetchone()['total']
        
        return jsonify({
            'data': serialize_data(beneficiaries),
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total': total,
                'total_pages': (total + per_page - 1) // per_page
            }
        }), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500

@bp.route('/admin/beneficiary/<int:id>', methods=['GET'])
@admin_required
def get_beneficiary_details(id):
    """Get full details of a single beneficiary"""
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)
        
        cursor.execute("""
            SELECT id, tracking_id, full_name, email, phone, address, cnic,
                   salary, num_dependents, status, document_status,
                   risk_score, fraud_flags, reason, submitted_at, updated_at, rejection_reason
            FROM beneficiaries WHERE id = %s
        """, (id,))
        beneficiary = cursor.fetchone()
        
        if not beneficiary:
            return jsonify({'error': 'Beneficiary not found'}), 404
            
        cursor.execute("""
            SELECT id, document_type, file_name, upload_date, verification_status, verification_notes, mongo_file_id 
            FROM documents WHERE beneficiary_id = %s
        """, (id,))
        documents = cursor.fetchall()
        
        return jsonify({
            'beneficiary': serialize_data(beneficiary),
            'documents': serialize_data(documents)
        }), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500

@bp.route('/admin/beneficiary/<int:id>/status', methods=['PUT'])
@admin_required
def update_beneficiary_status(id):
    """Update beneficiary status and add history entry"""
    try:
        data = request.json
        new_status = data.get('status')
        rejection_reason = data.get('rejection_reason', '')

        if new_status not in ['pending', 'under_review', 'approved', 'rejected']:
            return jsonify({'error': 'Invalid status value'}), 400
        
        connection = get_db()
        cursor = connection.cursor()
        
        cursor.execute("SELECT status FROM beneficiaries WHERE id = %s", (id,))
        result = cursor.fetchone()
        if not result:
            return jsonify({'error': 'Beneficiary not found'}), 404
        old_status = result[0]
        
        cursor.execute("""
            UPDATE beneficiaries 
            SET status = %s, rejection_reason = %s, updated_at = %s 
            WHERE id = %s
        """, (new_status, rejection_reason, datetime.now(), id))
        
        # Add history
        cursor.execute("""
            INSERT INTO application_history (beneficiary_id, action, old_status, new_status, notes)
            VALUES (%s, 'Status Change', %s, %s, %s)
        """, (id, old_status, new_status, f"Status updated by admin. Reason: {rejection_reason}" if rejection_reason else "Status updated by admin"))
        
        connection.commit()

        try:
            cursor2 = connection.cursor(dictionary=True)
            cursor2.execute("SELECT email, full_name, tracking_id FROM beneficiaries WHERE id = %s", (id,))
            ben = cursor2.fetchone()
            cursor2.close()
            if ben:
                reason_text = f"\n\nReason: {rejection_reason}" if rejection_reason else ""
                send_email(
                    ben['email'],
                    f'Application Status Update - Verified Donations',
                    f"""Dear {ben['full_name']},

Your application status has been updated.

Tracking ID: {ben['tracking_id']}
New Status: {new_status.upper().replace('_', ' ')}{reason_text}

Log in to your account for full details.

Best regards,
Verified Donations Team"""
                )
        except Exception as email_err:
            current_app.logger.warning(f"Status update email failed: {email_err}")

        return jsonify({'message': 'Status updated successfully'}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500

@bp.route('/admin/verify-document', methods=['POST'])
@admin_required
def verify_document():
    """Verify or reject a document"""
    try:
        data = request.json
        doc_id = data.get('document_id')
        status = data.get('status')
        notes = data.get('notes', '')

        if not doc_id:
            return jsonify({'error': 'document_id is required'}), 400
        if status not in ['verified', 'rejected']:
            return jsonify({'error': 'status must be verified or rejected'}), 400
        
        connection = get_db()
        cursor = connection.cursor()
        
        cursor.execute("""
            UPDATE documents 
            SET verification_status = %s, verification_notes = %s, verified_at = %s
            WHERE id = %s
        """, (status, notes, datetime.now(), doc_id))
        
        cursor3 = connection.cursor(dictionary=True)
        cursor3.execute("""
            SELECT beneficiary_id,
                   SUM(CASE WHEN verification_status = 'verified' THEN 1 ELSE 0 END) as verified_count,
                   SUM(CASE WHEN verification_status = 'rejected' THEN 1 ELSE 0 END) as rejected_count,
                   COUNT(*) as total_count
            FROM documents WHERE id = %s
        """, (doc_id,))
        doc_row = cursor3.fetchone()
        if doc_row and doc_row['beneficiary_id']:
            ben_id = doc_row['beneficiary_id']
            cursor3.execute("""
                SELECT
                    SUM(CASE WHEN verification_status = 'verified' THEN 1 ELSE 0 END) as v,
                    SUM(CASE WHEN verification_status = 'rejected' THEN 1 ELSE 0 END) as r,
                    COUNT(*) as t
                FROM documents WHERE beneficiary_id = %s
            """, (ben_id,))
            counts = cursor3.fetchone()
            if counts['t'] > 0:
                if counts['v'] == counts['t']:
                    new_doc_status = 'verified'
                elif counts['r'] > 0:
                    new_doc_status = 'rejected'
                else:
                    new_doc_status = 'pending'
                cursor3.execute("UPDATE beneficiaries SET document_status = %s WHERE id = %s",
                                (new_doc_status, ben_id))
                # If all docs verified, advance application to under_review
                if new_doc_status == 'verified':
                    cursor3.execute("""
                        UPDATE beneficiaries SET status = 'under_review'
                        WHERE id = %s AND status = 'pending'
                    """, (ben_id,))
        cursor3.close()

        connection.commit()

        try:
            cursor2 = connection.cursor(dictionary=True)
            cursor2.execute("""
                SELECT b.email, b.full_name, b.tracking_id, d.file_name, d.document_type
                FROM documents d JOIN beneficiaries b ON d.beneficiary_id = b.id
                WHERE d.id = %s
            """, (doc_id,))
            doc_info = cursor2.fetchone()
            cursor2.close()
            if doc_info:
                status_text = "VERIFIED" if status == 'verified' else "REJECTED"
                notes_text = f"\n\nAdmin Notes: {notes}" if notes else ""
                send_email(
                    doc_info['email'],
                    f'Document {status_text} - Verified Donations',
                    f"""Dear {doc_info['full_name']},

Your document has been reviewed.

Tracking ID: {doc_info['tracking_id']}
Document: {doc_info['document_type'].replace('_', ' ').title()}
Status: {status_text}{notes_text}

{"Your document has been verified. No further action is needed for this document." if status == 'verified' else "Please log in to re-upload the corrected document."}

Best regards,
Verified Donations Team"""
                )
        except Exception as email_err:
            current_app.logger.warning(f"Document verify email failed: {email_err}")

        return jsonify({'message': 'Document status updated'}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
