# Government Laboratory Chemical Inventory Management System (CIMS)
### Ministry of Agriculture & Ethiopian Institute of Agricultural Research (EIAR)

---

## 🚀 Running in Visual Studio Code (VS Code)

### 1. Prerequisites
- **Node.js**: v18.x or v20.x+ ([Download Node.js](https://nodejs.org/))
- **npm**: Bundled with Node.js
- **VS Code**: ([Download Visual Studio Code](https://code.visualstudio.com/))
- *(Optional)* **MySQL Server**: Local MySQL 8.0+, XAMPP, or cloud MySQL instance. (If MySQL is not running, the application automatically falls back to the in-memory engine).

---

### 2. Step-by-Step Instructions

#### Step 1: Open the Project in VS Code
1. Open VS Code.
2. Click **File** > **Open Folder...** (or `Ctrl+K Ctrl+O` on Windows/Linux, `Cmd+O` on macOS).
3. Select this project root folder.

#### Step 2: Open the Integrated Terminal
- Press **`Ctrl + \``** (or **`Cmd + \``** on macOS) or navigate to **Terminal > New Terminal** in the top menu bar.

#### Step 3: Install Dependencies
In the terminal, run:
```bash
npm install
```

#### Step 4: Configure Environment (Optional / MySQL)
Create a `.env` file in the root directory by copying `.env.example`:
```bash
# On Linux/macOS
cp .env.example .env

# On Windows PowerShell
copy .env.example .env
```
Edit `.env` if you are using MySQL:
```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=cims_govlab_db
```
> **Note**: The system will automatically create all tables (`users`, `chemical_library`, `current_stock`, `chemical_requests`, `stock_transactions`, `email_notification_logs`) and seed initial data on startup. If MySQL credentials are not supplied, CIMS will seamlessly operate with its built-in memory storage.

#### Step 5: Start the Development Server
In the VS Code terminal, run:
```bash
npm run dev
```

#### Step 6: View the Application
Open your browser and navigate to:
```
http://localhost:3000
```

---

## 👥 Seeded User Accounts (Pre-configured for Testing)

| Role | Username | Password | Note |
| :--- | :--- | :--- | :--- |
| **Admin (Lab Manager)** | `admin` | `admin123` | Prompts mandatory password update on first login |
| **Storekeeper** | `storekeeper` | `storekeeper123` | Stock IN/OUT, Inventory and Batch management |
| **Researcher** | `researcher` | `researcher123` | Real-time stock search and requisition submission |

---

## 📁 Sample CSV Templates for Bulk Upload

### 1. Users Bulk Upload (`users_upload.csv`)
```csv
full_name,email,role
"Dr. Jane Smith","jsmith@govlab.chem.gov","Researcher"
"Marcus Vance","mvance@govlab.chem.gov","Storekeeper"
"Dr. Sarah Connor","sconnor@govlab.chem.gov","Researcher"
```

### 2. Chemical Library Registry (`chemical_library.csv`)
```csv
chemical_name,category,quantity,unit,location,expiry_date
"Nitric Acid 68%","Acids",20,"L","Acid Cabinet 2","2027-11-30"
"Potassium Hydroxide","Bases",15,"kg","Base Storage 1","2028-05-15"
"Isopropanol 99%","Solvents",50,"L","Flammables Room","2027-08-20"
```

### 3. Current Stock Inventory (`current_stock.csv`)
```csv
chemical_name,quantity,unit,location,expiry_date
"Hydrochloric Acid 37% (HCl)",45,"L","Acid Cabinet 1A","2027-04-15"
"Sodium Hydroxide Pellets (NaOH)",30,"kg","Base Storage Cabinet 2B","2028-09-20"
"Acetone Technical Grade",50,"L","Flammables Storage Room 4","2027-06-30"
```

---

## 🛠️ Available npm Commands

- **`npm run dev`**: Starts Express backend and Vite frontend with hot reloading on port 3000.
- **`npm run build`**: Compiles the frontend and packages the backend with esbuild into `dist/`.
- **`npm run start`**: Launches the production CommonJS bundle (`node dist/server.cjs`).
- **`npm run lint`**: Performs TypeScript type-checking.
