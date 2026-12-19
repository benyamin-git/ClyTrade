use serde::Deserialize;
use tauri::{
  menu::{Menu, MenuItem},
  tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
  AppHandle, Manager,
};

const SNAPSHOT_FILE: &str = "background-snapshot.json";

#[derive(Debug, PartialEq, Eq)]
pub enum CloseDecision {
  Allow,
  HideToTray,
  Prompt,
}

#[derive(Deserialize)]
struct Snapshot {
  #[serde(default)]
  locale: String,
  #[serde(rename = "backgroundMonitoring", default)]
  background_monitoring: bool,
  #[serde(rename = "windowsCloseBehavior", default)]
  windows_close_behavior: String,
}

pub fn read_snapshot(app: &AppHandle) -> Option<String> {
  let path = app.path().app_data_dir().ok()?.join(SNAPSHOT_FILE);
  std::fs::read_to_string(path).ok()
}

pub fn close_decision(snapshot: Option<&str>, tray_available: bool) -> CloseDecision {
  if !tray_available {
    return CloseDecision::Allow;
  }
  let Some(json) = snapshot else {
    return CloseDecision::Allow;
  };
  let Ok(snapshot) = serde_json::from_str::<Snapshot>(json) else {
    return CloseDecision::Allow;
  };
  if !snapshot.background_monitoring {
    return CloseDecision::Allow;
  }
  match snapshot.windows_close_behavior.as_str() {
    "tray" => CloseDecision::HideToTray,
    "quit" => CloseDecision::Allow,
    _ => CloseDecision::Prompt,
  }
}

pub fn show_main(app: &AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
  }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TrayLabels {
  pub show: String,
  pub quit: String,
  pub tooltip: String,
}

pub fn labels_for_locale(locale: &str) -> TrayLabels {
  if locale == "fa" {
    TrayLabels {
      show: "نمایش".to_string(),
      quit: "خروج".to_string(),
      tooltip: "ClyTrade".to_string(),
    }
  } else {
    TrayLabels {
      show: "Show".to_string(),
      quit: "Quit".to_string(),
      tooltip: "ClyTrade".to_string(),
    }
  }
}

pub fn labels_for_snapshot(snapshot: Option<&str>) -> TrayLabels {
  let locale = snapshot
    .and_then(|json| serde_json::from_str::<Snapshot>(json).ok())
    .map(|snapshot| snapshot.locale)
    .unwrap_or_else(|| "en".to_string());
  labels_for_locale(&locale)
}

pub fn refresh_labels(app: &AppHandle) {
  let labels = labels_for_snapshot(read_snapshot(app).as_deref());
  let Some(tray) = app.tray_by_id("main") else {
    return;
  };
  let Ok(show) = MenuItem::with_id(app, "show", labels.show.as_str(), true, None::<&str>) else {
    return;
  };
  let Ok(quit) = MenuItem::with_id(app, "quit", labels.quit.as_str(), true, None::<&str>) else {
    return;
  };
  if let Ok(menu) = Menu::with_items(app, &[&show, &quit]) {
    let _ = tray.set_menu(Some(menu));
  }
  let _ = tray.set_tooltip(Some(labels.tooltip.as_str()));
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
  let labels = labels_for_snapshot(read_snapshot(app).as_deref());
  let show = MenuItem::with_id(app, "show", labels.show.as_str(), true, None::<&str>)?;
  let quit = MenuItem::with_id(app, "quit", labels.quit.as_str(), true, None::<&str>)?;
  let menu = Menu::with_items(app, &[&show, &quit])?;

  let mut builder = TrayIconBuilder::with_id("main")
    .menu(&menu)
    .tooltip(labels.tooltip.as_str())
    .show_menu_on_left_click(false)
    .on_menu_event(|app, event| match event.id.as_ref() {
      "show" => show_main(app),
      "quit" => app.exit(0),
      _ => {}
    })
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
      } = event
      {
        show_main(tray.app_handle());
      }
    });

  if let Some(icon) = app.default_window_icon() {
    builder = builder.icon(icon.clone());
  }

  builder.build(app)?;
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::{close_decision, CloseDecision};

  #[test]
  fn missing_snapshot_allows_close() {
    assert_eq!(close_decision(None, true), CloseDecision::Allow);
  }

  #[test]
  fn invalid_or_empty_snapshot_allows_close() {
    assert_eq!(close_decision(Some("not json"), true), CloseDecision::Allow);
    assert_eq!(close_decision(Some("{}"), true), CloseDecision::Allow);
  }

  #[test]
  fn unavailable_tray_allows_close() {
    assert_eq!(
      close_decision(
        Some(r#"{"backgroundMonitoring":true,"windowsCloseBehavior":"tray"}"#),
        false
      ),
      CloseDecision::Allow
    );
  }

  #[test]
  fn monitoring_off_allows_close() {
    assert_eq!(
      close_decision(
        Some(r#"{"backgroundMonitoring":false,"windowsCloseBehavior":"tray"}"#),
        true
      ),
      CloseDecision::Allow
    );
  }

  #[test]
  fn tray_hides_the_window() {
    assert_eq!(
      close_decision(
        Some(r#"{"backgroundMonitoring":true,"windowsCloseBehavior":"tray"}"#),
        true
      ),
      CloseDecision::HideToTray
    );
  }

  #[test]
  fn quit_allows_the_close() {
    assert_eq!(
      close_decision(
        Some(r#"{"backgroundMonitoring":true,"windowsCloseBehavior":"quit"}"#),
        true
      ),
      CloseDecision::Allow
    );
  }

  #[test]
  fn unset_or_unknown_prompts() {
    assert_eq!(
      close_decision(
        Some(r#"{"backgroundMonitoring":true,"windowsCloseBehavior":"unset"}"#),
        true
      ),
      CloseDecision::Prompt
    );
    assert_eq!(
      close_decision(
        Some(r#"{"backgroundMonitoring":true,"windowsCloseBehavior":"other"}"#),
        true
      ),
      CloseDecision::Prompt
    );
  }

  #[test]
  fn tray_labels_follow_the_snapshot_locale() {
    use super::labels_for_snapshot;
    let english = labels_for_snapshot(Some(r#"{"locale":"en","backgroundMonitoring":true}"#));
    assert_eq!(english.show, "Show");
    assert_eq!(english.quit, "Quit");
    assert_eq!(english.tooltip, "ClyTrade");
    let persian = labels_for_snapshot(Some(r#"{"locale":"fa","backgroundMonitoring":true}"#));
    assert_eq!(persian.show, "نمایش");
    assert_eq!(persian.quit, "خروج");
    assert_eq!(persian.tooltip, "ClyTrade");
    let fallback = labels_for_snapshot(None);
    assert_eq!(fallback.show, "Show");
  }
}
