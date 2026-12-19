use crate::background_eval::{
  market_refs, parse_binance_prices, parse_coingecko_prices, provider_candidates,
  run_snapshot_with_state, seed_rule_cache_from_queue, uncovered_refs, webview_active,
  CachedRuleState, MarketRef, NotificationPayload, Price, RuleStateCache, Snapshot,
};
use crate::background_files::{clear_events_file, read_events_file, write_atomic};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_notification::{NotificationExt, PermissionState};

pub const SNAPSHOT_FILE: &str = "background-snapshot.json";
pub const EVENTS_FILE: &str = "background-events.json";
pub const RULE_STATE_FILE: &str = "background-rule-state.json";
pub const TRADE_STATE_FILE: &str = "background-trade-state.json";
pub const USAGE_FILE: &str = "background-usage.json";
pub const STATUS_FILE: &str = "background-status.json";
pub const COINGECKO_MONTHLY_LIMIT: u64 = 10_000;
pub const ALERTS_ROUTE: &str = "/alerts/overview";

const POLL_INTERVAL: Duration = Duration::from_secs(5 * 60);
const HTTP_TIMEOUT: Duration = Duration::from_secs(15);
const BINANCE_URL: &str = "https://api.binance.com/api/v3/ticker/24hr";
const COINGECKO_URL: &str = "https://api.coingecko.com/api/v3/simple/price";

static BACKGROUND_LOCK: Mutex<()> = Mutex::new(());

fn now_ms() -> i64 {
  SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .map(|duration| duration.as_millis() as i64)
    .unwrap_or(0)
}

fn month_key(now_ms: i64) -> String {
  let days = now_ms.div_euclid(86_400_000);
  let z = days + 719_468;
  let era = (if z >= 0 { z } else { z - 146_096 }) / 146_097;
  let doe = z - era * 146_097;
  let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
  let year = yoe + era * 400;
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
  let mp = (5 * doy + 2) / 153;
  let month = if mp < 10 { mp + 3 } else { mp - 9 };
  let year = if month <= 2 { year + 1 } else { year };
  format!("{year:04}-{month:02}")
}

fn main_window_active(app: &AppHandle) -> bool {
  app.get_webview_window("main").is_some_and(|window| {
    let visible = window.is_visible().unwrap_or(false);
    let minimized = window.is_minimized().unwrap_or(false);
    webview_active(visible, minimized)
  })
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct PollSummary {
  pub ran: bool,
  pub prices: usize,
  pub hits: usize,
  pub queued: usize,
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
  app.path().app_data_dir().map_err(|error| error.to_string())
}

fn snapshot_path(app: &AppHandle) -> Result<PathBuf, String> {
  Ok(app_data_dir(app)?.join(SNAPSHOT_FILE))
}

fn events_path(app: &AppHandle) -> Result<PathBuf, String> {
  Ok(app_data_dir(app)?.join(EVENTS_FILE))
}

fn rule_state_path(app: &AppHandle) -> Result<PathBuf, String> {
  Ok(app_data_dir(app)?.join(RULE_STATE_FILE))
}

fn trade_state_path(app: &AppHandle) -> Result<PathBuf, String> {
  Ok(app_data_dir(app)?.join(TRADE_STATE_FILE))
}

fn usage_path(app: &AppHandle) -> Result<PathBuf, String> {
  Ok(app_data_dir(app)?.join(USAGE_FILE))
}

fn status_path(app: &AppHandle) -> Result<PathBuf, String> {
  Ok(app_data_dir(app)?.join(STATUS_FILE))
}

fn default_generation() -> i64 {
  1
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredRuleState {
  #[serde(default)]
  updated_at: i64,
  #[serde(default)]
  last_price: Option<f64>,
  #[serde(default)]
  armed: bool,
  #[serde(default)]
  last_fired_at: Option<i64>,
  #[serde(default)]
  reference_price: Option<f64>,
  #[serde(default)]
  enabled: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RuleStateFile {
  #[serde(default)]
  version: u32,
  #[serde(default = "default_generation")]
  generation: i64,
  #[serde(default)]
  saved_at: i64,
  #[serde(default)]
  rules: HashMap<String, StoredRuleState>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TradeStateFile {
  #[serde(default)]
  version: u32,
  #[serde(default = "default_generation")]
  generation: i64,
  #[serde(default)]
  saved_at: i64,
  #[serde(default)]
  keys: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UsageState {
  #[serde(default)]
  month: String,
  #[serde(default)]
  native_coingecko_requests: u64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct RunStatusFile {
  #[serde(default)]
  version: u32,
  #[serde(default)]
  last_run_at: Option<i64>,
  #[serde(default)]
  last_run_ok: Option<bool>,
  #[serde(default)]
  last_error: Option<String>,
}

fn read_run_status_file(path: &Path) -> RunStatusFile {
  std::fs::read_to_string(path)
    .ok()
    .and_then(|raw| serde_json::from_str::<RunStatusFile>(&raw).ok())
    .unwrap_or_default()
}

fn write_run_status_file(path: &Path, status: &RunStatusFile) -> Result<(), String> {
  let serialized = serde_json::to_string(status).map_err(|error| error.to_string())?;
  write_atomic(path, serialized.as_bytes())
}

fn record_poll_status(path: &Path, now: i64, ran: bool, outcome: &Result<PollSummary, String>) {
  let (ok, error) = match outcome {
    Ok(_) if !ran => return,
    Ok(_) => (true, None),
    Err(error) => (false, Some(error.chars().take(500).collect())),
  };
  let status = RunStatusFile {
    version: 1,
    last_run_at: Some(now),
    last_run_ok: Some(ok),
    last_error: error,
  };
  if let Err(write_error) = write_run_status_file(path, &status) {
    eprintln!("background status write failed: {write_error}");
  }
}

fn read_usage_file(path: &Path, now: i64) -> UsageState {
  let month = month_key(now);
  let Ok(raw) = std::fs::read_to_string(path) else {
    return UsageState {
      month,
      native_coingecko_requests: 0,
    };
  };
  let Ok(parsed) = serde_json::from_str::<UsageState>(&raw) else {
    return UsageState {
      month,
      native_coingecko_requests: 0,
    };
  };
  if parsed.month != month {
    return UsageState {
      month,
      native_coingecko_requests: 0,
    };
  }
  UsageState {
    month,
    native_coingecko_requests: parsed.native_coingecko_requests,
  }
}

fn write_usage_file(path: &Path, usage: &UsageState) -> Result<(), String> {
  let serialized = serde_json::to_string(usage).map_err(|error| error.to_string())?;
  write_atomic(path, serialized.as_bytes())
}

fn increment_usage_file(path: &Path, now: i64, count: u64) -> Result<UsageState, String> {
  let mut usage = read_usage_file(path, now);
  usage.native_coingecko_requests = usage.native_coingecko_requests.saturating_add(count);
  write_usage_file(path, &usage)?;
  Ok(usage)
}

fn coingecko_quota_allows(
  snapshot: &Snapshot,
  usage: &UsageState,
  now: i64,
  keyed: bool,
  planned: u64,
) -> bool {
  if !keyed {
    return true;
  }
  let current_month = month_key(now);
  let web = if snapshot.quota.month == current_month {
    snapshot.quota.web_coingecko_requests
  } else {
    0
  };
  let native = if usage.month == current_month {
    usage.native_coingecko_requests
  } else {
    0
  };
  let limit = if snapshot.quota.limit > 0 {
    snapshot.quota.limit
  } else {
    COINGECKO_MONTHLY_LIMIT
  };
  web.saturating_add(native).saturating_add(planned) <= limit
}

fn read_rule_state(
  path: &Path,
  snapshot: &Snapshot,
  cache: &mut RuleStateCache,
) -> HashMap<String, i64> {
  let Ok(raw) = std::fs::read_to_string(path) else {
    return HashMap::new();
  };
  let Ok(file) = serde_json::from_str::<RuleStateFile>(&raw) else {
    return HashMap::new();
  };
  if file.generation != snapshot.generation || file.saved_at < snapshot.generated_at {
    return HashMap::new();
  }
  let mut applied = HashMap::new();
  for rule in &snapshot.rules {
    let Some(stored) = file.rules.get(&rule.id) else {
      continue;
    };
    if stored.updated_at != rule.updated_at {
      continue;
    }
    cache.states.insert(
      rule.id.clone(),
      CachedRuleState {
        updated_at: stored.updated_at,
        last_price: stored.last_price,
        armed: stored.armed,
        last_fired_at: stored.last_fired_at,
        reference_price: stored.reference_price,
        enabled: stored.enabled,
      },
    );
    applied.insert(rule.id.clone(), file.saved_at);
  }
  applied
}

fn load_rule_state(
  path: &Path,
  snapshot: &Snapshot,
  cache: &mut RuleStateCache,
  existing_queue: &str,
) -> bool {
  let mut loaded = RuleStateCache::default();
  let saved_at_by_rule = read_rule_state(path, snapshot, &mut loaded);
  cache.states = loaded.states;
  let loaded_states = cache.states.clone();
  seed_rule_cache_from_queue(cache, snapshot, existing_queue, &saved_at_by_rule);
  cache.states != loaded_states
}

fn write_rule_state(
  path: &Path,
  snapshot: &Snapshot,
  cache: &RuleStateCache,
  saved_at: i64,
) -> Result<(), String> {
  let mut rules = HashMap::new();
  for rule in &snapshot.rules {
    let Some(state) = cache.states.get(&rule.id) else {
      continue;
    };
    if state.updated_at != rule.updated_at {
      continue;
    }
    rules.insert(
      rule.id.clone(),
      StoredRuleState {
        updated_at: state.updated_at,
        last_price: state.last_price,
        armed: state.armed,
        last_fired_at: state.last_fired_at,
        reference_price: state.reference_price,
        enabled: state.enabled,
      },
    );
  }
  let file = RuleStateFile {
    version: 2,
    generation: snapshot.generation,
    saved_at,
    rules,
  };
  let serialized = serde_json::to_string(&file).map_err(|error| error.to_string())?;
  write_atomic(path, serialized.as_bytes())
}

fn read_trade_keys(path: &Path, snapshot: &Snapshot) -> HashSet<String> {
  let Ok(raw) = std::fs::read_to_string(path) else {
    return HashSet::new();
  };
  let Ok(file) = serde_json::from_str::<TradeStateFile>(&raw) else {
    return HashSet::new();
  };
  if file.generation != snapshot.generation {
    return HashSet::new();
  }
  file.keys.into_iter().collect()
}

fn write_trade_keys(
  path: &Path,
  snapshot: &Snapshot,
  keys: &HashSet<String>,
  saved_at: i64,
) -> Result<(), String> {
  let mut list: Vec<String> = keys.iter().cloned().collect();
  list.sort();
  let file = TradeStateFile {
    version: 1,
    generation: snapshot.generation,
    saved_at,
    keys: list,
  };
  let serialized = serde_json::to_string(&file).map_err(|error| error.to_string())?;
  write_atomic(path, serialized.as_bytes())
}

fn reset_state_if_generation_changed(
  rule_path: &Path,
  trade_path: &Path,
  snapshot: &Snapshot,
) {
  for path in [rule_path, trade_path] {
    let Ok(raw) = std::fs::read_to_string(path) else {
      continue;
    };
    let generation = serde_json::from_str::<serde_json::Value>(&raw)
      .ok()
      .and_then(|value| value.get("generation").and_then(|value| value.as_i64()))
      .unwrap_or(1);
    if generation != snapshot.generation {
      let _ = std::fs::remove_file(path);
    }
  }
}

fn reset_background_runtime_files(directory: &Path, preserve_usage: bool) -> Result<(), String> {
  clear_events_file(&directory.join(EVENTS_FILE))?;
  let mut files = vec![SNAPSHOT_FILE, RULE_STATE_FILE, TRADE_STATE_FILE, STATUS_FILE];
  if !preserve_usage {
    files.push(USAGE_FILE);
  }
  for name in files {
    let path = directory.join(name);
    match std::fs::remove_file(&path) {
      Ok(()) => {}
      Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
      Err(error) => return Err(error.to_string()),
    }
  }
  Ok(())
}

fn reset_background_files(directory: &Path) -> Result<(), String> {
  reset_background_runtime_files(directory, false)
}

fn ack_event_file(path: &Path, ids: &[String]) -> Result<(), String> {
  let _guard = BACKGROUND_LOCK
    .lock()
    .unwrap_or_else(|error| error.into_inner());
  let raw = read_events_file(path);
  let mut value = serde_json::from_str::<serde_json::Value>(&raw)
    .unwrap_or_else(|_| serde_json::Value::Array(Vec::new()));
  if let serde_json::Value::Array(entries) = &mut value {
    entries.retain(|entry| {
      let id = entry.get("id").and_then(|value| value.as_str()).unwrap_or("");
      !ids.iter().any(|target| target == id)
    });
  }
  let serialized = serde_json::to_string(&value).map_err(|error| error.to_string())?;
  write_atomic(path, serialized.as_bytes())
}

#[tauri::command]
pub fn write_background_snapshot(app: AppHandle, json: String) -> Result<(), String> {
  let value = serde_json::from_str::<serde_json::Value>(&json)
    .map_err(|error| format!("invalid background snapshot: {error}"))?;
  if !value.is_object() {
    return Err("invalid background snapshot: expected an object".to_string());
  }
  let path = snapshot_path(&app)?;
  {
    let _guard = BACKGROUND_LOCK
      .lock()
      .unwrap_or_else(|error| error.into_inner());
    write_atomic(&path, json.as_bytes())?;
  }
  sync_timer(app);
  Ok(())
}

#[tauri::command]
pub fn read_background_events(app: AppHandle) -> Result<String, String> {
  let _guard = BACKGROUND_LOCK
    .lock()
    .unwrap_or_else(|error| error.into_inner());
  Ok(read_events_file(&events_path(&app)?))
}

#[tauri::command]
pub fn ack_background_events(app: AppHandle, ids: Vec<String>) -> Result<(), String> {
  ack_event_file(&events_path(&app)?, &ids)
}

#[tauri::command]
pub fn reset_background_state(app: AppHandle, preserve_usage: Option<bool>) -> Result<(), String> {
  let directory = app_data_dir(&app)?;
  {
    let _guard = BACKGROUND_LOCK
      .lock()
      .unwrap_or_else(|error| error.into_inner());
    reset_background_runtime_files(&directory, preserve_usage.unwrap_or(false))?;
  }
  sync_timer(app);
  Ok(())
}

#[tauri::command]
pub fn read_background_status(app: AppHandle) -> Result<serde_json::Value, String> {
  let now = now_ms();
  let usage = read_usage_file(&usage_path(&app)?, now);
  let status = read_run_status_file(&status_path(&app)?);
  Ok(serde_json::json!({
    "month": month_key(now),
    "coingeckoRequests": usage.native_coingecko_requests,
    "limit": COINGECKO_MONTHLY_LIMIT,
    "lastRunAt": status.last_run_at,
    "lastRunOk": status.last_run_ok,
    "lastError": status.last_error
  }))
}

struct FetchOutcome {
  prices: HashMap<String, Price>,
  coingecko_requests: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum BinanceChunkError {
  InvalidRequest,
  Failed(String),
}

impl BinanceChunkError {
  fn message(self) -> String {
    match self {
      Self::InvalidRequest => "binance returned 400".to_string(),
      Self::Failed(message) => message,
    }
  }
}

fn combine_binance_chunk_errors(
  left: BinanceChunkError,
  right: BinanceChunkError,
) -> BinanceChunkError {
  match (left, right) {
    (BinanceChunkError::Failed(message), _) | (_, BinanceChunkError::Failed(message)) => {
      BinanceChunkError::Failed(message)
    }
    _ => BinanceChunkError::InvalidRequest,
  }
}

async fn fetch_binance_chunk(
  client: &reqwest::Client,
  base_url: &str,
  refs: &[MarketRef],
  symbols: &[String],
) -> Result<Vec<Price>, BinanceChunkError> {
  let symbols_payload = serde_json::to_string(symbols)
    .map_err(|error| BinanceChunkError::Failed(error.to_string()))?;
  let response = client
    .get(base_url)
    .query(&[("symbols", symbols_payload.as_str())])
    .send()
    .await
    .map_err(|error| BinanceChunkError::Failed(error.to_string()))?;
  let status = response.status();
  if !status.is_success() {
    if status.as_u16() == 400 && symbols.len() > 1 {
      let middle = (symbols.len() + 1) / 2;
      let left = Box::pin(fetch_binance_chunk(client, base_url, refs, &symbols[..middle])).await;
      let right = Box::pin(fetch_binance_chunk(client, base_url, refs, &symbols[middle..])).await;
      return match (left, right) {
        (Ok(mut left), Ok(right)) => {
          left.extend(right);
          Ok(left)
        }
        (Ok(left), Err(BinanceChunkError::InvalidRequest))
        | (Err(BinanceChunkError::InvalidRequest), Ok(left)) => Ok(left),
        (Ok(_), Err(error)) | (Err(error), Ok(_)) => Err(error),
        (Err(left), Err(right)) => Err(combine_binance_chunk_errors(left, right)),
      };
    }
    if status.as_u16() == 400 {
      return Err(BinanceChunkError::InvalidRequest);
    }
    return Err(BinanceChunkError::Failed(format!(
      "binance returned {status}"
    )));
  }
  let payload = response
    .text()
    .await
    .map_err(|error| BinanceChunkError::Failed(error.to_string()))?;
  Ok(parse_binance_prices(&payload, refs, now_ms()))
}

async fn fetch_binance_at(
  client: &reqwest::Client,
  base_url: &str,
  refs: &[MarketRef],
) -> Result<Vec<Price>, String> {
  let mut seen = HashSet::new();
  let symbols: Vec<String> = refs
    .iter()
    .filter_map(|reference| {
      reference
        .binance_symbol
        .as_deref()
        .filter(|value| !value.is_empty())
        .map(str::to_string)
    })
    .filter(|symbol| seen.insert(symbol.clone()))
    .collect();
  if symbols.is_empty() {
    return Ok(Vec::new());
  }
  fetch_binance_chunk(client, base_url, refs, &symbols)
    .await
    .map_err(BinanceChunkError::message)
}

async fn fetch_binance(client: &reqwest::Client, refs: &[MarketRef]) -> Result<Vec<Price>, String> {
  fetch_binance_at(client, BINANCE_URL, refs).await
}

async fn fetch_coingecko(
  client: &reqwest::Client,
  api_key: Option<&str>,
  refs: &[MarketRef],
) -> Result<Vec<Price>, String> {
  let ids: Vec<&str> = refs
    .iter()
    .filter_map(|reference| {
      reference
        .coingecko_id
        .as_deref()
        .filter(|value| !value.is_empty())
    })
    .collect();
  if ids.is_empty() {
    return Ok(Vec::new());
  }
  let ids = ids.join(",");
  let mut request = client.get(COINGECKO_URL).query(&[
    ("ids", ids.as_str()),
    ("vs_currencies", "usd"),
    ("include_last_updated_at", "true"),
  ]);
  if let Some(api_key) = api_key.map(str::trim).filter(|value| !value.is_empty()) {
    request = request.header("x-cg-demo-api-key", api_key);
  }
  let response = request.send().await.map_err(|error| error.to_string())?;
  if !response.status().is_success() {
    return Err(format!("coingecko returned {}", response.status()));
  }
  let payload = response.text().await.map_err(|error| error.to_string())?;
  Ok(parse_coingecko_prices(&payload, refs, now_ms()))
}

async fn fetch_prices(
  client: &reqwest::Client,
  snapshot: &Snapshot,
  refs: &[MarketRef],
  allow_coingecko: bool,
) -> FetchOutcome {
  let choice = snapshot.provider.as_str();
  let mut prices = HashMap::new();
  let mut covered = HashSet::new();
  let mut coingecko_requests = 0;

  if choice != "coingecko" {
    let candidates = provider_candidates(refs, "binance");
    if !candidates.is_empty() {
      match fetch_binance(client, &candidates).await {
        Ok(fetched) => {
          for price in fetched {
            covered.insert(price.key.clone());
            prices.insert(price.key.clone(), price);
          }
        }
        Err(error) => eprintln!("binance background fetch failed: {error}"),
      }
    }
  }

  if choice != "binance" && allow_coingecko {
    let candidates = if choice == "auto" {
      uncovered_refs(refs, &covered)
    } else {
      refs.to_vec()
    };
    let candidates = provider_candidates(&candidates, "coingecko");
    if !candidates.is_empty() {
      coingecko_requests = 1;
      match fetch_coingecko(client, snapshot.coingecko_key.as_deref(), &candidates).await {
        Ok(fetched) => {
          for price in fetched {
            prices.insert(price.key.clone(), price);
          }
        }
        Err(error) => eprintln!("coingecko background fetch failed: {error}"),
      }
    }
  }

  FetchOutcome {
    prices,
    coingecko_requests,
  }
}

fn notify(app: &AppHandle, payload: &NotificationPayload) {
  #[cfg(target_os = "windows")]
  {
    if let Err(error) = crate::notifications::show_windows_notification(
      app,
      &payload.title,
      &payload.body,
      &payload.route,
    ) {
      eprintln!("background notification failed: {error}");
    }
  }
  #[cfg(not(target_os = "windows"))]
  {
    let granted = app
      .notification()
      .permission_state()
      .map(|state| state == PermissionState::Granted)
      .unwrap_or(false);
    if !granted {
      return;
    }
    if let Err(error) = app
      .notification()
      .builder()
      .title(payload.title.clone())
      .body(payload.body.clone())
      .extra("route", payload.route.clone())
      .show()
    {
      eprintln!("background notification failed: {error}");
    }
  }
}

pub async fn poll_once(
  app: &AppHandle,
  client: &reqwest::Client,
  cache: &mut RuleStateCache,
  webview_active: bool,
) -> Result<PollSummary, String> {
  let outcome = poll_once_inner(app, client, cache, webview_active).await;
  if let Ok(directory) = app_data_dir(app) {
    let ran = outcome.as_ref().is_ok_and(|summary| summary.ran);
    record_poll_status(&directory.join(STATUS_FILE), now_ms(), ran, &outcome);
  }
  outcome
}

async fn poll_once_inner(
  app: &AppHandle,
  client: &reqwest::Client,
  cache: &mut RuleStateCache,
  webview_active: bool,
) -> Result<PollSummary, String> {
  if webview_active {
    return Ok(PollSummary::default());
  }
  let directory = app_data_dir(app)?;
  let snapshot_file = directory.join(SNAPSHOT_FILE);
  let raw = match std::fs::read_to_string(&snapshot_file) {
    Ok(raw) => raw,
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
      cache.clear();
      return Ok(PollSummary::default());
    }
    Err(error) => return Err(error.to_string()),
  };
  let snapshot: Snapshot = match serde_json::from_str(&raw) {
    Ok(snapshot) => snapshot,
    Err(error) => {
      cache.clear();
      return Err(format!("invalid background snapshot: {error}"));
    }
  };
  if !snapshot.background_monitoring {
    cache.clear();
    return Ok(PollSummary::default());
  }

  let refs = market_refs(&snapshot);
  if refs.is_empty() {
    return Ok(PollSummary {
      ran: true,
      ..PollSummary::default()
    });
  }

  let now = now_ms();
  let usage_file = directory.join(USAGE_FILE);
  let usage = read_usage_file(&usage_file, now);
  let keyed = snapshot
    .coingecko_key
    .as_deref()
    .is_some_and(|value| !value.trim().is_empty());
  let allow_coingecko = coingecko_quota_allows(&snapshot, &usage, now, keyed, 1);
  let outcome = fetch_prices(client, &snapshot, &refs, allow_coingecko).await;
  if outcome.coingecko_requests > 0 {
    if let Err(error) = increment_usage_file(&usage_file, now_ms(), outcome.coingecko_requests) {
      eprintln!("background usage write failed: {error}");
    }
  }

  if main_window_active(app) {
    return Ok(PollSummary::default());
  }

  let _guard = BACKGROUND_LOCK
    .lock()
    .unwrap_or_else(|error| error.into_inner());
  if main_window_active(app) {
    return Ok(PollSummary::default());
  }
  let events_file = directory.join(EVENTS_FILE);
  let rule_file = directory.join(RULE_STATE_FILE);
  let trade_file = directory.join(TRADE_STATE_FILE);
  let existing = read_events_file(&events_file);
  let mut next_cache = cache.clone();
  if next_cache.generation == 0 {
    next_cache.generation = snapshot.generation;
    reset_state_if_generation_changed(&rule_file, &trade_file, &snapshot);
  } else if next_cache.generation != snapshot.generation {
    next_cache.clear();
    next_cache.generation = snapshot.generation;
    reset_state_if_generation_changed(&rule_file, &trade_file, &snapshot);
  }
  let rule_state_changed = load_rule_state(&rule_file, &snapshot, &mut next_cache, &existing);
  let mut trade_keys = read_trade_keys(&trade_file, &snapshot);
  let previous_keys = trade_keys.clone();
  let run = run_snapshot_with_state(
    &snapshot,
    &outcome.prices,
    &existing,
    now_ms(),
    &mut next_cache,
    &mut trade_keys,
  );

  if !run.queued.is_empty() {
    write_atomic(&events_file, run.queue_json.as_bytes())?;
  }
  if trade_keys != previous_keys {
    write_trade_keys(&trade_file, &snapshot, &trade_keys, now_ms())?;
  }
  if let Some(payload) = &run.notification {
    notify(app, payload);
  }
  if !run.rule_updates.is_empty() || rule_state_changed {
    write_rule_state(&rule_file, &snapshot, &next_cache, now_ms())?;
  }
  *cache = next_cache;

  Ok(PollSummary {
    ran: true,
    prices: run.prices,
    hits: run.events.len() + run.reviews.len(),
    queued: run.queued.len(),
  })
}

static TIMER_ACTIVE: AtomicBool = AtomicBool::new(false);
static TIMER_GENERATION: AtomicU64 = AtomicU64::new(0);

fn snapshot_monitoring_enabled(json: Option<&str>) -> bool {
  json
    .and_then(|raw| serde_json::from_str::<Snapshot>(raw).ok())
    .is_some_and(|snapshot| snapshot.background_monitoring)
}

fn timer_current(generation: u64) -> bool {
  TIMER_ACTIVE.load(Ordering::SeqCst) && TIMER_GENERATION.load(Ordering::SeqCst) == generation
}

pub fn stop_timer() {
  TIMER_ACTIVE.store(false, Ordering::SeqCst);
  TIMER_GENERATION.fetch_add(1, Ordering::SeqCst);
}

fn start_timer(app: AppHandle) {
  if TIMER_ACTIVE.swap(true, Ordering::SeqCst) {
    return;
  }
  let generation = TIMER_GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
  tauri::async_runtime::spawn(async move {
    let client = match reqwest::Client::builder().timeout(HTTP_TIMEOUT).build() {
      Ok(client) => client,
      Err(error) => {
        eprintln!("background http client failed: {error}");
        if timer_current(generation) {
          stop_timer();
        }
        return;
      }
    };
    let mut cache = RuleStateCache::default();
    tokio::time::sleep(Duration::from_secs(5)).await;
    loop {
      if !timer_current(generation) {
        break;
      }
      match poll_once(&app, &client, &mut cache, main_window_active(&app)).await {
        Ok(_) => {}
        Err(error) => eprintln!("background poll failed: {error}"),
      }
      tokio::time::sleep(POLL_INTERVAL).await;
    }
  });
}

pub fn sync_timer(app: AppHandle) {
  #[cfg(target_os = "windows")]
  crate::tray::refresh_labels(&app);
  let enabled = snapshot_path(&app)
    .ok()
    .and_then(|path| std::fs::read_to_string(path).ok())
    .is_some_and(|raw| snapshot_monitoring_enabled(Some(&raw)));
  if enabled {
    start_timer(app);
  } else {
    stop_timer();
  }
}

#[cfg(test)]
#[path = "background_tests.rs"]
mod tests;
