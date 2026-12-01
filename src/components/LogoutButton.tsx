"use client";

export function LogoutButton({ name }: { name: string }) {
  return (
    <button
      className="btn btn-secondary !py-2"
      type="button"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/";
      }}
    >
      {name.split(" ")[0]} · Logout
    </button>
  );
}
