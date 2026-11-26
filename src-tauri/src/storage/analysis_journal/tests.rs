use super::*;
use crate::analysis_recovery::parser;

const UTC: &str = "2026-01-02T03:04:05.006Z";
fn db() -> Connection {
    let conn = Connection::open_in_memory().unwrap();
    initialize_schema_with_origin(&conn, true).unwrap();
    let collection = task_mutation::current(&conn).unwrap().collection;
    let body = json!({"id":"fiction","ticker":"FICTION","instrumentName":"Fictional company","analysisDate":"2026-01-02","assetType":"stock","researchDepth":1,"analysts":["market"],"outputLanguage":"en","status":"pending","createdAt":UTC,"updatedAt":UTC,"decision":"","stats":{"llmCalls":0,"toolCalls":0,"tokensIn":0,"tokensOut":0,"elapsedSeconds":0},"agentStatuses":{},"reportSections":{},"reportVersions":[],"evaluationReviews":[],"logs":[],"error":""});
    let p=task_mutation::parse(json!({"protocolVersion":1,"requestId":"create-fiction","collection":collection,"operation":"create","expectedHead":{"taskId":"fiction","generation":"0","revision":"0","state":"never_seen"},"task":body}),&["create"]).unwrap();
    task_mutation::execute(&conn, &p).unwrap();
    conn
}
fn settings() -> Value {
    json!({"llmProvider":"openai","quickThinkLlm":"fiction-model","deepThinkLlm":"fiction-model","temperature":"","openaiReasoningEffort":"","googleThinkingLevel":"","anthropicEffort":"","coreStockApis":"fixture","technicalIndicators":"fixture","fundamentalData":"fixture","newsData":"fixture","newsArticleLimit":1,"globalNewsArticleLimit":1,"globalNewsLookbackDays":1,"maxDebateRounds":0,"maxRiskRounds":0,"analystConcurrencyLimit":1,"benchmarkTicker":"","checkpointEnabled":false,"systemLanguage":"en"})
}
fn context(task: &AnalysisTaskRecord) -> Value {
    let snapshot = task_snapshot(task);
    let mut input = snapshot.clone();
    input.as_object_mut().unwrap().remove("instrumentName");
    if task.refresh_data {
        input["refreshData"] = true.into();
    }
    json!({"originalTaskSnapshot":snapshot,"input":input,"requestedSettings":settings(),"originalRunContext":{"runId":"11111111-1111-4111-8111-111111111111","manifest":{"appVersion":"fixture","llmProvider":"openai","quickThinkLlm":"fiction-model","deepThinkLlm":"fiction-model","coreStockApis":"fixture","technicalIndicators":"fixture","fundamentalData":"fixture","newsData":"fixture","maxDebateRounds":0,"maxRiskRounds":0,"benchmarkTicker":""}}})
}
fn admission(
    conn: &Connection,
    id: &str,
    run: &str,
) -> (ParsedRecoveryRequest<AdmissionRequest>, AdmissionSeed) {
    let authority = task_mutation::current(conn).unwrap();
    let task = load_tasks_from_conn(conn).unwrap().remove(0);
    let head = authority
        .heads
        .into_iter()
        .find(|h| h.task_id == task.id)
        .unwrap();
    let origin = RunIdentity {
        runtime_epoch: "a".repeat(64),
        task_id: task.id.clone(),
        run_id: run.into(),
    };
    let binding =
        json!({"collection":authority.collection,"taskId":task.id,"generation":head.generation});
    let p = json!({"recoveryProtocolVersion":1,"requestId":id,"runtimeEpoch":origin.runtime_epoch,"collection":binding["collection"],"expectedHead":head,"context":context(&task)});
    let journal_id = domain_hash(
        "evidenceloom-journal-v1",
        &json!({"origin":origin,"binding":binding,"admissionRequestId":id}),
    )
    .unwrap();
    (
        parser::parse(&encoded(&p).unwrap()).unwrap(),
        AdmissionSeed {
            origin,
            journal_id,
            accepted_at: UTC.into(),
        },
    )
}
fn reserve(conn: &Connection) -> (ParsedRecoveryRequest<AdmissionRequest>, AdmissionSeed) {
    let (p, s) = admission(conn, "reserve-fiction", "analysis-1");
    assert!(admit(conn, &p, &s).unwrap().receipt.is_some());
    (p, s)
}
fn page(conn: &Connection, seed: &AdmissionSeed, after: &str, limit: u8) -> ReadReply {
    let h = header(conn, &seed.journal_id).unwrap();
    read(
        conn,
        &ReadRequest {
            recovery_protocol_version: 1,
            journal_id: seed.journal_id.clone(),
            origin: seed.origin.clone(),
            binding: h.binding,
            after_seq: after.into(),
            through_seq: None,
            limit,
        },
    )
    .unwrap()
}
fn projection(
    conn: &Connection,
    page: &ReadReply,
    task: &AnalysisTaskRecord,
    id: &str,
) -> ParsedRecoveryRequest<ProjectionRequest> {
    let head = task_mutation::current(conn)
        .unwrap()
        .heads
        .into_iter()
        .find(|h| h.task_id == task.id)
        .unwrap();
    parser::parse(&encoded(&json!({"recoveryProtocolVersion":1,"requestId":id,"journalId":page.header.journal_id,"origin":page.header.origin,"binding":page.header.binding,"expectedHead":head,"expectedAppliedSeq":page.after_seq,"throughSeq":page.last_seq,"rangeDigest":page.range_proof.as_ref().unwrap().digest,"projection":{"task":task}})).unwrap()).unwrap()
}
fn reset(conn: &Connection, seed: &AdmissionSeed) {
    let p = page(conn, seed, "0", 1);
    let mut task = load_tasks_from_conn(conn).unwrap().remove(0);
    task.status = "running".into();
    task.updated_at = UTC.into();
    assert!(project(conn, &projection(conn, &p, &task, "reset-fiction"))
        .unwrap()
        .receipt
        .is_some());
}
fn publish(conn: &Connection, seed: &AdmissionSeed, kind: &str, payload: Value) -> JournalEnvelope {
    let h = header(conn, &seed.journal_id).unwrap();
    append(
        conn,
        &PublicationDraft {
            journal_id: seed.journal_id.clone(),
            origin: seed.origin.clone(),
            binding: h.binding,
            kind: kind.into(),
            observed_at: UTC.into(),
            payload,
        },
    )
    .unwrap()
}
fn control(
    conn: &Connection,
    seed: &AdmissionSeed,
    id: &str,
    mode: &str,
    revision: Option<&str>,
    outcome: &str,
) -> SqlOutcome<ControlReceipt> {
    let p=parser::parse(&encoded(&json!({"recoveryProtocolVersion":1,"requestId":id,"origin":seed.origin,"journalId":seed.journal_id,"mode":mode,"expectedControlRevision":revision})).unwrap()).unwrap();
    record_control(
        conn,
        &p,
        &ControlRecord {
            outcome: outcome.into(),
            observed_at: UTC.into(),
        },
    )
    .unwrap()
}
fn failure_task(conn: &Connection, row: &JournalEnvelope, code: &str) -> AnalysisTaskRecord {
    let mut task = load_tasks_from_conn(conn).unwrap().remove(0);
    task.status = "error".into();
    task.error = error(code).message;
    task.updated_at = row.observed_at.clone();
    let mut logs = task.logs.as_array().unwrap().clone();
    logs.retain(|v| v["id"] != row.seed.log_id);
    logs.insert(0, json!({"id":row.seed.log_id,"type":"error","message":task.error,"timestamp":row.seed.log_timestamp}));
    logs.truncate(100);
    task.logs = Value::Array(logs);
    task
}
fn ordinary_mutation(
    conn: &Connection,
    id: &str,
    operation: &str,
    body: Option<Value>,
) -> task_mutation::Packet {
    let authority = task_mutation::current(conn).unwrap();
    let head = authority
        .heads
        .into_iter()
        .find(|h| h.task_id == "fiction")
        .unwrap();
    let mut request = json!({"protocolVersion":1,"requestId":id,"collection":authority.collection,"operation":operation,"expectedHead":head});
    if let Some(body) = body {
        request["task"] = body;
    }
    task_mutation::parse(request, &[operation]).unwrap()
}
fn completed_task(conn: &Connection, row: &JournalEnvelope) -> AnalysisTaskRecord {
    let mut task = load_tasks_from_conn(conn).unwrap().remove(0);
    task.status = "completed".into();
    task.error.clear();
    task.updated_at = row.observed_at.clone();
    task.report_sections = row.payload["event"]["reportSections"].clone();
    if let Some(stats) = row.payload["event"].get("stats") {
        task.stats = stats.clone();
    }
    let number = task
        .report_versions
        .as_array()
        .unwrap()
        .iter()
        .filter_map(|v| v["versionNumber"].as_i64())
        .max()
        .unwrap_or(0)
        + 1;
    let frozen = json!({"id":row.seed.completion_version_id,"runId":"11111111-1111-4111-8111-111111111111","versionNumber":number,"createdAt":row.observed_at,"legacy":false,"task":task_snapshot(&task),"run":null,"decision":"","stats":task.stats,"reportSections":task.report_sections,"evaluationReviews":[],"numericReviews":[]});
    task.report_versions.as_array_mut().unwrap().push(frozen);
    task
}
fn seal_and_clean(
    conn: &Connection,
    seed: &AdmissionSeed,
    outcome: &str,
    code: Option<&str>,
) -> JournalEnvelope {
    let row = publish(
        conn,
        seed,
        "worker_outcome",
        json!({"outcome":outcome,"code":code}),
    );
    let h = header(conn, &seed.journal_id).unwrap();
    seal(
        conn,
        &SealRecord {
            journal_id: seed.journal_id.clone(),
            origin: seed.origin.clone(),
            binding: h.binding,
            worker_outcome: WorkerOutcomePayload {
                outcome: outcome.into(),
                code: code.map(str::to_owned),
            },
        },
    )
    .unwrap();
    control(
        conn,
        seed,
        "fixture-clean",
        "stop",
        None,
        "cleanup_confirmed",
    );
    row
}

#[test]
fn analysis_journal_admission_reset_receipt_and_original_query_are_atomic() {
    let conn = db();
    let (p, s) = reserve(&conn);
    let q = query_admission(&conn, &p).unwrap();
    assert_eq!(q.receipt.unwrap().accepted_seq, "1");
    assert_eq!(q.current.unwrap().journal.unwrap().applied_seq, "0");
    reset(&conn, &s);
    assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "1");
    assert_eq!(
        admit(&conn, &p, &s).unwrap().receipt.unwrap().journal_id,
        s.journal_id
    );
    assert_eq!(
        conn.query_row("SELECT COUNT(*) FROM analysis_events", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        1
    );
}
#[test]
fn analysis_journal_other_unresolved_run_refuses_new_admission() {
    let conn = db();
    reserve(&conn);
    let (p, s) = admission(&conn, "reserve-second", "analysis-2");
    let r = admit(&conn, &p, &s).unwrap();
    assert_eq!(r.rejection.unwrap().code, "analysis_busy");
    let q = query_admission(&conn, &p).unwrap();
    assert!(q.receipt.is_none());
    assert!(q.current.unwrap().journal.is_none());
    assert_eq!(summaries(&conn).unwrap().len(), 1);
}
#[test]
fn analysis_journal_empty_completed_is_terminal_error_and_carries_across_pages() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let row = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{}}}),
    );
    let p = page(&conn, &s, "1", 1);
    let good = failure_task(&conn, &row, "analysis_empty_result");
    let mut fake = good.clone();
    fake.status = "completed".into();
    fake.error.clear();
    assert_eq!(
        project(&conn, &projection(&conn, &p, &fake, "fake-empty"))
            .unwrap()
            .rejection
            .unwrap()
            .code,
        "analysis_invalid_request"
    );
    assert!(
        project(&conn, &projection(&conn, &p, &good, "empty-result"))
            .unwrap()
            .receipt
            .is_some()
    );
    let worker = publish(
        &conn,
        &s,
        "worker_outcome",
        json!({"outcome":"succeeded","code":null}),
    );
    let p = page(&conn, &s, "2", 1);
    let mut good = load_tasks_from_conn(&conn).unwrap().remove(0);
    good.updated_at = worker.observed_at.clone();
    assert!(project(&conn, &projection(&conn, &p, &good, "empty-final"))
        .unwrap()
        .receipt
        .is_some());
    let h = header(&conn, &s.journal_id).unwrap();
    let final_summary = seal(
        &conn,
        &SealRecord {
            journal_id: s.journal_id.clone(),
            origin: s.origin.clone(),
            binding: h.binding,
            worker_outcome: WorkerOutcomePayload {
                outcome: "succeeded".into(),
                code: None,
            },
        },
    )
    .unwrap();
    assert_eq!(final_summary.result_state, "projected");
    assert_eq!(
        load_tasks_from_conn(&conn).unwrap()[0].report_versions,
        json!([])
    );
    let cut = attachment_current(&conn, &s.journal_id).unwrap();
    let anchor = cut.prefix.unwrap();
    assert!(anchor.safe_terminal_through_applied);
    assert!(!anchor.projection_completed);
    assert_eq!(
        anchor.projection_failure_code.as_deref(),
        Some("analysis_empty_result")
    );
    assert_eq!(anchor.head, cut.current.head.unwrap());
    assert_eq!(anchor.applied_seq, "3");
    assert_eq!(
        control(&conn, &s, "clean", "stop", None, "cleanup_confirmed")
            .receipt
            .unwrap()
            .outcome,
        "cleanup_confirmed"
    );
    assert_removal_allowed(&conn, None).unwrap();
}
#[test]
fn analysis_journal_js_whitespace_bom_and_nel_are_not_rust_trim() {
    for text in ["", "\u{FEFF}", "\u{00a0}\u{202f}\u{3000}", "\t\n\r"] {
        assert!(!has_content(&json!({"report":text})));
    }
    for text in ["\u{0085}", "\u{180e}", "\u{001c}", "text"] {
        assert!(has_content(&json!({"report":text})));
    }
    assert!(!has_content(&json!({"report":null})));
    assert!(!has_content(&json!({})));
}
#[test]
fn analysis_journal_read_fixed_cut_proof_is_per_page_and_never_stalls() {
    let conn = db();
    let (_, s) = reserve(&conn);
    publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"progress","message":"First fixture update"}}),
    );
    let first = page(&conn, &s, "0", 1);
    assert!(first.has_more);
    assert_eq!(first.range_proof.as_ref().unwrap().through_seq, "1");
    assert_eq!(first.through_seq, "2");
    let h = header(&conn, &s.journal_id).unwrap();
    let end = read(
        &conn,
        &ReadRequest {
            recovery_protocol_version: 1,
            journal_id: s.journal_id.clone(),
            origin: s.origin.clone(),
            binding: h.binding,
            after_seq: "2".into(),
            through_seq: Some("2".into()),
            limit: 1,
        },
    )
    .unwrap();
    assert!(!end.has_more);
    assert!(end.rows.is_empty());
    assert!(end.range_proof.is_none());
    conn.execute("DELETE FROM analysis_events WHERE seq=2", [])
        .unwrap();
    let h = header(&conn, &s.journal_id).unwrap();
    let missing = read(
        &conn,
        &ReadRequest {
            recovery_protocol_version: 1,
            journal_id: s.journal_id,
            origin: s.origin,
            binding: h.binding,
            after_seq: "1".into(),
            through_seq: Some("2".into()),
            limit: 1,
        },
    )
    .err()
    .unwrap();
    assert_eq!(missing.code, "analysis_journal_gap");
}
#[test]
fn analysis_journal_missing_terminal_worker_code_must_be_truthful() {
    let conn = db();
    let (_, s) = reserve(&conn);
    let h = header(&conn, &s.journal_id).unwrap();
    let wrong = PublicationDraft {
        journal_id: s.journal_id.clone(),
        origin: s.origin.clone(),
        binding: h.binding,
        kind: "worker_outcome".into(),
        observed_at: UTC.into(),
        payload: json!({"outcome":"succeeded","code":null}),
    };
    assert_eq!(
        append(&conn, &wrong).err().unwrap().code,
        "analysis_journal_corrupt"
    );
    publish(
        &conn,
        &s,
        "worker_outcome",
        json!({"outcome":"succeeded","code":"analysis_missing_terminal"}),
    );
    assert_eq!(summary(&conn, &s.journal_id).unwrap().latest_seq, "2");
}
#[test]
fn analysis_journal_repeated_unavailable_lines_leave_reader_worker_reserve() {
    let conn = db();
    let (_, s) = reserve(&conn);
    for _ in 0..8 {
        publish(
            &conn,
            &s,
            "publication_unavailable",
            json!({"sourceType":null,"channels":[{"channel":"event","reason":"malformed"}],"outcome":"analysis_failed","code":"analysis_publication_unavailable","safeAnalysis":null}),
        );
    }
    for stream in ["stdout", "stderr"] {
        publish(
            &conn,
            &s,
            "reader_outcome",
            json!({"stream":stream,"outcome":"eof","code":null}),
        );
    }
    publish(
        &conn,
        &s,
        "worker_outcome",
        json!({"outcome":"cancelled","code":null}),
    );
    let used: i64 = conn
        .query_row("SELECT terminal_rows FROM analysis_journals", [], |r| {
            r.get(0)
        })
        .unwrap();
    assert_eq!(used, 4);
}
#[test]
fn analysis_journal_cleanup_revision_does_not_move_sealed_research_cut() {
    let conn = db();
    let (_, s) = reserve(&conn);
    publish(
        &conn,
        &s,
        "worker_outcome",
        json!({"outcome":"not_started","code":"analysis_reservation_expired"}),
    );
    let h = header(&conn, &s.journal_id).unwrap();
    let sealed = seal(
        &conn,
        &SealRecord {
            journal_id: s.journal_id.clone(),
            origin: s.origin.clone(),
            binding: h.binding,
            worker_outcome: WorkerOutcomePayload {
                outcome: "not_started".into(),
                code: Some("analysis_reservation_expired".into()),
            },
        },
    )
    .unwrap();
    assert_eq!(
        control(
            &conn,
            &s,
            "failed-clean",
            "stop",
            None,
            "cleanup_incomplete"
        )
        .receipt
        .unwrap()
        .outcome,
        "cleanup_incomplete"
    );
    assert_eq!(
        control(
            &conn,
            &s,
            "retry-clean",
            "retry_cleanup",
            Some("1"),
            "cleanup_confirmed"
        )
        .receipt
        .unwrap()
        .control_revision,
        "2"
    );
    assert_eq!(
        summary(&conn, &s.journal_id).unwrap().sealed_through_seq,
        sealed.sealed_through_seq
    );
    assert_eq!(
        assert_removal_allowed(&conn, None).err().unwrap().code,
        "analysis_busy"
    );
}
#[test]
fn analysis_journal_current_failure_does_not_erase_known_receipt() {
    let conn = db();
    let (p, _) = reserve(&conn);
    conn.execute("DELETE FROM task_store_heads", []).unwrap();
    let r = query_admission(&conn, &p).unwrap();
    assert!(r.receipt.is_some());
    assert!(r.current.is_err());
}
#[test]
fn analysis_journal_copy_rotation_retains_original_binding_and_blocker() {
    let conn = db();
    let (_, s) = reserve(&conn);
    let before = encoded(&header(&conn, &s.journal_id).unwrap()).unwrap();
    let tx = immediate(&conn).unwrap();
    let collection = rotate_for_supported_copy(&tx).unwrap();
    tx.commit().unwrap();
    let cut = bootstrap(&conn).unwrap();
    assert_ne!(cut.journals[0].binding.collection, collection);
    assert_eq!(cut.journals[0].history_state, "interrupted");
    assert_eq!(
        encoded(&header(&conn, &s.journal_id).unwrap()).unwrap(),
        before
    );
    assert!(assert_removal_allowed(&conn, None).is_err());
}
#[test]
fn analysis_journal_version_eleven_missing_authority_is_not_backfilled() {
    let conn = db();
    conn.execute("DELETE FROM schema_migrations WHERE version=12", [])
        .unwrap();
    conn.execute("INSERT INTO schema_migrations(version) VALUES(11)", [])
        .unwrap();
    conn.execute_batch("DROP TABLE task_store_metadata")
        .unwrap();
    assert!(initialize_schema_with_origin(&conn, false).is_err());
    let exists: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE name='task_store_metadata')",
            [],
            |r| r.get(0),
        )
        .unwrap();
    assert!(!exists);
}
#[test]
fn analysis_journal_version_twelve_missing_required_column_is_unavailable() {
    let conn = db();
    conn.execute_batch("ALTER TABLE analysis_journals DROP COLUMN projection_failure_code")
        .unwrap();
    assert!(initialize_schema_with_origin(&conn, false).is_err());
}
#[test]
fn analysis_journal_same_id_different_original_packet_is_never_rebound() {
    let conn = db();
    let (p, _) = reserve(&conn);
    let mut changed = p.original.clone();
    changed["context"]["requestedSettings"]["temperature"] = json!("0.5");
    let changed = parser::parse(&encoded(&changed).unwrap()).unwrap();
    assert_eq!(
        query_admission(&conn, &changed).err().unwrap().code,
        "analysis_request_conflict"
    );
}

#[test]
fn analysis_journal_critical_prefix_keeps_earlier_version_and_original_later_completion() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let completed = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Original report\r\n中文"}}}),
    );
    let first = page(&conn, &s, "1", 1);
    let task = completed_task(&conn, &completed);
    assert!(
        project(&conn, &projection(&conn, &first, &task, "first-version"))
            .unwrap()
            .receipt
            .is_some()
    );
    let frozen = load_tasks_from_conn(&conn).unwrap()[0]
        .report_versions
        .clone();
    let unavailable = publish(
        &conn,
        &s,
        "publication_unavailable",
        json!({"sourceType":"completed","channels":[{"channel":"reportSections","reason":"unsafe_content"}],"outcome":"analysis_failed","code":"analysis_publication_unavailable","safeAnalysis":{"type":"completed","decision":"REVIEW"}}),
    );
    // An appended critical suffix is not yet part of the acknowledged prefix.
    let before = attachment_current(&conn, &s.journal_id)
        .unwrap()
        .prefix
        .unwrap();
    assert_eq!(before.applied_seq, "2");
    assert!(before.safe_terminal_through_applied && before.projection_completed);
    assert!(before.critical_failure.is_none());
    assert!(before.projection_failure_code.is_none());
    let middle = page(&conn, &s, "2", 1);
    let task = failure_task(&conn, &unavailable, "analysis_publication_unavailable");
    assert!(project(
        &conn,
        &projection(&conn, &middle, &task, "withheld-version")
    )
    .unwrap()
    .receipt
    .is_some());
    let later = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Later original report"}}}),
    );
    let last = page(&conn, &s, "3", 1);
    let fake = completed_task(&conn, &later);
    assert_eq!(
        project(
            &conn,
            &projection(&conn, &last, &fake, "fake-recovery-version")
        )
        .unwrap()
        .rejection
        .unwrap()
        .code,
        "analysis_invalid_request"
    );
    let mut task = failure_task(&conn, &later, "analysis_publication_unavailable");
    task.report_sections = later.payload["event"]["reportSections"].clone();
    assert!(project(
        &conn,
        &projection(&conn, &last, &task, "truthful-later-report")
    )
    .unwrap()
    .receipt
    .is_some());
    assert_eq!(
        load_tasks_from_conn(&conn).unwrap()[0].report_versions,
        frozen
    );
    assert_eq!(page(&conn, &s, "3", 1).rows[0].payload, later.payload);
    let after = attachment_current(&conn, &s.journal_id).unwrap();
    let anchor = after.prefix.unwrap();
    assert_eq!(anchor.critical_failure.unwrap().seq, "3");
    assert!(anchor.safe_terminal_through_applied);
    assert!(!anchor.projection_completed);
    assert_eq!(after.current.task.unwrap().report_versions, frozen);
}

#[test]
fn analysis_journal_projection_cas_rejection_replays_original_and_new_parent_can_win() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let completed = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Report"}}}),
    );
    let p = page(&conn, &s, "1", 1);
    let task = completed_task(&conn, &completed);
    let stale = projection(&conn, &p, &task, "old-parent");
    let mut edit = load_tasks_from_conn(&conn).unwrap().remove(0);
    edit.instrument_name = "Canonical edited name".into();
    task_mutation::execute(
        &conn,
        &ordinary_mutation(&conn, "edit-input", "update", Some(value(&edit).unwrap())),
    )
    .unwrap();
    let failed = project(&conn, &stale).unwrap();
    assert_eq!(failed.rejection.unwrap().code, "analysis_conflict");
    assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "1");
    assert_eq!(
        query_projection(&conn, &stale)
            .unwrap()
            .rejection
            .unwrap()
            .code,
        "analysis_conflict"
    );
    let canonical = completed_task(&conn, &completed);
    let fresh = projection(&conn, &p, &canonical, "new-parent");
    let receipt = project(&conn, &fresh).unwrap().receipt.unwrap();
    assert_eq!(
        query_projection(&conn, &fresh)
            .unwrap()
            .receipt
            .unwrap()
            .digest,
        receipt.digest
    );
    assert_eq!(
        project(&conn, &fresh).unwrap().receipt.unwrap().head,
        receipt.head
    );
    let stored = load_tasks_from_conn(&conn).unwrap().remove(0);
    assert_eq!(
        stored.report_versions[0]["task"]["instrumentName"],
        "Canonical edited name"
    );
    assert_eq!(
        header(&conn, &s.journal_id).unwrap().context["originalTaskSnapshot"]["instrumentName"],
        "Fictional company"
    );
    assert_eq!(stored.report_versions.as_array().unwrap().len(), 1);
}

#[test]
fn analysis_journal_pending_delete_is_durable_refusal_and_complete_delete_purges_body() {
    let conn = db();
    let (_, s) = reserve(&conn);
    let original_binding = header(&conn, &s.journal_id).unwrap().binding;
    let pending = ordinary_mutation(&conn, "delete-pending", "delete", None);
    assert_eq!(
        task_mutation::execute(&conn, &pending).err().unwrap().code,
        "storage_owned"
    );
    assert!(header(&conn, &s.journal_id).is_ok());
    assert_eq!(load_tasks_from_conn(&conn).unwrap().len(), 1);
    reset(&conn, &s);
    let worker = seal_and_clean(&conn, &s, "not_started", Some("analysis_start_failed"));
    let p = page(&conn, &s, "1", 1);
    let task = failure_task(&conn, &worker, "analysis_start_failed");
    assert!(project(
        &conn,
        &projection(&conn, &p, &task, "failed-start-projection")
    )
    .unwrap()
    .receipt
    .is_some());
    let removable = ordinary_mutation(&conn, "delete-complete", "delete", None);
    task_mutation::execute(&conn, &removable).unwrap();
    assert!(load_tasks_from_conn(&conn).unwrap().is_empty());
    assert_eq!(
        header(&conn, &s.journal_id).err().unwrap().code,
        "analysis_journal_body_unavailable"
    );
    assert_eq!(
        conn.query_row("SELECT COUNT(*) FROM analysis_events", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        0
    );
    assert_eq!(
        conn.query_row("SELECT COUNT(*) FROM analysis_controls", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        0
    );
    let row: (Option<String>, String) = conn
        .query_row(
            "SELECT header_json,body_state FROM analysis_journals",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .unwrap();
    assert_eq!(row, (None, "purged".into()));
    // Replaying the previously refused original delete remains refusal.
    assert_eq!(
        task_mutation::execute(&conn, &pending).err().unwrap().code,
        "storage_owned"
    );
    let mut recreated = task;
    recreated.status = "pending".into();
    recreated.error.clear();
    recreated.logs = json!([]);
    task_mutation::execute(
        &conn,
        &ordinary_mutation(
            &conn,
            "recreate-fiction",
            "recreate",
            Some(value(&recreated).unwrap()),
        ),
    )
    .unwrap();
    assert_eq!(load_tasks_from_conn(&conn).unwrap().len(), 1);
    assert_eq!(
        task_mutation::current(&conn).unwrap().heads[0].generation,
        "2"
    );
    assert_eq!(
        read(
            &conn,
            &ReadRequest {
                recovery_protocol_version: 1,
                journal_id: s.journal_id.clone(),
                origin: s.origin.clone(),
                binding: original_binding,
                after_seq: "0".into(),
                through_seq: None,
                limit: 1
            }
        )
        .err()
        .unwrap()
        .code,
        "analysis_journal_body_unavailable"
    );
}

#[test]
fn analysis_journal_purge_is_rolled_back_with_callers_transaction() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let worker = seal_and_clean(&conn, &s, "not_started", Some("analysis_start_failed"));
    let p = page(&conn, &s, "1", 1);
    let task = failure_task(&conn, &worker, "analysis_start_failed");
    project(
        &conn,
        &projection(&conn, &p, &task, "final-before-rollback"),
    )
    .unwrap()
    .receipt
    .unwrap();
    let before = encoded(&header(&conn, &s.journal_id).unwrap()).unwrap();
    {
        let tx = immediate(&conn).unwrap();
        purge_projected_task(&tx, "fiction").unwrap();
        tx.rollback().unwrap();
    }
    assert_eq!(
        encoded(&header(&conn, &s.journal_id).unwrap()).unwrap(),
        before
    );
    assert_eq!(page(&conn, &s, "1", 1).rows[0].payload, worker.payload);
}

#[test]
fn analysis_journal_inventory_failure_records_only_metadata_and_original_query() {
    let conn = db();
    let (p, s) = admission(&conn, "inventory-rejection", "analysis-1");
    let result = reject_admission(&conn, &p, &s, &error("analysis_storage_unavailable")).unwrap();
    assert!(result.receipt.is_none());
    assert_eq!(
        query_admission(&conn, &p).unwrap().rejection.unwrap().code,
        result.rejection.unwrap().code
    );
    assert!(result.current.unwrap().journal.is_none());
    assert!(summaries(&conn).unwrap().is_empty());
    let metadata: String = conn.query_row("SELECT origin_json||binding_json||COALESCE(receipt_json,'')||COALESCE(rejection_json,'') FROM analysis_requests", [], |r| r.get(0)).unwrap();
    assert!(!metadata.contains("fiction-model"));
    assert!(!metadata.contains("originalTaskSnapshot"));
    assert!(!metadata.contains("requestedSettings"));
    assert!(!metadata.contains("11111111-1111-4111-8111-111111111111"));
    let (second, seed) = admission(&conn, "next-valid-reservation", "analysis-2");
    assert!(admit(&conn, &second, &seed).unwrap().receipt.is_some());
}

#[test]
fn analysis_journal_projection_counter_exhaustion_keeps_cursor_and_task_atomic() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let completed = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Report"}}}),
    );
    conn.execute(
        "UPDATE task_store_heads SET revision=?1 WHERE task_id='fiction'",
        [i64::MAX],
    )
    .unwrap();
    let before = value(&load_tasks_from_conn(&conn).unwrap().remove(0)).unwrap();
    let p = page(&conn, &s, "1", 1);
    let proposed = completed_task(&conn, &completed);
    let attempt = projection(&conn, &p, &proposed, "exhausted-revision");
    assert!(project(&conn, &attempt).unwrap().rejection.is_some());
    assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "1");
    assert_eq!(
        value(&load_tasks_from_conn(&conn).unwrap().remove(0)).unwrap(),
        before
    );
    assert_eq!(
        conn.query_row("SELECT COUNT(*) FROM task_report_versions", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        0
    );
    assert!(query_projection(&conn, &attempt)
        .unwrap()
        .rejection
        .is_some());
}

#[test]
fn analysis_journal_seed_identity_cannot_authorize_fabricated_log_content() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let row = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"progress","message":"Original progress","messageType":"info","agent":"market","timestamp":""}}),
    );
    let p = page(&conn, &s, "1", 1);
    let mut task = load_tasks_from_conn(&conn).unwrap().remove(0);
    task.updated_at = row.observed_at.clone();
    task.logs = json!([{"id":row.seed.log_id,"type":"info","message":"Original progress","timestamp":"","agent":"market"}]);
    for (key, replacement) in [
        ("type", "success"),
        ("message", "Fabricated result"),
        ("agent", "invented"),
    ] {
        let mut forged = task.clone();
        forged.logs[0][key] = json!(replacement);
        let id = format!("forged-{key}");
        assert_eq!(
            project(&conn, &projection(&conn, &p, &forged, &id))
                .unwrap()
                .rejection
                .unwrap()
                .code,
            "analysis_invalid_request"
        );
        assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "1");
    }
    project(&conn, &projection(&conn, &p, &task, "original-message"))
        .unwrap()
        .receipt
        .unwrap();
    assert_eq!(load_tasks_from_conn(&conn).unwrap()[0].logs, task.logs);
}

#[test]
fn analysis_journal_stats_projection_accepts_js_number_roundtrip_without_rewriting_journal() {
    for (literal, rendered) in [("1.0", 1), ("1e0", 1), ("0.0", 0), ("-0.0", 0)] {
        let conn = db();
        let (_, s) = reserve(&conn);
        reset(&conn, &s);
        let event: Value = serde_json::from_str(&format!("{{\"event\":{{\"type\":\"completed\",\"reportSections\":{{\"market_report\":\"Report\"}},\"stats\":{{\"llmCalls\":1,\"toolCalls\":0,\"tokensIn\":1,\"tokensOut\":1,\"elapsedSeconds\":{literal}}}}}}}")).unwrap();
        let row = publish(&conn, &s, "analysis", event);
        let original = encoded(&row).unwrap();
        let p = page(&conn, &s, "1", 1);
        let mut task = completed_task(&conn, &row);
        task.stats["elapsedSeconds"] = json!(rendered);
        task.report_versions[0]["stats"]["elapsedSeconds"] = json!(rendered);
        project(&conn, &projection(&conn, &p, &task, "number-roundtrip"))
            .unwrap()
            .receipt
            .unwrap();
        assert_eq!(encoded(&page(&conn, &s, "1", 1).rows[0]).unwrap(), original);
    }
}

#[test]
fn analysis_journal_completion_version_cannot_forge_original_run_identity() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let row = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Report"}}}),
    );
    let p = page(&conn, &s, "1", 1);
    let task = completed_task(&conn, &row);
    let mut forged = task.clone();
    forged.report_versions[0]["runId"] = json!("another-research-run");
    assert_eq!(
        project(&conn, &projection(&conn, &p, &forged, "forged-run-id"))
            .unwrap()
            .rejection
            .unwrap()
            .code,
        "analysis_invalid_request"
    );
    project(&conn, &projection(&conn, &p, &task, "original-run-id"))
        .unwrap()
        .receipt
        .unwrap();
}

#[test]
fn analysis_journal_actual_sql_wire_corpus_serializes_original_publication_and_number_forms() {
    let mut replies = Vec::new();
    for literal in ["1.0", "1e0", "0.0", "-0.0"] {
        let conn = db();
        let (_, s) = reserve(&conn);
        replies.push(value(&page(&conn, &s, "0", 1)).unwrap());
        reset(&conn, &s);
        let event: Value = serde_json::from_str(&format!("{{\"event\":{{\"type\":\"completed\",\"reportSections\":{{\"market_report\":\"Unicode 中\\r\\n原文\",\"news_report\":null}},\"stats\":{{\"llmCalls\":1,\"toolCalls\":0,\"tokensIn\":1,\"tokensOut\":1,\"elapsedSeconds\":{literal}}}}}}}")).unwrap();
        publish(&conn, &s, "analysis", event);
        publish(
            &conn,
            &s,
            "publication_unavailable",
            json!({"sourceType":"completed","channels":[{"channel":"memoryBundle","reason":"unsafe_content"}],"outcome":"optional_unavailable","code":"analysis_publication_unavailable","safeAnalysis":{"type":"completed","reportSections":{"market_report":"Safe sibling original"},"timestamp":""}}),
        );
        publish(
            &conn,
            &s,
            "publication_unavailable",
            json!({"sourceType":null,"channels":[{"channel":"event","reason":"malformed"}],"outcome":"analysis_failed","code":"analysis_publication_unavailable","safeAnalysis":null}),
        );
        publish(
            &conn,
            &s,
            "analysis",
            json!({"event":{"type":"completed","reportSections":{"market_report":"Later preserved original"}}}),
        );
        publish(
            &conn,
            &s,
            "reader_outcome",
            json!({"stream":"stdout","outcome":"eof","code":null}),
        );
        seal_and_clean(&conn, &s, "succeeded", None);
        let reply = page(&conn, &s, "1", 64);
        assert_eq!(reply.rows.len(), 6);
        assert_eq!(reply.summary.sealed_through_seq.as_deref(), Some("7"));
        for row in &reply.rows {
            crate::analysis_recovery::parser::validate_envelope_value(&value(row).unwrap())
                .unwrap();
        }
        replies.push(value(&reply).unwrap());
    }
    let corpus = json!({"producer":"actual-native-sql-read-v1","readReplies":replies});
    // Explicit validation orchestration supplies a fresh owned output. Ordinary
    // test runs still exercise the actual producer without writing artifacts.
    if let Some(path) = std::env::var_os("EVIDENCELOOM_RECOVERY_CORPUS_OUTPUT") {
        use std::io::Write;
        let mut file = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(path)
            .unwrap();
        file.write_all(encoded(&corpus).unwrap().as_bytes())
            .unwrap();
        file.sync_all().unwrap();
    }
}

#[test]
fn analysis_journal_existing_float_stats_version_roundtrips_without_changing_saved_core() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let row = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Original report"},"stats":{"llmCalls":1,"toolCalls":0,"tokensIn":1,"tokensOut":1,"elapsedSeconds":1.0}}}),
    );
    let first = page(&conn, &s, "1", 1);
    let task = completed_task(&conn, &row);
    project(
        &conn,
        &projection(&conn, &first, &task, "original-float-version"),
    )
    .unwrap()
    .receipt
    .unwrap();
    let frozen: String = conn
        .query_row("SELECT snapshot FROM task_report_versions", [], |r| {
            r.get(0)
        })
        .unwrap();
    publish(
        &conn,
        &s,
        "reader_outcome",
        json!({"stream":"stdout","outcome":"eof","code":null}),
    );
    let next = page(&conn, &s, "2", 1);
    let mut roundtrip = load_tasks_from_conn(&conn).unwrap().remove(0);
    roundtrip.updated_at = UTC.into();
    roundtrip.stats["elapsedSeconds"] = json!(1);
    roundtrip.report_versions[0]["stats"]["elapsedSeconds"] = json!(1);
    project(
        &conn,
        &projection(&conn, &next, &roundtrip, "js-roundtrip-existing-version"),
    )
    .unwrap()
    .receipt
    .unwrap();
    let saved: String = conn
        .query_row("SELECT snapshot FROM task_report_versions", [], |r| {
            r.get(0)
        })
        .unwrap();
    assert_eq!(saved, frozen);
    assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "3");
}

#[test]
fn analysis_journal_research_quota_preserves_fixed_failure_reader_worker_and_seal_capacity() {
    let conn = db();
    let (_, s) = reserve(&conn);
    conn.execute(
        "UPDATE analysis_journals SET research_rows=?1,payload_bytes=?2",
        params![RUN_ROWS, RUN_BYTES - TERMINAL_BYTES],
    )
    .unwrap();
    let h = header(&conn, &s.journal_id).unwrap();
    let normal = PublicationDraft {
        journal_id: s.journal_id.clone(),
        origin: s.origin.clone(),
        binding: h.binding.clone(),
        kind: "analysis".into(),
        observed_at: UTC.into(),
        payload: json!({"event":{"type":"progress","message":"Quota fixture"}}),
    };
    assert_eq!(
        append(&conn, &normal).err().unwrap().code,
        "analysis_limit_exceeded"
    );
    let withheld = PublicationDraft {
        kind: "publication_unavailable".into(),
        payload: json!({"sourceType":null,"channels":[{"channel":"event","reason":"limit_exceeded"}],"outcome":"analysis_failed","code":"analysis_publication_unavailable","safeAnalysis":null}),
        ..normal
    };
    assert_eq!(append(&conn, &withheld).unwrap().seq, "2");
    assert_eq!(
        append(&conn, &withheld).err().unwrap().code,
        "analysis_limit_exceeded"
    );
    for stream in ["stdout", "stderr"] {
        publish(
            &conn,
            &s,
            "reader_outcome",
            json!({"stream":stream,"outcome":"eof","code":null}),
        );
    }
    seal_and_clean(&conn, &s, "cancelled", None);
    assert_eq!(
        summary(&conn, &s.journal_id)
            .unwrap()
            .sealed_through_seq
            .as_deref(),
        Some("5")
    );
    assert_eq!(page(&conn, &s, "1", 64).rows.len(), 4);
}

#[test]
fn analysis_journal_ordinary_empty_error_can_be_replaced_by_later_real_completion() {
    let conn = db();
    let (_, s) = reserve(&conn);
    reset(&conn, &s);
    let empty = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{}}}),
    );
    let first = page(&conn, &s, "1", 1);
    let task = failure_task(&conn, &empty, "analysis_empty_result");
    project(&conn, &projection(&conn, &first, &task, "ordinary-empty"))
        .unwrap()
        .receipt
        .unwrap();
    let completed = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Actual later report"}}}),
    );
    let next = page(&conn, &s, "2", 1);
    let task = completed_task(&conn, &completed);
    project(&conn, &projection(&conn, &next, &task, "ordinary-recovery"))
        .unwrap()
        .receipt
        .unwrap();
    let canonical = load_tasks_from_conn(&conn).unwrap().remove(0);
    assert_eq!(canonical.status, "completed");
    assert!(canonical.error.is_empty());
    assert_eq!(canonical.report_versions.as_array().unwrap().len(), 1);
    assert_eq!(
        canonical.logs[0]["message"],
        error("analysis_empty_result").message
    );
}

#[test]
fn analysis_journal_new_native_epoch_marks_unresolved_physical_run_without_adoption() {
    let conn = db();
    let (_, s) = reserve(&conn);
    let before = encoded(&header(&conn, &s.journal_id).unwrap()).unwrap();
    let collection = task_mutation::current(&conn).unwrap().collection;
    interrupt_prior_epochs(&conn, &"b".repeat(64), None).unwrap();
    let cut = bootstrap(&conn).unwrap();
    assert_eq!(cut.journals[0].history_state, "interrupted");
    assert_eq!(cut.journals[0].origin, s.origin);
    assert_eq!(cut.journals[0].latest_seq, "1");
    assert_eq!(cut.journals[0].applied_seq, "0");
    assert_eq!(cut.journals[0].cleanup_state, "pending");
    assert_eq!(
        encoded(&header(&conn, &s.journal_id).unwrap()).unwrap(),
        before
    );
    assert_eq!(
        task_mutation::current(&conn).unwrap().collection,
        collection
    );
    assert_eq!(
        assert_removal_allowed(&conn, None).err().unwrap().code,
        "analysis_busy"
    );
}

#[test]
fn analysis_journal_fresh_run_intent_round_trips_and_binds_admission() {
    let conn = db();
    let mut task = load_tasks_from_conn(&conn).unwrap().remove(0);
    task.analysis_date = "2026-01-03".into();
    task.refresh_data = true;
    task_mutation::execute(
        &conn,
        &ordinary_mutation(
            &conn,
            "queue-with-fresh-data",
            "update",
            Some(value(&task).unwrap()),
        ),
    )
    .unwrap();
    assert!(load_tasks_from_conn(&conn).unwrap()[0].refresh_data);

    let (packet, seed) = admission(&conn, "stale-mode", "analysis-1");
    let mut stale = packet.original;
    stale["context"]["input"]
        .as_object_mut()
        .unwrap()
        .remove("refreshData");
    let stale = parser::parse(&encoded(&stale).unwrap()).unwrap();
    assert_eq!(
        admit(&conn, &stale, &seed).unwrap().rejection.unwrap().code,
        "analysis_conflict"
    );

    let (packet, seed) = admission(&conn, "fresh-run", "analysis-2");
    assert!(admit(&conn, &packet, &seed).unwrap().receipt.is_some());
    let h = header(&conn, &seed.journal_id).unwrap();
    assert_eq!(h.context["input"]["refreshData"], true);
    assert_eq!(h.context["input"]["analysisDate"], "2026-01-03");
    let mut execution = h.context["input"].as_object().unwrap().clone();
    execution.extend(h.context["requestedSettings"].as_object().unwrap().clone());
    let input = parser::execution_input(&encoded(&execution).unwrap()).unwrap();
    assert!(publication::input_matches_context(&input, &h.context).is_ok());
    execution.remove("refreshData");
    assert!(publication::input_matches_context(&Value::Object(execution), &h.context).is_err());
    reset(&conn, &seed);
    assert!(load_tasks_from_conn(&conn).unwrap()[0].refresh_data);
}

#[test]
fn analysis_journal_retires_failed_cleanup_only_after_a_later_system_boot() {
    let conn = db();
    let (_, seed) = reserve(&conn);
    conn.execute("UPDATE tasks SET status='stopped' WHERE id='fiction'", [])
        .unwrap();
    control(
        &conn,
        &seed,
        "stop-fiction",
        "stop",
        None,
        "cleanup_incomplete",
    )
    .receipt
    .unwrap();
    let saved_task = encoded(&load_tasks_from_conn(&conn).unwrap()[0]).unwrap();
    let saved_page = page(&conn, &seed, "0", 64);
    let same_boot = DateTime::parse_from_rfc3339(UTC).unwrap().to_utc();
    let later_boot = same_boot + chrono::Duration::days(1);
    interrupt_prior_epochs(&conn, &seed.origin.runtime_epoch, Some(later_boot)).unwrap();
    assert_eq!(
        summary(&conn, &seed.journal_id).unwrap().history_state,
        "current"
    );
    interrupt_prior_epochs(&conn, &"b".repeat(64), Some(same_boot)).unwrap();
    assert_eq!(
        summary(&conn, &seed.journal_id).unwrap().history_state,
        "interrupted"
    );

    interrupt_prior_epochs(&conn, &"c".repeat(64), Some(later_boot)).unwrap();
    let archived = summary(&conn, &seed.journal_id).unwrap();
    assert_eq!(archived.history_state, "discarded");
    assert_eq!(archived.result_state, "discarded");
    assert_eq!(archived.cleanup_state, "failed");
    assert_eq!(archived.body_state, "available");
    assert_eq!(archived.applied_seq, "0");
    assert_eq!(archived.sealed_through_seq, None);
    assert_eq!(
        encoded(&load_tasks_from_conn(&conn).unwrap()[0]).unwrap(),
        saved_task
    );
    let archived_page = page(&conn, &seed, "0", 64);
    assert_eq!(
        encoded(&archived_page.rows).unwrap(),
        encoded(&saved_page.rows).unwrap()
    );
    assert_eq!(
        encoded(&archived_page.header).unwrap(),
        encoded(&saved_page.header).unwrap()
    );
    assert!(assert_removal_allowed(&conn, None).is_ok());

    interrupt_prior_epochs(&conn, &"d".repeat(64), None).unwrap();
    assert_eq!(
        summary(&conn, &seed.journal_id).unwrap().history_state,
        "discarded"
    );
    assert_eq!(
        check_binding(
            &conn,
            &json!({"journalId":seed.journal_id,"origin":seed.origin}),
            true
        )
        .unwrap_err()
        .code,
        "analysis_stale_origin"
    );
}

#[test]
fn analysis_journal_metadata_duplicates_and_header_mismatch_fail_closed_before_bootstrap() {
    for mode in [
        "origin_duplicate",
        "binding_duplicate",
        "bad_header_digest",
        "valid_header_wrong_origin",
    ] {
        let conn = db();
        let (_, s) = reserve(&conn);
        if mode == "origin_duplicate" || mode == "binding_duplicate" {
            let column = if mode == "origin_duplicate" {
                "origin_json"
            } else {
                "binding_json"
            };
            let raw: String = conn
                .query_row(
                    &format!("SELECT {column} FROM analysis_journals"),
                    [],
                    |r| r.get(0),
                )
                .unwrap();
            let prefix = if mode == "origin_duplicate" {
                format!("{{\"runtimeEpoch\":\"{}\",", "b".repeat(64))
            } else {
                "{\"generation\":\"999\",".into()
            };
            let corrupt = prefix + &raw[1..];
            conn.execute(
                &format!("UPDATE analysis_journals SET {column}=?1"),
                [corrupt],
            )
            .unwrap();
        } else {
            let mut corrupted = value(&header(&conn, &s.journal_id).unwrap()).unwrap();
            if mode == "bad_header_digest" {
                corrupted["headerDigest"] = json!("0".repeat(64));
            } else {
                corrupted["origin"]["runtimeEpoch"] = json!("b".repeat(64));
                corrupted.as_object_mut().unwrap().remove("headerDigest");
                corrupted["headerDigest"] = json!(hash(&corrupted).unwrap());
            }
            conn.execute(
                "UPDATE analysis_journals SET header_json=?1",
                [encoded(&corrupted).unwrap()],
            )
            .unwrap();
        }
        assert!(
            initialize_schema_with_origin(&conn, false).is_err(),
            "{mode}"
        );
        assert!(bootstrap(&conn).is_err(), "{mode}");
        assert!(current(&conn, &s.journal_id).is_err(), "{mode}");
    }
}

#[test]
fn analysis_journal_seal_requires_the_original_validated_last_worker_envelope() {
    for mode in ["duplicate", "bad_digest"] {
        let conn = db();
        let (_, s) = reserve(&conn);
        let worker = publish(
            &conn,
            &s,
            "worker_outcome",
            json!({"outcome":"not_started","code":null}),
        );
        let original = encoded(&worker).unwrap();
        let corrupted = if mode == "duplicate" {
            "{\"kind\":\"worker_outcome\",".to_owned() + &original[1..]
        } else {
            let mut v = value(&worker).unwrap();
            v["payloadDigest"] = json!("0".repeat(64));
            encoded(&v).unwrap()
        };
        conn.execute(
            "UPDATE analysis_events SET envelope_json=?1 WHERE seq=2",
            [corrupted],
        )
        .unwrap();
        let h = header(&conn, &s.journal_id).unwrap();
        assert_eq!(
            seal(
                &conn,
                &SealRecord {
                    journal_id: s.journal_id.clone(),
                    origin: s.origin.clone(),
                    binding: h.binding,
                    worker_outcome: WorkerOutcomePayload {
                        outcome: "not_started".into(),
                        code: None
                    }
                }
            )
            .err()
            .unwrap()
            .code,
            "analysis_journal_corrupt"
        );
        assert!(summary(&conn, &s.journal_id)
            .unwrap()
            .sealed_through_seq
            .is_none());
    }
}

fn legacy_twelve_without_prefix(conn: &Connection) {
    conn.execute_batch(
        "ALTER TABLE analysis_journals DROP COLUMN projection_terminal_observed;
        DELETE FROM schema_migrations WHERE version>=13;
        INSERT OR IGNORE INTO schema_migrations(version) VALUES(12);",
    )
    .unwrap();
}

fn applied_terminal_with_many_rows(conn: &Connection) -> AdmissionSeed {
    let (_, seed) = reserve(conn);
    reset(conn, &seed);
    let completion = publish(
        conn,
        &seed,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{"market_report":"Original migration fixture"}}}),
    );
    for _ in 0..66 {
        publish(
            conn,
            &seed,
            "analysis",
            json!({"event":{"type":"progress"}}),
        );
    }
    let mut cursor = "1".to_owned();
    let mut request = 0;
    while cursor != summary(conn, &seed.journal_id).unwrap().latest_seq {
        let page = page(conn, &seed, &cursor, 64);
        let task = if request == 0 {
            completed_task(conn, &completion)
        } else {
            load_tasks_from_conn(conn).unwrap().remove(0)
        };
        project(
            conn,
            &projection(conn, &page, &task, &format!("migration-page-{request}")),
        )
        .unwrap()
        .receipt
        .unwrap();
        cursor = page.last_seq;
        request += 1;
    }
    assert_eq!(request, 2);
    seed
}

#[test]
fn analysis_journal_schema_thirteen_derives_the_verified_applied_prefix_without_rewriting_history()
{
    let conn = db();
    let seed = applied_terminal_with_many_rows(&conn);
    let before_header = encoded(&header(&conn, &seed.journal_id).unwrap()).unwrap();
    let before_task = encoded(&load_tasks_from_conn(&conn).unwrap()).unwrap();
    let before_row: String = conn
        .query_row(
            "SELECT envelope_json FROM analysis_events WHERE journal_id=?1 AND seq=2",
            [&seed.journal_id],
            |row| row.get(0),
        )
        .unwrap();
    legacy_twelve_without_prefix(&conn);
    initialize_schema_with_origin(&conn, false).unwrap();
    let cut = attachment_current(&conn, &seed.journal_id).unwrap();
    assert!(cut.prefix.unwrap().safe_terminal_through_applied);
    assert_eq!(
        encoded(&header(&conn, &seed.journal_id).unwrap()).unwrap(),
        before_header
    );
    assert_eq!(
        encoded(&load_tasks_from_conn(&conn).unwrap()).unwrap(),
        before_task
    );
    let after_row: String = conn
        .query_row(
            "SELECT envelope_json FROM analysis_events WHERE journal_id=?1 AND seq=2",
            [&seed.journal_id],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(before_row, after_row);
    assert_eq!(
        conn.query_row("SELECT MAX(version) FROM schema_migrations", [], |row| row
            .get::<_, i64>(
            0
        ))
        .unwrap(),
        13
    );
}

#[test]
fn analysis_journal_schema_thirteen_does_not_use_a_future_terminal_or_critical_suffix() {
    let conn = db();
    let (_, seed) = reserve(&conn);
    reset(&conn, &seed);
    publish(
        &conn,
        &seed,
        "analysis",
        json!({"event":{"type":"completed","reportSections":{}}}),
    );
    publish(
        &conn,
        &seed,
        "publication_unavailable",
        json!({"sourceType":"completed","channels":[{"channel":"reportSections","reason":"unsafe_content"}],"outcome":"analysis_failed","code":"analysis_publication_unavailable","safeAnalysis":null}),
    );
    assert!(terminal_observed(&conn, &seed.journal_id).unwrap());
    legacy_twelve_without_prefix(&conn);
    initialize_schema_with_origin(&conn, false).unwrap();
    let anchor = attachment_current(&conn, &seed.journal_id)
        .unwrap()
        .prefix
        .unwrap();
    assert_eq!(anchor.applied_seq, "1");
    assert!(!anchor.safe_terminal_through_applied && !anchor.projection_completed);
    assert!(anchor.critical_failure.is_none() && anchor.projection_failure_code.is_none());
}

#[test]
fn analysis_journal_schema_thirteen_checks_rows_after_a_terminal_and_rolls_back_a_gap() {
    let conn = db();
    let seed = applied_terminal_with_many_rows(&conn);
    legacy_twelve_without_prefix(&conn);
    conn.execute(
        "DELETE FROM analysis_events WHERE journal_id=?1 AND seq=50",
        [&seed.journal_id],
    )
    .unwrap();
    assert!(initialize_schema_with_origin(&conn, false).is_err());
    assert_eq!(
        conn.query_row("SELECT MAX(version) FROM schema_migrations", [], |row| row
            .get::<_, i64>(
            0
        ))
        .unwrap(),
        12
    );
    let has_column: bool = conn.query_row("SELECT EXISTS(SELECT 1 FROM pragma_table_info('analysis_journals') WHERE name='projection_terminal_observed')", [], |row| row.get(0)).unwrap();
    assert!(!has_column);
    assert_eq!(summary(&conn, &seed.journal_id).unwrap().applied_seq, "68");
}

#[test]
fn analysis_journal_schema_thirteen_does_not_repair_a_missing_or_invalid_current_column() {
    let conn = db();
    reserve(&conn);
    conn.execute(
        "UPDATE analysis_journals SET projection_terminal_observed=NULL",
        [],
    )
    .unwrap();
    assert!(initialize_schema_with_origin(&conn, false).is_err());
    conn.execute_batch("ALTER TABLE analysis_journals DROP COLUMN projection_terminal_observed;")
        .unwrap();
    assert!(initialize_schema_with_origin(&conn, false).is_err());
    let has_column: bool = conn.query_row("SELECT EXISTS(SELECT 1 FROM pragma_table_info('analysis_journals') WHERE name='projection_terminal_observed')", [], |row| row.get(0)).unwrap();
    assert!(!has_column);
}

#[test]
fn analysis_journal_schema_thirteen_keeps_an_unavailable_prefix_unknown_and_nonprojectable() {
    let conn = db();
    let (_, seed) = reserve(&conn);
    reset(&conn, &seed);
    legacy_twelve_without_prefix(&conn);
    conn.execute(
        "UPDATE analysis_journals SET body_state='unavailable' WHERE journal_id=?1",
        [&seed.journal_id],
    )
    .unwrap();
    conn.execute(
        "DELETE FROM analysis_events WHERE journal_id=?1",
        [&seed.journal_id],
    )
    .unwrap();
    initialize_schema_with_origin(&conn, false).unwrap();
    let flag: Option<i64> = conn
        .query_row(
            "SELECT projection_terminal_observed FROM analysis_journals WHERE journal_id=?1",
            [&seed.journal_id],
            |row| row.get(0),
        )
        .unwrap();
    assert!(flag.is_none());
    let cut = attachment_current(&conn, &seed.journal_id).unwrap();
    assert!(cut.prefix.is_none() && cut.header.is_none());
    assert_eq!(cut.current.journal.unwrap().body_state, "unavailable");
    assert!(cut.current.task.is_some());
    assert!(assert_removal_allowed(&conn, None).is_err());
}

#[test]
fn analysis_journal_attachment_control_is_the_original_latest_receipt_in_the_same_cut() {
    let conn = db();
    let (_, seed) = reserve(&conn);
    let first = control(
        &conn,
        &seed,
        "control-first",
        "stop",
        None,
        "cleanup_incomplete",
    )
    .receipt
    .unwrap();
    let second = control(
        &conn,
        &seed,
        "control-second",
        "retry_cleanup",
        Some("1"),
        "cleanup_confirmed",
    )
    .receipt
    .unwrap();
    let cut = attachment_current(&conn, &seed.journal_id).unwrap();
    match cut.control {
        ControlReconciliation::Known {
            control_revision,
            receipt,
        } => {
            assert_eq!(control_revision, "2");
            assert_eq!(receipt.request_id, second.request_id);
            assert_ne!(receipt.request_id, first.request_id);
            assert_eq!(receipt.digest, second.digest);
            assert_eq!(receipt.origin, cut.current.journal.as_ref().unwrap().origin);
        }
        _ => panic!("expected original latest control receipt"),
    }
    assert_eq!(cut.prefix.unwrap().head, cut.current.head.unwrap());
    assert_eq!(cut.current.journal.unwrap().control_revision, "2");
}

#[test]
fn analysis_journal_attachment_never_projects_an_original_binding_into_a_copied_collection() {
    let conn = db();
    let (_, seed) = reserve(&conn);
    reset(&conn, &seed);
    let original_header = encoded(&header(&conn, &seed.journal_id).unwrap()).unwrap();
    rotate_for_supported_copy(&conn).unwrap();
    let cut = attachment_current(&conn, &seed.journal_id).unwrap();
    assert!(cut.prefix.is_none());
    assert_eq!(encoded(&cut.header.unwrap()).unwrap(), original_header);
    assert_ne!(
        cut.current.storage.collection,
        cut.current.journal.unwrap().binding.collection
    );
}

#[test]
fn analysis_journal_verified_projection_preserves_running_until_cancelled_in_sql_current_query_and_bootstrap(
) {
    let conn = db();
    let (_, s) = reserve(&conn);
    let accepted = page(&conn, &s, "0", 1);
    let mut task = load_tasks_from_conn(&conn).unwrap().remove(0);
    task.status = "running".into();
    task.updated_at = accepted.rows[0].observed_at.clone();
    let accepted_packet = projection(&conn, &accepted, &task, "verified-running-accepted");
    let accepted_reply = project(&conn, &accepted_packet).unwrap();
    assert!(accepted_reply.rejection.is_none());
    assert_eq!(accepted_reply.receipt.unwrap().through_seq, "1");
    assert_eq!(
        conn.query_row("SELECT status FROM tasks WHERE id='fiction'", [], |row| {
            row.get::<_, String>(0)
        })
        .unwrap(),
        "running"
    );
    assert_eq!(
        accepted_reply.current.unwrap().task.unwrap().status,
        "running"
    );
    assert_eq!(
        query_projection(&conn, &accepted_packet)
            .unwrap()
            .current
            .unwrap()
            .task
            .unwrap()
            .status,
        "running"
    );
    assert_eq!(bootstrap(&conn).unwrap().tasks[0].status, "running");
    assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "1");

    let row = publish(
        &conn,
        &s,
        "analysis",
        json!({"event":{"type":"progress","message":"Verified worker progress","messageType":"info","agent":"market","timestamp":""}}),
    );
    let progress = page(&conn, &s, "1", 1);
    task = load_tasks_from_conn(&conn).unwrap().remove(0);
    task.updated_at = row.observed_at.clone();
    task.logs = json!([{"id":row.seed.log_id,"type":"info","message":"Verified worker progress","timestamp":"","agent":"market"}]);
    let mut forged = task.clone();
    forged.status = "completed".into();
    let forged_packet = projection(&conn, &progress, &forged, "forged-active-completed");
    assert_eq!(
        project(&conn, &forged_packet)
            .unwrap()
            .rejection
            .unwrap()
            .code,
        "analysis_invalid_request"
    );
    assert_eq!(summary(&conn, &s.journal_id).unwrap().applied_seq, "1");
    assert_eq!(load_tasks_from_conn(&conn).unwrap()[0].status, "running");

    let progress_packet = projection(&conn, &progress, &task, "verified-running-progress");
    let progress_reply = project(&conn, &progress_packet).unwrap();
    assert!(progress_reply.rejection.is_none());
    assert_eq!(progress_reply.receipt.unwrap().through_seq, "2");
    assert_eq!(
        conn.query_row("SELECT status FROM tasks WHERE id='fiction'", [], |row| {
            row.get::<_, String>(0)
        })
        .unwrap(),
        "running"
    );
    assert_eq!(
        progress_reply.current.unwrap().task.unwrap().status,
        "running"
    );
    let queried = query_projection(&conn, &progress_packet).unwrap();
    assert!(queried.rejection.is_none());
    assert_eq!(queried.receipt.unwrap().through_seq, "2");
    let canonical = queried.current.unwrap().task.unwrap();
    assert_eq!(canonical.status, "running");
    assert_eq!(canonical.logs, task.logs);
    let boot = bootstrap(&conn).unwrap();
    assert_eq!(boot.tasks[0].status, "running");
    assert_eq!(boot.tasks[0].logs, task.logs);
    assert_eq!(boot.journals[0].applied_seq, "2");
    assert_eq!(boot.journals[0].sealed_through_seq, None);
    assert!(boot.tasks[0].report_versions.as_array().unwrap().is_empty());

    let cancelled_row = seal_and_clean(&conn, &s, "cancelled", None);
    let cancelled = page(&conn, &s, "2", 1);
    task = load_tasks_from_conn(&conn).unwrap().remove(0);
    task.status = "stopped".into();
    task.updated_at = cancelled_row.observed_at.clone();
    let cancelled_packet = projection(&conn, &cancelled, &task, "verified-cancelled-stopped");
    let cancelled_reply = project(&conn, &cancelled_packet).unwrap();
    assert!(cancelled_reply.rejection.is_none());
    assert_eq!(cancelled_reply.receipt.unwrap().through_seq, "3");
    assert_eq!(
        conn.query_row("SELECT status FROM tasks WHERE id='fiction'", [], |row| {
            row.get::<_, String>(0)
        })
        .unwrap(),
        "stopped"
    );
    assert_eq!(
        cancelled_reply.current.unwrap().task.unwrap().status,
        "stopped"
    );
    assert_eq!(
        query_projection(&conn, &cancelled_packet)
            .unwrap()
            .current
            .unwrap()
            .task
            .unwrap()
            .status,
        "stopped"
    );
    let boot = bootstrap(&conn).unwrap();
    assert_eq!(boot.tasks[0].status, "stopped");
    assert_eq!(boot.tasks[0].logs, task.logs);
    assert_eq!(boot.journals[0].applied_seq, "3");
    assert_eq!(boot.journals[0].sealed_through_seq.as_deref(), Some("3"));
    assert_eq!(
        boot.journals[0].worker_outcome.as_deref(),
        Some("cancelled")
    );
    assert_eq!(boot.journals[0].cleanup_state, "confirmed");
    assert_eq!(boot.journals[0].result_state, "projected");
    assert!(boot.tasks[0].report_versions.as_array().unwrap().is_empty());
}

#[test]
fn queue_order_cannot_change_a_reserved_analysis_or_partially_move_its_peer() {
    let conn = db();
    conn.execute(
        "UPDATE tasks SET status='queued',queue_order=1 WHERE id='fiction'",
        [],
    )
    .unwrap();
    let mut peer = serde_json::to_value(load_tasks_from_conn(&conn).unwrap().remove(0)).unwrap();
    peer["id"] = json!("peer");
    peer["queueOrder"] = json!(2);
    let authority = task_mutation::current(&conn).unwrap();
    let create = task_mutation::parse(json!({"protocolVersion":1,"requestId":"queue-peer","operation":"create",
        "collection":authority.collection,"expectedHead":{"taskId":"peer","generation":"0","revision":"0","state":"never_seen"},"task":peer}), &["create"]).unwrap();
    task_mutation::execute(&conn, &create).unwrap();
    // This fixture's admission helper selects the newest task. Reserve before
    // selecting the packet's ordering, then move its unowned peer first.
    let (_, seed) = reserve(&conn);
    let owner_id = seed.origin.task_id;
    let mut heads = task_mutation::current(&conn).unwrap().heads;
    heads.sort_by_key(|head| head.task_id == owner_id);
    let order = task_mutation::parse(
        json!({"protocolVersion":1,"requestId":"owned-order","operation":"reorder",
        "collection":authority.collection,"expectedHeads":heads}),
        &["reorder"],
    )
    .unwrap();
    let before = load_tasks_from_conn(&conn).unwrap();
    assert_eq!(
        task_mutation::execute(&conn, &order).unwrap_err().code,
        "storage_owned"
    );
    let after = load_tasks_from_conn(&conn).unwrap();
    for task in before {
        assert_eq!(
            after
                .iter()
                .find(|row| row.id == task.id)
                .unwrap()
                .queue_order,
            task.queue_order
        );
    }
    assert!(task_mutation::current(&conn)
        .unwrap()
        .heads
        .iter()
        .all(|head| head.revision == "1"));
}
