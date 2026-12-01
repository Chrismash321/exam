import { z, ZodError } from "zod";
import { createSession, registerUser } from "@/lib/auth";
import { jsonError } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  role: z.enum(["LECTURER", "STUDENT"]),
});

export async function POST(req: Request) {
  try {
    const body = schema.parse(await req.json());
    const user = await registerUser(body);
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
    const msg = e instanceof Error ? e.message : "Register failed";
    if (msg === "EMAIL_TAKEN") return jsonError("Email already registered", 409);
    return jsonError(msg, 400);
  }
}
