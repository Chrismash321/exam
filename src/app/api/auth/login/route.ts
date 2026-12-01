import { z, ZodError } from "zod";
import { createSession, loginUser } from "@/lib/auth";
import { jsonError } from "@/lib/utils";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export async function POST(req: Request) {
  try {
    const body = schema.parse(await req.json());
    const user = await loginUser(body.email, body.password);
    const role = user.role as "LECTURER" | "STUDENT";
    await createSession({
      id: user.id,
      email: user.email,
      name: user.name,
      role,
    });
    return Response.json({
      user: { id: user.id, email: user.email, name: user.name, role },
    });
  } catch (e) {
    if (e instanceof ZodError) {
      return jsonError(e.issues[0]?.message ?? "Invalid input", 400);
    }
    const msg = e instanceof Error ? e.message : "Login failed";
    if (msg === "INVALID_CREDENTIALS") return jsonError("Invalid email or password", 401);
    return jsonError(msg, 400);
  }
}
