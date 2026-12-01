const base = process.env.BASE_URL || "http://localhost:3010";

function cookies(res) {
  return (res.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
}

async function main() {
  let res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "student1@examforge.app", password: "student123" }),
  });
  let cookie = cookies(res);
  let data = await res.json();
  console.log("login", res.status, data.user?.email);

  // join JAVA-PYTHON
  res = await fetch(`${base}/api/exams/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ joinCode: "JAVA-PYTHON" }),
  });
  data = await res.json();
  console.log("join", res.status, data.exam?.title, data.exam?.questionCount);
  const examId = data.exam.id;

  res = await fetch(`${base}/api/attempts/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ examId }),
  });
  data = await res.json();
  const attempt = data.attempt;
  console.log("questions", attempt.exam.questions.map((q) => `${q.codeLanguage}:${q.prompt.slice(0, 30)}`).join(" | "));

  const javaQ = attempt.exam.questions.find((q) => q.codeLanguage === "java");
  const pythonQ = attempt.exam.questions.find((q) => q.codeLanguage === "python");
  console.log("javaQ", javaQ.id, "pythonQ", pythonQ.id);

  const javaGood = `import java.util.Scanner;
public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        System.out.println(a + b);
    }
}
`;
  res = await fetch(`${base}/api/questions/${javaQ.id}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ attemptId: attempt.id, code: javaGood, mode: "sample" }),
  });
  data = await res.json();
  console.log("JAVA sample", JSON.stringify(data.summary?.results?.[0] || data, null, 2));

  const pyGood = "s = input()\nprint(s.upper())\n";
  res = await fetch(`${base}/api/questions/${pythonQ.id}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ attemptId: attempt.id, code: pyGood, mode: "sample" }),
  });
  data = await res.json();
  console.log("PYTHON sample", data.summary?.passed + "/" + data.summary?.total);

  // autosave + submit (fill correct answers)
  const answers = attempt.exam.questions.map((q) => {
    if (q.codeLanguage === "java" && q.prompt.includes("two integers")) {
      return { questionId: q.id, codeResponse: javaGood };
    }
    if (q.codeLanguage === "java") {
      return {
        questionId: q.id,
        codeResponse:
          "import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine();\n        System.out.println(s.toUpperCase());\n    }\n}\n",
      };
    }
    if (q.codeLanguage === "python" && q.prompt.includes("UPPERCASE")) {
      return { questionId: q.id, codeResponse: pyGood };
    }
    return {
      questionId: q.id,
      codeResponse: "n = int(input())\nprint(n * (n + 1) // 2)\n",
    };
  });
  res = await fetch(`${base}/api/attempts/${attempt.id}/autosave`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ answers }),
  });
  data = await res.json();
  console.log("autosave", res.status, data.savedAt);

  res = await fetch(`${base}/api/attempts/${attempt.id}/submit`, { method: "POST", headers: { Cookie: cookie } });
  data = await res.json();
  console.log("submit", res.status, data.attempt?.scoreTotal + "/" + data.attempt?.scoreMax);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
