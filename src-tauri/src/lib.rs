mod background;
mod background_eval;
mod background_files;
#[cfg(any(target_os = "windows", test))]
mod notifications;

#[cfg(target_os = "windows")]
mod tray;

use tauri::Manager;

#[cfg(target_os = "windows")]
#[derive(Clone, Copy)]
struct TrayAvailability {
  available: bool,
}

#[cfg(target_os = "windows")]
#[tauri::command]
fn resolve_windows_close(app: tauri::AppHandle, behavior: String) -> Result<(), String> {
  match behavior.as_str() {
    "tray" => {
      #[cfg(target_os = "windows")]
      if !app.state::<TrayAvailability>().available {
        return Err("tray is not available".to_string());
      }
      let window = app
        .get_webview_window("main")
        .ok_or_else(|| "main window is not available".to_string())?;
      window.hide().map_err(|error| error.to_string())
    }
    "quit" => {
      app.exit(0);
      Ok(())
    }
    other => Err(format!("invalid windows close behavior: {other}")),
  }
}

#[cfg(desktop)]
fn focus_main(app: &tauri::AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let builder = tauri::Builder::default();
  #[cfg(desktop)]
  let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
    focus_main(app);
  }));
  builder
    .plugin(tauri_plugin_notification::init())
    .setup(|app| {
      #[cfg(target_os = "windows")]
      {
        let available = match tray::create(app.handle()) {
          Ok(()) => true,
          Err(error) => {
            eprintln!("failed to create the tray icon: {error}");
            false
          }
        };
        app.manage(TrayAvailability { available });
        background::sync_timer(app.handle().clone());
      }
      #[cfg(not(target_os = "windows"))]
      let _ = app;
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      #[cfg(target_os = "windows")]
      resolve_windows_close,
      #[cfg(target_os = "windows")]
      background::write_background_snapshot,
      #[cfg(target_os = "windows")]
      background::read_background_events,
      #[cfg(target_os = "windows")]
      background::ack_background_events,
      #[cfg(target_os = "windows")]
      background::reset_background_state,
      #[cfg(target_os = "windows")]
      background::read_background_status,
      #[cfg(target_os = "windows")]
      notifications::show_foreground_notification,
      #[cfg(target_os = "windows")]
      notifications::notification_permission_state
    ])
    .on_window_event(|window, event| {
      #[cfg(target_os = "windows")]
      if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        let tray_available = window.app_handle().state::<TrayAvailability>().available;
        match tray::close_decision(
          tray::read_snapshot(window.app_handle()).as_deref(),
          tray_available,
        ) {
          tray::CloseDecision::Allow => {}
          tray::CloseDecision::HideToTray => {
            api.prevent_close();
            let _ = window.hide();
          }
          tray::CloseDecision::Prompt => {
            api.prevent_close();
            use tauri::Emitter;
            let _ = window.emit("windows-close-prompt", ());
          }
        }
      }
      #[cfg(not(target_os = "windows"))]
      let _ = (window, event);
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
