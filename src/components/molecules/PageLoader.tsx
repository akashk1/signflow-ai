import { Spinner } from "../atoms";

export const PageLoader = () => (
  <div className="grid h-[60vh] place-items-center">
    <Spinner className="h-6 w-6 text-indigo-600" />
  </div>
);
