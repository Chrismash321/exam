const base = "http://localhost:3001";

function cookies(res) {
  return (res.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
}

async function main() {
  let res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "student2@examforge.app",
      password: "student123",
    }),
  });
  let cookie = cookies(res);
  let data = await res.json();
  console.log("login", res.status, data.user?.email);

  res = await fetch(`${base}/api/exams/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ joinCode: "COS101-DEMO" }),
  });
  data = await res.json();
  const examId = data.exam.id;

  res = await fetch(`${base}/api/attempts/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ examId }),
  });
  data = await res.json();
  const attempt = data.attempt;
  const q = attempt.exam.questions.find(
    (x) => x.type === "CODE" && x.codeLanguage === "python"
  );
  console.log("sampleTests", q.sampleTests);

  res = await fetch(`${base}/api/questions/${q.id}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      attemptId: attempt.id,
      code: "a, b = map(int, input().split())\nprint(a * b)\n",
      mode: "sample",
    }),
  });
  data = await res.json();
  console.log(JSON.stringify(data, null, 2));
}

main();
