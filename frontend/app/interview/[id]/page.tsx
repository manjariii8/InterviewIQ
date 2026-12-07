import { Suspense } from "react";
import InterviewClient from "./InterviewClient";

type InterviewPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function InterviewPage({
  params,
}: InterviewPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading interview...
        </div>
      }
    >
      <InterviewRoute params={params} />
    </Suspense>
  );
}

async function InterviewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <InterviewClient interviewId={id} />;
}