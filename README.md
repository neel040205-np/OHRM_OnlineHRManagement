# OHRM: Online HR Management System

OHRM is a comprehensive web application designed to streamline Human Resource operations, including employee records, leave administration with automated compliance checks, attendance tracking, notice boards, and automatic payroll calculation. The application features separate dashboards tailored for HR and Employees.

---

## 🚀 Key Features

### 🔐 1. Role-Based Authentication & Security
*   **Two Specialized Roles**: Distinct portals for **HR** (management) and **Employee** (self-service).
*   **Password Recovery**: Full password reset workflow using a secure 6-digit email OTP generated via Nodemailer.
*   **ProtectedRoute**: React Router safeguards preventing unauthorized URL navigation based on user roles.

### 👥 2. Employee Management (HR Only)
*   **Employee Registry**: View a full list of all active employee records (excluding sensitive data like passwords).
*   **Onboarding**: Direct creation of new employee accounts with secure password hashing.
*   **Offboarding**: Safe termination of employee accounts from the database.

### 📅 3. Leave Management (Sandwich Policy & Carry-Overs)
*   **Six Leave Types Supported**: Casual, Sick, Earned, Maternity, Paternity, and Unpaid.
*   **Sandwich Policy**: Automatic calculation of sandwiched weekends or holidays between the leave period, adding them as leaves.
*   **Usage Constraints**: 
    *   Casual leaves are capped at a maximum of 3 consecutive days.
    *   Casual and Sick leaves cannot be combined adjacent to each other.
    *   System prevents overlapping or duplicate leave applications.
*   **Financial Year Tracking**: Leave quotas are managed per financial year (April to March).
*   **Carry-Over Feature**: Unused Sick Leave carries over directly to the next year's Sick Leave quota.
*   **HR Action Portal**: Approve or reject leave applications with custom remarks, and support for revoking processed leaves.

### ⏱️ 4. Attendance Tracking (Check-In / Check-Out)
*   **Daily Time Punching**: Check-in and check-out tracking for daily shifts.
*   **Automated Status Marking**:
    *   Check-in before **9:30 AM** ➡️ Marked as **Present**
    *   Check-in between **9:30 AM and 10:00 AM** ➡️ Marked as **Half-day**
    *   Check-in after **10:00 AM** ➡️ Marked as **Absent**
    *   Check-out with less than **7 hours** total shift duration reduces the status to **Half-day**.

### 💵 5. Payroll Processing & Warnings Logic
*   **Auto-Generation**: Automatic payroll profiles created for every registered employee.
*   **Dynamic Deductions Logic**: Monthly payroll calculates net salary based on working days (excluding weekends and official holidays) minus chargeable absences.
*   **Attendance Grace Policy**:
    *   **Half-day Grace**: First 3 half-days in a month are grace (fully paid). The 4th half-day onwards deducts 0.5 working day.
    *   **Absent Grace**: First 3 absences in a month are grace (fully paid). The 4th absence onwards deducts 1.0 working day.
*   **Email Payslips**: Generate PDF payslips (via jsPDF + html2canvas) and email them directly to the employee using Nodemailer.

### 📢 6. Notice Board & Circulars
*   **Notice Board**: Post public notices with text description and image attachments.
*   **Interactive UI**: Live preview of image attachments and full-screen modal overlays.

---

## 🛠️ Technology Stack

*   **Frontend**: 
    *   React 19
    *   Vite (bundler)
    *   Tailwind CSS v3 (styling)
    *   React Router DOM v7 (routing)
    *   Axios (HTTP client)
    *   jwt-decode (token decoding)
    *   jspdf & html2canvas (payslip generation)
*   **Backend**: 
    *   Node.js & Express
    *   Mongoose & MongoDB (database)
    *   BcryptJS (password hashing)
    *   JSON Web Tokens (auth session)
    *   Nodemailer (email notification service)

---

## 📁 Directory Structure

```text
OHRM_OnlineHRManagement/
├── client/                 # Frontend client application (React + Vite + Tailwind)
│   ├── public/             # Static public assets
│   ├── src/                # React source code
│   │   ├── assets/         # Images and icons
│   │   ├── components/     # Reusable components (e.g., ImageModal, ProtectedRoute)
│   │   ├── pages/          # Pages (Login, Dashboards, Leaves, Attendance, Payroll, Circulars)
│   │   ├── App.jsx         # App router configuration
│   │   ├── config.js       # Base API configuration
│   │   └── main.jsx        # Main React entry point
│   ├── package.json        # Client configuration & dependencies
│   ├── vite.config.js      # Vite configuration
│   └── tailwind.config.js  # Tailwind CSS configuration
├── server/                 # Backend REST API server (Express + Node.js)
│   ├── middleware/         # Custom authentication middleware
│   ├── models/             # Mongoose schemas (User, Leave, LeaveBalance, Attendance, Notice, Holiday, Payroll)
│   ├── routes/             # API routes (auth, employees, leaves, attendance, payroll, notices, holidays)
│   ├── utils/              # Calculation helpers & email transport configuration
│   ├── server.js           # Server entry point
│   ├── package.json        # Server configuration & dependencies
│   └── .env                # Local server configuration (git-ignored)
└── README.md               # Project documentation
```

---

## ⚙️ Environment Variables Setup

Create a `.env` file inside the `server/` directory and populate it with the following configuration:

```env
PORT=5001
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_signing_secret

# Email Service SMTP configuration for OTP and Payslips
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_email_app_password

# Secondary Backup Email
EMAIL_USER_2=your_secondary_email@gmail.com
EMAIL_PASS_2=your_secondary_email_app_password
```

---

## 💻 Installation & Getting Started

### 📋 Prerequisites
*   Node.js (v18 or higher recommended)
*   MongoDB running locally or a MongoDB Atlas URI

### 🔧 Step 1: Install Dependencies
Open two terminals or command prompts.

**For Backend Server**:
```bash
cd server
npm install
```

**For Frontend Client**:
```bash
cd client
npm install
```

### ⚡ Step 2: Seed Initial Data (Optional)
To set up default holidays for the current year or seed database:
- Send a request to `POST http://localhost:5001/api/holidays/seed` or run the setup seeds:
```bash
cd server
node seedAll.js
```

### 🚀 Step 3: Run the Application

**Run Backend Server (in development mode)**:
```bash
cd server
npm run dev
```

**Run Frontend Client (in development mode)**:
```bash
cd client
npm run dev
```
Open your browser and navigate to the local address displayed in the terminal (typically `http://localhost:5173`).

---

## 🔌 API Overview

### 🔐 Authentication (`/api/auth`)
*   `POST /api/auth/register` - Create user (testing/seeding)
*   `POST /api/auth/login` - Authenticate user & get token
*   `POST /api/auth/forgot-password` - Generate password reset OTP
*   `POST /api/auth/reset-password` - Reset password with OTP
*   `GET /api/auth/user` - Fetch authenticated user profile

### 👥 Employees (`/api/employees`)
*   `GET /api/employees` - List all employees (HR Only)
*   `POST /api/employees/add` - Onboard new employee (HR Only)
*   `DELETE /api/employees/:id` - Terminate employee account (HR Only)

### 📅 Leaves (`/api/leaves`)
*   `POST /api/leaves/calculate` - Perform leave duration dry-run calculation
*   `POST /api/leaves/apply` - Submit a new leave request (Employee)
*   `GET /api/leaves/my-leaves` - List employee's own leaves (Employee)
*   `GET /api/leaves/all` - List all employee leaves with balances (HR Only)
*   `GET /api/leaves/balance` - Get current FY leave balances (Employee)
*   `PUT /api/leaves/:id` - Approve, reject, or revoke leave application (HR Only)

### ⏱️ Attendance (`/api/attendance`)
*   `POST /api/attendance/mark` - Check-in or check-out for the day (Employee)
*   `GET /api/attendance/monthly-status` - Retrieve monthly status, leaves, and holidays
*   `GET /api/attendance/my-attendance` - Retrieve all own attendance punches
*   `GET /api/attendance/all` - Retrieve all global punches (HR Only)

### 💵 Payroll (`/api/payroll`)
*   `GET /api/payroll/all` - Fetch all payroll records (HR Only)
*   `POST /api/payroll/process/:id` - Process payroll calculations for employee (HR Only)
*   `PUT /api/payroll/update-salary/:id` - Set base salary for user (HR Only)
*   `POST /api/payroll/reset/:id` - Clear processed status back to pending (HR Only)
*   `GET /api/payroll/my-status` - Retrieve own payroll details (Employee)
*   `POST /api/payroll/send-payslip-email` - Mail PDF payslip to recipient email

### 📢 Notices & Circulars (`/api/notices`)
*   `POST /api/notices/add` - Post a new notice circular (HR Only)
*   `GET /api/notices/all` - Fetch notice board feed (All users)
*   `DELETE /api/notices/:id` - Remove a notice (HR Only)

### 🗓️ Holidays (`/api/holidays`)
*   `GET /api/holidays` - Fetch holidays list (Supports query parameter `?upcoming=true`)
*   `POST /api/holidays/add` - Create holiday (HR Only)
*   `DELETE /api/holidays/:id` - Delete holiday (HR Only)

---

## 👥 Team Project Note
This repository is a collaborated HR Management System designed to handle standard enterprise HR rules (e.g. Sandwich policy, grace limits for punch timings, dynamic salary calculations, and email notification flows) to ensure high operational efficiency and transparency.

---

## 🖼️ Screenshots Placeholder
*Dashboards and portal interfaces visually highlight real-time tracking:*
*   **HR Dashboard**: `[Insert HR Dashboard Mockup / Screenshot]`
*   **Employee Self-Service Dashboard**: `[Insert Employee Dashboard Mockup / Screenshot]`
*   **Payslip PDF Generator**: `[Insert Payslip Mockup / Screenshot]`

---

## 🔮 Future Improvements
*   **Biometric Integration**: API endpoints for sync with hardware thumb scanners.
*   **Tax Calculator**: Support for localized income tax slab deductions.
*   **Advanced Reporting**: Chart dashboards showing attendance statistics, department-wise leave ratios, and payroll expenditure trends.
