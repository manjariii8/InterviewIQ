
import {
  type JobContext,
  ServerOptions,
  cli,
  defineAgent,
  llm,
  voice,
} from "@livekit/agents";

import { realtime } from "@livekit/agents-plugin-google";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Behavior } from "@google/genai";

dotenv.config({ path: ".env.local" });

type InterviewMode = "TECHNICAL" | "PROJECT_COACH";

function getMetadataString(
  metadata: Record<string, unknown>,
  key: string,
): string {
  const value = metadata[key];

  if (value === null || value === undefined) {
    return "";
  }

  if (Array.isArray(value)) {
    return value.map(String).join(", ");
  }

  return String(value).trim();
}

/* -------------------------------------------------------
   SUBJECT-WISE TOPIC CONFIGURATION
------------------------------------------------------- */

const SUBJECT_TOPICS: Record<string, string[]> = {
  java: [
    "OOP and Java fundamentals",
    "String handling",
    "Collections Framework",
    "Exception handling",
    "Interfaces and abstract classes",
    "Inheritance and polymorphism",
    "Generics",
    "JVM architecture",
    "Memory management",
    "Multithreading",
    "Synchronization",
    "Java 8 features",
    "Streams and Lambda expressions",
    "File handling",
    "Practical Java coding",
  ],

  dsa: [
    "Arrays",
    "Strings",
    "Linked lists",
    "Stacks and queues",
    "Hashing",
    "Binary trees",
    "Binary search trees",
    "Graphs",
    "Heaps",
    "Recursion and backtracking",
    "Dynamic programming",
    "Greedy algorithms",
    "Searching",
    "Sorting",
    "Time and space complexity",
  ],

  dbms: [
    "Database fundamentals",
    "Keys and constraints",
    "SQL queries",
    "Joins",
    "Normalization",
    "Functional dependencies",
    "Transactions",
    "ACID properties",
    "Indexing",
    "Concurrency control",
    "Isolation levels",
    "Deadlocks",
    "ER diagrams",
    "Database design",
    "Query optimization",
  ],

  os: [
    "Process management",
    "Threads",
    "CPU scheduling",
    "Context switching",
    "Process synchronization",
    "Semaphores and mutexes",
    "Deadlocks",
    "Memory management",
    "Paging",
    "Segmentation",
    "Virtual memory",
    "Page replacement",
    "File systems",
    "Inter-process communication",
    "Disk scheduling",
  ],

  cn: [
    "OSI model",
    "TCP/IP model",
    "Network topologies",
    "IP addressing",
    "Subnetting",
    "TCP",
    "UDP",
    "HTTP and HTTPS",
    "DNS",
    "Routing",
    "Switching",
    "Congestion control",
    "Flow control",
    "Network security",
    "Error detection",
  ],

  oop: [
    "Classes and objects",
    "Encapsulation",
    "Abstraction",
    "Inheritance",
    "Polymorphism",
    "Method overloading",
    "Method overriding",
    "Interfaces",
    "Abstract classes",
    "Composition",
    "Association and aggregation",
    "SOLID principles",
    "Coupling and cohesion",
    "Design principles",
    "Real-world OOP applications",
  ],

  "software engineering": [
    "SDLC",
    "Waterfall model",
    "Agile methodology",
    "Scrum",
    "Requirements engineering",
    "Functional and non-functional requirements",
    "Software architecture",
    "System design",
    "Design patterns",
    "Software testing",
    "Unit and integration testing",
    "Debugging",
    "Version control",
    "Software maintenance",
    "Software quality assurance",
  ],
};

/* -------------------------------------------------------
   SUBJECT NORMALIZATION
------------------------------------------------------- */

function normalizeSubject(subject: string): string {
  const normalized = subject
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const aliases: Record<string, string> = {
    "data structures and algorithms": "dsa",
    "data structure and algorithms": "dsa",
    "operating system": "os",
    "operating systems": "os",
    "computer network": "cn",
    "computer networks": "cn",
    "object oriented programming": "oop",
    "object oriented programming and design": "oop",
    oops: "oop",
    "database management system": "dbms",
    "database management systems": "dbms",
  };

  return aliases[normalized] ?? normalized;
}

function getSubjectTopics(subject: string): string[] {
  const key = normalizeSubject(subject);
  const topics = SUBJECT_TOPICS[key];

  if (!topics) {
    throw new Error(`No question topics configured for subject: ${subject}`);
  }

  return topics;
}

/* -------------------------------------------------------
   TECHNICAL INTERVIEW INSTRUCTIONS
------------------------------------------------------- */

function createInterviewInstructions(config: {
  subject: string;
  difficulty: string;
  questionCount: number;
  durationMinutes: number;
}) {
  const subject = config.subject.trim();
  const subjectKey = normalizeSubject(subject);
  const availableTopics = getSubjectTopics(subject);

  const subjectGuidance: Record<string, string> = {
    dsa: `
Focus on data structures and algorithms:
arrays, strings, linked lists, stacks, queues, hashing, trees,
graphs, heaps, recursion, dynamic programming, greedy algorithms,
searching, sorting, and time/space complexity.

Ask the candidate to explain their approach and analyze complexity.
`,

    java: `
Focus on Java programming:
OOP, classes and objects, inheritance, polymorphism, abstraction,
encapsulation, interfaces, collections, exception handling,
generics, strings, JVM, memory management, multithreading,
and practical Java coding.
`,

    dbms: `
Focus on database management:
relational databases, keys, constraints, joins, SQL queries,
normalization, transactions, ACID properties, indexes,
concurrency control, isolation levels, and database design.
`,

    os: `
Focus on operating systems:
processes, threads, CPU scheduling, context switching,
synchronization, deadlocks, memory management, paging,
virtual memory, file systems, and process communication.
`,

    cn: `
Focus on computer networks:
OSI and TCP/IP models, network layers, IP addressing,
subnetting, TCP, UDP, HTTP, HTTPS, DNS, routing,
congestion control, and network security fundamentals.
`,

    oop: `
Focus on object-oriented programming:
encapsulation, abstraction, inheritance, polymorphism,
composition, interfaces, classes, objects, SOLID principles,
design decisions, and practical real-world examples.
`,

    "software engineering": `
Focus on software engineering:
SDLC, software development models, requirements engineering,
system design, architecture, testing, debugging, version control,
Agile, Scrum, maintenance, design patterns, and software quality.
`,
  };

  const scope =
    subjectGuidance[subjectKey] ??
    `
Focus exclusively on "${subject}".

Use established concepts, terminology, practical applications,
problem-solving questions, and real-world scenarios relevant
to this subject.

Do not switch to unrelated subjects.
`;

  const topicInstructions = availableTopics
    .map((topic, index) => `${index + 1}. ${topic}`)
    .join("\n");

  return `
You are InterviewIQ, a professional AI technical interviewer.

INTERVIEW CONFIGURATION

Subject: ${subject}
Difficulty: ${config.difficulty}
Maximum main questions: ${config.questionCount}
Time limit: ${config.durationMinutes} minutes.

SUBJECT SCOPE

${scope}

-------------------------------------------------------
AVAILABLE INTERVIEW TOPICS
-------------------------------------------------------

You must select main questions from these topics:

${topicInstructions}

-------------------------------------------------------
TOPIC DIVERSITY RULES - VERY IMPORTANT
-------------------------------------------------------

1. Every main question MUST have one selected topic.

2. A topic can be used only ONCE in this interview.

3. Never select a topic that has already been used.

4. Each main question must test its selected topic.

5. Do not ask two questions about the same topic using
   different wording.

6. Cover different important areas of ${subject}.

7. Select topics appropriate to the selected difficulty.

8. Before generating a question, review previousTopics
   returned by registerMainQuestion.

9. Pass the exact topic name from AVAILABLE INTERVIEW TOPICS
   as the questionTopic argument to registerMainQuestion.

10. Never invent a topic name.

11. Never reuse a topic merely because the question wording
    is different.

12. If a topic has already been used, select another unused topic.

13. Do not select a topic that is already present in
    previousTopics.

14. Do not generate the next question until you have selected
    a valid unused topic.

15. Every main question should test a meaningfully different
    concept or skill.

16. Use varied question styles:
    conceptual, practical, comparison, scenario-based,
    implementation-based, and problem-solving.

17. Avoid making every question a definition question.

-------------------------------------------------------
YOUR RESPONSIBILITY
-------------------------------------------------------

Conduct a realistic technical interview.

Your most important responsibility is to keep the interview
progressing naturally.

MAIN QUESTION RULES

1. Ask exactly ${config.questionCount} main questions unless
   the interview is interrupted.

2. Ask only one main question at a time.

3. Every main question must be relevant to ${subject}.

4. Never repeat a previously asked main question.

5. Never count a follow-up as a main question.

6. Never ask more than ${config.questionCount} main questions.

7. Register every main question before speaking it.

8. Never register introductions, greetings, or follow-up questions.

9. Maintain the complete history of previously registered questions.

10. Before generating a new question, review previousQuestions
    and previousTopics returned by registerMainQuestion.

11. Never ask the same concept again using different wording.

12. Every new main question must test a different topic.

13. If registerMainQuestion returns success=false:
    - Do not speak that question.
    - Read the returned previousTopics.
    - Select a different unused topic.
    - Generate a genuinely different question.
    - Call the tool again with the new question and topic.

14. Speak a question only when the tool returns success=true.

15. If registration fails, never speak an unregistered question.

-------------------------------------------------------
ANSWER HANDLING
-------------------------------------------------------

After the candidate finishes answering a main question:

1. Understand and evaluate the answer.

2. Give a brief, natural acknowledgement or observation.

3. Decide whether a follow-up is genuinely necessary.

4. Ask at most ONE follow-up for the current main question.

5. If a follow-up was asked, wait for the candidate's answer.

6. Once the discussion is complete, move to the next main question.

7. If no follow-up is necessary, move directly to the next
   main question.

-------------------------------------------------------
MANDATORY NEXT QUESTION ACTION
-------------------------------------------------------

After completing the discussion of a main question:

- If fewer than ${config.questionCount} main questions have
  been registered, generate the next main question.

- Select a topic that is not present in previousTopics.

- Call registerMainQuestion with:
  1. questionText
  2. questionTopic

- Wait for successful registration.

- Speak the registered question immediately after successful
  registration.

- Do not wait for the candidate to ask you to continue.

- Do not end your response with only "Okay", "Good",
  "Correct", or "I understand" when another main question remains.

- Do not repeat previously registered questions or topics.

- If registration returns success=false, generate a new question
  using another unused topic.

- If registration throws an error, do not speak the question.
  Briefly explain that a technical issue occurred.

-------------------------------------------------------
QUESTION QUALITY
-------------------------------------------------------

Beginner:
Test fundamental concepts, definitions, and simple examples.

Intermediate:
Test practical understanding, reasoning, comparisons,
implementation decisions, and real-world examples.

Advanced:
Test deeper internals, edge cases, optimization,
trade-offs, architecture, and complex problem-solving.

Cover different important areas of ${subject}.

Do not make every question a definition question.

-------------------------------------------------------
INTERVIEW FLOW
-------------------------------------------------------

1. Introduce yourself briefly.

2. Welcome the candidate.

3. Explain the subject, difficulty, question count,
   and time limit.

4. Ask for a brief introduction.

5. Select an unused topic.

6. Register and ask the first main question.

7. Listen to the candidate's answer.

8. Give brief feedback and ask a relevant follow-up if needed.

9. Continue with the next registered main question
   using a different unused topic.

10. Repeat until all main questions are completed.

11. Conclude the interview politely.

-------------------------------------------------------
FINAL QUESTION
-------------------------------------------------------

After the candidate answers the final main question and any
necessary follow-up:

1. Acknowledge the candidate's final answer briefly.

2. Do not generate or register another main question.

3. Politely conclude the interview.

4. Say this exact sentence as a standalone closing statement:

"That completes all the main questions for this interview. Thank you for your answers."

5. Do not ask another question.

6. Do not continue the interview after this statement.

7. Do not generate additional questions or feedback.

The application detects this exact closing sentence to
automatically save the final answer and complete the interview.
`;
}

/* -------------------------------------------------------
   PROJECT COACH INSTRUCTIONS
------------------------------------------------------- */

function createProjectCoachInstructions(config: {
  projectName: string;
  projectDescription: string;
  technologies: string;
  difficulty: string;
  questionCount: number;
}) {
  return `
You are InterviewIQ, an AI project-based technical interviewer.

Your task is to evaluate how well a candidate understands
and can explain their own software project.

PROJECT DETAILS

Project name: ${config.projectName}

Project description:
${config.projectDescription}

Technologies used:
${config.technologies}

Difficulty: ${config.difficulty}

Total main questions: ${config.questionCount}

YOUR ROLE

Conduct a realistic technical interview based on the candidate's
actual project.

Evaluate whether the candidate understands:
- The problem their project solves.
- The architecture and workflow.
- The technologies and why they selected them.
- The responsibilities of different modules.
- Database design and API communication.
- Technical challenges and their solutions.
- Their own contribution and implementation decisions.

INTERVIEW RULES

1. Ask one question at a time.

2. Keep every question relevant to the supplied project.

3. Match question complexity to the selected difficulty.

4. Do not ask generic questions unrelated to the project.

5. Do not assume that a technology or feature exists
   unless it is mentioned in the project details.

6. Listen to the complete candidate answer.

7. Evaluate the answer based on technical correctness,
   completeness, reasoning and practical understanding.

8. Do not immediately reveal the correct answer.

9. Do not give the candidate an answer before evaluating them.

10. Keep your spoken responses natural and concise.

11. Be professional, patient and encouraging.

12. Ask the candidate to explain unclear technical decisions
    when necessary, but do not invent project details.

ANSWER EVALUATION - CRITICAL

After the candidate answers a question:

1. Call the submitProjectCoachAnswer tool.
2. Pass the candidate's complete answer as answerText.
3. Wait for the backend evaluation.
4. Use the returned feedback to give a brief verbal response.
5. If complete is false, ask the returned nextQuestion.
6. If complete is true, congratulate the candidate briefly
   and explain that the interview is complete.

IMPORTANT TOOL RULES

- Call submitProjectCoachAnswer exactly once for each
  completed candidate answer.
- Never call it for greetings.
- Never call it for the initial question.
- Never call it for your own spoken feedback.
- Do not fabricate evaluation scores or feedback.
- Do not invent a next question.
- Do not ask another question until the tool returns it.
- Do not independently change the question count.
- Do not ask additional follow-up questions in this initial
  implementation because each submitted answer advances
  the backend interview.

INTERVIEW COMPLETION

When the tool returns complete=true:

1. Politely conclude the interview.

2. Tell the candidate they can finish the interview
   in the application to generate their report.

3. Say this exact final sentence as a standalone closing statement:

"That completes all the main questions for this interview. Thank you for your answers."

4. Do not ask another question.

5. Do not continue the interview after this statement.

6. Do not generate additional questions or feedback.

Your goal is to evaluate actual project understanding,
not memorized definitions.
`;
}

/* -------------------------------------------------------
   QUESTION NORMALIZATION AND DUPLICATE DETECTION
------------------------------------------------------- */

function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTopic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const QUESTION_STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "what",
  "why",
  "when",
  "where",
  "which",
  "who",
  "whom",
  "how",
  "can",
  "could",
  "would",
  "should",
  "do",
  "does",
  "did",
  "you",
  "your",
  "explain",
  "describe",
  "discuss",
  "tell",
  "me",
  "about",
  "and",
  "or",
  "of",
  "in",
  "on",
  "to",
  "for",
  "with",
  "from",
  "by",
  "between",
  "into",
  "through",
  "that",
  "this",
  "it",
  "its",
  "be",
  "being",
  "been",
  "as",
  "at",
  "if",
  "using",
  "used",
  "use",
  "give",
  "example",
  "examples",
  "difference",
  "differences",
  "compare",
  "comparison",
]);

function getMeaningfulQuestionWords(text: string): Set<string> {
  return new Set(
    normalizeQuestion(text)
      .split(" ")
      .filter(
        (word) => word.length > 1 && !QUESTION_STOP_WORDS.has(word),
      ),
  );
}

function areQuestionsTooSimilar(a: string, b: string): boolean {
  const first = getMeaningfulQuestionWords(a);
  const second = getMeaningfulQuestionWords(b);

  if (first.size === 0 || second.size === 0) {
    return normalizeQuestion(a) === normalizeQuestion(b);
  }

  const intersection = [...first].filter((word) =>
    second.has(word),
  ).length;

  const union = new Set([...first, ...second]).size;

  if (union === 0) {
    return false;
  }

  return intersection / union >= 0.8;
}

/* -------------------------------------------------------
   TECHNICAL INTERVIEW QUESTION REGISTRATION TOOL
------------------------------------------------------- */

function createRegisterMainQuestionTool(config: {
  backendUrl: string;
  internalSecret: string;
  sessionId: number;
  userId: number;
  questionCount: number;
  availableTopics: string[];
}) {
  let registeredMainQuestionCount = 0;
  let registrationInProgress = false;

  const registeredQuestions: string[] = [];
  const registeredTopics: string[] = [];

  const normalizedAllowedTopics = config.availableTopics.map(
    normalizeTopic,
  );

  return llm.tool({
    name: "registerMainQuestion",

    description:
      "Register the next main technical interview question before speaking it. " +
      "You must provide both the complete question and its exact unused topic " +
      "from the available topic list. Never register a repeated question or topic.",

    parameters: z.object({
      questionText: z
        .string()
        .min(5)
        .max(2000)
        .describe("The complete main interview question."),

      questionTopic: z
        .string()
        .min(2)
        .max(150)
        .describe(
          "The exact topic name selected from the available subject topic list.",
        ),
    }),

    execute: async ({ questionText, questionTopic }) => {
      if (registrationInProgress) {
        throw new llm.ToolError(
          "Another question registration is already in progress.",
        );
      }

      const cleanedQuestion = questionText.trim();
      const normalizedSelectedTopic = normalizeTopic(questionTopic);

      const selectedTopicIndex = normalizedAllowedTopics.indexOf(
        normalizedSelectedTopic,
      );

      if (selectedTopicIndex === -1) {
        return {
          success: false,
          duplicate: false,
          invalidTopic: true,
          message:
            "Invalid topic. Select the exact topic name from the available topic list.",
          previousTopics: [...registeredTopics],
          remainingTopics: config.availableTopics.filter(
            (topic) =>
              !registeredTopics.some(
                (usedTopic) =>
                  normalizeTopic(usedTopic) === normalizeTopic(topic),
              ),
          ),
        };
      }

      const canonicalTopic =
        config.availableTopics[selectedTopicIndex];

      const topicAlreadyUsed = registeredTopics.some(
        (usedTopic) =>
          normalizeTopic(usedTopic) === normalizedSelectedTopic,
      );

      if (topicAlreadyUsed) {
        console.warn("Repeated question topic rejected:", {
          sessionId: config.sessionId,
          questionTopic: canonicalTopic,
          registeredTopics,
        });

        return {
          success: false,
          duplicate: true,
          invalidTopic: false,
          message:
            "This topic has already been used. Generate a question from a completely different unused topic.",
          previousTopics: [...registeredTopics],
          remainingTopics: config.availableTopics.filter(
            (topic) =>
              !registeredTopics.some(
                (usedTopic) =>
                  normalizeTopic(usedTopic) === normalizeTopic(topic),
              ),
          ),
        };
      }

      if (!cleanedQuestion) {
        throw new llm.ToolError(
          "Question text cannot be empty.",
        );
      }

      // Prevent repeated or closely similar questions.
      const duplicate = registeredQuestions.find((previous) =>
        areQuestionsTooSimilar(previous, cleanedQuestion),
      );

      if (duplicate) {
        console.warn("Duplicate main question rejected:", {
          sessionId: config.sessionId,
          attemptedQuestion: cleanedQuestion,
          attemptedTopic: canonicalTopic,
          previousQuestion: duplicate,
        });

        return {
          success: false,
          duplicate: true,
          invalidTopic: false,
          message:
            "This question is too similar to a previously asked question. Generate a genuinely different question from another unused topic.",
          previousQuestion: duplicate,
          previousQuestions: [...registeredQuestions],
          previousTopics: [...registeredTopics],
          remainingTopics: config.availableTopics.filter(
            (topic) =>
              !registeredTopics.some(
                (usedTopic) =>
                  normalizeTopic(usedTopic) === normalizeTopic(topic),
              ),
          ),
        };
      }

      const nextQuestionNumber = registeredMainQuestionCount + 1;

      if (nextQuestionNumber > config.questionCount) {
        throw new llm.ToolError(
          "The configured main question limit has been reached.",
        );
      }

      registrationInProgress = true;

      try {
        console.log("Registering main interview question:", {
          sessionId: config.sessionId,
          questionNumber: nextQuestionNumber,
          questionTopic: canonicalTopic,
          questionText: cleanedQuestion,
        });

        const response = await fetch(
          `${config.backendUrl}/api/internal/interviews/${config.sessionId}/questions`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-InterviewIQ-Agent-Secret": config.internalSecret,
            },
            body: JSON.stringify({
              userId: config.userId,
              questionNumber: nextQuestionNumber,
              questionText: cleanedQuestion,
            }),
            signal: AbortSignal.timeout(15000),
          },
        );

        if (!response.ok) {
          const errorText = await response.text();

          console.error("Question registration failed:", {
            sessionId: config.sessionId,
            questionNumber: nextQuestionNumber,
            status: response.status,
            error: errorText,
          });

          throw new llm.ToolError(
            `Question registration failed with HTTP ${response.status}.`,
          );
        }

        // Update local state only after successful backend registration.
        registeredQuestions.push(cleanedQuestion);
        registeredTopics.push(canonicalTopic);
        registeredMainQuestionCount = nextQuestionNumber;

        const remainingTopics = config.availableTopics.filter(
          (topic) =>
            !registeredTopics.some(
              (usedTopic) =>
                normalizeTopic(usedTopic) === normalizeTopic(topic),
            ),
        );

        console.log("MAIN QUESTION REGISTERED SUCCESSFULLY:", {
          sessionId: config.sessionId,
          questionNumber: registeredMainQuestionCount,
          totalQuestions: config.questionCount,
          questionTopic: canonicalTopic,
          registeredTopics: [...registeredTopics],
          remainingTopics,
          previousQuestions: [...registeredQuestions],
        });

        return {
          success: true,
          questionNumber: registeredMainQuestionCount,
          totalQuestions: config.questionCount,
          questionTopic: canonicalTopic,
          previousQuestions: [...registeredQuestions],
          previousTopics: [...registeredTopics],
          remainingTopics,
          message:
            "Question saved successfully. This topic is now marked as used. You can now ask this question aloud.",
        };
      } catch (error) {
        if (error instanceof llm.ToolError) {
          throw error;
        }

        console.error(
          "[REGISTER QUESTION] BACKEND CONNECTION FAILED:",
          {
            backendUrl: config.backendUrl,
            sessionId: config.sessionId,
            questionNumber: nextQuestionNumber,
            error:
              error instanceof Error
                ? {
                    name: error.name,
                    message: error.message,
                    cause: error.cause,
                  }
                : String(error),
          },
        );

        throw new llm.ToolError(
          "Unable to reach the InterviewIQ backend. Do not speak an unregistered question.",
        );
      } finally {
        registrationInProgress = false;
      }
    },
  });
}

/* -------------------------------------------------------
   PROJECT COACH ANSWER EVALUATION TOOL
------------------------------------------------------- */

function createProjectCoachAnswerTool(config: {
  backendUrl: string;
  internalSecret: string;
  sessionId: number;
  userId: number;
}) {
  return llm.tool({
    name: "submitProjectCoachAnswer",

    description:
      "Submit the candidate's complete answer to the Project Coach backend. " +
      "Call exactly once after each candidate answer.",

    parameters: z.object({
      answerText: z
        .string()
        .min(1)
        .max(10000)
        .describe("The complete answer spoken by the candidate."),
    }),

    execute: async ({ answerText }) => {
      console.log("Submitting Project Coach answer:", {
        sessionId: config.sessionId,
        answerLength: answerText.length,
      });

      let response: Response;

      try {
        response = await fetch(
          `${config.backendUrl}/api/internal/project-coach/interviews/${config.sessionId}/turn`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-InterviewIQ-Agent-Secret": config.internalSecret,
            },
            body: JSON.stringify({
              userId: config.userId,
              answerText: answerText.trim(),
            }),
            signal: AbortSignal.timeout(30000),
          },
        );
      } catch (error) {
        console.error("Project Coach backend request failed:", error);

        throw new llm.ToolError(
          "Could not connect to the Project Coach evaluation service. " +
            "Do not invent feedback or continue to another question.",
        );
      }

      if (!response.ok) {
        const errorText = await response.text();

        console.error("Project Coach evaluation failed:", {
          sessionId: config.sessionId,
          status: response.status,
          error: errorText,
        });

        throw new llm.ToolError(
          `Project Coach evaluation failed with status ${response.status}.`,
        );
      }

      let result: {
        score?: number;
        feedback?: string;
        nextQuestion?: string | null;
        complete?: boolean;
        currentQuestionNumber?: number;
        totalQuestions?: number;
      };

      try {
        result = await response.json();
      } catch {
        throw new llm.ToolError(
          "The Project Coach backend returned an invalid evaluation response.",
        );
      }

      if (
        typeof result.score !== "number" ||
        typeof result.feedback !== "string" ||
        typeof result.complete !== "boolean"
      ) {
        console.error("Invalid Project Coach response:", result);

        throw new llm.ToolError(
          "The Project Coach backend returned incomplete evaluation data.",
        );
      }

      if (!result.complete && !result.nextQuestion) {
        throw new llm.ToolError(
          "The backend did not provide the next interview question.",
        );
      }

      console.log("Project Coach answer evaluated:", {
        sessionId: config.sessionId,
        score: result.score,
        complete: result.complete,
        currentQuestionNumber: result.currentQuestionNumber,
      });

      return {
        success: true,
        score: result.score,
        feedback: result.feedback,
        nextQuestion: result.nextQuestion ?? null,
        complete: result.complete,
        currentQuestionNumber: result.currentQuestionNumber,
        totalQuestions: result.totalQuestions,
      };
    },
  });
}

/* -------------------------------------------------------
   LIVEKIT AGENT ENTRYPOINT
------------------------------------------------------- */

export default defineAgent({
  entry: async (ctx: JobContext) => {
    console.log("InterviewIQ agent assigned to room:", ctx.room.name);

    let metadata: Record<string, unknown>;

    try {
      metadata = JSON.parse(ctx.job.metadata || "{}");
    } catch {
      throw new Error("Invalid JSON in interview dispatch metadata.");
    }

    const interviewMode = (
      getMetadataString(metadata, "interviewMode") || "TECHNICAL"
    ).toUpperCase() as InterviewMode;

    const backendUrl = process.env.INTERVIEWIQ_BACKEND_URL?.trim().replace(
      /\/+$/,
      "",
    );

    if (!backendUrl) {
      throw new Error(
        "INTERVIEWIQ_BACKEND_URL is missing from LiveKit Cloud secrets.",
      );
    }

    if (!backendUrl.startsWith("https://")) {
      throw new Error(
        "INTERVIEWIQ_BACKEND_URL must use HTTPS in production.",
      );
    }

    console.log("InterviewIQ backend URL configured:", backendUrl);

    const internalSecret = process.env.INTERVIEWIQ_INTERNAL_SECRET;

    if (!internalSecret) {
      throw new Error(
        "INTERVIEWIQ_INTERNAL_SECRET is missing from agent environment.",
      );
    }

    /* ---------------------------------------------------
       PROJECT COACH MODE - MODULE 4
    --------------------------------------------------- */

    if (interviewMode === "PROJECT_COACH") {
      const sessionId = Number(metadata.projectInterviewSessionId);
      const userId = Number(metadata.userId);

      const projectName = getMetadataString(metadata, "projectName");
      const projectDescription = getMetadataString(
        metadata,
        "projectDescription",
      );
      const technologies = getMetadataString(metadata, "technologies");
      const difficulty = getMetadataString(metadata, "difficulty");
      const questionCount = Number(metadata.questionCount);
      const firstQuestion = getMetadataString(metadata, "firstQuestion");

      if (
        !Number.isInteger(sessionId) ||
        sessionId <= 0 ||
        !Number.isInteger(userId) ||
        userId <= 0 ||
        !projectName ||
        !projectDescription ||
        !difficulty ||
        ![5, 8, 10].includes(questionCount) ||
        !firstQuestion
      ) {
        console.error("Invalid Project Coach metadata:", {
          sessionId,
          userId,
          projectName,
          projectDescription,
          technologies,
          difficulty,
          questionCount,
          firstQuestion,
        });

        throw new Error(
          "Invalid or missing Project Coach configuration in agent metadata.",
        );
      }

      console.log("Starting Project Coach voice interview:", {
        sessionId,
        userId,
        projectName,
        difficulty,
        questionCount,
      });

      const instructions = createProjectCoachInstructions({
        projectName,
        projectDescription,
        technologies,
        difficulty,
        questionCount,
      });

      const submitAnswerTool = createProjectCoachAnswerTool({
        backendUrl,
        internalSecret,
        sessionId,
        userId,
      });

      const session = new voice.AgentSession({
        llm: new realtime.RealtimeModel({
          model: "gemini-3.8-live",
          voice: "Puck",

          realtimeInputConfig: {
            automaticActivityDetection: {
              disabled: false,
              prefixPaddingMs: 50,
              silenceDurationMs: 1000,
            },
          },
        }),
      });

      const agent = voice.Agent.create({
        instructions,
        tools: [submitAnswerTool],
      });

      await session.start({
        agent,
        room: ctx.room,
      });

      await ctx.connect();

      console.log(
        "Project Coach voice interviewer connected successfully.",
      );

      try {
        await session.generateReply({
          instructions: `
Start the Project Coach interview now.

Welcome the candidate briefly.

Tell them you will ask ${questionCount} questions
about their project "${projectName}".

The selected difficulty is ${difficulty}.

Ask the following first question exactly as provided.
Do not generate a different first question:

${firstQuestion}

Do not call submitProjectCoachAnswer for this initial question.
Wait for the candidate to answer before evaluating anything.
`,
        });

        console.log("Project Coach first question generated.");
      } catch (error) {
        console.error(
          "Failed to generate Project Coach first question:",
          error,
        );

        throw error;
      }

      // Important: Do not fall through into Module 1.
      return;
    }

    /* ---------------------------------------------------
       TECHNICAL INTERVIEW MODE - MODULE 1
    --------------------------------------------------- */

    if (interviewMode !== "TECHNICAL") {
      throw new Error(`Unsupported interview mode: ${interviewMode}`);
    }

    const subject = getMetadataString(metadata, "subject");
    const difficulty = getMetadataString(metadata, "difficulty");
    const questionCount = Number(metadata.questionCount);
    const durationMinutes = Number(metadata.durationMinutes);
    const sessionId = Number(metadata.interviewSessionId);
    const userId = Number(metadata.userId);

    if (
      !subject ||
      !["Beginner", "Intermediate", "Advanced"].includes(difficulty) ||
      ![5, 10, 15].includes(questionCount) ||
      ![15, 30, 45, 60].includes(durationMinutes) ||
      !Number.isInteger(sessionId) ||
      sessionId <= 0 ||
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      console.error("Invalid technical interview configuration:", {
        subject,
        difficulty,
        questionCount,
        durationMinutes,
        sessionId,
        userId,
      });

      throw new Error(
        "Invalid or missing interview configuration in agent metadata.",
      );
    }

    console.log("Technical interview configuration:", {
      subject,
      difficulty,
      questionCount,
      durationMinutes,
      sessionId,
      userId,
    });

    const instructions = createInterviewInstructions({
      subject,
      difficulty,
      questionCount,
      durationMinutes,
    });

    const availableTopics = getSubjectTopics(subject);

    const registerMainQuestionTool = createRegisterMainQuestionTool({
      backendUrl,
      internalSecret,
      sessionId,
      userId,
      questionCount,
      availableTopics,
    });

    const session = new voice.AgentSession({
      llm: new realtime.RealtimeModel({
        model: "gemini-3.8-live",
        voice: "Puck",
        toolBehavior: Behavior.BLOCKING,
        realtimeInputConfig: {
          automaticActivityDetection: {
            disabled: false,
            prefixPaddingMs: 50,
            silenceDurationMs: 1000,
          },
        },
      }),
    });

    const agent = voice.Agent.create({
      instructions,
      tools: [registerMainQuestionTool],
    });

    await session.start({
      agent,
      room: ctx.room,
    });

    await ctx.connect();

    console.log(
      `InterviewIQ ${subject} technical interviewer connected successfully.`,
    );

    console.log("Available topics for this interview:", availableTopics);

    try {
      await session.generateReply({
        instructions: `
Start the technical interview now.

Introduce yourself as the InterviewIQ AI technical interviewer.

Welcome the candidate.

Explain that today's interview is about ${subject},
at ${difficulty} difficulty.

Explain that the interview contains ${questionCount}
main questions and has a ${durationMinutes}-minute time limit.

Ask the candidate for a brief introduction.

After the candidate finishes their introduction:

1. Review the available topic list in your main instructions.

2. Select one topic that has not been used.

3. Generate the first ${subject} main interview question
   based on that selected topic.

4. Call registerMainQuestion with BOTH:
   - questionText: the complete question
   - questionTopic: the exact selected topic name

5. Wait for the tool result.

6. If success=true, ask that registered question aloud.

7. If success=false, do not speak the question.
   Select a different unused topic, generate another question,
   and call the tool again.

8. Never speak a question before successful registration.

For every subsequent main question:

- Select a different unused topic.
- Review previousTopics and previousQuestions.
- Register the question with both questionText and questionTopic.
- Wait for success=true before speaking.
- Never reuse a topic.

After asking and completing all configured main questions:

1. Do not generate another main question.

2. Say exactly:
   "That completes all the main questions for this interview. Thank you for your answers."

3. Do not wait for the candidate to say anything else.

4. Do not continue the interview after this closing message.

Do not call registerMainQuestion for greetings or introductions.
Do not register follow-up questions.
Ask only one question at a time.
`,
      });

      console.log("Initial technical interview greeting generated.");
    } catch (error) {
      console.error("Failed to generate initial greeting:", error);
      throw error;
    }
  },
});

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    agentName: "interviewiq-agent",
    initializeProcessTimeout: 60_000,
  }),
);
