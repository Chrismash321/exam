import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const u = await prisma.user.findUnique({ where: { email: "student1@examforge.app" } });
console.log("user", u && { email: u.email, role: u.role, hash: u.passwordHash.slice(0, 20) });
if (u) {
  console.log("compare", await bcrypt.compare("student123", u.passwordHash));
}
console.log("count", await prisma.user.count());
await prisma.$disconnect();
