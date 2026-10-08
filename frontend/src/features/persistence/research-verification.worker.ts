import { verifyResearchRequest, type VerificationRequest } from "./research-verification-protocol";

self.onmessage = async (event: MessageEvent<VerificationRequest>) => {
  self.postMessage(await verifyResearchRequest(event.data));
};
