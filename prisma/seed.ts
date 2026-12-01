import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  await prisma.answer.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.question.deleteMany();
  await prisma.exam.deleteMany();
  await prisma.user.deleteMany();

  const lecturerHash = await bcrypt.hash("lecturer123", 10);
  const studentHash = await bcrypt.hash("student123", 10);

  const lecturer = await prisma.user.create({
    data: {
      name: "Dr Lecturer",
      email: "lecturer@examforge.app",
      passwordHash: lecturerHash,
      role: "LECTURER",
    },
  });

  await prisma.user.createMany({
    data: [
      {
        name: "Student One",
        email: "student1@examforge.app",
        passwordHash: studentHash,
        role: "STUDENT",
      },
      {
        name: "Student Two",
        email: "student2@examforge.app",
        passwordHash: studentHash,
        role: "STUDENT",
      },
    ],
  });

  await prisma.exam.create({
    data: {
      title: "Intro Programming Checkpoint",
      description: "Mixed MCQ, text, and runnable code.",
      moduleCode: "COS101",
      joinCode: "COS101-DEMO",
      durationMinutes: 45,
      published: true,
      releaseResults: true,
      createdById: lecturer.id,
      questions: {
        create: [
          {
            type: "MCQ",
            order: 1,
            points: 2,
            prompt: "Which keyword declares a constant in JavaScript?",
            optionsJson: JSON.stringify([
              { id: "A", text: "var" },
              { id: "B", text: "let" },
              { id: "C", text: "const" },
              { id: "D", text: "static" },
            ]),
            correctOptionId: "C",
          },
          {
            type: "TEXT",
            order: 2,
            points: 5,
            prompt: "In 4–6 sentences, explain the difference between a compiler and an interpreter.",
            textRubric: "Mentions translation timing, examples, tradeoffs.",
          },
          {
            type: "CODE",
            order: 3,
            points: 8,
            prompt:
              "Write a Python program that reads two integers from stdin and prints their product.",
            codeLanguage: "python",
            starterCode: "a, b = map(int, input().split())\n# print the product\n",
            sampleTestsJson: JSON.stringify([
              { name: "sample-1", stdin: "3 4\n", expectedStdout: "12\n" },
            ]),
            hiddenTestsJson: JSON.stringify([
              { name: "hidden-1", stdin: "5 6\n", expectedStdout: "30\n" },
              { name: "hidden-2", stdin: "0 9\n", expectedStdout: "0\n" },
            ]),
          },
          {
            type: "CODE",
            order: 4,
            points: 5,
            prompt:
              "JavaScript: read nothing; print hello (exactly) to stdout.",
            codeLanguage: "javascript",
            starterCode: "console.log('hello');\n",
            sampleTestsJson: JSON.stringify([
              { name: "hello", stdin: "", expectedStdout: "hello\n" },
            ]),
            hiddenTestsJson: JSON.stringify([
              { name: "hello-hidden", stdin: "", expectedStdout: "hello\n" },
            ]),
          },
        ],
      },
    },
  });

  console.log("Seeded ExamForge demo data");
  console.log("Lecturer: lecturer@examforge.app / lecturer123");
  console.log("Student:  student1@examforge.app / student123");
  console.log("Join code: COS101-DEMO");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
