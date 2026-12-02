import { HeaderShape, LoadingPage } from "@/components/loading-shapes";
import { Skeleton } from "@/components/ui/skeleton";

// Account: заголовок без дії і список із чотирьох рядків (Name, Email, Role, Password з кнопкою) під приміткою.
export default function Loading() {
  return (
    <LoadingPage>
      <HeaderShape action={false} />
      <div className="flex max-w-3xl flex-col divide-y divide-border rounded-lg border border-border bg-card">
        {["w-48", "w-56", "w-24", "w-20"].map((w, i) => (
          <div key={i} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-4">
            <Skeleton className="h-3.5 w-16 sm:w-36" />
            <Skeleton className={`h-4 max-w-full ${w}`} />
          </div>
        ))}
        <div className="px-5 py-3">
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>
      </div>
    </LoadingPage>
  );
}
