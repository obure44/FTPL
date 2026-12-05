# Lockscreen Widgets (Android)

An Android app (Kotlin + Jetpack Compose + Material 3) that enables adding any installed home screen widget to the lock screen.

## How It Works
- **`LockscreenAppWidgetHost`** (`AppWidgetHost`): Binds and hosts standard Android `AppWidgetProvider` instances without requiring root.
- **`LockscreenWidgetService`** (`AccessibilityService`): Uses `WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY` (the only non-root window type permitted over the Android Keyguard on Android 8.0+) and listens for `ACTION_SCREEN_ON`, `ACTION_SCREEN_OFF`, `ACTION_USER_PRESENT`, and window state changes so widgets appear only when the device is locked and interactive.
- **`MainActivity`**: Lets you enable the Accessibility Service, pick and configure widgets, adjust vertical offset, height, and background opacity, and remove widgets.

## Setup & Build
1. Open the `LockscreenWidgets` folder in **Android Studio** (Ladybug or newer recommended, JDK 17).
2. Let Gradle sync dependencies (`compileSdk = 35`, `minSdk = 26`).
3. Run the `app` configuration on a physical Android device or emulator.
4. In the app, tap **Open Accessibility Settings** and enable **Lockscreen Widgets Overlay** (if sideloaded on Android 13+, you may need to allow restricted settings in *App info > ⋮ > Allow restricted settings*).
5. Tap **+** to add one or more widgets, then lock your screen to view them.
