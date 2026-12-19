use super::{
  ack_event_file, coingecko_quota_allows, fetch_binance_at, increment_usage_file, load_rule_state,
  month_key, read_rule_state, read_run_status_file, read_trade_keys, read_usage_file,
  record_poll_status, reset_background_files, reset_background_runtime_files,
  reset_state_if_generation_changed, snapshot_monitoring_enabled, write_rule_state,
  write_trade_keys, ALERTS_ROUTE,
  COINGECKO_MONTHLY_LIMIT, EVENTS_FILE, RULE_STATE_FILE, SNAPSHOT_FILE, STATUS_FILE,
  TRADE_STATE_FILE, USAGE_FILE,
};
use crate::background_eval::{
  run_snapshot, run_snapshot_with_state, seed_rule_cache_from_queue, seed_trade_keys_from_queue,
  webview_active, CachedRuleState, MarketRef, Price, QueueEvent, Rule, RuleState, RuleStateCache,
  Snapshot, Trade,
};
use crate::background_files::{clear_events_file, read_events_file, write_atomic};
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

fn temp_dir() -> PathBuf {
  std::env::temp_dir().join(format!(
    "clytrade-background-tests-{}-{}",
    std::process::id(),
    TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
  ))
}

#[test]
fn parses_the_task_eighteen_snapshot_contract() {
  let raw = r#"{
    "version": 1,
    "generatedAt": 1700000000000,
    "locale": "fa",
    "provider": "auto",
    "coingeckoKey": "demo-key",
    "backgroundMonitoring": true,
    "windowsCloseBehavior": "tray",
    "staleMs": 900000,
    "notification": { "title": "ClyTrade alerts", "body": "Background hit" },
    "trades": [{
      "id": "t1",
      "symbol": "BTC",
      "direction": "short",
      "targetPrice": 100.0,
      "stopPrice": 110.0,
      "autoClose": true,
      "binanceSymbol": "BTCUSDT",
      "coingeckoId": null,
      "updatedAt": 11,
      "priceKey": "binance:BTCUSDT"
    }],
    "rules": [{
      "id": "r1",
      "symbol": "BTC",
      "kind": "price",
      "priceMode": "above",
      "level": 100.0,
      "rangeLow": null,
      "rangeHigh": null,
      "percent": null,
      "percentDirection": null,
      "repeat": "cooldown",
      "cooldownMinutes": 60,
      "referencePrice": null,
      "lastPrice": 99.0,
      "armed": true,
      "lastFiredAt": null,
      "binanceSymbol": "BTCUSDT",
      "coingeckoId": null,
      "updatedAt": 12,
      "priceKey": "binance:BTCUSDT"
    }]
  }"#;

  let snapshot: Snapshot = serde_json::from_str(raw).expect("snapshot parses");
  assert_eq!(snapshot.version, 1);
  assert_eq!(snapshot.generated_at, 1_700_000_000_000);
  assert_eq!(snapshot.locale, "fa");
  assert_eq!(snapshot.provider, "auto");
  assert_eq!(snapshot.coingecko_key.as_deref(), Some("demo-key"));
  assert!(snapshot.background_monitoring);
  assert_eq!(snapshot.windows_close_behavior, "tray");
  assert_eq!(snapshot.stale_ms, 900_000);
  assert_eq!(snapshot.notification.title, "ClyTrade alerts");
  assert_eq!(snapshot.notification.body, "Background hit");

  assert_eq!(snapshot.trades.len(), 1);
  let trade = &snapshot.trades[0];
  assert_eq!(trade.direction, "short");
  assert_eq!(trade.target_price, Some(100.0));
  assert_eq!(trade.stop_price, Some(110.0));
  assert!(trade.auto_close);
  assert_eq!(trade.price_key, "binance:BTCUSDT");
  assert_eq!(trade.status, "open");

  assert_eq!(snapshot.rules.len(), 1);
  let rule = &snapshot.rules[0];
  assert_eq!(rule.price_mode.as_deref(), Some("above"));
  assert_eq!(rule.cooldown_minutes, 60);
  assert_eq!(rule.last_price, Some(99.0));
  assert!(rule.armed);
  assert!(rule.enabled);
  assert_eq!(rule.updated_at, 12);
  assert_eq!(rule.price_key, "binance:BTCUSDT");
}

#[test]
fn parses_a_minimal_snapshot_with_safe_defaults() {
  let snapshot: Snapshot = serde_json::from_str("{}").expect("empty object parses");
  assert_eq!(snapshot.version, 2);
  assert_eq!(snapshot.locale, "en");
  assert_eq!(snapshot.provider, "auto");
  assert_eq!(snapshot.windows_close_behavior, "unset");
  assert_eq!(snapshot.stale_ms, 900_000);
  assert!(!snapshot.background_monitoring);
  assert!(snapshot.trades.is_empty());
  assert!(snapshot.rules.is_empty());
}

#[test]
fn missing_event_queue_reads_as_an_empty_array() {
  let directory = temp_dir();
  let path = directory.join("background-events.json");
  assert_eq!(read_events_file(&path), "[]");
}

#[test]
fn corrupt_event_queue_reads_as_an_empty_array() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join("background-events.json");
  std::fs::write(&path, "{not an array").unwrap();
  assert_eq!(read_events_file(&path), "[]");

  std::fs::write(&path, r#"{"events":[]}"#).unwrap();
  assert_eq!(read_events_file(&path), "[]");
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn event_queue_round_trips_as_the_original_array() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join("background-events.json");
  let raw = r#"[{"id":"e1","kind":"level","tradeId":null,"ruleId":"r1","symbol":"BTC","price":101.5,"level":100.0,"targetPrice":null,"stopPrice":null,"direction":"long","at":1700000000000,"provider":"binance"}]"#;
  std::fs::write(&path, raw).unwrap();
  assert_eq!(read_events_file(&path), raw);
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn clearing_the_event_queue_removes_the_file_and_tolerates_a_missing_one() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join("background-events.json");
  std::fs::write(&path, "[]").unwrap();
  clear_events_file(&path).expect("queue clears");
  assert!(!path.exists());
  clear_events_file(&path).expect("missing queue is fine");
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn atomic_write_creates_the_directory_and_replaces_the_file() {
  let directory = temp_dir();
  let path = directory.join("nested").join("background-snapshot.json");
  write_atomic(&path, br#"{"version":1}"#).expect("first write");
  assert_eq!(std::fs::read_to_string(&path).unwrap(), r#"{"version":1}"#);
  write_atomic(&path, br#"{"version":2}"#).expect("second write");
  assert_eq!(std::fs::read_to_string(&path).unwrap(), r#"{"version":2}"#);

  let entries: Vec<String> = std::fs::read_dir(path.parent().unwrap())
    .unwrap()
    .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
    .collect();
  assert_eq!(entries, vec!["background-snapshot.json".to_string()]);
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn queued_events_carry_the_task_eighteen_event_contract() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    trades: vec![Trade {
      id: "t1".to_string(),
      symbol: "BTC".to_string(),
      direction: "short".to_string(),
      status: "open".to_string(),
      target_price: Some(100.0),
      stop_price: Some(110.0),
      auto_close: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      price_key: "binance:BTCUSDT".to_string(),
      ..Trade::default()
    }],
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "ETH".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(50.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      armed: true,
      enabled: true,
      binance_symbol: Some("ETHUSDT".to_string()),
      updated_at: 1,
      price_key: "binance:ETHUSDT".to_string(),
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let mut prices = HashMap::new();
  prices.insert(
    "binance:BTCUSDT".to_string(),
    Price {
      key: "binance:BTCUSDT".to_string(),
      provider: "binance".to_string(),
      price: 95.0,
      fetched_at: 1_000,
      ..Price::default()
    },
  );
  prices.insert(
    "binance:ETHUSDT".to_string(),
    Price {
      key: "binance:ETHUSDT".to_string(),
      provider: "binance".to_string(),
      price: 55.0,
      fetched_at: 1_000,
      ..Price::default()
    },
  );

  let mut cache = RuleStateCache::default();
  let run = run_snapshot(&snapshot, &prices, "[]", 2_000, &mut cache);
  assert_eq!(run.queued.len(), 2);

  let trade_event = run.queued.iter().find(|event| event.kind == "target").unwrap();
  assert_eq!(trade_event.direction, "short");
  assert_eq!(trade_event.binance_symbol.as_deref(), Some("BTCUSDT"));
  assert_eq!(trade_event.coingecko_id, None);
  assert_eq!(trade_event.trade_id.as_deref(), Some("t1"));
  assert_eq!(trade_event.target_price, Some(100.0));
  assert_eq!(trade_event.stop_price, Some(110.0));
  assert_eq!(trade_event.level, Some(100.0));
  assert!(trade_event.id.starts_with("bg:"));
  assert!(trade_event.rule_state.is_none());

  let rule_event = run.queued.iter().find(|event| event.kind == "level").unwrap();
  assert_eq!(rule_event.direction, "long");
  assert_eq!(rule_event.rule_id.as_deref(), Some("r1"));
  assert_eq!(rule_event.target_price, None);
  assert_eq!(rule_event.stop_price, None);
  assert!(rule_event.id.starts_with("bg:"));
  let state = rule_event.rule_state.as_ref().expect("rule state");
  assert!(!state.enabled);
  assert!(state.armed);
  assert_eq!(state.last_price, Some(55.0));
  assert_eq!(state.last_fired_at, Some(2_000));
  assert_eq!(state.reference_price, None);
  assert_eq!(state.rule_updated_at, Some(1));

  let stored: serde_json::Value = serde_json::from_str(&run.queue_json).unwrap();
  let first = &stored[0];
  assert!(first.get("id").and_then(|value| value.as_str()).is_some());
  assert!(first.get("direction").and_then(|value| value.as_str()).is_some());
  assert!(stored[1].get("ruleState").is_some());
  let mut keys: Vec<&str> = first
    .as_object()
    .unwrap()
    .keys()
    .map(String::as_str)
    .collect();
  keys.sort_unstable();
  assert_eq!(
    keys,
    vec![
      "at",
      "binanceSymbol",
      "direction",
      "id",
      "kind",
      "level",
      "price",
      "provider",
      "ruleId",
      "stopPrice",
      "symbol",
      "targetPrice",
      "tradeId"
    ]
  );
}

#[test]
fn two_consecutive_polls_do_not_duplicate_a_trade_hit() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    trades: vec![Trade {
      id: "t1".to_string(),
      symbol: "BTC".to_string(),
      direction: "long".to_string(),
      status: "open".to_string(),
      target_price: Some(100.0),
      stop_price: Some(90.0),
      auto_close: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      price_key: "binance:BTCUSDT".to_string(),
      ..Trade::default()
    }],
    ..Snapshot::default()
  };
  let mut prices = HashMap::new();
  prices.insert(
    "binance:BTCUSDT".to_string(),
    Price {
      key: "binance:BTCUSDT".to_string(),
      provider: "binance".to_string(),
      price: 105.0,
      fetched_at: 1_000,
      ..Price::default()
    },
  );

  let mut cache = RuleStateCache::default();
  let first = run_snapshot(&snapshot, &prices, "[]", 2_000, &mut cache);
  assert_eq!(first.queued.len(), 1);

  let second = run_snapshot(
    &snapshot,
    &prices,
    &first.queue_json,
    2_000 + 5 * 60_000 + 1_000,
    &mut cache,
  );
  assert!(second.queued.is_empty());
  assert_eq!(second.queue_json, first.queue_json);
}


#[test]
fn webview_is_active_only_when_visible_and_not_minimized() {
  assert!(webview_active(true, false));
  assert!(!webview_active(true, true));
  assert!(!webview_active(false, false));
  assert!(!webview_active(false, true));
}

fn queued_rule_event(rule_id: &str, at: i64, state: RuleState) -> QueueEvent {
  QueueEvent {
    id: format!("bg:{at}:level:rule:{rule_id}:100"),
    kind: "level".to_string(),
    rule_id: Some(rule_id.to_string()),
    symbol: "BTC".to_string(),
    price: 105.0,
    level: Some(100.0),
    at,
    provider: "binance".to_string(),
    direction: "long".to_string(),
    rule_state: Some(state),
    ..QueueEvent::default()
  }
}

#[test]
fn queued_rule_state_seeds_the_cache_after_a_restart() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(100.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      armed: true,
      enabled: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let state = RuleState {
    armed: true,
    last_price: Some(105.0),
    last_fired_at: Some(2_000),
    reference_price: None,
    enabled: false,
    rule_updated_at: Some(1),
  };
  let queue = serde_json::to_string(&[queued_rule_event("r1", 2_000, state)]).unwrap();
  let mut cache = RuleStateCache::default();
  seed_rule_cache_from_queue(&mut cache, &snapshot, &queue, &HashMap::new());
  assert!(!cache.is_empty());

  let mut prices = HashMap::new();
  prices.insert(
    "binance:BTCUSDT".to_string(),
    Price {
      key: "binance:BTCUSDT".to_string(),
      provider: "binance".to_string(),
      price: 105.0,
      fetched_at: 2_500,
      ..Price::default()
    },
  );
  let run = run_snapshot(&snapshot, &prices, &queue, 3_000, &mut cache);
  assert!(run.queued.is_empty());
}

#[test]
fn queued_rule_state_is_ignored_when_the_rule_changed_after_the_event() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(100.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      armed: true,
      enabled: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 2_500,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let state = RuleState {
    armed: true,
    last_price: Some(105.0),
    last_fired_at: Some(2_000),
    reference_price: None,
    enabled: false,
    rule_updated_at: Some(1),
  };
  let queue = serde_json::to_string(&[queued_rule_event("r1", 2_000, state)]).unwrap();
  let mut cache = RuleStateCache::default();
  seed_rule_cache_from_queue(&mut cache, &snapshot, &queue, &HashMap::new());
  assert!(cache.is_empty());
}

#[test]
fn persisted_rule_state_wins_over_an_older_queued_event() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(RULE_STATE_FILE);
  let snapshot = Snapshot {
    stale_ms: 900_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(100.0),
      repeat: "cross-back".to_string(),
      cooldown_minutes: 60,
      last_price: Some(90.0),
      armed: true,
      enabled: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let mut saved = RuleStateCache::default();
  saved.states.insert(
    "r1".to_string(),
    CachedRuleState {
      updated_at: 1,
      last_price: Some(95.0),
      armed: true,
      last_fired_at: Some(2_000),
      reference_price: Some(92.0),
      enabled: true,
    },
  );
  write_rule_state(&path, &snapshot, &saved, 3_000).unwrap();

  let older = queued_rule_event(
    "r1",
    2_000,
    RuleState {
      armed: false,
      last_price: Some(105.0),
      last_fired_at: Some(2_000),
      reference_price: Some(110.0),
      enabled: false,
      rule_updated_at: Some(1),
    },
  );
  let at_saved_at = queued_rule_event(
    "r1",
    3_000,
    RuleState {
      armed: false,
      last_price: Some(106.0),
      last_fired_at: Some(3_000),
      reference_price: Some(111.0),
      enabled: false,
      rule_updated_at: Some(1),
    },
  );
  let queue = serde_json::to_string(&[older, at_saved_at]).unwrap();

  let mut cache = RuleStateCache::default();
  let changed = load_rule_state(&path, &snapshot, &mut cache, &queue);
  assert!(!changed);
  let state = cache.states.get("r1").unwrap();
  assert!(state.armed);
  assert_eq!(state.last_price, Some(95.0));
  assert_eq!(state.last_fired_at, Some(2_000));
  assert_eq!(state.reference_price, Some(92.0));
  assert!(state.enabled);

  let newer = queued_rule_event(
    "r1",
    3_001,
    RuleState {
      armed: false,
      last_price: Some(105.0),
      last_fired_at: Some(3_001),
      reference_price: Some(110.0),
      enabled: false,
      rule_updated_at: Some(1),
    },
  );
  let mut next = RuleStateCache::default();
  let changed = load_rule_state(
    &path,
    &snapshot,
    &mut next,
    &serde_json::to_string(&[newer]).unwrap(),
  );
  assert!(changed);
  let next_state = next.states.get("r1").unwrap();
  assert!(!next_state.armed);
  assert!(!next_state.enabled);
  assert_eq!(next_state.last_price, Some(105.0));
  assert_eq!(next_state.last_fired_at, Some(3_001));
  assert_eq!(next_state.reference_price, Some(110.0));
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn queued_rule_state_repairs_a_missing_state_write() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(RULE_STATE_FILE);
  let snapshot = Snapshot {
    stale_ms: 900_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(100.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      last_price: Some(90.0),
      armed: true,
      enabled: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let mut disk = RuleStateCache::default();
  disk.states.insert(
    "r1".to_string(),
    CachedRuleState {
      updated_at: 1,
      last_price: Some(90.0),
      armed: true,
      last_fired_at: None,
      reference_price: None,
      enabled: true,
    },
  );
  write_rule_state(&path, &snapshot, &disk, 1_000).unwrap();

  let queued = queued_rule_event(
    "r1",
    2_000,
    RuleState {
      armed: true,
      last_price: Some(105.0),
      last_fired_at: Some(2_000),
      reference_price: None,
      enabled: false,
      rule_updated_at: Some(1),
    },
  );
  let queue = serde_json::to_string(&[queued]).unwrap();
  let mut cache = RuleStateCache::default();
  assert!(load_rule_state(&path, &snapshot, &mut cache, &queue));
  let state = cache.states.get("r1").unwrap();
  assert_eq!(state.last_price, Some(105.0));
  assert_eq!(state.last_fired_at, Some(2_000));
  assert!(!state.enabled);

  write_rule_state(&path, &snapshot, &cache, 2_000).unwrap();
  let mut reloaded = RuleStateCache::default();
  let saved_at = read_rule_state(&path, &snapshot, &mut reloaded);
  assert_eq!(saved_at.get("r1"), Some(&2_000));
  assert_eq!(reloaded.states.get("r1").unwrap().last_fired_at, Some(2_000));
  assert!(!reloaded.states.get("r1").unwrap().enabled);

  let mut retry = RuleStateCache::default();
  assert!(!load_rule_state(&path, &snapshot, &mut retry, &queue));
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn stale_rule_state_file_does_not_override_a_newer_snapshot() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(RULE_STATE_FILE);
  let snapshot = Snapshot {
    generated_at: 5_000,
    stale_ms: 900_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("crossing".to_string()),
      level: Some(100.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      last_price: Some(105.0),
      armed: true,
      enabled: true,
      last_fired_at: Some(4_000),
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let mut stale = RuleStateCache::default();
  stale.states.insert(
    "r1".to_string(),
    CachedRuleState {
      updated_at: 1,
      last_price: Some(99.0),
      armed: false,
      last_fired_at: Some(1_000),
      reference_price: None,
      enabled: true,
    },
  );
  write_rule_state(&path, &snapshot, &stale, 3_000).unwrap();

  let queued = queued_rule_event(
    "r1",
    2_000,
    RuleState {
      armed: false,
      last_price: Some(99.0),
      last_fired_at: Some(1_000),
      reference_price: None,
      enabled: true,
      rule_updated_at: Some(1),
    },
  );
  let queue = serde_json::to_string(&[queued]).unwrap();
  let mut cache = RuleStateCache::default();
  assert!(!load_rule_state(&path, &snapshot, &mut cache, &queue));
  assert!(cache.is_empty());

  let mut prices = HashMap::new();
  prices.insert(
    "binance:BTCUSDT".to_string(),
    Price {
      key: "binance:BTCUSDT".to_string(),
      provider: "binance".to_string(),
      price: 105.0,
      fetched_at: 6_000,
      ..Price::default()
    },
  );
  let run = run_snapshot(&snapshot, &prices, &queue, 6_000, &mut cache);
  assert!(run.queued.is_empty());
  assert!(run.reviews.is_empty());

  let mut tie_cache = RuleStateCache::default();
  write_rule_state(&path, &snapshot, &stale, 5_000).unwrap();
  let tie_saved = read_rule_state(&path, &snapshot, &mut tie_cache);
  assert_eq!(tie_saved.get("r1"), Some(&5_000));
  assert_eq!(tie_cache.states.get("r1").unwrap().last_price, Some(99.0));
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn queued_rule_state_older_than_the_snapshot_is_ignored() {
  let snapshot = Snapshot {
    generated_at: 3_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(100.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      armed: true,
      enabled: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let old = queued_rule_event(
    "r1",
    2_000,
    RuleState {
      armed: false,
      last_price: Some(99.0),
      last_fired_at: Some(2_000),
      enabled: false,
      rule_updated_at: Some(1),
      ..RuleState::default()
    },
  );
  let fresh = queued_rule_event(
    "r1",
    3_001,
    RuleState {
      armed: true,
      last_price: Some(105.0),
      last_fired_at: Some(3_001),
      enabled: false,
      rule_updated_at: Some(1),
      ..RuleState::default()
    },
  );
  let mut cache = RuleStateCache::default();
  seed_rule_cache_from_queue(
    &mut cache,
    &snapshot,
    &serde_json::to_string(&[old]).unwrap(),
    &HashMap::new(),
  );
  assert!(cache.is_empty());
  seed_rule_cache_from_queue(
    &mut cache,
    &snapshot,
    &serde_json::to_string(&[fresh]).unwrap(),
    &HashMap::new(),
  );
  let state = cache.states.get("r1").unwrap();
  assert_eq!(state.last_fired_at, Some(3_001));
  assert_eq!(state.last_price, Some(105.0));
  assert!(!state.enabled);
}

#[test]
fn queued_trade_events_seed_durable_trade_keys() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    trades: vec![Trade {
      id: "t1".to_string(),
      symbol: "BTC".to_string(),
      direction: "long".to_string(),
      status: "open".to_string(),
      target_price: Some(100.0),
      stop_price: Some(90.0),
      binance_symbol: Some("BTCUSDT".to_string()),
      config_key: "long|100|90".to_string(),
      ..Trade::default()
    }],
    ..Snapshot::default()
  };
  let queue = serde_json::to_string(&[QueueEvent {
    id: "bg:1000:target:trade:t1:100".to_string(),
    kind: "target".to_string(),
    trade_id: Some("t1".to_string()),
    level: Some(100.0),
    at: 1_000,
    ..QueueEvent::default()
  }])
  .unwrap();
  let mut keys = HashSet::new();
  seed_trade_keys_from_queue(&mut keys, &snapshot, &queue);
  assert!(keys.contains("t1|long|100|90|target|100"));
}

#[test]
fn run_snapshot_seeds_durable_trade_keys_from_the_existing_queue() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    trades: vec![Trade {
      id: "t1".to_string(),
      symbol: "BTC".to_string(),
      direction: "long".to_string(),
      status: "open".to_string(),
      target_price: Some(100.0),
      stop_price: Some(90.0),
      binance_symbol: Some("BTCUSDT".to_string()),
      config_key: "long|100|90".to_string(),
      ..Trade::default()
    }],
    ..Snapshot::default()
  };
  let queue = serde_json::to_string(&[QueueEvent {
    id: "bg:1000:target:trade:t1:100".to_string(),
    kind: "target".to_string(),
    trade_id: Some("t1".to_string()),
    level: Some(100.0),
    at: 1_000,
    ..QueueEvent::default()
  }])
  .unwrap();
  let mut prices = HashMap::new();
  prices.insert(
    "binance:BTCUSDT".to_string(),
    Price {
      key: "binance:BTCUSDT".to_string(),
      provider: "binance".to_string(),
      price: 105.0,
      fetched_at: 1_000,
      ..Price::default()
    },
  );
  let mut seen = HashSet::new();
  let run = run_snapshot_with_state(
    &snapshot,
    &prices,
    &queue,
    2_000,
    &mut RuleStateCache::default(),
    &mut seen,
  );
  assert!(run.queued.is_empty());
  assert!(seen.contains("t1|long|100|90|target|100"));
}

#[test]
fn stale_rule_events_do_not_carry_rule_state() {
  let snapshot = Snapshot {
    stale_ms: 900_000,
    rules: vec![Rule {
      id: "r1".to_string(),
      symbol: "BTC".to_string(),
      kind: "price".to_string(),
      price_mode: Some("above".to_string()),
      level: Some(100.0),
      repeat: "once".to_string(),
      cooldown_minutes: 60,
      armed: true,
      enabled: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      updated_at: 1,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let mut prices = HashMap::new();
  prices.insert(
    "binance:BTCUSDT".to_string(),
    Price {
      key: "binance:BTCUSDT".to_string(),
      provider: "binance".to_string(),
      price: 105.0,
      fetched_at: 0,
      ..Price::default()
    },
  );

  let mut cache = RuleStateCache::default();
  let run = run_snapshot(&snapshot, &prices, "[]", 2_000_000, &mut cache);
  assert_eq!(run.queued.len(), 1);
  assert_eq!(run.queued[0].kind, "stale");
  assert!(run.queued[0].rule_state.is_none());
}

#[test]
fn usage_state_persists_and_rolls_over_by_utc_month() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(USAGE_FILE);
  let january = 1_735_689_600_000_i64;
  let february = 1_738_368_000_000_i64;
  assert_eq!(month_key(january), "2025-01");
  assert_eq!(month_key(february), "2025-02");

  let first = increment_usage_file(&path, january, 3).unwrap();
  assert_eq!(first.native_coingecko_requests, 3);
  assert_eq!(read_usage_file(&path, january).native_coingecko_requests, 3);

  let rollover = increment_usage_file(&path, february, 1).unwrap();
  assert_eq!(rollover.month, "2025-02");
  assert_eq!(rollover.native_coingecko_requests, 1);
  assert_eq!(read_usage_file(&path, january).native_coingecko_requests, 0);
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn quota_checks_keyed_combined_usage_and_month_mismatch() {
  let mut snapshot = Snapshot {
    quota: crate::background_eval::Quota {
      month: "2025-01".to_string(),
      web_coingecko_requests: 999,
      limit: COINGECKO_MONTHLY_LIMIT,
    },
    ..Snapshot::default()
  };
  let usage = super::UsageState {
    month: "2025-01".to_string(),
    native_coingecko_requests: 9_000,
  };
  assert!(coingecko_quota_allows(
    &snapshot,
    &usage,
    1_735_689_600_000,
    true,
    1
  ));
  snapshot.quota.web_coingecko_requests = 1_000;
  assert!(!coingecko_quota_allows(
    &snapshot,
    &usage,
    1_735_689_600_000,
    true,
    1
  ));
  assert!(coingecko_quota_allows(
    &snapshot,
    &usage,
    1_735_689_600_000,
    false,
    1
  ));

  snapshot.quota.month = "2024-12".to_string();
  snapshot.quota.web_coingecko_requests = 9_999;
  let fresh_native = super::UsageState {
    month: "2025-01".to_string(),
    native_coingecko_requests: 0,
  };
  assert!(coingecko_quota_allows(
    &snapshot,
    &fresh_native,
    1_735_689_600_000,
    true,
    1
  ));
}

#[test]
fn rule_state_file_is_generation_tagged_and_round_trips() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(RULE_STATE_FILE);
  let snapshot = Snapshot {
    generation: 2,
    rules: vec![Rule {
      id: "r1".to_string(),
      updated_at: 5,
      ..Rule::default()
    }],
    ..Snapshot::default()
  };
  let mut cache = RuleStateCache::default();
  cache.states.insert(
    "r1".to_string(),
    CachedRuleState {
      updated_at: 5,
      last_price: Some(101.5),
      armed: false,
      last_fired_at: Some(2_000),
      reference_price: None,
      enabled: true,
    },
  );
  write_rule_state(&path, &snapshot, &cache, 3_000).unwrap();
  let mut loaded = RuleStateCache::default();
  let saved_at = read_rule_state(&path, &snapshot, &mut loaded);
  assert_eq!(saved_at.get("r1"), Some(&3_000));
  assert_eq!(loaded.states.get("r1").unwrap().last_price, Some(101.5));
  assert_eq!(loaded.states.get("r1").unwrap().last_fired_at, Some(2_000));

  let mut next_generation = snapshot.clone();
  next_generation.generation = 3;
  let mut next_loaded = RuleStateCache::default();
  assert!(read_rule_state(&path, &next_generation, &mut next_loaded).is_empty());
  assert!(next_loaded.is_empty());

  let trade_path = directory.join(TRADE_STATE_FILE);
  std::fs::write(&trade_path, "{}").unwrap();
  reset_state_if_generation_changed(&path, &trade_path, &next_generation);
  assert!(!path.exists());
  assert!(!trade_path.exists());
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn trade_state_file_tracks_generation_and_keys() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(TRADE_STATE_FILE);
  let snapshot = Snapshot {
    generation: 4,
    ..Snapshot::default()
  };
  let mut keys = HashSet::new();
  keys.insert("t1|long|100|90|target|100".to_string());
  write_trade_keys(&path, &snapshot, &keys, 10).unwrap();
  assert_eq!(read_trade_keys(&path, &snapshot), keys);

  let mut other = snapshot.clone();
  other.generation = 5;
  assert!(read_trade_keys(&path, &other).is_empty());
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn reset_clears_queue_state_and_usage_but_ack_preserves_new_ids() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  for name in [
    SNAPSHOT_FILE,
    EVENTS_FILE,
    RULE_STATE_FILE,
    TRADE_STATE_FILE,
    STATUS_FILE,
    USAGE_FILE,
  ] {
    std::fs::write(directory.join(name), "[]").unwrap();
  }
  let events = directory.join(EVENTS_FILE);
  std::fs::write(&events, r#"[{"id":"e1"},{"id":"e2"}]"#).unwrap();
  ack_event_file(&events, &["e1".to_string()]).unwrap();
  assert_eq!(std::fs::read_to_string(&events).unwrap(), r#"[{"id":"e2"}]"#);
  assert_eq!(ALERTS_ROUTE, "/alerts/overview");
  reset_background_files(&directory).unwrap();
  for name in [
    SNAPSHOT_FILE,
    EVENTS_FILE,
    RULE_STATE_FILE,
    TRADE_STATE_FILE,
    STATUS_FILE,
    USAGE_FILE,
  ] {
    assert!(!directory.join(name).exists(), "{name} should be removed");
  }
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn reset_preserving_usage_keeps_usage_file_but_clears_runtime_state() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  for name in [
    SNAPSHOT_FILE,
    EVENTS_FILE,
    RULE_STATE_FILE,
    TRADE_STATE_FILE,
    STATUS_FILE,
    USAGE_FILE,
  ] {
    std::fs::write(directory.join(name), "[]").unwrap();
  }
  reset_background_runtime_files(&directory, true).unwrap();
  for name in [SNAPSHOT_FILE, EVENTS_FILE, RULE_STATE_FILE, TRADE_STATE_FILE, STATUS_FILE] {
    assert!(!directory.join(name).exists(), "{name} should be removed");
  }
  assert_eq!(
    std::fs::read_to_string(directory.join(USAGE_FILE)).unwrap(),
    "[]"
  );
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn binance_batch_isolates_an_invalid_symbol() {
  use std::io::{Read, Write};
  use std::net::TcpListener;
  use std::sync::Arc;
  use std::time::Duration;

  let listener = TcpListener::bind("127.0.0.1:0").unwrap();
  let address = listener.local_addr().unwrap();
  let stop = Arc::new(std::sync::atomic::AtomicBool::new(false));
  let stop_thread = stop.clone();
  let server = std::thread::spawn(move || {
    listener.set_nonblocking(true).unwrap();
    while !stop_thread.load(Ordering::Relaxed) {
      match listener.accept() {
        Ok((mut stream, _)) => {
          let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
          let mut request = String::new();
          let mut buffer = [0u8; 1024];
          loop {
            match stream.read(&mut buffer) {
              Ok(0) => break,
              Ok(count) => {
                request.push_str(&String::from_utf8_lossy(&buffer[..count]));
                if request.contains("\r\n\r\n") {
                  break;
                }
              }
              Err(_) => break,
            }
          }
          let response = if request.contains("BADUSDT") {
            "HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
              .to_string()
          } else {
            let mut rows = Vec::new();
            if request.contains("BTCUSDT") {
              rows.push(r#"{"symbol":"BTCUSDT","price":"101.5"}"#);
            }
            if request.contains("ETHUSDT") {
              rows.push(r#"{"symbol":"ETHUSDT","price":"2"}"#);
            }
            let body = format!("[{}]", rows.join(","));
            format!(
              "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
              body.len(),
              body
            )
          };
          let _ = stream.write_all(response.as_bytes());
          let _ = stream.flush();
        }
        Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
          std::thread::sleep(Duration::from_millis(1));
        }
        Err(_) => break,
      }
    }
  });

  let refs = vec![
    MarketRef {
      key: "binance:BTCUSDT".to_string(),
      symbol: "BTC".to_string(),
      binance_symbol: Some("BTCUSDT".to_string()),
      coingecko_id: None,
    },
    MarketRef {
      key: "binance:BADUSDT".to_string(),
      symbol: "BAD".to_string(),
      binance_symbol: Some("BADUSDT".to_string()),
      coingecko_id: None,
    },
    MarketRef {
      key: "binance:ETHUSDT".to_string(),
      symbol: "ETH".to_string(),
      binance_symbol: Some("ETHUSDT".to_string()),
      coingecko_id: None,
    },
  ];
  let client = reqwest::Client::builder()
    .timeout(Duration::from_secs(5))
    .build()
    .unwrap();
  let base_url = format!("http://{address}/api/v3/ticker/price");
  let result = tauri::async_runtime::block_on(fetch_binance_at(&client, &base_url, &refs));
  stop.store(true, Ordering::Relaxed);
  server.join().unwrap();

  let prices = result.expect("invalid symbol should not poison the batch");
  assert_eq!(
    prices
      .iter()
      .map(|price| price.key.as_str())
      .collect::<Vec<_>>(),
    vec!["binance:BTCUSDT", "binance:ETHUSDT"]
  );
}

#[test]
fn run_status_records_last_run_and_error_and_skips_skipped_polls() {
  let directory = temp_dir();
  std::fs::create_dir_all(&directory).unwrap();
  let path = directory.join(STATUS_FILE);
  record_poll_status(
    &path,
    1_000,
    false,
    &Ok(super::PollSummary {
      ran: false,
      ..super::PollSummary::default()
    }),
  );
  assert!(!path.exists());

  record_poll_status(
    &path,
    2_000,
    true,
    &Ok(super::PollSummary {
      ran: true,
      prices: 1,
      hits: 0,
      queued: 0,
    }),
  );
  let status = read_run_status_file(&path);
  assert_eq!(status.last_run_at, Some(2_000));
  assert_eq!(status.last_run_ok, Some(true));
  assert_eq!(status.last_error, None);

  record_poll_status(&path, 3_000, false, &Err("fetch failed".to_string()));
  let status = read_run_status_file(&path);
  assert_eq!(status.last_run_at, Some(3_000));
  assert_eq!(status.last_run_ok, Some(false));
  assert_eq!(status.last_error.as_deref(), Some("fetch failed"));
  let _ = std::fs::remove_dir_all(directory);
}

#[test]
fn timer_gate_reads_snapshot_monitoring_flag() {
  assert!(!snapshot_monitoring_enabled(None));
  assert!(!snapshot_monitoring_enabled(Some("not json")));
  assert!(!snapshot_monitoring_enabled(Some(
    r#"{"backgroundMonitoring":false}"#
  )));
  assert!(snapshot_monitoring_enabled(Some(
    r#"{"backgroundMonitoring":true}"#
  )));
}

#[test]
fn old_source_timestamp_from_provider_payload_produces_stale_review_without_close() {
  let refs = vec![
    MarketRef {
      key: "binance:BTCUSDT".to_string(),
      symbol: "BTC".to_string(),
      binance_symbol: Some("BTCUSDT".to_string()),
      coingecko_id: None,
    },
  ];
  let prices = crate::background_eval::parse_binance_prices(
    r#"[{"symbol":"BTCUSDT","lastPrice":"105","closeTime":1000}]"#,
    &refs,
    2_000_000,
  );
  let mut map = HashMap::new();
  for price in prices {
    map.insert(price.key.clone(), price);
  }
  let snapshot = Snapshot {
    stale_ms: 900_000,
    trades: vec![Trade {
      id: "t1".to_string(),
      symbol: "BTC".to_string(),
      direction: "long".to_string(),
      status: "open".to_string(),
      target_price: Some(100.0),
      stop_price: Some(90.0),
      auto_close: true,
      binance_symbol: Some("BTCUSDT".to_string()),
      ..Trade::default()
    }],
    ..Snapshot::default()
  };
  let run = run_snapshot(&snapshot, &map, "[]", 2_000_000, &mut RuleStateCache::default());
  assert!(run.events.is_empty());
  assert_eq!(run.reviews.len(), 1);
  assert_eq!(run.reviews[0].kind, "stale");
  assert_eq!(run.queued.len(), 1);
  assert_eq!(run.queued[0].kind, "stale");
  assert_eq!(run.queued[0].level, None);
}
