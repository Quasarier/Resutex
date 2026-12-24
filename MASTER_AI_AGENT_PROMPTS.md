# RESUME PLATFORM
## MASTER AI AGENT IMPLEMENTATION PROMPTS

**Document Type:** Engineering Execution Specification  
**Project:** Full-Stack Resume Builder with LaTeX PDF Generation  
**Development Strategy:** Phase-wise implementation  
**Target Duration:** 6–8 weeks  
**Primary Coding Agent:** Antigravity / equivalent autonomous coding agent

---

# PART 1 — PROJECT IDENTITY AND VISION

## 1.1 Project Overview

Build a modern, full-stack, web-based resume-building platform inspired by Reactive Resume (https://rxresu.me/).

The platform must allow users to create, customize, manage, analyze and export professional resumes through an intuitive web interface.

The defining technical feature is a hybrid document-generation architecture:

React + TypeScript for the frontend, Python + FastAPI for the backend, structured JSON for resume data, and LaTeX (XeLaTeX) for professional PDF generation.

The application must be designed as a complete product, not a basic CRUD application or a simple LaTeX template wrapper.

## 1.2 Product Objectives

The platform must eventually support:

* User authentication and personal workspaces.
* Multiple resumes per user.
* Structured resume editing.
* Live document preview.
* Multiple professionally designed templates.
* LaTeX-based PDF generation.
* JSON resume import and export.
* Resume version management.
* ATS-oriented validation.
* AI-assisted resume improvements.
* Job-description matching.
* Cover letter generation.
* Job application tracking.
* Public resume sharing.

Implement these features progressively according to the phases below.

## 1.3 Product Philosophy

The application must follow these principles:

* Resume content must be independent of visual templates.
* Users must never lose resume data when switching templates.
* Generated PDFs must be professional and machine-readable.
* The editor must remain intuitive for non-technical users.
* The architecture must support future expansion.
* Security and data privacy must be considered from the beginning.
* All major functionality must be genuinely implemented and tested.

---

# PART 2 — NON-NEGOTIABLE GLOBAL INSTRUCTIONS

These instructions apply to EVERY implementation phase.

## 2.1 Autonomous Engineering

You are the primary software engineer responsible for implementing this project.

Do not merely explain how something should be implemented.

Inspect the repository, understand its current state, write the necessary code, integrate components, run tests and verify the implementation.

Do not stop after producing a plan.

## 2.2 Repository Inspection

Before starting any phase:

1. Inspect the complete existing project structure.
2. Read README.md and MASTER_ROADMAP.md if present.
3. Inspect existing dependencies and configurations.
4. Identify completed functionality.
5. Identify missing functionality.
6. Review previous phase deliverables.
7. Identify potential integration conflicts.

Never assume that an earlier phase was completed simply because its documentation says so.

Verify actual implementation.

## 2.3 Architecture Preservation

Maintain the following architecture unless a genuine technical limitation requires a documented change.

**Frontend**
* React
* TypeScript
* Vite
* Tailwind CSS
* shadcn/ui
* Zustand
* TanStack Query
* React Hook Form
* Zod
* PDF.js
* dnd-kit

**Backend**
* Python
* FastAPI
* Pydantic
* SQLAlchemy
* Alembic
* PostgreSQL

**Document Generation**
* LaTeX
* XeLaTeX
* Tectonic as an alternative for evaluation
* PyMuPDF for PDF inspection

**Infrastructure**
* Docker
* Docker Compose
* Redis when background processing requires it

Do not introduce unnecessary frameworks or replace established technologies without justification.

## 2.4 Code Quality

* Use modular, maintainable code.
* Avoid oversized components and monolithic backend files.
* Follow consistent naming conventions.
* Use strict TypeScript wherever practical.
* Use proper Python typing.
* Implement error handling.
* Validate all external inputs.
* Avoid duplicated business logic.
* Keep frontend, backend and rendering responsibilities separate.
* Do not hardcode secrets or credentials.
* Use environment variables for configuration.
* Maintain database migrations.

## 2.5 Frontend Requirements

The frontend must look and behave like a polished commercial SaaS product.

Do not create a generic dashboard with disconnected cards and placeholder functionality.

Ensure:

* Consistent spacing and typography.
* Professional visual hierarchy.
* Responsive layouts.
* Functional navigation.
* Meaningful loading states.
* Empty states.
* Error states.
* Form validation.
* Accessible controls.
* Functional buttons and interactions.
* Consistent component styling.

Do not redesign already approved screens unnecessarily.

## 2.6 Testing Requirements

After every implementation phase:

* Run frontend type checking.
* Run frontend linting.
* Run relevant frontend tests.
* Run production frontend build.
* Run backend linting.
* Run backend tests.
* Verify database migrations where applicable.
* Test actual API integration.
* Fix failures introduced by the implementation.

Never claim a test passed unless it was actually executed successfully.

Do not suppress test failures to make the build appear successful.

## 2.7 Documentation Rules

Maintain:

* README.md
* MASTER_ROADMAP.md
* ARCHITECTURE.md
* API.md
* DATABASE.md
* RENDERING_ENGINE.md
* SECURITY.md

Update documentation only when necessary.

Do not rewrite README.md after every phase.

Keep README product-focused and professionally written.

Maintain MASTER_ROADMAP.md as the authoritative implementation progress record.

## 2.8 Phase Completion Rules

A phase is complete only when:

1. All required functionality is implemented.
2. Components are integrated.
3. Tests have been executed.
4. Critical failures have been fixed.
5. Documentation has been updated.
6. No known major regression remains.
7. The phase acceptance criteria are satisfied.

At the end of each phase, provide:

* Implementation summary.
* Files created.
* Files modified.
* Features completed.
* Tests executed.
* Test results.
* Known limitations.
* Remaining issues.
* Recommended next phase.

Do not silently move incomplete functionality into the completed section.

---

# PART 3 — MASTER IMPLEMENTATION ROADMAP

The project consists of ten implementation phases.

PHASE 1 — Foundation and Architecture

PHASE 2 — Authentication and Dashboard

PHASE 3 — Structured Resume Editor

PHASE 4 — Template and Design System

PHASE 5 — LaTeX Rendering Engine

PHASE 6 — Live Preview and Export

PHASE 7 — ATS Analysis Engine

PHASE 8 — AI Resume Assistant

PHASE 9 — Testing, Security and Optimization

PHASE 10 — Deployment and Production Release

Implement the phases sequentially.

Do not start implementing a later phase prematurely unless a small dependency or interface is necessary for the current phase.

---

# PART 4 — PHASE-WISE IMPLEMENTATION PROMPTS

# PHASE 1
## PROJECT FOUNDATION AND ARCHITECTURE

### Objective

Establish the complete technical foundation of the application.

Create a clean, scalable monorepo with a working frontend, backend, database environment and shared data contracts.

### Agent Instructions

Inspect the existing repository.

If the repository is empty, initialize the project.

If a partial implementation exists, preserve useful work and extend it instead of recreating everything.

### Implementation Tasks

**1. Repository Setup**

Create the initial monorepo structure:

* frontend/
* backend/
* rendering/
* shared/
* infrastructure/
* docs/

Initialize Git-compatible project configuration.

Create appropriate .gitignore and .env.example files.

**2. Frontend Foundation**

Initialize React + TypeScript using Vite.

Configure:

* Tailwind CSS.
* shadcn/ui.
* React Router or another justified routing solution.
* Zustand.
* TanStack Query.
* React Hook Form.
* Zod.

Create the initial application shell.

**3. Backend Foundation**

Initialize FastAPI.

Configure:

* Application entry point.
* Configuration management.
* Environment variables.
* CORS.
* Logging.
* Error handling.
* Health-check endpoint.
* Pydantic schemas.

**4. Database Foundation**

Configure PostgreSQL.

Integrate SQLAlchemy and Alembic.

Establish the initial database connection and migration structure.

**5. Shared Resume Schema**

Create a versioned JSON resume schema inspired by JSON Resume.

Support:

* Personal information.
* Education.
* Work experience.
* Internships.
* Projects.
* Skills.
* Certifications.
* Achievements.
* Publications.
* Languages.
* Custom sections.

Ensure the schema supports optional fields and multiple entries.

**6. Docker Environment**

Create Docker configurations for local development.

The frontend, backend and database must be independently manageable.

### Expected Deliverables

* Functional frontend development server.
* Functional backend server.
* Working database connection.
* Initial migrations.
* Shared resume schema.
* Docker Compose environment.
* Initial architecture documentation.
* MASTER_ROADMAP.md.

### Acceptance Criteria

* Frontend starts successfully.
* Backend starts successfully.
* Health endpoint responds correctly.
* Database connection works.
* Migrations execute.
* Frontend can communicate with the backend.
* No secrets are committed.

### Final Instruction

Do not begin authentication or resume editing.

Complete and verify the foundation first.

---

# PHASE 2
## AUTHENTICATION AND USER DASHBOARD

### Objective

Implement user authentication and the main application workspace.

### Implementation Tasks

**1. Authentication**

Implement:

* User registration.
* Login.
* Logout.
* Password hashing.
* Token or secure session management.
* Authentication middleware.
* Protected routes.
* Password reset foundation.

Use secure password hashing and appropriate session/token expiration.

**2. Database Models**

Create the necessary user and resume models.

Initial tables:

* users
* resumes
* resume_versions

Add appropriate relationships, constraints and indexes.

**3. User Dashboard**

Build a professional dashboard.

Include:

* Welcome section.
* Resume overview.
* Create Resume action.
* Recent resumes.
* Resume status.
* Last modified information.
* Account settings.
* Navigation sidebar.

**4. Resume Management**

Implement:

* Create resume.
* Rename resume.
* Duplicate resume.
* Delete resume.
* Retrieve resume.
* List user resumes.

Every operation must respect user ownership.

**5. Dashboard UI**

Use a polished SaaS dashboard design.

Avoid placeholder statistics and fake resume information in production views.

Create an explicitly identified demo environment if sample data is required.

### Acceptance Criteria

* Registration works.
* Login works.
* Logout works.
* Protected routes work.
* Resume CRUD works.
* Users cannot access other users' resumes.
* Dashboard data comes from actual backend APIs.
* Database persistence works.

---

# PHASE 3
## STRUCTURED RESUME EDITOR

### Objective

Build the main resume editing experience.

This is one of the most important phases.

The editor must allow users to create a complete resume without manually writing JSON or LaTeX.

### Implementation Tasks

**1. Editor Interface**

Create a split-screen editing experience.

Left side:
* Resume section navigation.
* Input forms.
* Section management.
* Entry management.

Right side:
* Document preview placeholder or initial HTML preview.
* Preview controls.

The actual PDF integration comes in Phase 6.

**2. Resume Sections**

Implement structured editors for:

* Personal information.
* Professional summary.
* Education.
* Work experience.
* Internships.
* Projects.
* Technical skills.
* Certifications.
* Achievements.
* Publications.
* Languages.
* Custom sections.

**3. Dynamic Entries**

Users must be able to:

* Add entries.
* Edit entries.
* Delete entries.
* Reorder entries.
* Hide optional sections.
* Restore hidden sections.

**4. Form Validation**

Use React Hook Form and Zod.

Validate required information and appropriate data formats.

Support optional fields without unnecessarily blocking the user.

**5. Autosave**

Implement reliable autosave.

Requirements:

* Debounced saving.
* Visible save status.
* Error recovery.
* Retry behavior.
* Protection against stale updates.
* Server-side validation.

**6. Version Management Foundation**

Save resume snapshots when appropriate.

Implement version identifiers and timestamps.

### Acceptance Criteria

* Every resume section can be edited.
* Multiple entries work.
* Section ordering works.
* Resume data persists.
* Refreshing the page does not lose saved information.
* Autosave failures are visible.
* Switching between resumes loads the correct data.

Do not introduce AI features in this phase.

---

# PHASE 4
## TEMPLATE AND DESIGN SYSTEM

### Objective

Create a reusable template architecture supporting multiple professional resume designs.

### Implementation Tasks

**1. Template Registry**

Create a template registration system.

Every template must have:

* Unique identifier.
* Name.
* Description.
* Category.
* Preview image.
* Supported page sizes.
* Supported customization settings.

Avoid hardcoding template-specific behavior throughout the application.

**2. Initial Templates**

Implement six initial templates:

1. Classic.
2. Academic.
3. Modern.
4. Minimal.
5. Technical.
6. Compact.

Each must have a genuinely different design.

Do not create six copies of one template with different colors.

**3. Customization**

Support:

* Font selection.
* Font size.
* Heading size.
* Page margins.
* Section spacing.
* Line spacing.
* Accent color.
* Page size.
* Section visibility.
* Section ordering.

**4. Template Gallery**

Create a template selection interface.

Include:

* Template thumbnails.
* Template descriptions.
* Preview functionality.
* Selection state.
* Category filtering.

**5. Design Consistency**

Ensure the design system is reusable across templates.

The template configuration must be separate from the resume content.

### Acceptance Criteria

* Six templates are registered.
* Templates have distinct visual identities.
* Users can switch templates.
* Resume content is preserved.
* Customization settings persist.
* Template metadata is available to the frontend.

Do not implement PDF compilation in this phase.

---

# PHASE 5
## LATEX DOCUMENT RENDERING ENGINE

### Objective

Implement the independent LaTeX-based PDF generation system.

This is the project's defining technical component.

### Implementation Tasks

**1. Rendering Architecture**

Create an independent rendering module.

Separate:

* Template registry.
* Resume data normalization.
* LaTeX generation.
* Compiler execution.
* PDF validation.
* Error reporting.

**2. Compiler Integration**

Implement XeLaTeX first.

Evaluate Tectonic as an alternative.

The compiler must be configurable through the rendering service.

**3. JSON-to-LaTeX Mapping**

Create a controlled mapping system.

Input:

* Structured resume JSON.
* Template identifier.
* Typography configuration.
* Page configuration.

Output:

* Generated LaTeX source.
* Compiled PDF.
* Compilation diagnostics.

**4. Template Implementation**

Implement LaTeX templates for the six registered designs.

Use shared rendering utilities wherever practical.

**5. Security**

Critical requirements:

* Never execute arbitrary user-provided LaTeX.
* Escape user-controlled text.
* Disable shell escape.
* Disable network access in compilation workers.
* Use isolated temporary directories.
* Set CPU and memory limits.
* Set compilation timeouts.
* Clean up intermediate files.
* Validate output files.

The main FastAPI process must not execute untrusted compilation workloads directly.

**6. Error Handling**

Handle:

* Missing fields.
* Invalid data.
* Unsupported characters.
* Missing fonts.
* Compilation timeout.
* Compilation failure.
* Invalid PDF output.

Return useful diagnostics without exposing sensitive server information.

**7. PDF Validation**

Use PyMuPDF or appropriate PDF utilities.

Verify:

* PDF validity.
* Page count.
* Text extraction.
* Required field presence.
* Character integrity.
* Font embedding where required.

### Acceptance Criteria

* All six templates compile.
* Unicode characters work.
* Special characters are handled safely.
* Long content is handled.
* PDF files open correctly.
* Extracted text is readable.
* Compilation failures are handled safely.
* Rendering is isolated.

Do not proceed until the rendering engine is reliable.

---

# PHASE 6
## LIVE PREVIEW AND EXPORT SYSTEM

### Objective

Integrate the LaTeX rendering engine into the resume editor.

### Implementation Tasks

**1. Preview Architecture**

Implement two preview layers.

Fast preview:
* React-based approximation of the template.
* Immediate updates.
* No compiler invocation per keystroke.

Final preview:
* Actual LaTeX-generated PDF.
* PDF.js integration.
* Accurate pagination.

The final PDF must be treated as authoritative.

**2. Rendering API**

Implement rendering endpoints.

Suggested endpoints:

POST /api/render

GET /api/render/{job_id}

GET /api/render/{job_id}/download

The exact API contract should support asynchronous rendering.

**3. Preview Controls**

Implement:

* Zoom in.
* Zoom out.
* Fit page.
* Page navigation.
* Full-screen preview.
* Refresh PDF.
* Rendering status.

**4. Export System**

Implement:

* PDF download.
* JSON export.
* JSON import.
* Export metadata.
* Resume version association.

**5. Performance**

Avoid unnecessary PDF recompilation.

Use request debouncing, rendering job tracking and caching where appropriate.

**6. Failure Recovery**

Show meaningful messages when:

* Compilation fails.
* Preview is unavailable.
* Network requests fail.
* Export is interrupted.

### Acceptance Criteria

* Editing updates the fast preview.
* Final PDF generation works.
* PDF preview works.
* All templates render.
* PDF downloads work.
* JSON export/import works.
* No resume information disappears during template switching.
* The UI handles rendering failures.

---

# PHASE 7
## ATS ANALYSIS AND RESUME VALIDATION

### Objective

Develop an ATS-oriented resume analysis engine.

Do not advertise guaranteed ATS compatibility.

The purpose is to identify potential machine-readability and resume-quality problems.

### Implementation Tasks

**1. PDF Text Extraction**

Extract text from generated PDFs.

Use PyMuPDF or Poppler utilities.

**2. Structural Analysis**

Check:

* Name presence.
* Email presence.
* Phone presence.
* Education section.
* Experience section.
* Projects section.
* Skills section.
* Standard headings.
* Date consistency.

**3. Formatting Analysis**

Detect potential issues:

* Multi-column layouts.
* Unusual reading order.
* Missing text.
* Empty sections.
* Excessive decorative formatting.
* Inconsistent date formats.
* Unexpected page breaks.
* Text extraction failures.

**4. Keyword Analysis**

Implement basic keyword extraction and comparison.

Support job-description input.

Identify:

* Present keywords.
* Missing relevant keywords.
* Skill overlap.
* Relevant experience.
* Potential content gaps.

Do not interpret missing keywords as proof that the user lacks a qualification.

**5. Analysis Dashboard**

Create an analysis interface.

Display:

* Findings.
* Severity.
* Explanation.
* Suggested correction.
* Relevant resume section.

Avoid misleading numerical ATS guarantees.

**6. PDF Validation Integration**

Run structural validation on generated PDFs.

### Acceptance Criteria

* PDF extraction works.
* Structural findings are accurate.
* Missing fields are identified.
* Reading-order problems can be reported.
* Job-description keyword comparison works.
* Findings are understandable.
* The analysis does not modify the resume automatically.

---

# PHASE 8
## AI RESUME ASSISTANT

### Objective

Introduce AI-powered writing and career-document assistance.

AI must operate on structured resume information.

### Implementation Tasks

**1. LLM Abstraction**

Implement a provider-independent LLM service.

Support configurable OpenAI-compatible providers.

API credentials must be securely stored and never exposed to the frontend.

**2. Writing Assistant**

Implement:

* Professional summary improvement.
* Experience bullet improvement.
* Project description improvement.
* Grammar correction.
* Clarity improvement.
* Action verb recommendations.
* Conciseness suggestions.

**3. Job Description Matching**

Allow users to paste a job description.

Compare it with the existing resume.

Generate:

* Skill overlap.
* Relevant experience.
* Missing keywords.
* Potential improvements.
* Requirements not evidenced by the resume.

**4. Controlled Editing**

AI suggestions must be displayed separately.

Users should be able to:

* Accept suggestions.
* Reject suggestions.
* Edit suggestions.
* Compare original and revised text.

**5. Hallucination Prevention**

Never invent:

* Employment history.
* Project achievements.
* Technical skills.
* Certifications.
* Academic qualifications.
* Performance metrics.
* Work experience.

If information is missing, ask the user rather than inventing it.

**6. Usage Management**

Implement:

* API error handling.
* Usage limits.
* Request logging without unnecessary sensitive content.
* Provider configuration.
* Graceful failure when AI is unavailable.

### Acceptance Criteria

* AI writing suggestions work.
* Job-description comparison works.
* Users control all modifications.
* No automatic unsupported achievements are introduced.
* API keys remain private.
* AI failures do not break the resume editor.

---

# PHASE 9
## TESTING, SECURITY AND PERFORMANCE OPTIMIZATION

### Objective

Prepare the application for a production release.

This phase is not merely about running a few test commands.

Perform a comprehensive review of the existing implementation.

### Implementation Tasks

**1. Frontend Testing**

Use Vitest and React Testing Library.

Test:

* Authentication.
* Resume editor.
* Form validation.
* Autosave.
* Template selection.
* Dashboard.
* Preview controls.
* Export interactions.

**2. Backend Testing**

Use Pytest.

Test:

* Authentication.
* Authorization.
* Resume CRUD.
* Database persistence.
* Version management.
* Rendering APIs.
* Validation services.
* Error handling.

**3. End-to-End Testing**

Use Playwright.

Test the complete workflow:

Registration → Login → Create Resume → Edit Sections → Select Template → Generate PDF → Download PDF.

**4. PDF Regression Testing**

Create a test dataset containing:

* Long descriptions.
* Unicode characters.
* Special characters.
* Missing optional fields.
* Multiple education records.
* Multiple projects.
* Multiple experience entries.
* Multi-page resumes.

Check text extraction and visual output.

**5. Security Audit**

Review:

* Authentication.
* Session management.
* Authorization.
* Input validation.
* File uploads.
* SQL injection risks.
* XSS.
* CSRF where applicable.
* Rate limiting.
* API exposure.
* LaTeX compiler isolation.
* Sensitive logging.

**6. Performance**

Optimize:

* Frontend bundle.
* API requests.
* Database queries.
* PDF rendering.
* Preview updates.
* Background job processing.

**7. Final Integration**

Resolve integration defects between:

* Frontend.
* Backend.
* Database.
* Rendering engine.
* AI service.

### Acceptance Criteria

* All critical automated tests pass.
* Main E2E workflow passes.
* PDF regression tests pass.
* No known critical security vulnerability remains.
* No major broken navigation or UI workflow.
* Production build succeeds.
* All services communicate correctly.

Provide an actual test report.

---

# PHASE 10
## DEPLOYMENT AND PRODUCTION RELEASE

### Objective

Deploy the application and prepare it for real users.

### Implementation Tasks

**1. Production Configuration**

Create production configurations for:

* Frontend.
* Backend.
* Database.
* Rendering worker.
* Redis, if used.
* File storage.

**2. Deployment**

Preferred initial setup:

* Frontend: Vercel.
* Backend: Render.
* PostgreSQL: managed PostgreSQL.
* Rendering worker: Docker-compatible persistent worker.
* File storage: S3-compatible storage.

Verify actual provider limits before deployment.

Do not assume free-tier services support persistent background workers.

**3. Environment Management**

Create separate configurations for:

* Development.
* Testing.
* Production.

Never commit secrets.

**4. Database**

Implement:

* Production migrations.
* Backup strategy.
* Restore procedure.
* Connection security.

**5. Monitoring**

Add:

* Backend logging.
* Error tracking.
* Rendering job monitoring.
* Health checks.
* Basic performance metrics.

**6. Demo Environment**

Create an optional demonstration workspace.

Use synthetic sample data.

Keep demo permissions restricted so public visitors cannot access private user information or modify other users' resumes.

**7. Documentation**

Complete:

* Installation guide.
* Environment configuration guide.
* Deployment guide.
* User guide.
* Architecture documentation.
* API documentation.

### Acceptance Criteria

* Application is publicly accessible.
* Registration and login work.
* Resume editing works.
* PDF generation works in production.
* PDF downloads work.
* Database persists data.
* Rendering worker is operational.
* Production configuration is secure.
* Health checks pass.
* Main user workflow is verified after deployment.

---

# PART 5 — GLOBAL ARCHITECTURAL CONSTRAINTS

These constraints apply throughout the project.

## 5.1 Data Independence

The resume JSON must be the source of truth.

Never store the primary resume as raw LaTeX or HTML.

Templates must consume the same canonical data structure.

## 5.2 Template Independence

Templates must not contain user-specific resume information.

All user information must be supplied dynamically.

## 5.3 Rendering Independence

The LaTeX rendering engine must be modular and independently testable.

Do not tightly couple compiler execution to frontend components or API route handlers.

## 5.4 Security

Never trust user input.

Never execute arbitrary LaTeX.

Never expose secrets.

Never permit cross-user access to private resumes.

## 5.5 Maintainability

Avoid unnecessary abstractions, but establish clear boundaries between:

* Frontend.
* API.
* Database.
* Resume schema.
* Rendering.
* AI.
* Infrastructure.

## 5.6 No Fake Functionality

Do not use placeholder buttons that appear functional.

Do not hardcode dashboard statistics.

Do not simulate successful PDF generation.

Do not return fabricated API responses in production functionality.

Do not leave major features implemented only as frontend mockups.

---

# PART 6 — PHASE HANDOFF PROTOCOL

At the end of every phase, generate a structured handoff report.

Use the following format:

## PHASE COMPLETION REPORT

**Phase Number:**

**Phase Name:**

**Implementation Status:**

**1. Completed Work**
Describe the implemented functionality.

**2. Files Created**
List important new files.

**3. Files Modified**
List important modified files.

**4. Database Changes**
Describe models and migrations.

**5. API Changes**
List new or modified endpoints.

**6. Frontend Changes**
Describe new pages, components and interactions.

**7. Testing**
List commands executed and actual results.

**8. Build Verification**
Report frontend and backend build status.

**9. Known Issues**
List unresolved problems.

**10. Architecture Changes**
Explain any deviations from the original architecture.

**11. Roadmap Update**
Update MASTER_ROADMAP.md with accurate completion status.

**12. Next Phase Readiness**
Explain whether the next phase can safely begin.

Do not mark a phase complete if its acceptance criteria are not satisfied.

---

# PART 7 — HOW TO EXECUTE THE DOCUMENT

The entire document is the global project specification.

Do not ask the agent to implement all ten phases in a single operation.

Use this execution sequence:

**Initial instruction:**

Read the complete master prompt document. Understand the product, architecture, global constraints and ten-phase roadmap. Inspect the existing repository. Initialize or update MASTER_ROADMAP.md. Implement PHASE 1 only. Do not begin Phase 2 until Phase 1 is verified.

**After Phase 1:**

Read the current repository state and the master prompt again. Verify Phase 1 deliverables. Implement PHASE 2 only, preserving existing architecture and completed functionality.

**After Phase 2:**

Verify the existing implementation and implement PHASE 3 only.

Continue the same process through Phase 10.

At every transition, the agent must inspect the actual repository rather than relying exclusively on its previous conversation history.

---

# PART 8 — FINAL PRODUCT DEFINITION

The completed platform should provide a unified experience in which users can:

1. Create an account.
2. Open their personal dashboard.
3. Create a new resume.
4. Enter structured career information.
5. Choose from multiple professional templates.
6. Customize typography and layout.
7. Preview their resume.
8. Generate a LaTeX-based PDF.
9. Download and share their document.
10. Import and export resume data.
11. Analyze machine readability.
12. Improve content using AI.
13. Tailor resumes to specific job descriptions.
14. Maintain multiple resume versions.
15. Manage job applications.

The final system must be modular, secure, maintainable, extensible and production-ready.

**The primary engineering objective is not simply to build another resume editor. It is to build a complete career-document platform with structured data management, professional document rendering and intelligent resume assistance.**

END OF MASTER IMPLEMENTATION PROMPT DOCUMENT.
