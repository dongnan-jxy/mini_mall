import AuthForm from "@/components/auth/AuthForm";

/** 登录页 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="mx-auto w-full max-w-md px-4 py-16">
      <AuthForm mode="login" next={next} />
    </div>
  );
}
