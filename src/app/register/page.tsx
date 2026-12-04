import AuthForm from "@/components/auth/AuthForm";

/** 注册页 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="mx-auto w-full max-w-md px-4 py-16">
      <AuthForm mode="register" next={next} />
    </div>
  );
}
