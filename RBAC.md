# Vendor Evaluation System (VES) - RBAC Definition

## Role Model

1. **ADMIN (System Controller)**
   - Scope: platform governance only.
   - Can: view all users, manage users, deactivate vendors, monitor logs and activity.
   - Cannot: approve requirements, proposals, agreements, or payments.

2. **MANAGER (Decision Maker)**
   - Scope: final business decisions.
   - Can: create and finalize agreements, final-approve requirements, shortlisted proposals, negotiated agreements, and payment approvals when configured.
   - Can also monitor KPI and procurement performance.
   - Cannot: directly approve vendor onboarding or run operational procurement tasks.

3. **PROCUREMENT (Operational)**
   - Scope: operational procurement workflow.
   - Can: approve/reject vendor registration, create requirements, evaluate proposals, shortlist vendors, run KPI evaluation, manage execution lifecycle.
   - Cannot: issue final approval decisions that belong to Manager.

4. **VENDOR (External User)**
   - Scope: own company activity only.
   - Can: register, maintain profile, create requirements (pending manager approval), view approved requirements, submit proposals, accept/negotiate agreements, update progress, submit delivery.
   - Cannot: access internal user data, approvals queue, or cross-vendor data.

## Mandatory Rules

- Vendor onboarding approval authority = **Procurement only**.
- Final business approvals authority = **Manager only**.
- Admin participates in **zero** business approvals.
- Procurement handles operational flow but does not replace Manager final authority.
- Vendor visibility is restricted to own records + publicly approved requirement data.

## API Permission Matrix (Ready for middleware mapping)

- `POST /api/auth/register`: public (vendor/procurement self-register)
- `POST /api/auth/login`: public
- `GET /api/users/*`: admin
- `GET /api/vendors`: admin/manager/procurement
- `PUT /api/vendors/:id/approve|reject`: procurement
- `PUT /api/vendors/:id/deactivate`: admin/procurement
- `POST /api/requirements`: procurement (live immediately) | vendor (approved only; pending until manager approves)
- `PUT /api/requirements/:id`: procurement | vendor (approved only; own records only)
- `DELETE /api/requirements/:id`: procurement | vendor (approved only; own records only)
- `PUT /api/requirements/:id/approve|reject`: manager (optional; e.g. legacy `pending` items)
- `POST /api/proposals`: vendor (approved vendor only)
- `PUT /api/proposals/:id/shortlist`: procurement
- `PUT /api/proposals/:id/approve|reject`: manager (procurement can reject before final stage if required by policy)
- `POST /api/agreements`: manager (from approved proposal)
- `PUT /api/agreements/:id`: manager (edit draft agreements)
- `PUT /api/agreements/:id/vendor-action`: vendor (own agreement)
- `PUT /api/agreements/:id/finalize`: manager
- `POST /api/payments`: procurement/manager (manager as final authority if approval gate enabled)
- `POST /api/evaluations`: procurement
- `GET /api/evaluations/rankings`: internal roles + vendor own ranking visibility via filtered view
