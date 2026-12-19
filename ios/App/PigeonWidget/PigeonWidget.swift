import WidgetKit
import SwiftUI

// Home Screen, Lock Screen and StandBy widget: live Queens Challenge hours + Givebutter dollars,
// from the same /api/status endpoint the web widget uses.
private let statusURL = URL(string: "https://anthropicxpursuithackathon.vercel.app/api/status")!
private let ink = Color(red: 0x15 / 255, green: 0x17 / 255, blue: 0x1b / 255)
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
                Text("PIGEON").font(.caption2.weight(.heavy))
                Text("\(s.hours)/\(s.goal) hrs").font(.headline)
                Text("\(s.raisedLabel) raised").font(.caption)
            }
        case .systemMedium:
            HStack(spacing: 14) {
                ZStack {
                    Ring(progress: s.progress, lineWidth: 11)
                    Text("\(Int(s.progress * 100))%").font(.system(size: 20, weight: .bold, design: .rounded)).foregroundStyle(.white)
                }.frame(width: 92, height: 92)
                VStack(alignment: .leading, spacing: 4) {
                    header
                    Text("\(s.hours) / \(s.goal) hrs").font(.system(size: 24, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    Text("\(s.raisedLabel) raised").font(.subheadline.weight(.semibold)).foregroundStyle(.white.opacity(0.85))
                    Text(s.pigeonSays).font(.caption).foregroundStyle(taxi).lineLimit(2)
                }
                Spacer(minLength: 0)
            }
        default: // systemSmall, also used by StandBy
            VStack(alignment: .leading, spacing: 6) {
                header
                HStack(alignment: .center, spacing: 8) {
                    ZStack {
                        Ring(progress: s.progress)
                        Text("\(s.hours)").font(.system(size: 18, weight: .bold, design: .rounded)).foregroundStyle(.white)
                    }.frame(width: 52, height: 52)
                    VStack(alignment: .leading, spacing: 0) {
                        Text("of \(s.goal)").font(.caption2).foregroundStyle(.white.opacity(0.7))
                        Text("hrs").font(.caption.weight(.bold)).foregroundStyle(.white)
                    }
                }
                Spacer(minLength: 0)
                Text(s.raisedLabel).font(.system(size: 20, weight: .bold, design: .rounded)).foregroundStyle(.white)
                Text("raised").font(.caption2).foregroundStyle(.white.opacity(0.7))
            }
        }
    }

    var header: some View {
        HStack(spacing: 0) {
            Text("PIGEON ").foregroundStyle(.white)
            Text("GENER").foregroundStyle(red)
            Text("OSITY").foregroundStyle(green)
        }.font(.system(size: 11, weight: .heavy, design: .rounded))
    }
}

struct PigeonWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PigeonStatus", provider: Provider()) { entry in
            if #available(iOS 17.0, *) {
                PigeonWidgetView(entry: entry).containerBackground(ink, for: .widget)
            } else {
                PigeonWidgetView(entry: entry).padding().background(ink)
            }
        }
        .configurationDisplayName("Queens Challenge")
        .description("Volunteer hours and dollars raised, from the pigeon.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct PigeonWidgetBundle: WidgetBundle {
    var body: some Widget { PigeonWidget() }
}
