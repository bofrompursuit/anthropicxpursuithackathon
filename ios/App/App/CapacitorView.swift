import SwiftUI
import Capacitor

private let ink = UIColor(red: 0x15 / 255, green: 0x17 / 255, blue: 0x1b / 255, alpha: 1)

// Full-bleed bridge: the web view always fills the whole screen (folded or unfolded),
// and anything behind it is dark, so no light margins show on foldable screens.
final class FullBleedBridgeViewController: CAPBridgeViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = ink
        webView?.isOpaque = false
        webView?.backgroundColor = ink
        webView?.scrollView.backgroundColor = ink
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        if let wv = webView, wv.frame != view.bounds {
            wv.frame = view.bounds
            wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        }
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: { _ in self.webView?.frame = CGRect(origin: .zero, size: size) })
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        FullBleedBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
