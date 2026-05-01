# Verified Beneficiary System

A Flask-based web application for managing and verifying beneficiary donation applications, with polyglot persistence using MySQL and MongoDB.

## Group Members

| Name | Roll No |
|------|---------|
| Muhammad Sohaib Hafeez | 24F-CS-085 |
| Maham Siddiqui | 24F-CS-070 |

**Course:** Advanced Database Management Systems (CS-2202)  
**Institution:** Dawood University of Engineering & Technology (DUET), Karachi

---

## Features

- **Beneficiary Registration** — CNIC, phone, and email validation with Pakistani format support
- **Fraud Detection** — Risk scoring engine based on duplicate CNIC, phone, address, and salary anomalies
- **JWT Authentication** — Role-based access for beneficiaries and admins
- **Document Management** — GridFS (MongoDB) for binary document storage linked via MySQL
- **QR Code Tracking** — Auto-generated QR codes for each application's tracking ID
- **Email Notifications** — SMTP-based notifications for registration, status changes, and document updates
- **Admin Dashboard** — Statistics, monthly trends, category breakdown, bulk operations
- **Application History** — Full audit trail for every status change

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python / Flask |
| Relational DB | MySQL (`beneficiary_system3`) |
| Document DB | MongoDB (`documents_db`) + GridFS |
| Auth | JWT (PyJWT) + Werkzeug password hashing |
| Email | Flask-Mail (Gmail SMTP) |
| Frontend | Vanilla JS + CSS (Glassmorphism UI) |

## Project Structure

```
Verified_Beneficiary_System/
├── main.py                    # App factory & entry point
├── config.py                  # Configuration from environment variables
├── extensions.py              # Flask extension instances
├── auth.py                    # JWT generation/decoding & password hashing
├── routes.py                  # All API endpoints (beneficiary + admin)
├── utils.py                   # DB helpers, GridFS, fraud detection, QR, email
├── index.html                 # Single-page frontend
├── scripts.js                 # Frontend JS logic
├── styles.css                 # UI styles
├── Beneficiary System3.sql    # MySQL schema & seed data
├── requirements.txt           # Python dependencies
└── .env.example               # Environment variable template
```

## Setup

### 1. Clone & Install

```bash
git clone https://github.com/M-sohaib-Hafeez/Verified_Beneficiary_System.git
cd Verified_Beneficiary_System
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your actual credentials
```

### 3. Set Up MySQL

```bash
mysql -u root -p < "Beneficiary System3.sql"
```

### 4. Start MongoDB with Replica Set

```bash
mongod --replSet rs0
# In mongo shell:
rs.initiate()
```

### 5. Run the Server

```bash
python main.py
```

Server runs at `http://localhost:5000`

## API Endpoints

### Public
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/register` | Register new beneficiary |
| POST | `/login` | Beneficiary login |
| POST | `/forgot-password` | Request password reset |
| POST | `/reset-password` | Reset password with token |
| GET | `/track/<tracking_id>` | Track application status |
| GET | `/categories` | List benefit categories |

### Beneficiary (JWT required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/beneficiary/profile` | Get profile & documents |
| POST | `/beneficiary/upload-document` | Upload document to GridFS |
| GET | `/beneficiary/document/<id>` | Retrieve document |
| POST | `/beneficiary/resubmit-document/<id>` | Resubmit rejected document |

### Admin (Role header required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/admin/login` | Admin login |
| GET | `/admin/statistics` | Dashboard statistics |
| GET | `/admin/beneficiaries` | Paginated beneficiary list |
| PUT | `/admin/beneficiary/<id>/status` | Update application status |
| GET | `/admin/document/<id>` | Admin document access |
| PUT | `/admin/document/<id>/verify` | Verify/reject document |
| POST | `/admin/bulk-action` | Bulk approve/reject/delete |
| GET | `/admin/export` | Export beneficiaries to CSV |
| GET | `/health` | Health check |
