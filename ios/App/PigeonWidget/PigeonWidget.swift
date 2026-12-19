import WidgetKit
import SwiftUI

// Home Screen, Lock Screen and StandBy widget: live Queens Challenge hours + Givebutter dollars,
// from the same /api/status endpoint the web widget uses.
private let statusURL = URL(string: "https://anthropicxpursuithackathon.vercel.app/api/status")!
private let ink = Color(red: 0x15 / 255, green: 0x17 / 255, blue: 0x1b / 255)
// Christmas evergreen background (pairs with the pigeon's red-and-green beanie and scarf).
private let evergreen = LinearGradient(colors: [Color(red: 0x1F / 255, green: 0x6B / 255, blue: 0x45 / 255), Color(red: 0x0E / 255, green: 0x3B / 255, blue: 0x26 / 255)], startPoint: .topLeading, endPoint: .bottomTrailing)
private let taxi = Color(red: 0xF5 / 255, green: 0xC5 / 255, blue: 0x18 / 255)
private let red = Color(red: 0xD2 / 255, green: 0x38 / 255, blue: 0x2F / 255)
private let green = Color(red: 0x2E / 255, green: 0x8B / 255, blue: 0x57 / 255)

struct PigeonStatus: Decodable {
    var challenge = "Queens Challenge"
    var hours = 6
    var goal = 50
    var raisedLabel = "$8,610"
    var topCampaign: String? = "Queens Pantry Fund"
    var pigeonSays = "Coo. Log some hours, ya bum."
    var live = false
    var progress: Double { goal > 0 ? min(1, Double(hours) / Double(goal)) : 0 }
}

struct StatusEntry: TimelineEntry {
    let date: Date
    let status: PigeonStatus
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> StatusEntry { StatusEntry(date: .now, status: PigeonStatus()) }

    func getSnapshot(in context: Context, completion: @escaping (StatusEntry) -> Void) {
        fetch { completion(StatusEntry(date: .now, status: $0 ?? PigeonStatus())) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<StatusEntry>) -> Void) {
        fetch { status in
            let entry = StatusEntry(date: .now, status: status ?? PigeonStatus())
            completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(15 * 60))))
        }
    }

    private func fetch(_ done: @escaping (PigeonStatus?) -> Void) {
        var req = URLRequest(url: statusURL)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        req.timeoutInterval = 10
        URLSession.shared.dataTask(with: req) { data, _, _ in
            done(data.flatMap { try? JSONDecoder().decode(PigeonStatus.self, from: $0) })
        }.resume()
    }
}

struct Ring: View {
    let progress: Double
    var lineWidth: CGFloat = 9
    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.15), lineWidth: lineWidth)
            Circle().trim(from: 0, to: progress).stroke(taxi, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round)).rotationEffect(.degrees(-90))
        }
    }
}

struct PigeonWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: StatusEntry
    var s: PigeonStatus { entry.status }

    var body: some View {
        switch family {
        case .accessoryCircular:
            Gauge(value: s.progress) { Text("hrs") } currentValueLabel: { Text("\(s.hours)") }
                .gaugeStyle(.accessoryCircularCapacity)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text("PIGEON OF GENEROSITY").font(.caption2.weight(.heavy)).lineLimit(1).minimumScaleFactor(0.6)
                Text("\(s.hours)/\(s.goal) hrs").font(.headline)
                Text("\(s.raisedLabel) raised").font(.caption)
            }
        case .systemMedium:
            // Image and text sit side by side in separate columns: nothing overlaps.
            HStack(spacing: 12) {
                Image("PigeonThumbsUp").resizable().scaledToFit().frame(width: 104, height: 104)
                VStack(alignment: .leading, spacing: 4) {
                    header
                    HStack(spacing: 8) {
                        Ring(progress: s.progress, lineWidth: 6).frame(width: 24, height: 24)
                        Text("\(s.hours) / \(s.goal) hrs").font(.system(size: 22, weight: .bold, design: .rounded)).foregroundStyle(.white)
                            .lineLimit(1).minimumScaleFactor(0.7)
                    }
                    Text("\(s.raisedLabel) raised").font(.subheadline.weight(.semibold)).foregroundStyle(.white.opacity(0.9)).lineLimit(1)
                    Text(s.pigeonSays).font(.caption.weight(.semibold)).foregroundStyle(taxi).lineLimit(2)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        default: // systemSmall, also used by StandBy
            // Top row: ring + hours, pigeon in its own slot on the right. Bottom: dollars, full width.
            VStack(alignment: .leading, spacing: 6) {
                header
                HStack(alignment: .center, spacing: 6) {
                    ZStack {
                        Ring(progress: s.progress, lineWidth: 6)
                        Text("\(s.hours)").font(.system(size: 14, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    }.frame(width: 38, height: 38)
                    Text("of \(s.goal)\nhrs").font(.caption2.weight(.bold)).foregroundStyle(.white.opacity(0.85)).fixedSize()
                    Spacer(minLength: 0)
                    Image("PigeonThumbsUp").resizable().scaledToFit().frame(width: 58, height: 58)
                }
                Spacer(minLength: 0)
                Text(s.raisedLabel).font(.system(size: 20, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    .lineLimit(1).minimumScaleFactor(0.6)
                Text("raised").font(.caption2.weight(.semibold)).foregroundStyle(taxi)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }

    var header: some View {
        (Text("PIGEON ").foregroundColor(.white)
         + Text("OF ").foregroundColor(.white.opacity(0.7))
         + Text("GENEROSITY").foregroundColor(taxi))
            .font(.system(size: 11, weight: .heavy, design: .rounded))
            .lineLimit(1).minimumScaleFactor(0.7)
    }
}

struct PigeonWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PigeonStatus", provider: Provider()) { entry in
            if #available(iOS 17.0, *) {
                PigeonWidgetView(entry: entry).containerBackground(for: .widget) { evergreen }
            } else {
                PigeonWidgetView(entry: entry).padding().background(evergreen)
            }
        }
        .configurationDisplayName("Pigeon of Generosity")
        .description("Queens Challenge hours and dollars raised.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct PigeonWidgetBundle: WidgetBundle {
    var body: some Widget { PigeonWidget() }
}
