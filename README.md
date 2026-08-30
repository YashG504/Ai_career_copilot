<div align="center">
  <img src="https://img.shields.io/badge/Status-Production%20Ready-success?style=for-the-badge" alt="Status" />
  <h1>Career Copilot</h1>
  <p><strong>An advanced, end-to-end career acceleration and tracking platform.</strong></p>
  
  <p>
    <img src="https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
    <img src="https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Redis-DC382D?style=flat-square&logo=redis&logoColor=white" alt="Redis" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind" />
  </p>
</div>

---

## Overview

Career Copilot is a full-stack platform engineered to streamline and optimize the modern job search workflow. The application acts as a comprehensive career management system, featuring automated resume parsing, interactive technical interview simulations, robust application tracking, and dynamic learning path generation.

The project is architected with a strict emphasis on performance, type safety, and scalable backend infrastructure.

## Core Features

- **Automated Resume Optimization:** Upload PDF or DOCX files for automated parsing and ATS criteria evaluation. Includes a built-in CV Improver to generate targeted resume revisions against specific job descriptions.
- **Interactive Interview Center:** Dynamic technical and behavioral interview simulation environments with real-time answer grading and feedback generation.
- **Application Tracking System (Kanban):** Integrated CRM board for managing job applications, complete with drag-and-drop state transitions.
- **Dynamic Learning Curriculums:** Generates customized, day-by-day technical learning paths to bridge identified skill gaps.
- **Algorithmic Job Matching:** Compares resume data points against targeted job descriptions to calculate alignment scores and uncover missing keywords.
- **Automated Document Generation:** Generates tailored cover letters mapped directly to target job requirements.

---

## System Architecture

The application implements a robust, production-grade architecture designed for high availability and concurrent processing:

- **Asynchronous Task Processing:** Heavy computational tasks (such as document parsing and generation) are offloaded to **BullMQ** workers backed by **Redis**, ensuring the main Node.js event loop remains unblocked.
- **Real-Time Client Synchronization:** Utilizes **Server-Sent Events (SSE)** to push asynchronous worker completion statuses to the frontend in real-time, eliminating HTTP polling overhead.
- **Advanced State Management:** The frontend leverages **TanStack Query (React Query)** for predictable server-state management, intelligent request deduplication, and optimistic UI updates.
- **Stateless Cloud Storage:** Local disk dependencies are bypassed entirely. Binary files are streamed directly to **Cloudinary**, adhering to serverless deployment best practices.
- **Database Optimization:** Implements concurrent data fetching and MongoDB Compound Indexes to ensure sub-millisecond query execution on analytical endpoints.
- **Zero-Trust Security:** API routes are fortified with Helmet HTTP headers, layer-7 brute-force protection, and strict Zod request schema validation to prevent injection and mass-assignment vulnerabilities.

---

## Technology Stack

### Frontend
- **Framework:** Next.js (App Router)
- **Library:** React 18
- **State Management:** TanStack Query
- **Styling:** Tailwind CSS, Shadcn/UI
- **Animation:** Framer Motion

### Backend
- **Runtime:** Node.js
- **Framework:** Express.js (REST API)
- **Database:** MongoDB, Mongoose
- **Message Broker:** Redis, BullMQ
- **Validation:** Zod
- **Storage:** Cloudinary
- **Integrations:** Google Generative AI SDK

---

## Getting Started

### Prerequisites
Ensure Node.js, MongoDB, and Redis are installed on your local environment.

### 1. Clone the repository
```bash
git clone https://github.com/YashG504/Ai_career_copilot.git
cd Ai_career_copilot
```

### 2. Backend Setup
```bash
cd server
npm install
```
Create a `.env` file in the `server` directory and add the following keys (see `.env.example`):
```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_connection_string
REDIS_URL=your_redis_connection_string
JWT_SECRET=your_jwt_secret
CLIENT_URL=http://localhost:3000
GEMINI_API_KEY=your_google_gemini_api_key
CLOUDINARY_URL=your_cloudinary_url
```

Start the primary backend server:
```bash
npm run dev
```

Start the asynchronous worker process (in a new terminal):
```bash
npm run worker
```

### 3. Frontend Setup
```bash
cd ../client
npm install
npm run dev
```
Navigate to `http://localhost:3000` in your browser.

---

<div align="center">
  <p>Engineered by Yash Ghotekar</p>
</div>
