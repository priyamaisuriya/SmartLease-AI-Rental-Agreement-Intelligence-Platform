# SmartLease: AI Rental Agreement Intelligence Platform
## Complete System Activity Diagrams & Process Documentation
**Project:** Major Project (Semester 1)  
**System Architecture:** MERN Stack + Google Gemini AI + LangChain Orchestration  
**Document Purpose:** System Analysis, Flow Architecture & Project Report Reference  

---

## 1. Executive Overview & System Context

**SmartLease** is an intelligent rental management platform designed to automate and protect rental agreements using artificial intelligence. The platform bridges the communication, legal, and operational gap between property owners (**Landlords**) and renters (**Tenants**), supervised by a **System Administrator**.

### Key System Actors
1. **Tenant (Renter):** Discovers properties, pre-screens landlord rules using AI, applies for tenancy, reviews complex legal contracts using Gemini AI analysis (summary, clause explainer, risk alerts, and document chat), accepts agreements, and pays rent/security deposit.
2. **Landlord (Property Owner):** Lists real-estate properties, sets custom conditions, reviews tenant applications, uploads legal agreements (PDF/DOCX), discusses terms via direct chat, and monitors rent settlements.
3. **SmartLease Backend System:** Node.js/Express server orchestrating MongoDB persistence across 16 collections, validating transitions, parsing files, issuing JWTs, compiling PDF invoices, and executing daily cron automation.
4. **Google Gemini AI Service:** External generative AI service (`gemini-3.7-flash` primary, `gemini-2.5-flash` fallback) performing text extraction analysis, risk identification, plain-language summaries, and context-grounded Q&A.
5. **Payment Gateway:** Secure financial interface handling payments (Card, UPI, Netbanking) for initial rent and refundable security deposits.
6. **System Admin:** Audits platform health, user roles, permission RBAC matrices, platform configuration, and AI usage metrics.

---

## 2. Activity Diagram Index & PlantUML References

| # | Diagram Title | PlantUML Source File | Primary Focus |
|---|---------------|----------------------|---------------|
| **1** | [Master End-to-End Rental Lifecycle](#3-master-end-to-end-rental-lifecycle-activity-diagram) | `docs/uml_activity_diagram_master_lifecycle.puml` | Cross-functional swimlane workflow covering all system actors |
| **2** | [AI Agreement Intelligence Pipeline](#4-ai-agreement-intelligence--analysis-pipeline) | `docs/uml_activity_diagram_ai_pipeline.puml` | Document parsing, prompt generation, fallback, and caching |
| **3** | [Rental Booking & State Engine](#5-rental-booking--state-engine-lifecycle) | `docs/uml_activity_diagram_booking_workflow.puml` | Strict 13-state rental booking machine and transition rules |
| **4** | [Payment Processing & Invoicing](#6-payment-processing--automated-invoicing-flow) | `docs/uml_activity_diagram_payment_invoice.puml` | Double-spend prevention, payment verification, and PDF invoice compilation |
| **5** | [Authentication & OTP Verification](#7-user-registration--otp-email-verification) | `docs/uml_activity_diagram_auth_otp.puml` | SHA-256 OTP hashing, TTL auto-expiry, brute-force guard, and JWT issuance |
| **6** | [Automated Rent Reminders (Cron)](#8-automated-rent-reminders--daily-cron-scheduler) | `docs/uml_activity_diagram_reminders_cron.puml` | Midnight background automation, recurring bills, and overdue tracking |

---

## 3. Master End-to-End Rental Lifecycle Activity Diagram

### 3.1 Overview
This multi-swimlane diagram illustrates the full journey from initial property discovery by the tenant, landlord application screening, document parsing, AI multi-vector risk detection, agreement acceptance, payment processing, PDF invoice generation, and tenancy confirmation.

### 3.2 Diagram (Swimlane View)

```mermaid
flowchart TD
    %% Swimlane Definitions
    subgraph TENANT ["👤 Tenant"]
        T_START((Start)) --> T_BROWSE["Browse Properties & Apply Filters"]
        T_BROWSE --> T_PREVIEW["Select Property & Request AI Condition Check"]
        T_COND_CHECK{"Agree with rules?"}
        T_COND_CHECK -- No --> T_ABORT((Exit / Select Other))
        T_COND_CHECK -- Yes --> T_BOOK["Select Dates & Submit Rental Application"]
        T_REVIEW_AGREE["Receive Agreement Ready Alert"]
        T_RUN_AI["Request AI Analysis Suite"]
        T_SATISFIED{"Accept Terms?"}
        T_NEGOTIATE["Open Direct Chat with Landlord"]
        T_FORMAL_ACCEPT["Formally Accept Agreement & Conditions"]
        T_PAY_SCREEN["Navigate to Checkout"]
        T_PAY_AUTH["Authorize Payment (Card / UPI / Netbanking)"]
        T_DONE((Lease Active - Download PDF Invoice))
    end

    subgraph LANDLORD ["🏠 Landlord"]
        L_NOTIF["Receive New Rental Application"]
        L_DECISION{"Approve Application?"}
        L_REJECT["Enter Rejection Reason"]
        L_UPLOAD["Upload Legal Rental Agreement (PDF / DOCX)"]
        L_CHAT_RESOLVE["Discuss / Resolve Clauses"]
        L_CONFIRM_NOTIF["Receive Payment & Lease Confirmed Alert"]
    end

    subgraph BACKEND ["⚙️ SmartLease Platform (Backend)"]
        B_COND["Fetch Rules & Format AI Prompt"]
        B_CREATE_RENTAL["Create Rental (Status: pending)"]
        B_SET_REJ["Update Rental (Status: rejected)"]
        B_EXTRACT["DocumentService: Extract Raw Text from File"]
        B_SET_AGR_PEND["Update Rental (Status: agreement_pending)"]
        B_AI_CACHE["Cache Analysis to AgreementAnalysis & Log AIUsage"]
        B_SET_AGR_ACC["Update Rental (Status: agreement_accepted -> payment_pending)"]
        B_VERIFY_PAY["Create Payment Record & Set Status to paid"]
        B_INVOICE["InvoiceService: Compile PDF Tax Invoice"]
        B_ACTIVATE["Update Rental: confirmed -> active | Property: rented"]
    end

    subgraph AI_SERVICE ["🤖 Google Gemini AI"]
        AI_COND["Analyze Property Rules for Red Flags"]
        AI_PARALLEL["Process Multi-Vector Analysis:\n1. Summary\n2. Risk Detection\n3. Clause Explainer\n4. Interactive Q&A"]
    end

    subgraph GATEWAY ["💳 Payment Gateway"]
        GW_PROC["Process Transaction Securely"]
        GW_VERIFY{"Payment Approved?"}
    end

    %% Workflow Interconnections
    T_PREVIEW --> B_COND --> AI_COND --> T_COND_CHECK
    T_BOOK --> B_CREATE_RENTAL --> L_NOTIF --> L_DECISION
    L_DECISION -- Reject --> L_REJECT --> B_SET_REJ --> T_ABORT
    L_DECISION -- Approve --> L_UPLOAD --> B_EXTRACT --> B_SET_AGR_PEND --> T_REVIEW_AGREE
    T_REVIEW_AGREE --> T_RUN_AI --> AI_PARALLEL --> B_AI_CACHE --> T_SATISFIED
    T_SATISFIED -- No --> T_NEGOTIATE --> L_CHAT_RESOLVE --> L_UPLOAD
    T_SATISFIED -- Yes --> T_FORMAL_ACCEPT --> B_SET_AGR_ACC --> T_PAY_SCREEN
    T_PAY_SCREEN --> T_PAY_AUTH --> GW_PROC --> GW_VERIFY
    GW_VERIFY -- No --> T_PAY_SCREEN
    GW_VERIFY -- Yes --> B_VERIFY_PAY --> B_INVOICE --> B_ACTIVATE
    B_ACTIVATE --> L_CONFIRM_NOTIF
    B_ACTIVATE --> T_DONE
```

### 3.3 Detailed Step Description
1. **Property Exploration & Pre-Screening:** The tenant views listed properties. Before applying, the tenant triggers `Analyze Property Conditions`. The backend passes the landlord's rules to Gemini AI, alerting the tenant to restrictive pet policies, visitor bans, or heavy penalties.
2. **Application Booking:** The tenant picks lease dates (`startDate`, `endDate`). System creates a `Rental` document with `status: 'pending'`.
3. **Landlord Application Review:**
   - *Rejection Path:* Landlord supplies a reason. Rental status becomes `rejected`. Process halts.
   - *Acceptance Path:* Landlord accepts application. Status updates to `agreement_pending`. Landlord uploads legal lease document.
4. **Document Ingestion & AI Inspection:**
   - Backend `DocumentService` extracts raw text from PDF/DOCX.
   - Tenant requests AI tools: summary, clause breakdown, hidden risk detection, and natural language Q&A.
   - Results are persisted in `AgreementAnalysis` and audited in `AIUsage`.
5. **Negotiation / Acceptance:**
   - If clauses are unfair, tenant chats with landlord in real-time. Landlord can upload a revised agreement (`version + 1`).
   - If satisfied, tenant formally accepts (`status: 'agreement_accepted'`).
6. **Payment & Activation:**
   - Tenant authorizes initial rent + security deposit.
   - Payment gateway verifies mock card/UPI/netbanking transaction.
   - `InvoiceService` compiles a PDF invoice.
   - Status updates: `payment_success` $\to$ `confirmed` $\to$ `active`.
   - Property status switches to `rented`.

---

## 4. AI Agreement Intelligence & Analysis Pipeline

### 4.1 Overview
Covers raw legal document text extraction, prompt engineering, multi-model execution with automatic failover, audit telemetry, and intelligent response caching.

### 4.2 Diagram

```mermaid
flowchart TD
    START((Start)) --> A1["User requests AI Analysis\n(Summary / Risk / Clause / QA)"]
    A1 --> A2["Verify JWT Auth & Permissions"]
    A2 --> A3{"Is Analysis already\ncached in DB?"}
    
    A3 -- Yes --> A4["Fetch from AgreementAnalysis collection"]
    A4 --> DISPLAY["Render Formatted Markdown / JSON to User"]
    DISPLAY --> FINISH((End))
    
    A3 -- No --> A5{"Has document text\nbeen extracted?"}
    A5 -- Yes --> A6["Load pre-extracted text from Agreement document"]
    
    A5 -- No --> A7{"Detect File Extension"}
    A7 -- .pdf --> A8["Parse via DocumentService (pdf-parse buffer)"]
    A7 -- .docx --> A9["Parse via DocumentService (mammoth text parser)"]
    A8 --> A10["Normalize whitespace & clean legal text"]
    A9 --> A10
    A10 --> A11["Save extractedText to Agreement in DB"]
    A11 --> A6
    
    A6 --> A12["Format Prompt with Legal System Guardrails"]
    
    subgraph MODEL_FALLBACK ["Model Execution & Automatic Fallback"]
        A12 --> M1["Invoke Primary Model: gemini-3.7-flash"]
        M1 --> M2{"Inference Success?"}
        M2 -- Yes --> M3["Receive Structured AI Response"]
        M2 -- No (Quota / Timeout / Error) --> M4["Log Warning & Trigger Fallback: gemini-2.5-flash"]
        M4 --> M5{"Fallback Success?"}
        M5 -- Yes --> M3
        M5 -- No --> M6["Format Friendly Error & Save failed in AIUsage"]
    end
    
    M6 --> ERR_DISPLAY["Show Retry Notice on UI"] --> FINISH
    
    M3 --> S1["Save Result in AgreementAnalysis"]
    S1 --> S2["Record Metric Entry in AIUsage\n(user, model, operation, status='success')"]
    S2 --> DISPLAY
```

### 4.3 Technical Highlights
- **Document Extractors:** `pdf-parse` for binary PDF extraction; `mammoth` for DOCX XML parsing.
- **Resilience Architecture:** If `gemini-3.7-flash` experiences quota exhaustion (HTTP 429) or transient timeouts (HTTP 503), the service automatically switches to `gemini-2.5-flash` before throwing any user-facing error.
- **Cache Minimization:** Repeated requests for identical analyses on unmodified agreement versions hit `AgreementAnalysis` directly with $O(1)$ response time, eliminating unnecessary token costs.

---

## 5. Rental Booking & State Engine Lifecycle

### 5.1 Overview
The rental workflow is governed by a strict finite state machine defined in `backend/models/Rental.js` containing 13 distinct states. Invalid transitions are blocked at the schema pre-save hook.

### 5.2 State Machine Matrix

| State | Allowed Next States | Trigger Event |
|---|---|---|
| `pending` | `accepted`, `rejected`, `cancelled`, `expired` | Tenant applies; Landlord reviews |
| `accepted` | `agreement_pending`, `cancelled`, `conflict` | Landlord accepts applicant |
| `rejected` | *Terminal State* | Landlord declines application |
| `agreement_pending` | `agreement_accepted`, `cancelled`, `conflict` | Agreement uploaded; awaiting tenant review |
| `agreement_accepted`| `payment_pending`, `payment_success`, `cancelled`, `conflict`| Tenant signs off on terms |
| `payment_pending` | `payment_success`, `cancelled`, `expired` | Checkout opened |
| `payment_success` | `confirmed`, `cancelled`, `conflict` | Gateway confirms fund transfer |
| `confirmed` | `active`, `cancelled` | Invoice generated; dates locked |
| `active` | `completed`, `cancelled` | Move-in date reached; tenancy live |
| `completed` | *Terminal State* | Tenancy ends naturally; deposit returned |
| `cancelled` | *Terminal State* | Withdrawn, terminated, or aborted |
| `expired` | *Terminal State* | Inaction timeout reached |
| `conflict` | `cancelled` | Property booked concurrently by another party |

### 5.3 Diagram

```mermaid
flowchart TD
    S0((Start)) --> B1["Tenant Submits Booking Request"]
    B1 --> S_PENDING["Status: pending"]
    
    S_PENDING --> D1{"Landlord Action?"}
    D1 -- Reject --> S_REJECTED["Status: rejected\n(rejectionReason recorded)"]
    D1 -- Tenant Cancels --> S_CANCELLED["Status: cancelled"]
    D1 -- Accept --> S_ACCEPTED["Status: accepted"]
    
    S_ACCEPTED --> B2["Landlord uploads / assigns Agreement"]
    B2 --> S_AGR_PEND["Status: agreement_pending"]
    
    S_AGR_PEND --> D2{"Double Booking / Overlap?"}
    D2 -- Conflict detected --> S_CONFLICT["Status: conflict"] --> S_CANCELLED
    D2 -- No Conflict --> B3["Tenant reviews via AI Tools"]
    
    B3 --> D3{"Tenant Agrees to Terms?"}
    D3 -- Negotiate --> B4["Chat with Landlord & upload rev version"] --> S_AGR_PEND
    D3 -- Accept --> S_AGR_ACC["Status: agreement_accepted\n(version & timestamp locked)"]
    
    S_AGR_ACC --> S_PAY_PEND["Status: payment_pending"]
    
    S_PAY_PEND --> D4{"Payment Result?"}
    D4 -- Timeout / No Pay --> S_EXPIRED["Status: expired"]
    D4 -- Cancelled by User --> S_CANCELLED
    D4 -- Payment Successful --> S_PAY_SUCC["Status: payment_success"]
    
    S_PAY_SUCC --> S_CONFIRMED["Status: confirmed\n(Property Status -> rented)"]
    S_CONFIRMED --> S_ACTIVE["Status: active\n(Lease Term starts)"]
    
    S_ACTIVE --> D5{"Lease Conclusion"}
    D5 -- Normal Expiry --> S_COMPLETED["Status: completed\n(Property Status -> available)"]
    D5 -- Early Dispute --> S_CANCELLED
    
    S_REJECTED --> END_NODE((End))
    S_COMPLETED --> END_NODE
    S_CANCELLED --> END_NODE
    S_EXPIRED --> END_NODE
```

---

## 6. Payment Processing & Automated Invoicing Flow

### 6.1 Overview
Handles the financial transaction for first-month rent and refundable security deposit. Prevents double charges through partial unique database indexes and automatically generates a PDF tax invoice.

### 6.2 Diagram

```mermaid
flowchart TD
    P_START((Start)) --> P1["Tenant opens Payment Screen"]
    P1 --> P2["Calculate Due Amount:\nFirst Month Rent + Security Deposit"]
    P2 --> P3{"Check DB for existing open payment"}
    
    P3 -- Found open order --> P4["Reuse existing order"]
    P3 -- None found --> P5["Create new Payment document (status: created)"]
    P4 --> P6["Select Mock Payment Method:\n[Card | UPI | Netbanking]"]
    P5 --> P6
    
    P6 --> P7["Tenant Enters Credentials & Confirms"]
    P7 --> P8{"Gateway Authorization"}
    
    P8 -- Failed --> P9["Update Payment status to failed"]
    P9 --> P10["Show Error Alert with Retry"] --> P6
    
    P8 -- Success --> P11["Update Payment status to paid\nRecord transactionId & paidAt"]
    P11 --> P12["Update Rental: agreement_accepted -> payment_success -> confirmed"]
    P12 --> P13["Update Property: available -> rented"]
    
    subgraph INVOICE_GENERATION ["InvoiceService Engine"]
        P13 --> I1["Generate Sequential Invoice Number (INV-YYYYMMDD-XXXX)"]
        I1 --> I2["Compile PDF Document with:\n- Platform & Tax Details\n- Landlord & Tenant Profiles\n- Rental & Property Specifications\n- Itemized Rent & Deposit Breakdown\n- Transaction ID & Timestamp"]
        I2 --> I3["Save PDF to uploads/invoices/ directory"]
        I3 --> I4["Save invoiceNumber & invoicePath to Payment record"]
    end
    
    I4 --> N1["Send confirmation email with PDF Invoice attached to Tenant"]
    I4 --> N2["Send payment notification email to Landlord"]
    I4 --> N3["Trigger real-time in-app notifications"]
    
    N1 --> P_END((Tenant Downloads Invoice PDF))
    N2 --> P_END
    N3 --> P_END
```

### 6.3 Concurrency & Fraud Prevention
- **MongoDB Partial Indexes:**
  - `one_open_payment_per_rental`: Guarantees only one payment can exist in `created` or `pending` status per rental booking.
  - `one_paid_payment_per_rental`: Ensures a rental can never have more than one successful `paid` transaction.

---

## 7. User Registration & OTP Email Verification

### 7.1 Overview
Protects account authenticity through two-step verification. Uses 6-digit numeric OTPs, cryptographic hashing, time-to-live indexes, brute-force throttling, and secure JWT generation.

### 7.2 Diagram

```mermaid
flowchart TD
    AUTH_START((Start)) --> U1["User submits Registration Form\n(Name, Email, Password, Role, Phone)"]
    U1 --> U2["Validate fields & regex formatting"]
    U2 --> U3{"Does Email already exist in User collection?"}
    
    U3 -- Yes --> U4["Return HTTP 400 'Email already registered'"] --> STOP_NODE((Exit))
    
    U3 -- No --> U5["Generate secure 6-digit numeric OTP"]
    U5 --> U6["Hash OTP with SHA-256"]
    U6 --> U7["Upsert EmailVerification record\n(expiresAt: 10 mins, attempts: 0)"]
    U7 --> U8["Send Verification Email via Nodemailer"]
    
    U8 --> U9["User receives email & enters OTP on screen"]
    U9 --> U10["Lookup EmailVerification by email"]
    
    U10 --> U11{"Does OTP Record Exist?"}
    U11 -- No (Expired via TTL) --> U12["Return HTTP 400 'OTP Expired'"]
    U12 --> U13["Prompt User to Click 'Resend OTP'"] --> U5
    
    U11 -- Yes --> U14{"Are failed attempts >= 5?"}
    U14 -- Yes --> U15["Delete record & Return HTTP 429 'Too many attempts'"] --> STOP_NODE
    
    U14 -- No --> U16{"Entered OTP Hash == Stored Hash?"}
    U16 -- No --> U17["Increment attempts counter in DB"]
    U17 --> U18["Display 'Invalid OTP' Error"] --> U9
    
    U16 -- Yes --> U19["Mark EmailVerification verified = true"]
    U19 --> U20["Hash password with bcrypt (10 rounds)"]
    U20 --> U21["Create User record (emailVerified: true, isActive: true)"]
    U21 --> U22["Fetch sessionTimeoutMinutes from PlatformSettings"]
    U22 --> U23["Generate Signed JWT Token"]
    U23 --> U24["Log event in ActivityLog"]
    U24 --> U25["Redirect User to Role-Specific Dashboard"] --> AUTH_END((Logged In))
```

### 7.3 Security Guardrails
- **Zero Plain-Text OTPs:** OTPs are never stored in plain text; only SHA-256 digests are persisted.
- **TTL Database Index:** The `expiresAt` field in MongoDB has `expireAfterSeconds: 0`. Documents are purged automatically by the database engine upon expiration.
- **Attempt Throttling:** After 5 failed attempts, the record is invalidated to stop brute-force attacks.

---

## 8. Automated Rent Reminders & Daily Cron Scheduler

### 8.1 Overview
Automates post-booking monthly rent collection through a background cron job scheduled daily at 00:00 midnight. Updates reminder statuses and creates new billing records.

### 8.2 Diagram

```mermaid
flowchart TD
    CRON_START((Daily 00:00 Cron Trigger)) --> C1["Execute RentReminderService.runRentReminderAutomation()"]
    
    subgraph PHASE1 ["Phase 1: Progress Existing Unpaid Reminders"]
        C1 --> P1_SCAN["Query unpaid reminders (status: upcoming OR due)"]
        P1_SCAN --> P1_LOOP{"Check each reminder against current date"}
        P1_LOOP -- Today >= DueDate && < GraceLimit --> P1_DUE["Update status to due & notify Tenant"]
        P1_LOOP -- Today >= GraceLimit --> P1_OVERDUE["Update status to overdue & send urgent alert to Tenant + Landlord"]
        P1_LOOP -- Today < DueDate --> P1_KEEP["Retain status as upcoming"]
    end
    
    subgraph PHASE2 ["Phase 2: Generate Monthly Recurring Reminders"]
        P1_DUE --> P2_SCAN["Query all Rentals with status = 'active'"]
        P1_OVERDUE --> P2_SCAN
        P1_KEEP --> P2_SCAN
        
        P2_SCAN --> P2_LOOP{"For each active Rental lease"}
        P2_LOOP --> P2_CALC["Calculate next monthly due date from startDate day-of-month"]
        P2_CALC --> P2_CHECK{"Does RentReminder exist for this billing cycle?"}
        
        P2_CHECK -- Yes --> P2_SKIP["Skip generation (already recorded)"]
        P2_CHECK -- No --> P2_ACTIVE{"Is DueDate <= Rental.endDate?"}
        
        P2_ACTIVE -- Yes --> P2_CREATE["Insert new RentReminder record\n(amount = rental.monthlyRent, status = upcoming)"]
        P2_CREATE --> P2_ALERT["Dispatch upcoming rent reminder notification to Tenant"]
        P2_ACTIVE -- No --> P2_EXPIRE["Lease tenure ending; skip generation"]
    end
    
    subgraph USER_SETTLEMENT ["Tenant & Landlord Settlement Flow"]
        P2_ALERT --> T_VIEW["Tenant views reminders on Reminders Dashboard"]
        T_VIEW --> T_MARK["Tenant pays rent & marks reminder as paid"]
        T_MARK --> S_UPDATE["Platform updates status: paid, paidAt: now()"]
        S_UPDATE --> L_VERIFY["Landlord reviews and confirms payment receipt"]
    end
    
    L_VERIFY --> CRON_END((End of Job))
    P2_SKIP --> CRON_END
    P2_EXPIRE --> CRON_END
```

---

## 9. Database Collections Mapping Table

Below is the mapping between the workflow activities and the 16 MongoDB collections implemented in the backend:

| Collection Name | Mongoose Model | Active Activity References | Core Fields Affected |
|---|---|---|---|
| `users` | `User` | Auth, Listing, Booking, Payment, Reminders | `email`, `role`, `isActive`, `emailVerified`, `lastLogin` |
| `properties` | `Property` | Property Listing, Discovery, Tenancy Activation | `status` (`available` $\to$ `rented`), `images`, `conditions` |
| `rentals` | `Rental` | Application, AI Review, Booking Lifecycle | `status` (13 states), `acceptedAgreement`, `confirmedAt` |
| `agreements` | `Agreement` | Landlord Upload, Document Parsing, Signing | `extractedText`, `fileUrl`, `version`, `acceptedBy` |
| `agreementanalyses`| `AgreementAnalysis`| AI Summary, Risk Detection, Clause Explainer | `type`, `input`, `result`, `agreement`, `user` |
| `payments` | `Payment` | Tenant Checkout, Invoice Generation | `transactionId`, `paymentStatus`, `invoicePath`, `paidAt` |
| `rentreminders` | `RentReminder` | Monthly Rent Reminders, Cron Job | `dueDate`, `amount`, `status` (`upcoming`, `due`, `overdue`, `paid`) |
| `aiusages` | `AIUsage` | AI Analytics, Fallback Tracking | `operation`, `model`, `status` (`success`, `failed`), `user` |
| `conversations` | `Conversation` | Direct Negotiation Chat | `participants`, `property`, `rental`, `lastMessage` |
| `chatmessages` | `ChatMessage` | Real-time Messaging | `sender`, `recipient`, `text`, `read`, `readAt` |
| `notifications` | `Notification` | System Alerts across all steps | `type`, `message`, `isRead`, `relatedEntityModel`, `link` |
| `activitylogs` | `ActivityLog` | Security & Admin Audit Trail | `action`, `module`, `targetType`, `ipAddress`, `status` |
| `emailverifications`| `EmailVerification`| Account Registration OTP | `email`, `otpHash`, `expiresAt` (TTL), `attempts`, `verified` |
| `feedbacks` | `Feedback` | Platform Reviews | `rating`, `category`, `feedback`, `status` |
| `rolepermissions` | `RolePermission` | Admin RBAC Authorization | `role`, `permissions` |
| `platformsettings`| `PlatformSettings`| Global System Config | `sessionTimeoutMinutes`, `siteName`, `contactEmail` |

---

## 10. Summary & Report Inclusion

This document and the companion `.puml` files in `docs/` provide the complete dynamic modeling required for:
1. **Major Project System Design Reports (Chapter 3 / 4: System Design & UML Modeling).**
2. **Viva / Presentation Defense:** Explaining how concurrency, AI fallback, legal risk extraction, and double-payment prevention are architected in code.
3. **Developer Handover:** Precise mapping of UI buttons $\to$ Controller endpoints $\to$ Database state mutations.

