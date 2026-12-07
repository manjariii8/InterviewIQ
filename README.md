# InterviewIQ – AI-Powered Technical Interview & Communication Platform

**Understand. Explain. Improve. Succeed.**

InterviewIQ is an AI-powered interview preparation platform designed to help students prepare for technical interviews and improve how effectively they communicate their technical knowledge.

It addresses a common problem among students: *"I know the answer, but I struggle to explain it during an interview."*

By combining AI-driven interview simulations, technical communication practice, project-based questioning and performance analytics, InterviewIQ helps students build both technical confidence and professional communication skills.

---

## Key Features

### 1. AI Technical Interviewer
- Simulates technical interviews based on selected subjects.
- Supports Java, DSA, DBMS, Operating Systems, Computer Networks and other technical topics.
- Provides configurable difficulty levels and interview duration.
- Evaluates responses based on technical accuracy, completeness, reasoning and practical application.
- Generates performance feedback.

### 2. ExplainTech – Technical Communication Practice
- Helps students explain technical concepts in their own words.
- Uses AI-generated questions and follow-up questions.
- Evaluates clarity, fluency, logical structure and technical explanation.
- Identifies communication weaknesses.
- Encourages repeated practice and improvement rather than memorized answers.

### 3. Project Interview Coach
- Extracts project information from uploaded PDF resumes.
- Identifies project descriptions and technologies.
- Generates project-specific interview questions.
- Evaluates answers about architecture, implementation and technology decisions.
- Provides structured feedback on project understanding and problem-solving.

### 4. Interview Analytics & Progress Tracking
- Tracks interview performance and practice history.
- Provides score-based performance insights.
- Identifies strengths and areas requiring improvement.
- Helps students monitor their progress across practice sessions.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, Tailwind CSS |
| Backend | Java, Spring Boot |
| Database | PostgreSQL |
| Authentication | Spring Security, JWT, BCrypt |
| AI Integration | Google Gemini API |
| AI Evaluator | Node.js, TypeScript |
| Real-time Voice | LiveKit |
| PDF Processing | Apache PDFBox |
| API Communication | REST APIs |

---

## System Architecture

```text
                  STUDENT
                     |
                     v
             NEXT.JS FRONTEND
                     |
                     v
             SPRING BOOT BACKEND
                     |
          +----------+----------+
          |          |          |
          v          v          v
      SECURITY   POSTGRESQL   REST APIs
       JWT/JPA       DB           |
                                  v
                         AI EVALUATOR
                         Node.js + TS
                                  |
                                  v
                           GEMINI API
                                  |
                                  v
                      AI QUESTIONS & FEEDBACK

                  LIVEKIT
                     |
                     v
             REAL-TIME VOICE
             INTERVIEW SESSIONS
```

---

## Project Structure

```text
InterviewIQ/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       └── resources/
│   └── pom.xml
│
├── agent/
│   ├── evaluator.ts
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

Install the following before running the project:

- Node.js and npm/pnpm
- Java JDK
- Maven
- PostgreSQL
- Google Gemini API key
- LiveKit credentials for real-time voice features

### 1. Clone the Repository

```bash
git clone https://github.com/manjariii8/InterviewIQ.git
cd InterviewIQ
```

### 2. Configure the Database

Create a PostgreSQL database:

```sql
CREATE DATABASE interviewiq;
```

Configure your database connection in the backend's `application.properties`.

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/interviewiq
spring.datasource.username=YOUR_DB_USERNAME
spring.datasource.password=YOUR_DB_PASSWORD
```

Use your local credentials and existing JPA configuration.

### 3. Run the Backend

```bash
cd backend
mvn spring-boot:run
```

The Spring Boot backend runs on port `8080` by default.

### 4. Run the AI Evaluator

Open another terminal:

```bash
cd agent
pnpm install
```

Configure the required environment variables in your local `.env.local` file, including:

- Gemini API key
- Evaluator secret
- LiveKit credentials
- Evaluator port

Then start the evaluator using the command configured in `agent/package.json`.

### 5. Run the Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## Security

InterviewIQ incorporates:

- JWT-based authentication.
- Spring Security for endpoint protection.
- BCrypt password hashing.
- User-specific interview and project data.
- Environment variables for API keys and sensitive configuration.
- Evaluator-secret validation for backend-to-evaluator communication.

**Never commit API keys, database passwords, JWT secrets or `.env` files to GitHub.**

---

## What Makes InterviewIQ Different?

Traditional interview preparation platforms primarily focus on testing whether a student knows the correct answer.

InterviewIQ focuses on a broader challenge:

**Can the student understand a technical concept, explain it clearly, justify their decisions and communicate confidently under interview conditions?**

It combines technical evaluation with communication development and project-specific interview preparation in one platform.

---

## Future Enhancements

- Deeper real-time voice interaction across practice modules.
- More adaptive follow-up questioning.
- Personalized AI-generated improvement recommendations.
- Advanced communication progress analytics.
- Expanded project architecture and code-level questioning.

---

## Author

**Manjari Tripathi**

B.Tech – Computer Science and Engineering

GitHub: [@manjariii8](https://github.com/manjariii8)

---

*InterviewIQ – Turning technical knowledge into interview confidence.*
