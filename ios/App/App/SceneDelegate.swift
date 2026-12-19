import UIKit

// Deliberately does not implement scene(_:openURLContexts:): URL delivery stays with App.swift's .onOpenURL.
// Handles home-screen long-press quick actions (UIApplicationShortcutItems in Info.plist).
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        if let item = connectionOptions.shortcutItem { QuickActions.handle(item) } // cold launch
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        QuickActions.handle(shortcutItem) // app already running
        completionHandler(true)
    }
}

enum QuickActions {
    static let notification = Notification.Name("PigeonQuickAction")
    /// Action waiting for the web app on a cold launch ("work", "log", "donate", "board").
    static var pending: String?

    static func handle(_ item: UIApplicationShortcutItem) {
        let action = item.type.replacingOccurrences(of: "pigeon.", with: "")
        pending = action
        NotificationCenter.default.post(name: notification, object: action)
    }
}
