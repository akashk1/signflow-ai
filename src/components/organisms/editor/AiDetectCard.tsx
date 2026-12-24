import { Button } from "../../atoms";
import { AiCallout } from "../../molecules";

export function AiDetectCard({ detecting, onDetect }: { detecting: boolean; onDetect: () => void }) {
  return (
    <AiCallout
      tone="bold"
      title="Let AI prepare it"
      description="Finds every signature, initials, name and date blank and assigns it to the right party."
      action={
        <Button variant="inverse" loading={detecting} onClick={onDetect}>
          {detecting ? "Detecting fields…" : "Auto-detect fields"}
        </Button>
      }
    />
  );
}
