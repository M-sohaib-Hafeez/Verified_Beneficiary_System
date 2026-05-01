-- ============================================================
--  BENEFICIARY SYSTEM v4.0 — COMPLETE DATABASE RESET SCRIPT
--  Run this to get a fresh, clean database from scratch.
--  Safe to run multiple times (DROP + CREATE pattern).
-- ============================================================

-- ============================================================
--  STEP 1: DROP AND RECREATE THE DATABASE
-- ============================================================

DROP DATABASE IF EXISTS beneficiary_system3;
CREATE DATABASE beneficiary_system3
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE beneficiary_system3;

-- ============================================================
--  STEP 2: BASE TABLES (order matters — no FK violations)
-- ============================================================

-- Admin Table
CREATE TABLE admin (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    username    VARCHAR(50)  UNIQUE NOT NULL,
    password    VARCHAR(255) NOT NULL,
    email       VARCHAR(100),
    role        ENUM('super_admin', 'verifier', 'viewer') NOT NULL DEFAULT 'viewer',
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Categories Table
CREATE TABLE categories (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    max_amount  DECIMAL(10, 2),
    active      BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Rejection Reasons Templates
CREATE TABLE rejection_reasons (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    reason_code VARCHAR(50) UNIQUE NOT NULL,
    reason_text TEXT NOT NULL,
    category    ENUM('document_issue', 'eligibility', 'fraud', 'other') DEFAULT 'other',
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System Settings Table
CREATE TABLE system_settings (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    setting_key   VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    description   TEXT,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
--  STEP 3: DEPENDENT TABLES
-- ============================================================

-- Beneficiaries Table
CREATE TABLE beneficiaries (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    tracking_id      VARCHAR(20)  UNIQUE NOT NULL,
    full_name        VARCHAR(100) NOT NULL,
    email            VARCHAR(100) NOT NULL,
    phone            VARCHAR(20)  NOT NULL,
    address          TEXT         NOT NULL,
    cnic             VARCHAR(20)  NOT NULL,
    salary           DECIMAL(10, 2) NOT NULL,
    num_dependents   INT          NOT NULL,
    category_id      INT,
    reason           TEXT,
    status           ENUM('pending', 'under_review', 'approved', 'rejected') DEFAULT 'pending',
    document_status  ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    risk_score       INT          DEFAULT 0,
    fraud_flags      TEXT,
    rejection_reason TEXT,
    submitted_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    approved_at      TIMESTAMP NULL,
    approved_by      INT NULL,
    password         VARCHAR(255) NULL,
    last_login       TIMESTAMP NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (approved_by) REFERENCES admin(id),
    INDEX idx_email        (email),
    INDEX idx_cnic         (cnic),
    INDEX idx_status       (status),
    INDEX idx_tracking_id  (tracking_id),
    INDEX idx_doc_status   (document_status),
    INDEX idx_risk_score   (risk_score),
    INDEX idx_submitted_at (submitted_at)
);

-- Documents Table
CREATE TABLE documents (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    beneficiary_id      INT NOT NULL,
    document_type       ENUM('cnic_front', 'cnic_back', 'income_proof', 'utility_bill', 'other') NOT NULL,
    file_name           VARCHAR(255) NOT NULL,
    file_type           VARCHAR(50)  NULL,
    mongo_file_id       VARCHAR(50)  NULL,
    upload_date         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    verification_notes  TEXT,
    verified_by         INT NULL,
    verified_at         TIMESTAMP NULL,
    FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE CASCADE,
    FOREIGN KEY (verified_by)    REFERENCES admin(id),
    INDEX idx_beneficiary (beneficiary_id)
);

-- Password Reset Tokens Table
CREATE TABLE password_reset_tokens (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    beneficiary_id INT NOT NULL,
    token          VARCHAR(100) UNIQUE NOT NULL,
    expires_at     DATETIME NOT NULL,
    used           BOOLEAN DEFAULT FALSE,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE CASCADE,
    INDEX idx_token (token)
);

-- Application History / Audit Log
CREATE TABLE application_history (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    beneficiary_id INT NOT NULL,
    action         VARCHAR(100) NOT NULL,
    old_status     VARCHAR(50),
    new_status     VARCHAR(50),
    changed_by     INT NULL,
    notes          TEXT,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by)     REFERENCES admin(id),
    INDEX idx_beneficiary (beneficiary_id)
);

-- Fraud Log Table
CREATE TABLE fraud_log (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    beneficiary_id   INT NOT NULL,
    flag_type        VARCHAR(100) NOT NULL,
    flag_description TEXT NOT NULL,
    severity         ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    detected_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved         BOOLEAN DEFAULT FALSE,
    resolved_at      TIMESTAMP NULL,
    resolved_by      INT NULL,
    resolution_notes TEXT,
    FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE CASCADE,
    FOREIGN KEY (resolved_by)    REFERENCES admin(id),
    INDEX idx_beneficiary (beneficiary_id)
);

-- Email Logs Table
CREATE TABLE email_logs (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    beneficiary_id INT NOT NULL,
    email_type     ENUM('application_submitted', 'status_update', 'document_verified', 'rejection') NOT NULL,
    recipient_email VARCHAR(100) NOT NULL,
    subject        VARCHAR(255) NOT NULL,
    content        TEXT NOT NULL,
    sent_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status         ENUM('sent', 'failed') DEFAULT 'sent',
    error_message  TEXT,
    FOREIGN KEY (beneficiary_id) REFERENCES beneficiaries(id) ON DELETE CASCADE,
    INDEX idx_beneficiary (beneficiary_id),
    INDEX idx_email_type  (email_type),
    INDEX idx_sent_at     (sent_at)
);

-- Bulk Operations Log
CREATE TABLE bulk_operations (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    operation_type ENUM('approve', 'reject', 'delete', 'export') NOT NULL,
    admin_id       INT NOT NULL,
    items_count    INT NOT NULL,
    success_count  INT DEFAULT 0,
    failed_count   INT DEFAULT 0,
    details        JSON,
    started_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at   TIMESTAMP NULL,
    status         ENUM('in_progress', 'completed', 'failed') DEFAULT 'in_progress',
    FOREIGN KEY (admin_id) REFERENCES admin(id),
    INDEX idx_operation_type (operation_type),
    INDEX idx_admin          (admin_id),
    INDEX idx_status         (status)
);

-- ============================================================
--  STEP 4: VIEWS
-- ============================================================

CREATE OR REPLACE VIEW dashboard_stats AS
SELECT
    COALESCE(COUNT(*), 0)                                                          AS total_applications,
    COALESCE(SUM(CASE WHEN status = 'pending'      THEN 1 ELSE 0 END), 0)         AS pending,
    COALESCE(SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END), 0)         AS under_review,
    COALESCE(SUM(CASE WHEN status = 'approved'     THEN 1 ELSE 0 END), 0)         AS approved,
    COALESCE(SUM(CASE WHEN status = 'rejected'     THEN 1 ELSE 0 END), 0)         AS rejected,
    COALESCE(SUM(CASE WHEN document_status = 'pending'  THEN 1 ELSE 0 END), 0)    AS docs_pending,
    COALESCE(SUM(CASE WHEN document_status = 'verified' THEN 1 ELSE 0 END), 0)    AS docs_verified,
    COALESCE(SUM(CASE WHEN risk_score >= 7                THEN 1 ELSE 0 END), 0)  AS high_risk,
    COALESCE(SUM(CASE WHEN risk_score >= 4 AND risk_score < 7 THEN 1 ELSE 0 END), 0) AS medium_risk,
    COALESCE(SUM(CASE WHEN risk_score < 4                 THEN 1 ELSE 0 END), 0)  AS low_risk,
    COALESCE(AVG(risk_score), 0)                                                   AS avg_risk_score,
    COALESCE(COUNT(DISTINCT category_id), 0)                                       AS active_categories
FROM beneficiaries;

CREATE OR REPLACE VIEW monthly_trends AS
SELECT
    DATE_FORMAT(submitted_at, '%Y-%m')                                    AS month,
    COUNT(*)                                                               AS total_applications,
    SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)                  AS approved,
    SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END)                  AS rejected,
    ROUND(AVG(risk_score), 2)                                             AS avg_risk_score
FROM beneficiaries
WHERE submitted_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
GROUP BY DATE_FORMAT(submitted_at, '%Y-%m')
ORDER BY month DESC;

CREATE OR REPLACE VIEW category_performance AS
SELECT
    c.name                                                                 AS category_name,
    COUNT(b.id)                                                            AS total_applications,
    COALESCE(SUM(CASE WHEN b.status = 'approved' THEN 1 ELSE 0 END), 0)  AS approved,
    COALESCE(SUM(CASE WHEN b.status = 'rejected' THEN 1 ELSE 0 END), 0)  AS rejected,
    CASE
        WHEN COUNT(b.id) > 0
        THEN ROUND(COALESCE(SUM(CASE WHEN b.status = 'approved' THEN 1 ELSE 0 END), 0) * 100.0 / COUNT(b.id), 2)
        ELSE 0
    END                                                                    AS approval_rate,
    COALESCE(AVG(b.risk_score), 0)                                        AS avg_risk_score
FROM categories c
LEFT JOIN beneficiaries b ON c.id = b.category_id
WHERE c.active = TRUE
GROUP BY c.id, c.name
ORDER BY total_applications DESC;

-- ============================================================
--  STEP 5: STORED PROCEDURES
-- ============================================================

DELIMITER //

CREATE PROCEDURE UpdateApplicationStatus(
    IN  p_beneficiary_id   INT,
    IN  p_new_status       VARCHAR(20),
    IN  p_admin_id         INT,
    IN  p_rejection_reason TEXT
)
BEGIN
    DECLARE v_old_status  VARCHAR(20);
    DECLARE v_email       VARCHAR(100);
    DECLARE v_tracking_id VARCHAR(20);

    SELECT status, email, tracking_id
    INTO   v_old_status, v_email, v_tracking_id
    FROM   beneficiaries WHERE id = p_beneficiary_id;

    UPDATE beneficiaries
    SET    status           = p_new_status,
           updated_at       = NOW(),
           rejection_reason = CASE
               WHEN p_new_status = 'rejected' AND p_rejection_reason IS NOT NULL
               THEN p_rejection_reason
               ELSE rejection_reason
           END
    WHERE  id = p_beneficiary_id;

    INSERT INTO application_history (beneficiary_id, action, old_status, new_status, changed_by, notes)
    VALUES (p_beneficiary_id, 'Status Update', v_old_status, p_new_status, p_admin_id,
            CONCAT('Updated by admin #', p_admin_id));

    INSERT INTO email_logs (beneficiary_id, email_type, recipient_email, subject, content)
    VALUES (p_beneficiary_id, 'status_update', v_email,
            CONCAT('Application Status Updated: ', UPPER(p_new_status)),
            CONCAT('Your application ', v_tracking_id, ' status changed from ', v_old_status,
                   ' to ', p_new_status,
                   CASE WHEN p_new_status = 'rejected' AND p_rejection_reason IS NOT NULL
                        THEN CONCAT('. Reason: ', p_rejection_reason) ELSE '' END));
END //

DELIMITER ;

-- ============================================================
--  STEP 6: TRIGGERS
-- ============================================================

DELIMITER //

CREATE TRIGGER after_beneficiary_insert
AFTER INSERT ON beneficiaries
FOR EACH ROW
BEGIN
    INSERT INTO email_logs (beneficiary_id, email_type, recipient_email, subject, content)
    VALUES (NEW.id, 'application_submitted', NEW.email,
            'Application Submitted Successfully',
            CONCAT('Thank you for submitting your application. Your Tracking ID is: ',
                   NEW.tracking_id, '. You can track your application status using this ID.'));
END //

CREATE TRIGGER after_document_verification
AFTER UPDATE ON documents
FOR EACH ROW
BEGIN
    DECLARE v_beneficiary_email VARCHAR(100);
    IF OLD.verification_status != NEW.verification_status THEN
        SELECT email INTO v_beneficiary_email
        FROM   beneficiaries WHERE id = NEW.beneficiary_id;

        INSERT INTO email_logs (beneficiary_id, email_type, recipient_email, subject, content)
        VALUES (NEW.beneficiary_id, 'document_verified', v_beneficiary_email,
                CONCAT('Document Verification: ', UPPER(NEW.verification_status)),
                CONCAT('Your document "', NEW.file_name, '" has been ', NEW.verification_status,
                       CASE WHEN NEW.verification_notes IS NOT NULL
                            THEN CONCAT('. Notes: ', NEW.verification_notes) ELSE '' END));
    END IF;
END //

CREATE TRIGGER after_beneficiary_status_change
AFTER UPDATE ON beneficiaries
FOR EACH ROW
BEGIN
    IF OLD.status != NEW.status THEN
        INSERT INTO application_history (beneficiary_id, action, old_status, new_status, notes)
        VALUES (NEW.id, 'Status Changed', OLD.status, NEW.status, 'Automatic status update');
    END IF;
END //

DELIMITER ;

-- ============================================================
--  STEP 7: DEFAULT / SEED DATA
-- ============================================================

-- Admin Users (3 roles)
INSERT INTO admin (username, password, email, role) VALUES
('admin',    'admin123',    'admin@verifieddonations.com',    'super_admin'),
('verifier', 'verifier123', 'verifier@verifieddonations.com', 'verifier'),
('viewer',   'viewer123',   'viewer@verifieddonations.com',   'viewer');

-- Aid Categories
INSERT INTO categories (name, description, max_amount, active) VALUES
('Emergency Help',    'Urgent financial assistance for immediate needs',     50000.00,  TRUE),
('Food Support',      'Monthly food assistance and grocery support',         15000.00,  TRUE),
('Education Support', 'School fees, books, and educational expenses',        30000.00,  TRUE),
('Monthly Aid',       'Regular monthly financial assistance',                20000.00,  TRUE),
('Medical Support',   'Healthcare and medical treatment expenses',          100000.00,  TRUE),
('Housing Support',   'Rent and housing-related assistance',                 25000.00,  TRUE);

-- Rejection Reason Templates
INSERT INTO rejection_reasons (reason_code, reason_text, category) VALUES
('DOC_INVALID',      'Invalid or unclear documents provided',               'document_issue'),
('DOC_EXPIRED',      'Submitted documents are expired',                     'document_issue'),
('DOC_MISSING',      'Required documents are missing',                      'document_issue'),
('INCOME_HIGH',      'Income exceeds eligibility criteria',                 'eligibility'),
('DEPENDENTS_LOW',   'Number of dependents is below threshold',             'eligibility'),
('DUPLICATE_APP',    'Duplicate application detected',                      'fraud'),
('INFO_MISMATCH',    'Information mismatch in documents',                   'fraud'),
('ADDRESS_INVALID',  'Invalid or non-verifiable address',                   'eligibility'),
('CATEGORY_MISMATCH','Does not qualify for selected category',              'eligibility'),
('OTHER',            'Other reasons (specified in notes)',                   'other');

-- System Settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('system_name',      'Verified Donations System', 'Name of the system'),
('system_version',   '4.0',                       'Current system version'),
('email_enabled',    'true',                      'Enable email notifications'),
('smtp_host',        'smtp.gmail.com',            'SMTP server host'),
('smtp_port',        '587',                       'SMTP server port'),
('max_file_size_mb', '10',                        'Maximum file upload size in MB'),
('default_timezone', 'UTC',                       'System timezone');

-- ============================================================
--  STEP 8: DUMMY BENEFICIARY RECORDS (10 records, all statuses)
--  NOTE: Triggers will auto-insert email_log rows on INSERT.
--  Disable triggers temporarily so we control the data cleanly.
-- ============================================================

-- Temporarily disable triggers for clean dummy insert
SET @OLD_SQL_MODE = @@SQL_MODE;
SET SESSION sql_mode = 'NO_ENGINE_SUBSTITUTION';

-- We insert with explicit submitted_at to get varied dates

INSERT INTO beneficiaries
    (tracking_id, full_name, email, phone, cnic, address,
     salary, num_dependents, category_id, reason,
     status, document_status, risk_score, submitted_at)
VALUES
-- 1. Pending — no documents yet
('BEN-A1B2C3', 'Ahmed Raza Khan',
 'ahmed.raza@gmail.com', '+923001234567', '42101-1234567-1',
 'House 12, Block 5, Gulshan-e-Iqbal, Karachi',
 14000.00, 4, 2, 'Family of 6 struggling with food expenses after job loss.',
 'pending', 'pending', 1,
 DATE_SUB(NOW(), INTERVAL 10 DAY)),

-- 2. Pending — documents uploaded, waiting verification
('BEN-D4E5F6', 'Fatima Bibi',
 'fatima.bibi@yahoo.com', '+923119876543', '35202-9876543-2',
 'Street 4, Ghosia Colony, Lahore',
 10500.00, 5, 3, 'Three school-going children, need help with fees and books.',
 'pending', 'pending', 2,
 DATE_SUB(NOW(), INTERVAL 8 DAY)),

-- 3. Under Review — documents verified, awaiting admin decision
('BEN-G7H8I9', 'Sara Noor Ahmed',
 'sara.noor@hotmail.com', '+923221112233', '61101-1122334-3',
 'Flat 7, Paradise Apartments, F-8/3, Islamabad',
 17500.00, 3, 1, 'Husband hospitalized with heart condition, need emergency funds.',
 'under_review', 'verified', 3,
 DATE_SUB(NOW(), INTERVAL 15 DAY)),

-- 4. Approved — fully processed
('BEN-J1K2L3', 'Muhammad Usman',
 'usman.malik@gmail.com', '+923334445556', '42301-4455667-4',
 'House 99, Hayatabad Phase 3, Peshawar',
 8500.00, 6, 4, 'Widower supporting 6 children on daily wage income.',
 'approved', 'verified', 0,
 DATE_SUB(NOW(), INTERVAL 30 DAY)),

-- 5. Rejected — income too high
('BEN-M4N5O6', 'Zara Hussain',
 'zara.h@outlook.com', '+923451234567', '54400-7788990-5',
 'Bungalow 3, DHA Phase 2, Lahore',
 65000.00, 2, 5, 'Requesting medical support for elective procedure.',
 'rejected', 'verified', 4,
 DATE_SUB(NOW(), INTERVAL 20 DAY)),

-- 6. Under Review — high risk score (possible duplicate CNIC area)
('BEN-P7Q8R9', 'Imran Shahid',
 'imran.shahid@gmail.com', '+923561234567', '42101-1234567-6',
 'Room 5, Orangi Town Sector 11-C, Karachi',
 9000.00, 7, 1, 'Family displaced after house fire, urgent shelter support needed.',
 'under_review', 'verified', 6,
 DATE_SUB(NOW(), INTERVAL 5 DAY)),

-- 7. Pending — recently submitted
('BEN-S1T2U3', 'Hina Baig',
 'hina.baig88@gmail.com', '+923001239876', '13101-8877665-7',
 'Village Dhoke Elahi Bakhsh, Rawalpindi',
 7200.00, 5, 6, 'Renting a single room for 7 people. Need housing assistance.',
 'pending', 'pending', 1,
 DATE_SUB(NOW(), INTERVAL 2 DAY)),

-- 8. Approved — education support
('BEN-V4W5X6', 'Khalid Mehmood',
 'khalid.mehmood@gmail.com', '+923214567890', '36302-5544332-8',
 'House 22, Model Town Extension, Multan',
 11000.00, 4, 3, 'Two children in university, one in matric. Cannot afford fees.',
 'approved', 'verified', 0,
 DATE_SUB(NOW(), INTERVAL 45 DAY)),

-- 9. Rejected — document mismatch fraud flag
('BEN-Y7Z8A9', 'Nadia Qureshi',
 'nadia.q@gmail.com', '+923339988776', '42000-3322110-9',
 'Flat 2B, Lucky Star Apartments, Clifton, Karachi',
 13000.00, 3, 2, 'Single mother, need food support for children.',
 'rejected', 'rejected', 8,
 DATE_SUB(NOW(), INTERVAL 12 DAY)),

-- 10. Under Review — medical support, large family
('BEN-B1C2D3', 'Abdul Rehman Siddiqui',
 'ar.siddiqui@gmail.com', '+923451122334', '42201-6677889-0',
 'House 55, Nazimabad No. 3, Karachi',
 16000.00, 8, 5, 'Wife diagnosed with cancer. Medical bills exceeding monthly income.',
 'under_review', 'verified', 2,
 DATE_SUB(NOW(), INTERVAL 7 DAY));

-- ============================================================
--  STEP 9: REJECTION REASONS FOR REJECTED RECORDS
-- ============================================================

UPDATE beneficiaries SET rejection_reason = 'Income exceeds eligibility criteria. Monthly salary of PKR 65,000 is above the maximum threshold for Medical Support category.'
WHERE tracking_id = 'BEN-M4N5O6';

UPDATE beneficiaries SET rejection_reason = 'Information mismatch detected in submitted documents. CNIC number on front and back copies do not match. Please resubmit correct documents.'
WHERE tracking_id = 'BEN-Y7Z8A9';

-- ============================================================
--  STEP 10: FRAUD LOG FOR HIGH-RISK RECORDS
-- ============================================================

INSERT INTO fraud_log (beneficiary_id, flag_type, flag_description, severity)
SELECT b.id, 'AUTO_DETECT', 'CNIC pattern matches another applicant in the same postal area (42101-XXXXXXX-X series).', 'medium'
FROM beneficiaries b WHERE b.tracking_id = 'BEN-P7Q8R9';

INSERT INTO fraud_log (beneficiary_id, flag_type, flag_description, severity)
SELECT b.id, 'AUTO_DETECT', 'CNIC already registered with a different email address.', 'high'
FROM beneficiaries b WHERE b.tracking_id = 'BEN-Y7Z8A9';

INSERT INTO fraud_log (beneficiary_id, flag_type, flag_description, severity)
SELECT b.id, 'AUTO_DETECT', 'Document image metadata inconsistency — possible tampering detected.', 'critical'
FROM beneficiaries b WHERE b.tracking_id = 'BEN-Y7Z8A9';

-- ============================================================
--  STEP 11: APPLICATION HISTORY FOR KEY RECORDS
-- ============================================================

-- Record 3: submitted → docs verified → under review
INSERT INTO application_history (beneficiary_id, action, old_status, new_status, changed_by, notes)
SELECT b.id, 'Application Submitted', NULL, 'pending', NULL, 'Auto-logged on registration.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-G7H8I9' UNION ALL
SELECT b.id, 'Documents Verified',   'pending', 'under_review', 1, 'All 4 documents verified. Moving to review.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-G7H8I9';

-- Record 4: full approved flow
INSERT INTO application_history (beneficiary_id, action, old_status, new_status, changed_by, notes)
SELECT b.id, 'Application Submitted', NULL, 'pending', NULL, 'Auto-logged on registration.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-J1K2L3' UNION ALL
SELECT b.id, 'Documents Verified', 'pending', 'under_review', 2, 'All documents verified by verifier.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-J1K2L3' UNION ALL
SELECT b.id, 'Status Update', 'under_review', 'approved', 1, 'Approved by super admin. Meets all criteria.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-J1K2L3';

-- Record 5: rejected flow
INSERT INTO application_history (beneficiary_id, action, old_status, new_status, changed_by, notes)
SELECT b.id, 'Application Submitted', NULL, 'pending', NULL, 'Auto-logged on registration.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-M4N5O6' UNION ALL
SELECT b.id, 'Documents Verified', 'pending', 'under_review', 2, 'Documents verified.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-M4N5O6' UNION ALL
SELECT b.id, 'Status Update', 'under_review', 'rejected', 1, 'Rejected — income exceeds eligibility threshold.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-M4N5O6';

-- Record 9: rejected with fraud flags
INSERT INTO application_history (beneficiary_id, action, old_status, new_status, changed_by, notes)
SELECT b.id, 'Application Submitted', NULL, 'pending', NULL, 'Auto-logged on registration.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-Y7Z8A9' UNION ALL
SELECT b.id, 'Fraud Flag Raised', 'pending', 'pending', 1, 'High risk score — fraud flags triggered automatically.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-Y7Z8A9' UNION ALL
SELECT b.id, 'Documents Rejected', 'pending', 'rejected', 1, 'Documents rejected — CNIC mismatch and possible tampering.' FROM beneficiaries b WHERE b.tracking_id = 'BEN-Y7Z8A9';

-- ============================================================
--  STEP 12: UPDATE approved_by & approved_at FOR APPROVED
-- ============================================================

UPDATE beneficiaries SET approved_by = 1, approved_at = DATE_SUB(NOW(), INTERVAL 20 DAY) WHERE tracking_id = 'BEN-J1K2L3';
UPDATE beneficiaries SET approved_by = 1, approved_at = DATE_SUB(NOW(), INTERVAL 35 DAY) WHERE tracking_id = 'BEN-V4W5X6';

-- ============================================================
--  DONE
-- ============================================================

SELECT '========================================' AS '';
SELECT '  Beneficiary System DB Reset Complete  ' AS '';
SELECT '========================================' AS '';
SELECT '' AS '';
SELECT 'Admin Accounts Created:' AS '';
SELECT CONCAT('  ', username, ' / ', password, '  [', role, ']') AS 'Login Credentials'
FROM admin ORDER BY id;
SELECT '' AS '';
SELECT 'Beneficiary Records:' AS '';
SELECT tracking_id, full_name, status, document_status,
       CONCAT(risk_score, '/10') AS risk
FROM   beneficiaries ORDER BY id;
SELECT '' AS '';
SELECT CONCAT('Total: ', COUNT(*), ' beneficiaries') AS 'Summary' FROM beneficiaries;

UPDATE admin SET password = 'pbkdf2:sha256:600000$SSdVe1I2mSTtftty$ac24c684207d19824d564beb1b086de1b9c845ae9c716e48b7338c273be8abbd' WHERE username = 'admin';
