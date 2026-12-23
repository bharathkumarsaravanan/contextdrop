import { redirect } from "next/navigation";

type SignupPageProps = {
  searchParams: Promise<{
    client?: string | string[];
  }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const client = Array.isArray(params.client)
    ? params.client[0]
    : params.client;

  if (client) {
    redirect(`/login?client=${encodeURIComponent(client)}`);
  }

  redirect("/login");
}
