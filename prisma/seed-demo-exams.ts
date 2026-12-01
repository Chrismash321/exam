import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function mcq(
  order: number,
  points: number,
  prompt: string,
  options: string[],
  correctOptionId: string
) {
  return {
    type: "MCQ",
    order,
    points,
    prompt,
    optionsJson: JSON.stringify(
      options.map((text, i) => ({
        id: String.fromCharCode(65 + i),
        text,
      }))
    ),
    correctOptionId,
  };
}

function text(order: number, points: number, prompt: string, rubric?: string) {
  return {
    type: "TEXT",
    order,
    points,
    prompt,
    textRubric: rubric || "",
  };
}

function code(
  order: number,
  points: number,
  prompt: string,
  codeLanguage: string,
  starterCode: string,
  sampleTests: Array<{ name: string; stdin: string; expectedStdout: string }>,
  hiddenTests: Array<{ name: string; stdin: string; expectedStdout: string }>
) {
  return {
    type: "CODE",
    order,
    points,
    prompt,
    codeLanguage,
    starterCode,
    sampleTestsJson: JSON.stringify(sampleTests),
    hiddenTestsJson: JSON.stringify(hiddenTests),
  };
}

async function main() {
  const lecturer = await prisma.user.findUnique({
    where: { email: "lecturer@examforge.app" },
  });
  if (!lecturer) {
    throw new Error(
      "Lecturer not found. Run `npm run db:reset` first, then `npm run db:seed-demo`."
    );
  }

  const demoExams = [
    {
      title: "Intro Programming Checkpoint",
      description: "Mixed MCQ, text, and runnable code.",
      moduleCode: "COS101",
      joinCode: "COS101-DEMO",
      durationMinutes: 45,
      published: true,
      releaseResults: true,
      questions: [
        mcq(
          1,
          2,
          "Which keyword declares a constant in JavaScript?",
          ["var", "let", "const", "static"],
          "C"
        ),
        text(
          2,
          5,
          "In 4–6 sentences, explain the difference between a compiler and an interpreter.",
          "Mentions translation timing, examples, tradeoffs."
        ),
        code(
          3,
          8,
          "Write a Python program that reads two integers from stdin and prints their product.",
          "python",
          "a, b = map(int, input().split())\n# print the product\n",
          [{ name: "sample-1", stdin: "3 4\n", expectedStdout: "12\n" }],
          [
            { name: "hidden-1", stdin: "5 6\n", expectedStdout: "30\n" },
            { name: "hidden-2", stdin: "0 9\n", expectedStdout: "0\n" },
          ]
        ),
        code(
          4,
          5,
          "JavaScript: read nothing; print hello (exactly) to stdout.",
          "javascript",
          "console.log('hello');\n",
          [{ name: "hello", stdin: "", expectedStdout: "hello\n" }],
          [{ name: "hello-hidden", stdin: "", expectedStdout: "hello\n" }]
        ),
      ],
    },
    {
      title: "Data Structures Sprint",
      description:
        "Arrays, stacks, queues, linked lists. Quick 20-minute theory + code check.",
      moduleCode: "COS201",
      joinCode: "COS201-SPRINT",
      durationMinutes: 20,
      published: true,
      releaseResults: true,
      questions: [
        mcq(
          1,
          2,
          "Which data structure follows LIFO (last-in, first-out)?",
          ["Queue", "Stack", "Array", "Hash set"],
          "B"
        ),
        mcq(
          2,
          2,
          "What is the time complexity of accessing an element by index in an array?",
          ["O(1)", "O(n)", "O(log n)", "O(n²)"],
          "A"
        ),
        text(
          3,
          5,
          "Explain when you would use a queue instead of a stack. Give one real-world example.",
          "FIFO use-case vs LIFO, e.g. printer queue, BFS."
        ),
        code(
          4,
          8,
          "Python: read one line with space-separated integers and print them in reverse order.",
          "python",
          "data = list(map(int, input().split()))\n# print reversed\n",
          [{ name: "sample-1", stdin: "1 2 3\n", expectedStdout: "3 2 1\n" }],
          [
            { name: "hidden-1", stdin: "7 8\n", expectedStdout: "8 7\n" },
            { name: "hidden-2", stdin: "5\n", expectedStdout: "5\n" },
          ]
        ),
      ],
    },
    {
      title: "Databases & SQL Basics",
      description:
        "SQL, keys, normalization, and one short design question.",
      moduleCode: "COS301",
      joinCode: "COS301-SQL",
      durationMinutes: 30,
      published: true,
      releaseResults: false,
      questions: [
        mcq(
          1,
          2,
          "Which SQL statement retrieves data from a table?",
          ["INSERT", "SELECT", "CREATE", "DROP"],
          "B"
        ),
        mcq(
          2,
          2,
          "A primary key must be…",
          [
            "Nullable",
            "Unique and not null",
            "Duplicated across rows",
            "A foreign key",
          ],
          "B"
        ),
        text(
          3,
          6,
          "In 4–6 sentences, explain the difference between a primary key and a foreign key. Use a course/enrolment example.",
          "Uniqueness vs cross-table reference."
        ),
        mcq(
          4,
          3,
          "Which clause filters rows after grouping?",
          ["WHERE", "HAVING", "LIMIT", "JOIN"],
          "B"
        ),
      ],
    },
    {
      title: "Web Dev: HTML, CSS & JS",
      description:
        "DOM, forms, and a small JavaScript string challenge.",
      moduleCode: "WEB101",
      joinCode: "WEB101-FRONT",
      durationMinutes: 25,
      published: true,
      releaseResults: true,
      questions: [
        mcq(
          1,
          2,
          "Which tag creates a hyperlink in HTML?",
          ["<link>", "<a>", "<href>", "<url>"],
          "B"
        ),
        mcq(
          2,
          2,
          "Which method selects an element by id in the DOM?",
          [
            "querySelector",
            "getElementById",
            "getElementsByTag",
            "findId",
          ],
          "B"
        ),
        code(
          3,
          8,
          "JavaScript: read a line from stdin, reverse the string, and print it.",
          "javascript",
          "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trimEnd();\n// print reversed string\n",
          [{ name: "sample-1", stdin: "hello\n", expectedStdout: "olleh\n" }],
          [
            { name: "hidden-1", stdin: "abc\n", expectedStdout: "cba\n" },
            { name: "hidden-2", stdin: "a\n", expectedStdout: "a\n" },
          ]
        ),
        text(
          4,
          4,
          "Briefly explain the difference between `let` and `const`. When would you prefer `const`?",
          "Block scope, reassignment, immutability intent."
        ),
      ],
    },
    {
      title: "Java & Python Coding Challenge",
      description:
        "New demo exam: same tasks in Java and Python (read stdin, print stdout).",
      moduleCode: "JAVA101",
      joinCode: "JAVA-PYTHON",
      durationMinutes: 30,
      published: true,
      releaseResults: true,
      questions: [
        code(
          1,
          8,
          "Java: read two integers from stdin and print their sum.",
          "java",
          "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int a = sc.nextInt();\n        int b = sc.nextInt();\n        // print the sum\n    }\n}\n",
          [{ name: "sample-1", stdin: "2 3\n", expectedStdout: "5\n" }],
          [
            { name: "hidden-1", stdin: "10 20\n", expectedStdout: "30\n" },
            { name: "hidden-2", stdin: "-5 5\n", expectedStdout: "0\n" },
          ]
        ),
        code(
          2,
          8,
          "Python: read a line from stdin and print it in UPPERCASE.",
          "python",
          "s = input()\n# print uppercase\n",
          [{ name: "sample-1", stdin: "hello\n", expectedStdout: "HELLO\n" }],
          [
            { name: "hidden-1", stdin: "examforge\n", expectedStdout: "EXAMFORGE\n" },
            { name: "hidden-2", stdin: "a1b\n", expectedStdout: "A1B\n" },
          ]
        ),
        code(
          3,
          8,
          "Java: read a line and print it in UPPERCASE.",
          "java",
          "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine();\n        // print uppercase\n    }\n}\n",
          [{ name: "sample-1", stdin: "hello\n", expectedStdout: "HELLO\n" }],
          [
            { name: "hidden-1", stdin: "examforge\n", expectedStdout: "EXAMFORGE\n" },
            { name: "hidden-2", stdin: "a1b\n", expectedStdout: "A1B\n" },
          ]
        ),
        code(
          4,
          8,
          "Python: read one integer n and print 1+2+...+n.",
          "python",
          "n = int(input())\n# print the sum 1..n\n",
          [{ name: "sample-1", stdin: "4\n", expectedStdout: "10\n" }],
          [
            { name: "hidden-1", stdin: "1\n", expectedStdout: "1\n" },
            { name: "hidden-2", stdin: "10\n", expectedStdout: "55\n" },
          ]
        ),
      ],
    },
    {
      title: "AI Draft — Algorithms & Complexity",
      description:
        "Demo of a lecturer AI-generated draft. Edit before publishing.",
      moduleCode: "COS102",
      joinCode: "COS102-AI",
      durationMinutes: 35,
      published: false,
      releaseResults: false,
      questions: [
        mcq(
          1,
          2,
          "What does Big-O describe?",
          [
            "Exact runtime in seconds",
            "Growth of runtime as input size grows",
            "Memory used by variables",
            "Code correctness",
          ],
          "B"
        ),
        text(
          2,
          5,
          "Explain Big-O notation in 3–5 sentences. Give an example of O(n) vs O(1).",
          "Growth, examples, contrast."
        ),
        code(
          3,
          8,
          "Python: read n, then n integers, and print the maximum value.",
          "python",
          "n = int(input())\ndata = list(map(int, input().split()))\n# print max\n",
          [{ name: "sample-1", stdin: "3\n5 1 9\n", expectedStdout: "9\n" }],
          [
            { name: "hidden-1", stdin: "4\n2 2 7 3\n", expectedStdout: "7\n" },
            { name: "hidden-2", stdin: "1\n-5\n", expectedStdout: "-5\n" },
          ]
        ),
      ],
    },
  ];

  for (const exam of demoExams) {
    await prisma.exam.upsert({
      where: { joinCode: exam.joinCode },
      update: {},
      create: {
        title: exam.title,
        description: exam.description,
        moduleCode: exam.moduleCode,
        joinCode: exam.joinCode,
        durationMinutes: exam.durationMinutes,
        published: exam.published,
        releaseResults: exam.releaseResults,
        createdById: lecturer.id,
        questions: { create: exam.questions },
      },
    });
  }

  console.error(
    "\nDemo exams ready (published join codes):\n" +
      "- COS101-DEMO · COS201-SPRINT · COS301-SQL · WEB101-FRONT · JAVA-PYTHON\n" +
      "- COS102-AI is a lecturer DRAFT (not student-visible until published).\n" +
      "Log in as student and use Join Exam with any published code."
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
