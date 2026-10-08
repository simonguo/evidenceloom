use super::*;

fn seed_queue(conn: &Connection) {
    for (index, id) in ["a", "b"].iter().enumerate() {
        let mut body = task(id);
        body["status"] = json!("queued");
        body["queueOrder"] = json!(index + 1);
        body["queuedAt"] = json!("2026-01-02T00:00:00Z");
        body["reportSections"] = json!({"market_report":"Retained fictional research"});
        execute(
            conn,
            &packet(request(
                conn,
                &format!("seed-{id}"),
                "create",
                Some(&absent(id)),
                Some(body),
            )),
        )
        .unwrap();
    }
}

fn ordering(conn: &Connection) -> Packet {
    packet(
        json!({"protocolVersion":1,"requestId":"owned-reorder","collection":current(conn).unwrap().collection,
        "operation":"reorder","expectedHeads":[head(conn,"b"),head(conn,"a")]}),
    )
}

fn positions(conn: &Connection) -> Vec<(String, Option<i64>)> {
    let mut rows: Vec<_> = load_tasks_from_conn(conn)
        .unwrap()
        .into_iter()
        .map(|task| (task.id, task.queue_order))
        .collect();
    rows.sort();
    rows
}

#[test]
fn queue_order_commits_heads_and_receipt_together_without_rewriting_reports() {
    let conn = db(true);
    seed_queue(&conn);
    let before = load_tasks_from_conn(&conn).unwrap();
    let packet = ordering(&conn);
    let receipt = execute(&conn, &packet).unwrap().receipt;
    assert_eq!(
        positions(&conn),
        vec![("a".into(), Some(2)), ("b".into(), Some(1))]
    );
    for task in before {
        let saved = load_tasks_from_conn(&conn)
            .unwrap()
            .into_iter()
            .find(|row| row.id == task.id)
            .unwrap();
        assert_eq!(saved.report_sections, task.report_sections);
        assert_eq!(saved.report_versions, task.report_versions);
        assert_eq!(saved.updated_at, task.updated_at);
        assert_eq!(head(&conn, &task.id).revision, "2");
    }
    assert_eq!(
        query(&conn, &packet).unwrap().receipt.unwrap().digest,
        receipt.digest
    );
    assert_eq!(
        execute(&conn, &packet).unwrap().receipt.digest,
        receipt.digest
    );
    assert_eq!(head(&conn, "a").revision, "2");
}

#[test]
fn queue_order_rolls_back_the_first_position_when_the_second_write_fails() {
    let directory = fixture_directory("queue-rollback");
    let path = directory.join("queue.db");
    let conn = file_database(&path, true);
    seed_queue(&conn);
    let packet = ordering(&conn);
    conn.execute_batch("CREATE TRIGGER reject_second BEFORE UPDATE OF queue_order ON tasks WHEN NEW.id='a' BEGIN SELECT RAISE(ABORT,'owned second position failure'); END;").unwrap();
    assert!(execute(&conn, &packet).is_err());
    drop(conn);
    let conn = file_database(&path, false);
    assert_eq!(
        positions(&conn),
        vec![("a".into(), Some(1)), ("b".into(), Some(2))]
    );
    assert_eq!(head(&conn, "a").revision, "1");
    assert_eq!(head(&conn, "b").revision, "1");
    let reply = query(&conn, &packet).unwrap();
    assert!(reply.receipt.is_none());
    assert!(reply.rejection.is_some());
    conn.execute_batch("DROP TRIGGER reject_second").unwrap();
    assert!(execute(&conn, &packet).is_err());
    assert_eq!(
        positions(&conn),
        vec![("a".into(), Some(1)), ("b".into(), Some(2))]
    );
}

#[test]
fn queue_order_rejects_stale_or_nonqueued_members_without_partial_changes() {
    for stale in [false, true] {
        let conn = db(true);
        seed_queue(&conn);
        let packet = ordering(&conn);
        if stale {
            conn.execute(
                "UPDATE task_store_heads SET revision=2 WHERE task_id='a'",
                [],
            )
            .unwrap();
        } else {
            conn.execute("UPDATE tasks SET status='idle' WHERE id='a'", [])
                .unwrap();
        }
        assert_eq!(
            execute(&conn, &packet).unwrap_err().code,
            "storage_conflict"
        );
        assert_eq!(
            positions(&conn),
            vec![("a".into(), Some(1)), ("b".into(), Some(2))]
        );
        assert_eq!(head(&conn, "b").revision, "1");
    }
}

#[test]
fn queue_order_rejects_invalid_packets() {
    let conn = db(true);
    seed_queue(&conn);
    let base = json!({"protocolVersion":1,"requestId":"invalid-reorder","collection":current(&conn).unwrap().collection,
        "operation":"reorder","expectedHeads":[head(&conn,"b"),head(&conn,"a")]});
    for heads in [
        json!([]),
        json!([head(&conn, "a"), head(&conn, "a")]),
        json!([absent("missing")]),
    ] {
        let mut value = base.clone();
        value["expectedHeads"] = heads;
        assert!(parse(value, &["reorder"]).is_err());
    }
    let mut extra = base;
    extra["tasks"] = json!([]);
    assert!(parse(extra, &["reorder"]).is_err());
}

#[test]
#[ignore = "subprocess crash fixture invoked by queue_order_survives_process_exit"]
fn queue_order_crash_child() {
    let path = std::env::var_os("EVIDENCELOOM_QUEUE_CRASH_DB").expect("owned fixture database");
    let conn = Connection::open(path).unwrap();
    let packet = ordering(&conn);
    if std::env::var("EVIDENCELOOM_QUEUE_CRASH_STAGE").unwrap() == "committed" {
        execute(&conn, &packet).unwrap();
    } else {
        let tx = immediate(&conn).unwrap();
        bind(&tx, &packet).unwrap();
        let heads = effects(&tx, &packet).unwrap();
        commit_receipt(&tx, &packet, heads).unwrap();
        // Exit before commit without unwinding or running connection destructors.
        std::process::exit(73);
    }
    std::process::exit(73);
}

#[test]
fn queue_order_survives_process_exit() {
    for committed in [false, true] {
        let directory = fixture_directory("queue-crash");
        let path = directory.join("queue.db");
        let conn = file_database(&path, true);
        conn.execute_batch("PRAGMA journal_mode=WAL;").unwrap();
        seed_queue(&conn);
        let packet = ordering(&conn);
        drop(conn);
        let status = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "storage::task_mutation::tests::queue_tests::queue_order_crash_child",
                "--ignored",
            ])
            .env("EVIDENCELOOM_QUEUE_CRASH_DB", &path)
            .env(
                "EVIDENCELOOM_QUEUE_CRASH_STAGE",
                if committed {
                    "committed"
                } else {
                    "uncommitted"
                },
            )
            .status()
            .unwrap();
        assert_eq!(status.code(), Some(73));
        let conn = file_database(&path, false);
        let expected = if committed {
            vec![("a".into(), Some(2)), ("b".into(), Some(1))]
        } else {
            vec![("a".into(), Some(1)), ("b".into(), Some(2))]
        };
        assert_eq!(positions(&conn), expected);
        assert_eq!(head(&conn, "a").revision, if committed { "2" } else { "1" });
        assert_eq!(head(&conn, "b").revision, if committed { "2" } else { "1" });
        assert_eq!(query(&conn, &packet).unwrap().receipt.is_some(), committed);
        execute(&conn, &packet).unwrap();
        assert_eq!(
            positions(&conn),
            vec![("a".into(), Some(2)), ("b".into(), Some(1))]
        );
        assert_eq!(head(&conn, "a").revision, "2");
    }
}
