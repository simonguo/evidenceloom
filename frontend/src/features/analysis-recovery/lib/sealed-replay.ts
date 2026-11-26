import type { CollectionToken, TaskHead } from "@/features/desktop-task-store/types";
import { sameCollection } from "@/features/desktop-task-store/lib/protocol";
import type { JournalSummary, ProjectionRequest, ReadRequest, RecoveryApi, RecoverySnapshot } from "../types";
import { loadRecovery } from "./consumer";
import { freezePacket, readPage, requireWire, sameBinding, sameOrigin } from "./protocol";
import { initialReduction, journalProgress, reduceJournalPage } from "./reducer";
import { OutcomeRequest, TASK_DATA_ACK_MS, waitForAcknowledgement } from "./transport";

export function hasSealedResultToSave(snapshot: RecoverySnapshot) {
  return snapshot.runtime.initialization === "ready" && snapshot.runtime.runtimeGate === "vacant"
    && snapshot.journals.some(journal => recoverable(journal, snapshot));
}

function recoverable(journal: JournalSummary, snapshot: RecoverySnapshot) {
  return journal.historyState === "interrupted" && journal.resultState === "pending" && journal.bodyState === "available"
    && journal.cleanupState === "confirmed" && (journal.workerOutcome === "succeeded" || journal.workerOutcome === "not_started")
    && journal.origin.runtimeEpoch !== snapshot.runtime.runtimeEpoch && journal.sealedThroughSeq === journal.latestSeq
    && journal.appliedSeq !== "0" && journal.appliedSeq !== journal.sealedThroughSeq
    && sameCollection(journal.binding.collection, snapshot.storage.collection)
    && snapshot.storage.heads.some(head => head.state === "live" && head.taskId === journal.binding.taskId
      && head.generation === journal.binding.generation);
}

async function replaySealedResult(api: RecoveryApi, snapshot: RecoverySnapshot, journal: JournalSummary, relevant: () => boolean) {
  const seal = journal.sealedThroughSeq!;
  let task = snapshot.tasks.find(item => item.id === journal.binding.taskId);
  let head: TaskHead | undefined = snapshot.storage.heads.find(item => item.taskId === journal.binding.taskId);
  const collection: CollectionToken = snapshot.storage.collection;
  requireWire(task && head);
  async function read(afterSeq: string, throughSeq: string) {
    requireWire(relevant());
    const request: ReadRequest = { recoveryProtocolVersion: 1, journalId: journal.journalId, origin: journal.origin, binding: journal.binding, afterSeq, throughSeq, limit: 64 };
    return readPage(await waitForAcknowledgement(api.invoke("read_analysis_journal", { requestJson: freezePacket(request).requestJson }), TASK_DATA_ACK_MS), request);
  }

  let progress = initialReduction;
  for (let prefix = "0"; prefix !== journal.appliedSeq;) {
    const page = await read(prefix, journal.appliedSeq);
    requireWire(page.rows.length > 0);
    progress = journalProgress(page.rows, progress);
    prefix = page.lastSeq;
  }

  for (let after = journal.appliedSeq; after !== seal;) {
    const page = await read(after, seal);
    requireWire(page.rangeProof);
    const reduced = await reduceJournalPage(task, page.header, page.rows, progress);
    requireWire(relevant());
    const request: ProjectionRequest = { recoveryProtocolVersion: 1, requestId: crypto.randomUUID(), journalId: journal.journalId, origin: journal.origin,
      binding: journal.binding, expectedHead: head, expectedAppliedSeq: after, throughSeq: page.lastSeq, rangeDigest: page.rangeProof.digest, projection: { task: reduced.task } };
    const projection = new OutcomeRequest(freezePacket(request), "analysis_projection_sql", "commit_analysis_projection", "query_analysis_projection", api, relevant);
    const { receipt, current } = await projection.execute();
    requireWire(receipt && current.state === "coherent" && current.task && current.head && current.journal
      && current.journal.journalId === journal.journalId && sameOrigin(current.journal.origin, journal.origin)
      && sameBinding(current.journal.binding, journal.binding) && sameCollection(current.storage.collection, collection)
      && current.journal.appliedSeq === page.lastSeq);
    task = current.task;
    head = current.head;
    progress = reduced.progress;
    after = page.lastSeq;
  }
}

/** Only saves existing output. The retained run can never launch a worker. */
export async function loadRecoveryWithSealedResults(api: RecoveryApi, relevant: () => boolean) {
  let snapshot = await loadRecovery(api);
  for (const journalId of snapshot.journals.map(journal => journal.journalId)) {
    if (!relevant() || snapshot.runtime.initialization !== "ready" || snapshot.runtime.runtimeGate !== "vacant") break;
    const journal = snapshot.journals.find(item => item.journalId === journalId);
    if (!journal || !recoverable(journal, snapshot)) continue;
    try { await replaySealedResult(api, snapshot, journal, relevant); }
    catch { /* A rejected or unknown save must leave the native blocker visible. */ }
    snapshot = await loadRecovery(api);
  }
  return snapshot;
}
