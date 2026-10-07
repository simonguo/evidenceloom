"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { EvidenceBundle, EvidenceCheck, EvidenceValidation } from "../types";
import { invalidEvidence, verifyEvidenceBundle } from "../lib/validation";

type Inputs = { source?: EvidenceBundle; invalid?: EvidenceValidation; reports?: Record<string, string | null> };
type Result = { check: EvidenceCheck; bundle?: EvidenceBundle };
type Receipt = Inputs & { result: Result };
const VerificationContext = createContext<Receipt | undefined>(undefined);

function useLocalVerification({ source, invalid, reports }: Inputs, shared?: Receipt): Result {
  const [receipt, setReceipt] = useState<Receipt>();
  useEffect(() => {
    let active = true;
    if (!shared && source && !invalid) {
      void verifyEvidenceBundle(source, reports).then(bundle => {
        if (active) setReceipt({ source, invalid, reports, result: { check: { status: "verified" }, bundle } });
      }).catch(error => {
        if (active) setReceipt({ source, invalid, reports, result: { check: invalidEvidence(error) } });
      });
    }
    return () => { active = false; };
  }, [source, invalid, reports, shared]);
  if (invalid) return { check: invalid };
  if (shared) return shared.result;
  // An old completed hash must never authorize the first frame of a new selection.
  if (receipt && receipt.source === source && receipt.invalid === invalid && receipt.reports === reports) return receipt.result;
  return { check: { status: source ? "checking" : "unknown" } };
}

/** Share one verified copy only inside the selected report, never by a claimed ID/hash. */
export function EvidenceVerificationScope({ bundle, invalid, reports, children }: {
  bundle?: EvidenceBundle; invalid?: EvidenceValidation; reports: Record<string, string | null>; children: ReactNode;
}) {
  const result = useLocalVerification({ source: bundle, invalid, reports });
  const receipt = useMemo(() => ({ source: bundle, invalid, reports, result }), [bundle, invalid, reports, result]);
  return <VerificationContext.Provider value={receipt}>{children}</VerificationContext.Provider>;
}

export function useEvidenceVerification(source?: EvidenceBundle, invalid?: EvidenceValidation, reports?: Record<string, string | null>): Result {
  const scope = useContext(VerificationContext);
  const shared = scope && scope.source === source && scope.invalid === invalid && scope.reports === reports ? scope : undefined;
  return useLocalVerification({ source, invalid, reports }, shared);
}
