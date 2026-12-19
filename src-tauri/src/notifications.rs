#[cfg(target_os = "windows")]
use tauri::AppHandle;

#[cfg(any(target_os = "windows", test))]
fn validate_route(route: &str) -> Result<(), String> {
  if route == crate::background::ALERTS_ROUTE {
    Ok(())
  } else {
    Err("invalid notification route".to_string())
  }
}

#[cfg(target_os = "windows")]
pub(crate) fn show_windows_notification(
  app: &AppHandle,
  title: &str,
  body: &str,
  route: &str,
) -> Result<(), String> {
  use notify_rust::Notification;
  use tauri::Emitter;

  let mut notification = Notification::new();
  notification
    .summary(title)
    .body(body)
    .app_id(&app.config().identifier);
  let handle = notification.show().map_err(|error| error.to_string())?;
  let app_handle = app.clone();
  let route = route.to_string();
  std::thread::spawn(move || {
    let _ = handle.wait_for_response(|response: &notify_rust::NotificationResponse| {
      if response.is_default_action() {
        crate::tray::show_main(&app_handle);
        let _ = app_handle.emit("notification-route", route.clone());
      }
    });
  });
  Ok(())
}

#[cfg(target_os = "windows")]
fn windows_notifications_enabled(identifier: &str) -> bool {
  use winreg::enums::HKEY_CURRENT_USER;
  use winreg::RegKey;

  let hkcu = RegKey::predef(HKEY_CURRENT_USER);
  let value = |path: &str, name: &str| -> Option<u32> {
    hkcu
      .open_subkey(path)
      .ok()?
      .get_value::<u32, _>(name)
      .ok()
  };
  let global_off = value(
    r"Software\Microsoft\Windows\CurrentVersion\PushNotifications",
    "ToastEnabled",
  ) == Some(0);
  let policy_off = value(
    r"Software\Policies\Microsoft\Windows\CurrentVersion\PushNotifications",
    "NoToastApplicationNotification",
  ) == Some(1);
  let app_path = format!(
    r"Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\{identifier}"
  );
  let app_off = value(&app_path, "Enabled") == Some(0);
  !(global_off || policy_off || app_off)
}

#[cfg(target_os = "windows")]
#[tauri::command]
pub fn show_foreground_notification(
  app: AppHandle,
  title: String,
  body: String,
  route: String,
) -> Result<(), String> {
  validate_route(&route)?;
  show_windows_notification(&app, &title, &body, &route)
}

#[cfg(target_os = "windows")]
#[tauri::command]
pub fn notification_permission_state(app: AppHandle) -> Result<String, String> {
  Ok(
    if windows_notifications_enabled(&app.config().identifier) {
      "granted"
    } else {
      "denied"
    }
    .to_string(),
  )
}

#[cfg(test)]
mod tests {
  use super::validate_route;

  #[test]
  fn notification_route_is_limited_to_alerts() {
    assert!(validate_route("/alerts/overview").is_ok());
    assert!(validate_route("/settings").is_err());
    assert!(validate_route("").is_err());
  }
}
