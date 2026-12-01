const base = process.env.BASE_URL || "http://localhost:3001";

function parseCookies(res) {
  const raw = res.headers.getSetCookie?.() || [];
  return raw.map((c) => c.split(";")[0]).join("; ");
}

async function req(path, { method = "GET", body, cookie } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = parseCookies(res);
  const data = await res.json().catch(() => ({}));
  return { res, data, setCookie };
}

async function main() {
  let cookie = "";

  let r = await req("/api/auth/login", {
    method: "POST",
    body: { email: "student1@examforge.app", password: "student123" },
  });
  cookie = r.setCookie || cookie;
  console.log("login student", r.res.status, r.data.user?.role);

  r = await req("/api/exams/join", {
    method: "POST",
    cookie,
    body: { joinCode: "COS101-DEMO" },
  });
  console.log("join", r.res.status, r.data.exam?.title);
  const examId = r.data.exam.id;

  r = await req("/api/attempts/start", {
    method: "POST",
    cookie,
    body: { examId },
  });
  console.log(
    "start",
    r.res.status,
    r.data.attempt?.id,
    "qs",
    r.data.attempt?.exam?.questions?.length
  );
  const attempt = r.data.attempt;
  const answers = attempt.exam.questions.map((q) => ({
    questionId: q.id,
    mcqOptionId: q.type === "MCQ" ? "C" : null,
    textResponse:
      q.type === "TEXT"
        ? "A compiler translates source to machine code ahead of time; an interpreter executes incrementally."
        : null,
    codeResponse:
      q.type === "CODE"
        ? q.codeLanguage === "python"
          ? "a, b = map(int, input().split())\nprint(a * b)\n"
          : "console.log('hello');\n"
        : null,
  }));

  r = await req(`/api/attempts/${attempt.id}/autosave`, {
    method: "PUT",
    cookie,
    body: { answers },
  });
  console.log("autosave", r.res.status, r.data.savedAt);

  const py = attempt.exam.questions.find(
    (q) => q.type === "CODE" && q.codeLanguage === "python"
  );
  r = await req(`/api/questions/${py.id}/run`, {
    method: "POST",
    cookie,
    body: {
      attemptId: attempt.id,
      code: "a, b = map(int, input().split())\nprint(a * b)\n",
      mode: "sample",
    },
  });
  console.log(
    "run",
    r.res.status,
    r.data.summary
      ? `${r.data.summary.passed}/${r.data.summary.total}`
      : r.data.error
  );

  r = await req(`/api/attempts/${attempt.id}/submit`, {
    method: "POST",
    cookie,
  });
  console.log(
    "submit",
    r.res.status,
    "score",
    r.data.attempt?.scoreTotal,
    "/",
    r.data.attempt?.scoreMax
  );

  // student blocked from AI
  r = await req("/api/ai/generate-exam", {
    method: "POST",
    cookie,
    body: {
      material:
        "Students should not access AI. This request must be forbidden for student role accounts.",
    },
  });
  console.log("student AI blocked?", r.res.status, r.data.error);

  // lecturer AI
  r = await req("/api/auth/login", {
    method: "POST",
    body: { email: "lecturer@examforge.app", password: "lecturer123" },
  });
  const lectCookie = r.setCookie;
  r = await req("/api/ai/generate-exam", {
    method: "POST",
    cookie: lectCookie,
    body: {
      material:
        "Variables, loops, functions, and basic algorithms. Students should write a sum function and explain Big-O of linear search.",
      moduleCode: "COS102",
      questionCount: 4,
      includeCode: true,
      saveAsDraft: true,
    },
  });
  console.log(
    "lecturer AI",
    r.res.status,
    r.data.exam ? `exam ${r.data.exam.id} qs=${r.data.exam.questions.length}` : r.data.error
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
