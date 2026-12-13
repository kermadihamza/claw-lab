import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/**
 * Les Server Actions sont des points d'entrée HTTP publics : le middleware ne protège que les
 * pages /admin. Toute action réservée à l'admin doit donc vérifier la session elle-même.
 */
export async function isAdmin() {
  const session = await getServerSession(authOptions);
  return !!session?.user;
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Non autorisé");
}
