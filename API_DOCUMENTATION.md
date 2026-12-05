# LocoVend Unified Backend API Reference (v1.1.0)

Welcome to the LocoVend Unified API. This server handles data and business logic across all platforms:
* **Android App (Kotlin / Jetpack Compose)**
* **iOS App (Swift / SwiftUI)**
* **Web App (React, Next.js, HTML/JS)**
* **LocoVend Admin Dashboard (Built by Codex)**

---

## Authentication

Admin sign-in and code verification use the email-and-password plus email-code flow. Other `/api/admin/*` routes require the short-lived bearer session returned after verification; configure `ADMIN_SESSION_SECRET` with at least 32 random bytes. Non-admin API routes still use the legacy server-side `API_KEY` header while the Android client is migrated. Never embed this key in a browser client or share it in chat.

The Android client still uses the shared API key for non-admin endpoints. Treat that key as exposed; rotate it only after the mobile client no longer depends on it.

---

## 🌐 Live Base URL
```
https://locovend-database.onrender.com
```

---

## 🛡️ Admin Suite Specification (For Codex & Admin Dashboard)

### 1. Admin Landing & 2-Factor Authentication Flow
The landing page accepts **Email and Password only** (no external sign up). After submitting credentials, it generates an email verification code.

#### Step 1: Submit Credentials
* **Endpoint**: `POST /api/admin/auth/login`
* **Request Body**:
  ```json
  {
    "email": "admin@example.com",
    "password": "<configured password>"
  }
  ```
* **Response (HTTP 200)**:
  ```json
  {
    "success": true,
    "message": "Verification code sent to admin@example.com",
    "email": "admin@example.com",
    "expiresInMinutes": 10
  }
  ```
The verification code is sent by the backend email service and is never included in the API response or server logs. Admin and user passwords are stored as salted scrypt hashes.

#### Step 2: Verify 6-Digit Email Code
* **Endpoint**: `POST /api/admin/auth/verify-code`
* **Request Body**:
  ```json
  {
    "email": "admin@example.com",
    "code": "489210"
  }
  ```
* **Response (HTTP 200)**:
  ```json
  {
    "success": true,
    "message": "Admin verification successful.",
    "token": "adm_token_...",
    "admin": {
      "id": "adm_super_001",
      "name": "LocoVend Admin",
      "email": "admin@example.com",
      "role": "SuperAdmin",
      "isSuperAdmin": true,
      "isDeletable": false,
      "isEditable": false,
      "lastLoginAt": 1727192300000
    }
  }
  ```

---

### 2. Section 1: Users (Vendors & Non-Vendors)
Manage all platform customers and vendors.

* **List All Users**
  * `GET /api/admin/users`
  * Response: List of user objects with enriched data:
    * `name`, `email`, `phone`, `location`, `address`, `role` ("Customer" or "Vendor")
    * `totalPurchasesCount`: number of orders made
    * `totalPurchasesAmount`: total spent in NGN
    * `complaints`: array of complaints made by this user
    * `reports`: array of reports made by this user
    * `isVendor`: `true` if user owns a vendor store
    * `vendorId`: ID of the store (if vendor)
    * `vendorStoreName`: Name of the store (if vendor)
    * `isBanned`: `true` / `false`
    * `banType`: `"none"` | `"temporary"` | `"permanent"`
    * `banReason`: reason chosen
    * `banExplanation`: text description
    * `banExpiresAt`: timestamp or null

* **Get Single User Detail**
  * `GET /api/admin/users/:id`

* **Ban or Unban User**
  * `POST /api/admin/users/:id/ban`
  * Request Body:
    ```json
    {
      "type": "temporary",
      "reason": "Suspicious fraudulent activity",
      "explanation": "Customer repeatedly made chargeback disputes on confirmed deliveries.",
      "durationDays": 14,
      "adminEmail": "admin@example.com"
    }
    ```
  * Note: Set `"type": "none"` to unban immediately.

---

### 3. Section 2: Vendors (& Their Stores)
View vendors by their store name and email, view revenue and sales, and manage store controls.

* **List All Vendors**
  * `GET /api/admin/vendors`
  * Response:
    * `name` (Store Name)
    * `ownerEmail`
    * `totalSalesMade`: total completed orders
    * `totalRevenue`: total money made (₦)
    * `totalProducts`: total products listed
    * `totalProductsAvailable`: count of products currently `inStock`
    * `complaintsCount` & `complaints`
    * `reportsCount` & `reports`
    * `isVerified`: boolean
    * `isPioneerVendor`: boolean
    * `isBanned`: boolean (`banType`, `banReason`, `banExplanation`)
    * `storeUrl`: URL to preview store

* **Toggle Verified Badge**
  * `PATCH /api/admin/vendors/:id/verify`
  * Body: `{ "isVerified": true, "adminEmail": "admin@example.com" }`

* **Toggle Pioneer Vendor Status**
  * `PATCH /api/admin/vendors/:id/pioneer`
  * Body: `{ "isPioneerVendor": true, "adminEmail": "admin@example.com" }`

* **Ban Vendor Store**
  * `POST /api/admin/vendors/:id/ban`
  * Body:
    ```json
    {
      "type": "permanent",
      "reason": "Counterfeit items sold",
      "explanation": "Vendor provided non-authentic oils violating community standard #4.",
      "durationDays": null,
      "adminEmail": "admin@example.com"
    }
    ```

---

### 4. Section 3: Applications & Suggestions

* **List All Vendor Applications**
  * `GET /api/admin/applications`
  * Returns list of vendor applications with status: `PendingReview`, `Approved`, `Denied`.

* **Accept or Deny Application**
  * `POST /api/admin/applications/:id/decision`
  * Request Body to Accept:
    ```json
    {
      "decision": "accept",
      "adminEmail": "admin@example.com"
    }
    ```
    *(Automatically activates their store and converts the user account to Vendor).*
  * Request Body to Deny:
    ```json
    {
      "decision": "deny",
      "reason": "Incomplete business address",
      "explanation": "Please provide a verifiable physical location in Katsina.",
      "adminEmail": "admin@example.com"
    }
    ```

* **User Suggestions**
  * `GET /api/admin/suggestions`: List all suggestions submitted by customers or vendors
  * `DELETE /api/admin/suggestions/:id`: Delete or dismiss a suggestion

---

### 5. Section 4: Admin Management & Logs

* **List All Admins**
  * `GET /api/admin/admins`
  * Returns list of admin accounts with `id`, `name`, `email`, `role`, `isSuperAdmin`, `isDeletable`, `isEditable`, and `lastLoginAt`.

* **Create New Admin**
  * `POST /api/admin/admins`
  * Body:
    ```json
    {
      "name": "Ibrahim Support Lead",
      "email": "admin@example.com",
      "password": "<configured password>",
      "adminEmail": "admin@example.com"
    }
    ```

* **Edit Admin Account**
  * `PUT /api/admin/admins/:id`
  * Body: `{ "name": "...", "email": "...", "password": "<configured password>" }`
  * *Note*: If the ID is the super admin (`admin@example.com`), the API returns HTTP 403 Forbidden because super admin is immutable.

* **Delete Admin Account**
  * `DELETE /api/admin/admins/:id`
  * *Note*: If the ID is the super admin (`admin@example.com`), the API returns HTTP 403 Forbidden.

* **View Admin Activity Logs**
  * `GET /api/admin/logs`
  * Returns chronologically sorted log entries of all admin actions (logins, bans, approvals, admin creations).

---

### 6. Section 5: Store IDs (Merchant Free Activation Codes)

Store IDs are unique 6-character alphanumeric codes (e.g. `A8X9K2`) issued by Admins to allow approved vendors to open their store for free without paying the ₦1,000 fee. Every Store ID is bound to a specific vendor account email.

* **List All Store IDs**
  * `GET /api/admin/store-ids`
  * Returns: Array of all created Store IDs with code, bound account email, status (`active` or `used`), redemption timestamp, and creator.
  * Response:
    ```json
    [
      {
        "id": "sid_e91b4a01",
        "code": "A8X9K2",
        "accountEmail": "admin@example.com",
        "email": "admin@example.com",
        "status": "active",
        "isRedeemed": false,
        "redeemedAt": null,
        "redeemedByVendorId": null,
        "createdAt": 1727190000000,
        "createdByAdmin": "admin@example.com"
      }
    ]
    ```

* **Generate New Store ID**
  * `POST /api/admin/store-ids`
  * Body:
    ```json
    {
      "accountEmail": "admin@example.com",
      "code": "A8X9K2",
      "adminEmail": "admin@example.com"
    }
    ```
  * Note: `code` is optional; if omitted, the backend generates a unique 6-character code. `accountEmail` (or `email`) is required.

* **Delete / Revoke Store ID**
  * `DELETE /api/admin/store-ids/:id` (or `DELETE /api/admin/store-ids/:code`)
  * Removes or revokes the Store ID.

* **Redeem Store ID (Mobile Vendor App)**
  * `POST /api/vendor/store-ids/redeem` (also aliases `POST /api/vendors/store-ids/redeem`)
  * Body:
    ```json
    {
      "code": "A8X9K2",
      "email": "admin@example.com",
      "vendorId": "store_12345",
      "applicationId": "store_12345"
    }
    ```
  * Validates that the code exists, is unredeemed, and that the vendor's account email matches the Store ID's bound email. Activates the store storefront for free.

---

## 📱 Mobile App (Customer & Vendor) API Endpoints

* **Register User**: `POST /api/auth/register`
* **Login User**: `POST /api/auth/login` (Rejects banned users with 403 Forbidden and ban reason)
* **Fetch Vendors**: `GET /api/vendors` (Banned vendors automatically excluded)
* **Apply for Vendor**: `POST /api/vendors/apply`
* **Redeem Store ID**: `POST /api/vendor/store-ids/redeem`
* **Fetch Products**: `GET /api/products`
* **Create Order**: `POST /api/orders`
* **Submit Complaint**: `POST /api/complaints`
* **Submit Report**: `POST /api/reports`
* **Submit Suggestion**: `POST /api/suggestions`
