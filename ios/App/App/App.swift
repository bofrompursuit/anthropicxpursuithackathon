import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0x15 / 255, green: 0x17 / 255, blue: 0x1b / 255).ignoresSafeArea()
                CapacitorView().ignoresSafeArea()
            }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}
