# Chemical Inventory Management System (CIMS)

A web-based **Chemical Inventory Management System (CIMS)** designed to help laboratories manage chemical information, stock, requests, users, transactions, and notifications in one centralized system.

## 📌 Overview

The Chemical Inventory Management System provides a digital solution for managing laboratory chemicals and inventory.

The system supports different user roles and provides role-based access to features such as:

* Chemical registration and management
* Chemical stock management
* Stock In / Stock Out transactions
* Chemical requests
* Request approval
* User management
* Low-stock monitoring
* Expiry-date monitoring
* Transaction history
* Email notification logging
* Bulk chemical upload using Excel

## 👥 User Roles

### 👨‍💼 Admin

The Admin has the highest level of access and can:

* Manage system users
* Create researcher and storekeeper accounts
* View registered chemicals
* Manage the chemical master library
* Review and approve/reject chemical requests
* Monitor inventory
* View transactions
* Monitor notifications

### 📦 Storekeeper

The Storekeeper is responsible for inventory operations:

* View available chemicals
* Perform Stock In
* Perform Stock Out
* Update inventory quantities
* Track chemical locations
* Monitor expiry dates
* Monitor low-stock chemicals
* View inventory transactions

### 🧪 Researcher

Researchers can:

* View available chemicals
* Search for chemicals
* Submit chemical requests
* Specify requested quantity and purpose
* Track request status
* View approved/rejected requests

## ✨ Main Features

### 🔐 Authentication

* Role-based login
* Admin authentication
* Storekeeper authentication
* Researcher authentication
* Password hashing
* Temporary credentials for newly created users

### 🧪 Chemical Master Library

Each chemical can contain information such as:

* Chemical name
* CAS number
* Chemical formula
* Category
* Subcategory
* Physical state
* Hazard class
* Molecular weight
* Intended use

### 📦 Inventory Management

The system supports:

* Current stock tracking
* Stock In
* Stock Out
* Quantity tracking
* Units
* Container type
* Storage location
* Expiry dates
* Minimum stock threshold
* Reorder level

### 📋 Chemical Requests

Researchers can request chemicals by providing:

* Chemical name
* Physical state
* Requested quantity
* Unit
* Purpose

Administrators can:

* Approve requests
* Reject requests
* Add remarks
* Track approval information

### 📊 Transaction Management

The system records:

* Stock In transactions
* Stock Out transactions
* Quantity
* Unit
* User who performed the transaction
* User role
* Reason
* Timestamp

### 🔔 Notifications

The system supports notification logging for events such as:

* Low stock
* Expiring chemicals
* New users
* New chemical requests
* Request status changes

### 📑 Bulk Upload

Chemicals can be uploaded in bulk using an Excel file.

The system validates uploaded data such as:

* Chemical name
* CAS number
* Formula
* Category
* Physical state
* Hazard class
* Quantity and inventory information

## 🛠️ Technology Stack

### Frontend

* React
* TypeScript
* Vite
* Bootstrap

### Backend

* Node.js
* Express.js
* TypeScript
* TSX

### Database

* MySQL
* MySQL2

### Authentication & Security

* bcryptjs
* Role-based access control
* Environment variables for database configuration

### Development Tools

* Git
* GitHub
* VS Code
* npm

## 📁 Project Structure

```text
Chemical-Inventory-management-system/
│
├── assets/
├── database/
├── public/
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   └── utils/
│
├── server/
│   ├── config/
│   ├── models/
│   ├── routes/
│   └── services/
│
├── server.ts
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── .env.example
├── RUNNING_INSTRUCTIONS.md
└── README.md
```

## ⚙️ Requirements

Before running the project, make sure you have:

* Node.js installed
* npm installed
* MySQL Server installed and running
* Git installed

Recommended Node.js version: **Node.js 20+**

## 🚀 Installation

### 1. Clone the repository

```bash
git clone https://github.com/HelinaAy/Chemical-Inventory-management-system.git
```

Navigate into the project:

```bash
cd Chemical-Inventory-management-system
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

Example:

```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=cimsdatabase
```

**Do not commit your `.env` file to GitHub.**

The project should use `.env.example` as the template for environment configuration.

## 🗄️ Database Setup

Make sure MySQL is running.

Create the database:

```sql
CREATE DATABASE cimsdatabase;
```

The backend automatically verifies the MySQL connection and initializes the required tables when the application starts.

The database includes tables for:

* `users`
* `user_credentials_export`
* `chemical_library`
* `current_stock`
* `chemical_requests`
* `stock_transactions`
* `email_notification_logs`

### Verify MySQL Connection

Start the application:

```bash
npm run dev
```

A successful connection should produce a message similar to:

```text
[CIMS Database] Successfully connected to MySQL
[CIMS Database] Schema verified and all tables ready.
[CIMS] Backend Server running on http://localhost:3000
```

## ▶️ Running the Application

Start the development server:

```bash
npm run dev
```

The backend runs on:

```text
http://localhost:3000
```

The frontend is served through the Vite development environment.

Open the URL shown in your terminal/browser after starting the application.

## 🔑 Default Accounts

The application seeds default accounts when the database is empty.

### Admin

```text
Username: admin
Password: admin123
Role: Admin
```

### Storekeeper

```text
Username: storekeeper
Password: storekeeper123
Role: Storekeeper
```

### Researcher

```text
Username: researcher
Password: researcher123
Role: Researcher
```

> **Security note:** These are development/demo credentials. Change them before using the system in a real environment.

## 🔄 Typical System Workflow

### Researcher Workflow

```text
Login
  ↓
Search/View Chemicals
  ↓
Submit Chemical Request
  ↓
Wait for Admin Approval
  ↓
View Request Status
```

### Admin Workflow

```text
Login
  ↓
Manage Users
  ↓
View Chemical Requests
  ↓
Approve / Reject Request
  ↓
Monitor Chemicals and Inventory
```

### Storekeeper Workflow

```text
Login
  ↓
View Inventory
  ↓
Stock In / Stock Out
  ↓
Update Quantities
  ↓
Monitor Expiry and Low Stock
```

## 🔄 Request Example

A typical request flow is:

```text
Researcher submits request
        ↓
Request status: Pending
        ↓
Admin reviews request
        ↓
Admin approves/rejects
        ↓
Researcher sees updated status
```

## 📦 Inventory Example

When a storekeeper receives a new chemical:

```text
Stock In
   ↓
Chemical quantity increases
   ↓
Transaction recorded
   ↓
Inventory updated
```

When a chemical is issued:

```text
Stock Out
   ↓
Chemical quantity decreases
   ↓
Transaction recorded
   ↓
Inventory updated
```

## 🧪 Example Chemical Data

Example chemical information:

```text
Chemical Name: Hydrochloric Acid
CAS Number: 7647-01-0
Chemical Formula: HCl
Category: Acids
Physical State: liquid
Hazard Class: Corrosive (Class 8)
```

## 📊 Excel Bulk Upload

For bulk chemical registration, use the application's Excel upload feature.

Make sure values match the application's validation rules.

For example, physical state should use supported values such as:

```text
liquid
solid
gas
```

Avoid values such as:

```text
bottle
package
```

because these describe containers rather than physical states.

## 🔒 Security

The project uses several security practices, including:

* Password hashing with bcrypt
* Environment variables for database credentials
* Role-based access
* Server-side validation
* Database-backed authentication

Never commit:

```text
.env
```

or other files containing passwords, API keys, or private credentials.

## 🧑‍💻 Development

After making changes:

```bash
git add .
git commit -m "Describe your changes"
git push
```

Create a separate branch when working on a feature:

```bash
git switch -c feature-name
```

Push the branch:

```bash
git push -u origin feature-name
```

## 🐛 Troubleshooting

### MySQL connection error

Check:

1. MySQL Server is running.
2. Database name is correct.
3. Username is correct.
4. Password is correct.
5. `.env` contains the correct values.

### Port already in use

If port `3000` is already being used, stop the existing Node.js process or configure the application to use another port.

### Dependency error

Run:

```bash
npm install
```

Then restart:

```bash
npm run dev
```

### Database column errors

If the application reports an error such as:

```text
Unknown column 'column_name'
```

make sure the existing MySQL schema matches the application's current database structure.

## ⚠️ Known Dependency Notice

The project currently uses the `xlsx` package for Excel processing.

Run:

```bash
npm audit
```

to check dependency security issues.

If npm reports a vulnerability in a package with no available fix, review the package's security advisories and consider updating or replacing the dependency when a suitable alternative is available.

## 🤝 Team Development

The project can be developed collaboratively using Git and GitHub.

Recommended workflow:

```text
main
 │
 ├── frontend
 │
 ├── backend
 │
 └── feature branches
```

Developers should work on their assigned branches and create pull requests before merging major changes into `main`.

## 📌 Project Status

The system currently includes working workflows for:

* User authentication
* Role-based access
* User creation
* Chemical registration
* Chemical requests
* Request approval
* Inventory management
* Stock In / Stock Out
* MySQL persistence
* Transaction recording
* Excel bulk upload
* Notification logging

## 📄 License

This project was developed as a software development/internship project.

Add an appropriate license here if the project is later released as open-source.

---

## 👩‍💻 Contributors

**Chemical Inventory Management System (CIMS) Development Team**

Developed collaboratively using:

* React
* TypeScript
* Node.js
* Express.js
* MySQL
* Git & GitHub

---

⭐ If you find this project useful, consider giving the repository a star.
