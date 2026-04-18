# Vendor Evaluation System (VES) — Backend API

Node.js + Express + MongoDB REST API with JWT authentication and full RBAC.

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env — set MONGO_URI and JWT_SECRET
```

### 3. Seed the database (optional)
```bash
npm run seed
```

### 4. Start the server
```bash
npm run dev      # Development (nodemon)
npm start        # Production
```

Server runs at: `http://localhost:5000`

---

## Test Credentials (after seeding)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@ves.com | admin123 |
| Manager | manager@ves.com | manager123 |
| Procurement | procurement@ves.com | proc123 |
| Vendor 1 | techbuild@vendor.com | vendor123 |
| Vendor 2 | swift@vendor.com | vendor123 |

---

## API Reference

All protected routes require: `Authorization: Bearer <token>`

### Auth
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| POST | `/api/auth/register` | Public | Register vendor or procurement user |
| POST | `/api/auth/login` | Public | Login and get JWT |
| GET | `/api/auth/me` | Private | Get current user profile |
| PUT | `/api/auth/change-password` | Private | Change password |

### Users (Admin only)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/users` | List all users |
| POST | `/api/users` | Create user |
| GET | `/api/users/:id` | Get user |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Remove user |

### Vendors
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/vendors` | Admin/Manager/Procurement | List vendors |
| GET | `/api/vendors/:id` | Private | Get vendor profile |
| PUT | `/api/vendors/:id` | Vendor (own)/Admin | Update profile |
| PUT | `/api/vendors/:id/approve` | Procurement | Approve vendor |
| PUT | `/api/vendors/:id/reject` | Procurement | Reject vendor |
| PUT | `/api/vendors/:id/deactivate` | Admin/Procurement | Deactivate |

### Requirements
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/requirements` | Private | List (vendors: approved only) |
| POST | `/api/requirements` | Procurement | Create requirement (immediately **approved** / live for vendors) |
| GET | `/api/requirements/:id` | Private | Get requirement |
| PUT | `/api/requirements/:id` | Procurement | Update own requirement (pending, draft, or approved) |
| DELETE | `/api/requirements/:id` | Procurement | Delete (not if already approved) |
| PUT | `/api/requirements/:id/approve` | Manager | Optional legacy approve (e.g. old `pending` rows) |
| PUT | `/api/requirements/:id/reject` | Manager | Reject pending/draft requirement |

### Proposals
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/proposals` | Private | List proposals |
| POST | `/api/proposals` | Vendor | Submit proposal |
| PUT | `/api/proposals/:id/shortlist` | Procurement | Shortlist |
| PUT | `/api/proposals/:id/approve` | Manager | Approve |
| PUT | `/api/proposals/:id/reject` | Manager/Procurement | Reject |

### Agreements
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/agreements` | Private | List agreements |
| POST | `/api/agreements` | Procurement | Create agreement |
| PUT | `/api/agreements/:id/vendor-action` | Vendor | Accept or negotiate |
| PUT | `/api/agreements/:id/finalize` | Manager | Finalize or terminate |

### Payments
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/payments` | Private | List payments |
| POST | `/api/payments` | Procurement/Manager | Record payment |
| PUT | `/api/payments/:id` | Procurement/Manager | Update payment |
| GET | `/api/payments/summary/:agreementId` | Private | Payment summary |

### Evaluations
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/evaluations` | Private | List evaluations |
| GET | `/api/evaluations/rankings` | Private | Vendor KPI rankings |
| POST | `/api/evaluations` | Procurement | Submit KPI evaluation |
| GET | `/api/evaluations/:id` | Private | Get single evaluation |

### Notifications
| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/notifications` | Private | Get user's notifications |
| PUT | `/api/notifications/mark-all-read` | Private | Mark all as read |
| PUT | `/api/notifications/:id/read` | Private | Mark one as read |
| DELETE | `/api/notifications/:id` | Private | Delete notification |

---

## RBAC Summary

| Action | Admin | Manager | Procurement | Vendor |
|--------|-------|---------|-------------|--------|
| Manage Users | ✅ | ❌ | ❌ | ❌ |
| View Vendors | ✅ | ✅ | ✅ | ❌ |
| Approve Vendors | ❌ | ❌ | ✅ | ❌ |
| Create Requirements | ❌ | ❌ | ✅ | ❌ |
| Approve Requirements | ❌ | ✅ | ❌ | ❌ |
| Submit Proposals | ❌ | ❌ | ❌ | ✅ |
| Shortlist Proposals | ❌ | ❌ | ✅ | ❌ |
| Approve Proposals | ❌ | ✅ | ❌ | ❌ |
| Create Agreements | ❌ | ❌ | ✅ | ❌ |
| Accept/Negotiate Agreement | ❌ | ❌ | ❌ | ✅ |
| Finalize Agreements | ❌ | ✅ | ❌ | ❌ |
| Record Payments | ❌ | ✅ | ✅ | ❌ |
| Submit KPI Evaluation | ❌ | ❌ | ✅ | ❌ |
| View Rankings | ✅ | ✅ | ✅ | ✅ |

---

## Folder Structure

```
ves-backend/
├── server.js              # Entry point
├── .env.example           # Environment template
├── package.json
├── config/
│   └── db.js              # MongoDB connection
├── models/
│   ├── User.js            # User + bcrypt
│   ├── Vendor.js          # Vendor profile
│   ├── Requirement.js     # Requirements
│   ├── Proposal.js        # Proposals
│   ├── Agreement.js       # Contracts
│   ├── Payment.js         # Payment records
│   ├── Evaluation.js      # KPI scores
│   └── Notification.js    # Notifications
├── middleware/
│   ├── auth.js            # JWT + RBAC
│   ├── validate.js        # Input validation
│   └── errorHandler.js    # Global error handler
├── controllers/
│   ├── authController.js
│   ├── userController.js
│   ├── vendorController.js
│   ├── requirementController.js
│   ├── proposalController.js
│   ├── agreementController.js
│   ├── paymentController.js
│   ├── evaluationController.js
│   └── notificationController.js
├── routes/
│   ├── auth.js
│   ├── users.js
│   ├── vendors.js
│   ├── requirements.js
│   ├── proposals.js
│   ├── agreements.js
│   ├── payments.js
│   ├── evaluations.js
│   └── notifications.js
└── utils/
    ├── helpers.js         # JWT, notifications, pagination
    └── seed.js            # Database seeder
```

---

## Connecting Frontend to Backend

In your React app, set the base URL:

```js
// src/api/axios.js
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
});

// Attach JWT automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ves_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
```

Example login call:
```js
const { data } = await api.post('/auth/login', { email, password });
localStorage.setItem('ves_token', data.token);
```
