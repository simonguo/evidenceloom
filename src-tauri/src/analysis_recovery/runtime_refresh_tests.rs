use super::*;

fn controlled_harness() -> (Harness, Arc<ControlledBackend>) {
    let backend = Arc::new(OwnedBackend::new());
    let controlled = Arc::new(ControlledBackend::new(backend.clone()));
    let coordinator = Arc::new(Coordinator::new(Arc::new(Registry::default())));
    coordinator
        .initialize(controlled.clone(), "a".repeat(64))
        .unwrap();
    (
        Harness {
            backend,
            coordinator,
            workers: Arc::new(Mutex::new(Vec::new())),
            gates: Mutex::new(HashMap::new()),
        },
        controlled,
    )
}

fn stopped_projection(harness: &Harness) -> ParsedRecoveryRequest<ProjectionRequest> {
    let receipt = harness.reserve("refresh-original");
    harness.reset(&receipt);
    harness
        .coordinator
        .stop(stop_packet(&receipt, "refresh-stop"), Arc::new(|_| {}))
        .unwrap();
    let page = harness.read(&receipt, "1");
    let current = harness.backend.current(&receipt.journal_id).unwrap();
    assert_eq!(page.summary.cleanup_state, "confirmed");
    assert!(page.summary.sealed_through_seq.is_some());
    let mut task = serde_json::to_value(current.task.unwrap()).unwrap();
    task["status"] = "stopped".into();
    task["updatedAt"] = page.rows.last().unwrap().seed.updated_at.clone().into();
    parser::parse(
        &json!({"recoveryProtocolVersion":1,"requestId":"refresh-final-projection",
        "journalId":receipt.journal_id,"origin":receipt.origin,"binding":receipt.binding,
        "expectedHead":current.head.unwrap(),"expectedAppliedSeq":"1","throughSeq":page.last_seq,
        "rangeDigest":page.range_proof.unwrap().digest,"projection":{"task":task}})
        .to_string(),
    )
    .unwrap()
}

fn pause_next_cut(backend: &ControlledBackend) -> (mpsc::Receiver<()>, mpsc::Sender<()>) {
    let (captured, read) = mpsc::channel();
    let (release, wait) = mpsc::channel();
    *backend.bootstrap_hook.lock().unwrap() = Some(Box::new(move || {
        captured.send(()).unwrap();
        wait.recv_timeout(Duration::from_secs(8))
            .expect("release the owned SQL cut");
    }));
    (read, release)
}

#[test]
fn analysis_recovery_refresh_late_blocked_cut_cannot_reblock_completed_run() {
    let (harness, backend) = controlled_harness();
    let packet = stopped_projection(&harness);
    let (read, release) = pause_next_cut(&backend);
    let refreshing = harness.coordinator.clone();
    let old = thread::spawn(move || refreshing.refresh());
    read.recv_timeout(Duration::from_secs(8)).unwrap();
    let projected = harness.coordinator.project(packet);
    let winning = harness.coordinator.observe();
    release.send(()).unwrap();
    let cut = old.join().unwrap().unwrap();
    assert!(projected.unwrap().receipt.is_some());
    assert_eq!(winning.journal_gate, "ready");
    assert_eq!(harness.coordinator.observe().journal_gate, "ready");
    assert!(harness.coordinator.observe().owner.is_none());
    assert_eq!(
        cut.journals[0].sealed_through_seq.as_ref(),
        Some(&cut.journals[0].applied_seq)
    );
    assert_ne!(
        harness.reserve("refresh-next").origin.run_id,
        cut.journals[0].origin.run_id
    );
}

#[test]
fn analysis_recovery_refresh_late_ready_cut_cannot_erase_new_owner_blocker() {
    let (harness, backend) = controlled_harness();
    let (read, release) = pause_next_cut(&backend);
    let refreshing = harness.coordinator.clone();
    let old = thread::spawn(move || refreshing.refresh());
    read.recv_timeout(Duration::from_secs(8)).unwrap();
    let receipt = harness.reserve("refresh-new-owner");
    release.send(()).unwrap();
    let cut = old.join().unwrap().unwrap();
    let observed = harness.coordinator.observe();
    assert_eq!(observed.journal_gate, "blocked");
    assert_eq!(observed.owner.unwrap().origin, receipt.origin);
    assert!(observed
        .blockers
        .iter()
        .any(|blocker| blocker.journal_id.as_ref() == Some(&receipt.journal_id)));
    assert!(cut
        .journals
        .iter()
        .any(|journal| journal.journal_id == receipt.journal_id));
}

#[test]
fn analysis_recovery_refresh_owner_retirement_and_gate_use_the_same_sql_cut() {
    let (harness, backend) = controlled_harness();
    let packet = stopped_projection(&harness);
    let sql = harness.backend.clone();
    // Commit after bootstrap has read its cut, without publishing a newer runtime observation.
    *backend.bootstrap_hook.lock().unwrap() = Some(Box::new(move || {
        assert!(sql.project(&packet).unwrap().receipt.is_some());
    }));
    let before_projection = harness.coordinator.refresh().unwrap();
    let observed = harness.coordinator.observe();
    assert_ne!(
        before_projection.journals[0].sealed_through_seq.as_ref(),
        Some(&before_projection.journals[0].applied_seq)
    );
    assert_eq!(observed.journal_gate, "blocked");
    assert!(
        observed.owner.is_some(),
        "an older blocked cut cannot retire the original owner using a newer read"
    );
    let after_projection = harness.coordinator.refresh().unwrap();
    assert_eq!(
        after_projection.journals[0].sealed_through_seq.as_ref(),
        Some(&after_projection.journals[0].applied_seq)
    );
    assert_eq!(harness.coordinator.observe().journal_gate, "ready");
    assert!(harness.coordinator.observe().owner.is_none());
}
