// ============================================================
//  VERIFIED DONATIONS - scripts.js (New Frontend)
// ============================================================
const API_URL = 'http://localhost:5000';
let currentAdmin = null;
let allBeneficiaries = [];
let selectedBeneficiaries = new Set();
let currentPage = 1;
let perPage = 10;
let currentSearchTerm = '';
let currentStatusFilter = '';
let currentRiskFilter = '';
let uploadedDocuments = {};
let monthlyChart = null;
let categoryChart = null;
let debounceTimer;
let currentRejectionData = null;
let currentLang = 'en'; // Global variable for current language

// ============================================================
//  TRANSLATIONS (English & Urdu)
// ============================================================
const translations = {
    en: {
        nav_home:"Home", nav_apply:"Apply", nav_beneficiary_login:"Beneficiary Login",
        nav_track:"Track", nav_admin:"Admin", nav_my_profile:"My Profile",
        hero_title:"Verified Help For Verified Needs.",
        hero_subtitle:"Ensuring transparency, trust, and proper verification in every contribution to those in need.",
        btn_apply_now:"Apply Now", btn_track:"Track Application",
        btn_login:"Login", btn_logout:"Logout", btn_back:"Cancel", btn_back_home: "Back to Home",
        form_title:"📋 Beneficiary Registration", label_fullname:"Full Name *",
        label_cnic:"CNIC Number *", help_cnic:"Format: XXXXX-XXXXXXX-X",
        label_email:"Email Address *", label_phone:"Phone Number *",
        help_phone:"Format: +923XXXXXXXXX or 03XXXXXXXXX",
        label_password:"Password *", label_address:"Full Address *",
        label_salary:"Monthly Salary (PKR) *", label_dependents:"Number of Dependents *",
        label_category:"Category of Need *", label_reason:"Reason for Application",
        label_documents:"Upload Documents *",
        drag_drop_text:"Drag & Drop files here or click to upload",
        drag_drop_help:"CNIC Front, CNIC Back, Income Proof (JPG, PNG, PDF · Max 10MB)",
        btn_submit:"Submit Application",
        track_title:"Track Application", label_tracking_id:"Tracking ID",
        help_tracking:"Format: BEN-XXXXXX", btn_track_submit:"Track Now",
        beneficiary_login_title:"👤 Beneficiary Login",
        my_profile_title:"My Profile",
        admin_login_title:"🔐 Admin Access", label_username:"Username",
        label_password_admin:"Password", admin_dashboard_title:"📊 Admin Dashboard",
        stat_total:"Total", stat_pending:"Pending", stat_under_review:"Reviewing",
        stat_approved:"Approved", stat_rejected:"Rejected", stat_high_risk:"High Risk",
        table_tracking_id:"Tracking ID", table_name:"Name", table_status:"Status",
        table_risk:"Risk", table_actions:"Actions",
        reject_modal_title:"✗ Reject Application", btn_cancel:"Cancel",
        btn_confirm_rejection:"Confirm Rejection", qr_modal_title:"📱 QR Code",
        qr_modal_scan:"Scan to track application", btn_download_qr:"Download QR Code",
        change_password_title: "Change Password", label_current_password: "Current Password",
        label_new_password: "New Password", label_confirm_password: "Confirm New Password",
        profile_title: "My Application",
        rejection_reason_label: "Rejection Reason",
        doc_rejection_notes: "Document Rejection Notes",
        status_pending: "Pending", status_under_review: "Under Review",
        status_approved: "Approved", status_rejected: "Rejected",
        stage_submitted: "Submitted", stage_docs_review: "Docs Review",
        stage_under_review: "Under Review", stage_decision: "Decision",
        personal_info: "Personal Information",
        application_rejected: "Application Rejected",
        no_reason_provided: "No specific reason provided",
        contact_support: "If you believe this is incorrect, please contact support.",
        documents: "Documents",
        upload_date: "Upload Date",
        verification_status: "Verification Status",
        password_changed_success: "Password changed successfully",
        password_min_length: "Password must be at least 8 characters",
        passwords_do_not_match: "Passwords do not match",
        failed_to_change_password: "Failed to change password",
        view_document: "View Document",
        btn_forgot_password: "Forgot Password?",
        reset_password_title: "Reset Your Password",
        forgot_password_title: "Forgot Password",
        reupload_document: "Re-upload Document",
        reupload_hint: "Your document was rejected. Upload a new one."
    },
    ur: {
        nav_home: "ہوم",
        nav_apply: "درخواست دیں",
        nav_beneficiary_login: "مستفید لاگ ان",
        nav_track: "ٹریک کریں",
        nav_admin: "ایڈمن",
        nav_my_profile: "میری پروفائل",
        hero_title: "امید کی کرن",
        hero_subtitle:"ہر تعاون میں شفافیت، اعتماد اور مناسب تصدیق کو یقینی بنانا۔",
        btn_apply_now: "ابھی درخواست دیں",
        btn_track: "ٹریک کریں",
        btn_login: "لاگ ان",
        btn_logout: "لاگ آؤٹ",
        btn_back: "واپس جائیں",
        btn_back_home: "ہوم پر واپس",
        form_title:"📋 مستحقین کی رجسٹریشن", label_fullname:"پورا نام *",
        label_cnic:"شناختی کارڈ نمبر *", help_cnic:"فارمیٹ: XXXXX-XXXXXXX-X",
        label_email:"ای میل ایڈریس *", label_phone:"فون نمبر *",
        help_phone:"فارمیٹ: +923XXXXXXXXX یا 03XXXXXXXXX",
        label_password:"پاس ورڈ *", label_address:"مکمل پتہ *",
        label_salary:"ماہانہ آمدنی (روپے) *", label_dependents:"زیر کفالت افراد *",
        label_category:"ضرورت کی قسم *", label_reason:"درخواست کی وجہ",
        label_documents:"دستاویزات اپ لوڈ کریں *",
        drag_drop_text:"📄 فائلیں یہاں ڈریگ کریں یا اپ لوڈ کرنے کے لیے کلک کریں",
        drag_drop_help:"شناختی کارڈ فرنٹ، بیک، آمدنی کا ثبوت (JPG, PNG, PDF, Max: 10MB)",
        btn_submit:"درخواست جمع کروائیں",
        track_title: "درخواست ٹریک کریں", label_tracking_id:"ٹریکنگ آئی ڈی",
        help_tracking:"مثال: BEN-ABC123", btn_track_submit:"درخواست ٹریک کریں",
        beneficiary_login_title:"👤 مستحق لاگ ان",
        my_profile_title:"میرا پروفائل",
        admin_login_title:"🔐 ایڈمن لاگ ان", label_username:"صارف کا نام",
        label_password_admin:"پاس ورڈ", admin_dashboard_title:"📊 ایڈمن ڈیش بورڈ",
        stat_total:"کل درخواستیں", stat_pending:"زیر التواء", stat_under_review:"زیر جائزہ",
        stat_approved:"منظور شدہ", stat_rejected:"مسترد", stat_high_risk:"زیادہ خطرہ",
        table_tracking_id:"ٹریکنگ آئی ڈی", table_name:"نام", table_status:"حیثیت",
        table_risk:"خطرہ", table_actions:"اقدامات",
        reject_modal_title:"✗ درخواست مسترد کریں", btn_cancel:"منسوخ کریں",
        btn_confirm_rejection:"مسترد کرنے کی تصدیق", qr_modal_title:"📱 کیو آر کوڈ",
        qr_modal_scan:"درخواست ٹریک کرنے کے لیے اسکین کریں", btn_download_qr:"کیو آر کوڈ ڈاؤن لوڈ کریں",
        change_password_title: "پاس ورڈ تبدیل کریں",
        label_current_password: "موجودہ پاس ورڈ",
        label_new_password: "نیا پاس ورڈ",
        label_confirm_password: "پاس ورڈ کی تصدیق",
        profile_title: "میری درخواست",
        rejection_reason_label: "مسترد کرنے کی وجہ",
        doc_rejection_notes: "دستاویز مسترد ہونے کی وجہ",
        status_pending: "زیر التوا",
        status_under_review: "زیر جائزہ",
        status_approved: "منظور",
        status_rejected: "مسترد",
        stage_submitted: "جمع کردہ",
        stage_docs_review: "دستاویزات کا جائزہ",
        stage_under_review: "زیر جائزہ",
        stage_decision: "فیصلہ",
        personal_info: "ذاتی معلومات",
        application_rejected: "درخواست مسترد کر دی گئی",
        no_reason_provided: "کوئی خاص وجہ فراہم نہیں کی گئی",
        contact_support: "اگر آپ کو لگتا ہے کہ یہ غلط ہے تو براہ کرم سپورٹ سے رابطہ کریں۔",
        documents: "دستاویزات",
        upload_date: "اپ لوڈ کی تاریخ",
        verification_status: "تصدیق کی حیثیت",
        password_changed_success: "پاس ورڈ کامیابی سے تبدیل ہو گیا",
        password_min_length: "پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے",
        passwords_do_not_match: "پاس ورڈ مماثل نہیں ہیں",
        failed_to_change_password: "پاس ورڈ تبدیل کرنے میں ناکامی",
        view_document: "دستاویز دیکھیں",
        btn_forgot_password: "پاس ورڈ بھول گئے؟",
        reset_password_title: "نیا پاس ورڈ ترتیب دیں",
        forgot_password_title: "پاس ورڈ بھول گئے",
        reupload_document: "دستاویز دوبارہ اپلوڈ کریں",
        reupload_hint: "آپ کی دستاویز مسترد ہوئی۔ نئی دستاویز اپلوڈ کریں۔"
    }
};

// Helper function for translations
function t(key) {
    return translations[currentLang]?.[key] || translations.en[key] || key;
}

// ============================================================
//  THEME & LANGUAGE
// ============================================================
function initAppPreferences() {
    // Initialize Theme
    const savedTheme = localStorage.getItem('selectedTheme') || 'ocean';
    setTheme(savedTheme);

    // Initialize Language
    const savedLang = localStorage.getItem('lang') || 'en';
    setLanguage(savedLang);

    // Check beneficiary login status
    const token = localStorage.getItem('beneficiaryToken');
    if (token) {
        const link = document.getElementById('myProfileLink');
        if (link) link.style.display = 'block';
    }

    // Check admin login status
    const storedAdmin = localStorage.getItem('adminData');
    if (storedAdmin) {
        try { currentAdmin = JSON.parse(storedAdmin); } catch(e) {}
    }
}

function setTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    localStorage.setItem('selectedTheme', themeName);

    // Update active state in theme picker dropdown
    const swatches = document.querySelectorAll('.theme-swatch');
    swatches.forEach(swatch => {
        if (swatch.onclick.toString().includes(`setTheme('${themeName}')`)) {
            swatch.classList.add('active');
        } else {
            swatch.classList.remove('active');
        }
    });
}

function toggleThemePicker() {
    const dropdown = document.getElementById('themePickerDropdown');
    dropdown.classList.toggle('open');
}

// Close theme picker if clicked outside
document.addEventListener('click', (e) => {
    const themePickerBtn = document.getElementById('themePickerBtn');
    const themePickerDropdown = document.getElementById('themePickerDropdown');
    if (themePickerBtn && themePickerDropdown && !themePickerBtn.contains(e.target) && !themePickerDropdown.contains(e.target)) {
        themePickerDropdown.classList.remove('open');
    }
});


function toggleLanguage() {
    const next = currentLang === 'en' ? 'ur' : 'en';
    setLanguage(next);
}

function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('lang', lang);
    const langBtn = document.getElementById('langBtn');
    
    if (lang === 'ur') {
        document.body.classList.add('urdu-mode');
        if (langBtn) langBtn.textContent = 'EN';
        document.documentElement.lang = 'ur';
        document.documentElement.dir = 'rtl'; // Set dir on html element
    } else {
        document.body.classList.remove('urdu-mode');
        if (langBtn) langBtn.textContent = 'اردو';
        document.documentElement.lang = 'en';
        document.documentElement.dir = 'ltr'; // Set dir on html element
    }

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang] && translations[lang][key]) {
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                el.placeholder = translations[lang][key];
            } else {
                el.textContent = translations[lang][key];
            }
        }
    });

    // Re-render dashboard if charts are active to update labels
    if (monthlyChart || categoryChart) loadDashboard();
}

// ============================================================
//  TOAST / ALERTS
// ============================================================
function showToast(message, type = 'info') {
    const Toast = Swal.mixin({
        toast: true, position: 'top-end', showConfirmButton: false,
        timer: 3000, timerProgressBar: true
    });
    Toast.fire({ icon: type, title: message });
}
function showAlert(title, text, icon) { 
    return Swal.fire({ title, text, icon, confirmButtonColor: 'var(--primary)' }); 
}

// ============================================================
//  SECTION NAVIGATION
// ============================================================
function showSection(sectionId) {
    // 1. First hide all with !important via class
    document.querySelectorAll('.page-section').forEach(s => {
        s.classList.remove('active');
    });
    
    // 2. Add active to target
    const target = document.getElementById(sectionId);
    if (target) { 
        target.classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' }); 
    }

    // 3. Update active nav link
    document.querySelectorAll('#main-nav-links a').forEach(a => { // Target main nav links only
        a.classList.remove('active', 'text-primary', 'bg-primary/10');
        a.classList.add('text-slate-400');
    });

    const sectionToNav = {
        'home-section':'nav_home', 'apply-section':'nav_apply',
        'beneficiary-login-section':'nav_beneficiary_login', 'track-section':'nav_track',
        'admin-login-section':'nav_admin', 'profile-section':'nav_my_profile',
        'forgot-password-section': 'forgot_password_title', 'reset-password-section': 'reset_password_title'
    };
    
    const navKey = sectionToNav[sectionId];
    if (navKey) {
        const link = document.querySelector(`#main-nav-links a[data-i18n="${navKey}"]`);
        if (link) {
            link.classList.add('active', 'text-primary', 'bg-primary/10');
            link.classList.remove('text-slate-400');
        }
    }

    // 4. Load Data
    if (sectionId === 'admin-dashboard-section') loadDashboard();
    if (sectionId === 'profile-section') loadMyProfile();
    if (sectionId === 'apply-section') loadCategories();
}

// ============================================================
//  MODAL SYSTEM
// ============================================================
function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('open');
}
function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('open');
}
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('open');
    }
});

// ============================================================
//  CATEGORIES
// ============================================================
async function loadCategories() {
    try {
        const res = await fetch(`${API_URL}/categories`);
        const data = await res.json();
        const sel = document.getElementById('category_id');
        if (sel && data.categories) {
            sel.innerHTML = `<option value="">${t('label_category')}</option>`; // Use translation
            data.categories.forEach(cat => {
                const opt = document.createElement('option');
                opt.value = cat.id; opt.textContent = cat.name;
                sel.appendChild(opt);
            });
        }
    } catch(e) { console.warn('Could not load categories'); }
}

// ============================================================
//  FILE UPLOAD
// ============================================================
function initDragDrop() {
    const area = document.getElementById('dragDropArea');
    const fileInput = document.getElementById('documentUpload');
    if (!area || !fileInput) return;

    area.addEventListener('click', () => fileInput.click());
    area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('bg-white/10'); });
    area.addEventListener('dragleave', () => area.classList.remove('bg-white/10'));
    area.addEventListener('drop', e => { e.preventDefault(); area.classList.remove('bg-white/10'); handleFileUpload(e.dataTransfer.files); });
    fileInput.addEventListener('change', e => handleFileUpload(e.target.files));
}

function handleFileUpload(files) {
    const preview = document.getElementById('documentPreview');
    for (const file of files) {
        if (file.size > 10 * 1024 * 1024) { showToast(`${file.name} ${t('file_too_large')}`, 'error'); continue; } // Use translation
        const reader = new FileReader();
        reader.onload = function(e) {
            const fileId = 'file-' + Date.now() + '-' + Math.random().toString(36).slice(2);
            uploadedDocuments[fileId] = {
                fileName: file.name,
                fileData: e.target.result.split(',')[1],
                fileType: file.type,
                documentType: 'other'
            };
            const badge = document.createElement('div');
            badge.className = 'upload-file-badge';
            badge.id = `badge-${fileId}`;
            badge.innerHTML = `<span class="material-symbols-outlined text-sm align-middle">attach_file</span> ${file.name}
                <select onchange="uploadedDocuments['${fileId}'].documentType = this.value"
                    class="ml-2 text-xs bg-white/10 border border-white/20 rounded px-1 py-0.5 text-slate-300">
                    <option value="other">Select type...</option>
                    <option value="cnic_front">CNIC Front</option>
                    <option value="cnic_back">CNIC Back</option>
                    <option value="income_proof">Income Proof</option>
                    <option value="utility_bill">Utility Bill</option>
                    <option value="other">Other</option>
                </select>
                <button type="button" class="ml-2 text-red-400 hover:text-red-300" onclick="removeFile('${fileId}')">×</button>`;
            preview.appendChild(badge);
        };
        reader.readAsDataURL(file);
    }
}

function removeFile(fileId) {
    delete uploadedDocuments[fileId];
    const badge = document.getElementById(`badge-${fileId}`);
    if (badge) badge.remove();
}

// ============================================================
//  BENEFICIARY REGISTRATION
// ============================================================
document.getElementById('beneficiaryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const emailVal = document.getElementById('email').value.trim();
    const phoneVal = document.getElementById('phone').value.trim();
    const cnicVal = document.getElementById('cnic').value.trim();
    const pwVal = document.getElementById('passwordReg').value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        showAlert('Validation Error', 'Please enter a valid email address', 'error');
        return;
    }
    if (!/^(\+92|0)[0-9]{10}$/.test(phoneVal.replace(/[\s\-]/g, ''))) {
        showAlert('Validation Error', 'Phone format: +923001234567 or 03001234567', 'error');
        return;
    }
    if (!/^\d{5}-\d{7}-\d$/.test(cnicVal)) {
        showAlert('Validation Error', 'CNIC format: 42101-1234567-1', 'error');
        return;
    }
    if (pwVal.length < 8) {
        showAlert('Validation Error', 'Password must be at least 8 characters', 'error');
        return;
    }

    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = '⏳ Processing...';

    try {
        const formData = {
            full_name: document.getElementById('full_name').value.trim(),
            email: emailVal,
            phone: phoneVal,
            cnic: cnicVal,
            password: pwVal,
            address: document.getElementById('address').value.trim(),
            salary: parseFloat(document.getElementById('income').value),
            num_dependents: parseInt(document.getElementById('dependents').value),
            category_id: parseInt(document.getElementById('category_id').value),
            reason: document.getElementById('reason').value.trim()
        };

        const res = await fetch(`${API_URL}/register`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');

        localStorage.setItem('beneficiaryToken', data.token);
        
        // Upload documents if any
        for (const fileId in uploadedDocuments) {
            await fetch(`${API_URL}/beneficiary/upload-document`, {
                method: 'POST', 
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${data.token}`
                },
                body: JSON.stringify(uploadedDocuments[fileId])
            });
        }

        showAlert('Success!', `Application submitted. Tracking ID: ${data.tracking_id}`, 'success')
            .then(() => showSection('profile-section'));
        
        e.target.reset(); uploadedDocuments = {}; document.getElementById('documentPreview').innerHTML = '';
    } catch(err) { showAlert('Error', err.message, 'error'); }
    finally { btn.disabled = false; btn.textContent = t('btn_submit'); }
});

// ============================================================
//  BENEFICIARY LOGIN
// ============================================================
document.getElementById('beneficiaryLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
        const payload = { 
            email: document.getElementById('beneficiaryEmail').value.trim(), 
            password: document.getElementById('beneficiaryPassword').value.trim() 
        };
        const res = await fetch(`${API_URL}/beneficiary/login`, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Login failed');
        localStorage.setItem('beneficiaryToken', data.token);
        document.getElementById('myProfileLink').style.display = 'block';
        showSection('profile-section');
    } catch(err) { showAlert('Login Failed', err.message, 'error'); }
    finally { btn.disabled = false; }
});

// ============================================================
//  PROFILE & TRACKING
// ============================================================
async function loadMyProfile() {
    const token = localStorage.getItem('beneficiaryToken');
    if (!token) { showSection('beneficiary-login-section'); return; }
    const container = document.getElementById('my-profile-content');
    container.innerHTML = '<div class="glass-card p-8 rounded-3xl"><div class="skeleton h-64 w-full"></div></div>'; // Added glass-card for skeleton
    try {
        const res = await fetch(`${API_URL}/beneficiary/me`, { headers:{ 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        container.innerHTML = renderApplicationDetails(data.application, data.documents, null, true); // Pass isProfile = true
    } catch(err) { 
        const container = document.getElementById('my-profile-content');
        if (container) container.innerHTML = `<div class="glass-card p-8 rounded-3xl text-center"><p class="text-red-400 text-lg">Error loading profile: ${err.message}</p><button onclick="beneficiaryLogout()" class="mt-4 px-6 py-2 bg-red-500/20 text-red-400 rounded-xl">Logout & Try Again</button></div>`;
    }
}

function beneficiaryLogout() {
    localStorage.removeItem('beneficiaryToken');
    const link = document.getElementById('myProfileLink');
    if (link) link.style.display = 'none';
    showSection('home-section');
}

document.getElementById('trackingForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const trackingId = document.getElementById('trackingId').value.trim();
    const result = document.getElementById('tracking-result');
    result.innerHTML = '<div class="glass-card p-8 rounded-3xl"><div class="skeleton h-32 w-full"></div></div>'; // Added glass-card for skeleton
    try {
        const res = await fetch(`${API_URL}/track/${trackingId}`);
        const data = await res.json();
        if (!res.ok || !data.found) throw new Error(data.message || 'Application not found');
        result.innerHTML = renderApplicationDetails(data.application, data.documents, data.qr_code, false); // Pass isProfile = false
    } catch(err) { result.innerHTML = ''; showAlert('Not Found', err.message, 'error'); }
});

function renderApplicationDetails(app, docs, qrCode, isProfile = false) {
    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const options = { year: 'numeric', month: 'long', day: 'numeric' };
        return new Date(dateString).toLocaleDateString(currentLang === 'ur' ? 'ur-PK' : 'en-US', options);
    };

    const getStatusBadge = (status) => {
        let statusClass = '';
        let statusText = t(`status_${status}`);
        switch (status) {
            case 'pending': statusClass = 'badge-pending'; break;
            case 'under_review': statusClass = 'badge-under-review'; break;
            case 'approved': statusClass = 'badge-approved'; break;
            case 'rejected': statusClass = 'badge-rejected'; break;
            default: statusClass = 'bg-slate-500/20 text-slate-400'; break;
        }
        return `<span class="badge-status ${statusClass}">${statusText}</span>`;
    };

    // Determine active stage for progress bar
    let activeStage = 0;
    if (app.status === 'pending' && app.document_status === 'pending') activeStage = 1;
    else if (app.status === 'pending' && ['verified', 'rejected'].includes(app.document_status)) activeStage = 2;
    else if (app.status === 'under_review') activeStage = 3;
    else if (['approved', 'rejected'].includes(app.status)) activeStage = 4;

    const stages = [
        { name: t('stage_submitted'), status: 'submitted' },
        { name: t('stage_docs_review'), status: 'docs_review' },
        { name: t('stage_under_review'), status: 'under_review' },
        { name: t('stage_decision'), status: 'decision' }
    ];

    const progressStepperHtml = `
        <div class="progress-stepper mb-8">
            ${stages.map((stage, index) => `
                <div class="progress-step">
                    <div class="progress-circle ${index + 1 <= activeStage ? 'completed' : ''} ${index + 1 === activeStage ? 'active' : ''}">
                        ${index + 1}
                    </div>
                    <div class="progress-label">${stage.name}</div>
                </div>
            `).join('')}
        </div>
    `;

    const personalInfoHtml = `
        <div class="glass-card p-6 rounded-2xl mb-6">
            <div class="flex items-center justify-between cursor-pointer" onclick="document.getElementById('personalInfoContent').classList.toggle('hidden')">
                <h3 class="text-xl font-bold text-slate-100 flex items-center gap-2">
                    <span class="material-symbols-outlined text-primary">person</span> ${t('personal_info')}
                </h3>
                <span class="material-symbols-outlined text-slate-400">expand_more</span>
            </div>
            <div id="personalInfoContent" class="mt-4 space-y-3 hidden">
                <p><strong>${t('label_fullname')}:</strong> ${app.full_name}</p>
                <p><strong>${t('label_email')}:</strong> ${app.email}</p>
                <p><strong>${t('label_phone')}:</strong> ${app.phone}</p>
                <p><strong>${t('label_address')}:</strong> ${app.address}</p>
                <p><strong>${t('label_cnic')}:</strong> ${app.cnic}</p>
                <p><strong>${t('label_salary')}:</strong> PKR ${app.salary}</p>
                <p><strong>${t('label_dependents')}:</strong> ${app.num_dependents}</p>
                <p><strong>${t('label_category')}:</strong> ${app.category_name || 'N/A'}</p>
                <p><strong>${t('label_reason')}:</strong> ${app.reason || 'N/A'}</p>
            </div>
        </div>
    `;

    const rejectionReasonHtml = app.rejection_reason ? `
        <div class="glass-card p-6 rounded-2xl border border-red-500/30 bg-red-500/10 mb-6">
            <h3 class="text-xl font-bold text-red-400 flex items-center gap-2 mb-3">
                <span class="material-symbols-outlined">error</span> ${t('application_rejected')}
            </h3>
            <p class="text-red-300"><strong>${t('rejection_reason_label')}:</strong> ${app.rejection_reason || t('no_reason_provided')}</p>
            <p class="text-red-300 text-sm mt-2">${t('contact_support')}</p>
        </div>
    ` : '';

    const documentsHtml = `
        <div class="glass-card p-6 rounded-2xl mb-6">
            <h3 class="text-xl font-bold text-slate-100 flex items-center gap-2 mb-4">
                <span class="material-symbols-outlined text-primary">folder_open</span> ${t('documents')}
            </h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${docs.length > 0 ? docs.map(doc => `
                    <div class="p-4 bg-white/5 rounded-xl border border-white/10">
                        <p class="font-bold text-slate-200">${doc.document_type.replace(/_/g, ' ').toUpperCase()}</p>
                        <p class="text-sm text-slate-400">${doc.file_name}</p>
                        <p class="text-xs text-slate-500">${t('upload_date')}: ${formatDate(doc.upload_date)}</p>
                        <div class="mt-2 flex items-center gap-2">
                            <span class="text-xs font-bold uppercase ${doc.verification_status === 'verified' ? 'text-emerald-400' : doc.verification_status === 'rejected' ? 'text-red-400' : 'text-yellow-400'}">
                                ${t(`status_${doc.verification_status}`)}
                            </span>
                            ${doc.verification_status === 'rejected' && doc.verification_notes ? `
                                <span class="material-symbols-outlined text-red-400 text-base cursor-pointer" title="${t('doc_rejection_notes')}: ${doc.verification_notes}">info</span>
                            ` : ''}
                        </div>
                        ${doc.mongo_file_id ? `
                            <a href="${API_URL}/document/${doc.mongo_file_id}" target="_blank" class="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-primary/20 text-primary hover:bg-primary/30 rounded-lg text-sm transition-colors">
                                <span class="material-symbols-outlined text-lg">open_in_new</span> ${t('view_document')}
                            </a>
                        ` : ''}
                        ${(doc.verification_status === 'rejected' && app.status !== 'rejected') ? `
                            <div class="mt-3">
                                <label class="inline-flex items-center gap-2 px-3 py-1.5 bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30 rounded-lg text-sm transition-colors cursor-pointer">
                                    <span class="material-symbols-outlined text-lg">upload</span> ${t('reupload_document')}
                                    <input type="file" class="hidden" onchange="reuploadDocument(${doc.id}, this)">
                                </label>
                                <p class="text-[10px] text-yellow-500/70 mt-1">${t('reupload_hint')}</p>
                            </div>
                        ` : ''}
                        ${doc.verification_status === 'rejected' && doc.verification_notes ? `
                            <div class="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-300 text-sm">
                                <strong>${t('doc_rejection_notes')}:</strong> ${doc.verification_notes}
                            </div>
                        ` : ''}
                    </div>
                `).join('') : `<p class="text-slate-400">${t('no_documents_uploaded')}</p>`}
            </div>
        </div>
    `;

    const qrCodeHtml = qrCode ? `
        <div class="glass-card p-6 rounded-2xl text-center mb-6">
            <h3 class="text-xl font-bold text-slate-100 flex items-center gap-2 justify-center mb-4">
                <span class="material-symbols-outlined text-primary">qr_code_2</span> ${t('qr_modal_title')}
            </h3>
            <div class="bg-white p-4 rounded-lg inline-block">
                <img src="${qrCode}" alt="${t('qr_modal_scan')}" class="w-48 h-48">
            </div>
            <p class="text-slate-400 text-sm mt-3">${t('qr_modal_scan')}</p>
        </div>
    ` : '';

    const changePasswordCard = isProfile ? `
        <div class="glass-card p-6 rounded-2xl mb-6">
            <div class="flex items-center justify-between cursor-pointer" onclick="document.getElementById('changePasswordFormContainer').classList.toggle('hidden')">
                <h3 class="text-xl font-bold text-slate-100 flex items-center gap-2">
                    <span class="material-symbols-outlined text-primary">lock</span> ${t('change_password_title')}
                </h3>
                <span class="material-symbols-outlined text-slate-400">expand_more</span>
            </div>
            <div id="changePasswordFormContainer" class="mt-4 hidden">
                <form id="changePasswordForm" class="space-y-4" onsubmit="event.preventDefault(); changePassword();">
                    <div class="space-y-2">
                        <label class="text-sm font-semibold text-slate-300">${t('label_current_password')}</label>
                        <input type="password" id="currentPassword" required class="w-full bg-white/5 border-white/10 rounded-xl px-4 py-3 text-slate-100 outline-none focus:border-primary/50">
                    </div>
                    <div class="space-y-2">
                        <label class="text-sm font-semibold text-slate-300">${t('label_new_password')}</label>
                        <input type="password" id="newPassword" required class="w-full bg-white/5 border-white/10 rounded-xl px-4 py-3 text-slate-100 outline-none focus:border-primary/50" onkeyup="checkPasswordStrength(this.value)">
                        <div class="strength-meter">
                            <div id="passwordStrength" class="strength-meter-fill"></div>
                        </div>
                    </div>
                    <div class="space-y-2">
                        <label class="text-sm font-semibold text-slate-300">${t('label_confirm_password')}</label>
                        <input type="password" id="confirmPassword" required class="w-full bg-white/5 border-white/10 rounded-xl px-4 py-3 text-slate-100 outline-none focus:border-primary/50">
                    </div>
                    <button type="submit" class="btn-primary-v4 w-full mt-4">${t('change_password_title')}</button>
                </form>
            </div>
        </div>
    ` : '';

    return `
        <div class="glass-card p-8 rounded-3xl animate-fade-in space-y-6">
            <!-- Header Section -->
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
                <div>
                    <h2 class="text-3xl font-header font-bold text-slate-100">${app.full_name}</h2>
                    <div class="flex items-center gap-2 mt-1">
                        <span class="text-primary font-mono text-sm">${app.tracking_id}</span>
                        <button onclick="copyToClipboard('${app.tracking_id}', this)" class="text-slate-500 hover:text-primary transition-colors text-base tooltip">
                            <span class="material-symbols-outlined">content_copy</span>
                        </button>
                    </div>
                </div>
                <div class="flex flex-col items-end sm:items-start mt-4 sm:mt-0">
                    ${getStatusBadge(app.status)}
                    <p class="text-xs text-slate-500 mt-1">${t('stage_submitted')}: ${formatDate(app.submitted_at)}</p>
                </div>
            </div>

            <!-- Progress Bar -->
            ${progressStepperHtml}

            <!-- Personal Information Card -->
            ${personalInfoHtml}

            <!-- Rejection Reason Section -->
            ${rejectionReasonHtml}

            <!-- Documents Section -->
            ${documentsHtml}

            <!-- QR Code Section -->
            ${qrCodeHtml}

            <!-- Change Password Card (only for profile) -->
            ${changePasswordCard}
        </div>
    `;
}

function copyToClipboard(text, element) {
    navigator.clipboard.writeText(text).then(() => {
        element.classList.add('show');
        setTimeout(() => element.classList.remove('show'), 1500);
    }).catch(err => {
        console.error('Failed to copy: ', err);
    });
}

function checkPasswordStrength(password) {
    const strengthBar = document.getElementById('passwordStrength');
    if (!strengthBar) return;

    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (password.match(/[a-z]/) && password.match(/[A-Z]/)) strength += 1;
    if (password.match(/\d/)) strength += 1;
    if (password.match(/[^a-zA-Z0-9]/)) strength += 1;

    strengthBar.style.width = (strength * 25) + '%';
    strengthBar.style.backgroundColor = 'transparent'; // Reset color

    if (password.length === 0) {
        strengthBar.style.width = '0%';
    } else if (strength <= 1) {
        strengthBar.style.backgroundColor = '#ef4444'; // Red
    } else if (strength <= 3) {
        strengthBar.style.backgroundColor = '#f59e0b'; // Orange
    } else {
        strengthBar.style.backgroundColor = '#10b981'; // Green
    }
}

async function changePassword() {
    const token = localStorage.getItem('beneficiaryToken');
    const current = document.getElementById('currentPassword').value;
    const newPw = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;

    if (newPw.length < 8) { showAlert('Error', t('password_min_length'), 'error'); return; }
    if (newPw !== confirm) { showAlert('Error', t('passwords_do_not_match'), 'error'); return; }

    try {
        const res = await fetch(`${API_URL}/beneficiary/change-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ current_password: current, new_password: newPw })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || t('failed_to_change_password'));
        showAlert('Success', t('password_changed_success'), 'success');
        // Collapse the form
        document.getElementById('changePasswordFormContainer').classList.add('hidden');
        // Clear form fields
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        document.getElementById('passwordStrength').style.width = '0%'; // Reset strength bar
    } catch(err) { showAlert('Error', err.message, 'error'); }
}


// ============================================================
//  FORGOT & RESET PASSWORD
// ============================================================

async function forgotPassword() {
    const email = document.getElementById('forgotEmail').value.trim();
    if (!email) { showAlert('Error', 'Please enter your email address', 'error'); return; }
    try {
        const res = await fetch(`${API_URL}/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await res.json();
        showAlert('Email Sent', data.message, 'success');
    } catch(e) { showAlert('Error', 'Something went wrong', 'error'); }
}

async function submitResetPassword() {
    const token = document.getElementById('resetToken').value;
    const newPw = document.getElementById('resetNewPassword').value;
    const confirmPw = document.getElementById('resetConfirmPassword').value;
    if (newPw.length < 8) { showAlert('Error', 'Password must be at least 8 characters', 'error'); return; }
    if (newPw !== confirmPw) { showAlert('Error', 'Passwords do not match', 'error'); return; }
    try {
        const res = await fetch(`${API_URL}/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, new_password: newPw })
        });
        const data = await res.json();
        if (res.ok) {
            showAlert('Success', data.message, 'success');
            setTimeout(() => showSection('beneficiary-login-section'), 2000);
        } else {
            showAlert('Error', data.error, 'error');
        }
    } catch(e) { showAlert('Error', 'Something went wrong', 'error'); }
}

// ============================================================
//  DOCUMENT REUPLOAD
// ============================================================

async function reuploadDocument(docId, input) {
    const file = input.files[0];
    if (!file) return;

    // Convert file to base64
    const reader = new FileReader();
    reader.onload = async function(e) {
        const base64 = e.target.result.split(',')[1];
        try {
            const token = localStorage.getItem('beneficiaryToken');
            const res = await fetch(`${API_URL}/beneficiary/reupload-document/${docId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    fileData: base64,
                    fileName: file.name,
                    fileType: file.type
                })
            });
            const data = await res.json();
            if (res.ok) {
                showToast('Document re-uploaded successfully', 'success');
                loadMyProfile(); // Refresh the profile
            } else {
                showAlert('Error', data.error, 'error');
            }
        } catch(e) { showAlert('Error', 'Re-upload failed', 'error'); }
    };
    reader.readAsDataURL(file);
}


// ============================================================
//  ADMIN LOGIC
// ============================================================
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
        const payload = { 
            username: document.getElementById('username').value.trim(), 
            password: document.getElementById('password').value.trim() 
        };
        const res = await fetch(`${API_URL}/admin/login`, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Login failed');
        currentAdmin = data.admin;
        localStorage.setItem('adminData', JSON.stringify(currentAdmin));
        localStorage.setItem('adminRole', currentAdmin.role);
        showSection('admin-dashboard-section');
    } catch(err) { showAlert('Login Failed', err.message, 'error'); }
    finally { btn.disabled = false; }
});

async function loadDashboard() {
    try {
        const res = await fetch(`${API_URL}/admin/statistics`, {
            headers: { 'X-Admin-Role': localStorage.getItem('adminRole') || 'viewer' }
        });
        const stats = await res.json();

        // Update stat cards
        if (stats.overall) {
            document.getElementById('statTotal').textContent    = stats.overall.total_applications || 0;
            document.getElementById('statPending').textContent  = stats.overall.pending || 0;
            document.getElementById('statReview').textContent   = stats.overall.under_review || 0;
            document.getElementById('statApproved').textContent = stats.overall.approved || 0;
            document.getElementById('statRejected').textContent = stats.overall.rejected || 0;
            document.getElementById('statHighRisk').textContent = stats.overall.high_risk || 0;
        }

        // Render monthly trends bar chart
        if (stats.monthly && stats.monthly.length > 0) {
            const mCtx = document.getElementById('monthlyChart');
            if (mCtx) {
                if (monthlyChart) monthlyChart.destroy();
                monthlyChart = new Chart(mCtx, {
                    type: 'bar',
                    data: {
                        labels: stats.monthly.map(r => r.month),
                        datasets: [
                            {
                                label: 'Total',
                                data: stats.monthly.map(r => r.total),
                                backgroundColor: 'rgba(19, 143, 231, 0.5)',
                                borderColor: '#138fe7',
                                borderWidth: 1,
                                borderRadius: 4
                            },
                            {
                                label: 'Approved',
                                data: stats.monthly.map(r => r.approved),
                                backgroundColor: 'rgba(16, 185, 129, 0.5)',
                                borderColor: '#10b981',
                                borderWidth: 1,
                                borderRadius: 4
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                labels: { color: '#94a3b8', font: { size: 11 } }
                            }
                        },
                        scales: {
                            x: {
                                ticks: { color: '#94a3b8', font: { size: 10 } },
                                grid:  { color: 'rgba(255,255,255,0.05)' }
                            },
                            y: {
                                ticks: { color: '#94a3b8', font: { size: 10 } },
                                grid:  { color: 'rgba(255,255,255,0.05)' },
                                beginAtZero: true
                            }
                        }
                    }
                });
            }
        }

        // Render category doughnut chart
        if (stats.by_category && stats.by_category.length > 0) {
            const cCtx = document.getElementById('categoryChart');
            if (cCtx) {
                if (categoryChart) categoryChart.destroy();
                categoryChart = new Chart(cCtx, {
                    type: 'doughnut',
                    data: {
                        labels: stats.by_category.map(r => r.category),
                        datasets: [{
                            data: stats.by_category.map(r => r.total),
                            backgroundColor: [
                                '#138fe7','#10b981','#f59e0b',
                                '#8b5cf6','#f43f5e','#06b6d4'
                            ],
                            borderWidth: 0,
                            hoverOffset: 6
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'right',
                                labels: {
                                    color: '#94a3b8',
                                    font: { size: 10 },
                                    boxWidth: 12,
                                    padding: 10
                                }
                            }
                        }
                    }
                });
            }
        }

        loadBeneficiaries();

    } catch(e) { console.error('Dashboard Error', e); }
}

async function loadBeneficiaries(page = 1) {
    currentPage = page;
    const params = new URLSearchParams({ page, per_page:perPage, search:currentSearchTerm, status:currentStatusFilter, risk_level:currentRiskFilter });
    try {
        const res = await fetch(`${API_URL}/admin/beneficiaries?${params}`, { headers:{'X-Admin-Role': localStorage.getItem('adminRole')||'viewer'} });
        const data = await res.json();
        displayBeneficiaries(data.data);
        updatePagination(data.pagination);
    } catch(e) { console.error('Table Error', e); }
}

function displayBeneficiaries(beneficiaries) {
    const tbody = document.getElementById('beneficiaryTable');
    if (!tbody) return;
    tbody.innerHTML = beneficiaries.map(ben => `
        <tr class="hover:bg-white/5 border-b border-white/5">
            <td class="px-6 py-4"><input type="checkbox" onchange="toggleSelection(${ben.id}, this.checked)"></td>
            <td class="px-6 py-4 font-mono text-xs text-primary">${ben.tracking_id}</td>
            <td class="px-6 py-4 font-bold text-slate-200">${ben.full_name}</td>
            <td class="px-6 py-4 text-center"><span class="badge-status badge-${ben.status}">${t(`status_${ben.status}`)}</span></td>
            <td class="px-6 py-4 text-center font-bold">${ben.risk_score}</td>
            <td class="px-6 py-4 text-right">
                <button onclick="viewDetails(${ben.id})" class="p-2 hover:text-primary transition-colors"><span class="material-symbols-outlined">visibility</span></button>
            </td>
        </tr>`).join('');
}

function updatePagination(pagination) {
    const info = document.getElementById('paginationInfo');
    const buttons = document.getElementById('paginationButtons');
    if (!info || !buttons) return;
    info.textContent = `Page ${pagination.page} of ${pagination.total_pages}`;
    let html = `<button class="page-btn" onclick="loadBeneficiaries(${pagination.page-1})" ${pagination.page<=1?'disabled':''}><</button>`;
    html += `<button class="page-btn" onclick="loadBeneficiaries(${pagination.page+1})" ${pagination.page>=pagination.total_pages?'disabled':''}>></button>`;
    buttons.innerHTML = html;
}

let currentInspectorId = null;
async function viewDetails(id) {
    currentInspectorId = id;
    try {
        const res = await fetch(`${API_URL}/admin/beneficiary/${id}`, { 
            headers: { 
                'Authorization': `Bearer ${localStorage.getItem('adminToken')}`, 
                'X-Admin-Role': localStorage.getItem('adminRole') || 'viewer' 
            } 
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch details');
        
        const b = data.beneficiary;
        document.getElementById('inspectorTitle').textContent = b.full_name;
        
        document.getElementById('detailModalBody').innerHTML = `
            <div class="space-y-4">
                <p><strong>${t('label_email')}:</strong> ${b.email}</p>
                <p><strong>${t('label_salary')}:</strong> PKR ${b.salary}</p>
                <p><strong>${t('label_reason')}:</strong> ${b.reason || 'N/A'}</p>
                <p><strong>${t('table_status')}:</strong> ${t('status_' + b.status)}</p>
                ${b.rejection_reason ? `<p><strong>${t('rejection_reason_label')}:</strong> ${b.rejection_reason}</p>` : ''}
            </div>
            <h4 class="text-lg font-bold mt-6 mb-3">${t('documents')}</h4>
            <div class="grid grid-cols-1 gap-4">
                ${data.documents.map(doc => `
                    <div class="p-4 bg-white/5 rounded-xl border border-white/10" id="doc-card-${doc.id}">
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <p class="font-bold text-slate-200">${doc.document_type.replace(/_/g, ' ').toUpperCase()}</p>
                                <p class="text-sm text-slate-400">${doc.file_name}</p>
                                <p class="text-xs text-slate-500">${t('upload_date')}: ${new Date(doc.upload_date).toLocaleDateString()}</p>
                            </div>
                            <span class="text-xs font-bold uppercase px-2 py-1 rounded-lg flex-shrink-0 ${doc.verification_status === 'verified' ? 'bg-emerald-500/20 text-emerald-400' : doc.verification_status === 'rejected' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}">
                                ${t('status_' + doc.verification_status)}
                            </span>
                        </div>
                        ${doc.verification_status === 'rejected' && doc.verification_notes ? `
                            <div class="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-300">
                                <strong>${t('doc_rejection_notes')}:</strong> ${doc.verification_notes}
                            </div>
                        ` : ''}
                        <div class="mt-3 flex flex-wrap items-center gap-2">
                            ${doc.mongo_file_id ? `
                                <a href="${API_URL}/document/${doc.mongo_file_id}" target="_blank" class="inline-flex items-center gap-1 px-3 py-1.5 bg-primary/20 text-primary hover:bg-primary/30 rounded-lg text-xs transition-colors">
                                    <span class="material-symbols-outlined text-sm">open_in_new</span> ${t('view_document')}
                                </a>
                            ` : ''}
                            ${doc.verification_status !== 'verified' ? `
                                <button onclick="adminVerifyDoc(${doc.id}, 'verified', '')" class="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 rounded-lg text-xs transition-colors font-bold">
                                    <span class="material-symbols-outlined text-sm">check_circle</span> Verify
                                </button>
                            ` : ''}
                            ${doc.verification_status !== 'rejected' ? `
                                <button onclick="adminRejectDocPrompt(${doc.id})" class="inline-flex items-center gap-1 px-3 py-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg text-xs transition-colors font-bold">
                                    <span class="material-symbols-outlined text-sm">cancel</span> Reject
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
        
        document.getElementById('inspectorApproveBtn').onclick = () => updateStatus(b.id, 'approved');
        document.getElementById('inspectorRejectBtn').onclick = () => showRejectionModal(b.id);
        openModal('detailModal');
    } catch(e) { showAlert('Error', e.message, 'error'); }
}

async function updateStatus(id, status, reason='') {
    try {
        const res = await fetch(`${API_URL}/admin/beneficiary/${id}/status`, {
            method:'PUT', headers:{'Content-Type':'application/json', 'Authorization': `Bearer ${localStorage.getItem('adminToken')}`, 'X-Admin-Role':localStorage.getItem('adminRole')||'viewer'},
            body: JSON.stringify({ status, rejection_reason:reason })
        });
        if (res.ok) {
            showToast('Status Updated', 'success');
            closeModal('detailModal'); closeModal('rejectionModal');
            loadDashboard();
        } else {
            const errorData = await res.json();
            showAlert('Error', errorData.error || 'Failed to update status', 'error');
        }
    } catch(e) { showAlert('Error', e.message, 'error'); }
}

function showRejectionModal(id) {
    currentRejectionData = { id };
    openModal('rejectionModal');
}

function confirmRejection() {
    const reason = document.getElementById('customRejectionReason').value.trim();
    if (!reason) { showToast('Please enter a reason', 'warning'); return; }
    updateStatus(currentRejectionData.id, 'rejected', reason);
}

async function adminVerifyDoc(docId, status, notes) {
    try {
        const res = await fetch(`${API_URL}/admin/verify-document`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Admin-Role': localStorage.getItem('adminRole') || 'viewer'
            },
            body: JSON.stringify({ document_id: docId, status: status, notes: notes })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update document');
        showToast(`Document ${status === 'verified' ? 'verified' : 'rejected'} successfully`, 'success');
        // Refresh the modal by re-fetching the same beneficiary
        if (currentInspectorId) viewDetails(currentInspectorId);
    } catch(e) { showAlert('Error', e.message, 'error'); }
}

function adminRejectDocPrompt(docId) {
    const notes = prompt('Enter rejection reason for this document (required):');
    if (notes === null) return; // cancelled
    if (!notes.trim()) { showToast('Rejection reason cannot be empty', 'warning'); return; }
    adminVerifyDoc(docId, 'rejected', notes.trim());
}

function toggleSelection(id, checked) {
    if (checked) selectedBeneficiaries.add(id); else selectedBeneficiaries.delete(id);
}

function debounceSearch(val) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { currentSearchTerm = val.trim(); loadBeneficiaries(1); }, 400);
}

function logout() {
    localStorage.removeItem('adminData');
    localStorage.removeItem('adminRole');
    localStorage.removeItem('adminToken'); // Assuming adminToken is also stored
    currentAdmin = null;
    showSection('home-section');
    showToast('Logged out successfully', 'info');
}

// ============================================================
//  INIT
// ============================================================
window.addEventListener('load', () => {
    initAppPreferences();
    initDragDrop();

    // Reset password token detection
    const urlParams = new URLSearchParams(window.location.search);
    const resetToken = urlParams.get('token');
    if (resetToken) {
        document.getElementById('resetToken').value = resetToken;
        showSection('reset-password-section');
        // Clean URL after capturing token
        window.history.replaceState({}, document.title, window.location.pathname);
    }
});
