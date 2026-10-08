//! Bound actual read duration separately from watchdog scheduling delay.
use std::{
    io,
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};

const READ_DEADLINE: Duration = Duration::from_secs(2);
pub(super) const LOSS_DEADLINE: Duration = Duration::from_secs(10);

struct Completed {
    counter: Option<u64>,
    at: Instant,
}

pub(super) struct Read {
    started: Instant,
    handle: JoinHandle<Completed>,
}

pub(super) enum Poll {
    Pending,
    Ready { counter: Option<u64>, at: Instant },
    Failed,
}

impl Read {
    pub(super) fn spawn(read: impl FnOnce() -> Option<u64> + Send + 'static) -> io::Result<Self> {
        let started = Instant::now();
        let handle = thread::Builder::new()
            .name("acceptance-native-heartbeat-read".into())
            .spawn(move || {
                let counter = read();
                Completed {
                    counter,
                    at: Instant::now(),
                }
            })?;
        Ok(Self { started, handle })
    }

    pub(super) fn is_finished(&self) -> bool {
        self.handle.is_finished()
    }

    pub(super) fn join(self) -> bool {
        self.handle.join().is_ok()
    }
}

pub(super) fn poll(slot: &mut Option<Read>, now: Instant) -> Poll {
    let Some(read) = slot.as_ref() else {
        return Poll::Pending;
    };
    if read.is_finished() {
        let read = slot.take().expect("owned finished heartbeat read");
        return match read.handle.join() {
            Ok(completed)
                if completed.at.saturating_duration_since(read.started) < READ_DEADLINE
                    && now.saturating_duration_since(completed.at) < LOSS_DEADLINE =>
            {
                Poll::Ready {
                    counter: completed.counter,
                    at: completed.at,
                }
            }
            _ => Poll::Failed,
        };
    }
    if now.saturating_duration_since(read.started) >= READ_DEADLINE {
        // Retain the original unfinished handle for final cleanup, including
        // when it finishes immediately after this observation.
        Poll::Failed
    } else {
        Poll::Pending
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;

    fn await_finished(read: &Read) {
        let deadline = Instant::now() + Duration::from_secs(2);
        while !read.is_finished() && Instant::now() < deadline {
            thread::yield_now();
        }
        assert!(read.is_finished(), "heartbeat test worker did not finish");
    }

    fn completed(started: Instant, at: Instant, counter: Option<u64>) -> Option<Read> {
        let read = Read {
            started,
            handle: thread::spawn(move || Completed { counter, at }),
        };
        await_finished(&read);
        Some(read)
    }

    #[test]
    fn timely_actual_read_survives_late_watchdog_observation() {
        let read = Read::spawn(|| Some(7)).unwrap();
        await_finished(&read);
        let observed = read.started + Duration::from_secs(3);
        let mut slot = Some(read);
        let Poll::Ready { counter, at } = poll(&mut slot, observed) else {
            panic!("watchdog scheduling delay was counted as read duration");
        };
        assert_eq!(counter, Some(7));
        assert!(at < observed);
        assert!(slot.is_none()); // The actual finished handle was joined.
    }

    #[test]
    fn completion_at_or_after_read_deadline_is_rejected_even_when_joinable() {
        let start = Instant::now();
        for duration in [READ_DEADLINE, READ_DEADLINE + Duration::from_millis(1)] {
            let mut slot = completed(start, start + duration, Some(7));
            assert!(matches!(
                poll(&mut slot, start + Duration::from_secs(3)),
                Poll::Failed
            ));
            assert!(slot.is_none());
        }
    }

    #[test]
    fn stale_completion_cannot_become_a_fresh_heartbeat_on_observation() {
        let start = Instant::now();
        let finished = start + Duration::from_millis(10);
        let mut slot = completed(start, finished, Some(7));
        assert!(matches!(
            poll(&mut slot, finished + LOSS_DEADLINE),
            Poll::Failed
        ));
        assert!(slot.is_none());
    }

    #[test]
    fn fresh_completion_keeps_its_original_time_and_optional_counter() {
        let start = Instant::now();
        let finished = start + READ_DEADLINE - Duration::from_nanos(1);
        for value in [Some(7), None] {
            let mut slot = completed(start, finished, value);
            let Poll::Ready { counter, at } = poll(&mut slot, finished + Duration::from_secs(3))
            else {
                panic!("expected completed read")
            };
            assert_eq!(counter, value);
            assert_eq!(at, finished);
        }
    }

    #[test]
    fn overdue_unfinished_read_stays_owned_until_actual_join() {
        let (release, waiting) = mpsc::channel::<()>();
        let read = Read::spawn(move || {
            let _ = waiting.recv();
            Some(7)
        })
        .unwrap();
        let started = read.started;
        let mut slot = Some(read);
        assert!(matches!(
            poll(&mut slot, started + READ_DEADLINE - Duration::from_nanos(1)),
            Poll::Pending
        ));
        assert!(matches!(
            poll(&mut slot, started + READ_DEADLINE),
            Poll::Failed
        ));
        assert!(slot.is_some());
        drop(release);
        let read = slot.take().unwrap();
        await_finished(&read);
        assert!(read.join());
    }

    #[test]
    fn reader_panic_is_a_failure_not_an_absent_heartbeat() {
        let read = Read::spawn(|| panic!("owned heartbeat failure fixture")).unwrap();
        await_finished(&read);
        let mut slot = Some(read);
        assert!(matches!(poll(&mut slot, Instant::now()), Poll::Failed));
        assert!(slot.is_none());
    }
}
